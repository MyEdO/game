/**
 * « Petites Prières » (LDB 25 l.20-22) — câblage effet de scène : un NON-Béni qui prie sur un site
 * sacré peut être exaucé (1d100 secret, seuil relevé par la Compétence Prière) ; exaucé → la récompense
 * authorée (Flow) s'applique. Gaté par l'option `priere-petites`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, afterEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { flowFromEffects } from './monde/flow';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { hasTalent } from '../engine/canauxDeMagie';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import { entreeDeRefus } from '../engine/journal';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { draineEtapes } from './cascade.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const reward = flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 50 }] }]);

/** Un héros NON-Béni à `advances` Augmentations de Prière (200 : seuil très haut, « entendu » garanti). */
function laypersonSurePray(advances = 200): Combatant {
  const p = tousLesHerosDeScenario(idsDeTest).find((h) => !hasTalent(h as Combatant, 'beni', banc.getState().catalogue))! as Combatant;
  const sk = p.skills.find((s) => s.id === 'priere');
  if (sk) sk.advances = advances; else p.skills.push({ id: 'priere', characteristic: 'sociabilite', advances } as never);
  p.xp = 0;
  return p;
}

afterEach(() => seedBattleRng(1));

/** Joue la prière d'un priant sans Prière (seuil 1), son d100 tombé sur `de` ; rend ce que ses étapes montrent. */
function prierAuDe(de: number): unknown[] {
  reglerLaPartie('priere-petites', true);
  const p = laypersonSurePray(0);
  banc.setState({ party: [p], journal: [] });
  poserBattleRng(deDeLaPartie(deFixe(de)));
  applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: p.id, reward }]);
  return draineEtapes(banc.getState).map((e) => ({ kind: e.kind, spec: e.de?.spec, auMJ: e.de?.auMJ }));
}


describe('Petites Prières (LDB 25) — effet de scène', () => {
  it('option active + non-Béni entendu : la récompense authorée s’applique', () => {
    reglerLaPartie('priere-petites', true);
    const p = laypersonSurePray();
    banc.setState({ party: [p], journal: [] });
    banc.getState().ensemencerLeTirage(1);
    applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: p.id, reward }]);
    draineEtapes(banc.getState);
    expect(banc.getState().party[0].xp).toBe(50);
  });

  it('un d100 que le MJ seul lit : à 01 il ouvre la récompense, à 50 rien d’autre (LDB 25 l.22)', () => {
    const leDe = [{ kind: 'effetDe', spec: { n: 1, sides: 100 }, auMJ: true }];
    expect([prierAuDe(1), banc.getState().party[0].xp]).toEqual([leDe, 50]);
    expect([prierAuDe(50), banc.getState().party[0].xp, banc.getState().journal]).toEqual([leDe, 0, []]);
  });

  it('option désactivée : aucun effet (rien n’est joué)', () => {
    reglerLaPartie('priere-petites', false);
    const p = laypersonSurePray();
    banc.setState({ party: [p], journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: p.id, reward }]);
    expect(banc.getState().party[0].xp).toBe(0);
    expect(banc.getState().journal).toHaveLength(0);
  });

  it('un Béni est renvoyé à la prière normale : le refus `priantBeni` au journal, sans récompense', () => {
    reglerLaPartie('priere-petites', true);
    const beni = combattantDeTest({ id: 'beni', label: 'Ulrike', camp: 'groupe', xp: 0, talents: [{ talentId: 'beni', spec: 'sigmar', times: 1 }] });
    banc.setState({ party: [beni], journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: beni.id, reward }]);
    expect(banc.getState().party[0].xp).toBe(0);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'priantBeni', qui: nomDe(beni) })]);
  });
});
