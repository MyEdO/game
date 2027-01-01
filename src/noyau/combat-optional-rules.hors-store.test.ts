import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { draineCascade } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { instantaneAvantLeCoup } from './combat/critique';
import { faitsAuJet } from './combat/deroulementDesCritiques';
import { attackEnv } from './combat/environnement';
import { engagesDuTirDansLaMelee } from './combat/arme';
import { seedBattleRng } from './battleRng';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDeCibleInconsciente } from './coupHorsBataille.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { resolveMelee } from '../engine/toucheResolue';
import { makeRNG } from '../engine/dice';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { desDe } from '../engine/dice.testkit';
import { PASSE } from './laissezPasser.testkit';
import { MAIN_RENDUE } from './effets/marche';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

const hero = (p: Partial<Combatant>): Combatant =>
  (combattantDeTest({
    id: 'h1', label: 'Hardi', camp: 'groupe', characteristics: CHARS,
    wounds: blessuresDeBase(15), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    engagedWith: [], pos: { x: 0, y: 0 }, size: 'moyenne', weapons: [], items: [], fate: 0,
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }));

const enemy = (p: Partial<Combatant>): Combatant =>
  (combattantDeTest({
    id: 'e1', label: 'Brute', camp: 'ennemis', important: true /* LDB 18 l.44 : hors Mort subite */, characteristics: CHARS,
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    engagedWith: [], pos: { x: 1, y: 0 }, size: 'moyenne',
    weapons: [{ label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as Weapon], items: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }));

function setBattle(combatants: Combatant[]): BattleState {
  const battle: BattleState = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  const scene = emptyScene('scene-test', undefined, undefined, banc.getState().catalogue);
  banc.setState({ battle, mode: 'battle', scene, gameTime: 12 * 60, pendingCascade: null, pendingFateSave: null });
  return battle;
}

// ── Règle 1 : « Sur la Défensive » (combat-sur-la-defensive, LDB 13 l.108-110) ──
describe('combat-sur-la-defensive — Action « Sur la Défensive » (LDB 13 l.108-110)', () => {
  it('défaut (true) : prendreLaDefensive tient la Compétence de la meilleure défense et consomme l’Action', () => {
    const h = hero({});
    setBattle([h, enemy({})]);
    banc.getState().prendreLaDefensive();
    const st = banc.getState().battle!;
    expect(st.combatants.find((c) => c.id === 'h1')!.defensiveStance).toEqual({ id: 'corps-a-corps', spec: 'bagarre' });
    expect(st.acted).toBe(true);
  });

  it('désactivée : l’Action est refusée (pas de defensiveStance, Action intacte)', () => {
    const catalogue = catalogueDeTest({
      ...livreDe(banc.getState().catalogue),
      regles: { 'combat-sur-la-defensive': false },
    });
    banc.setState({ catalogue });
    const h = hero({});
    setBattle([h, enemy({})]);
    banc.getState().prendreLaDefensive();
    const st = banc.getState().battle!;
    expect(st.combatants.find((c) => c.id === 'h1')!.defensiveStance).toBeUndefined();
    expect(st.acted).toBe(false); // Action non consommée
  });
});

// ── Règle 2 : « Déviation Critique » (combat-deviation-critique, LDB 63 l.30) ──
describe('combat-deviation-critique — offre de Déviation Critique (LDB 63 l.30)', () => {
  beforeEach(() => { seedBattleRng(424242); });

  const critWeapon: Weapon = { label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] };
  // `critLocation: 'corps'` fige la localisation re-tirée du Critique (LDB 18 l.55, #80) sur la zone armée
  // → la Déviation (#43.2, gatée sur cette localisation) y est offerte/sacrifiée de façon déterministe.
  const critRes = (): AttackResult => (naitreLaTouche({
    attackerRoll: 12, netSL: 4, location: 'corps', damage: 8, woundsLost: 3,
    critical: true, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'corps'));

  it('le même coup laisse ses Blessures en attente selon le catalogue donné à son aperçu', () => {
    reglerLaPartie('combat-deviation-critique', false);
    const e = enemy({});
    const h = hero({ armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 } });
    setBattle([e, h]);
    const etat = banc.getState();
    const coup = critRes();
    const avecDeviation = catalogueDuBanc({ 'combat-deviation-critique': true });

    expect(faitsAuJet(etat, coup, critWeapon, e, h, undefined, false))
      .toContainEqual(expect.objectContaining({ genre: 'blessures', cible: h.id }));
    expect(faitsAuJet({ ...etat, catalogue: avecDeviation }, coup, critWeapon, e, h, undefined, false))
      .not.toContainEqual(expect.objectContaining({ genre: 'blessures', cible: h.id }));
    expect(h.armour.corps).toBe(3);
  });

  it('défaut (true) : un héros blindé encaissant un Critique → SUSPEND (étape de déviation)', () => {
    const e = enemy({});
    const h = hero({ armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 } });
    setBattle([e, h]);
    const suspended = applyAttackResult(banc.getState, banc.setState, e, h, critWeapon, critRes(), { suite: { passe: PASSE } });
    expect(suspended).toBe(MAIN_RENDUE);
    const dev = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'deviation');
    expect(dev).toBeTruthy();
  });

  it('désactivée : pas d’offre de déviation → le Critique est subi directement (criticalWounds +1)', () => {
    reglerLaPartie('combat-deviation-critique', false);
    const e = enemy({});
    const h = hero({ armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 }, criticalWounds: 0 });
    setBattle([e, h]);
    const suspended = applyAttackResult(banc.getState, banc.setState, e, h, critWeapon, critRes(), { suite: { passe: PASSE } });
    // La sévérité se tire toujours dans SA fenêtre (#1426) ; c'est la DÉCISION qui disparaît : l'étape
    // ne porte AUCUNE voie, donc le Critique est subi tel quel.
    expect(suspended).toBe(MAIN_RENDUE);
    const dev = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(dev).toHaveLength(1);
    expect(dev[0].options, 'règle désactivée → aucune voie de Déviation').toBeUndefined();
    draineCascade(banc.getState);
    const hh = banc.getState().battle!.combatants.find((c) => c.id === 'h1')!;
    expect(hh.criticalWounds ?? 0).toBe(1); // Critique subi
    expect(hh.armour.corps).toBe(3);        // PA intacte (pas de déviation)
  });

  it('désactivée : un ENNEMI blindé ne dévie plus automatiquement (subit le Critique)', () => {
    reglerLaPartie('combat-deviation-critique', false);
    const e = enemy({ armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 }, criticalWounds: 0 });
    const h = hero({});
    setBattle([h, e]);
    applyAttackResult(banc.getState, banc.setState, h, e, critWeapon, critRes(), { suite: { passe: PASSE } });
    draineCascade(banc.getState); // aucun siège ne tient l'ennemi : sa table est résolue d'office
    const ee = banc.getState().battle!.combatants.find((c) => c.id === 'e1')!;
    expect(ee.armour.corps).toBe(3);          // PA intacte (pas d'auto-déviation)
    expect(ee.criticalWounds ?? 0).toBe(1);   // Critique subi
  });

  // Test OPPOSÉ (LDB 14 l.3) : la déviation auto de l'ENNEMI passe par `enemyAutoDeviate`, gardée par la règle. Armure
  // uniforme sur toutes les localisations → la loc 1d100 frais du Critique sec porte toujours de la PA.
  const armoured = { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 };
  const apSum = (c: Combatant) => Object.values(c.armour).reduce((a, b) => a + b, 0);

  it('opposé : ENNEMI blindé dévie AUTO quand la règle est ON (−1 PA, Critique ignoré)', () => {
    const e = enemy({ armour: { ...armoured }, criticalWounds: 0 });
    const h = hero({});
    setBattle([h, e]);
    applyCoupCritiqueSec(banc.getState, banc.setState, e, 11, 'double', { attackerId: h.id }, [], h, instantaneAvantLeCoup(e));
    draineCascade(banc.getState);
    const ee = banc.getState().battle!.combatants.find((c) => c.id === 'e1')!;
    expect(ee.criticalWounds ?? 0).toBe(0); // Critique dévié
    expect(apSum(ee)).toBe(17);             // une zone −1 PA
  });

  it('opposé désactivé : ENNEMI blindé ne dévie PLUS (subit le Critique sec — bug rule-gate)', () => {
    reglerLaPartie('combat-deviation-critique', false);
    const e = enemy({ armour: { ...armoured }, criticalWounds: 0 });
    const h = hero({});
    setBattle([h, e]);
    applyCoupCritiqueSec(banc.getState, banc.setState, e, 11, 'double', { attackerId: h.id }, [], h, instantaneAvantLeCoup(e));
    draineCascade(banc.getState);
    const ee = banc.getState().battle!.combatants.find((c) => c.id === 'e1')!;
    expect(ee.criticalWounds ?? 0).toBe(1); // Critique subi (pas d'auto-déviation)
    expect(apSum(ee)).toBe(18);             // PA toute intacte
  });
});

// ── Règle 3 : « Tir dans un corps à corps » (combat-tir-dans-la-melee, LDB 14 l.110-114) ──
describe('combat-tir-dans-la-melee — −20 + tir égaré (LDB 14 l.110-114)', () => {
  const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] } as Weapon;

  // « Tir dans la mêlée » = la cible est Engagée avec un ALLIÉ du tireur. Tireur HÉROS (arc), cible
  // ENNEMIE engagée avec un autre HÉROS (le combattant de mêlée du groupe).
  function meleeShotSetup() {
    const shooter = hero({ id: 'h1', pos: { x: 0, y: 0 }, weapons: [bow] });
    const targetEnemy = enemy({ id: 'e1', pos: { x: 5, y: 0 }, engagedWith: ['h2'] });
    const allyHero = hero({ id: 'h2', label: 'Allié', pos: { x: 6, y: 0 } });
    setBattle([shooter, targetEnemy, allyHero]);
    return { shooter, targetEnemy, allyHero };
  }

  it('défaut (true) : la cible Engagée avec un allié → l’allié parmi les engagés + ligne −20', () => {
    const { shooter, targetEnemy } = meleeShotSetup();
    const e = attackEnv(banc.getState, shooter, targetEnemy, bow);
    expect(engagesDuTirDansLaMelee(banc.getState().battle!, shooter, targetEnemy).map((c) => c.id)).toEqual(['h2']);
    expect(ligneDe(e.env, refDeRegle('tir-dans-un-combat-au-corps-a-corps'))).toMatchObject({ value: -20 });
  });

  it('désactivée : pas de −20 NI tir dévié (aucun engagé)', () => {
    reglerLaPartie('combat-tir-dans-la-melee', false);
    const { shooter, targetEnemy } = meleeShotSetup();
    const e = attackEnv(banc.getState, shooter, targetEnemy, bow);
    expect(engagesDuTirDansLaMelee(banc.getState().battle!, shooter, targetEnemy)).toEqual([]);
    expect(ligneDe(e.env, refDeRegle('tir-dans-un-combat-au-corps-a-corps'))).toBeUndefined(); // pas de malus
  });
});

// ── Règle 4 : « Cible Inconsciente » (combat-cible-inconsciente, LDB 16 l.113) ──
describe('combat-cible-inconsciente — cible Inconsciente (LDB 16 l.113)', () => {
  beforeEach(() => { seedBattleRng(7); });

  const sword: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 3 }, qualities: [] } as Weapon;

  it('défaut (critique) : resolveMelee NE marque PAS autoKill (comportement RAW = Critique)', () => {
    const atk = enemy({});
    const def = hero({ conditions: [{ id: 'inconscient', value: 1 }] });
    const res = resolveMelee(atk, def, sword, desDe(makeRNG(1)), { defense: 'aucune' }, banc.getState().catalogue);
    expect(res.autoKill).toBeFalsy();
    expect(res.hit).toBe(true);
    expect(res.critical).toBe(true); // helpless → réussite critique (RAW)
  });

  it('mort-auto : resolveMelee marque autoKill sur une cible Inconsciente en MÊLÉE', () => {
    const atk = enemy({});
    const def = hero({ conditions: [{ id: 'inconscient', value: 1 }] });
    const res = resolveMelee(atk, def, sword, desDe(makeRNG(1)), { defense: 'aucune' }, catalogueDeCibleInconsciente('mort-auto'));
    expect(res.autoKill).toBe(true);
    expect(res.hit).toBe(true);
  });

  it('mort-auto + mêlée : applyAttackResult TUE une cible SANS Destin (dead via chemin normal)', () => {
    const atk = hero({ id: 'h1', pos: { x: 0, y: 0 } });
    const victim = enemy({ id: 'e1', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(20), conditions: [{ id: 'inconscient', value: 1 }] });
    setBattle([atk, victim]);
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 10, netSL: 5, location: 'tete', damage: 12, woundsLost: 5,
      critical: true, advantageTo: null, defenderDefeated: false, autoKill: true, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    const suspended = applyAttackResult(banc.getState, banc.setState, atk, victim, sword, res, { suite: { passe: PASSE } });
    expect(suspended).toBeUndefined();
    const v = banc.getState().battle!.combatants.find((c) => c.id === 'e1')!;
    expect(v.dead).toBe(true);            // mort par le chemin normal (finalizeHeroDeath)
    expect(v.wounds.current).toBe(0);
    expect(banc.getState().pendingFateSave).toBeNull(); // ennemi : pas de Destin
  });

  it('mort-auto + mêlée : un HÉROS à Destin déclenche le sauvetage (pendingFateSave), pas une mort sèche', () => {
    const atk = enemy({ id: 'e1', pos: { x: 0, y: 0 } });
    const victim = hero({ id: 'h1', pos: { x: 1, y: 0 }, fate: 2, wounds: blessuresDeBase(12), conditions: [{ id: 'inconscient', value: 1 }] });
    setBattle([atk, victim]);
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 10, netSL: 5, location: 'tete', damage: 12, woundsLost: 5,
      critical: true, advantageTo: null, defenderDefeated: false, autoKill: true, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    const suspended = applyAttackResult(banc.getState, banc.setState, atk, victim, sword, res, { suite: { passe: PASSE } });
    expect(suspended, 'l’après-coup attend le choix (LDB 17 l.32)').toBe(MAIN_RENDUE);
    const v = banc.getState().battle!.combatants.find((c) => c.id === 'h1')!;
    expect(v.dead).toBeFalsy();                                    // pas de mort sèche
    expect(banc.getState().pendingFateSave).not.toBeNull();    // sauvetage par Destin proposé
    expect(banc.getState().pendingFateSave!.heroId).toBe('h1');
    expect(banc.getState().pendingFateSave!.source).toBe('hit');
  });
});
