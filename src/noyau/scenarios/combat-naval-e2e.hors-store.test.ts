import { idsDesActeurs } from '../monde/acteurDeScene';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { testScenarios } from '../../scenes/test-scenarios/index';
import { seedBattleRng } from '../../noyau/battleRng';
import { applyAttackResult } from '../combat/toucheDuCoup';
import { checkBattleOver } from '../combat/finDeCombat';
import { resolveAttack } from '../combat/resolution';
import { draineCascade } from '../../noyau/cascade.testkit';
import { garanti } from '../../lib/garanti';
import { resolveShipUnits } from '../../noyau/shipCrew';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { stacks } from '../../engine/pionsDEtat';
import { cliquerSurLeCombattant } from '../../noyau/combatOrParty.testkit';
import { pathTo, type Pt } from '../../noyau/monde/path';
import { moveEnv } from '../../noyau/monde/combatGeometry';
import { distanceDeContact } from '../../noyau/monde/footprint';
import { currentTargetingMode } from '../../noyau/targetingModes';
import { capEnCombat, pontsAuContact, provenanceDesNavires } from '../../noyau/planDeNavire';
import { manoeuvrerLeNavirePose } from '../../noyau/shipManeuver';
import { capacitesDuPas } from '../../noyau/aretes';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../ouvertureDuTour.testkit';
import { lesDesA, jeterLeD100 } from '../battleRng.testkit';
import { weaponLoaded } from '../../engine/weaponLoad';
import type { Combatant, Weapon } from '../../engine/types';
import type { BattleState } from '../etatDeBataille';
import type { Scene } from '../../noyau/monde/scene';
import { buildScene } from '../../noyau/mapSpec';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { draineEtapes } from '../cascade.testkit';
import { idDeLAttaque, lancerLAttaque } from '../attaque.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const scen = testScenarios.find((s) => s.id === 'combat-naval')!;
const COGUE = 'cogue-pirate';
const BARGE = 'barge-du-groupe';

/** Lance le scénario par le lanceur du menu (`lancerLeScenario`, combat direct) ; les échéances de l'IA restent en
 *  attente sur le banc, qui ne les reprend pas : on PILOTE le combat pas à pas (jets déterministes) ;
 *  `seed` se sème une fois l'Initiative départagée. */
function launch(seed = 2399460293, scene?: (scene: Scene) => Scene): BattleState {
  seedBattleRng(7);
  const lancement = lancementDuScenario(scen, idsDeTest, banc.getState().catalogue);
  lancerLeScenario(banc.getState, banc.setState, scene ? { ...lancement, scene: scene(lancement.scene) } : lancement);
  draineEtapes(banc.getState);
  seedBattleRng(seed);
  if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
  return banc.getState().battle!;
}

/** La scène du scénario reconstruite (`buildScene`) sur une mer de 80 cases de large, chaque navire de `decalages` porté
 *  vers l'est de son nombre de cases avec ce qui est à son bord : son équipage, et, pour la barge, le départ du groupe. */
function auLarge(scene: Scene, decalages: Readonly<Record<string, number>>): Scene {
  const portePar = new Map<string, number>();
  for (const [id, dx] of Object.entries(decalages)) {
    const navire = scene.entities.find((e) => e.id === id)!;
    for (const porte of [id, ...idsDesActeurs([], navire.equipage), ...(id === BARGE ? ['heroStart'] : [])]) portePar.set(porte, dx);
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

/** `id` marche jusqu'à `dest` par le clic du joueur (`cliquerLaCase`), un pas par tour, le long d'un chemin réel
 *  (`pathTo`) ; `false` sans chemin. */
function marcherJusquA(id: string, dest: Pt): boolean {
  const mobile = byId(banc.getState().battle!, id);
  const chemin = pathTo(banc.getState().scene!, mobile.pos!, dest, moveEnv(null, banc.getState().battle!, mobile, banc.getState().catalogue));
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
    const r = garanti(resolveAttack(banc.getState, a, c, arme, jeterLeD100), id, 'attaque résolue');
    applyAttackResult(banc.getState, banc.setState, a, c, arme, r.res, { suite: { passe: PASSE } });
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

/** Le chef de la première pièce servie du groupe et sa pièce, l'arme d'artillerie que `applyShipPostes` dérive de son
 *  poste au démarrage. */
function servant(): { gunner: Combatant; piece: Weapon } {
  const gunner = banc.getState().battle!.combatants.find((c) => c.camp === 'groupe' && c.mannedPoste)!;
  return { gunner, piece: gunner.weapons.find((w) => w.uid === gunner.mannedPoste!.item.uid)! };
}

/** `gunner` tire sa pièce servie sur `cible` par le geste du joueur : l'attaque « poste » armée (`armerLAttaque`), le clic
 *  sur la cible (`cliquerSurLeCombattant`), le jet de touche posé à 6 (réussi, sans double) et validé, puis la séquence
 *  du coup jouée. */
function tirerSur(gunner: string, cible: string): void {
  donnerUnTourNeuf(banc, gunner);
  if (banc.getState().battle!.selectedAttack !== 'poste') banc.getState().armerLAttaque('poste');
  cliquerSurLeCombattant(banc.getState, cible, { confirm: true });
  lancerLAttaque(banc.getState());
  banc.getState().jetImposerLeResultat('cascade', 6, idDeLAttaque(banc.getState()));
  banc.getState().jetValider('cascade');
  draineCascade(banc.getState);
}

/** `gunner` recharge `piece` par le geste du joueur (`rechargerLArme`), un Test étendu par tour, dés fixés à 1, jusqu'à ce
 *  qu'elle soit chargée. Rend le nombre de tours (borné). */
function chargerLaPiece(gunner: string, piece: Weapon): number {
  let tours = 0;
  for (; tours < 10 && !weaponLoaded(byId(banc.getState().battle!, gunner), piece); tours++) {
    donnerUnTourNeuf(banc, gunner);
    banc.getState().rechargerLArme(piece.uid);
    draineCascade(banc.getState, 200, () => 1);
  }
  return tours;
}

/** La scène du scénario dont chaque pièce de la barge est une baliste à carreaux. MDG 57 l.13, l.17 ; MDG 68 l.20 */
function aLaBaliste(scene: Scene): Scene {
  return {
    ...scene,
    entities: scene.entities.map((e) => (e.id === BARGE
      ? { ...e, postes: e.postes!.map((p) => ({ ...p, engin: { id: 'baliste' }, munitions: { 'carreau-de-baliste': 10 }, selectedAmmo: { id: 'carreau-de-baliste' } })) }
      : e)),
  };
}

/**
 * Test PUR de la résolution NAVIRE-UNITÉ (abordage & naufrage) — les deux issues, indépendamment du scénario.
 */
describe('resolveShipUnits — le navire est une UNITÉ (naufrage OU abordage)', () => {
  const mk = (id: string, patch: Partial<Combatant> = {}): Combatant =>
    (blessuresSurLeProfil({ id, name: id, camp: 'ennemis', wounds: blessuresDeBase(10), conditions: [], weapons: [], ...patch })) as unknown as Combatant;

  it('coque à 0 PB sans État naufrage → reste en jeu, l\'équipage aussi (MDG 70 l.5)', () => {
    const hull = mk('h', { bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', wounds: blessuresDeBase(50, 0), crewIds: ['a', 'b'] });
    const a = mk('a'); const b = mk('b');
    resolveShipUnits([hull, a, b]);
    expect(isOutOfAction(hull)).toBe(false);
    expect(a.outOfRencontre).toBeFalsy();
    expect(b.outOfRencontre).toBeFalsy();
  });

  it('coque COULÉE (État naufrage, MDG 70 l.23) → l\'équipage encore debout passe par-dessus bord (outOfRencontre)', () => {
    const hull = mk('h', { bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', wounds: blessuresDeBase(50, 0), crewIds: ['a', 'b'], conditions: [{ id: 'naufrage', value: 1 }] as never });
    const a = mk('a'); const b = mk('b');
    const lines = resolveShipUnits([hull, a, b]);
    expect(a.outOfRencontre).toBe(true);
    expect(b.outOfRencontre).toBe(true);
    expect(lines.map((e) => (e.sorte === 'fait' ? e.fait : e)), 'un retrait par marin').toEqual(['a', 'b'].map((cible) => ({ genre: 'presence', cible, camp: 'ennemis', raison: 'naufrage', valeur: -1 })));
  });

  it('équipage TOUT vaincu → la coque intacte est prise et quitte le combat (outOfRencontre)', () => {
    const hull = mk('h', { bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', wounds: blessuresDeBase(50), crewIds: ['a', 'b'] });
    const a = mk('a', { dead: true }); const b = mk('b', { wounds: blessuresDeBase(10, 0), dead: true });
    const lines = resolveShipUnits([hull, a, b]);
    expect(hull.outOfRencontre).toBe(true);
    expect(isOutOfAction(hull)).toBe(true);
    expect(lines.map((e) => (e.sorte === 'fait' ? e.fait : e))).toEqual([{ genre: 'presence', cible: 'h', camp: 'ennemis', raison: 'prise', valeur: -1 }]);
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
    const battle = launch(2399460297);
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
    expect(capacitesDuPas(banc.getState().scene!, pied, sommet)).toEqual(['escalade']);
    donnerUnTourNeuf(banc, tueur);
    banc.getState().franchirLArete(sommet, 'escalade');
    expect(byId(banc.getState().battle!, tueur).pos).toMatchObject(sommet);

    // 3. Il rejoint chaque pirate encore debout par un chemin réel et l'abat au corps à corps ; la bande peut fuir avant.
    //    MSRC 43 l.72-74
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
    expect(b2.over?.groupe).toBe('victoire');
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
    launch(2399460293, scene);
    const get = () => banc.getState();
    const battle = get().battle!;
    const gunner = battle.combatants.find((c) => c.camp === 'groupe' && c.mannedPoste)!;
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
    expect(aff.kind === 'invalid' && aff.reason).toBe('tirHorsArc');
  });
});

/**
 * BOUT-EN-BOUT, issue réelle du scénario : le premier coup du pierrier entame la cogue ET, par le Tir de zone de sa
 * munition, son équipage exposé ; la bande rate son Test de Commandement et fuit, la cogue sans équipage est prise.
 */
describe('Combat naval e2e — VICTOIRE par PRISE sous le feu du pierrier', () => {
  it('le pierrier touche la cogue et son équipage, la bande fuit, la cogue est prise à flot → victoire', () => {
    launch(2399460309);
    const { gunner } = servant();
    const crewIds = [...byId(banc.getState().battle!, COGUE).crewIds!];
    expect(checkBattleOver(() => banc.getState(), banc.setState)).toBe(false);

    tirerSur(gunner.id, COGUE);

    const b = banc.getState().battle!;
    const cogue = byId(b, COGUE);
    const parLeTirDeZone = b.log.flatMap((l) => (l.entree.sorte === 'fait' && l.entree.fait.genre === 'blessures' && l.entree.source?.entite?.id === 'tir-de-zone' ? [l.entree.fait.cible] : []));
    expect(parLeTirDeZone).toEqual(crewIds);
    const enFuite = crewIds.filter((id) => byId(b, id).exitReason === 'fuite');
    expect(enFuite.length, 'la bande fuit').toBeGreaterThan(0);
    for (const id of crewIds.filter((x) => !enFuite.includes(x))) expect(isOutOfAction(byId(b, id)), id).toBe(true);
    expect(cogue.wounds.current).toBeGreaterThan(0);
    expect(cogue.wounds.current).toBeLessThan(cogue.wounds.max);
    expect(stacks(cogue, 'naufrage')).toBe(0);
    expect(cogue.exitReason).toBe('prise');
    expect(b.over?.groupe).toBe('victoire');
  });
});

/**
 * BOUT-EN-BOUT : victoire par le NAUFRAGE. La barge sert des balistes (`aLaBaliste`) : la coque tombe à 0 sans que
 * l'équipage soit touché, le coup suivant est un Critique (MDG 70 l.5) qui la perce d'une Voie d'eau, l'Inondation
 * monte à chaque Round jusqu'à l'Endurance et pose l'État Naufrage (MDG 70 l.23) ; l'équipage sombre avec elle.
 */
describe('Combat naval e2e — VICTOIRE par NAUFRAGE', () => {
  it('les balistes amènent la coque à 0, un Critique ouvre une Voie d’eau, la cogue coule et son équipage avec elle → victoire', () => {
    launch(2399460309, aLaBaliste);
    const { gunner, piece } = servant();
    const crewIds = [...byId(banc.getState().battle!, COGUE).crewIds!];
    const blessuresDeLEquipage = () => crewIds.map((id) => byId(banc.getState().battle!, id).wounds.current);
    const intact = blessuresDeLEquipage();

    for (let tirs = 0; byId(banc.getState().battle!, COGUE).wounds.current > 0 && tirs < 20; tirs++) {
      expect(chargerLaPiece(gunner.id, piece), 'pièce rechargée').toBeLessThan(10);
      tirerSur(gunner.id, COGUE);
    }
    expect(byId(banc.getState().battle!, COGUE).wounds.current).toBe(0);
    expect(blessuresDeLEquipage()).toEqual(intact);
    // MDG 70 l.5
    expect(isOutOfAction(byId(banc.getState().battle!, COGUE))).toBe(false);
    expect(banc.getState().battle!.over).toBeFalsy();

    // Le coup à 0 est un Critique : d100 50 → Coque, d10 10 → Voie d'eau en dessous de la ligne de flottaison.
    expect(chargerLaPiece(gunner.id, piece), 'pièce rechargée').toBeLessThan(10);
    lesDesA(10, 50, () => tirerSur(gunner.id, COGUE));
    expect(stacks(byId(banc.getState().battle!, COGUE), 'voie-d-eau')).toBeGreaterThan(0);

    for (let rounds = 0; !banc.getState().battle!.over && rounds < 30; rounds++) {
      franchirLeRound(banc, [gunner.id]);
      lancerLeRoundDu(banc);
    }

    const b = banc.getState().battle!;
    const naufrage = b.log.filter((l) => l.entree.sorte === 'fait' && l.entree.fait.genre === 'etat' && l.entree.fait.id === 'naufrage');
    expect(naufrage.map((l) => l.entree.sorte === 'fait' && [l.entree.fait.cible, l.entree.source?.entite])).toEqual([[COGUE, { kind: 'etat', id: 'inondation' }]]);
    for (const id of crewIds) expect(byId(b, id).exitReason, id).toBe('naufrage');
    expect(isOutOfAction(byId(b, COGUE))).toBe(true);
    expect(b.over?.groupe).toBe('victoire');
  });
});
