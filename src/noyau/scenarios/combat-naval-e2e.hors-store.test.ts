import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { testScenarios } from '../../scenes/test-scenarios/index';
import { seedBattleRng } from '../../noyau/battleRng';
import { checkBattleOver } from '../../noyau/combatFlow';
import { resolveShipUnits } from '../../noyau/shipCrew';
import { rederivePassiveAttack } from '../../engine/combat';
import { loseWounds, isOutOfAction, appliquerMortSubite, poserEtatAAuteur } from '../../engine/conditions';
import { critiquesDuCoup, relanceLaLocalisation } from '../../engine/critical';
import { pathTo } from '../../noyau/monde/path';
import { moveEnv } from '../../noyau/monde/combatGeometry';
import { distanceDeContact } from '../../noyau/monde/footprint';
import { placeCombatant } from '../../noyau/monde/spawn';
import { currentTargetingMode } from '../../noyau/targetingModes';
import type { Combatant, Weapon } from '../../engine/types';
import type { Scene } from '../../noyau/monde/scene';
import type { BattleState } from '../../noyau/etat';
import type { TestResult } from '../../engine/tests';
import { makeRNG } from '../../engine/dice';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { issue } from '../../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const scen = testScenarios.find((s) => s.id === 'combat-naval')!;
const COGUE = 'enemy-enc-naval-0';

/** Lance le scénario par le lanceur du menu (`lancerLeScenario`, combat direct) ; les échéances de l'IA restent en
 *  attente sur le banc, qui ne les reprend pas : on PILOTE le combat pas à pas (jets déterministes). */
function launch(seed = 7): BattleState {
  seedBattleRng(seed);
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(scen, idsDeTest, banc.getState().catalogue));
  if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
  return banc.getState().battle!;
}

const byId = (b: BattleState, id: string) => b.combatants.find((c) => c.id === id)!;

/** Jet de touche RÉUSSI déterministe (le boarder/canonnier place ses coups) — la RÉSOLUTION (Dégâts, coque,
 *  Tailles, BE) reste celle du moteur réel via `rederivePassiveAttack`. */
const goodHit: TestResult = { roll: 6, target: 70, ...issue(5, true), isDouble: false };

/** Fait TRAVERSER `mover` jusqu'au contact de `target` : trouve une case adjacente ATTEIGNABLE (chemin réel,
 *  empreintes respectées), l'y place, et noue l'Engagement mutuel. Renvoie le chemin (preuve de traversée). */
function boardOnto(battle: BattleState, scene: Scene, mover: Combatant, target: Combatant): { x: number; y: number }[] | null {
  const env = moveEnv(battle, mover, catalogueDuProcessus());
  const t = target.pos!;
  const neigh = [
    { x: t.x - 1, y: t.y }, { x: t.x + 1, y: t.y }, { x: t.x, y: t.y - 1 }, { x: t.x, y: t.y + 1 },
    { x: t.x - 1, y: t.y - 1 }, { x: t.x + 1, y: t.y - 1 }, { x: t.x - 1, y: t.y + 1 }, { x: t.x + 1, y: t.y + 1 },
  ];
  for (const dest of neigh) {
    if (dest.x < 0 || dest.y < 0 || dest.x >= scene.dimensions.w || dest.y >= scene.dimensions.h) continue;
    const path = pathTo(scene, mover.pos!, dest, env);
    if (!path) continue;
    placeCombatant(mover, scene, dest);
    mover.engagedWith = [...new Set([...(mover.engagedWith ?? []), target.id])];
    target.engagedWith = [...new Set([...(target.engagedWith ?? []), mover.id])];
    return path;
  }
  return null;
}

/** Le boarder abat une cible au corps à corps (blessures RÉELLES du moteur), jusqu'à ce qu'elle soit hors de
 *  combat : LDB 18 l.46 ; AA 07 l.65, par `critiquesDuCoup` et `appliquerMortSubite`. Renvoie le nombre de coups
 *  portés (borné, anti-boucle). */
function meleeDown(attacker: Combatant, target: Combatant): number {
  const weapon = (attacker.weapons.find((w) => w.type === 'melee') ?? attacker.weapons[0]) as Weapon;
  let blows = 0;
  while (!isOutOfAction(target) && blows < 20) {
    const res = rederivePassiveAttack(attacker, target, weapon, goodHit, 'melee', { rng: makeRNG(1595) });
    const before = target.wounds.current;
    if (res.hit && res.woundsLost) loseWounds(target, res.woundsLost, null, [], null);
    const lost = res.woundsLost ?? 0;
    if (res.hit && critiquesDuCoup(target, { coupCritique: null, prise: true, current: before, touche: true, relance: relanceLaLocalisation(target, { coupCritique: null, prise: true, current: before }), blessures: lost }).mortSubite) appliquerMortSubite(target, null, []);
    blows++;
  }
  return blows;
}

/** Résout une éventuelle cascade de fin de combat (maladie/Corruption) pour atteindre l'écran de victoire. */
function settle(): void {
  checkBattleOver(() => banc.getState(), banc.setState);
  if (banc.getState().pendingCascade?.combatEndBoundary) {
    banc.getState().jetLancer('cascade');
    banc.getState().fenetreFermer('cascade');
  }
}

/**
 * Test PUR de la résolution NAVIRE-UNITÉ (abordage & naufrage) — les deux issues, indépendamment du scénario.
 */
describe('resolveShipUnits — le navire est une UNITÉ (naufrage OU abordage)', () => {
  const mk = (id: string, patch: Partial<Combatant> = {}): Combatant =>
    (blessuresSurLeProfil({ id, name: id, kind: 'ennemi', wounds: blessuresDeBase(10), conditions: [], weapons: [], ...patch })) as unknown as Combatant;

  it('coque à 0 PB sans État naufrage → reste en jeu, l\'équipage aussi (MDG 13 l.656)', () => {
    const hull = mk('h', { bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', wounds: blessuresDeBase(50, 0), crewIds: ['a', 'b'] });
    const a = mk('a'); const b = mk('b');
    resolveShipUnits([hull, a, b]);
    expect(isOutOfAction(hull)).toBe(false);
    expect(a.outOfRencontre).toBeFalsy();
    expect(b.outOfRencontre).toBeFalsy();
  });

  it('coque COULÉE (État naufrage, MDG 13 l.674) → l\'équipage encore debout passe par-dessus bord (outOfRencontre)', () => {
    const hull = mk('h', { bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', wounds: blessuresDeBase(50, 0), crewIds: ['a', 'b'], conditions: [{ id: 'naufrage', value: 1 }] as never });
    const a = mk('a'); const b = mk('b');
    const lines = resolveShipUnits([hull, a, b]);
    expect(a.outOfRencontre).toBe(true);
    expect(b.outOfRencontre).toBe(true);
    expect(lines.map((e) => (e.sorte === 'fait' ? e.fait : e)), 'un retrait par marin').toEqual(['a', 'b'].map((cible) => ({ genre: 'retrait', cible, camp: 'hostile', raison: 'naufrage', valeur: -1 })));
  });

  it('équipage TOUT vaincu → la coque intacte est prise et quitte le combat (outOfRencontre)', () => {
    const hull = mk('h', { bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', wounds: blessuresDeBase(50), crewIds: ['a', 'b'] });
    const a = mk('a', { dead: true }); const b = mk('b', { wounds: blessuresDeBase(10, 0), dead: true });
    const lines = resolveShipUnits([hull, a, b]);
    expect(hull.outOfRencontre).toBe(true);
    expect(isOutOfAction(hull)).toBe(true);
    expect(lines.map((e) => (e.sorte === 'fait' ? e.fait : e))).toEqual([{ genre: 'retrait', cible: 'h', camp: 'hostile', raison: 'prise', valeur: -1 }]);
  });

  it('coque SANS équipage déclaré → jamais « prise » d\'office (résolue par ses seules Blessures)', () => {
    const hull = mk('h', { bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', wounds: blessuresDeBase(50) });
    resolveShipUnits([hull]);
    expect(hull.outOfRencontre).toBeUndefined();
  });
});

/**
 * BOUT-EN-BOUT depuis le menu : l'ABORDAGE se joue vraiment (le boarder TRAVERSE, ENGAGE, VAINC l'équipage) et
 * la victoire se déclenche — la cogue est PRISE à l'abordage (elle n'est pas entamable en mêlée : table des Tailles).
 */
describe('Combat naval e2e — VICTOIRE par ABORDAGE', () => {
  it('le Tueur traverse jusqu\'aux pirates, les abat, et la cogue crewless est prise → victoire', () => {
    const battle = launch(11);
    const scene = banc.getState().scene!;
    const tueur = byId(battle, 'tueur-de-test'); // boarder de mêlée (le Tueur du groupe d'arène)
    const cogue = byId(battle, COGUE);
    const crewIds = [...cogue.crewIds!];

    // au départ, personne n'a gagné, et la cogue compte comme un ennemi vivant
    expect(battle.over).toBeFalsy();
    expect(checkBattleOver(() => banc.getState(), banc.setState)).toBe(false);

    for (const id of crewIds) {
      const pirate = byId(battle, id);
      const path = boardOnto(battle, scene, tueur, pirate); // TRAVERSÉE : chemin réel jusqu'au contact
      expect(path, `abordage injouable : aucun chemin vers ${id}`).not.toBeNull();
      expect(distanceDeContact(banc.getState().scene, tueur, pirate)).toBeLessThanOrEqual(1); // ENGAGÉ
      const blows = meleeDown(tueur, pirate); // VAINCU au corps à corps
      expect(isOutOfAction(pirate), `le pirate ${id} n'est pas tombé en ${blows} coups`).toBe(true);
    }

    // équipage vaincu → la cogue (invulnérable en mêlée) est PRISE, plus aucun ennemi debout → VICTOIRE
    settle();
    const b2 = banc.getState().battle!;
    expect(isOutOfAction(byId(b2, COGUE))).toBe(true); // prise à l'abordage
    expect(b2.over).toBe('victoire');
  });
});

/**
 * AFFORDANCE réelle du tir de pièce servie (le chemin JOUEUR : survol/clic passe par `currentTargetingMode`
 * → `attackAffordance` → `attackPlan(weaponUid)` → `firedAttackBlock`, PAS `firedAttackBlock` isolé). Le canon
 * (pierrier, 30 m, arc tribord) est armé via `selectedAttack='poste'` ; on déplace la cogue pour prouver les
 * trois verdicts distincts : à portée dans l'arc → `ok` ; au-delà de la bande Extrême → `range` ; hors arc → `arc`.
 */
describe('Affordance de tir de pièce servie — ok / range / arc (chemin joueur)', () => {
  const arm = (): { get: () => ReturnType<typeof banc.getState>; gunner: Combatant; cogue: Combatant; barge: Combatant } => {
    launch(7);
    const get = () => banc.getState();
    const battle = get().battle!;
    const gunner = battle.combatants.find((c) => c.kind === 'heros' && c.mannedPoste)!;
    const cogue = byId(battle, COGUE);
    const barge = byId(battle, 'enemy-enc-naval-4');
    expect(get().facing[barge.id]).toBe('N'); // cap authoré appliqué (arc tribord = plein Est)
    gunner.pos = { x: 3, y: 6 }; // à bord de la barge (arc mesuré depuis la coque/le cap, pas depuis le canonnier)
    banc.setState({ battle: { ...battle, action: null, acted: false, selectedAttack: 'poste' } });
    return { get, gunner, cogue, barge };
  };
  const affordanceKind = (get: () => ReturnType<typeof banc.getState>, gunner: Combatant, cogue: Combatant) =>
    currentTargetingMode(get).affordance!(get, gunner, cogue);

  it('cible à portée dans l’arc tribord → ok', () => {
    const { get, gunner, cogue } = arm();
    cogue.pos = { x: 13, y: 6 }; // plein Est, ~20 m ≤ 30 m
    expect(affordanceKind(get, gunner, cogue).kind).toBe('ok');
  });

  it('cible au-delà de la portée Extrême (Portée ×3 = 90 m) → range', () => {
    const { get, gunner, cogue } = arm();
    // La portée Extrême du pierrier (90 m = 45 cases à 2 m) dépasse la scène d'abordage (18 cases). On élargit
    // le champ NAVIGABLE (mer ouverte) : les cases hors du calque original se résolvent en 'sol' (non opaque,
    // cf. tileAt) → LdV dégagée jusqu'à la cible ; sans cela un bord de carte ('mur') masquerait le refus de PORTÉE.
    banc.setState({ scene: { ...get().scene!, dimensions: { ...get().scene!.dimensions, w: 80 } } });
    cogue.pos = { x: 60, y: 6 }; // plein Est, 57 cases ≈ 114 m > 90 m
    const aff = affordanceKind(get, gunner, cogue);
    expect(aff.kind).toBe('invalid');
    expect(aff.kind === 'invalid' && aff.reason).toBe('range');
  });

  it('cible à portée mais hors de l’arc (bâbord, cap Nord) → arc', () => {
    const { get, gunner, cogue } = arm();
    cogue.pos = { x: 1, y: 6 }; // à l’Ouest de la barge = bâbord → hors de l’arc tribord de la pièce
    const aff = affordanceKind(get, gunner, cogue);
    expect(aff.kind).toBe('invalid');
    expect(aff.kind === 'invalid' && aff.reason).toBe('arc');
  });
});

/**
 * BOUT-EN-BOUT : victoire par le NAUFRAGE — la bordée (artillerie servie) coule la cogue, dont l'équipage passe
 * par-dessus bord. On tire depuis le canon SERVI du poste (arme d'artillerie dérivée), résolution moteur réelle.
 */
describe('Combat naval e2e — VICTOIRE par NAUFRAGE', () => {
  it('les pierriers coulent la cogue ; l\'équipage sombre avec elle → victoire', () => {
    const battle = launch(23);
    const cogue = byId(battle, COGUE);
    // canonnier + son pierrier SERVI (arme d'artillerie dérivée par applyShipPostes au démarrage)
    const gunner = battle.combatants.find((c) => c.kind === 'heros' && c.mannedPoste)!;
    expect(gunner).toBeTruthy();
    const piece = gunner.weapons.find((w) => w.subType === 'armes-de-siege')! as Weapon;
    expect(piece).toBeTruthy();

    let shots = 0;
    while (cogue.wounds.current > 0 && shots < 20) {
      const res = rederivePassiveAttack(gunner, cogue, piece, goodHit, 'distance', { rng: makeRNG(1595) });
      if (res.hit && res.woundsLost) loseWounds(cogue, res.woundsLost, null, [], null);
      shots++;
    }
    expect(cogue.wounds.current).toBe(0); // coque à 0 par l'artillerie (Dégâts − BE − Blindage)
    // MDG 13 l.656 : à 0, la coque reste en jeu et tout coup est un Critique.
    expect(isOutOfAction(cogue)).toBe(false);
    expect(critiquesDuCoup(cogue, { coupCritique: null, prise: true, current: 0, touche: true, relance: relanceLaLocalisation(cogue, { coupCritique: null, prise: true, current: 0 }), blessures: 0 }).critiques.map((c) => c.origine)).toEqual(['a-zero']);
    settle();
    expect(banc.getState().battle!.over).toBeFalsy();
    // MDG 13 l.674 : l'Indice d'Inondation égal à l'Endurance la coule (chaîne Voie d'eau → naufrage : naval-damage.test).
    poserEtatAAuteur(byId(banc.getState().battle!, COGUE), 'naufrage', 1, null);

    settle();
    const b2 = banc.getState().battle!;
    // équipage passé par-dessus bord (outOfRencontre) → plus aucun ennemi debout → VICTOIRE
    for (const id of cogue.crewIds!) expect(isOutOfAction(byId(b2, id))).toBe(true);
    expect(b2.over).toBe('victoire');
  });
});
