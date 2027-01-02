import { nomDuNavire } from '../carriers';
import { idDeLaSceneDAbordage } from '../registresDuBord';
import { estLeNavireDeCampagne } from '../monde/coqueDeCampagne';
import { placeDeLAdversaire } from '../bandeDeRencontre';
import { sceneAuteurDuRegistre } from '../monde/registreDesScenes';
import type { WorldMap, MapRoute } from '../worldMap';
import type { Scene, VictoryCondition } from '../monde/scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { estUnNavireAPonts } from '../../data/schemas/catalogue/poseDesPonts';
import { sceneEnJeu } from '../lisiere';
import { fillTerrainRect } from '../sceneEdit/terrain';
import { spawnEnemy } from '../monde/spawn';
import { sourceDeLaGraine } from '../rollSeam';
import { footprintN } from '../monde/footprint';
import type { Pt } from '../monde/path';
import {
  LARGE_DU_BORD,
  jeterLesPlanches,
  milieuDuPont,
  placesSurLePont,
  poserAuCoin,
} from './bord';
import { regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { refLabel as refLabelDuCatalogue } from '../../data/schemas/catalogue/libelles';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { buildScene } from '../mapSpec';
import type { AuthoredEnemy } from '../monde/encounterAuthoring';
import { personnagesDeScene } from '../monde/acteurDeScene';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import type { Combatant } from '../../engine/types';
import { entreeDeConsequencePerdue, entreeDeNarration } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { SeaBoarding, SeaVoyageState } from './etat';

/** L'embuscade AUTHORÉE que la route `route` tend encore au voyage `sea` : une rencontre qui attend un adversaire (`placeDeLAdversaire`), que seul le tour
 *  de campagne lui donne, n'en est pas une. PUR. MyEdO/game#212, MyEdO/game#8024 */
export function embuscadeDuLarge(sea: Pick<SeaVoyageState, 'ambushFired'> | undefined, route: Pick<MapRoute, 'ambush'> | undefined): MapRoute['ambush'] {
  const ambush = route?.ambush;
  if (!ambush || sea?.ambushFired) return undefined;
  const plateau = sceneAuteurDuRegistre(ambush.scene.id);
  return plateau?.encounters.some((e) => e.id === ambush.encounter && placeDeLAdversaire(plateau, e)) ? undefined : ambush;
}

/** Ouvre l'embuscade AUTHORÉE d'une route de mer (couture UNIQUE, #212) — même pipeline que l'embuscade
 *  terrestre (« Attaqués ! », travelFlow) : interruption + scène + rencontre AUTHORÉES. `noSurprise` :
 *  la Poursuite (`startChaseBoarding`) a prévenu (défaut `true`) ; l'ancrage déterministe le fait dépendre
 *  du Test de Perception. Anti-double-feu par `sea.ambushFired`. Retourne `false` si rien à ouvrir. */
export function openAuthoredSeaAmbush(get: Get, set: Set, route: MapRoute | undefined, noSurprise = true): boolean {
  const plan = get().travelPlan;
  const ambush = embuscadeDuLarge(plan?.sea, route);
  if (!ambush) return false;
  set({ travelPlan: { ...plan!, interrupted: true, sea: { ...plan!.sea!, ambushFired: true } } });
  get().quitterLaScene(ambush.scene.id, ambush.entry);
  get().lancerLeCombat(ambush.encounter, undefined, { noSurprise });
  return true;
}

/** Id du combattant d'index `i` de la rencontre `rencontre` (`buildEncounter`). */
const idEnFace = (rencontre: string, i: number): string => `enemy-${rencontre}-${i}`;
const ABORDAGE = 'enc-abordage';
/** Celui de la rencontre d'abordage générique : 0 est la coque hostile, son équipage exposé suit. */
const idDAbordage = (i: number): string => idEnFace(ABORDAGE, i);

interface CoqueDuPont { uid: string; ref: string; nom: string; navireDeCampagne: boolean }

/** La coque du trajet qui porte un combat sur le pont. */
function coqueDuPont(get: Get): CoqueDuPont | null {
  const { travelPlan: plan, vessel } = get();
  if (!plan?.sea) return null;
  const coque = plan.vehicle;
  if (!coque?.creatureId) return null;
  const navireDeCampagne = estLeNavireDeCampagne(coque, vessel);
  return {
    uid: coque.navireDeCampagneUid ?? coque.id,
    ref: coque.creatureId,
    nom: vessel && navireDeCampagne ? nomDuNavire(vessel, get().catalogue) : nomDe(coque),
    navireDeCampagne,
  };
}

/** Le corps d'une créature `ref` avant qu'elle n'entre en scène. */
const corpsAttendu = (ref: string, cat: Catalogue): Combatant => spawnEnemy({ ref }, ref, { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat);

/** L'adversaire d'un combat sur le pont : ses ennemis et l'objectif de la rencontre `id`. */
interface RencontreDuPont { id: string; ennemis: AuthoredEnemy[]; victoryCondition?: VictoryCondition }

/** Le plancher qui tient lieu de ponts à la coque qui n'en a pas : son étendue, la case de la coque, celle où arrive le groupe. */
const PLANCHER = { w: 14, h: 6, coque: { x: 1, y: 3 }, groupe: { x: 6, y: 3 } };

/** La Scène GÉNÉRIQUE du PONT, construite à la volée : la coque du trajet au camp allié (le groupe y EMBARQUE au
 *  `lancerLeCombat`) flotte sur l'eau, ses ponts ou leur `PLANCHER`, le groupe au milieu de son pont principal ; la `rencontre`
 *  l'assaille. Le navire `hostile` la borde au nord, cap pour cap, des planches jetées de l'une à l'autre ; les autres
 *  ennemis nagent le long de ses flancs (`leLongDuBord`) jusqu'à ce que l'appelant les place. */
function sceneDuPont(coque: CoqueDuPont, label: string, rencontre: RencontreDuPont, cat: Catalogue, hostile?: AuthoredEnemy): Scene {
  const aPonts = estUnNavireAPonts(coque.ref, cat);
  const allie: AuthoredEnemy = { vehicule: { id: coque.ref }, pos: { x: 0, y: 0 }, camp: 'groupe', label: coque.nom, navireDeCampagne: coque.navireDeCampagne };
  const sien = aPonts ? poserAuCoin(coque.ref, { x: 0, y: 0 }, cat) : { ...PLANCHER, pos: PLANCHER.coque };
  const leur = hostile?.vehicule ? poserAuCoin(hostile.vehicule.id, { x: 0, y: 0 }, cat) : { w: 0, h: 0, pos: { x: 0, y: 0 } };
  const nageurs = rencontre.ennemis.filter((e) => e !== hostile);
  const corps = Math.max(1, ...nageurs.map((e) => (e.creature ? footprintN(corpsAttendu(e.creature.id, cat), cat) : 1)));
  const bord = Math.max(LARGE_DU_BORD, corps + 1);
  const large = Math.max(sien.w, leur.w) + 2 * bord;
  const milieu = (w: number) => Math.floor((large - w) / 2);
  const coinDuLeur = { x: milieu(leur.w), y: bord };
  const coin = { x: milieu(sien.w), y: bord + (hostile ? leur.h + 1 : 0) };
  const enPos = (p: { x: number; y: number }, c: { x: number; y: number }) => ({ x: p.x + c.x, y: p.y + c.y });
  const place = (e: AuthoredEnemy): AuthoredEnemy => (e === hostile
    ? { ...e, pos: enPos(leur.pos, coinDuLeur), facing: 'E' }
    : { ...e, pos: enPos(leLongDuBord(nageurs.indexOf(e), corps, sien), coin) });
  const batie = buildScene({
    id: idDeLaSceneDAbordage(coque.uid),
    label,
    size: [large, coin.y + sien.h + bord],
    metresPerTile: sceneMetresPerTile(undefined),
    terrain: cat['defauts-de-compilation.json'].large.id,
    ambiance: 'exterieur',
    heroStart: enPos(PLANCHER.groupe, coin),
    encounters: [{
      id: rencontre.id,
      enemies: [...rencontre.ennemis.map(place), { ...allie, pos: enPos(sien.pos, coin), ...(aPonts ? { facing: 'E' as const } : {}) }],
      ...(rencontre.victoryCondition ? { victoryCondition: rencontre.victoryCondition } : {}),
      ...(hostile ? { butinDesVaincus: true as const } : {}), // MDG 77 l.9
    }],
  }, cat);
  const notre = idEnFace(rencontre.id, rencontre.ennemis.length);
  const surLEau = aPonts ? batie : fillTerrainRect(batie, { ...coin, w: sien.w, h: sien.h }, cat['defauts-de-compilation.json'].pont.id);
  const scene = hostile ? jeterLesPlanches(surLEau, notre, idEnFace(rencontre.id, rencontre.ennemis.indexOf(hostile)), cat) : surLEau;
  const depart = milieuDuPont(sceneEnJeu(scene, cat), notre, cat);
  return depart ? situer(scene, new Map(scene.entities.flatMap((e) => (e.kind === 'heroStart' ? [[e.id, depart]] : [])))) : scene;
}

/** La case, comptée du coin du `bord`, où nage le `i`-ième de ceux qui l'assaillent, large de `corps` cases : contre ses flancs, au
 *  sud puis au nord, du milieu vers la poupe et la proue. PUR. */
function leLongDuBord(i: number, corps: number, bord: { w: number; h: number }): { x: number; y: number } {
  const file = Math.floor(i / 2), decalage = Math.ceil(file / 2) * (file % 2 ? 1 : -1) * (corps + 1);
  return { x: Math.floor((bord.w - corps) / 2) + decalage, y: i % 2 ? -corps : bord.h };
}

/** `scene` où chaque entité de `places` se tient à sa case. PUR. */
const situer = (scene: Scene, places: ReadonlyMap<string, Pt>): Scene => ({
  ...scene,
  entities: scene.entities.map((e) => { const p = places.get(e.id); return p ? { ...e, pos: { x: p.x, y: p.y }, z: p.z || undefined } : e; }),
});

/** Lance le combat `encounterId` de la Scène du pont : INTERROMPT la traversée, puis y entre et lance le combat
 *  (`entrerDansLaScene`), son annonce `debut` au journal — MÊME couture de suspension/reprise que l'embuscade authorée (`openAuthoredSeaAmbush` :
 *  `interrupted` + `lancerLeCombat` suspend la cascade en cours, le teardown de combat la reprend).
 *  Le groupe ne quitte pas son bord : il s'y tient depuis la même minute (`Jeu.enSceneDepuis`). `onVictory` : la suite jouée sur la victoire (`finishVictory`). */
function combattreSurLePont(get: Get, set: Set, scene: Scene, encounterId: string, debut: PlayerText, onVictory?: Flow, noSurprise = true): void {
  const plan = garanti(get().travelPlan?.sea && get().travelPlan, encounterId, 'traversée en mer');
  set({ travelPlan: { ...plan, interrupted: true, sea: { ...plan.sea!, boarding: undefined } } });
  const depuis = get().enSceneDepuis;
  get().ecrireAuJournal(entreeDeNarration(debut));
  get().entrerDansLaScene(scene, [encounterId, onVictory, { noSurprise }]);
  set({ enSceneDepuis: depuis });
}

/** L'abordage du navire hostile `b` sur le pont : sa coque porte sa première vague d'abordage et son chef comme équipage exposé
 *  (MDG 71-77), sur son pont principal quand elle en a (`placesSurLePont`). */
function buildBoardingScene(coque: CoqueDuPont, b: SeaBoarding, wave: number, cat: Catalogue): Scene {
  const chef = b.chefRef ? 1 : 0;
  // Équipage EXPOSÉ de la coque ennemie = la vague (crew + chef).
  const crewIds = Array.from({ length: wave + chef }, (_, i) => idDAbordage(i + 1));
  const hostile: AuthoredEnemy = { vehicule: { id: b.shipRef }, pos: { x: 0, y: 0 }, label: b.label, equipage: personnagesDeScene(...crewIds) };
  const ennemis: AuthoredEnemy[] = [
    hostile,
    ...Array.from({ length: wave }, () => ({ creature: { id: b.crewRef }, pos: { x: 0, y: 0 } })),
    ...(b.chefRef ? [{ creature: { id: b.chefRef }, pos: { x: 0, y: 0 } }] : []),
  ];
  const scene = sceneDuPont(coque, `Abordage — ${b.label}`, { id: ABORDAGE, ennemis }, cat, hostile);
  const enJeu = sceneEnJeu(scene, cat);
  const pose = corpsAttendu(b.crewRef, cat);
  const cases = placesSurLePont(enJeu, { combatants: [], zones: [] }, garanti(enJeu.entities.find((e) => e.id === idDAbordage(0)), b.shipRef, 'coque d’abordage'), crewIds.length, pose, cat);
  return situer(scene, new Map(crewIds.flatMap((id, i) => (cases[i] ? [[id, cases[i]]] : []))));
}

/** Ouvre l'abordage GÉNÉRIQUE dérivé de l'événement (`SeaBoarding`) sur le pont (`combattreSurLePont`), les deux coques
 *  amarrées bord à bord (`estAmarree`). MSRC 43 l.70 */
function openGenericBoarding(get: Get, set: Set, b: SeaBoarding): void {
  const coque = garanti(coqueDuPont(get), b.shipRef, 'coque du trajet abordée');
  const cat = get().catalogue;
  const taille = Math.max(1, Math.round(regle('abordage-taille-de-vague', cat)));
  const marins = Math.max(0, b.nombre - (b.chefRef ? 1 : 0));
  const vague = Math.min(taille, marins);
  combattreSurLePont(get, set, buildBoardingScene(coque, b, vague, cat), ABORDAGE, t('sv.boardingStart', { ship: b.label }));
  // MDG 79 l.62, l.68
  const battle = get().battle;
  const coqueHostile = inBattleId(battle, idDAbordage(0));
  if (battle && coqueHostile) {
    if (marins > vague) coqueHostile.reserveDAbordage = { ref: b.crewRef, restant: marins - vague, vague: taille };
    set({ battle: { ...battle, amarrages: [{ coque: coqueHostile.id, cible: idDAbordage(1 + vague + (b.chefRef ? 1 : 0)), cordes: [], reunies: true }] } });
  }
}

/** COMBAT EN MER (op `combatEnMer`) : `adversaire.nombre` créatures attaquent le navire de campagne le long de ses flancs
 *  (`combattreSurLePont`) ; chacune est repoussée à `repousseAPct` % de ses Blessures de départ ou
 *  moins (objectif `woundsThreshold` sans cible), `victoire` se joue sur la victoire. Rend les lignes.
 *  MDG 79 l.56, l.58, l.66 */
export function combattreEnMer(get: Get, set: Set, o: Extract<GameOp, { op: 'combatEnMer' }>, label: string): EntreeDuJournal[] {
  const coque = coqueDuPont(get);
  if (!coque) return [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'navire')];
  const { id, count: nombre, optionals } = o.adversaire;
  const ennemis: AuthoredEnemy[] = Array.from({ length: nombre }, () => ({
    creature: { id }, pos: { x: 0, y: 0 }, ...(optionals ? { optionals: structuredClone(optionals) } : {}), // #2097
  }));
  const cat = get().catalogue;
  const adversaire = `${nombre} × ${refLabelDuCatalogue('creatures', { id }, undefined, cat)}`;
  const scene = sceneDuPont(coque, `${label} — ${adversaire}`, {
    id: 'enc-en-mer', ennemis,
    ...(o.repousseAPct !== undefined ? { victoryCondition: { type: 'woundsThreshold' as const, atOrBelowPercent: o.repousseAPct } } : {}),
  }, cat);
  combattreSurLePont(get, set, scene, 'enc-en-mer', t('sv.combatEnMerStart', { label, adversaire }), o.victoire && structuredClone(o.victoire)); // #2097
  return [];
}

/** Rattrapé par un navire hostile → ABORDAGE (MDG 65 l.68). Priorité : embuscade AUTHORÉE de la route
 *  (SURCHARGE d'auteur, jamais une condition d'existence) ; à défaut, l'abordage se DÉRIVE de l'événement
 *  lui-même (le navire hostile `sea.boarding` engendre la rencontre GÉNÉRIQUE bord à bord). */
export function startChaseBoarding(get: Get, set: Set): void {
  const plan = get().travelPlan;
  const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan?.routeId);
  if (openAuthoredSeaAmbush(get, set, route)) return;
  openGenericBoarding(get, set, garanti(plan?.sea?.boarding, 'abordage', 'navire hostile en vue'));
}
