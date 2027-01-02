/**
 * LECTURES de l'édition de scène — outil actif, calques, sélection, picking, emprise du pinceau et formulaire tiré
 * du schéma de chaque porteur (`formulaireDe`). PURES,
 * Node-safe, sans import d'hôte : tout hôte qui embarque le noyau désigne par elles ce qu'il édite.
 * Les ÉCRIVAINS vivent dans `./sceneEdit` ; les deux modules sont dans `AUTHOR_PATH`, de
 * `scripts/guards/lib/editabiliteDesChamps.mjs`.
 */
import type { RectDeCases } from '../data/schemas/grammaire/valeurs/plan';
import {
  type Dialogue,
  type DialogueChoice,
  type DialogueNode,
  type EncounterDef,
  type Emprise,
  type FaceDArete,
  type Scene,
  type SceneEffectZone,
  type SceneEntity,
  type Trigger,
  type WallSeg,
  type WallSide,
  type ZoneArea,
  type CellSide,
  canonEdge,
  porteAuteur,
} from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { empriseSchema, pontonLibreSchema } from '../data/schemas/grammaire/bati';
import { GENRES_DU_TERRAIN, LISTES_DU_TERRAIN, TRACES_DU_TERRAIN } from '../data/schemas/grammaire/terrain';
import { sceneEntitySchema, sceneSchema, type Terrain } from '../data/schemas/defs-scenes/scene';
import { faceDAreteSchema } from '../data/schemas/grammaire/arete';
import { worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { type PoseDeCarte, type TraceDeCarte, type ZoneDeCarte } from '../data/schemas/grammaire/decor';
import { repereDIdentiteSchema, valeurDIdentiteSchema } from '../data/schemas/grammaire/campagne';
import {
  etatNarratifSchema,
  formeDEtatSchema,
  narratifSchema,
  valeurDEtatSchema,
  type EcartDeFiche,
  type EtatNarratif,
  type NarratifBlock,
  type PresetPnj,
} from '../data/schemas/defs-scenes/narratif';
import { identiteDe, libelleDeLigne } from './narratifEdit';
import {
  IDENTITE,
  REPERES,
  VALEURS_D_ETAT,
  idFrais,
  identiteNeuve,
  lignesNeuves,
  repereNeuf,
  type Identite,
  type RegistreCreable,
} from '../data/schemas/defs-scenes/ecritures-du-narratif';
import { FORMES_D_ETAT, valeursDeclarees } from '../data/schemas/defs-scenes/formes-d-etat';
import { memoByRefDeps } from './monde/sceneMemo';
import { idsDe } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { champsDeclares, formeAuPoint, type ChoixDuContexte } from './codex/editFields';
import { valeurNeuveDe } from './valeursNeuves';
import { optionsDuNoeud } from '../data/schemas/grammaire/meta';
import { isDoorEdgeStructure, isWallEdgeStructure } from '../engine/structures';
import type { Combatant, StructureData } from '../engine/types';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { ficheDuPersonnage } from './monde/sceneNpc';
import { t } from '../i18n';
import { mergeCreatureProfile, objetDuNarratif, objetInstanciableDuNarratif, presetDuNarratif } from './monde/resolveursDuNarratif';
import { emptyWorldMap, lieuDeLaScene, type MapPlace, type MapRoute, type PlaceService, type Region, type WorldMap } from './worldMap';
import { type ProjectDoc } from './documentDeProjet';
import type { Warning } from './validateScene/avis';
import { garanti } from '../lib/garanti';
import { apparencesChoisissablesDObjet, objetsAApparenceChoisie } from '../data/schemas/catalogue/apparences';
import { armesDEntite } from './equipementDessine';
import { CAP_IDENTITE_PROP, capDecorAdmis } from '../data/schemas/props.types';
import { DIR8_ORDER, estCardinal, type Dir8 } from '../geometry/dir8';
import { entitesEnCaseEtage } from './monde/decorIndex';
import { actionNeuve } from './monde/usable';
import { nextEntityId } from '../lib/entityId';
import { type SourceDeLEdition } from './edition/adresseDeProse';
import { ancreDuDecor } from './monde/footprint';
import { portePar } from './monde/poseDuDecor';
import { aretesA } from './monde/wallIndex';
import type { Pt } from './sceneEdit/toitures';
import type { EffectZoneSeed } from './sceneEdit/zonesDEffet';
import { type CheminsOfferts, type Segment } from './edition/formulaire';
import { choixDuBatiment } from './edition/formulaireDeBatiment';
import { collectionDuCatalogue, entreeDe, libelleDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { validateDocument, type Faute } from '../data/schemas/validate';
import { estUnNavireAPonts, rectangleDesPonts, refusDePoseDesPonts } from '../data/schemas/catalogue/poseDesPonts';
import { sourceDeLaGraine } from './rollSeam';
import { uniqueSlugId } from '../data/schemas/slug';
import { sortesABatir } from '../engine/constructions';

/** Outil actif (rail de la Palette). `ref` permet la pose DIRECTE d'un décor ou d'une fiche précise.
 *  L'outil d'ENTITÉ est SCINDÉ par `kind` (#877, #1882) : un décor NOMME son type au catalogue, un
 *  personnage NOMME sa fiche au bestiaire — `ref` y est REQUISE à la pose, comme au schéma de scène (`PORTEURS_DU_TYPE`),
 *  `null` sous un catalogue sans fiche, où la pose lève — et le départ des héros n'a rien à référencer. */
export type Tool =
  | { mode: 'selection' }
  | { mode: 'terrain'; terrain: Terrain }
  | { mode: 'entite'; kind: 'prop'; ref: string }
  | { mode: 'entite'; kind: 'personnage'; ref: string | null }
  | { mode: 'entite'; kind: 'heroStart' }
  | { mode: 'zone'; zone: ZoneVariant }
  // EMPRISE d'une zone d'effet au PINCEAU (`SceneEffectZone.tiles`) : `zoneId` = id STABLE de la zone
  // peinte, `paint` le sens du geste — l'appui et le glissé ajoutent (ou retirent) des cases, comme le
  // pinceau de terrain pose son terrain. Corriger une pièce qui déborde se fait SUR la carte.
  | { mode: 'casesDeZone'; zoneId: string; paint: 'add' | 'remove' }
  | { mode: 'entree' }
  | { mode: 'rencontre' }
  // `structure` (id de `structures.json`) = le MATÉRIAU porté par l'outil, mémorisé entre les poses
  // (comme un outil de peinture porte sa couleur) — plus besoin de repasser par l'inspecteur (#830).
  | { mode: 'arete'; paint: WallPaint; structure?: string }
  // Hauteur métrique d'une surface (porteuse : marchabilité/combat/chute, cf. `relief.ts`). On peint des
  // MÈTRES ; la traversée verticale s'auto-dérive du delta de hauteur (`surfaceLink`), sans escalier.
  | { mode: 'hauteur'; metres: number }
  // VOLÉE d'escalier : file de cases dont les cotes montent par crans franchissables jusqu'au plancher
  // de l'étage `toZ` (invariant PARTAGÉ avec le compilateur ASCII — `noyau/stairFlight.ts`). L'outil ne
  // pose AUCUN décor : une volée est du relief, la traversée s'en dérive comme pour toute surface.
  | { mode: 'escalier'; toZ: number }
  // Emplacement de siège : pose une SceneEntity portant un poste d'artillerie (`engin.id` = engin du
  // catalogue `siege-engines.json`). Le créneau (arc) et l'équipage s'éditent ensuite dans l'inspecteur.
  | { mode: 'emplacement'; trappingId: string }
  | { mode: 'gomme' };

/** Variantes de l'outil ZONE (rail « zone » de la Palette), la pièce d'abord. `room` et `effect` produisent toutes
 *  deux une `SceneEffectZone` ; ce qui les distingue est leur GRAINE ci-dessous, pas le créateur. `jouable` pose le
 *  rectangle où se joue la scène (`Scene.zoneJouable`, `setZoneJouable`). */
export const ZONE_VARIANTS = ['room', 'trigger', 'rest', 'effect', 'jouable'] as const;
export type ZoneVariant = (typeof ZONE_VARIANTS)[number];

/** Ce que chaque variante de zone d'effet DONNE à la zone qu'elle dessine — déclaré ICI, à côté du
 *  choix de la variante, et passé tel quel à `addEffectZone`. La PIÈCE naît nue : un intérieur, un nom
 *  à renommer, aucune mécanique (`isDescriptiveZone`). */
export const EFFECT_ZONE_SEEDS: Record<'room' | 'effect', EffectZoneSeed> = {
  room: { label: 'Pièce', presentation: 'interior' },
  effect: { label: 'Piège', onCross: [{ op: 'wounds', amount: 5, ignoreTB: false, ignoreAP: true }] },
};

/** Sous-mode de l'outil MURS : cloison pleine, porte (arête franchissable), ou diagonale en travers. */
export type WallPaint = 'wall' | 'door' | 'diagBack' | 'diagFwd';

/** Les faces d'où se découvre une porte secrète, `[valeur, libellé]` (`faceDAreteSchema`, EDO 51 l.106). */
export const FACES_D_ARETE = optionsDuNoeud(faceDAreteSchema) as [FaceDArete, string][];

/** Les apparences à parapet qu'une façade couronnée peut porter sous `cat` (`cretesDesFacades`). */
export function apparencesCrenelables(cat: Catalogue = catalogueDuProcessus()) {
  const admises = idsDe('apparenceCrenelee', cat);
  return (cat['structureAppearance.json'] ?? []).filter((apparence) => admises.has(apparence.id));
}

/** Les structures que l'outil murs pose au sous-mode `paint` : un mur sur une cloison, une fermeture sur une porte,
 *  aucune sur une diagonale (#830). */
export function structuresDeLArete(paint: WallPaint, cat: Catalogue = catalogueDuProcessus()): StructureData[] {
  const structures = collectionDuCatalogue('structures', cat);
  if (paint === 'wall') return structures.filter(isWallEdgeStructure);
  return paint === 'door' ? structures.filter(isDoorEdgeStructure) : [];
}

/** Calques masquables du canvas (masquer débloque le clic sur ce qu'il y a dessous). `zones` porte
 *  TOUTE zone d'effet, descriptive (nom de pièce) comme mécanique (piège/barrière) — une zone qui
 *  reçoit un effet ne change pas de calque, donc ne disparaît pas. Ce qui distingue les deux natures
 *  est leur ENCRE (`zoneInk`, EditorCanvas) : la pièce n'a qu'un liseré, le piège porte l'aplat. */
export type Layers = { triggers: boolean; spawns: boolean; roofs: boolean; entries: boolean; rest: boolean; zones: boolean };

/** Les types de sélection qui désignent un élément du projet par son seul identifiant : de la scène, un lieu et une
 *  route de la carte du monde, une entrée d'un registre créable du narratif (`RegistreCreable`), sous sa clé, ou un
 *  écart. */
export type TypeDeSelParId = 'entity' | 'trigger' | 'entry' | 'effectZone' | 'dialogue' | 'encounter' | 'place' | 'route' | 'pose' | 'etendue' | 'trace' | 'region' | RegistreCreable | 'ecart';

/** Sélection unifiée — une seule chose sélectionnée à la fois, sur la carte comme dans les panneaux. */
export type Sel =
  | null
  | { type: TypeDeSelParId; id: string }
  | { type: 'restZone'; idx: number }
  | { type: 'architectureBody'; id: string }
  | { type: 'architectureStorey'; bodyId: string; id: string }
  | { type: 'architecturePart'; bodyId: string; storeyId: string; id: string }
  | { type: 'facadeSection'; bodyId: string; id: string }
  | { type: 'roofSection'; bodyId: string; id: string }
  // Arête de mur (cloison/porte) désignée par sa forme CANONIQUE (case + N|E + couche) — éditable dans
  // l'inspecteur (type, structure destructible). Posée par l'outil murs, sélectionnée à l'outil ↖.
  | { type: 'wall'; x: number; y: number; side: WallSide; z: number };

/** Rectangle englobant l'aire d'une zone d'effet (disque → sa boîte). */
export function effectZoneRect(area: ZoneArea): RectDeCases {
  if (area.kind === 'disc') return { x: area.cx - area.radius, y: area.cy - area.radius, w: area.radius * 2 + 1, h: area.radius * 2 + 1 };
  return { x: area.x, y: area.y, w: area.w, h: area.h };
}

/** Aire de forme `kind` occupant la boîte `r` : un disque prend le centre de la boîte et le rayon qui
 *  y tient (côté impair → boîte exacte). Conversion RÉVERSIBLE d'un aller-retour rect→disc→rect sur
 *  une boîte carrée impaire ; l'auteur reste maître du rayon exact par le champ dédié. */
export function effectZoneArea(kind: ZoneArea['kind'], r: RectDeCases): ZoneArea {
  if (kind === 'rect') return { kind: 'rect', ...r };
  const radius = Math.max(0, Math.floor((Math.max(r.w, r.h) - 1) / 2));
  return { kind: 'disc', cx: r.x + Math.floor(r.w / 2), cy: r.y + Math.floor(r.h / 2), radius };
}

/** La cote de l'étage qu'on ajoute au-dessus du plan (`addLayer`) : un cran au-dessus de la plus haute couche, le rez
 *  (0) sur un plan sans couche. */
export const etageSuivant = (scene: Pick<Scene, 'layers'>): number => scene.layers.reduce((z, l) => Math.max(z, l.z + 1), 0);

/** La case `p` est-elle sur la carte ? La garde de bornes de tout geste à la case. */
export function dansLaCarte(scene: Scene, p: Pt): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < scene.dimensions.w && p.y < scene.dimensions.h;
}

/** Entité posée à `p` sur la couche `z` (défaut 0) — prédicat UNIQUE de picking/gomme/collision
 *  d'entités. Source unique remplaçant les comparaisons dupliquées `pos.x===p.x && pos.y===p.y`
 *  qui omettaient le filtre de couche (#835 FU-3) : `hitAt`/`eraseAt`/`addEnemyMember` et la pose
 *  directe (`entity`/`emplacement`) le partagent tous.
 *
 *  Les candidates sont les entités ANCRÉES sur la case et les décors dont l'EMPREINTE la couvre
 *  (`noyau/monde/decorIndex.ts`, la même lecture que le picking du jeu) : sans la seconde vue, la seconde case d'une
 *  table 2×1 ne se sélectionnait, ne s'effaçait et ne se déplaçait pas, et un clic y posait une entité DANS le meuble.
 *  Plusieurs choses tiennent dans une case (un coffre calé contre un mur et un tonneau dans le coin, une lettre sur la
 *  table) : celle dont l'ANCRE est la plus proche du point visé `point` (cases continues, défaut le centre de la case)
 *  se désigne, et à égalité celle qui est posée sur l'autre. Un corps debout sur une case d'empreinte se désigne donc
 *  lui-même, pas le meuble sous ses pieds. */
export function entityAt(scene: Scene, p: Pt, z = 0, point: Pt = p, cat: Catalogue = catalogueDuProcessus()): SceneEntity | undefined {
  const mpt = sceneMetresPerTile(scene);
  const candidates = [...entitesEnCaseEtage(scene, p.x, p.y, z, cat)];
  const ecart = (e: SceneEntity) => {
    const a = e.kind === 'prop' ? ancreDuDecor(e, mpt, cat) : e.pos;
    return Math.hypot(a.x - point.x, a.y - point.y);
  };
  const porte = (a: SceneEntity, b: SceneEntity) => (portePar(scene, a, b.id) ? -1 : portePar(scene, b, a.id) ? 1 : 0);
  return candidates.sort((a, b) => ecart(a) - ecart(b) || porte(a, b))[0];
}

/** État d'une arête : 'none' | 'wall' (pleine) | 'door' (franchissable), sur l'étage `z`. */
export function edgeWallState(scene: Scene, x: number, y: number, side: CellSide, z = 0): 'none' | 'wall' | 'door' {
  const e = canonEdge(x, y, side);
  const w = aretesA(scene, e.x, e.y, e.side, z)[0];
  return !w ? 'none' : porteAuteur(w) ? 'door' : 'wall';
}

/** EMPRISE du pinceau : le carré de côté `taille` centré sur `p`, rogné à la carte ; vide si `p` est hors
 *  carte. Source UNIQUE des peintres de case (`paintTiles`, `paintHeight`) et de
 *  l'aperçu du trait du canevas. */
export function empriseDuPinceau(dimensions: { w: number; h: number }, p: Pt, taille: number): Pt[] {
  const { w, h } = dimensions;
  if (p.x < 0 || p.y < 0 || p.x >= w || p.y >= h) return [];
  const r = Math.floor((taille - 1) / 2);
  const cases: Pt[] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const x = p.x + dx, y = p.y + dy;
      if (x >= 0 && y >= 0 && x < w && y < h) cases.push({ x, y });
    }
  return cases;
}

const inRect = (p: Pt, r: RectDeCases) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** Deux sélections désignent-elles le même élément ? */
export function sameSel(a: Sel, b: Sel): boolean {
  if (!a || !b || a.type !== b.type) return a === b;
  if (a.type === 'restZone' && b.type === 'restZone') return a.idx === b.idx;
  if (a.type === 'wall' && b.type === 'wall') return a.x === b.x && a.y === b.y && a.side === b.side && a.z === b.z;
  if (a.type === 'architecturePart' && b.type === 'architecturePart') return a.bodyId === b.bodyId && a.storeyId === b.storeyId && a.id === b.id;
  if (a.type === 'architectureBody' && b.type === 'architectureBody') return a.id === b.id;
  if (a.type === 'architectureStorey' && b.type === 'architectureStorey') return a.bodyId === b.bodyId && a.id === b.id;
  if ((a.type === 'facadeSection' && b.type === 'facadeSection') || (a.type === 'roofSection' && b.type === 'roofSection')) return a.bodyId === b.bodyId && a.id === b.id;
  return (a as { id: string }).id === (b as { id: string }).id;
}

/** Élément occupant la case p — priorité entité > entrée > trigger > zone repos > toit.
 *  Les calques masqués sont ignorés (cliquer « à travers »). Le calque `spawns` masque les entités
 *  de COMBAT cachées (embusqueurs) : on ne peut alors cliquer que les PNJ visibles. `activeBodyId` (mode
 *  Architecture, #841 FU-C) : un clic qui ne touche aucune feuille désigne le CONTENEUR actif — l'étage
 *  à `currentLayer` s'il existe, sinon le corps lui-même (seul moyen de sélectionner/supprimer un corps
 *  ou un étage encore sans partie/masse/façade au clic). Jamais hors mode architecture (undefined). */
export function hitAt(scene: Scene, p: Pt, layers: Layers, currentLayer = 0, activeBodyId: string | undefined = undefined, point: Pt = p, cat: Catalogue = catalogueDuProcessus()): Sel {
  // `entityAt` = prédicat UNIQUE position×couche (#835 FU-3) : une entité d'une AUTRE couche ne
  // masque plus le picking des couches d'annotation/toit sous-jacentes.
  const ent = entityAt(scene, p, currentLayer, point, cat);
  if (ent && (layers.spawns || !ent.combat?.hiddenUntilCombat)) return { type: 'entity', id: ent.id };
  if (layers.entries)
    for (const [name, pos] of Object.entries(scene.entryPoints ?? {}))
      if (pos.x === p.x && pos.y === p.y && (pos.z ?? 0) === currentLayer) return { type: 'entry', id: name };
  if (layers.triggers) {
    const t = scene.triggers.find((t) => (t.rect.z ?? 0) === currentLayer && inRect(p, t.rect));
    if (t) return { type: 'trigger', id: t.id };
  }
  if (layers.rest) {
    const zi = (scene.restZones ?? []).findIndex((z) => (z.rect.z ?? 0) === currentLayer && inRect(p, z.rect));
    if (zi >= 0) return { type: 'restZone', idx: zi };
  }
  if (layers.zones) {
    const ez = scene.effectZones?.find((z) => (z.z ?? 0) === currentLayer && inRect(p, effectZoneRect(z.area)));
    if (ez) return { type: 'effectZone', id: ez.id };
  }
  if (layers.roofs) {
    for (const body of scene.architecture ?? []) {
      for (const storey of body.storeys) {
        if (storey.z !== currentLayer) continue;
        const part = storey.parts.find((candidate) => inRect(p, candidate.foot));
        if (part) return { type: 'architecturePart', bodyId: body.id, storeyId: storey.id, id: part.id };
      }
      // Seule une masse AUTHORÉE est une cible d'édition : une masse `derived` est le CALCUL de
      // `deriveArchitectureMasses` depuis le plan et `roofDefaults` — toute retouche y serait jetée
      // à la re-dérivation suivante. Son fait s'édite sur le CORPS (fold « Toiture du corps »).
      const mass = body.masses.find((candidate) => !candidate.derived && candidate.z === currentLayer && candidate.footprint.some((part) => inRect(p, part)));
      if (mass) return { type: 'roofSection', bodyId: body.id, id: mass.id };
    }
  }
  if (activeBodyId) {
    const body = scene.architecture?.find((candidate) => candidate.id === activeBodyId);
    if (body) {
      const storey = body.storeys.find((candidate) => candidate.z === currentLayer);
      return storey ? { type: 'architectureStorey', bodyId: body.id, id: storey.id } : { type: 'architectureBody', id: body.id };
    }
  }
  return null;
}

/** Rectangle occupé par la sélection (poignée de resize, surlignage) — null si la sélection est ponctuelle. */
export function selRect(scene: Scene, sel: Sel): RectDeCases | null {
  if (sel?.type === 'trigger') return scene.triggers.find((t) => t.id === sel.id)?.rect ?? null;
  if (sel?.type === 'restZone') return scene.restZones?.[sel.idx]?.rect ?? null;
  if (sel?.type === 'effectZone') { const z = scene.effectZones?.find((ez) => ez.id === sel.id); return z ? effectZoneRect(z.area) : null; }
  if (sel?.type === 'architecturePart') return scene.architecture?.find((body) => body.id === sel.bodyId)?.storeys.find((storey) => storey.id === sel.storeyId)?.parts.find((part) => part.id === sel.id)?.foot ?? null;
  if (sel?.type === 'roofSection') {
    const parts = scene.architecture?.find((body) => body.id === sel.bodyId)?.masses.find((mass) => mass.id === sel.id)?.footprint;
    if (!parts?.length) return null;
    const x = Math.min(...parts.map((part) => part.x));
    const y = Math.min(...parts.map((part) => part.y));
    const maxX = Math.max(...parts.map((part) => part.x + part.w));
    const maxY = Math.max(...parts.map((part) => part.y + part.h));
    return { x, y, w: maxX - x, h: maxY - y };
  }
  return null;
}

/** COUCHE sur laquelle vit la sélection — source UNIQUE pour tout ce qui doit se poser à sa hauteur
 *  (poignée de redimensionnement, libellé de couche de l'inspecteur, synchronisation de la couche
 *  active). Chaque famille lit SON porteur de `z` — rect pour trigger/zone repos, champ `z` pour
 *  entité/zone d'effet/point d'entrée/étage/masse ; sans cette primitive chaque site redevine, et
 *  redevine faux (une poignée au sol pour une zone d'étage). */
export function selZ(scene: Scene, sel: Sel): number {
  if (!sel) return 0;
  if (sel.type === 'wall') return sel.z;
  if (sel.type === 'entity') return scene.entities.find((e) => e.id === sel.id)?.z ?? 0;
  if (sel.type === 'entry') return scene.entryPoints?.[sel.id]?.z ?? 0;
  if (sel.type === 'trigger') return scene.triggers.find((t) => t.id === sel.id)?.rect.z ?? 0;
  if (sel.type === 'restZone') return scene.restZones?.[sel.idx]?.rect.z ?? 0;
  if (sel.type === 'effectZone') return scene.effectZones?.find((z) => z.id === sel.id)?.z ?? 0;
  if (sel.type === 'architectureStorey')
    return scene.architecture?.find((b) => b.id === sel.bodyId)?.storeys.find((s) => s.id === sel.id)?.z ?? 0;
  if (sel.type === 'architecturePart')
    return scene.architecture?.find((b) => b.id === sel.bodyId)?.storeys.find((s) => s.id === sel.storeyId)?.z ?? 0;
  if (sel.type === 'roofSection')
    return scene.architecture?.find((b) => b.id === sel.bodyId)?.masses?.find((m) => m.id === sel.id)?.z ?? 0;
  return 0;
}

/** La case de la poignée de redimensionnement de la sélection `sel` de `scene` sur la couche `z` : le coin SE de son
 *  rectangle (`selRect`), `null` pour une sélection ponctuelle, d'une autre couche (`selZ`), ou pour une masse de toit de
 *  plusieurs parties, que `resizeSel` ne redimensionne pas (#837). */
export function poigneeDeLaSelection(scene: Scene, sel: Sel, z: number): Pt | null {
  const r = selRect(scene, sel);
  const masse = sel?.type === 'roofSection' ? scene.architecture?.find((b) => b.id === sel.bodyId)?.masses.find((m) => m.id === sel.id) : undefined;
  return r && selZ(scene, sel) === z && !(masse && masse.footprint.length > 1) ? { x: r.x + r.w - 1, y: r.y + r.h - 1 } : null;
}

/** Position d'ancrage de la sélection (coin NW pour les rects) — cible des flèches de nudge. */
export function selPos(scene: Scene, sel: Sel): Pt | null {
  if (sel?.type === 'entity') return scene.entities.find((e) => e.id === sel.id)?.pos ?? null;
  if (sel?.type === 'entry') return scene.entryPoints?.[sel.id] ?? null;
  const r = selRect(scene, sel);
  return r ? { x: r.x, y: r.y } : null;
}

/** Arête la plus proche du centre de la case, depuis l'offset (ox,oy) ∈ [-0.5,0.5] du pointeur. */
export function nearestEdge(ox: number, oy: number): CellSide {
  const d: Record<CellSide, number> = { N: 0.5 + oy, S: 0.5 - oy, O: 0.5 + ox, E: 0.5 - ox };
  return (['N', 'E', 'S', 'O'] as CellSide[]).reduce((a, b) => (d[b] < d[a] ? b : a));
}

/** Seuil de proximité (fraction de case) en deçà duquel l'outil ↖ SÉLECTIONNE une arête-mur plutôt que la
 *  tuile sous le curseur (au-delà = clic « plein centre » → picking de tuile). */
const EDGE_PICK = 0.33;

/** L'arête canonique la plus proche du point FRACTIONNAIRE (fx,fy), à portée du pointeur (`EDGE_PICK`) ; `null` au-delà. */
function areteSousLePoint(fx: number, fy: number): ReturnType<typeof canonEdge> | null {
  const px = Math.round(fx), py = Math.round(fy);
  const ox = fx - px, oy = fy - py;
  const side = nearestEdge(ox, oy);
  const dist: Record<CellSide, number> = { N: 0.5 + oy, S: 0.5 - oy, O: 0.5 + ox, E: 0.5 - ox };
  if (dist[side] > EDGE_PICK) return null;
  return canonEdge(px, py, side);
}

/** Arête-mur SÉLECTIONNABLE sous le point FRACTIONNAIRE (fx,fy) au niveau z : l'arête cardinale la plus
 *  proche du centre SI elle porte un segment ET que le pointeur en est assez près ; sinon null (l'appelant
 *  retombe alors sur `hitAt`). Diagonales exclues (purement visuelles, non porteuses de structure). */
export function pickWallEdge(scene: Scene, fx: number, fy: number, z: number): { x: number; y: number; side: 'N' | 'E' } | null {
  const e = areteSousLePoint(fx, fy);
  return !e || edgeWallState(scene, e.x, e.y, e.side, z) === 'none' ? null : e;
}

/** Le libellé de la structure `id` du catalogue, `undefined` sans structure. */
export const libelleDeStructure = (id: string | undefined, cat: Catalogue = catalogueDuProcessus()): string | undefined => entreeDe('structures', id, cat)?.label;

/** L'entité que la sélection `sel` désigne, `undefined` hors d'une entité sélectionnée. */
export function entiteDeLaSelection(scene: Scene, sel: Sel): SceneEntity | undefined {
  return sel?.type === 'entity' ? scene.entities.find((e) => e.id === sel.id) : undefined;
}

/** Les fautes retenues par entité et par catalogue (`fautesDeLEntite`, #6574). */
const fautesRetenues = memoByRefDeps<object, readonly Faute[]>();

/** Les fautes de l'entité `ent` sous son schéma (`sceneEntitySchema`, ids jugés sous `cat`), chacune à son chemin
 *  (`validateDocument`) ; aucune pour une entité admise. */
export function fautesDeLEntite(ent: unknown, cat: Catalogue): readonly Faute[] {
  const fautes = (): readonly Faute[] => validateDocument(sceneEntitySchema, ent, cat) ?? [];
  return typeof ent === 'object' && ent !== null ? fautesRetenues(ent, [cat], fautes) : fautes();
}

/** La fiche du personnage `ent` (`ficheDuPersonnage`) avec le narratif du projet, s'il est sans faute
 *  (`fautesDeLEntite`) : un brouillon du formulaire peut ne pas l'être, il ne se vérifie qu'à l'enregistrement et à
 *  l'essai. */
export const ficheEditee = (ent: SceneEntity, narratif: NarratifBlock, cat: Catalogue): Combatant | undefined =>
  fautesDeLEntite(ent, cat).length
    ? undefined
    : ficheDuPersonnage(ent, presetDuNarratif(narratif), sourceDeLaGraine, objetInstanciableDuNarratif(narratif, cat), cat);

/** Le cap de l'entité `ent` : le sien, sinon le cap d'identité (`CAP_IDENTITE_PROP`). */
const capDeLEntite = (ent: SceneEntity): Dir8 => ent.facing ?? CAP_IDENTITE_PROP;

/** Le rayon proposé par l'éditeur à l'allumage, en mètres. */
export const lumiereAllumee = (ent: SceneEntity, cat: Catalogue) => ({
  ...ent.light, radiusM: ent.light?.radiusM ?? entreeDe('props', ent.decor?.id, cat)?.light?.radiusM ?? 6,
});

/** Les caps que l'entité `ent` peut prendre, dans l'ordre horaire (`DIR8_ORDER`) : ceux que son type admet, les
 *  cardinaux seuls pour un décor volumique (`capDecorAdmis`) ou un navire à ponts (`estUnNavireAPonts`). */
export function capsOfferts(ent: SceneEntity, cat: Catalogue): Dir8[] {
  if (ent.kind === 'personnage' && estUnNavireAPonts(ent.vehicule?.id, cat)) return DIR8_ORDER.filter(estCardinal);
  const decor = ent.decor?.id;
  const volumique = decor !== undefined && porteLeMarqueur('prop', 'volume', decor, cat);
  return DIR8_ORDER.filter((cap) => capDecorAdmis(volumique, cap));
}

/** Les caps de l'entité `ent` de `scene` à l'inspecteur (`capsOfferts`), chacun avec le refus, sous `cat`, de ses ponts
 *  posés à ce cap (`refusDePoseDesPonts`, `null` : admis) ; et le cap qu'elle tient : celui de ses ponts posés
 *  (`rectangleDesPonts`), sinon le sien (`capDeLEntite`). */
export function capsDeLaPose(scene: Scene, ent: SceneEntity, cat: Catalogue): { readonly tenu: Dir8; readonly caps: readonly { readonly cap: Dir8; readonly refus: string | null }[] } {
  return {
    tenu: rectangleDesPonts(scene, ent, cat)?.cap ?? capDeLEntite(ent),
    caps: capsOfferts(ent, cat).map((cap) => ({ cap, refus: refusDePoseDesPonts(scene, { ...ent, facing: cap }, cat) ?? null })),
  };
}

/** Une créature est une fiche de personnage si elle a des Blessures (`char.B`, #1882). */
const estUneFiche = (c: EntreeDuDataset<'creatures'>): boolean => typeof c.char.B === 'number';

/** Les fiches qu'un personnage posé peut nommer sous `cat` (`estUneFiche`) : les créatures de son bestiaire, les profils
 *  standard de ses espèces (`LDB 77 l.7`, `profilsStandardDe`) en tête. */
export function fichesDePersonnage(cat: Catalogue): EntreeDuDataset<'creatures'>[] {
  const standard = new Set(profilsStandardDe(collectionDuCatalogue('species', cat)));
  const fiches = collectionDuCatalogue('creatures', cat).filter(estUneFiche);
  return [...fiches.filter((c) => standard.has(c.id)), ...fiches.filter((c) => !standard.has(c.id))];
}

/** La fiche de personnage `id` de `cat` (`estUneFiche`), `undefined` si `cat` n'en porte pas. */
export function ficheDePersonnage(id: string | undefined, cat: Catalogue): EntreeDuDataset<'creatures'> | undefined {
  const creature = entreeDe('creatures', id, cat);
  return creature && estUneFiche(creature) ? creature : undefined;
}

/** Le segment de l'arête que la sélection `sel` désigne, `undefined` hors d'une arête sélectionnée. */
export function segmentDeLaSelection(scene: Scene, sel: Sel): WallSeg | undefined {
  return sel?.type === 'wall' ? aretesA(scene, sel.x, sel.y, sel.side, sel.z)[0] : undefined;
}

export function pickArchitectureEdge(scene: Scene, fx: number, fy: number, z: number): Extract<Sel, { type: 'facadeSection' }> | null {
  const edge = areteSousLePoint(fx, fy);
  if (!edge) return null;
  for (const body of scene.architecture ?? []) {
    const facade = body.facades.find((section) => section.z === z && section.edges.some((candidate) => candidate.x === edge.x && candidate.y === edge.y && candidate.side === edge.side && (candidate.z ?? section.z) === z));
    if (facade) return { type: 'facadeSection', bodyId: body.id, id: facade.id };
  }
  return null;
}

/** L'outil d'ENTITÉ seul — ce que `placeEntity` demande, dérivé de `Tool` pour qu'aucun site ne
 *  redise sa forme (la palette le construit, le canevas le transmet, la pose le consomme). */
export type EntityTool = Extract<Tool, { mode: 'entite' }>;

/** La donnée d'une entrée de chaque registre créable du narratif (`RegistreCreable`), sous sa clé. */
type DonneeDesRegistres = { [R in RegistreCreable]: NarratifBlock[R][number] };

/** La donnée du porteur de chaque sorte de formulaire tiré du schéma : une entrée de chaque registre créable du narratif
 *  (`DonneeDesRegistres`), un écart et le narratif compris. */
export interface DonneeDuPorteur extends DonneeDesRegistres { zone: SceneEffectZone; declencheur: Trigger; entite: SceneEntity; dialogue: Dialogue; rencontre: EncounterDef; scene: Scene; lieu: MapPlace; route: MapRoute; pose: PoseDeCarte; etendue: ZoneDeCarte; trace: TraceDeCarte; region: Region; carte: WorldMap; ecart: EcartDeFiche; narratif: NarratifBlock }

/** La sorte d'un porteur de formulaire tiré du schéma. */
export type SorteDePorteur = keyof DonneeDuPorteur;

/** Le cadre où vit un porteur de formulaire tiré du schéma : sa scène, les scènes, la carte du monde et le narratif de
 *  son projet, le `Source/` que ses adresses de prose désignent (`SourceDeLEdition`) et le catalogue où se juge sa
 *  fiche (`ficheEditee`). */
export interface CadreDuPorteur { scene: Scene; projet: Pick<ProjectDoc, 'scenes' | 'narratif' | 'worldMap'>; source: SourceDeLEdition; catalogue: Catalogue }

/** Le projet édité : le document que tient un cran de l'historique de l'éditeur. */
export type ProjetDEdition = Omit<ProjectDoc, 'schema'>;

/** Le type de chaque document du projet édité où vit un porteur. */
interface TypesDesDocuments { scene: Scene; carte: NonNullable<ProjectDoc['worldMap']>; narratif: ProjectDoc['narratif'] }

/** La sorte d'un document du projet édité. */
export type SorteDeDocument = keyof TypesDesDocuments;

/** Ce qu'un document du projet édité déclare : son identifiant dans le projet où la scène `sceneId` est montrée, sa
 *  lecture dans le projet `projet` (`undefined` : absent du projet), le projet où il devient `doc`, son schéma, et, du
 *  document qui peut manquer au projet, celui qu'il reçoit à son ouverture. */
export interface DocumentDuProjet<T> {
  id: (sceneId: string) => string;
  lire: (projet: ProjetDEdition, sceneId: string) => T | undefined;
  ecrire: (projet: ProjetDEdition, sceneId: string, doc: T) => ProjetDEdition;
  schema: unknown;
  neuf?: (projet: ProjetDEdition, cat: Catalogue) => T;
}

/** Les documents du projet édité : la scène montrée, sous son identifiant, la carte du monde et le narratif, chacun seul
 *  de sa sorte au projet, sous elle. La carte absente du projet en reçoit une vide (`emptyWorldMap`), sous un identifiant
 *  qu'aucune de ses scènes ne porte : la validation range ses avertissements sous lui (`Warning.sceneId`). #3606 */
export const DOCUMENTS: { readonly [K in SorteDeDocument]: DocumentDuProjet<TypesDesDocuments[K]> } = {
  scene: {
    id: (sceneId) => sceneId,
    lire: (projet, sceneId) => projet.scenes.find((sc) => sc.id === sceneId),
    ecrire: (projet, sceneId, scene) => ({ ...projet, scenes: projet.scenes.map((sc) => (sc.id === sceneId ? scene : sc)) }),
    schema: sceneSchema,
  },
  carte: {
    id: () => 'carte',
    lire: (projet) => projet.worldMap,
    ecrire: (projet, _sceneId, worldMap) => ({ ...projet, worldMap }),
    schema: worldMapSchema,
    neuf: (projet, cat) => emptyWorldMap(nextEntityId('carte', projet.scenes.map((sc) => sc.id)), cat),
  },
  narratif: { id: () => 'narratif', lire: (projet) => projet.narratif, ecrire: (projet, _sceneId, narratif) => ({ ...projet, narratif }), schema: narratifSchema },
};

/** La clé du type `T` dont la collection, présente ou non, a pour élément exactement `D`. */
type CollectionDe<T, D> = { [K in keyof T]-?: NonNullable<T[K]> extends readonly (infer E)[] ? ([E] extends [D] ? ([D] extends [E] ? K : never) : never) : never }[keyof T];

/** Le chemin pointé de la collection de `D` dans `T` : sa clé (`CollectionDe`), ou `<clé>.<chemin>` du chemin de la
 *  collection dans l'objet sous une clé de `T`, ou dans chaque élément de la liste sous elle, à trois clés au plus
 *  (`decor.poses` de la carte du monde, `regions.plan.decor.poses` du plan de chacune de ses villes). */
type CheminDeCollection<T, D, Traversees extends readonly unknown[] = []> = CollectionDe<T, D> | (Traversees['length'] extends 3 ? never : {
  [K in keyof T & string]-?: (NonNullable<T[K]> extends readonly (infer E)[] ? NonNullable<E> : NonNullable<T[K]>) extends infer O
    ? O extends object ? `${K}.${CheminDeCollection<O, D, [...Traversees, K]> & string}` : never
    : never
}[keyof T & string]);

/** `A` et `B` sont-ils le même type ? */
type Egaux<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/** Où vit un porteur de donnée `D` : son document, et le chemin pointé de sa collection dans ce document
 *  (`CheminDeCollection`), ou de chacune de ses collections, qui portent toutes le même élément ; sans collection, le porteur
 *  SINGULIER de son document, qui est le document, identifié par lui (`DocumentDuProjet.id`). */
export type AccesDuPorteur<D> = { [K in SorteDeDocument]: AccesAuDocument<K, D> }[SorteDeDocument];

/** Où vit, dans le document `K`, un porteur de donnée `D` (`AccesDuPorteur`). */
export type AccesAuDocument<K extends SorteDeDocument, D> =
  | { document: K; collection: CheminDeCollection<TypesDesDocuments[K], D> | readonly CheminDeCollection<TypesDesDocuments[K], D>[] }
  | (Egaux<TypesDesDocuments[K], D> extends true ? { document: K; collection?: undefined } : never);

/** Ce qu'un porteur de formulaire tiré du schéma déclare : où il vit (`AccesDuPorteur`), le type de la sélection
 *  qui le désigne (`Sel`), absent du porteur singulier d'un document, que désigne l'absence de sélection, le nœud
 *  de sa donnée, la portée des avertissements de la validation qui le désignent (`Warning.scope`, `porteurDeLaPortee`),
 *  les champs qu'il offre, et les choix que son contexte pose à un chemin de sa donnée (`choixDuChamp`), dans son cadre. */
export interface FormulaireDuPorteur<D> {
  acces: AccesDuPorteur<D>;
  sel?: TypeDeSelParId;
  schema: unknown;
  portee?: Warning['scope'];
  /** Le porteur se liste à la zone Logique de l'éditeur quand son document est ouvert, qui le sélectionne ; sinon il
   *  s'atteint sur le plan. */
  logique?: true;
  /** Le nom sous lequel il s'y liste (`nomDuPorteur`) ; absent, son identifiant. */
  nom?: (donnee: D, cadre: CadreDuPorteur) => string | undefined;
  champs: (donnee: D, cadre: CadreDuPorteur) => CheminsOfferts;
  /** Les chemins de sa donnée qui se retirent entiers sans s'écrire entiers (`avecLaValeurDuPorteur`) : d'une clé,
   *  l'objet qu'elle porte ; d'un rang, l'élément de sa liste. */
  retraits?: (donnee: D) => CheminsOfferts;
  /** Les chemins de sa donnée qu'exclut l'écriture de `valeur` au chemin `chemin` : ils s'en retirent avant elle
   *  (`exclusDuPorteur`). */
  exclus?: (chemin: readonly Segment[], valeur: unknown) => CheminsOfferts;
  choix?: (donnee: D, chemin: readonly Segment[], cadre: CadreDuPorteur) => readonly ChoixDuContexte[] | undefined;
}

/** Les choix posés à l'apparence des objets d'un porteur dont les armes sont `armes`, l'objet résolu par `objet`, sous
 *  elle au chemin `reste` : ses clés, chaque objet de ces armes dont l'apparence se choisit (`objetsAApparenceChoisie`) ;
 *  d'un objet, chacune de ses apparences choisissables (`apparencesChoisissablesDObjet`), posée entière ou par son
 *  identifiant. #2948 */
export function choixDesApparencesDObjets(
  armes: () => ReturnType<typeof armesDEntite>, objet: ReturnType<typeof objetDuNarratif>, reste: readonly Segment[],
  cat: Catalogue = catalogueDuProcessus(),
): readonly ChoixDuContexte[] | undefined {
  const [trappingId, cle, ...plus] = reste;
  if (trappingId === undefined) return objetsAApparenceChoisie(armes(), objet, cat).map((id) => ({ valeur: id, libelle: garanti(objet(id), id, 'objet du récit').label, refus: null }));
  if (typeof trappingId !== 'string' || plus.length || (cle !== undefined && cle !== 'id')) return undefined;
  return apparencesChoisissablesDObjet(trappingId, objet, cat).map((a) => ({ valeur: cle === undefined ? { id: a.id } : a.id, libelle: a.label, refus: null }));
}

/** Les établissements qu'une entité peut tenir ou afficher : ceux du lieu où se tient sa scène (`lieuDeLaScene`). */
const etablissementsATenir = ({ scene, projet: { worldMap } }: CadreDuPorteur): readonly PlaceService[] => lieuDeLaScene(worldMap, scene.id)?.services ?? [];

/** L'établissement que tient ou affiche l'entité `ent`, offert si elle en porte un ou si son lieu en a. MyEdO/game#7827 */
export const champDeLEtablissement = (ent: SceneEntity, cadre: CadreDuPorteur): CheminsOfferts => (ent.etablissement || etablissementsATenir(cadre).length ? [['etablissement']] : []);

/** Les choix que le contexte d'une entité pose à cet établissement : ceux de son lieu, par leur nom, sinon celui de leur sorte. */
export const choixDeLEtablissement = (entiere: boolean, cadre: CadreDuPorteur): readonly ChoixDuContexte[] =>
  etablissementsATenir(cadre).map((sv) => ({ valeur: entiere ? { id: sv.id } : sv.id, libelle: sv.label ?? libelleDe('lieuxServices', sv.kind.id, cadre.catalogue), refus: null }));

/** Le bâtiment dont le décor `ent` fait partie, offert s'il en a un ou si son lieu se bâtit (`MapPlace.croissance`). MyEdO/game#7026 */
export const champDuBati = (ent: SceneEntity, { scene, projet: { worldMap } }: CadreDuPorteur): CheminsOfferts => (ent.batiAvec || lieuDeLaScene(worldMap, scene.id)?.croissance ? [['batiAvec']] : []);

/** Les bâtiments d'un lieu qui se bâtit (`sortesABatir`), par leur identifiant à naître (`uniqueSlugId`) : de chaque sorte, ceux qu'un décor de
 *  la scène montre déjà, et le suivant. MyEdO/game#7026 */
function choixDuBati(entiere: boolean, { scene, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] {
  const montres = new Set<string>(scene.entities.flatMap((e) => (e.batiAvec ? [e.batiAvec.id] : [])));
  return sortesABatir(catalogue).flatMap(({ id: sorte, label }) => {
    const ids: string[] = [];
    do ids.push(uniqueSlugId(sorte, new Set(ids))); while (montres.has(ids[ids.length - 1]));
    return ids.map((id, i) => ({ valeur: entiere ? { id } : id, libelle: i ? `${label} ${i + 1}` : label, refus: null }));
  });
}

/** Les actions authorées d'un décor (`SceneEntity.usable`). */
export const ACTIONS_DU_DECOR = ['usable', 'actions'] as const;

/** Les choix que le contexte du décor `ent` pose au chemin `chemin` de sa donnée : à son utilisable absent, puis au rang
 *  qui suit sa dernière action, l'action neuve que ses actions laissent libre (`actionNeuve`), par son identifiant ; à l'établissement qu'il affiche, ceux de son lieu (`choixDeLEtablissement`) ;
 *  au bâtiment dont il fait partie, ceux que son lieu peut porter (`choixDuBati`). */
export function choixDuDecor(ent: SceneEntity, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (chemin[0] === 'etablissement') return choixDeLEtablissement(chemin.length === 1, cadre);
  if (chemin[0] === 'batiAvec') return choixDuBati(chemin.length === 1, cadre);
  const actions = ent.usable?.actions ?? [];
  const neuve = actionNeuve(actions);
  const pose = (valeur: unknown) => [{ valeur, libelle: neuve.id, refus: null }];
  if (chemin.length === 1 && chemin[0] === 'usable') return ent.usable ? undefined : pose({ actions: [neuve] });
  const ajout = chemin.length === ACTIONS_DU_DECOR.length + 1 && chemin[ACTIONS_DU_DECOR.length] === actions.length;
  return ajout && ACTIONS_DU_DECOR.every((cle, i) => chemin[i] === cle) ? pose(neuve) : undefined;
}

/** Le nœud neuf du dialogue `dialogue` : sans réplique ni choix, d'id `n<k>` qu'aucun de ses nœuds ne porte (`k` part
 *  du nombre de ses nœuds + 1). */
export function noeudNeuf(dialogue: Pick<Dialogue, 'nodes'>): DialogueNode {
  let n = dialogue.nodes.length + 1;
  while (dialogue.nodes.some((x) => x.id === `n${n}`)) n++;
  return { id: `n${n}`, choix: [] };
}

/** Le choix neuf du nœud `noeud` : sans libellé, d'id frais parmi ses choix (`nextEntityId`). */
export const choixNeuf = (noeud: Pick<DialogueNode, 'choix'>): DialogueChoice => ({ id: nextEntityId('choix', noeud.choix.map((c) => c.id)), label: '' });

/** Les choix que le contexte du dialogue `dlg` pose au chemin `chemin` de sa donnée : au rang qui suit son dernier nœud,
 *  le nœud neuf (`noeudNeuf`) ; au rang qui suit le dernier choix d'un de ses nœuds, le choix neuf (`choixNeuf`) ;
 *  chacun par son identifiant. #3606 */
export function choixDuDialogue(dlg: Dialogue, chemin: readonly Segment[]): readonly ChoixDuContexte[] | undefined {
  const [nodes, rang, choices, rangDuChoix, ...reste] = chemin;
  if (nodes !== 'nodes' || typeof rang !== 'number' || reste.length) return undefined;
  const pose = (valeur: { id: string }) => [{ valeur, libelle: valeur.id, refus: null }];
  if (choices === undefined) return rang === dlg.nodes.length ? pose(noeudNeuf(dlg)) : undefined;
  const noeud = dlg.nodes[rang];
  return noeud && choices === 'choix' && rangDuChoix === noeud.choix.length ? pose(choixNeuf(noeud)) : undefined;
}

/** Les clés de premier niveau que déclare le schéma `schema`, hors des clés `exclues`, chacune en champ offert entier. */
export function champsSauf(schema: unknown, exclues: readonly string[]): CheminsOfferts {
  return champsDeclares(schema)!.flatMap(([cle]) => (exclues.includes(cle) ? [] : [[cle]]));
}

/** Les champs qu'offre, sous la sous-collection à clé au chemin `parent`, de ses éléments `elements` de schéma
 *  `schema` : de chacun, à son rang, chaque champ hors de son identifiant, que le geste dédié change en propageant
 *  (`renommerElement`) ; le rang qui suit le dernier, où l'élément neuf s'ajoute. La sous-collection entière n'est pas
 *  offerte : aucun raccourcissement ne la réécrit, son élément se retire par le geste dédié (`retirerElement`). #3606 B8 */
export const champsDesElements = (parent: readonly Segment[], schema: unknown, elements: readonly unknown[]): CheminsOfferts =>
  [...elements.flatMap((_, i) => champsSauf(schema, ['id']).map(([cle]) => [...parent, i, cle])), [...parent, elements.length]];

/** Les lignes de l'identité d'un état. */
const LIGNES = [...IDENTITE, 'lignes'] as const;

/** `chemin` est-il, sous `parent`, le rang qui suit les `n` éléments de sa sous-collection ? */
export const auRangNeuf = (chemin: readonly Segment[], parent: readonly Segment[], n: number): boolean =>
  chemin.length === parent.length + 1 && parent.every((cle, i) => chemin[i] === cle) && chemin[parent.length] === n;

/** L'élément neuf posé par son identifiant, seul choix. */
export const poseNeuf = <V extends { id: string }>(valeur: V): readonly ChoixDuContexte[] => [{ valeur, libelle: valeur.id, refus: null }];

/** Les emprises de la scène (`Scene.emprises`). */
export const EMPRISES = ['emprises'] as const;

/** Le choix que le contexte de la scène `scene`, dans le cadre `cadre`, pose au rang qui suit sa dernière emprise :
 *  l'emprise neuve, de valeur neuve tirée de son schéma (`valeurNeuveDe`), d'identifiant frais (`idFrais`), son contour le
 *  carré d'une case au coin du plan, que le formulaire déplace ; au rang qui suit son dernier quai ou son dernier ponton, le
 *  sien, d'identifiant frais parmi les deux, sa géométrie à l'origine du plan relevé ; au rang qui suit son dernier
 *  tracé d'un genre du terrain (`LISTES_DU_TERRAIN`), le sien, du même carré ; au rang qui suit son dernier bâtiment,
 *  un bâtiment neuf fait de la première emprise libre, et sous l'un d'eux ses éléments neufs (`choixDuBatiment`). */
export function choixDeLaScene(scene: Scene, chemin: readonly Segment[], { catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const { emprises = [], batiments = [], quais = [], pontons = [] } = scene;
  if (auRangNeuf(chemin, ['batiments'], batiments.length)) {
    const libre = emprises.find((e) => !batiments.some((b) => b.emprises.includes(e.id)));
    return libre ? poseNeuf<NonNullable<Scene['batiments']>[number]>({ id: idFrais('batiment', batiments), emprises: [libre.id] }) : [];
  }
  if (chemin[0] === 'batiments' && typeof chemin[1] === 'number' && batiments[chemin[1]]) return choixDuBatiment(batiments[chemin[1]], chemin.slice(2), catalogue);
  if (auRangNeuf(chemin, ['quais'], quais.length)) return poseNeuf<NonNullable<Scene['quais']>[number]>({ id: idFrais('quai', quais, pontons), bord: [{ x: 0, z: 0 }, { x: 4, z: 0 }], arriere: [{ x: 0, z: 2 }, { x: 4, z: 2 }] });
  if (auRangNeuf(chemin, ['pontons'], pontons.length)) return poseNeuf<NonNullable<Scene['pontons']>[number]>({ ...(valeurNeuveDe(pontonLibreSchema, catalogue) as NonNullable<Scene['pontons']>[number]), id: idFrais('ponton', pontons, quais), passerelle: [{ x: 0, z: 0 }, { x: 4, z: 0 }] });
  const contour = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  for (const liste of LISTES_DU_TERRAIN) {
    const traces = scene[liste] ?? [];
    if (auRangNeuf(chemin, [liste], traces.length)) return poseNeuf({ ...(valeurNeuveDe(TRACES_DU_TERRAIN[liste], catalogue) as (typeof traces)[number]), id: idFrais(GENRES_DU_TERRAIN[liste], traces), contour });
  }
  if (!auRangNeuf(chemin, EMPRISES, emprises.length)) return undefined;
  return poseNeuf<Emprise>({ ...(valeurNeuveDe(empriseSchema, catalogue) as Emprise), id: idFrais('emprise', emprises), contour });
}

/** Les champs d'une valeur d'une ligne d'identité, hors de son repère, que posent la couverture de l'identité
 *  (`etatCouvert`) et le renommage du repère (`renommeAuProjet`). */
const CHAMPS_DE_LA_VALEUR_D_IDENTITE = champsSauf(valeurDIdentiteSchema, ['repere']);

/** Les champs qu'offre l'identité `identite` : ses ancres, entières ; ses repères par élément (`champsDesElements`) ; de
 *  chacune de ses lignes, son espèce, son sexe et, de chacune de ses valeurs, ses champs hors de son repère
 *  (`CHAMPS_DE_LA_VALEUR_D_IDENTITE`) ; le rang qui suit sa dernière ligne, où la ligne neuve s'ajoute. Ses repères et ses
 *  lignes entiers ne sont pas offerts : une ligne se retire par son retrait déclaré (`retraitsDeLEtat`). */
const champsDeLIdentite = (identite: Identite): CheminsOfferts => [
  [...IDENTITE, 'ancres'],
  ...champsDesElements(REPERES, repereDIdentiteSchema, identite.reperes),
  ...identite.lignes.flatMap((l, j) => [
    [...LIGNES, j, 'race'],
    [...LIGNES, j, 'sex'],
    ...l.valeurs.flatMap((_, k) => CHAMPS_DE_LA_VALEUR_D_IDENTITE.map(([c]) => [...LIGNES, j, 'valeurs', k, c])),
  ]),
  [...LIGNES, identite.lignes.length],
];

/** Les champs qu'offre le formulaire d'un état : chacun de son schéma hors de son identifiant et de sa forme ; de sa forme
 *  courante (`formeAuPoint`), chaque champ hors de son discriminant, ses valeurs déclarées par élément
 *  (`champsDesElements`), son identité présente par ses champs (`champsDeLIdentite`), absente entière, où elle se pose.
 *  Changer de forme n'y est pas offert. */
export function champsDeLEtat(etat: EtatNarratif, { catalogue }: CadreDuPorteur): CheminsOfferts {
  const identite = identiteDe(etat);
  const forme = champsSauf(formeAuPoint(formeDEtatSchema, etat.forme, catalogue)!.noeud, ['kind', 'valeurs', ...(identite ? ['identite'] : [])]).map((c) => ['forme', ...c]);
  const valeurs = FORMES_D_ETAT[etat.forme.kind].valeursDeclarees ? champsDesElements(VALEURS_D_ETAT, valeurDEtatSchema, valeursDeclarees(etat)) : [];
  return [...champsSauf(etatNarratifSchema, ['id', 'forme']), ...forme, ...valeurs, ...(identite ? champsDeLIdentite(identite) : [])];
}

/** Les retraits déclarés de l'état `etat` : son identité, et chacune de ses lignes. */
export function retraitsDeLEtat(etat: EtatNarratif): CheminsOfferts {
  const identite = identiteDe(etat);
  return identite ? [IDENTITE, ...identite.lignes.map((_, j) => [...LIGNES, j])] : [];
}

/** Les choix que le contexte de l'état `etat` pose au chemin `chemin` de sa donnée : au rang qui suit sa dernière valeur
 *  déclarée, la valeur neuve, d'identifiant frais (`idFrais`), libellée de son rang (`NarratifEditor`, « Ajouter une
 *  valeur ») ; à son identité absente, l'identité neuve (`identiteNeuve`) ; au rang qui suit son dernier repère, le
 *  repère neuf (`repereNeuf`) ; au rang qui suit sa dernière ligne, chaque ligne neuve (`lignesNeuves`) d'une race du catalogue, libellée de
 *  son espèce et de son sexe, que l'écriture de l'état couvre (`etatCouvert`). #3606 */
export function choixDeLEtat(etat: EtatNarratif, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const valeurs = valeursDeclarees(etat);
  if (FORMES_D_ETAT[etat.forme.kind].valeursDeclarees) {
    return auRangNeuf(chemin, VALEURS_D_ETAT, valeurs.length) ? poseNeuf({ id: idFrais('valeur', valeurs), label: t('ecran.editeur.narratif.valeurNeuve', { n: valeurs.length + 1 }) }) : undefined;
  }
  const identite = identiteDe(etat);
  if (!identite) return chemin.length === IDENTITE.length && IDENTITE.every((cle, i) => chemin[i] === cle) ? [{ valeur: identiteNeuve(), libelle: t('ecran.editeur.narratif.identiteNeuve'), refus: null }] : undefined;
  if (auRangNeuf(chemin, REPERES, identite.reperes.length)) return poseNeuf(repereNeuf(identite));
  return auRangNeuf(chemin, LIGNES, identite.lignes.length) ? lignesNeuves(identite, collectionDuCatalogue('races', cadre.catalogue).map((r) => r.id)).map((l) => ({ valeur: l, libelle: libelleDeLigne(l, cadre.catalogue), refus: null })) : undefined;
}

/** Les choix que le contexte du PNJ `preset`, dans le cadre `cadre`, pose au chemin `chemin` de sa donnée : à
 *  l'apparence de ses objets et à celle de son profil (`APPARENCES_DU_PRESET`, `choixDesApparencesDObjets`), les armes de son profil fusionné à sa créature de base
 *  (`mergeCreatureProfile`, `armesDEntite`), comme l'éditeur web (`NarratifEditor`, `PresetForm`). #3606 */
export function choixDuPreset(preset: PresetPnj, chemin: readonly Segment[], { projet: { narratif }, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const apparences = APPARENCES_DU_PRESET.find((prefixe) => prefixe.every((cle, i) => chemin[i] === cle));
  if (!apparences) return undefined;
  const objet = objetDuNarratif(narratif, catalogue);
  const base = entreeDe('creatures', preset.base?.id, catalogue);
  const fusion = base ? mergeCreatureProfile(base, preset.profil) : preset.profil ?? {};
  return choixDesApparencesDObjets(
    () => armesDEntite(objet, undefined, { traits: fusion.traits, char: fusion.char }, catalogue),
    objet, chemin.slice(apparences.length), catalogue,
  );
}

/** L'apparence des objets d'un PNJ, par objet : la sienne (`PresetPnj.appearance.apparencesObjets`), et celle de son profil
 *  (`PresetPnj.profil.appearance.apparencesObjets`). */
const APPARENCES_DU_PRESET = [['appearance', 'apparencesObjets'], ['profil', 'appearance', 'apparencesObjets']] as const;
