/**
 * Réserves d'un héros 5e : la Résilience se lit sur le Destin, la Détermination sur la Fortune, la perte permanente
 * d'un Point de Résilience retire 1 à la Fortune maximale ; la Fortune revient à son maximum en début de séance.
 * CRB 116 l.35 ; CRB 025 l.15 ; CRB 008 l.71 ; LDB 17 l.7, l.53-81
 */
import { modeleDe } from '../engine/modeleDeProgression';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { stacks } from '../engine/pionsDEtat';
import { projeterLesEtats } from '../engine/conditions';
import { restoreFortune } from '../engine/fortune';
import { applyActiveEffect } from '../engine/effetsActifs';
import { fortuneMax, resolveMax, maximaDesReserves, reporterLaHausseDesMaxima, reservesPropres, varierLaReserve, varierLIndice } from '../engine/talentEffects';
import { actorInfluenceView, fermetureDeLaResilience } from './fluxDeJet/fermetures';
import type { Combatant, ConditionInstance } from '../engine/types';
import { reniementAPoser, reniementDu, trancherLeReniement } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const heros = (): Combatant => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });

/** Un héros de `createHero` passé au modèle 5e (sans création 5e avant le lot B de #4898) : Destin 5, Fortune de base
 *  3 (CRB 008 l.71), ni Résilience ni Détermination propres. */
function en5e(c: Combatant): Combatant {
  c.progression = '5e';
  c.fate = 5;
  c.fortuneDeBase = 3;
  c.fortune = 3;
  delete c.resilience;
  delete c.resolve;
  return c;
}

function enCombat(pose: (h: Combatant) => void): Combatant {
  banc.setState({ party: [heros()] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const h = banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
  pose(h);
  return h;
}

describe('Réserves d\'un héros 5e (CRB 116 l.35)', () => {
  it('une dépense de Détermination (retirer un État) consomme la Fortune', () => {
    const h = enCombat((c) => { en5e(c); projeterLesEtats(c, [{ id: 'sonne', value: 2 }] as ConditionInstance[]); });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'sonne');
    const lu = banc.getState().battle!.combatants.find((c) => c.id === h.id)!;
    expect(stacks(lu, 'sonne')).toBe(1);
    expect(lu.fortune).toBe(2);
    expect(lu.resolve).toBeUndefined();
  });

  it('un effet qui lit la Résilience lit le Destin', () => {
    expect((en5e(heros())[modeleDe(en5e(heros())).reserves.resilience] ?? 0)).toBe(5);
  });

  it('au cœur 4e, « Je ne faillirai pas ! » se juge sur la Fortune maximale que sa dépense diminue (#6017)', () => {
    const h = en5e(heros());
    expect(actorInfluenceView(h).resilience).toBe(3);
    expect(fermetureDeLaResilience(actorInfluenceView(h), { rolled: false, failed: false })).toBeNull();
    h.fortuneDeBase = 0;
    expect(fermetureDeLaResilience(actorInfluenceView(h), { rolled: false, failed: false })).toBe('sansBaseDeChance');
  });

  it('« Je te renie ! » retire 1 à la Fortune maximale sans toucher au Destin', () => {
    const h = en5e(heros());
    banc.setState({ party: [h], battle: null, ...reniementAPoser(h.id) });
    trancherLeReniement(banc.getState, true);
    const lu = banc.getState().party.find((c) => c.id === h.id)!;
    expect(reniementDu(banc.getState())).toBeNull();
    expect(fortuneMax(lu)).toBe(2);
    expect(lu.fate).toBe(5);
  });

  it('le début de séance remet la Fortune à son maximum 5e, pas au Destin', () => {
    const h = en5e(heros());
    h.fortune = 0;
    expect(restoreFortune(h).heros.fortune).toBe(3);
  });

  it('un Point de Résilience accordé pour toujours : la Résilience en 4e, le Destin en 5e (LDB 17 l.85 ; CRB 116 l.35)', () => {
    const gagner = (h: Combatant) => {
      const avant = [h.resilience ?? 0, h.fate ?? 0, (h[modeleDe(h).reserves.resilience] ?? 0)];
      varierLIndice(h, 'resilience', 1);
      return [h.resilience ?? 0, h.fate ?? 0, (h[modeleDe(h).reserves.resilience] ?? 0)].map((n, i) => n - avant[i]);
    };
    expect([gagner(heros()), gagner(en5e(heros()))]).toEqual([[1, 0, 1], [0, 1, 1]]);
  });

  it('la Détermination qu’un effet rend se plafonne à la Fortune maximale', () => {
    const h = en5e(heros());
    h.fortune = 1;
    varierLaReserve(h, 'determination', 1);
    expect(h.fortune).toBe(2);
    varierLaReserve(h, 'determination', 5);
    expect(h.fortune).toBe(3);
    expect(resolveMax(h)).toBe(fortuneMax(h));
  });

  it('un `attrMod{resolve}` gonfle la Fortune, reporté une seule fois', () => {
    const h = en5e(heros());
    const avant = maximaDesReserves(h);
    applyActiveEffect(h, { label: 'Obstiné', bonus: 0, attrMods: { resolve: 1 }, duration: { scale: 'rounds', left: 2 } }, []);
    reporterLaHausseDesMaxima(h, avant);
    expect(fortuneMax(h)).toBe(4);
    expect(h.fortune).toBe(4);
  });

  it('la fiche n\'affiche ni Résilience ni Détermination propres', () => {
    expect(reservesPropres(en5e(heros()))).toEqual({ resilience: null, determination: null });
  });
});

describe('Réserves d\'un héros 4e (LDB 17 l.41, l.53)', () => {
  it('Chance sur le Destin, Détermination sur la Résilience, dépense sur la Détermination', () => {
    const h = enCombat((c) => { c.resolve = 2; projeterLesEtats(c, [{ id: 'sonne', value: 1 }] as ConditionInstance[]); });
    expect(fortuneMax(h)).toBe(h.fate);
    expect(resolveMax(h)).toBe(h.resilience);
    const chance = h.fortune;
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'sonne');
    const lu = banc.getState().battle!.combatants.find((c) => c.id === h.id)!;
    expect(lu.resolve).toBe(1);
    expect(lu.fortune).toBe(chance);
    expect(reservesPropres(lu)).toEqual({ resilience: lu.resilience, determination: 1 });
  });
});
