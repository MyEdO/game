import { nomDuNavire } from '../carriers';
import { estLeNavireDeCampagne } from '../monde/coqueDeCampagne';
import { placeDeLAdversaire } from '../bandeDeRencontre';
import { sceneAuteurDuRegistre } from '../monde/registreDesScenes';
import type { WorldMap, MapRoute } from '../worldMap';
import type { Scene, VictoryCondition } from '../monde/scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { rectangleDesPonts } from '../../data/schemas/catalogue/poseDesPonts';
import { provenanceDesNavires } from '../planDeNavire';
import { sceneEnJeu } from '../lisiere';
import { freeTilesNear } from '../summonFlow';
import { regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { refLabel as refLabelDuCatalogue } from '../../data/schemas/catalogue/libelles';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { buildScene } from '../mapSpec';
import type { AuthoredEnemy } from '../monde/encounterAuthoring';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import { entreeDeConsequencePerdue } from '../../engine/journal';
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

/** Id de la Scène d'abordage GÉNÉRIQUE (construite à la volée, re-enregistrée à chaque abordage dérivé). */
const BOARDING_SCENE_ID = 'abordage-generique';

/** Id du combattant d'index `i` de la rencontre d'abordage générique (`buildEncounter`) : 0 est la coque
 *  hostile, son équipage exposé suit. */
const idDAbordage = (i: number): string => `enemy-enc-abordage-${i}`;

interface CoqueDuPont { ref: string; nom: string; navireDeCampagne: boolean }

/** La coque du trajet qui porte un combat sur le pont. */
function coqueDuPont(get: Get): CoqueDuPont | null {
  const { travelPlan: plan, vessel } = get();
  if (!plan?.sea) return null;
  const coque = plan.vehicle;
  if (!coque?.creatureId) return null;
  const navireDeCampagne = estLeNavireDeCampagne(coque, vessel);
  return {
    ref: coque.creatureId,
    nom: vessel && navireDeCampagne ? nomDuNavire(vessel, get().catalogue) : nomDe(coque),
    navireDeCampagne,
  };
}

/** La Scène GÉNÉRIQUE du PONT, construite à la volée : la coque de campagne au camp allié (le groupe y
 *  EMBARQUE au `lancerLeCombat`), `ennemis` en face — MÊME machinerie navale que les scènes authorées
 *  (`buildScene` + `enemies` terse, cf. `16-embuscade-fluviale`/`ls-abordage-cogue`). */
function sceneDuPont(coque: CoqueDuPont, label: string, debut: string, rencontre: { id: string; ennemis: AuthoredEnemy[]; victoryCondition?: VictoryCondition }, cat: Catalogue): Scene {
  const metresPerTile = sceneMetresPerTile(undefined);
  const allie: AuthoredEnemy = {
    vehicule: { id: coque.ref }, pos: { x: 3, y: 6 }, camp: 'groupe', label: coque.nom, navireDeCampagne: coque.navireDeCampagne,
  };
  const apparitions = [...rencontre.ennemis, allie].map((entite) => ({
    entite, ponts: rectangleDesPonts({ metresPerTile }, entite, cat),
  }));
  // Le cadre englobe les ponts sans changer les distances entre les apparitions.
  const ponts = apparitions.flatMap((a) => a.ponts ?? []);
  const x0 = Math.min(0, ...ponts.map((p) => p.x));
  const y0 = Math.min(0, ...ponts.map((p) => p.y));
  const x1 = Math.max(18, ...ponts.map((p) => p.x + p.w));
  const y1 = Math.max(12, ...ponts.map((p) => p.y + p.h));
  return buildScene({
    id: BOARDING_SCENE_ID,
    label,
    size: [x1 - x0, y1 - y0],
    metresPerTile,
    terrain: cat['defauts-de-compilation.json'].pont.id,
    ambiance: 'exterieur',
    heroStart: [3 - x0, 7 - y0],
    startMessage: { texte: debut },
    encounters: [{
      id: rencontre.id,
      enemies: apparitions.map(({ entite, ponts }) => ({
        ...entite, pos: { x: entite.pos.x - x0, y: entite.pos.y - y0 },
        ...(ponts ? { facing: ponts.cap } : {}),
      })),
      ...(rencontre.victoryCondition ? { victoryCondition: rencontre.victoryCondition } : {}),
    }],
  }, cat);
}

/** Lance le combat `encounterId` de la Scène du pont : INTERROMPT la traversée, puis y entre et lance le combat
 *  (`entrerDansLaScene`) — MÊME couture de suspension/reprise que l'embuscade authorée (`openAuthoredSeaAmbush` :
 *  `interrupted` + `lancerLeCombat` suspend la cascade en cours, le teardown de combat la reprend).
 *  `onVictory` : la suite jouée sur la victoire (`finishVictory`). */
function combattreSurLePont(get: Get, set: Set, scene: Scene, encounterId: string, onVictory?: Flow, noSurprise = true): void {
  const plan = garanti(get().travelPlan?.sea && get().travelPlan, encounterId, 'traversée en mer');
  set({ travelPlan: { ...plan, interrupted: true, sea: { ...plan.sea!, boarding: undefined } } });
  get().entrerDansLaScene(scene, [encounterId, onVictory, { noSurprise }]);
}

/** L'abordage du navire hostile `b` sur le pont : sa coque porte sa première vague d'abordage
 *  et son chef comme équipage exposé (MDG 14), posés sur les cases libres de ses ponts quand elle en a (`freeTilesNear`). */
function buildBoardingScene(coque: CoqueDuPont, b: SeaBoarding, wave: number, cat: Catalogue): Scene {
  const chef = b.chefRef ? 1 : 0;
  // Équipage EXPOSÉ de la coque ennemie = la vague (crew + chef).
  const crewIds = Array.from({ length: wave + chef }, (_, i) => idDAbordage(i + 1));
  const ennemis: AuthoredEnemy[] = [
    { vehicule: { id: b.shipRef }, pos: { x: 14, y: 6 }, label: b.label, crewIds },
    ...Array.from({ length: wave }, (_, i) => ({ creature: { id: b.crewRef }, pos: { x: 12, y: 3 + (i % 6) } })),
    ...(b.chefRef ? [{ creature: { id: b.chefRef }, pos: { x: 16, y: 6 } }] : []),
  ];
  const scene = sceneDuPont(coque, `Abordage — ${b.label}`, t('sv.boardingStart', { ship: b.label }), { id: 'enc-abordage', ennemis }, cat);
  const enJeu = sceneEnJeu(scene, cat);
  const hostile = garanti(enJeu.entities.find((e) => e.id === idDAbordage(0)), b.shipRef, 'coque d’abordage');
  const aBord = new Set([...provenanceDesNavires(enJeu, cat).cases].filter(([, id]) => id === hostile.id).map(([cle]) => cle));
  if (!aBord.size) return scene;
  const cases = freeTilesNear(enJeu, { combatants: [], zones: [] }, { ...hostile.pos, z: hostile.z ?? 0 }, crewIds.length, {}, cat, aBord);
  const places = new Map(crewIds.map((id, i) => [id, cases[i]]));
  return {
    ...scene,
    entities: scene.entities.map((e) => {
      const p = places.get(e.id);
      return p ? { ...e, pos: { x: p.x, y: p.y }, ...(p.z ? { z: p.z } : {}) } : e;
    }),
  };
}

/** Ouvre l'abordage GÉNÉRIQUE dérivé de l'événement (`SeaBoarding`) sur le pont (`combattreSurLePont`).
 */
function openGenericBoarding(get: Get, set: Set, b: SeaBoarding): void {
  const coque = garanti(coqueDuPont(get), b.shipRef, 'coque du trajet abordée');
  const cat = get().catalogue;
  const taille = Math.max(1, Math.round(regle('abordage-taille-de-vague', cat)));
  const marins = Math.max(0, b.nombre - (b.chefRef ? 1 : 0));
  const vague = Math.min(taille, marins);
  combattreSurLePont(get, set, buildBoardingScene(coque, b, vague, cat), 'enc-abordage');
  // MDG 15 l.141, l.147
  const battle = get().battle;
  const coqueHostile = inBattleId(battle, idDAbordage(0));
  if (battle && coqueHostile && marins > vague) {
    coqueHostile.reserveDAbordage = { ref: b.crewRef, restant: marins - vague, vague: taille };
    set({ battle: { ...battle } });
  }
}

/** COMBAT EN MER (op `combatEnMer`) : `adversaire.nombre` créatures attaquent sur le pont du navire de
 *  campagne (`combattreSurLePont`) ; chacune est repoussée à `repousseAPct` % de ses Blessures de départ ou
 *  moins (objectif `woundsThreshold` sans cible), `victoire` se joue sur la victoire. Rend les lignes.
 *  MDG 15 l.135, l.137, l.145 */
export function combattreEnMer(get: Get, set: Set, o: Extract<GameOp, { op: 'combatEnMer' }>, label: string): EntreeDuJournal[] {
  const coque = coqueDuPont(get);
  if (!coque) return [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'navire')];
  const { id, count: nombre, optionals } = o.adversaire;
  const ennemis: AuthoredEnemy[] = Array.from({ length: nombre }, (_, i) => ({
    creature: { id }, pos: { x: 12 - 2 * Math.floor(i / 3), y: 2 + 4 * (i % 3) }, ...(optionals ? { optionals: structuredClone(optionals) } : {}), // #2097
  }));
  const cat = get().catalogue;
  const adversaire = `${nombre} × ${refLabelDuCatalogue('creatures', { id }, undefined, cat)}`;
  const scene = sceneDuPont(coque, `${label} — ${adversaire}`, t('sv.combatEnMerStart', { label, adversaire }), {
    id: 'enc-en-mer', ennemis,
    ...(o.repousseAPct !== undefined ? { victoryCondition: { type: 'woundsThreshold' as const, atOrBelowPercent: o.repousseAPct } } : {}),
  }, cat);
  combattreSurLePont(get, set, scene, 'enc-en-mer', o.victoire && structuredClone(o.victoire)); // #2097
  return [];
}

/** Rattrapé par un navire hostile → ABORDAGE (MDG 13 l.419). Priorité : embuscade AUTHORÉE de la route
 *  (SURCHARGE d'auteur, jamais une condition d'existence) ; à défaut, l'abordage se DÉRIVE de l'événement
 *  lui-même (le navire hostile `sea.boarding` engendre la rencontre GÉNÉRIQUE bord à bord). */
export function startChaseBoarding(get: Get, set: Set): void {
  const plan = get().travelPlan;
  const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan?.routeId);
  if (openAuthoredSeaAmbush(get, set, route)) return;
  openGenericBoarding(get, set, garanti(plan?.sea?.boarding, 'abordage', 'navire hostile en vue'));
}
