import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { draineCascade } from './cascade.testkit';
import { findCritEntrySuffered } from '../engine/critical';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { ArmourPoints, Weapon } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Martyr : LDB 43 l.107 ; le Critique reste sur la cible : LDB 14 l.3, LDB 13 l.159. */

const SANS_PA: ArmourPoints = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
/** Arme Inoffensive (LDB 62 l.325) : aucune Blessure minimale. */
const gourdin = { label: 'Gourdin', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [{ id: 'inoffensive' }] } as unknown as Weapon;

interface Coup { sl: number; critical: boolean; martyr?: boolean; arme?: Weapon; endurance?: number; endurancePretre?: number; pa?: number; pbPretre?: number; immunite?: string }

/** Une touche de `sl` DR sur la cible, gardée ou non par un prêtre sous Martyr, par la couture du jeu
 *  (`rederivePassiveAttack` → `applyHit`). */
function touche({ sl, critical, martyr = true, arme = epee, endurance, endurancePretre, pa = 0, pbPretre, immunite }: Coup) {
  banc.getState().ensemencerLeTirage(7);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
  banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [] });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const [cible, pretre] = b.combatants.filter((c) => c.camp === 'ennemis');
  for (const c of [cible, pretre]) { poserLInventaire(c, (c.items ?? []).filter((i) => i.kind !== 'armor')); c.armour = { ...SANS_PA }; poserLesBlessures(c, blessuresDeBase(20, 20, c)); }
  cible.important = pretre.important = true; // LDB 18 l.44 : hors Mort subite
  cible.armour = { tete: pa, corps: pa, brasG: pa, brasD: pa, jambeG: pa, jambeD: pa };
  if (endurance != null) cible.characteristics = { ...cible.characteristics, endurance };
  if (endurancePretre != null) pretre.characteristics = { ...pretre.characteristics, endurance: endurancePretre };
  if (pbPretre != null) poserLesBlessures(pretre, { ...pretre.wounds, current: pbPretre });
  if (immunite) cible.traits = [...(cible.traits ?? []), { id: 'immunite', arg: immunite }];
  if (martyr) cible.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: pretre.id, ajoutAuBE: { bonusOf: 'endurance' } } }] as never;
  const res = rederivePassiveAttack(H, cible, arme, { roll: critical ? 44 : 45, target: 90, success: true, sl, isDouble: critical } as never, 'melee', {}, 'corps');
  applyAttackResult(banc.getState, banc.setState, H, cible, arme, res, { suite: { passe: PASSE } });
  draineCascade(banc.getState);
  const apres = banc.getState().battle!.combatants;
  return { res, cible: apres.find((c) => c.id === cible.id)!, pretre: apres.find((c) => c.id === pretre.id)!, journal: banc.getState().battle!.log.map((l) => texteRedige(l.entree)), entrees: banc.getState().battle!.log.map((l) => l.entree) };
}

describe('Martyr : les Dégâts au prêtre, le Critique à la cible', () => {

  it('sans Critique : la cible reste intacte, le prêtre encaisse', () => {
    const { res, cible, pretre } = touche({ sl: 2, critical: false });
    expect(res).toMatchObject({ hit: true, critical: false });
    expect(cible.wounds.current).toBe(20);
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(pretre.wounds.current).toBeLessThan(20);
  });

  it('la perte du prêtre : une Blessure critique à la Localisation de la touche au-delà de 0, aucune à 0 pile (LDB 18 l.17, l.53)', () => {
    const perdues = 20 - touche({ sl: 2, critical: false }).pretre.wounds.current;
    const [pile, excedent] = [perdues, perdues - 1].map((pbPretre) => touche({ sl: 2, critical: false, pbPretre }));
    expect(pile!.pretre.criticalWounds ?? 0).toBe(0);
    expect(excedent!.pretre.criticalWounds).toBe(1);
    expect(excedent!.res.location).toBe('corps');
    expect(excedent!.pretre.critEntriesSuffered!.map((id) => findCritEntrySuffered(id)?.table)).toEqual(['corps']);
    expect(excedent!.cible.criticalWounds ?? 0).toBe(0);
  });

  it('un coup que l’Immunité de la cible annule n’ôte rien au prêtre non plus (LDB 85 l.174)', () => {
    const masse = { ...epee, label: 'Masse', shape: { id: 'masse' } } as Weapon;
    const { res, cible, pretre } = touche({ sl: 2, critical: false, arme: masse, immunite: 'armes-contondantes' });
    expect(res).toMatchObject({ hit: true, sansPrise: 'immunite' });
    expect([cible.wounds.current, pretre.wounds.current]).toEqual([20, 20]);
    expect(touche({ sl: 2, critical: false, arme: masse }).pretre.wounds.current).toBeLessThan(20);
  });

  it('avec Critique : le Critique frappe la cible, qui ne perd aucune Blessure des Dégâts de la touche', () => {
    const faible = touche({ sl: 2, critical: true });
    const fort = touche({ sl: 6, critical: true });
    expect(faible.res.critical).toBe(true);
    expect(faible.cible.criticalWounds).toBe(1);
    expect(fort.cible.criticalWounds).toBe(1);
    // Les Dégâts ne la touchent pas : la plus forte touche lui laisse les mêmes Blessures.
    expect(fort.cible.wounds.current).toBe(faible.cible.wounds.current);
    expect(fort.pretre.wounds.current).toBeLessThan(faible.pretre.wounds.current);
  });

  it('avec Critique : le prêtre encaisse une seule fois, malgré la fenêtre du Critique', () => {
    const critique = touche({ sl: 2, critical: true });
    expect(critique.cible.criticalWounds).toBe(1);
    expect(critique.pretre.wounds.current).toBe(touche({ sl: 2, critical: false }).pretre.wounds.current);
  });

  it('Critique dévié (LDB 63 l.30) : la Déviation ne réinjecte aucun Dégât de la touche', () => {
    const { cible } = touche({ sl: 6, critical: true, pa: 1 });
    expect(cible.criticalWounds ?? 0).toBe(0);
    expect(Object.values(cible.armour ?? {}).reduce((t, n) => t + n, 0), 'un PA sacrifié').toBe(5);
    expect(cible.wounds.current).toBe(20);
  });

  it('touche à 0 Blessure (arme Inoffensive) : ses Dégâts vont quand même au prêtre', () => {
    const { res, pretre } = touche({ sl: 2, critical: false, arme: gourdin, endurance: 90, endurancePretre: 10 });
    expect(res).toMatchObject({ hit: true, woundsLost: 0 });
    expect(res.damage).toBeGreaterThan(0);
    expect(pretre.wounds.current).toBeLessThan(20);
  });

  it('le prêtre tombé à 0 Blessure : le fait de son État À Terre suit la ligne des Dégâts encaissés (LDB 18 l.15 ; #4911)', () => {
    const { pretre, journal, entrees } = touche({ sl: 2, critical: false, pbPretre: 1 });
    expect(pretre.wounds.current).toBe(0);
    const iMartyr = journal.findIndex((l) => l.includes('Martyr :'));
    const aTerre = entrees.flatMap((e, i) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'a-terre' && e.fait.cible === pretre.id ? [i] : []));
    expect(aTerre, 'le fait d’À Terre, une fois').toHaveLength(1);
    expect(aTerre[0]).toBeGreaterThan(iMartyr);
    expect(iMartyr).toBeGreaterThanOrEqual(0);
  });

  it('le prêtre tombé à 0 sur un Coup Critique : ses lignes se disent une fois, malgré le tirage de la nouvelle Localisation (LDB 18 l.53)', () => {
    const { pretre, cible, journal, entrees } = touche({ sl: 2, critical: true, pbPretre: 1 });
    expect(pretre.wounds.current).toBe(0);
    expect(cible.criticalWounds).toBe(1);
    expect(journal.filter((l) => l.includes('Martyr :'))).toHaveLength(1);
    expect(entrees.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'a-terre' && e.fait.cible === pretre.id)).toHaveLength(1);
  });

  it('témoin sans Martyr : la plus forte touche coûte des Blessures à la cible', () => {
    expect(touche({ sl: 6, critical: true, martyr: false }).cible.wounds.current)
      .toBeLessThan(touche({ sl: 2, critical: true, martyr: false }).cible.wounds.current);
  });
});
