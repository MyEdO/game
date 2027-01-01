import { idsDeTest } from '../engine/idsDeTest.testkit';
import { FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import type { Combatant, Weapon } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import type { TestResult } from '../engine/tests';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { spawnEnemy } from './monde/spawn';
import { seedBattleRng } from './battleRng';
import { applyAttackResult } from './combat/toucheDuCoup';
import { jouerLaFile } from './critiqueDeNavire.testkit';
import { createHero } from '../engine/character';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { isOutOfAction } from '../engine/poseDesEtats';
import { hasCondition } from '../engine/conditions';
import { critiquesDuCoup, relanceLaLocalisation } from '../engine/critical';
import { nomDe } from '../engine/nom';
import { TOUCHE_DE_TEST, coupDeTest } from '../engine/journal.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { issue } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Coup qui touche une cible à 0 Blessure, ou qui l'y amène : navire (MDG 70 l.5, l.23), bateau fluvial
 * (MSRC 29 l.5, l.31), véhicule routier (EDOC 047 l.25), Personnage selon `combat-aa-blessures`
 * (LDB 18 l.17, l.46 ; AA 45 l.15, l.43).
 */
const canon: Weapon = { label: 'Canon', type: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [] } as unknown as Weapon;
const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [] } as unknown as Weapon;
const sansDouble: TestResult = { roll: 6, target: 70, ...issue(5, true), isDouble: false };

const coque = (vehicule: string, id: string, current: number): Combatant => {
  const c = spawnEnemy({ vehicule }, id, { x: 9, y: 5 }, sourceDeLaGraine);
  poserLesBlessures(c, { ...c.wounds, current });
  return c;
};
const tireur = (): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Tireur', seed: 1 });
  h.pos = { x: 5, y: 5 };
  return h;
};
const touche = (woundsLost: number, over: Partial<AttackResult> = {}): AttackResult => coupDeTest(true, {
  attackerRoll: 41, netSL: 2, location: 'corps', damage: woundsLost, woundsLost,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, ...over,
});

const poser = (combatants: Combatant[]): void => {
  banc.setState({
    battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [] } as never,
    party: combatants.filter((c) => c.camp === 'groupe'), scene: emptyScene('scene-test', 20, 20), travelPlan: null, facing: {}, vessel: null,
    journal: [], pendingCascade: null, suspendedCascades: [],
  } as never);
};
/** Résout la fenêtre de Blessure critique empilée par le coup (dé de sévérité, Mort subite). */
const vider = (): void => {
  if (!banc.getState().pendingCascade) return;
  banc.getState().jetLancer('cascade');
  banc.getState().fenetreFermer('cascade');
};
const enJeu = (id: string): Combatant | undefined => banc.getState().battle?.combatants.find((c) => c.id === id);
const entrees = (): EntreeDuJournal[] => (banc.getState().battle?.log ?? []).map((e) => e.entree);
/** L'entrée du Critique qu'une coque sans table écarte (EDOC 047 l.25). */
const critiqueEcartee = (c: Combatant): EntreeDuJournal => ({ sorte: 'sansObjet', nom: nomDe(c), raison: { motif: 'critiqueEcartee', cause: 'sansTable' } });

describe('coup sur une coque à 0 Blessure', () => {
  beforeEach(() => { seedBattleRng(7); });

  it('un navire à 0 reste en jeu et ciblable ; tout coup qui le touche est un Critique (MDG 70 l.5)', () => {
    const h = tireur();
    const nav = coque('cogue', 'nav', 0);
    poser([h, nav]);
    expect(isOutOfAction(nav)).toBe(false);
    const res = rederivePassiveAttack(h, nav, canon, sansDouble, 'distance', { deFace: false });
    expect(res.hit).toBe(true);
    expect(res.critical, 'le Coup Critique seul').toBe(false);
    const avant = nav.criticalWounds ?? 0;
    applyAttackResult(banc.getState, banc.setState, h, nav, canon, res, { suite: { passe: PASSE } });
    jouerLaFile(banc.getState);
    expect(enJeu('nav'), 'la coque à 0 reste au combat').toBeTruthy();
    expect(enJeu('nav')!.criticalWounds ?? 0, 'le Critique de navire est appliqué à la coque').toBe(avant + 1);
    expect(entrees()).not.toContainEqual(critiqueEcartee(nav));
  });

  it('contrôle : un navire au-dessus de 0, coup sans double → pas de Critique', () => {
    const h = tireur();
    const nav = coque('cogue', 'nav', 20);
    poser([h, nav]);
    expect(rederivePassiveAttack(h, nav, canon, sansDouble, 'distance', { deFace: false }).critical).toBe(false);
  });

  it('un chariot à 0 ne prend pas de Critique (EDOC 047 l.25), même sur un double', () => {
    const h = tireur();
    const dil = coque('diligence', 'dil', 0);
    poser([h, dil]);
    const aZero = (c: Combatant) => critiquesDuCoup(c, { coupCritique: null, prise: true, current: 0, touche: true, relance: relanceLaLocalisation(c, { coupCritique: null, prise: true, current: 0 }), blessures: 0 }).critiques.length;
    expect(aZero(dil)).toBe(0);
    expect(aZero(coque('cogue', 'nav', 0)), 'contrôle : le navire à 0').toBe(1);
    expect(rederivePassiveAttack(h, dil, canon, sansDouble, 'distance', { deFace: false }).critical).toBe(false);
    const avant = dil.criticalWounds;
    applyAttackResult(banc.getState, banc.setState, h, dil, canon, touche(3, { critical: true, attackerRoll: 22 }), { suite: { passe: PASSE } });
    const apres = enJeu('dil')!;
    expect(apres.criticalWounds).toBe(avant);
    expect(entrees()).toContainEqual(critiqueEcartee(dil));
  });

  it('verrou MSRC 29 l.5, l.31 : barge à 5/60, coup sans double qui en retire 56 → aucun Critique ; le suivant, si', () => {
    const h = tireur();
    const barge = coque('barge-fluviale', 'barge', 5);
    poser([h, barge]);
    expect(barge.wounds.max).toBe(60);
    applyAttackResult(banc.getState, banc.setState, h, barge, canon, touche(56), { suite: { passe: PASSE } });
    const apres = enJeu('barge')!;
    expect(apres.wounds.current).toBe(0);
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(isOutOfAction(apres)).toBe(false);
    expect(critiquesDuCoup(apres, { coupCritique: null, prise: true, current: 0, touche: true, relance: relanceLaLocalisation(apres, { coupCritique: null, prise: true, current: 0 }), blessures: 0 }).critiques.map((c) => c.origine), 'à 0 : chaque nouveau coup est Critique').toEqual(['a-zero']);
  });
});

describe('Personnage : Critique par les Blessures et Mort subite selon combat-aa-blessures', () => {
  beforeEach(() => { seedBattleRng(7); });

  const figurant = (current: number): Combatant => {
    const f = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Figurant', seed: 2 });
    f.id = 'fig'; f.camp = 'ennemis'; f.porteurDeFiche = FICHE_DE_TEST; f.important = false; f.pos = { x: 6, y: 5 };
    poserLInventaire(f, []); f.loadouts = undefined; f.activeLoadoutId = undefined; recomputeLoadout(f); // sans armure : aucune Déviation (LDB 63 l.30)
    poserLesBlessures(f, { ...f.wounds, current });
    return f;
  };

  it("'aa' : un coup qui amène à 0 exact met le figurant hors de combat par la Mort subite, sans Critique (AA 45 l.43)", () => {
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    const h = tireur(); const f = figurant(5);
    poser([h, f]);
    applyAttackResult(banc.getState, banc.setState, h, f, hache, touche(5), { suite: { passe: PASSE } });
    vider();
    const apres = enJeu('fig')!;
    expect(apres.wounds.current).toBe(0);
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(isOutOfAction(apres)).toBe(true);
  });

  it("'ldb' : à 0 exact, pas de dépassement (LDB 18 l.17, l.46) → À Terre, en jeu", () => {
    const h = tireur(); const f = figurant(5);
    poser([h, f]);
    applyAttackResult(banc.getState, banc.setState, h, f, hache, touche(5), { suite: { passe: PASSE } });
    vider();
    const apres = enJeu('fig')!;
    expect(apres.wounds.current).toBe(0);
    expect(hasCondition(apres, 'inconscient')).toBe(false);
    expect(isOutOfAction(apres)).toBe(false);
  });

  it("'ldb' : le dépassement ouvre la Mort subite du figurant (contrôle)", () => {
    const h = tireur(); const f = figurant(5);
    poser([h, f]);
    applyAttackResult(banc.getState, banc.setState, h, f, hache, touche(6), { suite: { passe: PASSE } });
    vider();
    expect(isOutOfAction(enJeu('fig')!)).toBe(true);
  });
});
