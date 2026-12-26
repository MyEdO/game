/**
 * MUTATIONS PURES de Scène (Scene → Scene) — Node-safe, ZÉRO dépendance UI/gameIso. Elles vivent
 * hors de l'éditeur pour que le compilateur headless-editor (`noyau/mapSpec.buildScene`, exécuté via
 * `tsx` par le générateur d'arène en Node) puisse les rejouer sans tirer le rendu.
 *
 * Chaque fonction renvoie une NOUVELLE Scène (immuable) : ce sont les ÉCRIVAINS de l'éditeur, sa scène
 * vit hors du store. Les lectures (outil, sélection, picking, emprise du pinceau) vivent dans
 * `./sceneEditLecture`. NE JAMAIS importer `../ui/` ni `../gameIso/` ici.
 */
import type { Id } from '../data/schemas/grammaire/ref';
import type { RectDeCases } from '../data/schemas/grammaire/valeurs';
import type { EntreeNommee } from '../data/schemas/source/dossier';
import {
  dialoguesDeLaScene,
  emptyScene,
  Scene,
  SceneEntity,
  SceneEffectZone,
  type SceneStationAnchor,
  type Dialogue,
  type DialogueChoice,
  type DialogueNode,
  type EncounterDef,
  CellSide,
  canonEdge,
  EncounterMember,
  heightAt,
  layerTiles,
  porteAuteur,
  secretAuteur,
  verrousAuteur,
  tileAt,
  reposDeScene,
  WallSeg,
  WallSide,
  ArchitectureBody,
  ArchitectureEdgeRef,
  ArchitecturePart,
  type ArchitectureStorey,
  type FacadeFeature,
  FacadeSection,
  BuildingMass,
  type Emprise,
  RoofDefaults,
  ZoneArea,
  type SceneDesToits,
  rectJouable,
  isWalkable,
  isMerScene,
  solPraticable,
  sansLesEntites,
} from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { aretesA } from './monde/wallIndex';
import { ficheNommee } from './monde/sceneNpc';
import type { ResolveurDePreset } from './monde/resolveursDuNarratif';
import { estUneCoqueNavale } from './monde/coqueDeCampagne';
import { translaterLaScene } from './translationDeLaScene';
import { memoByRefDeps } from './monde/sceneMemo';
import type { FireArc, AuthoredShipPoste } from '../engine/types';
import type { Dir8 } from '../geometry/dir8';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs';
import { type MapPlace, type MapRoute, type PlacePoi, type WorldMap } from './worldMap';
import type { CollectionDuDecor, DecorDeCarte } from '../data/schemas/grammaire/decor';
import {
  ajouterLieu,
  ajouterPoi,
  BORNES_DE_CARTE,
  lierLieux,
  majCarte,
  majLieu,
  majRoute,
  etablissementRetire,
  offreRenommee,
  siegeRenomme,
  refusDeRetirerLEtablissement,
  supprimerLieu,
  supprimerRoute,
  decorDe,
  majDuDecor,
  retirerDuDecor,
  ajouterRegion,
  supprimerRegion,
  reprojeter,
  type PatchDeCarte,
  type PatchDeRoute,
} from './worldMapEdit';
import { t as tr, type MsgKey } from '../i18n';
import { nextEntityId } from '../lib/entityId';
import type { IdDeRegion } from '../lib/idDeLieu';
import { idDEntiteNeuf, idsDesAutresScenes, type IdsDesAutresScenes } from './monde/idsDEntites';
import { siegeEmplacementEntity } from './monde/siegeEmplacement';
import { stairFlightCells, interiorCells } from './planDefects';
import { estAbsent, terrainAbsent, terrainsAvecGlyphe } from './monde/terrain';
import {
  assignSeat,
  pruneSeatAssignments,
  releaseSeat,
  seatIsOccupiable,
  seatPoseOf,
  seatSlotsOf,
  type SeatAssignmentResult,
  type SeatAssignments,
  type SeatOccupant,
} from './monde/seating';
import { METRES_PER_LEVEL } from './monde/relief';
import { entityKindSchema } from '../data/schemas/grammaire/entiteDeScene';
import {
  encounterDefSchema,
  PIECES_DE_LA_SCENE,
  PORTEES_DE_LA_RENCONTRE,
  refusDeLEntite,
  sceneSchema,
  typeNonNomme,
  type Terrain,
  type SceneRoofDefaults,
  type ReliefDefaults,
  POINTS_D_ENTREE_DE_LA_SCENE,
} from '../data/schemas/defs-scenes/scene';
import { ZONES_DE_LA_SCENE } from '../data/schemas/grammaire/objectif';
import { PENTE_TOIT_DEG } from '../data/schemas/grammaire/bati';
import { LISTES_DU_TERRAIN } from '../data/schemas/grammaire/terrain';
import {
  champ,
  ecritureAuFormulaire,
  monteeAuFormulaire,
  rescellementAuFormulaire,
  retraitAuFormulaire,
  sansLesChamps,
  type ChoixDuFormulaire,
  type EcritureDeValeur,
  type Segment,
  fauteNeuve,
} from './edition/formulaire';
import { batimentsDeLEmpriseRenommee, batimentsSansLEmprise, elementDuBatimentRenomme } from './edition/formulaireDeBatiment';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { buildingRoofMaterial, massFootprintCells } from './monde/buildings';
import { sceneZoneTiles, zoneAreaTiles } from './monde/zones';
import { tileKey, type Pt as ScenePt } from './monde/path';
import { premiereCaseEnAnneaux, tientDebout } from './monde/combatGeometry';
import { actionNeuve, aUnRoleEnJeu, offresRenommees } from './monde/usable';
import { CAP_IDENTITE_PROP, capDecorAdmis, type Calage } from '../data/schemas/props.types';
import { ancreDuDecor, entiteFootTiles } from './monde/footprint';
import { appuiSous, emporterLesObjets, normaliserLesAppuis, poseDeLAncre } from './monde/poseDuDecor';
import { entitesEnCaseEtage } from './monde/decorIndex';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { sitesDeLaPortee } from '../data/schemas/grammaire/collection-cle';
import { DIALOGUES_DE_LA_SCENE, PORTEES_DE_LA_SCENE, RENCONTRES_DE_LA_SCENE, SCENES_DU_PROJET } from '../data/schemas/defs-scenes/communs';
import { projetSchema } from '../data/schemas/defs-scenes/projet';
import { worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { REGIONS_DE_LA_CARTE } from '../data/schemas/grammaire/route';
import { idDeRegionSchema } from '../data/schemas/grammaire/lieu';
import {
  SOUS_ENTREES,
  ajouteEntree,
  etatCouvert,
  idFrais,
  indiceCouple,
  type CorpsNeuf,
  type RegistreCreable,
} from '../data/schemas/defs-scenes/ecritures-du-narratif';
import { ecritAuChemin, type CibleNarrative, type SiteLocal } from '../data/schemas/defs-scenes/refs-narratives';
import { auChemin, estObjet } from '../lib/objet.mjs';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { refusDId, refusDeRenommage, refusDeRetrait as refusDeRetraitNarratif, renommeAuProjet, retireDuProjet } from './narratifEdit';
import {
  choixDuChamp,
  DOCUMENTS,
  noeudNeuf,
  exclusDuPorteur,
  formeDuPorteur,
  projetAvecLePorteur,
  type CadreDuPorteur,
  type ProjetDEdition,
  type DonneeDuPorteur,
  type SorteDePorteur,
  type EntityTool,
  type Sel,
  type Tool,
  EFFECT_ZONE_SEEDS,
  dansLaCarte,
  edgeWallState,
  effectZoneArea,
  effectZoneRect,
  empriseDuPinceau,
  entityAt,
  selPos,
  selRect,
  accesDe,
  ficheDePersonnage,
} from './sceneEditLecture';
import { tableTotale } from '../lib/tableTotale';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

export type Pt = { x: number; y: number };

function boundedRect(scene: Scene, rect: RectDeCases): RectDeCases {
  const w = Math.max(1, Math.min(rect.w, scene.dimensions.w));
  const h = Math.max(1, Math.min(rect.h, scene.dimensions.h));
  return {
    x: Math.max(0, Math.min(scene.dimensions.w - w, rect.x)),
    y: Math.max(0, Math.min(scene.dimensions.h - h, rect.y)),
    w,
    h,
  };
}

/** Pose la lisière de `scene` (`Scene.lisiere`) à l'id `id` de `lisieres.json`, ou la retire (`null`). MyEdO/game#6459 */
export function setLisiere(scene: Scene, id: Id<'lisiere'> | null): Scene {
  const { lisiere: _avant, ...sans } = scene;
  if (id === null) return _avant ? sans : scene;
  return _avant?.id === id ? scene : { ...scene, lisiere: { id } };
}

/** Pose la zone jouable de `scene` au rectangle `rect` plafonné à la grille (`boundedRect`) ; `null`, ou un rectangle qui
 *  couvre toute la grille, la retire : toute la carte se joue (`rectJouable`). #4392 */
export function setZoneJouable(scene: Scene, rect: RectDeCases | null): Scene {
  const r = rect && boundedRect(scene, rect);
  const { zoneJouable: _avant, ...toute } = scene;
  if (!r || (r.w === scene.dimensions.w && r.h === scene.dimensions.h)) return _avant ? toute : scene;
  const a = scene.zoneJouable;
  if (a && a.x === r.x && a.y === r.y && a.w === r.w && a.h === r.h) return scene;
  return { ...scene, zoneJouable: { x: r.x, y: r.y, w: r.w, h: r.h } };
}

/** Réécrit le corps `bodyId` par `update`. No-op si le corps est absent. */
export function updateArchitectureBody(scene: Scene, bodyId: string, update: (body: ArchitectureBody) => ArchitectureBody): Scene {
  const body = scene.architecture?.find((candidate) => candidate.id === bodyId);
  if (!body) return scene;
  return { ...scene, architecture: scene.architecture!.map((candidate) => (candidate.id === bodyId ? update(candidate) : candidate)) };
}

/** Pose le libellé et le type de bâtiment du corps `bodyId` ; `undefined` retire le champ. Le type gouverne
 *  la couverture des toitures dérivées (`toitureEffective`) : le changer re-dérive les masses dans le geste. */
export function patchArchitectureBody(scene: Scene, bodyId: string, patch: Partial<Pick<ArchitectureBody, 'label' | 'style'>>, cat: Catalogue = catalogueDuProcessus()): Scene {
  const out = updateArchitectureBody(scene, bodyId, (body) => champs(body, patch));
  return 'style' in patch ? rederiveRoofMasses(out, cat) : out;
}

/** Pose un champ de l'INTENTION de toiture du corps (`poseToitureDeCorps`) et re-dérive ses masses. */
export function poseToitureDuCorps(scene: Scene, bodyId: string, champ: keyof RoofDefaults, valeur: RoofDefaults[keyof RoofDefaults] | undefined, cat: Catalogue = catalogueDuProcessus()): Scene {
  return rederiveRoofMasses(updateArchitectureBody(scene, bodyId, (body) => poseToitureDeCorps(body, champ, valeur)), cat);
}

type ExclusionDeToiture = NonNullable<ArchitectureBody['roofExclusions']>[number];

/** Ajoute au corps une exclusion de toiture sur `rect` (plafonné à la carte), à l'étage `z`, et re-dérive ses masses. */
export function addRoofExclusion(scene: Scene, bodyId: string, z: number, rect: RectDeCases, cat: Catalogue = catalogueDuProcessus()): Scene {
  return rederiveRoofMasses(updateArchitectureBody(scene, bodyId, (body) => ({
    ...body,
    roofExclusions: [...(body.roofExclusions ?? []), { z, rect: boundedRect(scene, rect) }],
  })), cat);
}

/** Patche l'exclusion de toiture `i` du corps (rectangle plafonné à la carte) et re-dérive ses masses. */
export function patchRoofExclusion(scene: Scene, bodyId: string, i: number, patch: Partial<ExclusionDeToiture>, cat: Catalogue = catalogueDuProcessus()): Scene {
  return rederiveRoofMasses(updateArchitectureBody(scene, bodyId, (body) => ({
    ...body,
    roofExclusions: (body.roofExclusions ?? []).map((ex, j) => (j === i ? { ...ex, ...patch, ...(patch.rect ? { rect: boundedRect(scene, patch.rect) } : {}) } : ex)),
  })), cat);
}

/** Retire l'exclusion de toiture `i` du corps (la dernière retirée, le champ quitte le corps) et re-dérive. */
export function removeRoofExclusion(scene: Scene, bodyId: string, i: number, cat: Catalogue = catalogueDuProcessus()): Scene {
  return rederiveRoofMasses(updateArchitectureBody(scene, bodyId, (body) => {
    const roofExclusions = (body.roofExclusions ?? []).filter((_, j) => j !== i);
    if (roofExclusions.length) return { ...body, roofExclusions };
    const { roofExclusions: _vide, ...sans } = body;
    return sans;
  }), cat);
}

/** Patche l'étage `storeyId` du corps `bodyId`. */
export function patchArchitectureStorey(scene: Scene, bodyId: string, storeyId: string, patch: Partial<ArchitectureStorey>): Scene {
  return updateArchitectureBody(scene, bodyId, (body) => ({
    ...body,
    storeys: body.storeys.map((storey) => (storey.id === storeyId ? { ...storey, ...patch } : storey)),
  }));
}

/** Patche le volume `partId` ; son emprise est plafonnée à la carte (`boundedRect`, comme à sa création). */
export function patchArchitecturePart(scene: Scene, bodyId: string, storeyId: string, partId: string, patch: Partial<ArchitecturePart>): Scene {
  return updateArchitectureBody(scene, bodyId, (body) => ({
    ...body,
    storeys: body.storeys.map((storey) => (storey.id !== storeyId ? storey : {
      ...storey,
      parts: storey.parts.map((part) => (part.id !== partId ? part : { ...part, ...patch, ...(patch.foot ? { foot: boundedRect(scene, patch.foot) } : {}) })),
    })),
  }));
}

/** Patche le pan de façade `facadeId` du corps `bodyId`. */
export function patchFacadeSection(scene: Scene, bodyId: string, facadeId: string, patch: Partial<FacadeSection>): Scene {
  return updateArchitectureBody(scene, bodyId, (body) => ({
    ...body,
    facades: body.facades.map((facade) => (facade.id === facadeId ? { ...facade, ...patch } : facade)),
  }));
}

/** Arête `edge` portée à l'étage `z` (l'étage 0 est implicite). */
function areteALEtage<T extends { z?: number }>(edge: T, z: number): T {
  const { z: _avant, ...reste } = edge;
  return (z === 0 ? reste : { ...reste, z }) as T;
}

/** BORNES d'une ouverture de façade, en fraction de son arête : `offset` place son centre (0 = début,
 *  1 = fin), `width` est sa largeur. Lues par l'Inspecteur pour ses champs, tenues ici à l'écriture. */
export const BORNES_D_OUVERTURE = { offset: { min: 0, max: 1 }, width: { min: 0.05, max: 1 } } as const;
/** La position et la largeur d'une ouverture qui n'en porte pas, en fraction de l'arête. */
export const DEFAUTS_D_OUVERTURE = { offset: 0.5, width: 0.6 } as const;

/** Ouverture `feature` patchée par `patch`, chaque fraction ramenée dans `BORNES_D_OUVERTURE` ;
 *  `undefined` retire le champ (défaut de rendu). */
function ouverturePatchee(feature: FacadeFeature, patch: Partial<Omit<FacadeFeature, 'id'>>): FacadeFeature {
  const borne = (cle: keyof typeof BORNES_D_OUVERTURE, v: number | undefined) =>
    v === undefined ? undefined : Math.max(BORNES_D_OUVERTURE[cle].min, Math.min(BORNES_D_OUVERTURE[cle].max, Number.isFinite(v) ? v : BORNES_D_OUVERTURE[cle].min));
  const next = champs(feature, patch);
  return champs(next, { offset: borne('offset', next.offset), width: borne('width', next.width) });
}

/** Ajoute au pan de façade une ouverture en pignon sur sa première arête (id frais). null sans pan ni arête. */
export function addFacadeFeature(scene: Scene, bodyId: string, facadeId: string): { scene: Scene; id: string } | null {
  const facade = scene.architecture?.find((body) => body.id === bodyId)?.facades.find((f) => f.id === facadeId);
  const edge = facade?.edges[0];
  if (!facade || !edge) return null;
  const id = nextEntityId('feature', (facade.features ?? []).map((feature) => feature.id));
  return { scene: patchFacadeSection(scene, bodyId, facadeId, { features: [...(facade.features ?? []), { id, kind: 'gable', edge: { ...edge } }] }), id };
}

/** Patche l'ouverture `featureId` du pan de façade, aux bornes de `BORNES_D_OUVERTURE`. */
export function patchFacadeFeature(scene: Scene, bodyId: string, facadeId: string, featureId: string, patch: Partial<Omit<FacadeFeature, 'id'>>): Scene {
  const facade = scene.architecture?.find((body) => body.id === bodyId)?.facades.find((f) => f.id === facadeId);
  if (!facade?.features?.some((f) => f.id === featureId)) return scene;
  return patchFacadeSection(scene, bodyId, facadeId, { features: facade.features.map((f) => (f.id === featureId ? ouverturePatchee(f, patch) : f)) });
}

/** Retire l'ouverture `featureId` du pan de façade ; la dernière retirée, le champ quitte le pan. */
export function removeFacadeFeature(scene: Scene, bodyId: string, facadeId: string, featureId: string): Scene {
  const facade = scene.architecture?.find((body) => body.id === bodyId)?.facades.find((f) => f.id === facadeId);
  if (!facade?.features?.some((f) => f.id === featureId)) return scene;
  return updateArchitectureBody(scene, bodyId, (body) => ({
    ...body,
    facades: body.facades.map((f) => {
      if (f.id !== facadeId) return f;
      const features = (f.features ?? []).filter((feature) => feature.id !== featureId);
      if (features.length) return { ...f, features };
      const { features: _vide, ...sans } = f;
      return sans;
    }),
  }));
}

/** Porte le pan de façade `facadeId` à l'étage `z` : ses arêtes et celles de ses ouvertures le suivent. */
export function setFacadeSectionZ(scene: Scene, bodyId: string, facadeId: string, z: number): Scene {
  const facade = scene.architecture?.find((body) => body.id === bodyId)?.facades.find((f) => f.id === facadeId);
  if (!facade) return scene;
  return patchFacadeSection(scene, bodyId, facadeId, {
    z,
    edges: facade.edges.map((edge) => areteALEtage(edge, z)),
    features: facade.features?.map((feature) => ({ ...feature, edge: areteALEtage(feature.edge, z) })),
  });
}

/** Patche la masse de toiture `massId` aux bornes du schéma : chaque rectangle d'emprise plafonné à la
 *  carte, au moins un niveau entier, une pente dans `PENTE_TOIT_DEG`. */
export function patchBuildingMass(scene: Scene, bodyId: string, massId: string, patch: Partial<BuildingMass>): Scene {
  const borne: Partial<BuildingMass> = {
    ...patch,
    ...(patch.footprint ? { footprint: patch.footprint.map((r) => boundedRect(scene, r)) } : {}),
    ...(patch.levels !== undefined ? { levels: Math.max(1, Math.round(patch.levels) || 1) } : {}),
    ...(patch.pitchDeg !== undefined ? { pitchDeg: Math.max(PENTE_TOIT_DEG.min, Math.min(PENTE_TOIT_DEG.max, patch.pitchDeg || PENTE_TOIT_DEG.min)) } : {}),
  };
  return updateArchitectureBody(scene, bodyId, (body) => ({
    ...body,
    masses: body.masses.map((mass) => (mass.id === massId ? { ...mass, ...borne } : mass)),
  }));
}

/** Crée un corps BORNÉ dès sa naissance : son étage `z0` porte d'emblée un volume (`part`) à `foot`,
 *  l'emprise que le geste de création connaît (case visée à l'éditeur). Un corps sans aucun `part` est
 *  NON BORNÉ — sa dérivation (`deriveArchitectureMasses`) n'a d'autre arbitre que l'ordre du
 *  tableau, et deux tels corps se disputent silencieusement le même plancher : au plus UN par scène,
 *  vérifié par `validateArchitectureResiduals` (`noyau/mapSpec.ts`). L'auteur redimensionne ensuite ce
 *  volume (`resizeSel`) au lieu de partir d'un corps qui revendique toute la scène.
 *  `style` est le TYPE de bâtiment (`buildings.json`), OPTIONNEL au schéma, que le corps nomme par une référence
 *  à lui (jamais l'objet reçu, qu'un catalogue peut porter) : un corps qui n'en porte aucun est un bâti sans type
 *  (bourg, hameau, corps composite). */
export function addArchitectureBody(scene: Scene, style: ArchitectureBody['style'], foot: RectDeCases): { scene: Scene; id: string; storeyId: string } {
  const id = nextEntityId('architecture', (scene.architecture ?? []).map((body) => body.id));
  const part: ArchitecturePart = { id: nextEntityId('part', []), foot: boundedRect(scene, foot) };
  const body: ArchitectureBody = { id, ...(style === undefined ? {} : { style: { id: style.id } }), storeys: [{ id: 'z0', z: 0, parts: [part], roomZoneIds: [] }], facades: [], masses: [] };
  return { scene: { ...scene, architecture: [...(scene.architecture ?? []), body] }, id, storeyId: body.storeys[0].id };
}

/** Ajoute un ÉTAGE au corps `bodyId` — comble le trou #841 FU-C : `addArchitectureBody` ne posait qu'un
 *  seul étage (`z0`) « en dur », sans aucun moyen d'en ajouter un second au clic. `id` frais (jamais `z0`,
 *  réservé au premier étage). null si le corps est introuvable. */
export function addArchitectureStorey(scene: Scene, bodyId: string, z: number): { scene: Scene; id: string } | null {
  const body = scene.architecture?.find((candidate) => candidate.id === bodyId);
  if (!body) return null;
  const id = nextEntityId('etage', body.storeys.map((storey) => storey.id));
  const storey = { id, z, parts: [], roomZoneIds: [] };
  return { scene: updateArchitectureBody(scene, bodyId, (candidate) => ({ ...candidate, storeys: [...candidate.storeys, storey] })), id };
}

/** Ajoute au corps `bodyId` l'étage juste au-dessus de son plus haut étage, et la couche de scène qui le
 *  porte si elle manque (`addLayer`). null si le corps est introuvable. */
export function addStoreyAbove(scene: Scene, bodyId: string, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string; z: number } | null {
  const body = scene.architecture?.find((candidate) => candidate.id === bodyId);
  if (!body) return null;
  const z = Math.max(...body.storeys.map((storey) => storey.z)) + 1;
  const out = addArchitectureStorey(scene, bodyId, z);
  return out && { scene: addLayer(out.scene, z, cat), id: out.id, z };
}

export function addArchitecturePart(scene: Scene, bodyId: string, storeyId: string, foot: RectDeCases): { scene: Scene; id: string } | null {
  const body = scene.architecture?.find((candidate) => candidate.id === bodyId);
  const storey = body?.storeys.find((candidate) => candidate.id === storeyId);
  if (!body || !storey) return null;
  const id = nextEntityId('part', storey.parts.map((part) => part.id));
  const part: ArchitecturePart = { id, foot: boundedRect(scene, foot) };
  return {
    scene: updateArchitectureBody(scene, bodyId, (candidate) => ({
      ...candidate,
      storeys: candidate.storeys.map((current) => current.id === storeyId ? { ...current, parts: [...current.parts, part] } : current),
    })),
    id,
  };
}

/** Pose un pan de façade sur l'arête `edge` ; sa structure par défaut est la semence (`semences-de-scene.json`). */
export function addFacadeSection(scene: Scene, bodyId: string, edge: ArchitectureEdgeRef, appearance: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } | null {
  const body = scene.architecture?.find((candidate) => candidate.id === bodyId);
  if (!body) return null;
  const id = nextEntityId('facade', body.facades.map((facade) => facade.id));
  const section: FacadeSection = { id, z: edge.z ?? 0, edges: [{ ...edge }], appearance: appearance ?? cat['semences-de-scene.json'].facade.id };
  return { scene: updateArchitectureBody(scene, bodyId, (candidate) => ({ ...candidate, facades: [...candidate.facades, section] })), id };
}

export function addBuildingMass(scene: Scene, bodyId: string, foot: RectDeCases, z: number, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } | null {
  const body = scene.architecture?.find((candidate) => candidate.id === bodyId);
  if (!body) return null;
  const id = nextEntityId('masse', body.masses.map((mass) => mass.id));
  const toiture = toitureEffective(scene, body, cat);
  const mass: BuildingMass = {
    id,
    z,
    footprint: [boundedRect(scene, foot)],
    levels: 1,
    // Le PROFIL est le geste : une masse posée à la main est un pignon jusqu'à ce que l'auteur en
    // change, tandis que matière et pente viennent de la toiture EFFECTIVE du corps (#1715).
    profile: 'gable',
    pitchDeg: toiture.penteReference,
    material: toiture.material,
  };
  return { scene: updateArchitectureBody(scene, bodyId, (candidate) => ({ ...candidate, masses: [...candidate.masses, mass] })), id };
}

/** Rectangle inclusif englobant deux cases (drag de zone/bâtiment/remplissage). */
export function rectFrom(a: Pt, b: Pt): RectDeCases {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
}

/** Réécrit les tuiles de la couche `z` (immuable) — base partagée des outils de terrain. */
function withLayerTiles(scene: Scene, z: number, tiles: Terrain[]): Scene {
  return { ...scene, layers: scene.layers.map((l) => (l.z === z ? { ...l, tiles } : l)) };
}

/** Peint un carré de côté `brush` centré sur p (terrain), sur la couche `z` (défaut base). */
export function paintTiles(scene: Scene, p: Pt, terrain: Terrain, brush: number, z = 0): Scene {
  const cases = empriseDuPinceau(scene.dimensions, p, brush);
  if (!cases.length) return scene;
  const { w } = scene.dimensions;
  const tiles = [...layerTiles(scene, z)];
  for (const c of cases) tiles[c.y * w + c.x] = terrain;
  return withLayerTiles(scene, z, tiles);
}

/** Remplit un rectangle de terrain (sous-mode Rectangle), sur la couche `z` (défaut base). */
export function fillTerrainRect(scene: Scene, rect: RectDeCases, terrain: Terrain, z = 0): Scene {
  const { w, h } = scene.dimensions;
  const tiles = [...layerTiles(scene, z)];
  for (let y = rect.y; y < rect.y + rect.h; y++)
    for (let x = rect.x; x < rect.x + rect.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) tiles[y * w + x] = terrain;
  return withLayerTiles(scene, z, tiles);
}

/**
 * REDIMENSIONNE la grille : chaque couche est re-tissée à la nouvelle taille, tuiles et hauteurs
 * métriques recopiées dans la zone COMMUNE — les deux tableaux par case suivent l'index aplati `y·w+x`.
 * `height` n'est conservé que s'il porte une valeur non nulle.
 *
 * La SEMENCE des cases neuves est celle de la naissance d'une couche (`addLayer`, `buildScene`) : la
 * base (`z === 0`) reçoit le sol de la semence, un étage naît ABSENT
 * (`terrainAbsent`) — agrandir une grille ne BÂTIT pas un plancher en surplomb.
 *
 * La pose passe par `putLayer`, jamais par une reconstruction directe de `layers` : le CARDINAL de la
 * grille (#1789) est gardé là et nulle part ailleurs. Les nouvelles dimensions sont posées D'ABORD,
 * c'est contre elles que le cardinal se mesure. PUR — l'éditeur n'en tient que l'appel.
 *
 * `decalage` place l'ancienne grille dans la nouvelle : la case (x,y) va en (x+dx, y+dy), et tout ce que la scène
 * positionne la suit (`translaterLaScene`) ; la zone jouable est rognée à la nouvelle grille, retirée si rien n'en
 * reste. #4392
 */
export function resizeGrid(scene: Scene, w: number, h: number, decalage: { x: number; y: number } = { x: 0, y: 0 }, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { x: dx, y: dy } = decalage;
  const retissee = scene.layers.reduce<Scene>((s, layer) => {
    const semence: Terrain = layer.z === 0 ? cat['semences-de-scene.json'].terrain.id : terrainAbsent(cat);
    const tiles = new Array(w * h).fill(semence) as Terrain[];
    const height = new Array(w * h).fill(0) as number[];
    let hasHeight = false;
    for (let y = Math.max(0, -dy); y < Math.min(scene.dimensions.h, h - dy); y++)
      for (let x = Math.max(0, -dx); x < Math.min(scene.dimensions.w, w - dx); x++) {
        const i = (y + dy) * w + x + dx;
        tiles[i] = tileAt(scene, x, y, layer.z, cat);
        const hv = heightAt(scene, x, y, layer.z);
        if (hv) { height[i] = hv; hasHeight = true; }
      }
    return putLayer(s, layer.z, tiles, hasHeight ? height : undefined);
  }, { ...scene, dimensions: { w, h }, layers: [] });
  const translatee = translaterLaScene(retissee, dx, dy);
  const zone = translatee.zoneJouable;
  if (!zone) return translatee;
  const x0 = Math.max(0, zone.x), y0 = Math.max(0, zone.y);
  const x1 = Math.min(w, zone.x + zone.w), y1 = Math.min(h, zone.y + zone.h);
  const { zoneJouable: _rognee, ...sansZone } = translatee;
  return x1 <= x0 || y1 <= y0 ? sansZone : { ...translatee, zoneJouable: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
}

/** Ajoute une couche à la cote `z` (grille « vide » = transparente, à construire), triée par z. No-op si
 *  une couche `z` existe déjà. Source unique de l'ajout de couche (éditeur multi-niveaux). */
export function addLayer(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (scene.layers.some((l) => l.z === z)) return scene;
  const tiles = new Array(scene.dimensions.w * scene.dimensions.h).fill(terrainAbsent(cat)) as Terrain[];
  return { ...scene, layers: [...scene.layers, { z, tiles }].sort((a, b) => a.z - b.z) };
}

/** Retire la couche `z`. La base (z=0) et la dernière couche sont protégées (jamais de scène sans couche). */
export function removeLayer(scene: Scene, z: number): Scene {
  if (z === 0 || scene.layers.length <= 1) return scene;
  return { ...scene, layers: scene.layers.filter((l) => l.z !== z) };
}

// ── Outil MURS (arêtes + portes + diagonales). Une cloison est stockée sous forme CANONIQUE N/E : le S
//    d'une case = le N de la case du dessous, le O = le E de la case de gauche → chaque arête n'existe
//    qu'une fois, quel que soit le côté cliqué. ──
// L'ARÊTE d'une case a UN terme, `CellSide` (`./scene`) : ce module n'en déclare pas un second.

/** Pose / change / retire l'arête à l'état `want`. Source unique de l'écriture d'une cloison cardinale.
 *  `structure` (id de `structures.json`) pose le MATÉRIAU en même temps que l'arête — l'outil de dessin
 *  porte son matériau, l'auteur n'a pas à repasser par l'inspecteur segment par segment (#830). */
export function setEdgeWall(scene: Scene, x: number, y: number, side: CellSide, z: number, want: 'none' | 'wall' | 'door', structure?: string): Scene {
  const e = canonEdge(x, y, side);
  const others = (scene.walls ?? []).filter((w) => !(w.x === e.x && w.y === e.y && w.side === e.side && (w.z ?? 0) === z));
  if (want === 'none') return { ...scene, walls: others.length ? others : undefined };
  const seg: WallSeg = { x: e.x, y: e.y, side: e.side, ...(z ? { z } : {}), ...(want === 'door' ? { door: true } : {}), ...(structure ? { structure } : {}) };
  return { ...scene, walls: [...others, seg] };
}

/** Clic de l'outil : l'arête prend l'état `want`, ou disparaît si elle l'avait déjà (toggle). */
export function toggleEdgeWall(scene: Scene, x: number, y: number, side: CellSide, z: number, want: 'wall' | 'door', structure?: string): Scene {
  return setEdgeWall(scene, x, y, side, z, edgeWallState(scene, x, y, side, z) === want ? 'none' : want, structure);
}

/** Diagonale `\\`/`/` en travers de la case (x,y) — une seule par case : poser l'autre la REMPLACE,
 *  re-cliquer la même l'enlève. */
export function toggleDiagonalWall(scene: Scene, x: number, y: number, diag: '\\' | '/', z: number): Scene {
  const isDiagHere = (w: WallSeg) => w.x === x && w.y === y && (w.z ?? 0) === z && (w.side === '\\' || w.side === '/');
  const others = (scene.walls ?? []).filter((w) => !isDiagHere(w));
  if (aretesA(scene, x, y, diag, z).length) return { ...scene, walls: others.length ? others : undefined };
  return { ...scene, walls: [...others, { x, y, side: diag, ...(z ? { z } : {}) }] };
}

/** Forme CANONIQUE compacte d'un segment d'arête : on n'écrit que les champs significatifs (pas de z:0,
 *  pas de door:false, closed sans porte, secret et verrous hors porte fermée, fenêtre sur une porte, shuttered sans
 *  fenêtre, allège et suspendu hors arête franchissable — croisée ou Structure —, structure vide) — même convention que `setEdgeWall`. */
function normWall(w: WallSeg): WallSeg {
  const porte = porteAuteur(w);
  const secret = secretAuteur(w);
  const verrous = verrousAuteur(w);
  const fenetre = !porte && !!w.window;
  const franchissable = !porte && (fenetre || !!w.structure) && !!w.crossable;
  return {
    x: w.x, y: w.y, side: w.side,
    ...(w.z ? { z: w.z } : {}),
    ...(porte ? { door: true } : {}),
    ...(porte && w.closed ? { closed: true } : {}),
    ...(w.structure ? { structure: w.structure } : {}),
    ...(w.appearance ? { appearance: w.appearance } : {}),
    ...(porte && w.closed && secret ? { secret } : {}),
    ...(porte && w.closed && verrous.length ? { verrous: [...verrous] } : {}),
    ...(fenetre ? { window: true } : {}),
    ...(fenetre && w.shuttered ? { shuttered: true } : {}),
    ...(franchissable ? { crossable: true } : {}),
    ...(franchissable && w.allege !== undefined ? { allege: w.allege } : {}),
    ...(franchissable && w.suspendu !== undefined ? { suspendu: w.suspendu } : {}),
    ...(w.climb ? { climb: w.climb } : {}),
  };
}

/** Patche le segment-mur canonique (x,y,side,z) : applique `patch` puis re-normalise (drop des champs
 *  vides). No-op (réf préservée par `map`) si aucun segment à cette arête. PUR — calqué sur `setEdgeWall`. */
export function patchWall(scene: Scene, x: number, y: number, side: WallSide, z: number, patch: Partial<WallSeg>): Scene {
  return {
    ...scene,
    walls: (scene.walls ?? []).map((w) =>
      w.x === x && w.y === y && w.side === side && (w.z ?? 0) === z ? normWall({ ...w, ...patch }) : w,
    ),
  };
}

/** Outil HAUTEUR : peint la hauteur métrique de la surface (`metres` : +1 estrade, +4 toit, −2 fosse,
 *  0 plat) sur un carré de côté `brush` centré sur p, sur la couche `z`. Crée le tableau `height`
 *  (rempli de 0) au besoin. Hauteur PORTEUSE (marchabilité/combat/chute, cf. `relief.ts`). */
export function paintHeight(scene: Scene, p: Pt, metres: number, brush: number, z = 0): Scene {
  const cases = empriseDuPinceau(scene.dimensions, p, brush);
  if (!cases.length) return scene;
  const { w, h } = scene.dimensions;
  const layer = scene.layers.find((l) => l.z === z) ?? scene.layers[0];
  const height = [...(layer.height ?? new Array(w * h).fill(0))];
  for (const c of cases) height[c.y * w + c.x] = metres;
  return { ...scene, layers: scene.layers.map((l) => (l.z === layer.z ? { ...l, height } : l)) };
}

/** Pose à p un emplacement via `siegeEmplacementEntity` : sa référence et son poste désignent le
 *  catalogue des engins de siège. */
export function placeEmplacement(scene: Scene, autres: IdsDesAutresScenes, trappingId: string, p: Pt, z = 0, facing: Dir8 | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } | null {
  const id = idDEntiteNeuf('personnage', scene, autres);
  const ent = siegeEmplacementEntity(id, trappingId, p, facing ? { facing } : {}, cat);
  if (!ent) return null;
  return { scene: addEntity(scene, ent, z, cat), id };
}

/** Patche le poste UNIQUE (postes[0]) de l'emplacement `entityId` (no-op si l'entité n'en porte pas). */
function patchPoste0(scene: Scene, entityId: string, fn: (p: AuthoredShipPoste) => AuthoredShipPoste, cat: Catalogue): Scene {
  const ent = scene.entities.find((e) => e.id === entityId && e.postes?.length);
  return ent ? editEntity(scene, entityId, { postes: ent.postes!.map((p, i) => (i === 0 ? fn(p) : p)) }, cat) : scene;
}

/** Affecte l'équipage du poste (ids d'entités, ORDRE = chef de pièce en tête → `crewIds[0]`). */
export function setPosteCrew(scene: Scene, entityId: string, crewIds: string[], cat: Catalogue = catalogueDuProcessus()): Scene {
  return patchPoste0(scene, entityId, (p) => ({ ...p, crewIds }), cat);
}

/** Pose / retire l'arc de tir du créneau : `side` absent = tir OMNI (pivot libre) ; présent = arc relatif
 *  à l'orientation-monde du chef de pièce. */
export function setPosteSide(scene: Scene, entityId: string, side: FireArc | undefined, cat: Catalogue = catalogueDuProcessus()): Scene {
  return patchPoste0(scene, entityId, (p) => champ(p, 'side', side || undefined), cat);
}

/** Change l'engin du poste : référence catalogue, libellé et `engin` de l'entité, équipage conservé.
 *  L’engin est résolu dans son catalogue. */
export function setPosteEngine(scene: Scene, entityId: string, trappingId: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  const t = entreeDe('siegeEngines', trappingId, cat);
  if (!t) return scene;
  const ent = scene.entities.find((e) => e.id === entityId && e.postes?.length);
  if (!ent) return scene;
  return editEntity(scene, entityId, {
    label: t.label,
    engin: { id: trappingId },
    postes: ent.postes!.map((p, i) => (i === 0 ? { ...p, engin: { id: trappingId } } : p)),
  }, cat);
}

/** Clé d'appartenance d'une case à une emprise — (x,y) seuls : l'étage est celui de la ZONE. */
const cleDEmprise = (p: Pt) => tileKey(p.x, p.y);

/** Case de l'emprise, à l'étage de la zone (`z` omis au rez, comme `zoneAreaTiles`). */
const carveTile = (p: Pt, z?: number): ScenePt => (z ? { x: p.x, y: p.y, z } : { x: p.x, y: p.y });

/** Emprise NORMALISÉE : `tiles` disparaît dès que la découpe couvre TOUTE l'aire (« pleine » n'a
 *  qu'une seule représentation) et se matérialise sinon, triée pour un document stable. */
function withCarve(zone: SceneEffectZone, tiles: ScenePt[]): SceneEffectZone {
  const pleine = tiles.length >= zoneAreaTiles(zone.area, zone.z).length;
  return champ(zone, 'tiles', pleine ? undefined : [...tiles].sort((a, b) => a.y - b.y || a.x - b.x));
}

/** Boîte englobant la boîte de `area` ET la case `p` — support d'une emprise peinte HORS de l'aire. */
function areaCovering(area: ZoneArea, p: Pt): ZoneArea {
  const r = effectZoneRect(area);
  const x = Math.min(r.x, p.x);
  const y = Math.min(r.y, p.y);
  return { kind: 'rect', x, y, w: Math.max(r.x + r.w, p.x + 1) - x, h: Math.max(r.y + r.h, p.y + 1) - y };
}

/** PINCEAU d'emprise : met la case `p` DANS la zone (`add`) ou l'en SORT (`remove`), sans jamais
 *  basculer — repasser sur une case déjà peinte au glissé la laisse telle quelle. Peindre hors de la
 *  boîte de l'aire l'ÉTEND à la boîte englobante et matérialise l'emprise : la boîte n'est alors
 *  qu'un cadre, `sceneZoneTiles` reste exactement ce qui est peint (un disque peint au-delà de son rayon
 *  devient donc une emprise explicite dans une boîte rect). */
function paintEffectZoneTile(zone: SceneEffectZone, p: Pt, paint: 'add' | 'remove'): SceneEffectZone {
  const cur = sceneZoneTiles(zone);
  const key = cleDEmprise(p);
  const inside = cur.some((t) => cleDEmprise(t) === key);
  if (inside === (paint === 'add')) return zone;
  if (paint === 'remove') return withCarve(zone, cur.filter((t) => cleDEmprise(t) !== key));
  const full = zoneAreaTiles(zone.area, zone.z);
  const area = full.some((t) => cleDEmprise(t) === key) ? zone.area : areaCovering(zone.area, p);
  return withCarve({ ...zone, area }, [...cur, carveTile(p, zone.z)]);
}

/** Peint l'emprise de la zone d'id STABLE `zoneId` — couture de l'outil `zoneTiles` du canevas. */
export function paintEffectZone(scene: Scene, zoneId: string, p: Pt, paint: 'add' | 'remove'): Scene {
  const zones = scene.effectZones ?? [];
  if (!zones.some((z) => z.id === zoneId)) return scene;
  return { ...scene, effectZones: zones.map((z) => (z.id === zoneId ? paintEffectZoneTile(z, p, paint) : z)) };
}

/** Rétablit l'emprise PLEINE (la zone occupe toute son aire) — retire la découpe. */
export function clearEffectZoneCarve(zone: SceneEffectZone): SceneEffectZone {
  return champ(zone, 'tiles', undefined);
}

/** Change l'AIRE d'une zone en emportant sa découpe : les cases retenues SUIVENT la boîte (translation)
 *  puis sont ROGNÉES à la nouvelle aire. Sans ce recalage, déplacer ou redimensionner une zone découpée
 *  laisserait une emprise qui ne correspond plus à rien. */
export function setEffectZoneArea(zone: SceneEffectZone, area: ZoneArea): SceneEffectZone {
  if (!zone.tiles) return { ...zone, area };
  const from = effectZoneRect(zone.area);
  const to = effectZoneRect(area);
  const moved = zone.tiles.map((t) => carveTile({ x: t.x + (to.x - from.x), y: t.y + (to.y - from.y) }, zone.z));
  const inside = new Set(zoneAreaTiles(area, zone.z).map(cleDEmprise));
  return withCarve({ ...zone, area }, moved.filter((t) => inside.has(cleDEmprise(t))));
}

function clamp(v: number, max: number): number {
  return Math.max(0, Math.min(max - 1, v));
}
/** Case `p` plafonnée et ramenée à une case entière — la convention de pose du noyau : un geste hors borne se pose
 *  au bord. La borne est la zone jouable (`rectJouable`) pour ce qui se joue (`jouable` : entité à rôle,
 *  `aUnRoleEnJeu`, ou point d'entrée), la grille pour un pur décor. */
export function borneALaCarte(scene: Scene, p: Pt, jouable: boolean): Pt {
  const r = jouable ? rectJouable(scene) : { x: 0, y: 0, ...scene.dimensions };
  return { x: r.x + clamp(Math.floor(p.x) - r.x, r.w), y: r.y + clamp(Math.floor(p.y) - r.y, r.h) };
}


/** Déplace la sélection vers `to` (entité et point d'entrée bornés par `borneALaCarte`, le reste à la carte). Scene inchangée si sélection invalide. */
export function moveSel(scene: Scene, sel: Sel, to: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { w, h } = scene.dimensions;
  if (sel?.type === 'entity') {
    const ent = scene.entities.find((e) => e.id === sel.id);
    return ent ? moveEntityTo(scene, sel.id, borneALaCarte(scene, to, aUnRoleEnJeu(scene, ent, cat)), cat) : scene;
  }
  if (sel?.type === 'entry') {
    const pos = scene.entryPoints?.[sel.id];
    if (!pos) return scene;
    return { ...scene, entryPoints: { ...scene.entryPoints, [sel.id]: { ...pos, ...borneALaCarte(scene, to, true) } } };
  }
  if (sel?.type === 'trigger')
    return {
      ...scene,
      triggers: scene.triggers.map((t) =>
        t.id === sel.id ? { ...t, rect: { ...t.rect, x: clamp(to.x, w - t.rect.w + 1), y: clamp(to.y, h - t.rect.h + 1) } } : t,
      ),
    };
  if (sel?.type === 'restZone')
    return {
      ...scene,
      restZones: (scene.restZones ?? []).map((z, i) =>
        i === sel.idx ? { ...z, rect: { ...z.rect, x: clamp(to.x, w - z.rect.w + 1), y: clamp(to.y, h - z.rect.h + 1) } } : z,
      ),
    };
  if (sel?.type === 'effectZone')
    return {
      ...scene,
      effectZones: (scene.effectZones ?? []).map((z) => {
        if (z.id !== sel.id) return z;
        const r = effectZoneRect(z.area);
        const moved = { x: clamp(to.x, w - r.w + 1), y: clamp(to.y, h - r.h + 1), w: r.w, h: r.h };
        return setEffectZoneArea(z, effectZoneArea(z.area.kind, moved));
      }),
    };
  if (sel?.type === 'architecturePart')
    return {
      ...scene,
      architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
        ...body,
        storeys: body.storeys.map((storey) => storey.id !== sel.storeyId ? storey : {
          ...storey,
          parts: storey.parts.map((part) => part.id === sel.id ? { ...part, foot: { ...part.foot, x: clamp(to.x, w - part.foot.w + 1), y: clamp(to.y, h - part.foot.h + 1) } } : part),
        }),
      }),
    };
  if (sel?.type === 'roofSection')
    return {
      ...scene,
      architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
        ...body,
        masses: body.masses.map((mass) => {
          if (mass.id !== sel.id || mass.footprint.length === 0) return mass;
          const minX = Math.min(...mass.footprint.map((part) => part.x));
          const minY = Math.min(...mass.footprint.map((part) => part.y));
          const maxX = Math.max(...mass.footprint.map((part) => part.x + part.w));
          const maxY = Math.max(...mass.footprint.map((part) => part.y + part.h));
          const dx = clamp(to.x, w - (maxX - minX) + 1) - minX;
          const dy = clamp(to.y, h - (maxY - minY) + 1) - minY;
          return { ...mass, footprint: mass.footprint.map((part) => ({ ...part, x: part.x + dx, y: part.y + dy })) };
        }),
      }),
    };
  return scene;
}

/** Décale la sélection de (dx, dy) depuis son ancrage (`selPos`), plafonnée comme `moveSel`. */
export function nudgeSel(scene: Scene, sel: Sel, dx: number, dy: number, cat: Catalogue = catalogueDuProcessus()): Scene {
  const p = selPos(scene, sel);
  return p ? moveSel(scene, sel, { x: p.x + dx, y: p.y + dy }, cat) : scene;
}

/** Redimensionne le rect de la sélection (trigger/zone repos) : coin NW fixe, coin SE = `to` (≥ NW, clampé). */
export function resizeSel(scene: Scene, sel: Sel, to: Pt): Scene {
  const r = selRect(scene, sel);
  if (!r) return scene;
  const { w, h } = scene.dimensions;
  const next = rectFrom({ x: r.x, y: r.y }, { x: Math.max(r.x, clamp(to.x, w)), y: Math.max(r.y, clamp(to.y, h)) });
  if (sel?.type === 'trigger') return { ...scene, triggers: scene.triggers.map((t) => (t.id === sel.id ? { ...t, rect: { ...next, ...(t.rect.z ? { z: t.rect.z } : {}) } } : t)) };
  if (sel?.type === 'restZone') return { ...scene, restZones: (scene.restZones ?? []).map((z, i) => (i === sel.idx ? { ...z, rect: { ...next, ...(z.rect.z ? { z: z.rect.z } : {}) } } : z)) };
  if (sel?.type === 'effectZone') return { ...scene, effectZones: (scene.effectZones ?? []).map((z) => (z.id === sel.id ? setEffectZoneArea(z, effectZoneArea(z.area.kind, next)) : z)) };
  if (sel?.type === 'architecturePart') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
      ...body,
      storeys: body.storeys.map((storey) => storey.id !== sel.storeyId ? storey : { ...storey, parts: storey.parts.map((part) => part.id === sel.id ? { ...part, foot: next } : part) }),
    }),
  };
  if (sel?.type === 'roofSection') {
    const mass = scene.architecture?.find((body) => body.id === sel.bodyId)?.masses.find((candidate) => candidate.id === sel.id);
    // Section à UNE seule partie : le geste n'est pas ambigu, la poignée redimensionne cette partie.
    // Masse MULTI-parties : quelle partie redimensionner ? Ambigu — no-op explicite (#837), jamais une devinette.
    if (!mass || mass.footprint.length !== 1) return scene;
    return {
      ...scene,
      architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
        ...body,
        masses: body.masses.map((candidate) => candidate.id !== sel.id ? candidate : { ...candidate, footprint: [next] }),
      }),
    };
  }
  return scene;
}

/** Supprime l'élément sélectionné. Scene inchangée si rien/introuvable. */
export function deleteSel(scene: Scene, sel: Sel, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (sel?.type === 'entity') return removeEntity(scene, sel.id, cat);
  if (sel?.type === 'trigger') return { ...scene, triggers: scene.triggers.filter((t) => t.id !== sel.id) };
  // #841 FU-C : les CONTENEURS (corps/étage) étaient inatteignables (audit #835 les avait
  // signalés « feuilles seules ») — le corps entier disparaît avec ses étages/parties/façades/masses ;
  // l'étage protège le DERNIER de son corps (mirroir de `removeLayer` protégeant la base de la scène).
  if (sel?.type === 'architectureBody') return { ...scene, architecture: scene.architecture?.filter((body) => body.id !== sel.id) };
  if (sel?.type === 'architectureStorey') return {
    ...scene,
    architecture: scene.architecture?.map((body) => {
      if (body.id !== sel.bodyId || body.storeys.length <= 1) return body;
      return { ...body, storeys: body.storeys.filter((storey) => storey.id !== sel.id) };
    }),
  };
  if (sel?.type === 'facadeSection') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id === sel.bodyId ? { ...body, facades: body.facades.filter((facade) => facade.id !== sel.id) } : body),
  };
  if (sel?.type === 'roofSection') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id === sel.bodyId ? { ...body, masses: body.masses.filter((mass) => mass.id !== sel.id) } : body),
  };
  if (sel?.type === 'architecturePart') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
      ...body,
      storeys: body.storeys.map((storey) => storey.id === sel.storeyId ? { ...storey, parts: storey.parts.filter((part) => part.id !== sel.id) } : storey),
    }),
  };
  if (sel?.type === 'restZone') return { ...scene, restZones: (scene.restZones ?? []).filter((_, i) => i !== sel.idx) };
  if (sel?.type === 'effectZone') {
    return sansLaZoneDesObjectifs(sansLiensDePiece({ ...scene, effectZones: (scene.effectZones ?? []).filter((z) => z.id !== sel.id) }, sel.id), sel.id);
  }
  if (sel?.type === 'wall') {
    const others = (scene.walls ?? []).filter((w) => !(w.x === sel.x && w.y === sel.y && w.side === sel.side && (w.z ?? 0) === sel.z));
    return { ...scene, walls: others.length ? others : undefined };
  }
  if (sel?.type === 'entry') {
    const entries = { ...scene.entryPoints };
    delete entries[sel.id];
    return { ...scene, entryPoints: Object.keys(entries).length ? entries : undefined };
  }
  return scene;
}

/** Change le TYPE de décor d'une entité `prop` (avec ses défauts de pose et son cap admis,
 *  `propRefPatch`) et traverse le seam d'assise : le nouveau type n'offre pas les places de l'ancien, elles tombent dans la MÊME
 *  mutation. */
export function changePropRef(scene: Scene, propId: string, ref: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  const ent = scene.entities.find((e) => e.id === propId && e.kind === 'prop');
  return ent ? editEntity(scene, propId, propRefPatch(ref, ent, cat), cat) : scene;
}

/** Pose une entité à p (id frais) depuis l'OUTIL tel que la palette le porte — il tient déjà le décor
 *  ou la fiche élue : aucun cas muet ne subsiste ici. Le départ des héros, qui se joue, se borne à la zone jouable
 *  (`borneALaCarte`). Les props appliquent leurs défauts de catalogue
 *  (empreinte, interactif si fouillable) et se posent au point visé `point` (`poseAuPoint` : case, calage, appui) ;
 *  un personnage porte sa fiche en `creature` et le libellé de la fiche, son apparence se dérive du record (#1882). Une
 *  fiche que `cat` ne porte pas (`ficheDePersonnage`), ou nulle, lève. */
export function placeEntity(scene: Scene, autres: IdsDesAutresScenes, outil: EntityTool, p: Pt, z = 0, point: Pt = p, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } {
  const id = idDEntiteNeuf(outil.kind, scene, autres);
  const base: SceneEntity = { id, kind: outil.kind, pos: borneALaCarte(scene, p, outil.kind === 'heroStart') };
  // #1463 S3 · #1882 : `nomDEntite`.
  const decor = (ref: string): SceneEntity => {
    const ent: SceneEntity = { ...base, ...propRefPatch(ref, undefined, cat), label: entreeDe('props', ref, cat)?.label, ...(z ? { z } : {}) };
    return { ...ent, ...poseAuPoint(scene, ent, point, cat) };
  };
  const personnage = (ref: string | null): SceneEntity => {
    if (ref === null || !ficheDePersonnage(ref, cat))
      throw new Error(`placeEntity : « ${ref} » n'est pas une fiche du bestiaire — un personnage NOMME sa fiche par id STABLE (#1882)`);
    return { ...base, creature: { id: ref } };
  };
  const ent: SceneEntity = outil.kind === 'prop'
    ? decor(outil.ref)
    : outil.kind === 'personnage'
      ? personnage(outil.ref)
      : { ...base, label: libelleDeValeur(entityKindSchema, outil.kind) };
  return { scene: addEntity(scene, ent, z, cat), id }; // l'étage se pose à la porte d'ajout
}

/** AIMANT du calage : une composante à moins de cette distance du centre ou d'un bord s'y pose, pour qu'un décor se
 *  recentre ou se plaque sans viser au millimètre. */
const AIMANT_DU_CALAGE = 0.15;

const aimante = (c: number): number => (Math.abs(c) < AIMANT_DU_CALAGE ? 0 : Math.abs(c) > 1 - AIMANT_DU_CALAGE ? Math.sign(c) : c);

/** La POSE du décor `ent` dont l'ancre tombe au point `a` (cases continues), sur sa couche : la case de l'empreinte
 *  dont le centre est le plus proche du point, son calage dans son jeu libre (`calageDuDecalage`, aimanté, absent au
 *  centre) et le décor sur le dessus duquel elle tombe alors (`appuiSous`, jamais `ent` ni ce qu'il porte). La règle
 *  unique de la pose au point : la palette et le glissé la partagent. */
function poseAuPoint(scene: Scene, ent: SceneEntity, a: Pt, cat: Catalogue = catalogueDuProcessus()): { pos: Pt; calage?: Calage; sur?: string } {
  const brut = poseDeLAncre(scene, ent, a, cat);
  const calage: Calage = { x: aimante(brut.calage.x), y: aimante(brut.calage.y) };
  const pose = { pos: brut.pos, calage: calage.x || calage.y ? calage : undefined };
  const support = appuiSous(scene, ancreDuDecor({ ...ent, ...pose }, sceneMetresPerTile(scene), cat), ent.z ?? 0, ent.id, cat);
  return { ...pose, sur: support?.id };
}

/** Pose le décor `id` au point `a` de la carte (`poseAuPoint`) : sa case, son calage et ce qui le porte, et ce qu'il
 *  porte le suit (`emporterLesObjets`). Le geste de glissé d'un décor à l'éditeur. */
export function poserLeDecorAuPoint(scene: Scene, id: string, a: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const ent = scene.entities.find((e) => e.id === id && e.kind === 'prop');
  if (!ent) return scene;
  const pose = poseAuPoint(scene, ent, a, cat);
  const posee = champ(champ({ ...ent, pos: pose.pos }, 'calage', pose.calage), 'sur', pose.sur);
  const apres = { ...scene, entities: scene.entities.map((e) => (e.id === id ? posee : e)) };
  return normaliserLaPose(emporterLesObjets(scene, apres, id, cat), cat);
}


/** Patch d'inspecteur quand on choisit un décor : pré-arme une action authorée `fouiller` si le prop
 *  est `searchable` ET que l'instance n'en porte encore AUCUNE. Ne touche jamais une liste d'actions
 *  existante. L'empreinte n'est PAS patchée : elle vient du catalogue (`PropData.foot`) et suit la ref
 *  au rendu. Un cap que le nouveau type refuse (`capDecorAdmis`) retombe au cap d'identité dans le
 *  MÊME patch : le geste ne crée pas de faute. PUR. */
export function propRefPatch(ref: string, avant: Pick<SceneEntity, 'usable' | 'facing'> | undefined, cat: Catalogue = catalogueDuProcessus()): Partial<SceneEntity> {
  const usable = avant?.usable;
  const cap = capDecorAdmis(porteLeMarqueur('prop', 'volume', ref, cat), avant?.facing) ? {} : { facing: CAP_IDENTITE_PROP };
  if (entreeDe('props', ref, cat)?.searchable && !usable?.actions?.length)
    return { decor: { id: ref }, ...cap, usable: { ...usable, actions: [actionNeuve([])] } };
  return { decor: { id: ref }, ...cap };
}

/** Colle une copie de `data` (id frais) à la case p plafonnée selon son rôle (`borneALaCarte`, comme
 *  `moveSel`), sur la couche `z` (défaut 0 — jamais le z SOURCE de l'entité copiée, cf. #835 FU-3 :
 *  coller reprend la couche ACTIVE de l'éditeur). */
export function pasteEntity(scene: Scene, autres: IdsDesAutresScenes, data: SceneEntity, p: Pt, z = 0, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } {
  const id = idDEntiteNeuf(data.kind, scene, autres);
  const ent: SceneEntity = { ...(JSON.parse(JSON.stringify(data)) as SceneEntity), id, pos: borneALaCarte(scene, p, aUnRoleEnJeu(scene, data, cat)) };
  return { scene: addEntity(scene, ent, z, cat), id };
}

/** La géométrie de l'éditeur : une vue où l'on marche et l'empreinte de flottaison des plans de navire ; et les ids
 *  d'entité des autres scènes du projet, que les copies ne reprennent pas. */
export interface ContexteDesCopies {
  catalogue: Catalogue;
  /** Le preset d'un personnage, pour savoir si sa fiche est nommée (`ficheNommee`). MyEdO/game#5883 */
  presetDe: ResolveurDePreset;
  autres: IdsDesAutresScenes;
  vue?: Scene;
  flottaison?: (entite: SceneEntity) => readonly Pt[] | undefined;
}

/** Place les copies sur la couche du modèle, de proche en proche, où toute leur empreinte tient hors des cases
 *  occupées. On marche sur la vue, ponts compris. Une coque occupe sa flottaison sur la carte d'auteur et peut
 *  se poser sur l'eau. Les copies s'écrivent à la scène d'auteur. */
function placerDesCopies(scene: Scene, modele: SceneEntity, nombre: number, contexte: ContexteDesCopies, priorite?: Pt): { scene: Scene; ids: string[] } {
  const z = modele.z ?? 0;
  const mpt = sceneMetresPerTile(scene);
  const flottaison = contexte.flottaison?.(modele);
  const navire = flottaison !== undefined || (isMerScene(scene) && estUneCoqueNavale(modele, contexte.catalogue));
  const carte = navire ? scene : (contexte.vue ?? scene);
  const empreinte = flottaison ?? entiteFootTiles(modele, mpt, contexte.catalogue);
  const decalages = empreinte.map((t) => ({ x: t.x - modele.pos.x, y: t.y - modele.pos.y }));
  const cle = (t: Pt) => tileKey(t.x, t.y, z);
  const casesTenues = (e: SceneEntity) => {
    if (e.id === modele.id) return empreinte.map(cle);
    const plan = navire ? contexte.flottaison?.(e) : undefined;
    return (plan ?? entiteFootTiles(e, mpt, contexte.catalogue)).map(cle);
  };
  const tenues = new Set(carte.entities.filter((e) => (e.z ?? 0) === z).flatMap(casesTenues));
  const sol = aUnRoleEnJeu(scene, modele, contexte.catalogue) ? isWalkable : solPraticable;
  const mer = navire ? terrainsAvecGlyphe(contexte.catalogue)['~'] : undefined;
  const terrainsAdmis = mer === undefined ? undefined : new Set([mer]);
  const tient = navire || modele.kind === 'prop'
    ? (x: number, y: number) => dansLaCarte(carte, { x, y }) && !tenues.has(cle({ x, y })) && sol(carte, x, y, z, terrainsAdmis, contexte.catalogue)
    : tientDebout(carte, { ...modele.pos, z }, tenues, contexte.catalogue);
  const accepte = (x: number, y: number) => decalages.every((d) => tient(x + d.x, y + d.y));
  const portee = Math.max(carte.dimensions.w, carte.dimensions.h);
  let posee = scene;
  const ids: string[] = [];
  for (let i = 0; i < nombre; i++) {
    const p = priorite && accepte(priorite.x, priorite.y) ? priorite : premiereCaseEnAnneaux(modele.pos, 1, portee, accepte);
    if (!p) break;
    for (const d of decalages) tenues.add(tileKey(p.x + d.x, p.y + d.y, z));
    const copie = pasteEntity(posee, contexte.autres, modele, p, z, contexte.catalogue);
    posee = copie.scene;
    ids.push(copie.id);
  }
  return { scene: posee, ids };
}

/** `scene` où chaque copie `ids` de l'entité `id` entre dans chaque rencontre de `id` au même titre (camp et pilotage
 *  compris), sans la monture qu'il chevauche ni la désignation du navire de campagne. */
function avecLesAppartenancesDe(scene: Scene, id: string, ids: readonly string[]): Scene {
  const encounters = scene.encounters.map((enc) => {
    const m = enc.members?.find((mm) => mm.entityId.id === id);
    return m ? { ...enc, members: [...enc.members!, ...ids.map((copie) => champs(m, {
      entityId: { id: copie }, ridesEntityId: undefined, navireDeCampagne: undefined,
    }))] } : enc;
  });
  return { ...scene, encounters };
}

/** Duplique l'entité sur sa couche, en préférant la case sud-est du premier anneau si son empreinte y tient ; la copie
 *  entre dans les rencontres de l'entité (`avecLesAppartenancesDe`). Sans place, garde la scène et l'identifiant de
 *  l'entité sélectionnée. */
export function dupliquerLEntite(scene: Scene, ent: SceneEntity, contexte: ContexteDesCopies): { scene: Scene; id: string } {
  const posee = placerDesCopies(scene, ent, 1, contexte, { x: ent.pos.x + 1, y: ent.pos.y + 1 });
  return posee.ids.length ? { scene: avecLesAppartenancesDe(posee.scene, ent.id, posee.ids), id: posee.ids[0] } : { scene, id: ent.id };
}

/** Pose une troupe de `n` copies du personnage `ent` (`placerDesCopies`). Chaque copie tire ses Caractéristiques
 *  au hasard (LDB 77 l.109), sauf sur la fiche d'un individu nommé (`ficheNommee`, LDB 77 l.85), et entre dans les
 *  rencontres de `ent` (`avecLesAppartenancesDe`). Moins de `n` copies quand la couche manque de cases. */
export function poserUneTroupe(scene: Scene, ent: SceneEntity, n: number, contexte: ContexteDesCopies): { scene: Scene; ids: string[] } {
  const modele: SceneEntity = ficheNommee(ent, contexte.presetDe, contexte.catalogue) ? ent : { ...ent, combat: { ...ent.combat, randomChars: true } };
  const { scene: posee, ids } = placerDesCopies(scene, modele, n, contexte);
  return ids.length ? { scene: avecLesAppartenancesDe(posee, ent.id, ids), ids } : { scene, ids };
}

/** Pose un point d'entrée nommé `entree-N` (premier libre) à p, plafonné sur une case de la zone jouable comme
 *  `editEntry` (`borneALaCarte`), sur l'étage `z` (défaut 0). Les transitions et la carte du monde le
 *  référencent par son id (#835 FU-5). */
export function placeEntry(scene: Scene, p: Pt, z = 0): { scene: Scene; id: string } {
  const id = nextEntityId('entree', Object.keys(scene.entryPoints ?? {}));
  return { scene: { ...scene, entryPoints: { ...scene.entryPoints, [id]: { ...borneALaCarte(scene, p, true), ...(z ? { z } : {}) } } }, id };
}

/** Le refus d'un identifiant d'entrée vide ou pris dans sa scène. */
export function refusDIdDEntree(scene: Scene, de: string, vers: string): string | null {
  return refusDId(de, vers.trim(), (candidat) => scene.entryPoints?.[candidat] ? `« ${candidat} »` : null);
}

/** Renomme un point d'entrée (clé unique, non vide). Renvoie la scène inchangée si conflit. */
export function renameEntry(scene: Scene, from: string, to: string): Scene {
  const next = to.trim();
  if (next === from || !Object.prototype.hasOwnProperty.call(scene.entryPoints ?? {}, from) || refusDIdDEntree(scene, from, next)) return scene;
  const entryPoints = Object.fromEntries(Object.entries(scene.entryPoints ?? {}).map(([id, pos]) => [id === from ? next : id, pos]));
  return { ...scene, entryPoints };
}

/** Renomme une entrée, ses références dans la portée des points d'entrée de sa scène, jugées sous `cat` (#5252), et tous
 *  les points d'arrivée qui la désignent avec sa scène. */
export function renommeEntreeDuProjet(projet: ProjetDEdition, sceneId: string, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const scene = DOCUMENTS.scene.lire(projet, sceneId);
  if (!scene) return projet;
  const renommee = renameEntry(scene, de, vers);
  if (renommee === scene) return projet;
  const ancres = jugerSousCatalogue(cat, () => sitesDeLaPortee(sceneSchema, scene, POINTS_D_ENTREE_DE_LA_SCENE)).filter((site) => site.id === de);
  const sites = sitesVisantLaScene(projet, sceneId, cat).flatMap(({ chemin, parCle }) => {
    const [champ, identifiant] = chemin.slice(-2);
    if (parCle || champ !== 'scene' || identifiant !== 'id') return [];
    const parent = chemin.slice(0, -2);
    const destination = auChemin(projet, parent);
    return estObjet(destination) && Object.prototype.hasOwnProperty.call(destination, 'entry') && destination.entry === de
      ? [{ chemin: [...parent, 'entry'], parCle: false, id: de }]
      : [];
  });
  return reecritSitesDuProjet(DOCUMENTS.scene.ecrire(projet, sceneId, reecritSites(renommee, ancres, vers.trim())), sites, vers.trim());
}

/** Crée un trigger sur `rect`, à l'étage `z` (id frais). */
export function addTrigger(scene: Scene, rect: RectDeCases, z = 0): { scene: Scene; id: string } {
  const id = nextEntityId('trig', scene.triggers.map((t) => t.id));
  return { scene: { ...scene, triggers: [...scene.triggers, { id, rect: { ...rect, ...(z ? { z } : {}) }, once: true, flow: EMPTY_FLOW }] }, id };
}

/** Renomme le trigger `from`. Refusé (scène inchangée) pour un id vide ou déjà porté par un autre trigger. */
export function renameTrigger(scene: Scene, from: string, to: string): Scene {
  const next = to.trim();
  if (!next || next === from || scene.triggers.some((t) => t.id === next) || !scene.triggers.some((t) => t.id === from)) return scene;
  return { ...scene, triggers: scene.triggers.map((t) => (t.id === from ? { ...t, id: next } : t)) };
}

/** Renomme la rencontre `from` et ses références dans la portée `encounters` de `sceneSchema`, jugées sous `cat`.
 *  Refusé (scène inchangée) pour un id vide ou déjà porté par une autre rencontre. */
export function renameEncounter(scene: Scene, from: string, to: string, cat: Catalogue): Scene {
  const next = to.trim();
  if (!next || next === from || scene.encounters.some((e) => e.id === next) || !scene.encounters.some((e) => e.id === from)) return scene;
  const copie = structuredClone(scene);
  const references = jugerSousCatalogue(cat, () => sitesDeLaPortee(sceneSchema, copie, RENCONTRES_DE_LA_SCENE))
    .filter((site) => site.id === from)
    .sort((a, b) => b.chemin.length - a.chemin.length);
  for (const { chemin, parCle } of references) ecritAuChemin(copie, chemin, parCle, next);
  return { ...copie, encounters: copie.encounters.map((e) => (e.id === from ? { ...e, id: next } : e)) };
}

/** Crée un dialogue d'un seul nœud de départ, sans choix (id frais). */
export function addDialogue(scene: Scene): { scene: Scene; id: string } {
  const id = nextEntityId('dlg', [...dialoguesDeLaScene(scene).keys()]);
  return { scene: { ...scene, dialogues: [...scene.dialogues, { id, start: { id: 'n1' }, nodes: [{ id: 'n1', choices: [] }] }] }, id };
}

/** Remplace le dialogue `id` par `dialogue` (son id compris). */
export function replaceDialogue(scene: Scene, id: string, dialogue: Dialogue): Scene {
  return { ...scene, dialogues: scene.dialogues.map((d) => (d.id === id ? dialogue : d)) };
}

/** Retire le dialogue `id`. */
export function removeDialogue(scene: Scene, id: string): Scene {
  return { ...scene, dialogues: scene.dialogues.filter((d) => d.id !== id) };
}

/** Le refus d'un identifiant de dialogue vide ou pris dans sa scène. */
function refusDIdDeDialogue(scene: Scene, de: string, vers: string): string | null {
  return refusDId(de, vers.trim(), (candidat) => dialoguesDeLaScene(scene).has(candidat) ? `« ${candidat} »` : null);
}

/** Renomme le dialogue et propage son identifiant à ses ouvreurs par la portée des dialogues de sa scène, jugée sous `cat`. */
export function renameDialogue(scene: Scene, from: string, to: string, cat: Catalogue): Scene {
  const next = to.trim();
  if (next === from || !dialoguesDeLaScene(scene).has(from) || refusDIdDeDialogue(scene, from, next)) return scene;
  const sites = jugerSousCatalogue(cat, () => sitesDeLaPortee(sceneSchema, scene, DIALOGUES_DE_LA_SCENE)).filter((site) => site.id === from);
  const copie = reecritSites(scene, sites, next);
  return { ...copie, dialogues: copie.dialogues.map((d) => (d.id === from ? { ...d, id: next } : d)) };
}

/** Ajoute au dialogue son nœud neuf (`noeudNeuf`). */
export function addDialogueNode(dialogue: Dialogue): { dialogue: Dialogue; id: string } {
  const noeud = noeudNeuf(dialogue);
  return { dialogue: { ...dialogue, nodes: [...dialogue.nodes, noeud] }, id: noeud.id };
}

/** Renomme le nœud `from` et le PROPAGE au départ et à chaque `next`, la boucle du nœud sur lui-même
 *  comprise. Refusé (dialogue inchangé) pour un id vide ou déjà porté par un autre nœud. `dialogueSchema`
 *  (portée `nodes`). */
export function renameDialogueNode(dialogue: Dialogue, from: string, to: string): Dialogue {
  const next = to.trim();
  if (!next || next === from || dialogue.nodes.some((n) => n.id === next) || !dialogue.nodes.some((n) => n.id === from)) return dialogue;
  return {
    ...dialogue,
    start: dialogue.start.id === from ? { id: next } : dialogue.start,
    ...(dialogue.reprises ? { reprises: dialogue.reprises.map((r) => (r.noeud.id === from ? { ...r, noeud: { id: next } } : r)) } : {}),
    nodes: dialogue.nodes.map((n) => ({
      ...n,
      id: n.id === from ? next : n.id,
      choices: n.choices.map((c) => (c.next?.id === from ? { ...c, next: { id: next } } : c)),
    })),
  };
}

/** Supprime le nœud `id` et COUPE chaque `next` qui le visait : le choix mène à la fin
 *  (`dialogueChoiceSchema.next` facultatif). Refusé (dialogue inchangé) pour le nœud de départ, que
 *  `dialogueSchema.start` exige. Une reprise qui le visait s'en va avec lui. */
export function removeDialogueNode(dialogue: Dialogue, id: string): Dialogue {
  if (dialogue.start.id === id || !dialogue.nodes.some((n) => n.id === id)) return dialogue;
  const coupe = (c: DialogueChoice): DialogueChoice => {
    if (c.next?.id !== id) return c;
    const { next: _coupe, ...reste } = c;
    return reste;
  };
  const { reprises, ...reste } = dialogue;
  const gardees = reprises?.filter((r) => r.noeud.id !== id);
  return { ...reste, ...(gardees?.length ? { reprises: gardees } : {}), nodes: dialogue.nodes.filter((n) => n.id !== id).map((n) => ({ ...n, choices: n.choices.map(coupe) })) };
}

/** Crée une rencontre sans membre (id frais). */
export function addEncounter(scene: Scene): { scene: Scene; id: string } {
  const id = nextEntityId('enc', scene.encounters.map((e) => e.id));
  return { scene: { ...scene, encounters: [...scene.encounters, { id, members: [] }] }, id };
}

/** #4227 */
function sansDesignationDuNavire(rencontre: EncounterDef, entityId?: string): EncounterDef {
  const membres = rencontre.members;
  const aRetirer = (m: EncounterMember) => m.navireDeCampagne !== undefined && (entityId === undefined || m.entityId.id === entityId);
  return membres?.some(aRetirer)
    ? { ...rencontre, members: membres.map((m) => aRetirer(m) ? champ(m, 'navireDeCampagne', undefined) : m) }
    : rencontre;
}

/** Patche la rencontre `id`. Une nouvelle désignation valide remplace celle d'avant. #4227 */
export function patchEncounter(scene: Scene, id: string, patch: Partial<EncounterDef>, cat: Catalogue): Scene {
  return { ...scene, encounters: scene.encounters.map((avant) => {
    if (avant.id !== id) return avant;
    const apres = champs(avant, patch);
    if (avant.members === apres.members || !apres.members?.some((m) => m.navireDeCampagne !== undefined)) return apres;
    const eligible = (m: EncounterMember) => m.side === 'allie' && estUneCoqueNavale(scene.entities.find((e) => e.id === m.entityId.id), cat);
    const dejaDesignes = new Set(avant.members?.filter((m) => m.navireDeCampagne && eligible(m)).map((m) => m.entityId.id));
    const designe = apres.members.find((m) => m.navireDeCampagne && !dejaDesignes.has(m.entityId.id) && eligible(m));
    const members = apres.members.map((m) => m.navireDeCampagne === undefined
      || (m.navireDeCampagne && eligible(m) && (!designe || m.entityId.id === designe.entityId.id))
      ? m : champ(m, 'navireDeCampagne', undefined));
    return { ...apres, members };
  }) };
}

/** Retire la rencontre `id`. */
export function removeEncounter(scene: Scene, id: string): Scene {
  return { ...scene, encounters: scene.encounters.filter((e) => e.id !== id) };
}

/** Crée une zone de repos sur `rect`, à l'étage `z` (camp par défaut — lieux/qualité éditables dans l'inspecteur). */
export function addRestZone(scene: Scene, rect: RectDeCases, z = 0): { scene: Scene; idx: number } {
  const zones = [...(scene.restZones ?? []), { rect: { ...rect, ...(z ? { z } : {}) }, places: reposDeScene({}) }];
  return { scene: { ...scene, restZones: zones }, idx: zones.length - 1 };
}

/** `q` telle que le document l'écrit : « normale » est l'absence du champ. */
const qualiteEcrite = (q: QualiteDeRepos): QualiteDeRepos | undefined => (q === 'normale' ? undefined : q);

/** Ce que l'inspecteur écrit sur la zone sélectionnée (`patchZone`) : sa couche ; d'un déclencheur, s'il ne joue
 *  qu'une fois ; d'une zone de repos, ses lieux et sa qualité ; d'une zone d'effet, son nom, sa nature (`null` :
 *  non déclarée), sa forme, son emprise rendue pleine (`clearEffectZoneCarve`), si elle masque la ligne de vue et si
 *  elle barre le passage ; d'un déclencheur ou d'une zone d'effet, les entrées de fiche qu'il couvre (`null` : aucune). */
export interface PatchDeZone {
  z?: number;
  once?: boolean;
  lieux?: NonNullable<Scene['restZones']>[number]['places'];
  qualite?: QualiteDeRepos;
  nom?: string;
  presentation?: 'interior' | 'exterior' | null;
  forme?: ZoneArea['kind'];
  pleine?: true;
  blocksLoS?: boolean;
  barriere?: boolean;
  couvre?: string[] | null;
}

/** `o` où chaque champ de `patch` est posé par `champ` : une clé portée à `undefined` RETIRE le champ. */
function champs<T extends object>(o: T, patch: Partial<NoInfer<T>>): T {
  const poses: Partial<T> = patch;
  return (Object.keys(poses) as (keyof T)[]).reduce((out, k) => champ<T, keyof T>(out, k, poses[k]), o);
}

/** Les choix du contexte du porteur de sorte `sorte`, de donnée `donnee`, dans le cadre `cadre` (`choixDuChamp`). */
const choixDuPorteur = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): ChoixDuFormulaire =>
  (ici) => choixDuChamp(sorte, donnee, ici, cadre);

/** Le retrait de chaque champ, à son chemin, du formulaire du porteur de sorte `sorte`, de donnée `donnee`, dans le
 *  cadre `cadre`, s'écrit-il (`retraitAuFormulaire`, sur sa forme `formeDuPorteur`, sous le catalogue du cadre) ? */
export const retraitOffert = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): ((chemin: readonly Segment[]) => boolean) =>
  retraitAuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, choixDuPorteur(sorte, donnee, cadre), cadre.catalogue);

/** La donnée `donnee` du porteur de sorte `sorte` où `valeur` s'écrit au chemin `chemin` de son formulaire
 *  (`ecritureAuFormulaire`, sur sa forme `formeDuPorteur`, aux choix que son contexte offre à `donnee`, sur le `Source/`
 *  et sous le catalogue du cadre `cadre`), sans ce qu'elle exclut (`exclusDuPorteur`), retiré par son retrait
 *  (`sansLesChamps`) ; ou son refus. */
export const avecLaValeurDuPorteur = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], valeur: unknown, cadre: CadreDuPorteur): EcritureDeValeur<DonneeDuPorteur[S]> => {
  const choix = choixDuPorteur(sorte, donnee, cadre);
  const retire = sansLesChamps(formeDuPorteur(sorte, donnee, cadre).noeud, donnee, exclusDuPorteur(sorte, chemin, valeur), choix, cadre.catalogue);
  return retire.ok ? ecritureAuFormulaire(formeDuPorteur(sorte, retire.valeur, cadre), retire.valeur, chemin, valeur, choix, cadre.source, cadre.catalogue) : retire;
};

/** La donnée `donnee` du porteur de sorte `sorte` où l'élément de liste au chemin `chemin` de son formulaire passe
 *  avant le précédent (`monteeAuFormulaire`, sur sa forme `formeDuPorteur`, aux choix de son contexte, sur le
 *  `Source/` et sous le catalogue du cadre `cadre`) ; ou son refus. */
export const avecLElementMonte = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], cadre: CadreDuPorteur): EcritureDeValeur<DonneeDuPorteur[S]> =>
  monteeAuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, chemin, choixDuPorteur(sorte, donnee, cadre), cadre.source, cadre.catalogue);

/** La donnée `donnee` du porteur de sorte `sorte` où l'adresse de prose au chemin `chemin` de son formulaire est
 *  rescellée après relecture (`rescellementAuFormulaire`, sur le `Source/` du cadre `cadre`) ; ou son refus. */
export const avecLAdresseRescellee = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], cadre: CadreDuPorteur): EcritureDeValeur<DonneeDuPorteur[S]> =>
  rescellementAuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, chemin, cadre.source);

/** Le patch qui fait de `avant` l'objet `apres` : chaque champ de premier niveau qui change, posé à sa valeur
 *  d'`apres`, `undefined` s'il en est absent. */
function patchEntre<T extends object>(avant: T, apres: T): Partial<T> {
  const cles = new Set([...Object.keys(avant), ...Object.keys(apres)]);
  return Object.fromEntries([...cles].flatMap((cle) => {
    const v = (apres as Record<string, unknown>)[cle];
    return v === (avant as Record<string, unknown>)[cle] ? [] : [[cle, v]];
  })) as Partial<T>;
}

/** La scène `scene` où l'entité `avant` devient `apres`, chaque champ de premier niveau qui change posé par sa porte
 *  (`editEntity`) ; ou son refus, dit : la règle qu'enfreint sous `cat` l'entité écrite et que l'entité d'avant
 *  n'enfreignait pas (`TypeNonNomme`, `refusDeLEntite`), une entité déjà fautive restant éditable. */
export function sceneAvecLEntite(scene: Scene, avant: SceneEntity, apres: SceneEntity, cat: Catalogue): EcritureDeValeur<Scene> {
  const patch = patchEntre(avant, apres);
  let ecrite: Scene;
  try {
    ecrite = editEntity(scene, avant.id, patch, cat);
  } catch (e) {
    if (e instanceof TypeNonNomme) return { ok: false, refus: { regle: e.message } };
    throw e;
  }
  const deja = new Set(refusDeLEntite(avant, cat).map((f) => f.message));
  const neuve = ecrite.entities.filter((e) => e.id === avant.id).flatMap((e) => refusDeLEntite(e, cat)).find((f) => !deja.has(f.message));
  return neuve ? { ok: false, refus: { regle: neuve.message } } : { ok: true, valeur: ecrite };
}

/** Ce qu'une table d'écriture déclare d'un porteur de la scène : la scène où sa donnée `avant` devient `apres`, sous le
 *  catalogue `cat`, ou son refus ; et, pour la sorte qui les a, la scène où un porteur neuf est créé, sous son identifiant ; celle où le porteur
 *  `de` prend l'identifiant `vers`, propagé à ce qui le désigne dans la scène ; celle où le porteur `id` est retiré ;
 *  celle où l'élément `de` de la sous-collection à clé du porteur `id`, adressé par son parent `parent` quand sa clé n'est
 *  unique que dans lui, prend l'identifiant `vers`, et ce qui refuse de donner l'identifiant `vers` à cet élément, dit
 *  (`null` : retenu) ; celle où son élément `element` est retiré. Un renommage sous un identifiant vide ou déjà pris rend
 *  la scène telle quelle. */
interface EcritureDeScene<D> {
  ecrire: (scene: Scene, avant: D, apres: D, cat: Catalogue) => EcritureDeValeur<Scene>;
  creer?: (scene: Scene) => { scene: Scene; id: string };
  renommer?: (scene: Scene, de: string, vers: string, cat: Catalogue) => Scene;
  retirer?: (scene: Scene, id: string, cat: Catalogue) => Scene;
  renommerElement?: (scene: Scene, id: string, de: string, vers: string, parent: string | undefined, cat: Catalogue) => Scene;
  retirerElement?: (scene: Scene, id: string, element: string, cat: Catalogue) => Scene;
  refusDeRenommer?: (scene: Scene, id: string, vers: string, element: string | undefined, parent?: string) => string | null;
}

/** Ce que la table d'écriture d'une sorte de porteur déclare, sur le projet `projet` où la scène `sceneId` est
 *  montrée : le projet où sa donnée `avant` devient `apres`, sous le catalogue `cat`, ou son refus ; et, pour la sorte qui les a, le projet où un
 *  porteur neuf est créé depuis la sélection `depuis`, avec l'identifiant `avec` qu'elle offre (`avecs`), sous son
 *  identifiant (`undefined` : refusé), et ce qui refuse cette création, dit ; celui où le porteur `de` prend
 *  l'identifiant `vers` sous le catalogue `cat`, propagé à ce qui le désigne, et ce qui refuse de donner l'identifiant `vers` au porteur `id`, ou
 *  à son élément `element`, adressé par son parent `parent` quand sa clé n'est unique que dans lui, dit (`null` :
 *  retenu) ; celui où le porteur `id` est retiré ; celui où l'élément `de` de la sous-collection à clé du porteur `id`,
 *  adressé de même, prend l'identifiant `vers` sous `cat` ; celui où son élément `element` est retiré ; et ce
 *  qui refuse le retrait du porteur `id`, ou de son élément `element`, dit. Un renommage sous un identifiant vide ou déjà
 *  pris rend le projet tel quel. `entrees` : les entrées des fiches de dossier que l'hôte sert à la
 *  session (`SessionDEdition`, `entreesDeFiche`). #3606 */
export interface EcritureDuPorteur<D> {
  ecrire: (projet: ProjetDEdition, sceneId: string, avant: D, apres: D, cat: Catalogue) => EcritureDeValeur<ProjetDEdition>;
  creer?: (projet: ProjetDEdition, sceneId: string, depuis: Sel, avec: string | undefined, entrees: readonly EntreeNommee[], cat: Catalogue, cadre: IdDeRegion | null) => { projet: ProjetDEdition; id: string } | undefined;
  refusDeCreer?: (projet: ProjetDEdition, sceneId: string, depuis: Sel, cat?: Catalogue) => string | undefined;
  avecs?: (projet: ProjetDEdition, sceneId: string, depuis: Sel, entrees: readonly EntreeNommee[]) => readonly string[];
  renommer?: (projet: ProjetDEdition, sceneId: string, de: string, vers: string, entrees: readonly EntreeNommee[], cat: Catalogue) => ProjetDEdition;
  refusDeRenommer?: (projet: ProjetDEdition, sceneId: string, id: string, vers: string, element: string | undefined, entrees: readonly EntreeNommee[], parent: string | undefined, cat: Catalogue) => string | null;
  retirer?: (projet: ProjetDEdition, sceneId: string, id: string, cat: Catalogue) => ProjetDEdition;
  renommerElement?: (projet: ProjetDEdition, sceneId: string, id: string, de: string, vers: string, parent: string | undefined, cat: Catalogue) => ProjetDEdition;
  retirerElement?: (projet: ProjetDEdition, sceneId: string, id: string, element: string, cat: Catalogue) => ProjetDEdition;
  refusDeRetirer?: (projet: ProjetDEdition, sceneId: string, id: string, element: string | undefined, cat: Catalogue) => string | undefined;
}

/** L'écriture du porteur que la table `e` écrit dans la scène montrée du projet (`DOCUMENTS`, `scene`) : chacun de ses
 *  écrivains relevé au projet, la scène lue puis réécrite, le projet tel quel quand elle l'est. */
function deLaScene<D>(e: EcritureDeScene<D>): EcritureDuPorteur<D>;
function deLaScene(e: Omit<EcritureDeScene<never>, 'ecrire'>): Omit<EcritureDuPorteur<never>, 'ecrire'>;
function deLaScene<D>(e: Partial<EcritureDeScene<D>>): Partial<EcritureDuPorteur<D>> {
  const releve = (projet: ProjetDEdition, sceneId: string, f: (scene: Scene) => Scene): ProjetDEdition => {
    const { lire, ecrire } = DOCUMENTS.scene;
    const scene = lire(projet, sceneId)!;
    const ecrite = f(scene);
    return ecrite === scene ? projet : ecrire(projet, sceneId, ecrite);
  };
  const { ecrire: ecrireLaScene, creer, renommer, retirer, renommerElement, retirerElement, refusDeRenommer } = e;
  return {
    ...(ecrireLaScene && { ecrire: (projet: ProjetDEdition, sceneId: string, avant: D, apres: D, cat: Catalogue): EcritureDeValeur<ProjetDEdition> => {
      const { lire, ecrire } = DOCUMENTS.scene;
      const ecrite = ecrireLaScene(lire(projet, sceneId)!, avant, apres, cat);
      return ecrite.ok ? { ok: true, valeur: ecrire(projet, sceneId, ecrite.valeur) } : ecrite;
    } }),
    ...(creer && { creer: (projet: ProjetDEdition, sceneId: string) => {
      const { lire, ecrire } = DOCUMENTS.scene;
      const cree = creer(lire(projet, sceneId)!);
      return { projet: ecrire(projet, sceneId, cree.scene), id: cree.id };
    } }),
    ...(renommer && { renommer: (projet: ProjetDEdition, sceneId: string, de: string, vers: string, _entrees: readonly EntreeNommee[], cat: Catalogue) => releve(projet, sceneId, (sc) => renommer(sc, de, vers, cat)) }),
    ...(retirer && { retirer: (projet: ProjetDEdition, sceneId: string, id: string, cat: Catalogue) => releve(projet, sceneId, (sc) => retirer(sc, id, cat)) }),
    ...(renommerElement && { renommerElement: (projet: ProjetDEdition, sceneId: string, id: string, de: string, vers: string, parent: string | undefined, cat: Catalogue) => releve(projet, sceneId, (sc) => renommerElement(sc, id, de, vers, parent, cat)) }),
    ...(retirerElement && { retirerElement: (projet: ProjetDEdition, sceneId: string, id: string, element: string, cat: Catalogue) => releve(projet, sceneId, (sc) => retirerElement(sc, id, element, cat)) }),
    ...(refusDeRenommer && { refusDeRenommer: (projet: ProjetDEdition, sceneId: string, id: string, vers: string, element: string | undefined, _entrees: readonly EntreeNommee[], parent?: string) => refusDeRenommer(DOCUMENTS.scene.lire(projet, sceneId)!, id, vers, element, parent) }),
  };
}

/** L'écriture du porteur de sorte `sorte` qui remplace sa donnée dans son document (`projetAvecLePorteur`). */
const remplace = <S extends SorteDePorteur>(sorte: S): EcritureDuPorteur<DonneeDuPorteur[S]>['ecrire'] =>
  (projet, sceneId, avant, apres) => ({ ok: true, valeur: projetAvecLePorteur(accesDe(sorte), projet, sceneId, avant, apres) });

/** Les routes de la carte du monde du projet `projet` dont l'embuscade lance la rencontre `id` de la scène `sceneId`
 *  (`WorldMap.routes[].ambush`). */
const routesDeLEmbuscade = (projet: ProjetDEdition, sceneId: string, id: string): WorldMap['routes'] =>
  (projet.worldMap?.routes ?? []).filter((r) => r.ambush?.scene.id === sceneId && r.ambush.encounter === id);

/** Ce qui, sur la carte du monde du projet `projet`, désigne la rencontre `id` de la scène `sceneId` : les embuscades
 *  de route qui la lancent (`routesDeLEmbuscade`), dites ; `undefined` sans elles. #3606 */
function embuscadesDeLaRencontre(projet: ProjetDEdition, sceneId: string, id: string): string | undefined {
  const routes = routesDeLEmbuscade(projet, sceneId, id).map((r) => `« ${r.id} »`);
  return routes.length ? tr('ecran.editeur.rencontre.embuscade', { id, routes: routes.join(', ') }) : undefined;
}

/** Ce qui refuse de retirer l'établissement `element` du lieu `id` de la carte du projet `projet`
 *  (`refusDeRetirerLEtablissement`) ; `undefined` hors d'un établissement. #4277 */
function refusDeRetirerLElement(projet: ProjetDEdition, _sceneId: string, id: string, element: string | undefined, cat: Catalogue): string | undefined {
  const lieu = projet.worldMap?.places.find((p) => p.id === id);
  return lieu && element !== undefined ? refusDeRetirerLEtablissement(lieu, element, cat) : undefined;
}

/** Le projet `projet` où la rencontre `de` de la scène `sceneId` prend l'identifiant `vers` (`renameEncounter`), propagé
 *  à l'embuscade de chaque route qui la lance (`routesDeLEmbuscade`). #3606 */
function rencontreRenommee(projet: ProjetDEdition, sceneId: string, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const scene = DOCUMENTS.scene.lire(projet, sceneId)!;
  const renommee = renameEncounter(scene, de, vers, cat);
  if (renommee === scene) return projet;
  const avec = DOCUMENTS.scene.ecrire(projet, sceneId, renommee);
  const routes = new Set(routesDeLEmbuscade(projet, sceneId, de));
  const carte = projet.worldMap;
  if (!carte || !routes.size) return avec;
  const encounter = vers.trim();
  return DOCUMENTS.carte.ecrire(avec, sceneId, { ...carte, routes: carte.routes.map((r) => (routes.has(r) ? { ...r, ambush: { ...r.ambush!, encounter } } : r)) });
}

/** La scène `scene` où l'action authorée `de` du décor `id` prend l'identifiant `vers` (`offresRenommees`). */
function actionRenommee(scene: Scene, id: string, de: string, vers: string, _parent: string | undefined, cat: Catalogue): Scene {
  const ent = scene.entities.find((e) => e.id === id);
  const actions = ent?.usable?.actions;
  const renommees = actions && offresRenommees(actions, de, vers);
  return ent && renommees !== actions ? editEntity(scene, id, { usable: { ...ent.usable, actions: renommees } }, cat) : scene;
}

/** La scène `scene` où son élément `de`, adressé par sa liste `parent`, prend l'identifiant `vers` (rogné) : une emprise
 *  sans parent, par son écrivain (`setSceneEmprises`), suivie dans les bâtiments, un bâtiment (`batiments`), un élément du bâtiment qu'il nomme (`elementDuBatimentRenomme`), un quai (`quais`), un ponton (`pontons`) ou ce qu'on trace du terrain (`LISTES_DU_TERRAIN`) ; telle quelle, l'élément
 *  absent, l'identifiant vide, inchangé ou déjà porté par une autre de sa liste (`listeCle`), ou par un autre quai ou ponton,
 *  qui partagent leurs identifiants (`sceneSchema`). */
function elementDeLaSceneRenomme(scene: Scene, _id: string, de: string, vers: string, parent?: string): Scene {
  const { emprises = [], batiments = [], quais = [], pontons = [] } = scene;
  const duTerrain = LISTES_DU_TERRAIN.find((liste) => liste === parent), traces: readonly { id: string }[] = (duTerrain && scene[duTerrain]) ?? [];
  const id = vers.trim();
  const batiment = batiments.find((b) => b.id === parent);
  if (batiment) {
    const renomme = elementDuBatimentRenomme(batiment, de, id);
    return renomme === batiment ? scene : { ...scene, batiments: batiments.map((b) => (b === batiment ? renomme : b)) };
  }
  const freres = parent === undefined ? emprises : parent === 'batiments' ? batiments : duTerrain ? traces : [...quais, ...pontons];
  if (!id || id === de || freres.some((e) => e.id === id)) return scene;
  const porte = (liste: readonly { id: string }[]) => liste.some((e) => e.id === de);
  const renomme = <E extends { id: string }>(liste: readonly E[]): E[] => liste.map((e) => (e.id === de ? { ...e, id } : e));
  if (parent === undefined && porte(emprises)) return champ(setSceneEmprises(scene, renomme(emprises)), 'batiments', scene.batiments && batimentsDeLEmpriseRenommee(batiments, de, id));
  if (parent === 'batiments' && porte(batiments)) return { ...scene, batiments: renomme(batiments) };
  if (parent === 'quais' && porte(quais)) return { ...scene, quais: renomme(quais) };
  if (parent === 'pontons' && porte(pontons)) return { ...scene, pontons: renomme(pontons).map((p) => (p.traversee?.vers === de ? { ...p, traversee: { ...p.traversee, vers: id } } : p)) };
  if (duTerrain && porte(traces)) return { ...scene, [duTerrain]: renomme(traces) };
  return scene;
}

/** La scène `scene` sans son emprise `element`, par son écrivain (`setSceneEmprises`), ses bâtiments sans elle ; une liste vidée se retire. */
function empriseRetiree(scene: Scene, _id: string, element: string): Scene {
  const batiments = batimentsSansLEmprise(scene.batiments ?? [], element);
  return champ(setSceneEmprises(scene, (scene.emprises ?? []).filter((e) => e.id !== element)), 'batiments', batiments.length ? batiments : undefined);
}

/** Les éléments du dialogue `dialogue` sœurs de celui qu'adresse le parent `parent`, et le texte qui nomme le n-ième :
 *  ses nœuds sans parent, les réponses du nœud `parent` (`dialogueNodeSchema.choices`, liste-clé du nœud) ; `undefined`
 *  pour un nœud absent. */
function soeursDansLeDialogue(dialogue: Dialogue, parent: string | undefined): { elements: readonly { id: string }[]; porteur: MsgKey } | undefined {
  if (parent === undefined) return { elements: dialogue.nodes, porteur: 'ecran.editeur.noeud.porteur' };
  const noeud = dialogue.nodes.find((n) => n.id === parent);
  return noeud && { elements: noeud.choices, porteur: 'ecran.editeur.choix.porteur' };
}

/** Le refus de donner l'identifiant `vers` à l'élément `element` du dialogue `id` de la scène `scene`, adressé par son
 *  parent `parent` (`soeursDansLeDialogue`) : vide, ou déjà porté par un de ses sœurs (`refusDId`) ; `null` s'il est
 *  retenu, inchangé, ou sans élément désigné. */
function refusDIdentifierDansLeDialogue(scene: Scene, id: string, vers: string, element: string | undefined, parent?: string): string | null {
  if (element === undefined) return refusDIdDeDialogue(scene, id, vers);
  const dialogue = scene.dialogues.find((d) => d.id === id);
  const soeurs = dialogue && soeursDansLeDialogue(dialogue, parent);
  if (!soeurs?.elements.some((e) => e.id === element)) return null;
  return refusDId(element, vers.trim(), (candidat) => {
    const j = soeurs.elements.findIndex((e) => e.id === candidat);
    return j >= 0 ? tr(soeurs.porteur, { n: j + 1 }) : null;
  });
}

/** La scène `scene` où l'élément `de` du dialogue `id`, adressé par son parent `parent`, prend l'identifiant `vers`
 *  (rogné) : le nœud, propagé (`renameDialogueNode`), ou la réponse du nœud `parent` ; telle quelle, l'élément absent,
 *  l'identifiant inchangé ou refusé (`refusDIdentifierDansLeDialogue`). */
function elementDuDialogueRenomme(scene: Scene, id: string, de: string, vers: string, parent?: string): Scene {
  const dialogue = scene.dialogues.find((d) => d.id === id);
  const next = vers.trim();
  if (!dialogue || !soeursDansLeDialogue(dialogue, parent)?.elements.some((e) => e.id === de) || next === de || refusDIdentifierDansLeDialogue(scene, id, next, de, parent)) return scene;
  const reponseRenommee = (n: DialogueNode): DialogueNode => (n.id === parent ? { ...n, choices: n.choices.map((c) => (c.id === de ? { ...c, id: next } : c)) } : n);
  return replaceDialogue(scene, id, parent === undefined ? renameDialogueNode(dialogue, de, next) : { ...dialogue, nodes: dialogue.nodes.map(reponseRenommee) });
}

/** Le projet `projet` dont la carte du monde devient celle que `f` écrit ; tel quel sans carte. */
function surLaCarte(projet: ProjetDEdition, f: (carte: WorldMap) => WorldMap): ProjetDEdition {
  const carte = projet.worldMap;
  return carte ? DOCUMENTS.carte.ecrire(projet, '', f(carte)) : projet;
}

/** Le projet `projet` où la route `avant` devient `apres` par son écrivain (`majRoute`), du patch qui les sépare
 *  (`patchEntre`) ; refusé, dit, quand l'écrivain rend la carte telle quelle alors que la route change : elle n'offrirait
 *  plus le mode d'un de ses billets. #3606 */
function routeEcrite(projet: ProjetDEdition, _sceneId: string, avant: MapRoute, apres: MapRoute): EcritureDeValeur<ProjetDEdition> {
  const carte = projet.worldMap!;
  const ecrite = majRoute(carte, avant.id, patchEntre(avant, apres) as PatchDeRoute);
  if (ecrite === carte && !memeJsonCanonique(avant, apres)) return { ok: false, refus: { regle: tr('ecran.editeur.route.modeDuBillet', { id: avant.id }) } };
  return { ok: true, valeur: DOCUMENTS.carte.ecrire(projet, '', ecrite) };
}

/** Le lieu sélectionné par `depuis` sur la carte du projet `projet`, `undefined` hors d'un lieu. */
const lieuDeLaSel = (projet: ProjetDEdition, depuis: Sel): MapPlace | undefined =>
  (depuis?.type === 'place' ? projet.worldMap?.places.find((p) => p.id === depuis.id) : undefined);

/** La carte `carte` où un lieu neuf est posé à `pos` du cadre `cadre` (`ajouterLieu`, borné et décalé), sous un
 *  identifiant qu'aucun de ses lieux ne porte (`nextEntityId`), lié à la première des scènes `scenes`. #3606
 *  MyEdO/game#4277 */
export function lieuNeuf(carte: WorldMap, pos: MapPlace['pos'], scenes: readonly { id: string }[], cadre: IdDeRegion | null, cat: Catalogue): { carte: WorldMap; id: string } {
  const id = nextEntityId('lieu', carte.places.map((p) => p.id));
  return { carte: ajouterLieu(carte, id, pos, scenes, cadre, cat), id };
}

/** La carte `carte` où un point d'intérêt neuf est posé au plan du lieu `lieu`, à `pos` (`ajouterPoi`, borné), sous un
 *  identifiant qu'aucun point de la carte ne porte (`nextEntityId`), menant à la première des scènes `scenes`, dont il
 *  prend le nom ; `undefined` pour un lieu inconnu. #3606 */
export function poiNeuf(carte: WorldMap, lieu: string, pos: PlacePoi['pos'], scenes: readonly Pick<Scene, 'id' | 'label'>[]): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId('poi', carte.places.flatMap((p) => (p.poi ?? []).map((x) => x.id)));
  const [scene] = scenes;
  const posee = ajouterPoi(carte, lieu, { id, label: scene.label, pos, sceneId: { id: scene.id } });
  return posee === carte ? undefined : { carte: posee, id };
}

/** Le préfixe de l'identifiant d'un élément neuf de chaque collection du décor (`nextEntityId`). */
const PREFIXES_DU_DECOR: { readonly [C in CollectionDuDecor]: string } = { poses: 'pose', zones: 'zone', traces: 'trace' };

/** La carte `carte` où `poser` pose un élément neuf de la collection `collection` du décor, sous un identifiant
 *  qu'aucun élément de cette collection, dans aucun décor de la carte (`decorDe`), ne porte (`nextEntityId`) ;
 *  `undefined` s'il le refuse. #5630 MyEdO/game#4277 */
export function decorNeuf(carte: WorldMap, collection: CollectionDuDecor, poser: (carte: WorldMap, id: string) => WorldMap): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId(PREFIXES_DU_DECOR[collection], decorDe(carte)[collection].map((e) => e.id));
  const posee = poser(carte, id);
  return posee === carte ? undefined : { carte: posee, id };
}

/** L'écriture d'un élément de la collection `collection` du décor : son patch (`majDuDecor`), du patch qui sépare
 *  `avant` d'`apres` (`patchEntre`), et son retrait (`retirerDuDecor`). #5630 */
const ecritureDuDecor = <C extends CollectionDuDecor>(collection: C): EcritureDuPorteur<DecorDeCarte[C][number]> => ({
  ecrire: (projet, _sceneId, avant, apres) => ({ ok: true, valeur: surLaCarte(projet, (carte) => majDuDecor(carte, collection, avant.id, patchEntre(avant, apres))) }),
  retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => retirerDuDecor(carte, collection, id)),
});

/** La carte `carte` où une région neuve est déclarée, fille de la ville du cadre `cadre` (`null` : d'aucune région), de
 *  contour `contour` s'il en a un (`ajouterRegion`), sous un identifiant qu'aucune de ses régions ne porte
 *  (`nextEntityId`), libellée ; `undefined` si elle la refuse. MyEdO/game#5490 MyEdO/game#4277 */
export function regionNeuve(carte: WorldMap, cadre: IdDeRegion | null, contour?: readonly MapPlace['pos'][]): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId('region', (carte.regions ?? []).map((r) => r.id));
  const posee = ajouterRegion(carte, id, tr('ecran.editeur.region.neuve'), cadre, contour);
  return posee === carte ? undefined : { carte: posee, id };
}

/** Le projet `projet` où la région `de` de sa carte prend l'identifiant `vers`, propagé à ce qui la désigne : lieux,
 *  routes et régions filles (`sitesDeLaPortee`, `REGIONS_DE_LA_CARTE`) ; tel quel sous un identifiant vide, inchangé ou
 *  déjà pris. MyEdO/game#5490 */
function regionRenommee(projet: ProjetDEdition, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const carte = projet.worldMap;
  const next = vers.trim();
  const regions = carte?.regions ?? [];
  if (!carte || !next || next === de || regions.some((r) => r.id === next) || !regions.some((r) => r.id === de)) return projet;
  const sites = jugerSousCatalogue(cat, () => sitesDeLaPortee(worldMapSchema, carte, REGIONS_DE_LA_CARTE)).filter((site) => site.id === de);
  const copie = reecritSites(carte, sites, next);
  return DOCUMENTS.carte.ecrire(projet, '', { ...copie, regions: copie.regions!.map((r) => (r.id === de ? { ...r, id: idDeRegionSchema.parse(next) } : r)) });
}

/** L'écriture d'une région de la carte : son remplacement (`remplace`), ce qui y change de cadre reprojeté (`reprojeter`) ;
 *  sa création, sans contour, au cadre montré (`regionNeuve`), son renommage propagé (`regionRenommee`) et son retrait en
 *  cascade (`supprimerRegion`), reprojeté de même. MyEdO/game#5490 MyEdO/game#4277 */
const ECRITURE_DE_LA_REGION: EcritureDuPorteur<DonneeDuPorteur['region']> = {
  ecrire: (projet, sceneId, avant, apres, cat) => {
    const ecrite = remplace('region')(projet, sceneId, avant, apres, cat);
    return ecrite.ok ? { ok: true, valeur: surLaCarte(ecrite.valeur, (carte) => reprojeter(projet.worldMap!, carte)) } : ecrite;
  },
  creer: (projet, _sceneId, _depuis, _avec, _entrees, _cat, cadre) => {
    const neuve = projet.worldMap && regionNeuve(projet.worldMap, cadre);
    return neuve && { projet: DOCUMENTS.carte.ecrire(projet, '', neuve.carte), id: neuve.id };
  },
  renommer: (projet, _sceneId, de, vers, _entrees, cat) => regionRenommee(projet, de, vers, cat),
  retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => reprojeter(carte, supprimerRegion(carte, id))),
};

/** Le centre des bornes de la carte (`BORNES_DE_CARTE`). */
export const CENTRE_DE_CARTE = { x: (BORNES_DE_CARTE.x.min + BORNES_DE_CARTE.x.max) / 2, y: (BORNES_DE_CARTE.y.min + BORNES_DE_CARTE.y.max) / 2 };

/** Le projet `projet` où un lieu neuf est posé au centre des bornes du cadre `cadre` de sa carte (`lieuNeuf`) ;
 *  `undefined` sans carte. Le pointeur, lui, le pose au point appuyé. #3606 MyEdO/game#4277 */
function lieuCree(projet: ProjetDEdition, cadre: IdDeRegion | null, cat: Catalogue): { projet: ProjetDEdition; id: string } | undefined {
  const carte = projet.worldMap;
  if (!carte) return undefined;
  const pose = lieuNeuf(carte, CENTRE_DE_CARTE, projet.scenes, cadre, cat);
  return { projet: DOCUMENTS.carte.ecrire(projet, '', pose.carte), id: pose.id };
}

/** La route neuve que `lierLieux` pose du lieu `depuis` au lieu `vers` de la carte `carte`, sous un identifiant
 *  qu'aucune de ses routes ne porte (`nextEntityId`) ; `undefined` si elle la refuse. */
export function routeLiee(carte: WorldMap, depuis: string, vers: string): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId('trajet', carte.routes.map((r) => r.id));
  const liee = lierLieux(carte, id, depuis, vers);
  return liee === carte ? undefined : { carte: liee, id };
}

/** Les lieux de la carte du projet `projet` que le lieu sélectionné par `depuis` peut rejoindre par une route neuve
 *  (`routeLiee`). #3606 */
function lieuxAJoindre(projet: ProjetDEdition, _sceneId: string, depuis: Sel): readonly string[] {
  const lieu = lieuDeLaSel(projet, depuis);
  const carte = projet.worldMap;
  return lieu && carte ? carte.places.flatMap((p) => (routeLiee(carte, lieu.id, p.id) ? [p.id] : [])) : [];
}

/** Le projet `projet` où une route neuve relie le lieu sélectionné par `depuis` au lieu `avec` (`routeLiee`) ;
 *  `undefined` sans lui ou si elle est refusée. #3606 */
function routeCreee(projet: ProjetDEdition, _sceneId: string, depuis: Sel, avec?: string): { projet: ProjetDEdition; id: string } | undefined {
  const lieu = lieuDeLaSel(projet, depuis);
  const liee = lieu && avec !== undefined ? routeLiee(projet.worldMap!, lieu.id, avec) : undefined;
  return liee && { projet: DOCUMENTS.carte.ecrire(projet, '', liee.carte), id: liee.id };
}

/** Le corps neuf d'une entrée de chaque registre créable du narratif, dans le narratif `narratif`, celui que pose
 *  l'éditeur web (`NarratifEditor.tsx` : `addAffaire`, `addIndice`, `addPreset`, `addDocument`, `addEtat`) ; d'un objet,
 *  une possession sans provenance, que son schéma dit fautive tant que l'auteur ne la pose pas ; ou le refus de la créer,
 *  dit : un indice sans affaire à rattacher. */
const CORPS_NEUFS: { readonly [R in RegistreCreable]: (narratif: NarratifBlock, cat: Catalogue) => CorpsNeuf<R> | string } = {
  affaires: () => ({ titre: tr('ecran.editeur.narratif.affaireNeuve') }),
  indices: ({ affaires: [affaire] }) => (affaire
    ? { affaireId: affaire.id, kind: 'indice', titre: tr('ecran.editeur.narratif.indiceNeuf'), stades: [{ id: 'stade-1', prose: '' }] }
    : tr('ecran.editeur.narratif.indiceSansAffaire')),
  presetsPnj: (_narratif, cat) => {
    const [premiere] = [...collectionDuCatalogue('creatures', cat)].sort((a, b) => a.label.localeCompare(b.label));
    return { base: premiere && { id: premiere.id } };
  },
  documents: () => ({ titre: tr('ecran.editeur.narratif.documentNeuf'), prose: '' }),
  etats: () => ({ label: tr('ecran.editeur.narratif.etatNeuf'), forme: { kind: 'heros' } }),
  objets: () => ({ type: 'trappings', label: tr('ecran.editeur.narratif.objetNeuf'), accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null }),
  ambitions: ({ ambitions }) => ({ titre: tr('ecran.editeur.narratif.ambitionNeuve'), desc: tr('ecran.editeur.narratif.recitNeuf'), sorte: { id: 'ambition-longue' }, etapes: [{ id: idFrais('etape', [], ambitions.flatMap((a) => a.etapes)), desc: tr('ecran.editeur.narratif.etapeNeuve'), quand: { kind: 'always' } }] }),
  origines: () => ({ titre: tr('ecran.editeur.narratif.origineNeuve'), desc: tr('ecran.editeur.narratif.recitNeuf') }),
  clotures: () => ({ titre: tr('ecran.editeur.narratif.finNeuve'), when: { kind: 'flag', expr: '' } }),
};

/** Ce que l'écriture d'une entrée d'un registre du narratif lui fait porter, la règle de son écrivain web : chaque stade
 *  d'un indice couplé à son document (`indiceCouple`), l'identité d'un état couverte (`etatCouvert`). */
const REECRITURES: { readonly [R in RegistreCreable]?: (entree: NarratifBlock[R][number]) => NarratifBlock[R][number] } = {
  indices: indiceCouple,
  etats: etatCouvert,
};

/** L'écriture d'une entrée du registre créable `registre` du narratif, sur le projet : son remplacement (`remplace`),
 *  réécrite par la règle de son registre (`REECRITURES`) ;
 *  sa création, son corps neuf (`CORPS_NEUFS`) sous un identifiant frais (`ajouteEntree`), refusée sans corps ; son
 *  renommage propagé au projet (`renommeAuProjet`), refusé (`refusDeRenommage`) ; son retrait (`retireDuProjet`),
 *  refusé tant qu'une référence la désigne (`refusDeRetrait`) ; du registre à sous-entrées (`SOUS_ENTREES`), le
 *  renommage et le retrait d'une sous-entrée par les mêmes écrivains. #3606 B8, C3 */
function ecritureDuRegistre<R extends RegistreCreable>(registre: R): EcritureDuPorteur<DonneeDuPorteur[R]> {
  const cible = (id: string, sous?: string): CibleNarrative => (sous === undefined ? { registre, id } : { registre, id, sous });
  const sousEntrees = SOUS_ENTREES[registre] && {
    renommerElement: (projet: ProjetDEdition, _sceneId: string, id: string, de: string, vers: string, _parent: string | undefined, cat: Catalogue) => renommeAuProjet(projet, cible(id, de), vers, cat),
    retirerElement: (projet: ProjetDEdition, _sceneId: string, id: string, element: string, cat: Catalogue) => retireDuProjet(projet, cible(id, element), cat),
  };
  const reecrite = (REECRITURES[registre] ?? ((entree) => entree)) as (entree: DonneeDuPorteur[R]) => DonneeDuPorteur[R];
  return {
    ecrire: (projet, sceneId, avant, apres, cat) => remplace(registre)(projet, sceneId, avant, reecrite(apres), cat),
    creer: (projet, _sceneId, _depuis, _avec, _entrees, cat) => {
      const corps = CORPS_NEUFS[registre](projet.narratif, cat);
      if (typeof corps === 'string') return undefined;
      const { narratif, id } = ajouteEntree(projet.narratif, registre, corps);
      return { projet: { ...projet, narratif }, id };
    },
    refusDeCreer: (projet, _sceneId, _depuis, cat = catalogueDuProcessus()) => {
      const corps = CORPS_NEUFS[registre](projet.narratif, cat);
      return typeof corps === 'string' ? corps : undefined;
    },
    renommer: (projet, _sceneId, de, vers, _entrees, cat) => renommeAuProjet(projet, cible(de), vers, cat),
    refusDeRenommer: (projet, _sceneId, id, vers, element, _entrees, _parent, cat) => refusDeRenommage(projet.narratif, cible(id, element), vers, cat),
    retirer: (projet, _sceneId, id, cat) => retireDuProjet(projet, cible(id), cat),
    refusDeRetirer: (projet, _sceneId, id, element, cat) => refusDeRetraitNarratif(projet, cible(id, element), cat),
    ...sousEntrees,
  };
}

/** Les écarts du projet `projet`, absents lus vides. */
const ecartsDe = (projet: ProjetDEdition): NonNullable<NarratifBlock['ecartes']> => projet.narratif.ecartes ?? [];

/** Le projet `projet` dont les écarts deviennent `ecartes`, retirés vides. */
const avecLesEcarts = (projet: ProjetDEdition, ecartes: NonNullable<NarratifBlock['ecartes']>): ProjetDEdition =>
  ({ ...projet, narratif: { ...projet.narratif, ecartes: ecartes.length ? ecartes : undefined } });

/** Les entrées `entrees` des fiches de dossier que l'hôte sert, qu'aucun écart du projet `projet` n'écarte encore
 *  (`NarratifEditor.tsx`, `EcartesForm`). */
const entreesLibres = (projet: ProjetDEdition, entrees: readonly EntreeNommee[]): readonly string[] =>
  entrees.map((e) => e.id).filter((e) => !ecartsDe(projet).some((x) => x.entree === e));

/** Le refus de donner l'entrée `vers` à l'écart `id` du projet `projet` : une entrée hors des entrées `entrees` que
 *  l'hôte sert, ou qu'un autre écart écarte déjà ; `null` : retenue ou inchangée. */
function refusDEntree(projet: ProjetDEdition, id: string, vers: string, entrees: readonly EntreeNommee[]): string | null {
  const entree = vers.trim();
  if (entree === id || entreesLibres(projet, entrees).includes(entree)) return null;
  return entrees.some((e) => e.id === entree) ? tr('ecran.editeur.ecart.entreePrise', { entree }) : tr('ecran.editeur.ecart.entreeInconnue', { entree });
}

/** L'écriture d'un écart du narratif : son remplacement (`remplace`) ; sa création avec l'entrée `avec`, à motif vide,
 *  parmi les entrées libres (`entreesLibres`), qu'il offre ; le changement de son entrée vers une entrée libre
 *  (`refusDEntree`) ; son retrait, la liste vidée retirée (`avecLesEcarts`). #3606 B7 */
const ECRITURE_DE_L_ECART: EcritureDuPorteur<DonneeDuPorteur['ecart']> = {
  ecrire: remplace('ecart'),
  creer: (projet, _sceneId, _depuis, avec, entrees) => (avec !== undefined && entreesLibres(projet, entrees).includes(avec)
    ? { projet: avecLesEcarts(projet, [...ecartsDe(projet), { entree: avec, motif: '' }]), id: avec } : undefined),
  avecs: (projet, _sceneId, _depuis, entrees) => entreesLibres(projet, entrees),
  renommer: (projet, _sceneId, de, vers, entrees) => (refusDEntree(projet, de, vers, entrees) === null && vers.trim() !== de
    ? avecLesEcarts(projet, ecartsDe(projet).map((e) => (e.entree === de ? { ...e, entree: vers.trim() } : e))) : projet),
  refusDeRenommer: (projet, _sceneId, id, vers, _element, entrees) => refusDEntree(projet, id, vers, entrees),
  retirer: (projet, _sceneId, id) => avecLesEcarts(projet, ecartsDe(projet).filter((e) => e.entree !== id)),
};

/** L'écriture d'une entrée de chaque registre créable du narratif (`ecritureDuRegistre`), sous sa clé. */
const ecrituresDesRegistres = tableTotale(Object.keys(CORPS_NEUFS) as RegistreCreable[], (registre) => ecritureDuRegistre(registre)) as { readonly [R in RegistreCreable]: EcritureDuPorteur<DonneeDuPorteur[R]> };

/** La table d'écriture des porteurs de formulaire, par sorte : d'une zone d'effet, d'un déclencheur, d'un dialogue,
 *  ou de la scène, le remplacement dans son document (`remplace`) ; d'une entité, sa porte (`sceneAvecLEntite`), et le
 *  renommage d'une action d'un décor (`actionRenommee`) ; de la scène, le renommage d'une de ses emprises, d'un de
 *  ses bâtiments, de ses quais ou de ses pontons (`elementDeLaSceneRenomme`) et le retrait d'une de ses emprises (`empriseRetiree`) ; d'un déclencheur, son renommage (`renameTrigger`) et son
 *  retrait (`deleteSel`) ; d'un dialogue, sa création (`addDialogue`), son renommage (`renameDialogue`), son retrait
 *  (`removeDialogue`), le renommage d'un de ses nœuds ou de la réponse d'un nœud (`elementDuDialogueRenomme`) et son refus
 *  dit (`refusDIdentifierDansLeDialogue`) ; d'une rencontre, son écriture (`patchEncounter`), sa création
 *  (`addEncounter`), son renommage propagé aux embuscades de route (`rencontreRenommee`), son retrait
 *  (`removeEncounter`), refusé tant qu'une embuscade de route la lance (`embuscadesDeLaRencontre`) ; d'un lieu, son
 *  écriture (`majLieu`), sa création (`lieuCree`) et son retrait, ses routes avec lui (`supprimerLieu`), et celui d'un de
 *  ses établissements (`etablissementRetire`), refusé tant qu'un point d'intérêt le vise (`refusDeRetirerLElement`), et le
 *  renommage de l'offre d'un de ses établissements, adressée par lui (`offreRenommee`), ou d'un siège de son gouvernement (`siegeRenomme`) ; d'une route,
 *  son écriture (`routeEcrite`), sa création depuis le lieu
 *  sélectionné vers l'un de ceux qu'il rejoint (`routeCreee`, `lieuxAJoindre`) et son retrait (`supprimerRoute`) ; d'une
 *  pose, d'une zone et d'un tracé du décor, la sienne (`ecritureDuDecor`) ; d'une région, la sienne
 *  (`ECRITURE_DE_LA_REGION`) ; de la
 *  carte, son écriture (`majCarte`) et son retrait du projet, qui n'offre plus de voyage ; des réglages du projet et du
 *  narratif, leur remplacement (`remplace`) ; d'une entrée d'un registre créable du narratif, la sienne
 *  (`ecrituresDesRegistres`) ; d'un écart, la sienne (`ECRITURE_DE_L_ECART`). Les écrivains de la scène y sont relevés
 *  au projet (`deLaScene`). */
export const ECRITURES_DES_PORTEURS: { readonly [S in SorteDePorteur]: EcritureDuPorteur<DonneeDuPorteur[S]> } = {
  zone: { ecrire: remplace('zone') },
  declencheur: { ...deLaScene({ renommer: renameTrigger, retirer: (scene, id, cat) => deleteSel(scene, { type: 'trigger', id }, cat) }), ecrire: remplace('declencheur') },
  entite: deLaScene({ ecrire: sceneAvecLEntite, renommerElement: actionRenommee }),
  dialogue: { ...deLaScene({ creer: addDialogue, renommer: renameDialogue, retirer: removeDialogue, renommerElement: elementDuDialogueRenomme, refusDeRenommer: refusDIdentifierDansLeDialogue }), ecrire: remplace('dialogue') },
  rencontre: {
    ...deLaScene({
      ecrire: (scene: Scene, avant: EncounterDef, apres: EncounterDef, cat: Catalogue) => ({ ok: true, valeur: patchEncounter(scene, avant.id, patchEntre(avant, apres), cat) }),
      creer: addEncounter,
      retirer: removeEncounter,
    }),
    renommer: (projet, sceneId, de, vers, _entrees, cat) => rencontreRenommee(projet, sceneId, de, vers, cat),
    refusDeRetirer: embuscadesDeLaRencontre,
  },
  scene: { ...deLaScene({ renommerElement: elementDeLaSceneRenomme, retirerElement: empriseRetiree }), ecrire: remplace('scene') },
  lieu: {
    ecrire: (projet, _sceneId, avant, apres) => ({ ok: true, valeur: surLaCarte(projet, (carte) => reprojeter(carte, majLieu(carte, avant.id, patchEntre(avant, apres)))) }),
    creer: (projet, _sceneId, _depuis, _avec, _entrees, cat, cadre) => lieuCree(projet, cadre, cat),
    retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => supprimerLieu(carte, id)),
    retirerElement: (projet, _sceneId, id, element) => surLaCarte(projet, (carte) => {
      const patch = etablissementRetire(carte.places.find((p) => p.id === id)!, element);
      return patch ? majLieu(carte, id, patch) : carte;
    }),
    renommerElement: (projet, _sceneId, id, de, vers, parent) => {
      const lieu = projet.worldMap?.places.find((p) => p.id === id);
      const patch = lieu && (parent === undefined ? siegeRenomme(lieu, de, vers) : offreRenommee(lieu, parent, de, vers));
      return patch ? surLaCarte(projet, (carte) => majLieu(carte, id, patch)) : projet;
    },
    refusDeRetirer: refusDeRetirerLElement,
  },
  route: {
    ecrire: routeEcrite,
    creer: routeCreee,
    avecs: lieuxAJoindre,
    retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => supprimerRoute(carte, id)),
  },
  pose: ecritureDuDecor('poses'),
  etendue: ecritureDuDecor('zones'),
  trace: ecritureDuDecor('traces'),
  region: ECRITURE_DE_LA_REGION,
  carte: {
    ecrire: (projet, _sceneId, avant, apres) => ({ ok: true, valeur: surLaCarte(projet, (carte) => majCarte(carte, patchEntre(avant, apres) as PatchDeCarte)) }),
    retirer: (projet) => {
      const { worldMap: _carte, ...sans } = projet;
      return sans;
    },
  },
  projet: { ecrire: remplace('projet') },
  ...ecrituresDesRegistres,
  ecart: ECRITURE_DE_L_ECART,
  narratif: { ecrire: remplace('narratif') },
};

/** Le projet `projet`, où la scène `sceneId` est montrée, sans le porteur `porteur`, ou sans son élément `element` de sa
 *  sous-collection à clé, retiré par la table de sa sorte (`ECRITURES_DES_PORTEURS`, `retirer`, `retirerElement`) ; ou
 *  son refus : celui que la table dit (`refusDeRetirer`), sinon la première faute du parse de son document (`DOCUMENTS`,
 *  `schema`) sous le catalogue `cat` que le document d'avant ne portait pas (`fauteNeuve`), dite ; un document retiré avec son porteur singulier
 *  n'en porte aucune. `undefined` : sa sorte ne le retire pas par la table. */
export function projetSansLePorteur(projet: ProjetDEdition, sceneId: string, porteur: { sorte: SorteDePorteur; id: string }, element: string | undefined, cat: Catalogue): { ok: true; valeur: ProjetDEdition } | { ok: false; regle: string } | undefined {
  const { retirer, retirerElement, refusDeRetirer } = ECRITURES_DES_PORTEURS[porteur.sorte];
  const retrait = element === undefined
    ? retirer && ((p: ProjetDEdition) => retirer(p, sceneId, porteur.id, cat))
    : retirerElement && ((p: ProjetDEdition) => retirerElement(p, sceneId, porteur.id, element, cat));
  if (!retrait) return undefined;
  const refus = refusDeRetirer?.(projet, sceneId, porteur.id, element, cat);
  if (refus !== undefined) return { ok: false, regle: refus };
  const apres = retrait(projet);
  const document = DOCUMENTS[accesDe(porteur.sorte).document] as { lire: (p: ProjetDEdition, id: string) => unknown; schema: unknown };
  const lu = document.lire(apres, sceneId);
  const faute = lu === undefined ? undefined : fauteNeuve(document.schema, document.lire(projet, sceneId), lu, cat);
  return faute === undefined ? { ok: true, valeur: apres } : { ok: false, regle: faute };
}

/** La liste ou le record `v` d'un patch, `undefined` (son absence, `champ`) quand il est vide ou `null`. */
export const sansVide = <T extends object>(v: T | null): T | undefined => (v && Object.keys(v).length ? v : undefined);

/** La couche `z` d'un patch, `undefined` (son absence, `champ`) au sol. */
export const coucheEcrite = (z: number): number | undefined => z || undefined;

/** Le rectangle `r` porté à la couche `z` (`z` omis au rez). */
const rectALaCouche = (r: RectDeCases, z: number) => ({ x: r.x, y: r.y, w: r.w, h: r.h, ...(z ? { z } : {}) });

/** La zone d'effet `zone` portée à la couche `z`, son emprise découpée avec elle. */
function zoneDEffetALaCouche(zone: SceneEffectZone, z: number): SceneEffectZone {
  const out = champ(zone, 'z', coucheEcrite(z));
  return zone.tiles ? { ...out, tiles: zone.tiles.map((t) => carveTile(t, z)) } : out;
}

/** La zone d'effet `zone` patchée de `patch` (`PatchDeZone`). Barrer le passage garde les groupes qu'elle bloquait. */
function zoneDEffetPatchee(zone: SceneEffectZone, patch: PatchDeZone): SceneEffectZone {
  let out = patch.z === undefined ? zone : zoneDEffetALaCouche(zone, patch.z);
  if (patch.nom !== undefined) out = { ...out, label: patch.nom };
  if (patch.presentation !== undefined) out = champ(out, 'presentation', patch.presentation ?? undefined);
  if (patch.forme) out = setEffectZoneArea(out, effectZoneArea(patch.forme, effectZoneRect(out.area)));
  if (patch.pleine) out = clearEffectZoneCarve(out);
  if (patch.blocksLoS !== undefined) out = champ(out, 'blocksLoS', patch.blocksLoS || undefined);
  if (patch.barriere !== undefined) out = champ(out, 'barriere', patch.barriere ? zone.barriere ?? {} : undefined);
  return patch.couvre === undefined ? out : champ(out, 'couvre', sansVide(patch.couvre));
}

/** La zone sélectionnée `sel` de `scene` (déclencheur, zone de repos ou d'effet) patchée de `patch` ; `scene` telle
 *  quelle hors d'une zone. */
export function patchZone(scene: Scene, sel: Sel, patch: PatchDeZone): Scene {
  if (sel?.type === 'trigger') {
    return {
      ...scene,
      triggers: scene.triggers.map((t) => {
        if (t.id !== sel.id) return t;
        let out = patch.z === undefined ? t : { ...t, rect: rectALaCouche(t.rect, patch.z) };
        if (patch.once !== undefined) out = champ(out, 'once', patch.once || undefined);
        return patch.couvre === undefined ? out : champ(out, 'couvre', sansVide(patch.couvre));
      }),
    };
  }
  if (sel?.type === 'restZone') {
    return {
      ...scene,
      restZones: (scene.restZones ?? []).map((r, i) => {
        if (i !== sel.idx) return r;
        const out = { ...r, rect: patch.z === undefined ? r.rect : rectALaCouche(r.rect, patch.z), places: { ...r.places, ...patch.lieux } };
        return patch.qualite ? champ(out, 'quality', qualiteEcrite(patch.qualite)) : out;
      }),
    };
  }
  if (sel?.type === 'effectZone') {
    const zone = scene.effectZones?.find((z) => z.id === sel.id);
    return zone ? replaceEffectZone(scene, sel.id, zoneDEffetPatchee(zone, patch)) : scene;
  }
  return scene;
}

/** CONTENU DE NAISSANCE d'une zone d'effet : ce que l'outil qui la dessine lui donne (pièce, piège,
 *  barrière…). `id`, `area` et `z` restent au créateur — ils viennent du geste, pas de l'appelant. */
export type EffectZoneSeed = Partial<Omit<SceneEffectZone, 'id' | 'area' | 'z'>>;

/** La scène `scene` dont aucun objectif de rencontre ne fait plus tenir la zone `id` (`tenirLesZones`). MyEdO/game#5215 */
const sansLaZoneDesObjectifs = (scene: Scene, id: string): Scene => ({
  ...scene,
  encounters: scene.encounters.map((e) => (e.victoryCondition?.type === 'tenirLesZones' && e.victoryCondition.zones.includes(id)
    ? { ...e, victoryCondition: { ...e.victoryCondition, zones: e.victoryCondition.zones.filter((z) => z !== id) } }
    : e)),
});

function sansLiensDePiece(scene: Scene, id: string, etage?: number): Scene {
  const detacher = <A extends { z: number; roomZoneIds?: string[] }>(partie: A): A => (
    partie.z !== etage && partie.roomZoneIds?.includes(id)
      ? { ...partie, roomZoneIds: partie.roomZoneIds.filter((piece) => piece !== id) }
      : partie
  );
  return scene.architecture ? {
    ...scene,
    architecture: scene.architecture.map((corps) => ({
      ...corps,
      storeys: corps.storeys.map(detacher),
      facades: corps.facades.map(detacher),
    })),
  } : scene;
}

/** Remplace la zone d'effet `id` par `zone` et détache les liens de pièce qui ne sont plus valides. */
export function replaceEffectZone(scene: Scene, id: string, zone: SceneEffectZone): Scene {
  const avant = scene.effectZones?.find((z) => z.id === id);
  const remplacee = { ...scene, effectZones: (scene.effectZones ?? []).map((z) => (z.id === id ? zone : z)) };
  if (avant?.presentation !== 'interior') return remplacee;
  if (zone.presentation !== 'interior') return sansLiensDePiece(remplacee, id);
  return (avant.z ?? 0) === (zone.z ?? 0) ? remplacee : sansLiensDePiece(remplacee, id, zone.z ?? 0);
}

/** Crée une ZONE D'EFFET sur `rect`, à l'étage `z` (id frais pour le rendu/sélection). Tout ce que la
 *  zone PORTE vient de `seed` : sans seed, elle naît DESCRIPTIVE (`isDescriptiveZone`) et libellée par
 *  son id, renommable dans l'inspecteur. */
export function addEffectZone(scene: Scene, rect: RectDeCases, z = 0, seed: EffectZoneSeed = {}): { scene: Scene; id: string } {
  const id = nextEntityId('zone', (scene.effectZones ?? []).map((ez) => ez.id));
  const zones = [
    ...(scene.effectZones ?? []),
    { label: id, ...seed, id, area: { kind: 'rect' as const, ...rect }, ...(z ? { z } : {}) },
  ];
  return { scene: { ...scene, effectZones: zones }, id };
}

/** Renomme une zone d'effet et ses références, celles de pièce des étages et façades et celles des objectifs de rencontre, jugées sous `cat`.
 *  Renvoie la scène inchangée si `from` absent, `to` vide/identique, ou collision d'id. */
export function renameEffectZone(scene: Scene, from: string, to: string, cat: Catalogue): Scene {
  const next = to.trim();
  const zones = scene.effectZones ?? [];
  if (!next || next === from || zones.some((z) => z.id === next) || !zones.some((z) => z.id === from)) return scene;
  const sites = jugerSousCatalogue(cat, () => [PIECES_DE_LA_SCENE, ZONES_DE_LA_SCENE].flatMap((portee) => sitesDeLaPortee(sceneSchema, scene, portee))).filter((site) => site.id === from);
  const copie = reecritSites(scene, sites, next);
  return { ...copie, effectZones: zones.map((zone) => zone.id === from ? { ...zone, id: next } : zone) };
}


/** Rattache une entité existante à la rencontre `encId` (créée si absente). No-op si déjà membre. */
export function addMember(scene: Scene, encId: string, entityId: string): { scene: Scene; encId: string } {
  const encs = scene.encounters.map((e) => ({ ...e, members: [...(e.members ?? [])] }));
  let target = encs.find((e) => e.id === encId);
  if (!target) {
    target = { id: encId || nextEntityId('enc', scene.encounters.map((e) => e.id)), members: [] };
    encs.push(target);
  }
  if (!target.members!.some((m) => m.entityId.id === entityId)) target.members!.push({ entityId: { id: entityId } });
  return { scene: { ...scene, encounters: encs }, encId: target.id };
}

/** Retire un membre (par entité) d'une rencontre — et toute monture qui le chevauchait. */
export function removeMember(scene: Scene, encId: string, entityId: string): Scene {
  return {
    ...scene,
    encounters: scene.encounters.map((e) => {
      if (e.id !== encId) return e;
      return {
        ...e,
        members: (e.members ?? [])
          .filter((m) => m.entityId.id !== entityId)
          .map((m) => (m.ridesEntityId?.id === entityId ? { ...m, ridesEntityId: undefined } : m)),
      };
    }),
  };
}

/** Patche le contexte de rencontre d'un membre (camp/monture/chevauche). */
export function patchMember(scene: Scene, encId: string, entityId: string, patch: Partial<EncounterMember>, cat: Catalogue): Scene {
  const rencontre = scene.encounters.find((e) => e.id === encId);
  if (!rencontre) return scene;
  const members = (rencontre.members ?? []).map((m) => m.entityId.id === entityId ? { ...m, ...patch } : m);
  return patchEncounter(scene, encId, { members }, cat);
}

/** Outil « combat » : POSE une entité-personnage de combat (cachée par défaut) à p bornée à la zone jouable
 *  (`borneALaCarte` : elle se joue), sur la couche `z`,
 *  ET l'enrôle dans la rencontre `encId` (créée si absente). `ref` = id STABLE d'une créature du
 *  bestiaire : la primitive VALIDE (fail-fast si l'id ne résout pas), elle ne normalise pas — un
 *  libellé passé à la place d'un id est une erreur d'appelant, jamais un cas à rattraper. Le nom
 *  affiché se lit par `nomDEntite` (`sceneNpc.ts`).
 *  Une entité DÉJÀ posée à (p,z) est réutilisée (enrôlée) plutôt que dupliquée — même garde que les
 *  outils `entity`/`emplacement` (`entityAt`, #835 FU-3). */
export function addEnemyMember(scene: Scene, autres: IdsDesAutresScenes, encId: string, ref: string, p: Pt, z = 0, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; encId: string; entityId: string } {
  const existing = entitesEnCaseEtage(scene, p.x, p.y, z, cat).find((e) => e.kind === 'personnage');
  if (existing) {
    const { scene: out, encId: usedEnc } = addMember(scene, encId, existing.id);
    return { scene: out, encId: usedEnc, entityId: existing.id };
  }
  if (!entreeDe('creatures', ref, cat))
    throw new Error(`addEnemyMember : « ${ref} » n'est pas un id de créature du bestiaire — une entité de scène se réfère par id STABLE (le libellé est de l'affichage)`);
  const id = idDEntiteNeuf('personnage', scene, autres);
  const ent: SceneEntity = {
    id,
    kind: 'personnage',
    pos: borneALaCarte(scene, p, true),
    combat: { hiddenUntilCombat: true },
    creature: { id: ref },
  };
  const withEnt = addEntity(scene, ent, z, cat);
  const { scene: out, encId: usedEnc } = addMember(withEnt, encId, id);
  return { scene: out, encId: usedEnc, entityId: id };
}

/** Gomme : retire l'entité posée sur p à l'étage `z` la plus proche du point visé (`entityAt`) ; les autres couches se
 *  suppriment via leur sélection. */
export function eraseAt(scene: Scene, p: Pt, z = 0, point: Pt = p, cat: Catalogue = catalogueDuProcessus()): Scene {
  const ent = entityAt(scene, p, z, point, cat);
  return ent ? removeEntity(scene, ent.id, cat) : scene;
}

// ── Champs de HAUT NIVEAU de la scène : chaque écriture de l'Inspecteur et du LogicDock a ici son écrivain,
//    pour qu'un hôte qui embarque le noyau édite la scène sans `src/ui`. ──

/** Les champs SCALAIRES EFFAÇABLES de la scène : une valeur sans invariant propre, posée telle quelle, et
 *  facultative au schéma. `label`, requis, n'en est pas : il se pose par `setSceneLabel`. */
export type ScalairesDeScene = Partial<Pick<Scene, 'desc' | 'ambiance' | 'weather' | 'visibilite' | 'integrite' | 'couvre' | 'groups' | 'metresPerTile' | 'deplacement' | 'ambientLight' | 'environment'>>;

/** Pose le nom de la scène, champ requis du schéma. */
export function setSceneLabel(scene: Scene, label: string): Scene {
  return { ...scene, label };
}

/** Pose les champs scalaires de `patch` ; une clé portée à `undefined` RETIRE le champ du document. */
export function setSceneScalaires(scene: Scene, patch: ScalairesDeScene): Scene {
  return champs(scene, patch);
}

/** NORD de la carte (degrés horaires depuis `−y`, cf. `Scene.northDeg`). `undefined` = nord implicite
 *  (0). La valeur est RAMENÉE dans `[0,360[` — un cap est un angle, pas un compteur : 450° et 90°
 *  désignent le même nord, et une valeur non finie n'en désigne aucun (le champ est alors retiré). */
export function setNorthDeg(scene: Scene, deg: number | undefined): Scene {
  return champ(scene, 'northDeg', deg === undefined || !Number.isFinite(deg) ? undefined : ((deg % 360) + 360) % 360);
}

/** Pose les emprises bâties de la scène (`Scene.emprises`) ; une liste vide RETIRE le champ du document. */
export function setSceneEmprises(scene: Scene, emprises: readonly Emprise[]): Scene {
  return champ(scene, 'emprises', emprises.length ? [...emprises] : undefined);
}

/** Le refus d'un identifiant de racine vide ou pris par une autre scène ou carte. */
export function refusDIdDeRacine(de: string, autres: readonly Pick<Scene, 'id'>[], vers: string): string | null {
  return refusDId(de, vers.trim(), (candidat) => autres.some((racine) => racine.id === candidat) ? `« ${candidat} »` : null);
}

/** Renomme la racine éditée du projet, une scène ou la carte du monde, sous un identifiant libre et non vide. */
export function renameScene<R extends Pick<Scene, 'id'>>(racine: R, autres: readonly Pick<Scene, 'id'>[], to: string): R {
  const next = to.trim();
  if (next === racine.id || refusDIdDeRacine(racine.id, autres, next)) return racine;
  return { ...racine, id: next };
}

type CheminDeSite = SiteLocal['chemin'];

/** Réécrit par chemin les sites visés sous une racine, du plus profond au moins profond. */
function reecritSites<T>(racine: T, sites: readonly SiteLocal[], vers: string, prefixe: CheminDeSite = []): T {
  const ici = sites.filter(({ chemin }) => prefixe.every((pas, rang) => chemin[rang] === pas));
  if (!ici.length) return racine;
  const copie = structuredClone(racine);
  for (const { chemin, parCle } of ici.sort((a, b) => b.chemin.length - a.chemin.length))
    ecritAuChemin(copie, chemin.slice(prefixe.length), parCle, vers);
  return copie;
}

/** Réécrit les références recensées à la racine du projet, en recopiant les seuls documents visés. */
function reecritSitesDuProjet(projet: ProjetDEdition, sites: readonly SiteLocal[], vers: string): ProjetDEdition {
  if (!sites.length) return projet;
  return {
    ...projet,
    scenes: projet.scenes.map((scene, rang) => reecritSites(scene, sites, vers, ['scenes', rang])),
    ...(projet.worldMap ? { worldMap: reecritSites(projet.worldMap, sites, vers, ['worldMap']) } : {}),
    narratif: reecritSites(projet.narratif, sites, vers, ['narratif']),
  };
}

const sitesVisantLaScene = (projet: ProjetDEdition, id: string, cat: Catalogue): SiteLocal[] =>
  jugerSousCatalogue(cat, () => sitesDeLaPortee(projetSchema, projet, SCENES_DU_PROJET)).filter((site) => site.id === id);

/** Renomme une scène et propage son identifiant à ses références dans le même projet. */
export function renommeSceneDuProjet(projet: ProjetDEdition, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const scene = DOCUMENTS.scene.lire(projet, de);
  if (!scene) return projet;
  const autres = projet.worldMap ? [...projet.scenes, projet.worldMap] : projet.scenes;
  const renommee = renameScene(scene, autres, vers);
  if (renommee === scene) return projet;
  return reecritSitesDuProjet(DOCUMENTS.scene.ecrire(projet, de, renommee), sitesVisantLaScene(projet, de, cat), renommee.id);
}

/** Réécrit le point d'entrée `id` : sa case est plafonnée à la zone jouable et ramenée à une case entière
 *  (`borneALaCarte`, comme `moveSel`) ; l'étage 0 est implicite. No-op si l'entrée est absente. */
export function editEntry(scene: Scene, id: string, patch: { x?: number; y?: number; z?: number }): Scene {
  const pos = scene.entryPoints?.[id];
  if (!pos) return scene;
  const { z, ...case_ } = { ...pos, ...patch };
  return { ...scene, entryPoints: { ...scene.entryPoints, [id]: { ...borneALaCarte(scene, case_, true), ...(z ? { z } : {}) } } };
}

/** Ajoute une ancre de bataille vers la Scène de Round `sceneId`, à l'origine de la zone jouable (`rectJouable`). */
export function addStation(scene: Scene, sceneId: string): Scene {
  const { x, y } = rectJouable(scene);
  return { ...scene, stations: [...(scene.stations ?? []), { sceneId, pos: { x, y } }] };
}

/** Patche l'ancre de bataille d'indice `i`, sa case plafonnée à la zone jouable (`borneALaCarte`, comme `editEntry`) ; la
 *  scène telle quelle sans elle. */
export function patchStation(scene: Scene, i: number, patch: Partial<SceneStationAnchor>): Scene {
  const stations = scene.stations ?? [];
  const borne = (st: SceneStationAnchor): SceneStationAnchor => (patch.pos ? { ...st, pos: borneALaCarte(scene, patch.pos, true) } : st);
  return i in stations ? { ...scene, stations: stations.map((st, j) => (j === i ? borne({ ...st, ...patch }) : st)) } : scene;
}

/** Retire l'ancre de bataille d'indice `i` ; la dernière retirée, le champ quitte le document. La scène telle quelle
 *  sans elle. */
export function removeStation(scene: Scene, i: number): Scene {
  const stations = scene.stations ?? [];
  if (!(i in stations)) return scene;
  const reste = stations.filter((_, j) => j !== i);
  return champ(scene, 'stations', reste.length ? reste : undefined);
}

/** Pose la piste `piste` de la musique de scène : un id du registre, `null` pour le silence, `undefined` pour la
 *  piste du contexte ; sans aucune piste posée, le champ quitte le document. */
export function setSceneMusic(scene: Scene, piste: keyof NonNullable<Scene['music']>, v: string | null | undefined): Scene {
  const pistes = { ...scene.music, [piste]: v };
  const music = champs<NonNullable<Scene['music']>>({}, { ambient: pistes.ambient, combat: pistes.combat });
  return champ(scene, 'music', Object.keys(music).length ? music : undefined);
}

/** Pose la matière de la partie de relief `part`. */
export function setReliefDefault(scene: Scene, part: keyof ReliefDefaults, matiere: ReliefDefaults[keyof ReliefDefaults]): Scene {
  return { ...scene, reliefDefaults: { ...scene.reliefDefaults, [part]: matiere } };
}

/** Patche la toiture par défaut, et re-dérive dans le geste les masses qu'elle gouverne
 *  (`rederiveRoofMasses`) : le rendu ne lit que les masses matérialisées. */
export function patchSceneRoofDefaults(scene: Scene, patch: Partial<SceneRoofDefaults>, cat: Catalogue = catalogueDuProcessus()): Scene {
  return rederiveRoofMasses({ ...scene, roofDefaults: { ...scene.roofDefaults, ...patch } }, cat);
}

/** Patche l'offre de repos de la scène entière, à partir de l'offre effective (`reposDeScene`). */
export function setSceneRest(scene: Scene, patch: Partial<NonNullable<Scene['rest']>>): Scene {
  const rest = { ...reposDeScene(scene), ...patch };
  return { ...scene, rest: patch.quality ? champ(rest, 'quality', qualiteEcrite(patch.quality)) : rest };
}

/** Fusionne des flags initiaux dans `scene.flags` (état de départ : porte ouverte, jalon posé…). */
export function setSceneFlags(scene: Scene, patch: Record<string, boolean>): Scene {
  return { ...scene, flags: { ...scene.flags, ...patch } };
}

/** Retire le drapeau initial `key`. */
export function removeSceneFlag(scene: Scene, key: string): Scene {
  return { ...scene, flags: Object.fromEntries(Object.entries(scene.flags).filter(([k]) => k !== key)) };
}

/** Patche les champs de HAUT NIVEAU d'une entité (facing/label/crewIds/upgrades/light/statblock/foot…), chacun posé par
 *  `champs` : une clé portée à `undefined` le retire. No-op si l'entité est absente. Écriture mécanique privée au
 *  module : la porte publique est `editEntity`, qui la compose avec le seam d'assise. */
function patchEntity(scene: Scene, id: string, patch: Partial<SceneEntity>): Scene {
  return { ...scene, entities: scene.entities.map((e) => (e.id === id ? champs(e, patch) : e)) };
}

// ── ASSISE AUTHORÉE — LE SEAM UNIQUE ───────────────────────────────────────────────────────────────
// INVARIANT : toute mutation d'éditeur qui touche une entité (pos, facing, z, ref, suppression —
// meuble OU corps) traverse `normaliseAssises`. Un seul point d'appel par primitive ; aucune écriture
// d'`entities` en direct depuis `src/ui/**`. La Scène rendue par un geste est donc TOUJOURS un
// document que `seatAssignmentDefects` accepte — jamais une correction différée au chargement.

/**
 * TAILLE de groupe que l'ÉDITEUR fait valoir. Un document authore des EMPLACEMENTS (« Héros 1 »…
 * « Héros N »), pas des héros, et ne connaît pas le jeu qui le jouera : tout emplacement est donc tenu pour déclarable,
 * et aucun ne s'élague à l'authoring. C'est au CHARGEMENT que la taille réelle du groupe tranche.
 */
const GROUPE_A_L_AUTHORING = Number.POSITIVE_INFINITY;

/**
 * SEAM UNIQUE D'ASSISE — la scène rendue est normalisée en trois temps, dans cet ordre :
 *  1. ÉLAGAGE d'existence (`pruneSeatAssignments`) : meuble déposé, slot que la ref n'offre plus,
 *     corps disparu ;
 *  2. ÉLAGAGE d'OCCUPABILITÉ : une place que le prédicat unique `seatIsOccupiable` refuse (abord
 *     effectif devenu infranchissable — meuble poussé dans un recoin, passage muré) est LEVÉE, jamais
 *     honorée en posant un corps dans un mur ;
 *  3. REBASE : chaque corps authoré encore assis se tient sur l'abord RE-RÉSOLU de sa place. La
 *     résolution est celle de `seatSlotsOf` (réservation à l'échelle de la SCÈNE) : deux corps ne
 *     peuvent pas se retrouver sur la même case.
 * Une scène qui n'a jamais porté d'assise n'en gagne pas le champ (même référence rendue).
 */
export function normaliseAssises(scene: Scene, partySize: number, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (!scene.seatAssignments) return scene;
  const existants = pruneSeatAssignments(scene, partySize, cat);
  const apresExistence = { ...scene, seatAssignments: existants };
  const occupables: SeatAssignments = {};
  for (const [propId, parMeuble] of Object.entries(existants)) {
    const places = seatSlotsOf(apresExistence, propId, cat);
    for (const [slotId, occupant] of Object.entries(parMeuble)) {
      const place = places.find((candidate) => candidate.slotId === slotId);
      if (place && seatIsOccupiable(apresExistence, place, cat)) (occupables[propId] ??= {})[slotId] = occupant;
    }
  }
  return rebaseSeatedBodies({ ...scene, seatAssignments: occupables }, cat);
}

/** Recale chaque corps AUTHORÉ assis sur l'abord RE-RÉSOLU de sa place. Appelé UNIQUEMENT par
 *  `normaliseAssises`, après les deux élagages : toute place encore là est occupable, donc l'abord
 *  posé est praticable. Scène INCHANGÉE (même référence) si personne n'a bougé. */
function rebaseSeatedBodies(scene: Scene, cat: Catalogue): Scene {
  const cibles = new Map<string, Pt>();
  for (const [propId, parMeuble] of Object.entries(scene.seatAssignments ?? {})) {
    const places = seatSlotsOf(scene, propId, cat);
    for (const [slotId, occupant] of Object.entries(parMeuble)) {
      if (occupant.kind !== 'entite') continue;
      const place = places.find((candidate) => candidate.slotId === slotId);
      if (place) cibles.set(occupant.entityId.id, { x: place.approach.x, y: place.approach.y });
    }
  }
  if (!cibles.size) return scene;
  let touche = false;
  const entities = scene.entities.map((e) => {
    const cible = cibles.get(e.id);
    if (!cible || (e.pos.x === cible.x && e.pos.y === cible.y)) return e;
    touche = true;
    return { ...e, pos: { ...e.pos, x: cible.x, y: cible.y } };
  });
  return touche ? { ...scene, entities } : scene;
}

/** Assoit `occupant` à la place `slotId` du meuble `propId` ET pose la `pos` du corps sur l'abord
 *  résolu, dans la MÊME écriture. `partySize` vient de l'APPELANT (l'éditeur fait valoir les
 *  emplacements déclarables, le jeu la taille réelle du groupe).
 *  Refus (raison stable) → scène d'entrée inchangée. */
export function seatOccupant(
  scene: Scene,
  propId: string,
  slotId: string,
  occupant: SeatOccupant,
  partySize: number,
  cat: Catalogue = catalogueDuProcessus(),
): SeatAssignmentResult {
  const res = assignSeat(scene, propId, slotId, occupant, partySize, cat);
  return res.ok ? { ...res, scene: normaliseAssises(res.scene, partySize, cat) } : res;
}

/** Le geste d'AUTHORING d'une place : `occupant` assis à la place `slotId` du meuble `propId`, son tenant et l'ancienne
 *  place de `occupant` libérés dans la même écriture ; `null` libère la place. Une place vide qu'on vide rend la scène
 *  telle quelle. */
export function assoirALaPlace(scene: Scene, propId: string, slotId: string, occupant: SeatOccupant | null, cat: Catalogue = catalogueDuProcessus()): { ok: true; scene: Scene } | Extract<SeatAssignmentResult, { ok: false }> {
  const tenant = scene.seatAssignments?.[propId]?.[slotId];
  const liberee = tenant ? releaseSeat(scene, tenant) : scene;
  if (!occupant) return { ok: true, scene: tenant ? normaliseAssises(liberee, GROUPE_A_L_AUTHORING, cat) : scene };
  const res = seatOccupant(releaseSeat(liberee, occupant), propId, slotId, occupant, GROUPE_A_L_AUTHORING, cat);
  return res.ok ? { ok: true, scene: res.scene } : res;
}

/** Un patch d'authoring qui RETIRERAIT le type nommé d'une entité (`typeNonNomme`, #877, #1882). */
export class TypeNonNomme extends Error {
  constructor(absence: string) {
    super(`patch refusé — ${absence}`);
    this.name = 'TypeNonNomme';
  }
}

/** Un patch d'authoring qui toucherait l'IDENTITÉ d'une entité (`id`, `kind`) : changer `id` délie la
 *  sélection, les triggers et les dialogues qui la nomment, changer `kind` casse l'union du schéma. */
export class IdentiteNonPatchable extends Error {
  constructor(readonly cles: readonly string[]) {
    super(`« ${cles.join(', ')} » : clé d'IDENTITÉ, jamais patchable — supprimez l'entité et reposez-la pour changer son id ou sa nature`);
    this.name = 'IdentiteNonPatchable';
  }
}

/** LE SEAM de la pose authorée : tout écrivain d'entité de l'éditeur rend sa scène par lui. Les appuis qui ne tiennent
 *  plus tombent (`normaliserLesAppuis` : l'objet retombe au sol), puis les places (`normaliseAssises`). */
function normaliserLaPose(scene: Scene, cat: Catalogue): Scene {
  return normaliseAssises(normaliserLesAppuis(scene, cat), GROUPE_A_L_AUTHORING, cat);
}

/** Patch d'AUTHORING d'une entité (libellé, orientation, étage, ref, statblock…) : la seule porte
 *  d'écriture d'entité ouverte à `src/ui/**`. Traverse le seam — tourner ou monter d'un étage un
 *  meuble attablé recale ou lève ses places dans la MÊME mutation. Juge la TRANSITION du type
 *  (`PORTEURS_DU_TYPE`) : un porteur avant, aucun après → `TypeNonNomme`, qui nomme l'entité. Une
 *  entité déjà sans type reçoit tout patch ; sa faute est dite par `validateScene`. Un patch qui
 *  nomme `id` ou `kind` → `IdentiteNonPatchable`. */
export function editEntity(scene: Scene, id: string, patch: Partial<SceneEntity>, cat: Catalogue = catalogueDuProcessus()): Scene {
  const identite = Object.keys(patch).filter((cle) => cle === 'id' || cle === 'kind');
  if (identite.length) throw new IdentiteNonPatchable(identite);
  const avant = scene.entities.find((e) => e.id === id);
  const patchee = patchEntity(scene, id, patch);
  const apres = patchee.entities.find((e) => e.id === id);
  const absence = avant && apres && !typeNonNomme(avant) ? typeNonNomme(apres) : undefined;
  if (absence) throw new TypeNonNomme(absence);
  const perdSaCoqueNavale = avant?.vehicule?.id !== apres?.vehicule?.id && estUneCoqueNavale(avant, cat) && !estUneCoqueNavale(apres, cat);
  return normaliserLaPose(perdSaCoqueNavale
    ? { ...patchee, encounters: patchee.encounters.map((r) => sansDesignationDuNavire(r, id)) }
    : patchee, cat);
}

/** Idem pour le sous-objet `combat` (fusion non écrasante) — même porte, même seam. */
export function editEntityCombat(scene: Scene, id: string, patch: Partial<NonNullable<SceneEntity['combat']>>, cat: Catalogue = catalogueDuProcessus()): Scene {
  return normaliserLaPose(patchEntityCombat(scene, id, patch), cat);
}

/** Pose d'AUTHORING d'une entité NEUVE (palette, collage, builder d'emplacement) — la seule porte
 *  d'AJOUT ouverte à `src/ui/**`. L'ajout ne casse aucune assise, mais il n'est pas moins une
 *  écriture d'`entities` : il passe par la même porte, et l'interface n'a aucun motif d'en
 *  fabriquer la liste. L'ÉTAGE se pose ICI, une fois (`z` = couche demandée ; sol (0) = champ
 *  absent, convention du modèle) — l'appelant ne le recolle pas sur l'entité. */
export function addEntity(scene: Scene, ent: SceneEntity, z = 0, cat: Catalogue = catalogueDuProcessus()): Scene {
  return normaliserLaPose({ ...scene, entities: [...scene.entities, champ(ent, 'z', coucheEcrite(z))] }, cat);
}

/** Suppression d'AUTHORING d'une entité et de sa place dans les rencontres (`sansLesEntites`) — traverse le seam. */
export function removeEntity(scene: Scene, id: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  return normaliserLaPose(sansLesEntites(scene, new Set([id])), cat);
}

/** Déplacement d'AUTHORING d'une entité : pose la case demandée, lève le corps de sa place s'il quitte
 *  l'abord de son siège, emmène ce qu'un décor porte (`emporterLesObjets`), puis traverse le seam (qui emmène les
 *  attablés quand c'est le MEUBLE qui bouge, et lève les places devenues inoccupables). */
export function moveEntityTo(scene: Scene, id: string, to: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const deplacee = emporterLesObjets(scene, { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, pos: { ...e.pos, x: to.x, y: to.y } } : e)) }, id, cat);
  const occupant: SeatOccupant = { kind: 'entite', entityId: { id } };
  const pose = seatPoseOf(scene, occupant, cat);
  const quitte = !!pose && (pose.approach.x !== to.x || pose.approach.y !== to.y);
  return normaliserLaPose(quitte ? releaseSeat(deplacee, occupant) : deplacee, cat);
}

/** Patche le sous-objet `combat` d'une entité SANS écraser l'existant (fusionne skills/spells/optionals/
 *  hiddenUntilCombat). No-op si absente. Écriture mécanique privée au module : la porte publique est
 *  `editEntityCombat`. AA 10 l.142 */
function patchEntityCombat(scene: Scene, id: string, patch: Partial<NonNullable<SceneEntity['combat']>>): Scene {
  return { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, combat: { ...e.combat, ...patch } } : e)) };
}

/** Pose (ou REMPLACE) la couche `z` avec des tuiles complètes + hauteurs optionnelles, triée par z. Brique d'import
 *  d'une grille ASCII entière (`buildScene`) et du redimensionnement — là où `paintTiles`/`paintHeight` posent case par
 *  case. */
export function putLayer(scene: Scene, z: number, tiles: Terrain[], height?: number[]): Scene {
  // CARDINAL de la grille (#1789) : le refine du schéma garde les DOCUMENTS, ce mutateur garde le
  // RUNTIME — une couche posée courte rendrait des trous que `tileAt` devrait replier, et le repli
  // masquerait la pose malformée (`terrainWalkable(undefined) === false` là où le sol est praticable).
  const attendu = scene.dimensions.w * scene.dimensions.h;
  const court = ([['tiles', tiles.length], ['height', height?.length]] as const).find(
    ([, n]) => n !== undefined && n !== attendu,
  );
  if (court)
    throw new Error(
      `putLayer : couche z=${z}, \`${court[0]}\` porte ${court[1]} entrée(s) pour une grille `
      + `${scene.dimensions.w}×${scene.dimensions.h} — il en faut EXACTEMENT ${attendu}`,
    );
  const layer = { z, tiles, ...(height ? { height } : {}) };
  const others = scene.layers.filter((l) => l.z !== z);
  return { ...scene, layers: [...others, layer].sort((a, b) => a.z - b.z) };
}

// ── Toiture DÉRIVÉE du plan (#829/#841) ──────────────────────────────────────────────────────────

/** Emprise RÉELLE d'un étage — RÈGLE PARTAGÉE par `validateBuildingMasses` (`noyau/mapSpec.ts`) et
 *  `deriveArchitectureMasses` : `z=0` se lit sur `interiorCells` (`planDefects.ts`, #881) — closes par
 *  les murs ET non déclarées à ciel ouvert (le rez peut avoir une cour à ciel ouvert, jamais toitée) ;
 *  `z>0` sur le PLANCHER RÉEL (terrain non-vide, PAS `isWalkable` — un décor multi-cases ne change pas
 *  la structure) : un étage est BÂTI par construction, y compris au-dessus d'une cour (galerie en
 *  anneau), mesuré sur La Diligence (#825ter). */
export function realFloorAt(scene: Pick<Scene, 'dimensions' | 'effectZones' | 'layers' | 'walls'>, cat: Catalogue = catalogueDuProcessus()): (z: number) => ReadonlySet<string> {
  const layerZs = new Set(scene.layers.map((l) => l.z));
  const { w, h } = scene.dimensions;
  const cache = new Map<number, Set<string>>();
  return (z: number): ReadonlySet<string> => {
    if (z === 0) return interiorCells(scene, 0);
    const cached = cache.get(z);
    if (cached) return cached;
    const out = new Set<string>();
    if (layerZs.has(z))
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!estAbsent(tileAt(scene, x, y, z, cat), cat)) out.add(`${x},${y}`);
    cache.set(z, out);
    return out;
  };
}

/** Cases retirées de la dérivation/couverture (#829) — indexées par étage, partagées par `validateBuildingMasses` (la
 *  couverture n'y est plus exigée) et `deriveArchitectureMasses` (le plancher réel y est ignoré) : celles que le corps
 *  déclare à ciel ouvert (`ArchitectureBody.roofExclusions`, cour à ÉTAGE), et toute l'emprise d'un corps dont le type
 *  de bâtiment est à ciel ouvert (`buildings.json › roofMaterial` absent, `bodyFootCellsByZ`). */
export function roofExclusionsByZ(body: ArchitectureBody, cat: Catalogue = catalogueDuProcessus()): Map<number, Set<string>> {
  const out = body.style && !buildingRoofMaterial(body.style, cat) ? bodyFootCellsByZ(body) : new Map<number, Set<string>>();
  for (const ex of body.roofExclusions ?? []) {
    const set = out.get(ex.z) ?? (out.set(ex.z, new Set()).get(ex.z)!);
    for (let y = ex.rect.y; y < ex.rect.y + ex.rect.h; y++)
      for (let x = ex.rect.x; x < ex.rect.x + ex.rect.w; x++) set.add(`${x},${y}`);
  }
  return out;
}

/**
 * TOITURE EFFECTIVE d'un corps — SEUL site qui lit ensemble les trois porteurs (#1715), dans cet
 * ordre : la SURCHARGE du corps (`ArchitectureBody.roofDefaults`), puis la couverture du TYPE de
 * bâtiment (`buildings.json › roofMaterial` — une forge est couverte d'ardoise par son type), puis la
 * toiture de la SCÈNE (`Scene.roofDefaults`, EXIGÉE au schéma : aucun repli en code ne reste).
 * Le type ne porte QUE la matière. La pente de RÉFÉRENCE se lit sur la SCÈNE SEULE — un `pitchDeg` de
 * corps POSE une pente qui ne s'adapte jamais à la portée (rendue telle quelle ci-dessous), il ne
 * surcharge pas la référence ; la borne de comble, elle, se lit corps > scène.
 *
 * `penteReference` est la pente la plus RAIDE que la dérivation pose : `fittedPitchDeg` la rabat
 * jusqu'à ce que le comble tienne dans `riseMaxStoreys` (#947). `profile`/`pitchDeg`/`eaveSide` sont
 * rendus tels que le corps les porte — absents, ils restent des CHOIX du socle : le profil se lit sur
 * la PORTÉE, la pente se dérive.
 */
export function toitureEffective(scene: Pick<Scene, 'roofDefaults'>, body: ArchitectureBody, cat: Catalogue = catalogueDuProcessus()): {
  material: SceneRoofDefaults['material'];
  riseMaxStoreys: number;
  penteReference: number;
  profile?: RoofDefaults['profile'];
  pitchDeg?: number;
  eaveSide?: RoofDefaults['eaveSide'];
} {
  const corps = body.roofDefaults;
  const scenique: SceneRoofDefaults = scene.roofDefaults;
  return {
    material: corps?.material ?? buildingRoofMaterial(body.style, cat) ?? scenique.material,
    riseMaxStoreys: corps?.riseMaxStoreys ?? scenique.riseMaxStoreys,
    penteReference: scenique.pitchDeg,
    ...(corps?.profile !== undefined ? { profile: corps.profile } : {}),
    ...(corps?.pitchDeg !== undefined ? { pitchDeg: corps.pitchDeg } : {}),
    ...(corps?.eaveSide !== undefined ? { eaveSide: corps.eaveSide } : {}),
  };
}

/**
 * Écrit UN champ de la SURCHARGE de toiture d'un corps (#1715) — pur, testé hors JSX. `undefined` =
 * « suivre » : le champ QUITTE le corps, et un corps qui ne surcharge plus rien perd `roofDefaults`
 * entier. C'est ce qui garde le premier réglage MINIMAL : régler la couverture ne matérialise ni
 * profil ni pente, donc la pente continue de s'adapter à la portée et le profil de suivre la portée.
 * Appelé par le panneau de CORPS de l'inspecteur (`ui/editor/Inspector.tsx`).
 */
export function poseToitureDeCorps(
  body: ArchitectureBody,
  // Le champ est une CLÉ, jamais un paramètre de type : la garde d'éditabilité (#841,
  // `scene-field-editability-guard`) crédite une clé calculée par les littéraux de chaîne de SON
  // type — un `K extends keyof …` ne lui rend rien, et les cinq champs passeraient pour orphelins.
  champ: keyof RoofDefaults,
  valeur: RoofDefaults[keyof RoofDefaults] | undefined,
): ArchitectureBody {
  const { [champ]: _retire, ...reste } = (body.roofDefaults ?? {}) as RoofDefaults;
  if (valeur !== undefined) {
    const roofDefaults: RoofDefaults = { ...reste, [champ]: valeur };
    return { ...body, roofDefaults };
  }
  if (Object.keys(reste).length === 0) {
    const { roofDefaults: _vide, ...sansToiture } = body;
    return sansToiture;
  }
  return { ...body, roofDefaults: reste };
}

/** Pente (°) d'une nappe DÉRIVÉE de portée `spanTiles` : la pente de RÉFÉRENCE, rabattue jusqu'à ce
 *  que le comble tienne dans `riseMaxStoreys` hauteurs d'étage. C'est la PENTE qui s'adapte à la
 *  portée — jamais la couverture qui se redécoupe (#947) : un corps profond porte un toit plus PLAT,
 *  comme le bâti réel. `montée = portée / 2 × tan(pente)` (`riseAt`, `noyau/monde/volume/toits.ts`) ⇒
 *  `pente ≤ atan(2 × montéeMax / portée)`. Arrondie au dixième de degré vers le BAS : la borne reste
 *  tenue et la pente écrite dans la masse reste lisible à l'inspecteur. AUCUN plancher de pente — une
 *  portée qui en exigerait une hors plage sensée sort en masse SIGNALÉE (`validateScene`), jamais
 *  repliée en silence sur une valeur arbitraire. */
export function fittedPitchDeg(spanTiles: number, metresPerTile: number, referencePitchDeg: number, riseMaxStoreys: number): number {
  return Math.floor(penteDeComble(spanTiles, metresPerTile, referencePitchDeg, riseMaxStoreys) * 10) / 10;
}

/** La pente (°) EXACTE que `fittedPitchDeg` arrondit : la référence, rabattue à la borne de comble. Une pente que rien
 *  n'écrit dans une masse (le champ commun d'un groupe de nappes, `noyau/monde/volume/toits.ts`) la prend sans arrondi,
 *  si bien que son faîte tombe sur la borne, à la cote du faîte d'une masse que la même borne rabat. */
export function penteDeComble(spanTiles: number, metresPerTile: number, referencePitchDeg: number, riseMaxStoreys: number): number {
  const capDeg = (Math.atan((2 * riseMaxStoreys * METRES_PER_LEVEL) / (spanTiles * metresPerTile)) * 180) / Math.PI;
  return Math.min(referencePitchDeg, capDeg);
}

/** Portée (m) au-delà de laquelle un corps ne se coiffe plus d'un simple PIGNON — la distance
 *  d'égout à égout qu'une nappe à deux pentes franchit en gardant un comble de proportion tenable.
 *  C'est une contrainte de FORME, jamais de NOMBRE : un corps plus profond garde UNE toiture, en
 *  CROUPE (`hip`) — ses extrémités s'abattent au lieu de dresser deux grands pignons triangulaires,
 *  et le volume se ferme. Valeur relevée sur la planche officielle (`art-ref/page012_img3.png`) :
 *  pour ~48 m de façade, les ailes du plan tiennent dans une bande de 4 à 8 m de profondeur, et leur
 *  élévation ne montre que des pignons. Convertie en cases par `metresPerTile` de la scène — la
 *  borne est MÉTRIQUE, jamais un nombre de cases figé. */
export const ROOF_GABLE_SPAN_MAX_M = 8;

function vkey(x: number, y: number): string { return `${x},${y}`; }

/** Cellules d'une emprise de masse. */
function footprintCells(footprint: readonly RectDeCases[]): Set<string> {
  const out = new Set<string>();
  for (const rect of footprint)
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) out.add(vkey(x, y));
  return out;
}

/** EMPRISE d'un corps PAR ÉTAGE — les `foot` des volumes (`parts[]`) du `storey` de CE `z`. Un corps
 *  n'occupe pas les mêmes cases à tous ses niveaux (retraits, ailes basses, tour), et un bâtiment
 *  peut se décrire en PLUSIEURS corps qui se superposent (rez d'un corps, étage d'un autre) : juger
 *  la couverture sur l'union tous-étages exigerait d'un corps qu'il coiffe l'étage d'un voisin.
 *  Lue par `validateBuildingMasses` (`noyau/mapSpec.ts`, portée par-étage de la règle de couverture). */
export function bodyFootCellsByZ(body: ArchitectureBody): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>();
  for (const storey of body.storeys ?? []) {
    const set = out.get(storey.z) ?? (out.set(storey.z, new Set<string>()).get(storey.z)!);
    for (const key of footprintCells(storey.parts.map((part) => part.foot))) set.add(key);
  }
  return out;
}

/** EMPRISE d'un corps, tous étages confondus — union de `bodyFootCellsByZ`. BORNE de ce qu'un corps
 *  peut revendiquer à la dérivation (`deriveArchitectureMasses`) : une colonne se lit du haut de la
 *  scène vers le bas, donc sur toutes ses cases sans distinction d'étage. Vide = corps NON BORNÉ (le
 *  résiduel qui prend tout le plancher que les autres n'ont pas déclaré — au plus un par scène,
 *  `validateArchitectureResiduals` de `noyau/mapSpec.ts`) : la dérivation y est sans borne. */
export function bodyFootCells(body: ArchitectureBody): Set<string> {
  const out = new Set<string>();
  for (const cells of bodyFootCellsByZ(body).values()) for (const key of cells) out.add(key);
  return out;
}

/** Composantes 4-connexes de `cells`. */
function componentsOf4(cells: ReadonlySet<string>): Set<string>[] {
  const remaining = new Set(cells);
  const out: Set<string>[] = [];
  while (remaining.size) {
    const start = remaining.values().next().value as string;
    remaining.delete(start);
    const component = new Set<string>([start]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i].split(',').map(Number);
      for (const next of [vkey(x - 1, y), vkey(x + 1, y), vkey(x, y - 1), vkey(x, y + 1)]) {
        if (!remaining.delete(next)) continue;
        component.add(next);
        queue.push(next);
      }
    }
    out.push(component);
  }
  return out;
}

/** Cases de la grille `w×h` ENCLOSES par `sheet` : hors de `sheet`, et sans chemin 4-connexe vers le
 *  DEHORS de la grille qui évite `sheet`. C'est la lecture géométrique d'un TROU — une trémie, un
 *  puits, une cour — par opposition à ce qui borde la nappe (une aile basse accolée communique avec le
 *  dehors, elle n'est enclose de rien). Lue par `deriveArchitectureMasses` : un trou enclos est TOITÉ
 *  par la nappe qui l'entoure. */
function enclosedHolesOf(sheet: ReadonlySet<string>, w: number, h: number): Set<string> {
  const outside = new Set<string>();
  const queue: [number, number][] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const key = vkey(x, y);
    if (sheet.has(key) || outside.has(key)) return;
    outside.add(key);
    queue.push([x, y]);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
  }
  const holes = new Set<string>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const key = vkey(x, y);
      if (!sheet.has(key) && !outside.has(key)) holes.add(key);
    }
  return holes;
}

/** Les COURS de l'emprise `cells` : les cases qu'elle enclôt (`enclosedHolesOf`). Un appentis d'égout `cour`
 *  (`BuildingMass.eaveSide`) descend vers elles. */
export function coursDe(cells: ReadonlySet<string>): Set<string> {
  let w = 0, h = 0;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    w = Math.max(w, x + 2);
    h = Math.max(h, y + 2);
  }
  return enclosedHolesOf(cells, w, h);
}

/** La masse `mass` est-elle un appentis d'égout `cour` dont l'emprise n'enclôt aucune cour (`coursDe`) ? Sa nappe
 *  resterait à plat : la donnée est refusée. */
export const appentisDeCourSansCour = (mass: Pick<BuildingMass, 'profile' | 'eaveSide' | 'footprint'>): boolean =>
  mass.profile === 'shed' && mass.eaveSide === 'cour' && !coursDe(massFootprintCells(mass.footprint)).size;

/** Cases de VOLÉE qui DÉBOUCHENT à l'étage `z` — leurs marches montent du plancher de `z-1` jusqu'à
 *  celui de `z` (`stairFlightCells`, `planDefects.ts`). Vide dès qu'une des deux couches manque : un
 *  trou n'est une trémie que s'il y a un plancher à trouer, et au dernier étage l'ouverture au-dessus
 *  d'une case est le CIEL. Indexée par l'étage de DÉBOUCHÉ, jamais par celui de la marche : c'est la
 *  seule nappe qu'une volée puisse ouvrir. */
export function flightOpeningsAt(scene: Pick<Scene, 'dimensions' | 'layers'>, z: number, cat: Catalogue = catalogueDuProcessus()): ReadonlySet<string> {
  const storeyZs = new Set(scene.layers.map((l) => l.z));
  if (!storeyZs.has(z) || !storeyZs.has(z - 1)) return new Set<string>();
  return stairFlightCells(scene, z - 1, z, cat);
}

/** Cases qu'une nappe d'étage `z` peut légitimement COIFFER sans porter de plancher à `z` — les deux
 *  lectures géométriques de l'ADOPTION (`deriveArchitectureMasses`) : trou ENCLOS du plancher de cet
 *  étage (`enclosedHolesOf` — puits, cage, trémie), ou case de volée qui y DÉBOUCHE
 *  (`flightOpeningsAt`). RÈGLE PARTAGÉE avec `validateBuildingMasses` (`noyau/mapSpec.ts`) : ce
 *  qu'une masse a le droit de couvrir sans plancher au sommet est exactement ce que la dérivation
 *  sait adopter. Hors de ces deux lectures, une case sans plancher est un trou d'authoring — et le
 *  ciel se DÉCLARE (`roofExclusions`). */
export function adoptableOpeningsAt(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): ReadonlySet<string> {
  const { w, h } = scene.dimensions;
  const out = enclosedHolesOf(realFloorAt(scene, cat)(z), w, h);
  for (const key of flightOpeningsAt(scene, z, cat)) out.add(key);
  return out;
}

/** Rectangle PLEIN d'aire maximale inscrit dans `cells` — histogramme de colonnes + pile, une passe
 *  en O(cases) : chaque rectangle maximal est examiné une fois, à la dépile de sa colonne la plus
 *  basse. Départage entièrement DÉTERMINISTE, du plus significatif au moins : aire, puis grand côté
 *  (le faîtage le plus long l'emporte à aire égale), puis `y` le plus petit, puis `x` le plus petit —
 *  aucun aléa, la même emprise rend toujours le même rectangle. `null` si `cells` est vide. */
function largestRectIn(cells: ReadonlySet<string>): RectDeCases | null {
  if (!cells.size) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const width = maxX - minX + 1;
  const heights = new Array<number>(width).fill(0);
  const stack: number[] = [];
  let best: RectDeCases | null = null;
  const beats = (a: RectDeCases, b: RectDeCases | null): boolean => {
    if (!b) return true;
    if (a.w * a.h !== b.w * b.h) return a.w * a.h > b.w * b.h;
    const longA = Math.max(a.w, a.h), longB = Math.max(b.w, b.h);
    if (longA !== longB) return longA > longB;
    if (a.y !== b.y) return a.y < b.y;
    return a.x < b.x;
  };
  for (let y = minY; y <= maxY; y++) {
    for (let i = 0; i < width; i++) heights[i] = cells.has(vkey(minX + i, y)) ? heights[i] + 1 : 0;
    stack.length = 0;
    for (let i = 0; i <= width; i++) {
      const cur = i < width ? heights[i] : 0;
      while (stack.length && heights[stack[stack.length - 1]] > cur) {
        const bar = heights[stack.pop()!];
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        const candidate = { x: minX + left, y: y - bar + 1, w: i - left, h: bar };
        if (beats(candidate, best)) best = candidate;
      }
      stack.push(i);
    }
  }
  return best;
}

/** Portées LOCALES d'une emprise le long de `axis` : pour chaque tranche (toutes les cellules de même
 *  coordonnée sur `axis`), l'intervalle `[lo, hi[` occupé sur l'axe CROISÉ, en coordonnées de SOMMETS
 *  (`hi` = dernière cellule + 1). Emprise réelle, jamais boîte englobante : une jupe étroite accolée à
 *  une aile large garde SA portée. SOURCE UNIQUE de la lecture de portée, partagée par la dérivation
 *  des masses (choix du faîtage et du profil) et par la formule de montée du builder de toitures
 *  (`riseAt`, `noyau/monde/volume/toits.ts`). */
export function localCrossSpans(cells: ReadonlySet<string>, axis: 'x' | 'y'): Map<number, { lo: number; hi: number }> {
  const rows = new Map<number, { lo: number; hi: number }>();
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    const along = axis === 'x' ? x : y;
    const cross = axis === 'x' ? y : x;
    const row = rows.get(along);
    if (!row) rows.set(along, { lo: cross, hi: cross + 1 });
    else { row.lo = Math.min(row.lo, cross); row.hi = Math.max(row.hi, cross + 1); }
  }
  return rows;
}

/** Portée MAXIMALE (cases) d'une emprise coiffée d'un faîtage porté par `ridge` — la plus large des
 *  tranches perpendiculaires au faîtage. C'est elle qui fixe la montée de la nappe (`montée =
 *  portée / 2 × tan(pente)`), donc la hauteur du comble. */
export function maxCrossSpan(cells: ReadonlySet<string>, ridge: 'x' | 'y'): number {
  let max = 0;
  for (const { lo, hi } of localCrossSpans(cells, ridge).values()) max = Math.max(max, hi - lo);
  return max;
}

/** Axe de faîtage d'une emprise DÉRIVÉE : celui qui donne la plus PETITE portée maximale — le faîtage
 *  court dans le sens de la longueur du corps, et le comble reste le plus bas que la forme permette.
 *  Départage déterministe à portée égale : le grand côté de la boîte englobante, puis 'x'. */
export function ridgeAxisOf(cells: ReadonlySet<string>): 'x' | 'y' {
  const spanX = maxCrossSpan(cells, 'x');
  const spanY = maxCrossSpan(cells, 'y');
  if (spanX !== spanY) return spanX < spanY ? 'x' : 'y';
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return maxX - minX >= maxY - minY ? 'x' : 'y';
}

/** COUVERTURE rectangulaire d'une emprise — extraction gloutonne du rectangle plein d'aire maximale
 *  (`largestRectIn`), répétée sur le reste jusqu'à épuisement. Le résultat PARTITIONNE `cells`
 *  exactement (aucun recouvrement, aucune case perdue) : c'est la forme sous laquelle un `footprint`
 *  (liste de rectangles) décrit un corps en L, en U ou en anneau autour d'une cour. DÉTERMINISTE, et
 *  la récurrence termine toujours — une case isolée est encore un rectangle 1×1. */
export function rectCoverOf(cells: ReadonlySet<string>): RectDeCases[] {
  const remaining = new Set(cells);
  const out: RectDeCases[] = [];
  while (remaining.size) {
    const rect = largestRectIn(remaining)!;
    out.push(rect);
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) remaining.delete(vkey(x, y));
  }
  return out;
}

/** Portée maximale d'un PIGNON en CASES pour cette scène — `ROOF_GABLE_SPAN_MAX_M` ramenée à
 *  l'échelle de la grille, plancher à 1 case (une scène à très grosses cases garde le pignon sur une
 *  case de portée plutôt que sur aucune). */
export function gableSpanMaxTiles(scene: Pick<Scene, 'metresPerTile'>): number {
  return Math.max(1, Math.floor(ROOF_GABLE_SPAN_MAX_M / sceneMetresPerTile(scene)));
}

/** DÉRIVE les masses manquantes de CHAQUE corps depuis le plancher réel (#829, corrige #822 : éditer
 *  un mur ne devait jamais exiger de re-déclarer les toitures). Les masses AUTHORÉES (sans
 *  `BuildingMass.derived`) restent des SURCHARGES — leurs cellules sont retirées du pool à dériver sur
 *  toute la plage `z-levels+1..z` qu'elles couvrent ; `roofExclusions` retire des cellules SANS les
 *  couvrir (cour à ciel ouvert). Les masses PORTANT `derived` sont jetées puis recalculées : la
 *  fonction est IDEMPOTENTE et rejouable sur une scène déjà compilée — c'est ce qui permet à
 *  l'éditeur de faire suivre la toiture quand l'intention change (#841), sans repasser par `buildScene`.
 *  Note : plusieurs corps peuvent coexister sur la MÊME scène — `claimed` est un pool PARTAGÉ, rempli
 *  par les surcharges de TOUS les corps d'abord, puis par chaque dérivation dans l'ORDRE du tableau :
 *  un corps ne dérive JAMAIS une case déjà prise par un autre (surcharge ou dérivation précédente),
 *  sinon deux corps se disputeraient le même plancher et doubleraient le toit. L'ordre du tableau ne
 *  décide POURTANT de rien pour un corps à volumes DÉCLARÉS : il est BORNÉ à son emprise
 *  (`bodyFootCells`, tous étages confondus — une colonne se lit du haut vers le bas) et, hors d'elle,
 *  ne revendique rien. Un corps SANS volume est non borné, donc ordre-dépendant : au plus UN par scène
 *  (`validateArchitectureResiduals`, `noyau/mapSpec.ts`), sinon l'attribution serait un tirage au sort.
 *  Le reste du plancher réel d'un corps se
 *  regroupe par colonne `(topZ, levels)` — le sommet naturel de la colonne (première case non prise en
 *  descendant depuis le haut de la scène) et le nombre de niveaux qu'elle porte en dessous (plancher
 *  contigu, mêmes retraits) ; une colonne OUVERTE au sommet (trémie de volée, trou enclos de la nappe)
 *  ADOPTE le groupe de ses voisines, le toit passe CONTINU au-dessus d'elle (#1181) — puis chaque
 *  groupe se décompose en composantes 4-connexes, et chaque
 *  composante porte UNE masse : un corps de bâtiment reçoit UN toit. Son emprise se décrit par une
 *  COUVERTURE de rectangles (`rectCoverOf` — un L, un U, un anneau autour d'une cour restent UNE masse),
 *  son faîtage court le long de sa plus grande dimension (`ridgeAxisOf`), et la portée ne règle que la
 *  FORME : au-delà de `gableSpanMaxTiles`, la nappe s'abat en CROUPE plutôt que de dresser deux grands
 *  pignons, et la HAUTEUR du comble est bornée par la pente (`fittedPitchDeg`, #947) : sur une
 *  grande portée la nappe s'aplatit au lieu de monter en pyramide. Profil/pente/matériau =
 *  `body.roofDefaults` — un profil et une pente AUTHORÉS passent avant la lecture de portée, croupe
 *  comprise ; faîtage TOUJOURS explicite pour ne jamais tomber sur le fail-fast
 *  « emprise carrée ». */
export function deriveArchitectureMasses(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): ArchitectureBody[] {
  const floorAt = realFloorAt(scene, cat);
  const layerZs = [...new Set(scene.layers.map((l) => l.z))].sort((a, b) => b - a);
  const { w, h } = scene.dimensions;
  const bodies = scene.architecture ?? [];

  // TRÉMIES de volée, indexées par l'étage de la MARCHE. Une case de volée porte bien un plancher (ses
  // marches) : ce qui la sépare du bâti voisin n'est PAS une ligne de toit, c'est l'ABSENCE de plancher
  // AU-DESSUS d'elle — l'ouverture par laquelle on monte. Sa colonne DÉBOUCHE donc sur la nappe du
  // dessus et en prend le groupe (adoption ci-dessous) : sans cette lecture, la dérivation en fait une
  // composante isolée, donc un édifice, dont l'égout se pose à la cote de la marche (`resolveMass` :
  // relief + `WALL_H_M`) — soit une nappe plantée DANS le volume que le bâti voisin enferme, qui
  // ressort en travers de sa façade.
  // La définition est celle des audits de plan (`stairFlightCells`, `planDefects.ts`) : la MÊME trémie
  // que `auditStairwells` déclare légitime et que `auditFacade` s'interdit de compter en mur manquant.
  // Une seule vérité géométrique — cotes de marches franchissables jusqu'au plancher du dessus —, jamais
  // un seuil de taille ni un test d'encerclement.
  // Indexées par l'étage de DÉBOUCHÉ (`flightOpeningsAt`), jamais par celui de la marche : une volée
  // n'ouvre QUE vers la nappe où elle monte.
  const openings = new Map<number, ReadonlySet<string>>();
  for (const z of layerZs) openings.set(z, flightOpeningsAt(scene, z, cat));

  const claimed = new Set<string>(); // `${x},${y},${z}` déjà pris (surcharge/exclusion de N'IMPORTE quel corps)
  for (const body of bodies) {
    for (const mass of body.masses) {
      if (mass.derived) continue;
      const cells = footprintCells(mass.footprint);
      for (let z = mass.z - mass.levels + 1; z <= mass.z; z++)
        for (const key of cells) claimed.add(`${key},${z}`);
    }
    for (const [z, cells] of roofExclusionsByZ(body, cat))
      for (const key of cells) claimed.add(`${key},${z}`);
  }

  // CIEL DÉCLARÉ : une `roofExclusions` vaut pour la COLONNE, pas pour le seul étage où elle est
  // écrite. Retirer la case du seul `z` déclaré laissait la colonne se rabattre d'un cran plus bas et
  // poser une nappe DANS le volume, sous le ciel que l'auteur venait d'ouvrir. Aucune masse d'aucun
  // étage ne coiffe une case déclarée à ciel ouvert.
  const sky = new Set<string>();
  for (const body of bodies)
    for (const cells of roofExclusionsByZ(body, cat).values()) for (const key of cells) sky.add(key);

  return bodies.map((body) => {
    const overrides = body.masses.filter((mass) => !mass.derived);
    const defaults = toitureEffective(scene, body, cat);
    // BORNE d'emprise : un corps ne dérive que SUR SON PROPRE plancher (`bodyFootCells`), jamais sur
    // celui d'un voisin — `floorAt` rend le plancher de la scène ENTIÈRE, tous corps confondus.
    // Emprise vide (corps sans volume déclaré) = aucune borne : le pool partagé `claimed` reste le
    // seul arbitre, comme pour un bâtiment en cours de saisie à l'éditeur.
    const foot = bodyFootCells(body);
    const bounded = foot.size > 0;

    // COLONNE de chaque case : son sommet naturel (première case non prise en descendant depuis le
    // haut de la scène) et le nombre de niveaux qu'elle porte en dessous.
    type Column = { topZ: number; levels: number };
    const tops = new Map<string, Column>(); // "x,y" → colonne
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (bounded && !foot.has(vkey(x, y))) continue;
        if (sky.has(vkey(x, y))) continue; // ciel déclaré : la colonne entière est hors nappe
        let topZ: number | null = null;
        for (const z of layerZs) {
          if (claimed.has(`${x},${y},${z}`)) continue;
          if (floorAt(z).has(vkey(x, y))) { topZ = z; break; }
        }
        if (topZ === null) continue;
        let levels = 0;
        for (let z = topZ; z >= 0; z--) {
          if (claimed.has(`${x},${y},${z}`)) break;
          if (!floorAt(z).has(vkey(x, y))) break;
          levels++;
        }
        if (!levels) continue;
        tops.set(vkey(x, y), { topZ, levels });
      }

    // ADOPTION des colonnes OUVERTES au sommet (#1181) : une case bâtie dont le plancher s'arrête plus
    // bas que la nappe qui la borde prend le GROUPE de cette nappe — le toit passe CONTINU au-dessus
    // d'elle, à la hauteur de ce qui l'entoure, au lieu de laisser un trou de couverture ou de poser
    // une nappe basse dans le volume. Deux lectures géométriques, jamais un cas « escalier » :
    // la case est un TROU ENCLOS de la nappe (`enclosedHolesOf` — puits de lumière, cage), ou sa
    // propre colonne DÉBOUCHE sur CETTE nappe (`openings`, indexé par l'étage de débouché : ses
    // marches montent jusqu'à ce plancher-là, pas jusqu'à celui d'une tour accolée qui le dépasse).
    // Ce qui borde la nappe sans être enclos ni déboucher — une aile basse accolée — garde
    // sa propre hauteur. Le CIEL OUVERT se DÉCLARE (`roofExclusions`) : ses colonnes n'ont pas de
    // sommet du tout (`sky`), aucune adoption ne les reprend. Une case sans plancher NULLE PART (cour
    // du rez déclarée `exterior`) n'a pas de colonne, donc rien à adopter. Point fixe : chaque adoption fait monter le
    // sommet d'une case, la boucle termine sur le nombre d'étages.
    for (;;) {
      const sheets = new Map<number, Set<string>>();
      for (const [key, col] of tops)
        (sheets.get(col.topZ) ?? sheets.set(col.topZ, new Set<string>()).get(col.topZ)!).add(key);
      const holes = new Map<number, Set<string>>();
      for (const [z, sheet] of sheets) holes.set(z, enclosedHolesOf(sheet, w, h));
      const moves: [string, Column][] = [];
      for (const [key, col] of tops) {
        const [x, y] = key.split(',').map(Number);
        let best: Column | null = null;
        for (const nk of [vkey(x - 1, y), vkey(x + 1, y), vkey(x, y - 1), vkey(x, y + 1)]) {
          const nc = tops.get(nk);
          if (!nc || nc.topZ <= col.topZ) continue;
          if (floorAt(nc.topZ).has(key)) continue; // la case a SON plancher là-haut : rien d'ouvert
          const debouche = nc.topZ === col.topZ + 1 && openings.get(nc.topZ)?.has(key);
          if (!debouche && !holes.get(nc.topZ)?.has(key)) continue;
          let free = true;
          for (let z = nc.topZ - nc.levels + 1; z <= nc.topZ; z++) if (claimed.has(`${key},${z}`)) free = false;
          if (!free) continue;
          if (!best || nc.topZ > best.topZ || (nc.topZ === best.topZ && nc.levels > best.levels)) best = nc;
        }
        if (best) moves.push([key, { topZ: best.topZ, levels: best.levels }]);
      }
      if (!moves.length) break;
      for (const [key, col] of moves) tops.set(key, col);
    }

    const groups = new Map<string, Set<string>>(); // "topZ:levels" → cellules "x,y"
    for (const [key, col] of tops) {
      // Trémie qu'AUCUNE nappe ne domine (dernier étage exclu par construction, ou débouché déjà pris
      // par une surcharge) : elle ne fonde pas d'édifice à la cote de ses marches.
      if (openings.get(col.topZ + 1)?.has(key)) continue;
      const gkey = `${col.topZ}:${col.levels}`;
      const set = groups.get(gkey) ?? (groups.set(gkey, new Set<string>()).get(gkey)!);
      set.add(key);
    }

    const derived: BuildingMass[] = [];
    const spanMaxTiles = gableSpanMaxTiles(scene);
    for (const [key, cells] of groups) {
      const [topZStr, levelsStr] = key.split(':');
      const topZ = Number(topZStr);
      const levels = Number(levelsStr);
      let index = 0;
      for (const component of componentsOf4(cells)) {
        const ridge = ridgeAxisOf(component);
        const span = maxCrossSpan(component, ridge);
        derived.push({
          id: `${body.id}-auto-z${topZ}-l${levels}-${index++}`,
          z: topZ,
          footprint: rectCoverOf(component),
          levels,
          // La portée ne choisit plus un NOMBRE de toits, elle choisit une FORME : au-delà de la portée
          // de pignon, le corps garde sa nappe unique et s'abat en croupe.
          profile: defaults.profile
            ?? (span <= spanMaxTiles ? 'gable' : 'hip'),
          // La PENTE s'adapte à la portée sous la borne de comble ; une pente POSÉE par l'auteur ne
          // s'adapte jamais.
          pitchDeg: defaults.pitchDeg ?? fittedPitchDeg(
            span, sceneMetresPerTile(scene), defaults.penteReference, defaults.riseMaxStoreys,
          ),
          material: defaults.material,
          ridge,
          // `shed` : le côté d'égout bas vient de l'auteur (`RoofDefaults.eaveSide`) — la dérivation le
          // recopie, elle n'en invente aucun. Sans lui, la masse produite est signalée invalide
          // (`validateScene`) plutôt que repliée en silence sur un versant arbitraire.
          ...(defaults.profile === 'shed' && defaults.eaveSide ? { eaveSide: defaults.eaveSide } : {}),
          derived: true,
        });
        for (const cellKey of component)
          for (let z = topZ - levels + 1; z <= topZ; z++) claimed.add(`${cellKey},${z}`);
      }
    }
    return { ...body, masses: [...overrides, ...derived] };
  });
}

/** Corps d'architecture EFFECTIFS d'une scène — SOURCE UNIQUE lue au point de CONSOMMATION (#841) :
 *  l'intention (`roofDefaults`/`roofExclusions`, masses authorées) et le PLAN (zones intérieures au
 *  rez, plancher réel aux étages) sont les ENTRÉES ; les masses `derived` en sont le CALCUL, jamais un
 *  état à re-synchroniser après chaque mutation. Tout consommateur de `ArchitectureBody.masses` passe
 *  ICI : déplacer une pièce, peindre une case ou
 *  ajouter un étage fait suivre la toiture sans qu'aucune mutation n'ait à le savoir. Les masses
 *  AUTHORÉES (sans `derived`) traversent telles quelles — elles sont l'intention de l'auteur.
 *
 *  Mémoïsée par scène et catalogue, car la dérivation lit quels terrains représentent le vide. */
const derivedArchitecture = memoByRefDeps<SceneDesToits, ArchitectureBody[]>();

export function effectiveArchitecture(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): readonly ArchitectureBody[] {
  if (!scene.architecture?.length) return scene.architecture ?? [];
  return derivedArchitecture(scene, [cat], () => deriveArchitectureMasses(scene, cat));
}

/** MATÉRIALISE la dérivation DANS la scène : forme sous laquelle `buildScene` compile les masses et
 *  sous laquelle l'inspecteur les écrit. Instantané rejoué à la lecture par `effectiveArchitecture` —
 *  aucun consommateur ne s'y adosse. */
export function rederiveRoofMasses(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (!scene.architecture?.length) return scene;
  return { ...scene, architecture: deriveArchitectureMasses(scene, cat) };
}

/** Ce qu'un geste d'outil porte en plus de sa case : la couche active, la taille du pinceau, la
 *  rencontre que l'outil de rencontre complète et la fiche qu'il pose, les ids d'entité des autres scènes du projet, l'arête visée par l'outil murs, et le point
 *  visé en cases continues (défaut le centre de la case), où la palette pose un décor et que la gomme désigne. */
export type GesteDOutil = { z: number; brush: number; encId: string; encRef: string; autres: IdsDesAutresScenes; side?: CellSide; point?: Pt };
/** Ce qu'un geste rend : la scène, la sélection qu'il désigne, et la rencontre qu'il a complétée. */
export type EffetDOutil = { scene: Scene; sel?: Sel; encId?: string };

/** Applique l'outil `tool` à la case `p`, la fiche d'un personnage jugée sous `cat` (`placeEntity`) — routine unique de
 *  l'appui et du glissé. null hors de la carte,
 *  pour un outil qui n'écrit pas à la case (sélection, zone au rectangle, tracé de volée), ou quand la pose
 *  est refusée. Un décor se pose toujours, au point visé, parmi ce que la case porte déjà ; sur une entité déjà posée,
 *  les autres outils de pose la désignent sans rien écrire. */
export function appliquerOutil(scene: Scene, tool: Tool, p: Pt, geste: GesteDOutil, cat: Catalogue): EffetDOutil | null {
  if (!dansLaCarte(scene, p)) return null;
  const { z, brush } = geste;
  switch (tool.mode) {
    case 'terrain': return { scene: paintTiles(scene, p, tool.terrain, brush, z) };
    case 'hauteur': return { scene: paintHeight(scene, p, tool.metres, brush, z) };
    case 'casesDeZone': return { scene: paintEffectZone(scene, tool.zoneId, p, tool.paint) };
    case 'gomme': return { scene: eraseAt(scene, p, z, geste.point, cat) };
    case 'entite':
    case 'emplacement': {
      if (tool.mode === 'entite' && tool.kind === 'prop') {
        const out = placeEntity(scene, geste.autres, tool, p, z, geste.point, cat);
        return { scene: out.scene, sel: { type: 'entity', id: out.id } };
      }
      const existing = entityAt(scene, p, z, geste.point, cat);
      if (existing) return { scene, sel: { type: 'entity', id: existing.id } };
      const out = tool.mode === 'entite' ? placeEntity(scene, geste.autres, tool, p, z, p, cat) : placeEmplacement(scene, geste.autres, tool.trappingId, p, z, undefined, cat);
      return out && { scene: out.scene, sel: { type: 'entity', id: out.id } };
    }
    case 'entree': {
      const out = placeEntry(scene, p, z);
      return { scene: out.scene, sel: { type: 'entry', id: out.id } };
    }
    case 'rencontre': {
      const out = addEnemyMember(scene, geste.autres, geste.encId, geste.encRef, p, z, cat);
      return { scene: out.scene, sel: { type: 'entity', id: out.entityId }, encId: out.encId };
    }
    case 'arete': {
      if (!geste.side) return null;
      if (tool.paint === 'diagBack') return { scene: toggleDiagonalWall(scene, p.x, p.y, '\\', z) };
      if (tool.paint === 'diagFwd') return { scene: toggleDiagonalWall(scene, p.x, p.y, '/', z) };
      return { scene: toggleEdgeWall(scene, p.x, p.y, geste.side, z, tool.paint === 'door' ? 'door' : 'wall', tool.structure) };
    }
    case 'selection':
    case 'zone':
    case 'escalier':
      return null;
  }
}

/** Valide le rectangle `rect` tracé à l'outil `tool` sur la couche `z` : une zone (déclencheur, repos,
 *  pièce, zone d'effet) qu'il désigne, ou le terrain qu'il remplit. null pour un outil sans rectangle. */
export function validerRectangle(scene: Scene, tool: Tool, rect: RectDeCases, z: number): EffetDOutil | null {
  if (tool.mode === 'terrain') return { scene: fillTerrainRect(scene, rect, tool.terrain, z) };
  if (tool.mode !== 'zone') return null;
  if (tool.zone === 'jouable') {
    const posee = setZoneJouable(scene, rect);
    return posee === scene ? null : { scene: posee };
  }
  if (tool.zone === 'trigger') {
    const out = addTrigger(scene, rect, z);
    return { scene: out.scene, sel: { type: 'trigger', id: out.id } };
  }
  if (tool.zone === 'rest') {
    const out = addRestZone(scene, rect, z);
    return { scene: out.scene, sel: { type: 'restZone', idx: out.idx } };
  }
  const out = addEffectZone(scene, rect, z, EFFECT_ZONE_SEEDS[tool.zone]);
  return { scene: out.scene, sel: { type: 'effectZone', id: out.id } };
}

/** Les scènes d'un projet autour de la scène éditée : l'ordre du document, la première est l'entrée. */
export type ProjectScenes = { avant: Scene[]; scene: Scene; apres: Scene[] };

function versLaFin(p: ProjectScenes, scene: Scene): ProjectScenes {
  return { avant: [...p.avant, p.scene, ...p.apres], scene, apres: [] };
}

/** Ajoute une scène vide d'id `id` en fin de projet et l'édite. L'id vient de l'hôte (son entropie). */
export function addProjectScene(p: ProjectScenes, id: string, cat: Catalogue = catalogueDuProcessus()): ProjectScenes {
  return versLaFin(p, { ...emptyScene(id, undefined, undefined, cat), label: 'Nouvelle scène' });
}

/** Les sites de `scene` qui désignent l'une de ses entités : ceux des portées de la scène sur ses entités, et ceux des
 *  portées de chaque rencontre sur ses membres, que l'id de leur personnage identifie. */
function sitesDesEntites(scene: Scene, cat: Catalogue): SiteLocal[] {
  return jugerSousCatalogue(cat, () => [
    ...PORTEES_DE_LA_SCENE.filter((portee) => portee.collection === 'entities').flatMap((portee) => sitesDeLaPortee(sceneSchema, scene, portee)),
    ...scene.encounters.flatMap((rencontre, rang) => PORTEES_DE_LA_RENCONTRE.flatMap((portee) =>
      sitesDeLaPortee(encounterDefSchema, rencontre, portee).map((site) => ({ ...site, chemin: ['encounters', rang, ...site.chemin] })))),
  ]);
}

/** `scene` où chaque personnage prend un id neuf, dérivé du sien, qu'aucune entité de `scene` ni des autres scènes
 *  `autres` ne porte, et chaque site qui le désigne le suit (`sitesDesEntites`). */
function reidentifierLesPersonnages(scene: Scene, autres: IdsDesAutresScenes, cat: Catalogue): Scene {
  const pris = new Set([...autres, ...scene.entities.map((e) => e.id)]);
  const ids = new Map<string, string>();
  for (const e of scene.entities) {
    if (e.kind !== 'personnage') continue;
    const neuf = nextEntityId(e.id, pris);
    pris.add(neuf);
    ids.set(e.id, neuf);
  }
  const sites = sitesDesEntites(scene, cat);
  const renvoyee = [...ids].reduce((sc, [de, vers]) => reecritSites(sc, sites.filter((site) => site.id === de), vers), scene);
  return { ...renvoyee, entities: renvoyee.entities.map((e) => ({ ...e, id: ids.get(e.id) ?? e.id })) };
}

/** Copie la scène éditée sous l'id `id`, en fin de projet, et édite la copie, ses personnages ré-identifiés dans le projet
 *  (`reidentifierLesPersonnages`). */
export function duplicateProjectScene(p: ProjectScenes, id: string, cat: Catalogue): ProjectScenes {
  const copie = JSON.parse(JSON.stringify(p.scene)) as Scene;
  const encounters = copie.encounters.map((r) => sansDesignationDuNavire(r));
  const projet = versLaFin(p, { ...copie, id, label: `${p.scene.label || p.scene.id} (copie)`, encounters });
  return { ...projet, scene: reidentifierLesPersonnages(projet.scene, idsDesAutresScenes(projet), cat) };
}

/** Retire la scène éditée et édite sa suivante, sinon sa précédente. null pour la seule scène du projet. */
export function deleteProjectScene(p: ProjectScenes): ProjectScenes | null {
  if (p.apres.length > 0) return { avant: p.avant, scene: p.apres[0], apres: p.apres.slice(1) };
  if (p.avant.length > 0) return { avant: p.avant.slice(0, -1), scene: p.avant[p.avant.length - 1], apres: [] };
  return null;
}

/** Édite la scène `id` du projet, à sa place dans l'ordre du document. null si `id` est la scène éditée
 *  ou n'est pas au projet. */
export function switchProjectScene(p: ProjectScenes, id: string): ProjectScenes | null {
  if (id === p.scene.id) return null;
  const toutes = [...p.avant, p.scene, ...p.apres];
  const i = toutes.findIndex((s) => s.id === id);
  return i < 0 ? null : { avant: toutes.slice(0, i), scene: toutes[i], apres: toutes.slice(i + 1) };
}
