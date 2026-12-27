import { maxBy } from '../../engine/pick';
import type { BattleState } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import { actionGate } from '../actionRegistry';
import type { Combatant, Weapon, ShipPoste } from '../../engine/types';
import { journaliser } from '../combatLog';
import { secteurDe, DIR8_DELTA, DIR8_ORDER, rotateDir8 } from '../../geometry/dir8';
import type { Dir8 } from '../../geometry/dir8';
import { corpsDe, auContact, directionDesCorps } from '../monde/footprint';
import { portDe } from '../../engine/actesReconnus';
import { enfreint, franchirLaConscience } from '../infraction';
import { knownShanties } from '../../engine/combatFeatures/dispatch';
import type { GameOp } from '../../engine/ops';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { occupantsExposes, tireLaCoque } from '../../engine/shipCritical';
import { auditoireDuChant, chanteurDuNavire } from '../shipCrew';
import { inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { mannedPosteWeapon } from '../../engine/items/postes';
import { porteeDeTir } from '../../engine/items/munitions';
import { doitRemonter, piecesSousLEau, veutPlonger } from '../plongee';
import { isOutOfAction, canTakeAction, COND, isConditionLocked, regleDeLaPose } from '../../engine/conditions';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import { isMerScene, dansLaZoneJouable } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { distanceDeCombat } from '../monde/lineOfSight';
import { shipOfCrew, mountedWeaponBears, pieceADesamorcer, rechargeDuTour, motifDeSeparation, isPosteManned, piecesDuChef } from '../monde/shipPostes';
import { isVehicle, estNavire, voieDePlongee } from '../../engine/coque';
import { headingToBear } from '../monde/fireArc';
import { capEnCombat } from '../planDeNavire';
import { mostArmedSide } from '../monde/shipBattery';
import { batteryBlock } from '../targetingModes';
import { crewTestSuccess } from '../../engine/crewMorale';
import {
  casesDeLargage,
  casesSousLAppareil,
  distanceMaximaleEnVol,
  entreeDeManoeuvre,
  maneuverCrewTotal,
  manoeuvrerParLeBarreur,
  mouvementEnVol,
  viragesAdmis,
} from '../shipManeuver';
import { altitudeDuDecollage, perteSansDanger, prendreLeMouvementDuPilote } from '../airVoyageFlow';
import { estUnAeronef } from '../../engine/airNavigation';
import { porteeDeLaPiece } from '../../engine/volley';
import { seLargue } from '../../engine/weaponGroup';
import { distancesDeMarcheVers, tileKey } from '../monde/path';
import type { Pt } from '../monde/path';
import { casesDansLaPortee, porteeEnCases } from '../../engine/grid';
import { degatsDeLaFrappe } from '../monde/ai';
import { HORIZON_DE_BENEFICE, opValue } from '../monde/aiSpellValue';
import { estAmarree } from '../grappins';
import { moveEnv, combatantsWithinRadius } from '../monde/combatGeometry';
import { passageARamper, terrainsFermesA } from '../monde/passages';
import { combatAdvanceBlocked } from '../combatGate';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { refusDuLargage } from './arme';
import { siegeBlastRadiusTiles } from './critique';
import { ciblesInterdites } from './vueIA';
import { jouerSousLePiloteIA } from './tourPilote';
import { secoursVoulu } from './equipage';
import { piecesQuiTirent } from './meteo';
import { changerDePiece } from './pieces';

// ── IA DE COQUE (couche MER, navire-unité — MDG 13-14) ─────────────────────────────────────────────
/** Le virage admis (`viragesAdmis`, crans signés d'octant) qui rapproche le plus le cap `from` de `to` par le plus
 *  court, le plus franc à égalité. PUR. */
function shipTurnToward(admis: readonly number[], from: Dir8, to: Dir8): number {
  const d = (DIR8_ORDER.indexOf(to) - DIR8_ORDER.indexOf(from) + 8) % 8; // 0..7
  const signed = d <= 4 ? d : d - 8; // −3..4
  return admis.reduce((a, b) => (Math.abs(b - signed) < Math.abs(a - signed) || (Math.abs(b - signed) === Math.abs(a - signed) && Math.abs(b) > Math.abs(a)) ? b : a));
}

/** La part de ce qui reste de Blessures à `cible` qu'emporterait la bordée de `ship` sur elle : les Blessures espérées de chaque
 *  pièce qui porte (`batteryBlock`, `degatsDeLaFrappe`), son servant au tir ; 0 sans pièce à portée. MDG 14 l.39, l.128 */
function partDeLaBordee(get: Get, ship: Combatant, cible: Combatant): number {
  const { scene, catalogue: cat, campaignNarratif } = get();
  const battle = garanti(get().battle, ship.id, 'combat de la bordée');
  const bord = batteryBlock(get, ship, cible);
  if ('refus' in bord) return 0;
  const equipage = occupantsExposes(battle.combatants.filter((c) => ship.crewIds?.includes(c.id)), cat);
  const ctx = { combattants: battle.combatants, scene, resolveTrapping: objetDuNarratif(campaignNarratif, cat) };
  const dist = distanceDeCombat(scene, ship, cible, cat);
  const blessures = bord.postes.reduce((somme, poste) => {
    const tireur = equipage.find((c) => poste.crewIds?.includes(c.id)) ?? equipage[0], piece = mannedPosteWeapon(ship, poste, cat);
    return somme + (tireur && piece ? degatsDeLaFrappe(ctx, tireur, cible, piece, { dist }) : 0);
  }, 0);
  return blessures / Math.max(1, cible.wounds.current);
}
/** Le dieu de `c` lui interdit-il de prendre en main la pièce `poste`, qu'il ne tient pas ? LDB 40 l.25-31 */
const pieceInterdite = (get: Get, c: Combatant, poste: ShipPoste): boolean =>
  poste !== c.mannedPoste && enfreint(c, [portDe([poste.item])], get().gameTime, get().catalogue);

/** Les pièces que `c`, leur premier servant, peut larguer d'où il est. DPG 27 l.109-115 */
export function bombesALarguer(get: Get, c: Combatant): Weapon[] {
  const { scene, battle, catalogue: cat } = get();
  return piecesDuChef(scene, c, battle?.combatants ?? []).flatMap(({ poste }) => {
    const w = mannedPosteWeapon(c, poste, cat);
    return w && seLargue(w, cat) && !refusDuLargage(get(), c, w) && !pieceInterdite(get, c, poste) ? [w] : [];
  });
}

/** Les combattants que prend le souffle de la pièce `w` de `tireur` sur la case `pt`. LDB 62 l.254 */
function prisSousLaBombe(get: Get, tireur: Combatant, w: Weapon, pt: Pt): Combatant[] {
  const { scene, battle, catalogue: cat, campaignNarratif } = get();
  return combatantsWithinRadius(scene, pt, 0, siegeBlastRadiusTiles(objetDuNarratif(campaignNarratif, cat), tireur, w, scene, cat), battle?.combatants ?? [], (c) => !isOutOfAction(c, cat));
}

/** La case de `cases` où la bombe de `tireur` prend le plus d'adversaires et personne d'autre, aucun que son dieu lui interdise
 *  (`ciblesInterdites`), la première à égalité, et leur nombre. DPG 27 l.115 ; LDB 40 l.25-31 */
export function meilleurLargage(get: Get, tireur: Combatant, w: Weapon, cases: readonly Pt[]): { pt: Pt; pris: number } | undefined {
  const adverse = campOf(tireur) === 'hostile' ? 'groupe' : 'hostile';
  const interdites = ciblesInterdites(get, tireur);
  const poses = cases.flatMap((pt) => {
    const pris = prisSousLaBombe(get, tireur, w, pt);
    return pris.length && pris.every((c) => campOf(c) === adverse && !interdites.has(c.id)) ? [{ pt, pris: pris.length }] : [];
  });
  return poses.length ? poses.reduce((a, b) => (b.pris > a.pris ? b : a)) : undefined;
}

/** Le virage et les cases que `coque` avance pour passer au-dessus du meilleur largage de `tireur` (`meilleurLargage`) sans
 *  dépasser son Mouvement ; `undefined` s'il n'en atteint aucun. DPG 27 l.115 ; DPG 28 l.19 */
function passageAuDessus(get: Get, coque: Combatant, tireur: Combatant, w: Weapon): { virage: number; cases: number } | undefined {
  const { battle, scene, catalogue: cat } = get();
  const { pos } = coque;
  if (!battle || !scene || !pos) return undefined;
  const cap = capEnCombat(get(), coque.id) ?? 'N';
  const surPlace = meilleurLargage(get, tireur, w, casesDeLargage(scene, battle, coque, cat));
  let mieux = surPlace && { virage: 0, cases: 0, pris: surPlace.pris };
  for (const virage of viragesAdmis(scene, coque.id, cat)) {
    const { gx, gy } = DIR8_DELTA[rotateDir8(cap, virage)];
    for (let cases = 1; cases <= casesDansLaPortee(mouvementEnVol(get, coque), sceneMetresPerTile(scene)); cases++) {
      const ancre = { ...pos, x: pos.x + gx * cases, y: pos.y + gy * cases };
      if (!dansLaZoneJouable(scene, ancre.x, ancre.y)) break;
      const pris = meilleurLargage(get, tireur, w, casesSousLAppareil(scene, coque, ancre, cat))?.pris ?? 0;
      if (pris > (mieux?.pris ?? 0) || (mieux && pris === mieux.pris && cases < mieux.cases)) mieux = { virage, cases, pris };
    }
  }
  return mieux;
}

/** L'IA lâche au tour de `meneur` la bordée de `ship` sur `cibleId` par les gestes du joueur : le Test d'équipage s'ouvre, chacun y
 *  lance, il se valide. Rend `false` quand il ne s'ouvre pas. MDG 14 l.128 */
export function tirerLaBordeeDeLIA(get: Get, set: SetFn, ship: Combatant, meneur: Combatant, cibleId: string): boolean {
  jouerSousLePiloteIA(get, meneur, () => get().ouvrirLaBordee(ship.id, cibleId));
  const ouverte = get().pendingShipBattery;
  if (ouverte?.shipId !== ship.id) return false;
  jouerSousLePiloteIA(get, meneur, (a) => {
    for (const p of ouverte.participants) if (!p.result) a.jetLancer('tirDeBatterie', p.id);
  });
  const { participants, essentialRoleId, undercrew, extraDR } = garanti(get().pendingShipBattery, ship.id, 'bordée ouverte');
  const { catalogue } = get();
  const dr = maneuverCrewTotal(participants, essentialRoleId, undercrew, extraDR);
  journaliser(get, set, [{ sorte: 'testDEquipage', libelle: refLabel('crewTestTypes', { id: 'batterie' }, undefined, catalogue), dr, reussi: crewTestSuccess(dr, catalogue) }], 'information', { actorId: ship.id });
  jouerSousLePiloteIA(get, meneur, (a) => a.jetValider('tirDeBatterie'));
  return true;
}

/** Ce qui arrête la conduite d'une coque : sa bordée est partie, ou la fenêtre d'un chef de pièce, dont la clôture reprend
 *  le tour. */
type ArretDeLaCoque = 'bordee' | 'fenetre';

/** L'équipage de `ship` sans tour propre sert ses pièces, une Action chacun : il désamorce les coups qui vont éclater, puis, sur une coque qui
 *  plonge, recharge ses pièces, celles qui tirent sous l'eau d'abord ; rend `true` quand une fenêtre l'arrête. DPG 30 l.107, l.167 ; MDG 14 l.37 */
function servirSesPieces(get: Get, ship: Combatant, cat: Catalogue): boolean {
  const essais = (ship.crewIds ?? []).length;
  for (let n = 0; n < essais && pieceADesamorcer(ship, get().battle!, undefined, cat); n++) {
    jouerSousLePiloteIA(get, ship, (a) => a.desarmerLaPiece());
    if (combatAdvanceBlocked(get())) return true;
  }
  if (!voieDePlongee(ship.creatureId, cat)) return false;
  for (const { item: { uid } } of [...new Set([...piecesSousLEau(ship, cat), ...(ship.postes ?? [])])]) {
    if (!rechargeDuTour(ship, get().battle!, uid, cat)) continue;
    jouerSousLePiloteIA(get, ship, (a) => a.rechargerLArme(uid));
    if (combatAdvanceBlocked(get())) return true;
  }
  return false;
}

/** L'IA mène la coque `ship` au tour de `meneur` (`manoeuvrerLaCoque`), puis reprend de l'altitude d'un Mouvement encore entier
 *  quand une perte l'écraserait (`perteSansDanger`), sauf accolé à un adversaire. DPG 28 l.19 ; EER 014 l.109 */
export function menerLaCoque(get: Get, set: SetFn, ship: Combatant, meneur: Combatant): ArretDeLaCoque | null {
  const arret = manoeuvrerLaCoque(get, set, ship, meneur);
  if (arret) return arret;
  const { battle, scene, catalogue: cat } = get();
  const coque = inBattleId(battle, ship.id);
  if (!coque?.altitude || battle!.movementUsed || combatAdvanceBlocked(get()) || perteSansDanger(get, coque)) return null;
  const accole = battle!.combatants.some((c) => campOf(c) !== campOf(coque) && !isOutOfAction(c, cat) && !!c.pos && auContact(scene, coque, c, cat));
  if (!accole) jouerSousLePiloteIA(get, meneur, (a) => a.prendreDeLAltitude());
  return null;
}

/** L'IA mène la coque `ship` au tour de `meneur`, elle-même ou le pilote d'un aéronef : sa bordée, sinon sa manœuvre, qui
 *  passe au-dessus du plus grand groupe d'adversaires tant qu'une bombe se largue (`passageAuDessus`), à défaut met sa cible
 *  à portée de ses pièces ou de son équipage, d'une case sans arme à distance, une pointe
 *  de vitesse quand sa cible est trop loin et qu'il vole assez haut (`perteSansDanger`) ; en plongée, elle remonte plutôt quand elle
 *  n'atteint personne ou que rester la perdrait (`doitRemonter`). Sa cible est de celles que le dieu
 *  d'aucun tireur ne lui interdit, tant qu'il en reste (`ciblesInterdites`, LDB 40 l.25-31). MDG 13 l.49-75 ; MDG 14 l.128 ; DPG 27 l.115 ; DPG 29 l.21, l.52-58 */
function manoeuvrerLaCoque(get: Get, set: SetFn, ship: Combatant, meneur: Combatant): ArretDeLaCoque | null {
  const battle = get().battle!;
  const scene = get().scene!;
  // 0) Chaque État qui presse occupe un marin, engagé pour le Round (`crewActed`). MDG 13 l.588, l.672-676 ; MDG 14 l.53
  for (let s = secoursVoulu(get, ship), n = 0; s && n < ship.conditions.length; s = secoursVoulu(get, ship), n++) {
    const { marin, etat, coque } = s;
    jouerSousLePiloteIA(get, ship, (a) => a.seRemettre(marin, etat, coque));
    if (combatAdvanceBlocked(get())) return 'fenetre';
  }
  const cat = get().catalogue;
  if (servirSesPieces(get, ship, cat)) return 'fenetre';
  const campAdverse = campOf(ship) === 'hostile' ? 'groupe' : 'hostile';
  const appareil = estUnAeronef(ship.creatureId, cat);
  if (appareil && !ship.altitude) {
    if (altitudeDuDecollage(ship, cat)) jouerSousLePiloteIA(get, meneur, (a) => a.decoller());
    return null;
  }
  const surTerre = appareil && !isMerScene(scene);
  const adverses = battle.combatants.filter((c) => campOf(c) === campAdverse && !isOutOfAction(c, cat) && c.pos);
  const coques = adverses.filter((c) => isVehicle(c)), betes = adverses.filter((c) => tireLaCoque(c, cat) && estNavire(shipOfCrew(battle.combatants, c.id) ?? c, cat));
  const pieces = piecesQuiTirent(get, ship).filter((p) => !surTerre || isPosteManned(p, battle.combatants));
  // DPG 30 l.107, l.115
  const targets = (surTerre ? adverses : coques.length ? coques : betes)
    .filter((c) => [undefined, ...pieces.map((p) => p.item.uid), ...piecesSousLEau(ship, cat).map((p) => p.item.uid)].some((arme) => !['enPlongee', 'cibleHorsDeLEau'].includes(motifDeSeparation(battle.combatants, ship, c, cat, arme) ?? '')));
  if ((ship.altitude ?? 0) < 0 && (!targets.length || doitRemonter(get(), ship))) {
    jouerSousLePiloteIA(get, meneur, (a) => a.remonter());
    return null;
  }
  if (!ship.pos || !targets.length) return null;
  const aBord = battle.combatants.filter((c) => ship.crewIds?.includes(c.id) && campOf(c) === campOf(ship) && !isOutOfAction(c, cat));
  // DPG 30 l.107, l.151
  if (veutPlonger(get(), ship, targets)) {
    jouerSousLePiloteIA(get, meneur, (a) => a.plonger());
    return null;
  }
  const equipage = surTerre ? aBord : [];
  const auSol = targets.filter((c) => !c.altitude);
  const [largueur] = auSol.length ? equipage.flatMap((c) => bombesALarguer(get, c).map((arme) => ({ c, arme }))) : [];
  const passage = largueur && passageAuDessus(get, ship, largueur.c, largueur.arme);
  if (passage?.cases === 0) return null;
  const visees = largueur ? auSol : targets;
  const interdites = (largueur ? [largueur.c] : aBord).map((c) => ciblesInterdites(get, c));
  const retenus = ({ id }: Combatant): number => interdites.filter((ids) => ids.has(id)).length;
  const groupe = (c: Combatant): number => {
    const pris = largueur ? prisSousLaBombe(get, largueur.c, largueur.arme, c.pos!).filter((x) => auSol.includes(x)) : [];
    return pris.some(retenus) ? 0 : pris.length;
  };
  const target = visees.reduce((a, b) => (retenus(a) - retenus(b) || groupe(b) - groupe(a) || distanceDeCombat(scene, ship, a, cat) - distanceDeCombat(scene, ship, b, cat)) > 0 ? b : a);
  const mpt = sceneMetresPerTile(scene);
  const heading = capEnCombat(get(), ship.id) ?? 'N';
  const vers = directionDesCorps(scene, corpsDe(ship)!, corpsDe(target)!, get().catalogue);
  const distMetres = distanceDeCombat(scene, ship, target, cat) * mpt;
  entonnerLaChanson(get, ship);
  // Chaque chef de pièce sans tour propre recharge la sienne ; une fenêtre ouverte reprend le tour à sa clôture. MDG 14 l.37
  for (let recharge = rechargeDuTour(ship, battle, undefined, get().catalogue), chef = ''; recharge && recharge.porteur.id !== chef; recharge = rechargeDuTour(ship, get().battle!, undefined, get().catalogue)) {
    const { arme, porteur } = recharge;
    chef = porteur.id;
    jouerSousLePiloteIA(get, ship, (a) => a.rechargerLArme(arme.uid));
    if (combatAdvanceBlocked(get())) return 'fenetre';
  }
  // 1) Le bord qui porte (cap courant) est-il armé ET la cible à portée de ses pièces, servies hors de l'échelle de la mer (MDG 14 l.39) ? → FEU.
  const bord = [target, ...betes.filter((c) => c !== target && target.crewIds?.includes(c.id))];
  const visee = bord.length > 1 ? maxBy(bord, (c) => partDeLaBordee(get, ship, c))!.item : target;
  if (!largueur && pieces.length && tirerLaBordeeDeLIA(get, set, ship, meneur, visee.id)) return 'bordee';
  if (estAmarree(battle, ship.id)) return null; // MSRC 14 l.161
  const porteeDeLEquipage = Math.max(equipage.length ? mpt : 0, ...equipage.flatMap((c) => c.weapons.filter((w) => w.type === 'distance' && !seLargue(w, cat)).map((w) => porteeDeTir(objetDuNarratif(get().campaignNarratif, cat), c, w, cat) ?? 0)));
  // 2) MANŒUVRE : aligner le bord le plus armé (si à portée) ou fermer la distance (hors portée).
  const primary = mostArmedSide(pieces);
  const marins = battle.combatants.filter((c) => ship.crewIds?.includes(c.id));
  const portee = Math.max(0, ...pieces.map((p) => porteeDeLaPiece(ship, p, marins, { merScale: isMerScene(scene) }, cat) ?? 0));
  if (surTerre && !largueur && !primary && distMetres <= Math.max(portee, porteeDeLEquipage)) return null;
  const desired = !largueur && primary && 'postes' in batteryBlock(get, ship, target, primary) ? headingToBear(primary, secteurDe(vers)) : secteurDe(vers);
  const virage = passage?.virage ?? shipTurnToward(viragesAdmis(scene, ship.id, get().catalogue), heading, desired);
  if (!appareil) {
    manoeuvrerParLeBarreur(get, set, ship.id, virage);
    return null;
  }
  const { net, gameTime } = get();
  if (!actionGate(entreeDeManoeuvre(ship, cat), { active: meneur, battle, scene, netMode: net.mode, gameTime, catalogue: cat }).ok) return null;
  const ecart = passage ? passage.cases * mpt : distMetres - (largueur ? 0 : Math.max(portee, porteeDeLEquipage));
  const voulue = ecart > 0 ? porteeEnCases(ecart, mpt) * mpt : 0;
  if (!virage && !voulue) return null;
  set({ battle: { ...battle, ...prendreLeMouvementDuPilote(battle, meneur, echelleDe(scene), cat) } });
  manoeuvrerParLeBarreur(get, set, ship.id, virage, Math.min(voulue, perteSansDanger(get, ship) ? distanceMaximaleEnVol(get, ship) : mouvementEnVol(get, ship)));
  return null;
}

/** Le chant du navire que conduit l'IA, par les verbes du joueur : la chanson connue qui vaut le plus à qui l'entend, si elle
 *  vaut quelque chose. MDG 09 l.32-40 */
function entonnerLaChanson(get: Get, ship: Combatant): void {
  const { battle, scene, catalogue, net, gameTime } = get();
  if (!battle || !actionGate('chanson-de-marin', { active: ship, battle, scene, netMode: net.mode, gameTime, catalogue }).ok) return;
  const chanteur = garanti(chanteurDuNavire(ship, battle, catalogue), ship.id, 'chanteur du navire');
  const { equipage, officiers } = auditoireDuChant(get, ship);
  const refEnemy = battle.combatants.find((c) => effectivelyHostile(ship, c) && !isVehicle(c) && !isOutOfAction(c, catalogue)) ?? null;
  const gain = (ops: readonly GameOp[] | undefined, qui: readonly Combatant[]): number => (ops ?? []).reduce((n, op) =>
    n + qui.reduce((m, c) => m + opValue(op, chanteur, c, { refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue, combatants: battle.combatants, scene }), 0), 0);
  const choix = maxBy(knownShanties(chanteur, catalogue), (id) => {
    const chanson = entreeDe('seaShanties', id, catalogue);
    return gain(chanson?.crewOps, equipage) + gain(chanson?.captainOps, officiers);
  });
  if (!choix || choix.value <= 0) return;
  jouerSousLePiloteIA(get, ship, (a) => {
    a.chanterLaChanson(ship.id);
    a.jetRegler('chansonDeMarin', 'chanson', choix.item);
    a.jetLancer('chansonDeMarin');
    a.jetValider('chansonDeMarin');
  });
}

/** `c` marche-t-il jusqu'au contact d'une de `cibles`, debout ou `aTerre` (`terrainsFermesA`) ? */
function rejointUneCible(scene: Scene, battle: BattleState, c: Combatant, cibles: readonly Combatant[], aTerre: boolean, cat: Catalogue): boolean {
  const marche = distancesDeMarcheVers(scene, [c.pos!], { ...moveEnv(scene, battle, c, cat), terrainsFermes: terrainsFermesA(c, cat, aTerre) }, cat);
  return cibles.some(({ pos }) => pos && DIR8_ORDER.some((d) => marche.vers(tileKey(pos.x + DIR8_DELTA[d].gx, pos.y + DIR8_DELTA[d].gy, pos.z ?? 0)) !== undefined));
}

/** La posture que l'IA prend au passage étroit : À Terre au bord de celui qui seul mène à une cible de `cibles`, debout
 *  dès qu'elle en est sortie, par les gestes du joueur (`seMettreATerre`, `seRelever`). LSS 38 l.15, l.25 */
export function prendreSaPosture(get: Get, c: Combatant, cibles: readonly Combatant[]): void {
  const { scene, battle, catalogue: cat } = get();
  if (!scene || !battle || !c.pos || !canTakeAction(c, cat)) return;
  const aTerre = c.conditions.find((x) => x.id === COND.aTerre);
  if (aTerre) {
    if (regleDeLaPose(aTerre, cat)?.passage && !isConditionLocked(aTerre, c, cat) && (rejointUneCible(scene, battle, c, cibles, false, cat) || !rejointUneCible(scene, battle, c, cibles, true, cat))) jouerSousLePiloteIA(get, c, (a) => a.seRelever());
    return;
  }
  if (passageARamper(scene, c, cat) && !rejointUneCible(scene, battle, c, cibles, false, cat) && rejointUneCible(scene, battle, c, cibles, true, cat)) jouerSousLePiloteIA(get, c, (a) => a.seMettreATerre());
}

/** Premier servant de plusieurs pièces, `c` tient celle qui est chargée et porte sur une de `cibles`, la sienne d'abord, son
 *  dieu et sa Conscience l'admettant. DPG 29 l.40 ; LDB 40 l.25-31 ; LDB 41 l.76 */
export function tenirUnePiecePrete(get: Get, set: SetFn, c: Combatant, cibles: readonly Combatant[]): void {
  const { scene, battle, catalogue: cat } = get();
  if (!scene || !battle || !c.mannedPoste) return;
  const interdites = ciblesInterdites(get, c);
  const prete = ({ hull, poste }: ReturnType<typeof piecesDuChef>[number]): boolean => poste.loaded !== false && !seLargue(poste.item, cat) && !pieceInterdite(get, c, poste)
    && cibles.some((f) => f.pos && !interdites.has(f.id) && mountedWeaponBears({ mountSide: poste.side }, capEnCombat(get(), hull.id), directionDesCorps(scene, corpsDe(hull)!, corpsDe(f)!, cat)));
  const pieces = piecesDuChef(scene, c, battle.combatants);
  const pretes = pieces.length > 1 ? pieces.filter(prete) : [];
  if (!pretes.length || pretes.some(({ poste }) => poste === c.mannedPoste)) return;
  const [{ poste }] = pretes;
  const passe = franchirLaConscience(get, set, c, [portDe([poste.item])]);
  if (passe) changerDePiece(get, set, passe, c, poste.item.uid);
}
