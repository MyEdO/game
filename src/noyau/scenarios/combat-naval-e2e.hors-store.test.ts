import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { testScenarios } from '../../scenes/test-scenarios/index';
import { seedBattleRng } from '../../noyau/battleRng';
import { applyAttackResult, checkBattleOver, resolveAttack } from '../../noyau/combatFlow';
import { draineCascade } from '../../noyau/cascade.testkit';
import { garanti } from '../../lib/garanti';
import { resolveShipUnits } from '../../noyau/shipCrew';
import { rederivePassiveAttack } from '../../engine/combat';
import { loseWounds, isOutOfAction, poserLEtat } from '../../engine/conditions';
import { critiquesDuCoup, relanceLaLocalisation } from '../../engine/critical';
import { pathTo, type Pt } from '../../noyau/monde/path';
import { moveEnv } from '../../noyau/monde/combatGeometry';
import { distanceDeContact } from '../../noyau/monde/footprint';
import { currentTargetingMode } from '../../noyau/targetingModes';
import { capEnCombat, pontsAuContact, provenanceDesNavires } from '../../noyau/planDeNavire';
import { manoeuvrerLeNavirePose } from '../../noyau/shipManeuver';
import { capaciteDuPas } from '../../noyau/aretes';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import type { BattleState } from '../../noyau/etat';
import type { Scene } from '../../noyau/monde/scene';
import { buildScene } from '../../noyau/mapSpec';
import type { TestResult } from '../../engine/tests';
import { makeRNG } from '../../engine/dice';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { issue } from '../../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const scen = testScenarios.find((s) => s.id === 'combat-naval')!;
const COGUE = 'cogue-pirate';
const BARGE = 'barge-du-groupe';

/** Lance le scénario par le lanceur du menu (`lancerLeScenario`, combat direct) ; les échéances de l'IA restent en
 *  attente sur le banc, qui ne les reprend pas : on PILOTE le combat pas à pas (jets déterministes). */
function launch(seed = 7, scene?: (scene: Scene) => Scene): BattleState {
  seedBattleRng(seed);
  const lancement = lancementDuScenario(scen, idsDeTest, banc.getState().catalogue);
  lancerLeScenario(banc.getState, banc.setState, scene ? { ...lancement, scene: scene(lancement.scene) } : lancement);
  if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
  return banc.getState().battle!;
}

/** La scène du scénario reconstruite (`buildScene`) sur une mer de 80 cases de large, chaque navire de `decalages` porté
 *  vers l'est de son nombre de cases avec ce qui est à son bord : son équipage, et, pour la barge, le départ du groupe. */
function auLarge(scene: Scene, decalages: Readonly<Record<string, number>>): Scene {
  const portePar = new Map<string, number>();
  for (const [id, dx] of Object.entries(decalages)) {
    const navire = scene.entities.find((e) => e.id === id)!;
    for (const porte of [id, ...(navire.crewIds ?? []), ...(id === BARGE ? ['heroStart'] : [])]) portePar.set(porte, dx);
  }
  const decale = (e: Scene['entities'][number]) => ({ ...e, pos: { x: e.pos.x + (portePar.get(e.kind === 'heroStart' ? 'heroStart' : e.id) ?? 0), y: e.pos.y } });
  const depart = decale(scene.entities.find((e) => e.kind === 'heroStart')!);
  return buildScene({
    id: 'test-bataille-au-large', label: 'Bataille au large', size: [80, scene.dimensions.h], terrain: 'eau',
    heroStart: { x: depart.pos.x, y: depart.pos.y, z: depart.z ?? 0 },
    entities: scene.entities.filter((e) => e.kind !== 'heroStart').map(decale),
    encounters: scene.encounters,
  }, banc.getState().catalogue);
}

const byId = (b: BattleState, id: string) => b.combatants.find((c) => c.id === id)!;

/** Jet de touche RÉUSSI déterministe (le boarder/canonnier place ses coups) — la RÉSOLUTION (Dégâts, coque,
 *  Tailles, BE) reste celle du moteur réel via `rederivePassiveAttack`. */
const goodHit: TestResult = { roll: 6, target: 70, ...issue(5, true), isDouble: false };

/** `id` marche jusqu'à `dest` par le clic du joueur (`cliquerLaCase`), un pas par tour, le long d'un chemin réel
 *  (`pathTo`) ; `false` sans chemin. */
function marcherJusquA(id: string, dest: Pt): boolean {
  const mobile = byId(banc.getState().battle!, id);
  const chemin = pathTo(banc.getState().scene!, mobile.pos!, dest, moveEnv(banc.getState().battle!, mobile, banc.getState().catalogue));
  if (!chemin) return false;
  for (const pas of chemin.slice(1)) {
    donnerUnTourNeuf(banc, id);
    banc.getState().cliquerLaCase(pas, undefined, { confirm: true });
    expect(byId(banc.getState().battle!, id).pos, `pas vers (${pas.x}, ${pas.y})`).toMatchObject(pas);
  }
  return true;
}

/** `id` rejoint `cible` au contact : une case voisine de la sienne, à sa couche, qu'un chemin réel atteint. */
function rejoindre(id: string, cible: Combatant): boolean {
  const t = cible.pos!;
  const voisines = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => ({ x: t.x + dx, y: t.y + dy, z: t.z ?? 0 }));
  return voisines.some((dest) => marcherJusquA(id, dest));
}

/** `id` frappe `cible` de son arme de mêlée par la résolution réelle (`resolveAttack`, `applyAttackResult`), coup après
 *  coup, jusqu'à ce qu'elle soit hors de combat. Renvoie le nombre de coups portés (borné). */
function abattre(id: string, cible: string): number {
  let coups = 0;
  for (; coups < 40 && !isOutOfAction(byId(banc.getState().battle!, cible)); coups++) {
    const [a, c] = [byId(banc.getState().battle!, id), byId(banc.getState().battle!, cible)];
    const arme = (a.weapons.find((w) => w.type === 'melee') ?? a.weapons[0]) as Weapon;
    const r = garanti(resolveAttack(banc.getState, a, c, arme), id, 'attaque résolue');
    applyAttackResult(banc.getState, banc.setState, a, c, arme, r.res);
    draineCascade(banc.getState);
  }
  return coups;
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
  it('la cogue vient au contact, le Tueur y monte en escalade, abat l’équipage, et la cogue est prise → victoire', () => {
    const battle = launch(11);
    const tueur = 'tueur-de-test'; // boarder de mêlée (le Tueur du groupe d'arène)
    const cogue = byId(battle, COGUE);
    const crewIds = [...cogue.crewIds!];
    expect(checkBattleOver(() => banc.getState(), banc.setState)).toBe(false);

    // 1. La cogue vient bord à bord, par la couture du déplacement d'un navire posé.
    const ent = banc.getState().scene!.entities.find((e) => e.id === COGUE)!;
    expect(manoeuvrerLeNavirePose(banc.getState, banc.setState, cogue, { pos: { x: 7, y: ent.pos.y }, facing: ent.facing })).toBeNull();
    expect(pontsAuContact(banc.getState().scene!, BARGE, COGUE)).toBe(true);

    // 2. Le Tueur gagne le flanc de la barge, puis monte au pont de la cogue en escalade (`franchirLArete`).
    const { cases } = provenanceDesNavires(banc.getState().scene!);
    const pied = { x: 5, y: 7, z: 1 };
    const sommet = { x: 6, y: 7, z: 1 };
    expect([cases.get('5,7,1'), cases.get('6,7,1')]).toEqual([BARGE, COGUE]);
    expect(marcherJusquA(tueur, pied)).toBe(true);
    expect(capaciteDuPas(banc.getState().scene!, pied, sommet)).toBe('escalade');
    donnerUnTourNeuf(banc, tueur);
    banc.getState().franchirLArete(sommet);
    expect(byId(banc.getState().battle!, tueur).pos).toMatchObject(sommet);

    // 3. Il rejoint chaque pirate encore debout par un chemin réel et l'abat au corps à corps ; la bande peut fuir avant.
    //    MSRC 14 l.163-165
    for (const id of crewIds) {
      const pirate = byId(banc.getState().battle!, id);
      if (isOutOfAction(pirate)) continue;
      expect(rejoindre(tueur, pirate), `abordage injouable : aucun chemin vers ${id}`).toBe(true);
      expect(distanceDeContact(banc.getState().scene, byId(banc.getState().battle!, tueur), pirate)).toBeLessThanOrEqual(1);
      const coups = abattre(tueur, id);
      expect(isOutOfAction(byId(banc.getState().battle!, id)), `le pirate ${id} n'est pas tombé en ${coups} coups`).toBe(true);
    }

    // équipage vaincu → la cogue (invulnérable en mêlée) est PRISE, plus aucun ennemi debout → VICTOIRE
    settle();
    const b2 = banc.getState().battle!;
    expect(isOutOfAction(byId(b2, COGUE))).toBe(true);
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
  const arm = (scene?: (scene: Scene) => Scene): { get: () => ReturnType<typeof banc.getState>; gunner: Combatant; cogue: Combatant; barge: Combatant } => {
    launch(7, scene);
    const get = () => banc.getState();
    const battle = get().battle!;
    const gunner = battle.combatants.find((c) => c.kind === 'heros' && c.mannedPoste)!;
    const cogue = byId(battle, COGUE);
    const barge = byId(battle, BARGE);
    expect(capEnCombat(get(), barge.id)).toBe('N'); // cap authoré appliqué (arc tribord = plein Est)
    banc.setState({ battle: { ...battle, action: null, acted: false, selectedAttack: 'poste' } });
    return { get, gunner, cogue, barge };
  };
  const affordanceKind = (get: () => ReturnType<typeof banc.getState>, gunner: Combatant, cogue: Combatant) =>
    currentTargetingMode(get).affordance!(get, gunner, cogue);

  it('la cogue, à sa pose de départ, est à portée dans l’arc tribord → ok', () => {
    const { get, gunner, cogue } = arm();
    expect(affordanceKind(get, gunner, cogue).kind).toBe('ok');
  });

  it('la cogue au-delà de la portée Extrême (Portée ×3 = 90 m) → range', () => {
    // Mer de 80 cases, la cogue portée de 47 cases plus à l'est : 57 cases de la barge, 114 m > 90 m.
    const { get, gunner, cogue } = arm((scene) => auLarge(scene, { [COGUE]: 47 }));
    expect(cogue.pos!.x - byId(get().battle!, BARGE).pos!.x).toBe(57);
    const aff = affordanceKind(get, gunner, cogue);
    expect(aff.kind).toBe('invalid');
    expect(aff.kind === 'invalid' && aff.reason).toBe('range');
  });

  it('la barge virée au cap Est, la cogue à portée passe en proue, hors de l’arc tribord → arc', () => {
    // Au large, la barge a la place de virer : 6 cases plus à l'est, la cogue 12.
    const { get, gunner, cogue, barge } = arm((scene) => auLarge(scene, { [BARGE]: 6, [COGUE]: 12 }));
    expect(affordanceKind(get, gunner, cogue).kind).toBe('ok');
    get().virerLeNavire(barge.id, 2);
    expect(capEnCombat(get(), barge.id)).toBe('E');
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
    poserLEtat(byId(banc.getState().battle!, COGUE), 'naufrage', 1, catalogueDuProcessus(), { auteur: null });

    settle();
    const b2 = banc.getState().battle!;
    // équipage passé par-dessus bord (outOfRencontre) → plus aucun ennemi debout → VICTOIRE
    for (const id of cogue.crewIds!) expect(isOutOfAction(byId(b2, id))).toBe(true);
    expect(b2.over).toBe('victoire');
  });
});
