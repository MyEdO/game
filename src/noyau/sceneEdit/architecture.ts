import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import type {
  Scene,
  ArchitectureBody,
  ArchitectureEdgeRef,
  ArchitecturePart,
  ArchitectureStorey,
  FacadeFeature,
  FacadeSection,
  BuildingMass,
  RoofDefaults,
} from '../monde/scene';
import { nextEntityId } from '../../lib/entityId';
import { PENTE_TOIT_DEG } from '../../data/schemas/grammaire/bati';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { champs } from './porteurs';
import { rederiveRoofMasses, poseToitureDeCorps, boundedRect, toitureEffective } from './toitures';
import { addLayer } from './terrain';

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
    ...(patch.niveaux !== undefined ? { niveaux: Math.max(1, Math.round(patch.niveaux) || 1) } : {}),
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
 *  vérifié par `validateArchitectureResiduals` (`noyau/validationDuDessin.ts`). L'auteur redimensionne ensuite ce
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
    niveaux: 1,
    // Le PROFIL est le geste : une masse posée à la main est un pignon jusqu'à ce que l'auteur en
    // change, tandis que matière et pente viennent de la toiture EFFECTIVE du corps (#1715).
    profilDuToit: 'gable',
    pitchDeg: toiture.penteReference,
    material: toiture.material,
  };
  return { scene: updateArchitectureBody(scene, bodyId, (candidate) => ({ ...candidate, masses: [...candidate.masses, mass] })), id };
}
