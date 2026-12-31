/**
 * LECTURES de l'édition de scène — outil actif, calques, sélection, picking, emprise du pinceau et formulaire tiré
 * du schéma de chaque porteur (`formulaireDe`). PURES,
 * Node-safe, sans import d'hôte : tout hôte qui embarque le noyau désigne par elles ce qu'il édite.
 * Les ÉCRIVAINS vivent dans `./sceneEdit` ; les deux modules sont dans `AUTHOR_PATH`, de
 * `scripts/guards/lib/editabiliteDesChamps.mjs`.
 */
import type { RectDeCases } from '../data/schemas/grammaire/valeurs/plan';
import {
  dialoguesDeLaScene,
  type Dialogue,
  type DialogueChoice,
  type DialogueNode,
  type EncounterDef,
  type Emprise,
  type EntityKind,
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
import { estUneCoqueNavale } from './monde/coqueDeCampagne';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { empriseSchema, pontonLibreSchema } from '../data/schemas/grammaire/bati';
import { GENRES_DU_TERRAIN, LISTES_DU_TERRAIN, TRACES_DU_TERRAIN } from '../data/schemas/grammaire/terrain';
import {
  dialogueSchema,
  encounterDefSchema,
  CLES_DU_CORPS,
  PROFILS_D_AUTEUR,
  HORS_DE_LA_FICHE_DE_HEROS,
  optionalDeSceneSchema,
  sceneEffectZoneSchema,
  sceneEntitySchema,
  sceneSchema,
  triggerSchema,
  type Terrain,
} from '../data/schemas/defs-scenes/scene';
import { faceDAreteSchema } from '../data/schemas/grammaire/arete';
import { projetSchema } from '../data/schemas/defs-scenes/projet';
import { mapPlaceSchema, mapRouteSchema, worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { regionSchema } from '../data/schemas/grammaire/region';
import {
  poseDeDecorSchema,
  traceDeDecorSchema,
  zoneDeDecorSchema,
  type DecorDeCarte,
  type PoseDeCarte,
  type TraceDeCarte,
  type ZoneDeCarte,
} from '../data/schemas/grammaire/decor';
import { NATURE_DES_MOTIFS, libellesDesMotifs } from '../data/schemas/motifs';
import { couchageDAubergeSchema } from '../data/schemas/grammaire/hebergement';
import { ambitionSchema, clotureSchema, etapeDAmbitionSchema, repereDIdentiteSchema, valeurDIdentiteSchema } from '../data/schemas/grammaire/campagne';
import { origineSchema } from '../data/schemas/defs-scenes/origine';
import {
  affaireSchema,
  CHAMPS_DE_POSSESSION_RESERVES_AU_CATALOGUE,
  documentNarratifSchema,
  ecartSchema,
  etatNarratifSchema,
  formeDEtatSchema,
  indiceSchema,
  indiceStadeSchema,
  narratifSchema,
  presetPnjSchema,
  valeurDEtatSchema,
  type EcartDeFiche,
  type EtatNarratif,
  type Ambition,
  type Indice,
  type NarratifBlock,
  type PresetPnj,
} from '../data/schemas/defs-scenes/narratif';
import { identiteDe, libelleDeLigne } from './narratifEdit';
import {
  IDENTITE,
  REPERES,
  ETAPES,
  STADES,
  VALEURS_D_ETAT,
  idFrais,
  identiteNeuve,
  lignesNeuves,
  repereNeuf,
  type Identite,
  type RegistreCreable,
} from '../data/schemas/defs-scenes/ecritures-du-narratif';
import { FORMES_D_ETAT, etatDeclare, valeursDeclarees } from '../data/schemas/defs-scenes/formes-d-etat';
import { collectionDe, entreesDeLaPortee, porteesOuvertes } from '../data/schemas/grammaire/collection-cle';
import { libelleDeLElement } from '../data/schemas/grammaire/cle-d-espace';
import { LIBELLE_AU_LABEL } from '../data/schemas/grammaire/sourcesDeSpecs';
import { lecteurDesPoints, noeudsAuChemin, ouverts, pasDeDonnee } from '../data/schemas/grammaire/descente';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { memoByRefDeps } from './monde/sceneMemo';
import { declarationDeFeuilleDId, estRefEmboitee, porteeDuJugementLocal } from '../data/schemas/grammaire/ref';
import { idsDe } from '../data/schemas/catalogue/ids';
import { choixDeLaFeuilleDId } from '../data/schemas/catalogue/choix';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { uniqueSlugId } from '../data/schemas/slug';
import { sortesABatir } from '../engine/constructions';
import { entreeEmbarquee as trappingEntree } from '../data/schemas/defs/objets/trappings';
import { traitInstanceSchema } from '../data/schemas/grammaire/reference';
import { champsDeclares, choixDuNoeud, formeAuPoint, recordDuNoeud, type ChoixDuContexte, type FieldDesc } from './codex/editFields';
import { valeurNeuveDe, variantesAChoisir } from './valeursNeuves';
import { cleDuTrait, isOptionalNote } from '../engine/statEntry';
import { chargeLArme } from '../engine/items/munitions';
import { gabaritDObjet } from '../engine/items/gabarit';
import { estUnAeronef } from '../engine/airNavigation';
import { voieDePlongee } from '../engine/coque';
import { hullNavalTraits } from '../engine/navalTraits';
import { stationOuverte } from '../engine/shipCritical';
import { acteursOfferts, idsDesActeurs, memeActeur } from './monde/acteurDeScene';
import type { ActeurDeScene } from '../data/schemas/defs-scenes/communs';
import { travelModeLabels, vehicleTravel } from '../engine/travel';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { auChemin, estObjet } from '../lib/objet.mjs';
import { optionsDuNoeud } from '../data/schemas/grammaire/meta';
import { walkFlow } from '../engine/flowCore';
import { isDoorEdgeStructure, isWallEdgeStructure } from '../engine/structures';
import type { Combatant, StructureData } from '../engine/types';
import { libelleDAuteur } from '../data/schemas/catalogue/libelles';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { listesDeSorts, refusDesSortsChoisis, sortsImprimes } from '../engine/sortsDuPnj';
import { choixOuvertsDuGabarit, choixParDefautDuGabarit, libelleDeLOption, refusDesGabarits } from '../engine/gabaritsDeCreature';
import {
  emplacementsDeDotation,
  emplacementsOuverts,
  libelleDeLEmplacement,
  libelleDeLaValeur,
  porteurDuProfil,
  valeursDeLEmplacement,
} from '../engine/trappingChoices';
import type { GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';
import { ficheDuPersonnage, ficheNommee, nomDEntite } from './monde/sceneNpc';
import { statblockDeLaCreature } from './monde/spawn';
import { t } from '../i18n';
import { mergeCreatureProfile, objetDuNarratif, objetInstanciableDuNarratif, presetDuNarratif, type ResolveurDePreset } from './monde/resolveursDuNarratif';
import { entreesDeStades, entreesNarratives, type CleDeReferenceNarrative } from './codex/libellesNarratifs';
import { humanizeRefus } from './codex/refus';
import { REFERENCES_NARRATIVES } from '../data/schemas/defs-scenes/registres-narratifs';
import { SOUS_REFERENCES, type CleDeSousReference } from '../data/schemas/defs-scenes/refs-narratives';
import { marcheNeuf, offreNeuve, peripetieNeuve, portNeuf, siegeNeuf } from './worldMapEdit';
import {
  emptyWorldMap,
  dansLaRegion,
  estUnHebergement,
  lieuDeLaScene,
  resolvePortRef,
  type MapPlace,
  type MapRoute,
  type PlaceService,
  type ProjectDoc,
  type Region,
  type WorldMap,
} from './worldMap';
import type { Warning } from './validateScene/avis';
import { emptyStatblock, ficheDeHerosDuPretire } from '../data/schemas/catalogue/valeursNeuves';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { partDeLaFiche, type FicheDeHerosEcrite } from '../data/schemas/grammaire/ficheDeHeros';
import { especeDeLaFiche, refusDeLaFiche } from '../engine/heroDeFiche';
import { poseDeLaVariante, variantesDeLEspece, type ReferenceDeVariante } from '../engine/character';
import { garanti } from '../lib/garanti';
import { traitLisible } from '../engine/traits/dispatch';
import { mutationsFeuillesDeLaTable } from '../data/schemas/catalogue/mutations';
import { optionsOffertes, sujetDesOptions, tableDeMutation } from '../engine/optionsDeCreation';
import { customStatblockSchema } from '../data/schemas/defs-scenes/communs';
import { parcoursDe } from '../engine/pnjDeCarriere';
import { desDesEtapesSchema } from '../data/schemas/grammaire/valeurs/difficulte';
import { entityAppearanceSchema } from '../data/schemas/grammaire/valeurs/apparence';
import { OBJETS_DU_PROJET } from '../data/schemas/grammaire/valeurs/objets';
import { apparencesChoisissablesDObjet, objetsAApparenceChoisie } from '../data/schemas/catalogue/apparences';
import { armesDEntite, equipementDAuteurDe } from './equipementDessine';
import { CAP_IDENTITE_PROP, capDecorAdmis } from '../data/schemas/props.types';
import { DIR8_ORDER, estCardinal, type Dir8 } from '../geometry/dir8';
import { entitesEnCaseEtage } from './monde/decorIndex';
import { actionNeuve } from './monde/usable';
import { nextEntityId } from '../lib/entityId';
import { choixSousUneAdresse, type SourceDeLEdition } from './edition/adresseDeProse';
import { ancreDuDecor } from './monde/footprint';
import { portePar } from './monde/poseDuDecor';
import { aretesA } from './monde/wallIndex';
import type { Pt } from './sceneEdit/toitures';
import type { EffectZoneSeed } from './sceneEdit/zonesDEffet';
import { champsDuFormulaire, type CheminsOfferts, type FormeDuFormulaire, type Segment } from './edition/formulaire';
import { choixDuBatiment } from './edition/formulaireDeBatiment';
import { tableTotale } from '../lib/tableTotale';
import { collectionDuCatalogue, entreeDe, libelleDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { validateDocument, type Faute } from '../data/schemas/validate';
import { trappingsInstanciables } from '../data/schemas/catalogue/trappingsInstanciables';
import { estUnNavireAPonts, rectangleDesPonts, refusDePoseDesPonts } from '../data/schemas/catalogue/poseDesPonts';
import { apportDuNiveau, litLaBenediction } from '../engine/croissances';
import { sourceDeLaGraine } from './rollSeam';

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
type TypeDeSelParId = 'entity' | 'trigger' | 'entry' | 'effectZone' | 'dialogue' | 'encounter' | 'place' | 'route' | 'pose' | 'etendue' | 'trace' | 'region' | RegistreCreable | 'ecart';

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

/** Combien d'EFFETS un Flow authoré porte-t-il, à TOUTE profondeur — les feuilles `effet` nichées sous
 *  un `si`, un `test` ou un `choix` comptent autant que celles de premier niveau. C'est le nombre que
 *  l'atelier annonce (pastille du dock, bouton « Effets (N) » de l'inspecteur) : un trigger dont tout
 *  l'effet vit dans une branche est un trigger qui AGIT. Distinct de `flowEffects` (moteur), qui
 *  n'énumère que le premier niveau parce que ses index CLÉENT les interactions d'entité. */
export function flowEffectCount(flow: Flow): number {
  let n = 0;
  walkFlow(flow, (node) => {
    if (node.kind === 'effet') n++;
  });
  return n;
}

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
 *  rectangle (`selRect`), `null` pour une sélection ponctuelle ou d'une autre couche (`selZ`). */
export function poigneeDeLaSelection(scene: Scene, sel: Sel, z: number): Pt | null {
  const r = selRect(scene, sel);
  return r && selZ(scene, sel) === z ? { x: r.x + r.w - 1, y: r.y + r.h - 1 } : null;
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

/** Arête-mur SÉLECTIONNABLE sous le point FRACTIONNAIRE (fx,fy) au niveau z : l'arête cardinale la plus
 *  proche du centre SI elle porte un segment ET que le pointeur en est assez près ; sinon null (l'appelant
 *  retombe alors sur `hitAt`). Diagonales exclues (purement visuelles, non porteuses de structure). */
export function pickWallEdge(scene: Scene, fx: number, fy: number, z: number): { x: number; y: number; side: 'N' | 'E' } | null {
  const px = Math.round(fx), py = Math.round(fy);
  const ox = fx - px, oy = fy - py;
  const side = nearestEdge(ox, oy);
  const dist: Record<CellSide, number> = { N: 0.5 + oy, S: 0.5 - oy, O: 0.5 + ox, E: 0.5 - ox };
  if (dist[side] > EDGE_PICK) return null;
  const e = canonEdge(px, py, side);
  return edgeWallState(scene, e.x, e.y, e.side, z) === 'none' ? null : e;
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
  const px = Math.round(fx), py = Math.round(fy);
  const ox = fx - px, oy = fy - py;
  const side = nearestEdge(ox, oy);
  const dist: Record<CellSide, number> = { N: 0.5 + oy, S: 0.5 - oy, O: 0.5 + ox, E: 0.5 - ox };
  if (dist[side] > EDGE_PICK) return null;
  const edge = canonEdge(px, py, side);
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
export interface DonneeDuPorteur extends DonneeDesRegistres { zone: SceneEffectZone; declencheur: Trigger; entite: SceneEntity; dialogue: Dialogue; rencontre: EncounterDef; scene: Scene; lieu: MapPlace; route: MapRoute; pose: PoseDeCarte; etendue: ZoneDeCarte; trace: TraceDeCarte; region: Region; carte: WorldMap; projet: ReglagesDuProjet; ecart: EcartDeFiche; narratif: NarratifBlock }

/** La sorte d'un porteur de formulaire tiré du schéma. */
export type SorteDePorteur = keyof DonneeDuPorteur;

/** Le cadre où vit un porteur de formulaire tiré du schéma : sa scène, les scènes, la carte du monde et le narratif de
 *  son projet, le `Source/` que ses adresses de prose désignent (`SourceDeLEdition`) et le catalogue où se juge sa
 *  fiche (`ficheEditee`). */
export interface CadreDuPorteur { scene: Scene; projet: Pick<ProjectDoc, 'scenes' | 'narratif' | 'worldMap'>; source: SourceDeLEdition; catalogue: Catalogue }

/** Le projet édité : le document que tient un cran de l'historique de l'éditeur. */
export type ProjetDEdition = Omit<ProjectDoc, 'schema'>;

/** Les réglages que porte le projet édité sous son identifiant. */
export type ReglagesDuProjet = Pick<ProjetDEdition, 'id' | 'activeAxes'>;

/** Le type de chaque document du projet édité où vit un porteur. */
interface TypesDesDocuments { scene: Scene; carte: NonNullable<ProjectDoc['worldMap']>; narratif: ProjectDoc['narratif']; projet: ReglagesDuProjet }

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
 *  de sa sorte au projet, sous elle, et ses réglages (`ReglagesDuProjet`), sous `projet`, lus et écrits au projet, sous
 *  son schéma. La carte absente du projet en reçoit une vide (`emptyWorldMap`), sous un identifiant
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
  projet: {
    id: () => 'projet',
    lire: ({ id, activeAxes }) => ({ id, ...(activeAxes !== undefined ? { activeAxes } : {}) }),
    ecrire: ({ activeAxes: _axes, ...projet }, _sceneId, { activeAxes }) => ({ ...projet, ...(activeAxes !== undefined ? { activeAxes } : {}) }),
    schema: projetSchema,
  },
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
type AccesAuDocument<K extends SorteDeDocument, D> =
  | { document: K; collection: CheminDeCollection<TypesDesDocuments[K], D> | readonly CheminDeCollection<TypesDesDocuments[K], D>[] }
  | (Egaux<TypesDesDocuments[K], D> extends true ? { document: K; collection?: undefined } : never);

/** Ce qu'un porteur de formulaire tiré du schéma déclare : où il vit (`AccesDuPorteur`), le type de la sélection
 *  qui le désigne (`Sel`), absent du porteur singulier d'un document, que désigne l'absence de sélection, le nœud
 *  de sa donnée, la portée des avertissements de la validation qui le désignent (`Warning.scope`, `porteurDeLaPortee`),
 *  les champs qu'il offre, et les choix que son contexte pose à un chemin de sa donnée (`choixDuChamp`), dans son cadre. */
interface FormulaireDuPorteur<D> {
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

/** Ce que le formulaire d'un PNJ créé façon PJ (`heros`) n'offre pas : les champs de combat que sa fiche ne lit pas
 *  (`HORS_DE_LA_FICHE_DE_HEROS`, `refusDeLEntite`). */
const HORS_DU_FORMULAIRE_DU_HEROS: CheminsOfferts = HORS_DE_LA_FICHE_DE_HEROS.map((k) => ['combat', k]);

/** Les champs que le formulaire d'un personnage offre : de son rôle au combat, ceux que seul le profil d'un corps ou d'un
 *  statbloc lit (`HORS_DU_FORMULAIRE_DU_HEROS`), ses emplacements rapides et son embuscade ; son profil personnalisé, sa fiche de héros ; ses mutations choisies ; ses objets hors catalogue ; sa contrepartie d'amateur
 *  des arts, son marchand, son jeu de taverne, sa veille des malades, sa faction, son importance, son apparence, son animation, l'identité
 *  de ses tirages. */
const CHAMPS_DU_PERSONNAGE: CheminsOfferts = [...HORS_DU_FORMULAIRE_DU_HEROS, ['combat', 'barre'], ['combat', 'hiddenUntilCombat'], ['statblock'], ['heros'], ['mutations'], ['objetsLibres'], ['amateur'], ['merchant'], ['tavernGame'], ['veilleLesMalades'], ['faction'], ['important'], ['nemesis'], ['appearance'], ['anim'], ['individu']];

/** Ce qu'exclut la fiche de héros écrite d'un personnage : ses corps (`CLES_DU_CORPS`), ses autres profils d'auteur
 *  (`PROFILS_D_AUTEUR`) et ce que son formulaire n'offre plus (`HORS_DU_FORMULAIRE_DU_HEROS`), refusés à côté d'elle
 *  (`refusDeLEntite`). */
const EXCLUS_PAR_LA_FICHE_DE_HEROS: CheminsOfferts = [...CLES_DU_CORPS.map((k) => [k]), ...PROFILS_D_AUTEUR.flatMap((k) => (k === 'heros' ? [] : [[k]])), ...HORS_DU_FORMULAIRE_DU_HEROS];

/** Le Facultatif de la variante d'une fiche de héros, dont l'écriture exclut la mutation tirée pour le précédent. #6048 */
const FACULTATIF_DE_LA_VARIANTE = ['heros', 'variante', 'facultatif'] as const;

/** Ce qu'exclut l'écriture de `valeur` au chemin `chemin` d'une entité : de sa fiche de héros, ce qu'elle exclut
 *  (`EXCLUS_PAR_LA_FICHE_DE_HEROS`) ; d'un autre profil d'auteur (`PROFILS_D_AUTEUR`), sa fiche de héros ; du Facultatif
 *  de sa variante, sa mutation ; rien d'un retrait. Seul le personnage porte ces champs : d'une autre entité, l'écriture
 *  qu'elles précèdent est refusée. */
function exclusDeLEntite(chemin: readonly Segment[], valeur: unknown): CheminsOfferts {
  if (valeur !== undefined && chemin.length === FACULTATIF_DE_LA_VARIANTE.length && FACULTATIF_DE_LA_VARIANTE.every((cle, i) => chemin[i] === cle)) return [['heros', 'variante', 'mutation']];
  if (chemin.length !== 1 || valeur === undefined || !PROFILS_D_AUTEUR.includes(chemin[0])) return [];
  return chemin[0] === 'heros' ? EXCLUS_PAR_LA_FICHE_DE_HEROS : [['heros']];
}

/** L'apparence d'un PNJ de carrière : chacune de ses clés (`entityAppearanceSchema`), hors de la tenue, que sa carrière
 *  actuelle habille (`refusDuPnjDeCarriere`). */
const APPARENCE_DU_PNJ_DE_CARRIERE: CheminsOfferts = champsDeclares(entityAppearanceSchema)!.flatMap(([cle]) => (cle === 'tenue' ? [] : [['appearance', cle]]));

/** Les sorts que l'auteur choisit pour un personnage. */
const SORTS_CHOISIS = ['combat', 'spells'] as const;

/** Les Caractéristiques aléatoires d'un personnage (LDB 77 l.107). */
const CARACTERISTIQUES_ALEATOIRES = ['combat', 'randomChars'] as const;

/** Les choix que le contexte du personnage `ent` pose à ses Caractéristiques aléatoires : sur la fiche d'un individu
 *  nommé (`ficheNommee`), ceux du nœud, le tirage refusé, sans objet ; `undefined` : ceux du nœud. LDB 77 l.83,
 *  MyEdO/game#5883 */
function choixDuTirage(ent: SceneEntity, { projet: { narratif }, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (!ficheNommee(ent, presetDuNarratif(narratif), catalogue)) return undefined;
  const valeurs = choixDuNoeud(noeudsAuChemin(sceneEntitySchema, ent, CARACTERISTIQUES_ALEATOIRES)[0], catalogue) ?? [];
  return valeurs.map((c) => ({ ...c, refus: c.valeur === true ? t('ecran.editeur.combat.tirageDuNomme') : null }));
}

/** Les champs que le formulaire du personnage `ent` offre (`CHAMPS_DU_PERSONNAGE`), dans son cadre : son preset s'il en
 *  porte un ou si son narratif en déclare ; son dialogue s'il en porte un ou si sa scène en déclare
 *  (`dialoguesDeLaScene`) ; l'établissement qu'il tient (`champDeLEtablissement`) ; chaque objet de son inventaire d'auteur, à son port, son nombre et sa somme
 *  (`objetDAuteurSchema`, MyEdO/game#5816) ; ses sorts choisis s'il en porte, ou si sa fiche (`ficheEditee`)
 *  ouvre une liste de sorts (`listesDeSorts`) sans imprimer les siens (`sortsImprimes`) ; d'une coque, son véhicule,
 *  ses Améliorations, ses postes (MDG 54-58) et, d'un aéronef ou s'il en porte une, son altitude ; d'un membre d'équipage, sa station ; d'un PNJ créé façon PJ, sa fiche de héros, sans ce qui en est exclu
 *  (`HORS_DU_FORMULAIRE_DU_HEROS`) ; d'un PNJ de carrière (`parcoursDe`), aucun de ses profils d'auteur (`PROFILS_D_AUTEUR`),
 *  et son apparence sans tenue (`APPARENCE_DU_PNJ_DE_CARRIERE`). */
function champsDuPersonnage(ent: SceneEntity, cadre: CadreDuPorteur): CheminsOfferts {
  const { scene, projet: { narratif }, catalogue } = cadre;
  const preset = ent.presetId !== undefined || narratif.presetsPnj.length ? [['presetId']] : [];
  const dialogue = ent.dialogueId !== undefined || dialoguesDeLaScene(scene).size ? [['dialogueId']] : [];
  const fiche = ent.combat?.spells?.length ? undefined : ficheEditee(ent, narratif, catalogue);
  const sorts = ent.combat?.spells?.length || (fiche && !sortsImprimes(fiche.porteurDeFiche, catalogue) && listesDeSorts(fiche, catalogue).length) ? [SORTS_CHOISIS] : [];
  const vol = ent.vehicule && (ent.altitude !== undefined || estUnAeronef(ent.vehicule.id, catalogue) || voieDePlongee(ent.vehicule.id, catalogue)) ? [['altitude']] : [];
  const coque = ent.vehicule ? [['vehicule'], ['upgrades'], ['postes'], ...vol] : [];
  const bord = ent.station || coqueABord(scene, ent) ? [['station']] : [];
  const tenus = Object.keys(ent.inventaire ?? {}).map((id) => ['inventaire', id]);
  const champs = [...preset, ...dialogue, ...champDeLEtablissement(ent, cadre), ...CHAMPS_DU_PERSONNAGE, ...tenus, ...sorts, ...coque, ...bord];
  if (ent.heros) return champs.filter((c) => !HORS_DU_FORMULAIRE_DU_HEROS.some((h) => memeJsonCanonique(h, c)));
  if (!parcoursDe(ent)) return champs;
  return champs.flatMap((c) => (PROFILS_D_AUTEUR.includes(c[0]) ? [] : c[0] === 'appearance' ? APPARENCE_DU_PNJ_DE_CARRIERE : [c]));
}

/** Les choix que le contexte d'un personnage pose à ses sorts choisis (`combat.spells`) : d'un élément au rang `rang`, ou
 *  de l'élément neuf qui suit le dernier, chaque sort d'une liste que sa fiche ouvre (`listesDeSorts`), hors des autres
 *  choisis, la courante restant offerte, refusé par ce que dit `refusDesSortsChoisis` des choisis où il prend ce rang ;
 *  sans fiche (`ficheEditee`, sous le catalogue `cat`), la courante seule. */
function choixDesSorts(ent: SceneEntity, rang: number, narratif: NarratifBlock, cat: Catalogue): readonly ChoixDuContexte[] {
  const choisis = ent.combat?.spells ?? [];
  const fiche = ficheEditee(ent, narratif, cat);
  const listes = fiche ? listesDeSorts(fiche, cat) : [];
  const avec = (id: string) => [...choisis.slice(0, rang), id, ...choisis.slice(rang + 1)];
  return collectionDuCatalogue('spells', cat)
    .filter((sp) => sp.id === choisis[rang] || (!choisis.includes(sp.id) && listes.some((l) => l.admet(sp))))
    .map((sp) => ({ valeur: sp.id, libelle: sp.label, refus: humanizeRefus((fiche && refusDesSortsChoisis(fiche, avec(sp.id), cat, ent.combat?.gabarits)) ?? null, cat) }));
}

/** Le nœud de l'identifiant d'un Trait posé. */
const noeudDuTrait = () => champsDeclares(traitInstanceSchema)!.find(([cle]) => cle === 'id')![1];

/** Le rang d'offre de chaque Trait au personnage de fiche `fiche` (LDB 76 l.11, l.35) : ses Traits facultatifs, dans
 *  l'ordre de sa fiche, puis les Traits standard (drapeau `standard`), puis le reste. */
function rangDOffreDuTrait(fiche: EntreeDuDataset<'creatures'> | undefined, cat: Catalogue): (id: unknown) => number {
  const facultatifs = (fiche?.optionals ?? []).flatMap((o) => (isOptionalNote(o) ? [] : [o.id]));
  const standard = new Set<string>(collectionDuCatalogue('traits', cat).filter((t) => t.standard).map((t) => t.id));
  return (id) => {
    const rang = facultatifs.indexOf(id as string);
    return rang >= 0 ? rang : facultatifs.length + (standard.has(id as string) ? 0 : 1);
  };
}

/** Les choix que le contexte d'un personnage pose à ses options (`combat.optionals`, LDB 76), sa fiche lue sous `cat` : d'un élément présent, sa variante,
 *  le Trait, ou l'une des notes du Bestiaire de sa fiche, posée entière, verbatim (la courante restant offerte) ; de
 *  l'identifiant d'un Trait, tous les Traits, dans leur rang d'offre (`rangDOffreDuTrait`). */
function choixDesOptions(ent: SceneEntity, chemin: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [combat, optionals, rang, cle, ...reste] = chemin;
  if (combat !== 'combat' || optionals !== 'optionals' || typeof rang !== 'number' || rang >= (ent.combat?.optionals?.length ?? 0) || reste.length) return undefined;
  const fiche = entreeDe('creatures', ent.creature?.id, cat);
  if (cle === 'id') {
    const rangDOffre = rangDOffreDuTrait(fiche, cat);
    return choixDuNoeud(noeudDuTrait(), cat)!.map((o) => ({ valeur: o.valeur, libelle: o.libelle, refus: null })).sort((a, b) => rangDOffre(a.valeur) - rangDOffre(b.valeur));
  }
  if (cle !== undefined) return undefined;
  const actuelle = ent.combat?.optionals?.[rang];
  return variantesAChoisir(optionalDeSceneSchema, actuelle, cat)!.flatMap((v) => {
    if (v.cle === '') return [{ valeur: v.valeur, libelle: v.libelle, refus: null }];
    const notes = (fiche?.optionals ?? []).filter((o) => isOptionalNote(o) && o.note === v.cle);
    const courante = v.courante && !notes.some((n) => memeJsonCanonique(n, actuelle)) ? [actuelle] : [];
    return [...notes, ...courante].map((n) => ({ valeur: n, libelle: (n as { label: string }).label, refus: null }));
  });
}

/** Les gabarits de créature d'un personnage (`combat.gabarits`). */
const GABARITS = ['combat', 'gabarits'] as const;

/** Les choix que le contexte d'un personnage pose à ses gabarits de créature (`combat.gabarits`, CRB 113), au chemin
 *  `chemin` sous eux, sous `cat` : à un rang, chaque gabarit du catalogue que sa créature n'exclut pas, à ses choix par
 *  défaut (`choixParDefautDuGabarit`) ; à son id, chaque gabarit ; à une Compétence ou un Talent retenu, les options de
 *  son choix ouvert (`choixOuvertsDuGabarit`), à son id leurs ids, à sa spécialisation celles de son id ; aux dotations
 *  d'un gabarit qui en ouvre, l'adresse de chaque emplacement que leurs choix ouvrent (`emplacementsOuverts`) ; à une
 *  dotation, les valeurs de son emplacement (`valeursDeLEmplacement`) ; à une option prise, les options du gabarit
 *  (`libelleDeLOption`, MyEdO/game#6016). Chacun refusé de la première faute des gabarits
 *  qu'il ferait (`refusDesGabarits`) ; aucun à une fiche de héros ou un parcours de carrière, qui tirent leur profil de
 *  leur parcours. MyEdO/game#6005 */
function choixDesGabarits(ent: SceneEntity, chemin: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [rang, champ, sorte, cle, sous, ...reste] = chemin;
  if (typeof rang !== 'number' || reste.length) return undefined;
  if (ent.heros || ent.carrieres) return [];
  const gabarits = ent.combat?.gabarits ?? [];
  const porteur = porteurDuProfil(entreeDe('creatures', ent.creature?.id, cat) ?? {}, cat);
  const refus = (g: GabaritApplique): string | null =>
    refusDesGabarits(gabarits.map((x, i) => (i === rang ? g : x)).concat(rang === gabarits.length ? [g] : []), ent.creature?.id, cat)[0] ?? null;
  const tous = collectionDuCatalogue('creatureTemplates', cat);
  const neuf = (id: GabaritApplique['id']): GabaritApplique => {
    const choix = choixParDefautDuGabarit(id, porteur, cat);
    return { id, ...(Object.keys(choix).length ? { choix } : {}) };
  };
  if (champ === undefined) return tous.map((d) => { const g = neuf(d.id); return { valeur: g, libelle: d.label, refus: refus(g) }; });
  const actuel = gabarits[rang];
  if (!actuel) return undefined;
  if (champ === 'id' && sorte === undefined) return tous.map((d) => ({ valeur: d.id, libelle: d.label, refus: refus({ ...actuel, id: d.id }) }));
  if (champ !== 'choix') return undefined;
  if ((sorte === 'skills' || sorte === 'talents') && typeof cle === 'number') {
    const options = choixOuvertsDuGabarit(actuel.id, cat, porteur.groups).filter((o) => o.sorte === sorte)[cle]?.options ?? [];
    const retenu = actuel.choix?.[sorte]?.[cle];
    const refusDe = (o: { id: string; spec?: string }) => {
      const liste = [...(actuel.choix?.[sorte] ?? [])];
      liste[cle] = o;
      return refus({ ...actuel, choix: { ...actuel.choix, [sorte]: liste } });
    };
    const label = (id: string) => libelleDe(sorte, id, cat);
    if (sous === undefined) return options.map((o) => ({ valeur: o, libelle: o.spec ? `${label(o.id)} (${o.spec})` : label(o.id), refus: refusDe(o) }));
    if (sous === 'id') return [...new Set(options.map((o) => o.id))].map((id) => ({ valeur: id, libelle: label(id), refus: refusDe({ ...retenu, id }) }));
    if (sous !== 'spec' || !retenu) return undefined;
    return options.flatMap((o) => (o.id === retenu.id && o.spec !== undefined ? [{ valeur: o.spec, libelle: o.spec, refus: refusDe(o) }] : []));
  }
  if (sorte === 'options' && typeof cle === 'number' && sous === undefined) {
    return (entreeDe('creatureTemplates', actuel.id, cat)?.options ?? []).map((o) => {
      const prises = [...(actuel.choix?.options ?? [])];
      prises[cle] = o.id;
      return { valeur: o.id, libelle: libelleDeLOption(o, cat), refus: refus({ ...actuel, choix: { ...actuel.choix, options: prises } }) };
    });
  }
  if (sorte !== 'dotations' || sous !== undefined) return undefined;
  const dotations = entreeDe('creatureTemplates', actuel.id, cat)?.dotations ?? [];
  if (cle === undefined) {
    const ouverts = emplacementsOuverts(dotations, actuel.choix?.dotations ?? {}, cat);
    return ouverts.length ? ouverts.map((e) => ({ valeur: e.adresse, libelle: libelleDeLEmplacement(e, cat), refus: null })) : undefined;
  }
  const e = typeof cle === 'string' ? emplacementsDeDotation(dotations, cat).find((x) => x.adresse === cle) : undefined;
  return e && valeursDeLEmplacement(e, porteur, cat).map((v) => ({
    valeur: v, libelle: libelleDeLaValeur(e, v, cat), refus: refus({ ...actuel, choix: { ...actuel.choix, dotations: { ...actuel.choix?.dotations, [cle]: v } } }),
  }));
}

/** Les profils personnalisés qu'un personnage reçoit (`statblock`) : un profil neuf à son nom (`emptyStatblock`), puis la
 *  copie de sa créature de `cat` (`statblockDeLaCreature`), s'il en porte une, refusée du premier message de son
 *  schéma (`customStatblockSchema`) qu'elle viole. */
function choixDuProfil(ent: SceneEntity, presetDe: ResolveurDePreset, cat: Catalogue): readonly ChoixDuContexte[] {
  const creature = entreeDe('creatures', ent.creature?.id, cat);
  const copie = creature && statblockDeLaCreature(creature, ent.id, sourceDeLaGraine, cat);
  const lue = copie && parserSousCatalogue(customStatblockSchema, copie, cat);
  return [
    { valeur: emptyStatblock(nomDEntite(ent, presetDe, sourceDeLaGraine, cat), cat), libelle: t('ecran.editeur.profil.neuf'), refus: null },
    ...(creature && lue ? [{ valeur: copie, libelle: t('ecran.editeur.profil.copie', { fiche: creature.label }), refus: lue.success ? null : lue.error.issues[0].message }] : []),
  ];
}

/** Les fiches de héros qu'un personnage reçoit (`heros`) : la copie de chaque prétiré de `cat` (`ficheDeHerosDuPretire`),
 *  refusée de la faute qui empêche de l'assembler (`refusDeLaFiche`). */
function choixDeLaFicheDeHeros(cat: Catalogue): readonly ChoixDuContexte[] {
  return collectionDuCatalogue('pregens', cat).map((p) => {
    const fiche = ficheDeHerosDuPretire(p);
    return { valeur: fiche, libelle: t('ecran.editeur.profil.copie', { fiche: p.label }), refus: humanizeRefus(refusDeLaFiche(partDeLaFiche(fiche), cat) ?? null, cat) };
  });
}

/** Les choix que la fiche de héros `heros` d'un personnage pose à sa variante (`ficheDeHerosSchema.variante`), sous `cat`,
 *  au chemin `reste` sous elle : absente, chaque variante offerte par son espèce (`variantesDeLEspece`), celle d'un Trait de
 *  mutation à chaque mutation feuille de son Tableau (`mutationAtSpawn`, `mutationsFeuillesDeLaTable`) ; de son Facultatif,
 *  chaque clé offerte (`cleDuTrait`), posée sans la mutation du précédent (`exclusDeLEntite`) ; de sa mutation, chaque
 *  feuille du Tableau du Facultatif choisi, aucune s'il n'en porte pas ; chacun refusé de la faute qui refuse la fiche qui
 *  le porte (`refusDeLaFiche`). #6003 ; #6048 */
function choixDeLaVariante(heros: FicheDeHerosEcrite, reste: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [cle, ...plus] = reste;
  if (plus.length || (cle !== undefined && cle !== 'facultatif' && cle !== 'mutation')) return undefined;
  const espece = especeDeLaFiche({ speciesId: heros.species.id }, cat);
  const offertes = espece ? variantesDeLEspece(espece, cat) : [];
  const tableDe = (facultatif: string | undefined) => {
    const pose = offertes.find((p) => cleDuTrait(p) === facultatif);
    return pose && entreeDe('traits', pose.id, cat)?.capabilities?.mutationAtSpawn;
  };
  const choixDe = (variante: ReferenceDeVariante, valeur: unknown): ChoixDuContexte => {
    const pose = espece && poseDeLaVariante(espece, variante, cat);
    return { valeur, libelle: pose ? traitLisible(pose, undefined, cat) : variante.facultatif, refus: humanizeRefus(refusDeLaFiche({ ...partDeLaFiche(heros), variante }, cat) ?? null, cat) };
  };
  if (cle === 'mutation') {
    const facultatif = heros.variante?.facultatif ?? '';
    const table = tableDe(facultatif);
    return table ? mutationsFeuillesDeLaTable(table, cat).map((mutation) => choixDe({ facultatif, mutation }, mutation)) : [];
  }
  const cles = offertes.map((p) => garanti(cleDuTrait(p), p.id, 'clé de la variante'));
  if (cle === 'facultatif') return cles.map((facultatif) => choixDe({ facultatif }, facultatif));
  return cles.flatMap((facultatif) => {
    const table = tableDe(facultatif);
    const references: ReferenceDeVariante[] = table ? mutationsFeuillesDeLaTable(table, cat).map((mutation) => ({ facultatif, mutation })) : [{ facultatif }];
    return references.map((r) => choixDe(r, r));
  });
}

/** Une option de création prise par la fiche de héros (`ficheDeHerosSchema.options`). */
type OptionDeLaFiche = NonNullable<FicheDeHerosEcrite['options']>[number];

/** Les choix que la fiche de héros `heros` d'un personnage pose à ses options de création (`ficheDeHerosSchema.options`),
 *  sous `cat`, au rang `reste` : chaque rangée des options offertes (`optionsOffertes`) que la fiche ne prend pas à un autre
 *  rang, celle qui tire une mutation à chaque feuille de son Tableau (`tableDeMutation`) ; sous une clé de l'option prise à
 *  ce rang, la valeur qu'y porte chacun de ces choix égal à elle à toute autre clé ; chacun refusé de la faute qui refuse la
 *  fiche qui le porte (`refusDeLaFiche`). #7492 */
function choixDesOptionsDeLaFiche(heros: FicheDeHerosEcrite, reste: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [rang, cle, ...plus] = reste;
  const prises = heros.options ?? [];
  if (typeof rang !== 'number' || rang > prises.length || plus.length) return undefined;
  const fiche = partDeLaFiche(heros);
  const sujet = sujetDesOptions({ speciesId: fiche.speciesId, careerId: Object.keys(fiche.parcours.carrieres)[0] }, cat);
  const choix = optionsOffertes(sujet, cat).filter((o) => !prises.some((p, i) => p.id === o.id && i !== rang)).flatMap((option) => option.rangees.flatMap((rangee) => {
    const table = tableDeMutation({ option, rangee });
    return (table ? mutationsFeuillesDeLaTable(table, cat).map((id) => garanti(entreeDe('mutations', id, cat), id, 'mutation de la table')) : [undefined]).map((mutation) => {
      const valeur: OptionDeLaFiche = { id: option.id, rangee: rangee.id, ...(mutation && { mutation: mutation.id }) };
      const libelle = [option.label, rangee.label, ...(mutation ? [mutation.label] : [])].filter((l, i, tous) => tous.indexOf(l) === i).join(' : ');
      return { valeur, libelle, refus: humanizeRefus(refusDeLaFiche({ ...fiche, options: [...prises.slice(0, rang), valeur, ...prises.slice(rang + 1)] }, cat) ?? null, cat) };
    });
  }));
  if (cle === undefined) return choix;
  const prise = prises[rang];
  if (!prise || (cle !== 'id' && cle !== 'rangee' && cle !== 'mutation')) return undefined;
  const autresCles = (['id', 'rangee', 'mutation'] as const).filter((k) => k !== cle);
  return choix.filter(({ valeur }) => valeur[cle] !== undefined && autresCles.every((k) => valeur[k] === prise[k])).map((c) => ({ ...c, valeur: c.valeur[cle] }));
}

/** L'apparence des objets d'un personnage, par objet (`EntityAppearance.apparencesObjets`). */
const APPARENCES_D_OBJETS = ['appearance', 'apparencesObjets'] as const;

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

/** Les munitions du coffre d'une pièce `trappingId` : chaque munition du catalogue qu'elle charge (`chargeLArme`).
 *  MDG 57 l.45-59 */
function munitionsDeLaPiece(trappingId: string, cat: Catalogue): ChoixDuContexte[] {
  const piece = { trappingId, subType: entreeDe('siegeEngines', trappingId, cat)?.subType?.id };
  const objetDe = (id: string) => entreeDe('trappings', id, cat);
  return trappingsInstanciables(cat)
    .filter((m) => chargeLArme(objetDe, { trappingId: m.id, subType: m.subType?.id }, piece, cat) && gabaritDObjet(m.id, objetDe, undefined, cat)?.kind === 'ammo')
    .map((m) => ({ valeur: m.id, libelle: m.label, refus: null }));
}

/** Les choix que le contexte de la coque `ent`, dans le cadre `cadre`, pose à ses postes, sous eux au chemin `reste` : au
 *  rang qui suit le dernier, un poste neuf par engin de siège (`siegeEngines`) ; de la pièce d'un poste, chaque engin de
 *  siège ; d'un de ses servants, chaque personnage de la scène sans coque et chaque emplacement du groupe, hors des autres servants de la
 *  coque, le courant restant offert ; des clés de son coffre, les munitions de sa pièce (`munitionsDeLaPiece`) ; de sa munition choisie,
 *  posée entière ou par son identifiant, chaque munition de son coffre. MDG 57 */
function choixDesPostes(ent: SceneEntity, reste: readonly Segment[], { scene, projet: { narratif }, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const postes = ent.postes ?? [];
  const [rang, cle, element, ...plus] = reste;
  if (typeof rang !== 'number' || plus.length) return undefined;
  const engins = (valeur: (id: string) => unknown) => collectionDuCatalogue('siegeEngines', catalogue).map((e) => ({ valeur: valeur(e.id), libelle: libelleDAuteur(e, catalogue), refus: null }));
  if (cle === undefined) return rang === postes.length ? engins((id) => ({ engin: { id } })) : undefined;
  const poste = postes[rang];
  if (!poste) return undefined;
  if (cle === 'engin' && (element === undefined || element === 'id')) return engins((id) => element === undefined ? { id } : id);
  if (cle === 'munitions' && element === undefined) return munitionsDeLaPiece(poste.engin.id, catalogue);
  if (cle === 'selectedAmmo' && (element === undefined || element === 'id')) {
    return Object.keys(poste.munitions ?? {}).map((id) => ({ valeur: element === undefined ? { id } : id, libelle: libelleDe('trappings', id, catalogue), refus: null }));
  }
  if (cle !== 'servants' || typeof element !== 'number') return undefined;
  const servants = postes.flatMap((p) => p.servants ?? []);
  const courant = poste.servants?.[element];
  const libre = (a: ActeurDeScene) => (courant && memeActeur(a, courant)) || !servants.some((x) => memeActeur(a, x));
  return acteursOfferts(
    scene.entities.filter((e) => e.kind === 'personnage' && !e.vehicule), servants,
    (e) => nomDEntite(e, presetDuNarratif(narratif), sourceDeLaGraine, catalogue) ?? t('ecran.editeur.entite.personnage'),
  ).filter(({ acteur }) => libre(acteur)).map(({ acteur, nom }) => ({ valeur: acteur, libelle: nom, refus: null }));
}

/** La coque de `scene` dont le personnage `ent` est membre d'équipage. */
const coqueABord = (scene: Scene, ent: SceneEntity): SceneEntity | undefined => scene.entities.find((e) => idsDesActeurs([], e.equipage).includes(ent.id));

/** Les stations que le personnage `ent` peut tenir : celles qu'ouvre la coque de `cadre` dont il est membre d'équipage
 *  (`stationOuverte`), chacune posée entière ou par son identifiant (`entiere`). #7491 */
function choixDeLaStation(ent: SceneEntity, entiere: boolean, { scene, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] {
  const coque = coqueABord(scene, ent);
  const traits = hullNavalTraits({ creatureId: coque?.vehicule?.id, upgrades: coque?.upgrades }, catalogue);
  return collectionDuCatalogue('stations', catalogue)
    .filter((st) => stationOuverte(coque?.vehicule?.id, traits, st.id, catalogue))
    .map((st) => ({ valeur: entiere ? { id: st.id } : st.id, libelle: st.label, refus: null }));
}

/** Les choix que le contexte d'un personnage pose au chemin `chemin` de sa donnée, dans le cadre `cadre` : ceux de son
 *  profil personnalisé (`choixDuProfil`), de sa fiche de héros (`choixDeLaFicheDeHeros`) et de sa variante (`choixDeLaVariante`), de ses options de création (`choixDesOptionsDeLaFiche`), de ses postes (`choixDesPostes`), de sa station (`choixDeLaStation`), de l'établissement qu'il tient (`choixDeLEtablissement`), de l'apparence de ses objets
 *  (`APPARENCES_D_OBJETS`, `choixDesApparencesDObjets`), les armes de ce qu'il déclare dans sa scène
 *  (`armesDEntite`, `equipementDAuteurDe`), de ses Caractéristiques aléatoires (`choixDuTirage`), d'un sort choisi
 *  (`choixDesSorts`), de ses options (`choixDesOptions`). */
function choixDuPersonnage(ent: SceneEntity, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const { narratif } = cadre.projet;
  if (chemin.length === 1 && chemin[0] === 'statblock') return choixDuProfil(ent, presetDuNarratif(narratif), cadre.catalogue);
  if (chemin.length === 1 && chemin[0] === 'heros') return choixDeLaFicheDeHeros(cadre.catalogue);
  if (chemin[0] === 'heros' && chemin[1] === 'variante' && ent.heros) return choixDeLaVariante(ent.heros, chemin.slice(2), cadre.catalogue);
  if (chemin[0] === 'heros' && chemin[1] === 'options' && ent.heros) return choixDesOptionsDeLaFiche(ent.heros, chemin.slice(2), cadre.catalogue);
  if (chemin[0] === 'postes') return choixDesPostes(ent, chemin.slice(1), cadre);
  if (chemin[0] === 'station') return choixDeLaStation(ent, chemin.length === 1, cadre);
  if (chemin[0] === 'etablissement') return choixDeLEtablissement(chemin.length === 1, cadre);
  if (memeJsonCanonique(chemin, CARACTERISTIQUES_ALEATOIRES)) return choixDuTirage(ent, cadre);
  if (APPARENCES_D_OBJETS.every((cle, i) => chemin[i] === cle)) {
    const objet = objetDuNarratif(narratif, cadre.catalogue);
    return choixDesApparencesDObjets(
      () => armesDEntite(objet, ent.creature?.id, equipementDAuteurDe(ent, cadre.scene), cadre.catalogue),
      objet, chemin.slice(APPARENCES_D_OBJETS.length), cadre.catalogue,
    );
  }
  if (GABARITS.every((cle, i) => chemin[i] === cle)) return choixDesGabarits(ent, chemin.slice(GABARITS.length), cadre.catalogue);
  const [rang, ...reste] = chemin.slice(SORTS_CHOISIS.length);
  const sorts = SORTS_CHOISIS.every((cle, i) => chemin[i] === cle) && typeof rang === 'number' && !reste.length;
  return sorts ? choixDesSorts(ent, rang, narratif, cadre.catalogue) : choixDesOptions(ent, chemin, cadre.catalogue);
}

/** Les établissements qu'une entité peut tenir ou afficher : ceux du lieu où se tient sa scène (`lieuDeLaScene`). */
const etablissementsATenir = ({ scene, projet: { worldMap } }: CadreDuPorteur): readonly PlaceService[] => lieuDeLaScene(worldMap, scene.id)?.services ?? [];

/** L'établissement que tient ou affiche l'entité `ent`, offert si elle en porte un ou si son lieu en a. MyEdO/game#7827 */
const champDeLEtablissement = (ent: SceneEntity, cadre: CadreDuPorteur): CheminsOfferts => (ent.etablissement || etablissementsATenir(cadre).length ? [['etablissement']] : []);

/** Les choix que le contexte d'une entité pose à cet établissement : ceux de son lieu, par leur nom, sinon celui de leur sorte. */
const choixDeLEtablissement = (entiere: boolean, cadre: CadreDuPorteur): readonly ChoixDuContexte[] =>
  etablissementsATenir(cadre).map((sv) => ({ valeur: entiere ? { id: sv.id } : sv.id, libelle: sv.label ?? libelleDe('lieuxServices', sv.kind.id, cadre.catalogue), refus: null }));

/** Le bâtiment dont le décor `ent` fait partie, offert s'il en a un ou si son lieu se bâtit (`MapPlace.croissance`). MyEdO/game#7026 */
const champDuBati = (ent: SceneEntity, { scene, projet: { worldMap } }: CadreDuPorteur): CheminsOfferts => (ent.batiAvec || lieuDeLaScene(worldMap, scene.id)?.croissance ? [['batiAvec']] : []);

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
const ACTIONS_DU_DECOR = ['usable', 'actions'] as const;

/** Les choix que le contexte du décor `ent` pose au chemin `chemin` de sa donnée : à son utilisable absent, puis au rang
 *  qui suit sa dernière action, l'action neuve que ses actions laissent libre (`actionNeuve`), par son identifiant ; à l'établissement qu'il affiche, ceux de son lieu (`choixDeLEtablissement`) ;
 *  au bâtiment dont il fait partie, ceux que son lieu peut porter (`choixDuBati`). */
function choixDuDecor(ent: SceneEntity, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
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
function choixDuDialogue(dlg: Dialogue, chemin: readonly Segment[]): readonly ChoixDuContexte[] | undefined {
  const [nodes, rang, choices, rangDuChoix, ...reste] = chemin;
  if (nodes !== 'nodes' || typeof rang !== 'number' || reste.length) return undefined;
  const pose = (valeur: { id: string }) => [{ valeur, libelle: valeur.id, refus: null }];
  if (choices === undefined) return rang === dlg.nodes.length ? pose(noeudNeuf(dlg)) : undefined;
  const noeud = dlg.nodes[rang];
  return noeud && choices === 'choix' && rangDuChoix === noeud.choix.length ? pose(choixNeuf(noeud)) : undefined;
}

/** Les champs d'une rencontre que son formulaire offre entiers. */
const CHAMPS_DE_LA_RENCONTRE: CheminsOfferts = [['victoryCondition'], ['onVictory'], ['auRound'], ['camps'], ['surprise'], ['embuscade'], ['maneuverability'], ['threat'], ['terrain'], ['banRanged'], ['siege'], ['dangereuse'], ['butinDesVaincus'], ['couvre'], ['adversaire'], ['depart'], ['grappins'], ['deroute']];

/** #3606, #4227 */
function champsDeLaRencontre(enc: EncounterDef, { scene, catalogue }: CadreDuPorteur): CheminsOfferts {
  const entites = new Map(scene.entities.map((e) => [e.id, e]));
  return [...CHAMPS_DE_LA_RENCONTRE, ...(enc.members ?? []).flatMap((m, i) => {
    const champs: CheminsOfferts = [['members', i, 'mount'], ['members', i, 'ridesEntityId'], ['members', i, 'ops']];
    return m.navireDeCampagne || (m.camp === 'groupe' && estUneCoqueNavale(entites.get(m.entityId.id), catalogue))
      ? [...champs, ['members', i, 'navireDeCampagne']]
      : champs;
  })];
}

/** Les clés de premier niveau que déclare le schéma `schema`, hors des clés `exclues`, chacune en champ offert entier. */
const champsSauf = (schema: unknown, exclues: readonly string[]): CheminsOfferts =>
  champsDeclares(schema)!.flatMap(([cle]) => (exclues.includes(cle) ? [] : [[cle]]));

/** Les champs qu'offre le formulaire d'un lieu : chacun de son schéma, hors de son identifiant, de sa position sur la
 *  carte (`pos`, donnée spatiale), de ses établissements et de ses points d'intérêt ; de chacun de ses établissements, à
 *  son rang, son nom, son accès réservé (`champsDAcces`), son tenant, sa réserve au bien d'un héros, ses factions présentes, sa scène, ses offres et, s'il est tiré, ses étapes parties (`tirageDEtablissementSchema`), son type et son identifiant posés à sa création
 *  (`etablissementAjoute`), son niveau si sa sorte se développe, son ravitaillement en plus si son niveau en apporte
 *  (`apportDuNiveau`, Lustria 87 l.127), sa Bénédiction si sa sorte la lit (`litLaBenediction`, Lustria 86 l.82), son dieu
 *  si elle le lit aussi ou si elle est consacrée (LDB 40 l.50), les
 *  issues de son évasion si sa sorte est une prison (DSLF 095 l.19-27), et, s'il héberge
 *  (`estUnHebergement`), la qualité de son repos et, de chacun de ses couchages déclarés, à son rang, chaque champ hors de
 *  son identifiant, le couchage s'ajoutant et se retirant par ses écrivains (`couchageAjoute`, `couchageRetire`) ; de chacun de
 *  ses points d'intérêt, à son rang, son icône et, s'il mène à une scène, son nom, sa position posée au plan, sa cible
 *  par son écrivain (`ciblerPoi`). #3606 #4277 MyEdO/game#5474 MyEdO/game#5484 */
const CHAMPS_DE_LA_CALE_SECHE = ['constructeurDeBateaux', 'materiauxCaleSeche'] as const;
const CHAMPS_DU_LIEU = champsSauf(mapPlaceSchema, ['id', 'pos', 'services', 'poi', ...CHAMPS_DE_LA_CALE_SECHE]);
const CHAMPS_DU_COUCHAGE = champsSauf(couchageDAubergeSchema, ['id']);
/** De chacun des couchages d'auberge déclarés `couchages` d'un repos au chemin `repos`, à son rang, chaque champ hors de son
 *  identifiant (`CHAMPS_DU_COUCHAGE`) : ceux d'un établissement (`champsDuLieu`) et ceux de la scène. #4277 #5149 */
const champsDesCouchages = (repos: Segment[], couchages: readonly unknown[] | undefined): CheminsOfferts =>
  (couchages ?? []).flatMap((_, j) => CHAMPS_DU_COUCHAGE.map(([cle]) => [...repos, 'couchages', j, cle]));
/** Les niveaux que la sorte de l'établissement `sv` déclare (`lieux-services.json`). */
const niveauxDeLaSorte = (sv: PlaceService, catalogue: Catalogue) => entreeDe('lieuxServices', sv.kind.id, catalogue)?.niveaux ?? [];
const champsDuLieu = (lieu: MapPlace, { catalogue }: CadreDuPorteur): CheminsOfferts => [
  ...CHAMPS_DU_LIEU,
  ...(lieu.amarrage === 'cale-seche' ? CHAMPS_DE_LA_CALE_SECHE.map((champ) => [champ]) : []),
  ...(lieu.services ?? []).flatMap((sv, i) => [
    ['services', i, 'label'],
    ['services', i, 'hostLine'],
    ['services', i, 'adapteDe'],
    ['services', i, 'when'],
    ['services', i, 'refus'],
    ['services', i, 'tenant'],
    ['services', i, 'bienDeHeros'],
    ['services', i, 'presences'],
    ['services', i, 'scene'],
    ['services', i, 'echelon'],
    ...(sv.echelon ? [['services', i, 'savoirVivre'], ['services', i, 'habitue'], ['services', i, 'accueil']] : []),
    ['services', i, 'offres'],
    ...(sv.tirage ? [['services', i, 'tirage', 'parties']] : []),
    ...(niveauxDeLaSorte(sv, catalogue).length ? [['services', i, 'niveau']] : []),
    ...(apportDuNiveau(sv, catalogue) > 0 ? [['services', i, 'ravitaillementEnPlus']] : []),
    ...(litLaBenediction(sv.kind.id, catalogue) ? [['services', i, 'benediction'], ['services', i, 'dieu']] : entreeDe('lieuxServices', sv.kind.id, catalogue)?.consacre ? [['services', i, 'dieu']] : []),
    ...(['prison', 'maitre'].includes(entreeDe('lieuxServices', sv.kind.id, catalogue)?.geole ?? '') ? [['services', i, 'evasion']] : []),
    ...(estUnHebergement(sv, catalogue) ? [['services', i, 'rest', 'qualiteDuRepos'], ...champsDesCouchages(['services', i, 'rest'], sv.rest?.couchages)] : []),
  ]),
  ...(lieu.poi ?? []).flatMap((p, i) => [...(p.sceneId ? [['poi', i, 'label']] : []), ['poi', i, 'icon']]),
];

/** Les champs qu'offre le formulaire d'une route : chacun de son schéma, hors de son identifiant, de ses extrémités et
 *  de son sens, que pose sa liaison (`lierLieux`), et de ses points, posés au pointeur, que retire son retrait déclaré. #3606 ; MyEdO/game#5629 */
const CHAMPS_DE_LA_ROUTE = champsSauf(mapRouteSchema, ['id', 'a', 'b', 'from', 'points']);

/** Les champs d'une région que pose un geste au pointeur, son contour (donnée spatiale, tracé au pointeur) et son plan
 *  (donné par « Donner un plan », son symbole glissé au pointeur) : hors de son formulaire, chacun se retire par son
 *  retrait déclaré. MyEdO/game#5490 MyEdO/game#4277 */
const CHAMPS_POSES_DE_LA_REGION = ['contour', 'plan'] as const satisfies readonly (keyof Region)[];

/** Les champs qu'offre le formulaire d'une région : chacun de son schéma, hors de son identifiant, que change son
 *  renommage, et de ses champs posés au pointeur (`CHAMPS_POSES_DE_LA_REGION`) ; d'une région à plan, s'y ajoute le motif
 *  de son symbole (`plan.motif`). MyEdO/game#5490 MyEdO/game#4277 MyEdO/game#7024 */
const CHAMPS_DE_LA_REGION = champsSauf(regionSchema, ['id', ...CHAMPS_POSES_DE_LA_REGION]);

/** Les deux tenues d'une région, dont le schéma n'admet qu'une : poser l'une retire l'autre. MyEdO/game#7563 */
const TENUES_DE_LA_REGION: readonly Segment[] = ['tenant', 'chefLieu'] as const satisfies readonly (keyof Region)[];
const exclusDeLaRegion = ([champ]: readonly Segment[], valeur: unknown): CheminsOfferts =>
  (valeur !== undefined && TENUES_DE_LA_REGION.includes(champ) ? TENUES_DE_LA_REGION.filter((tenue) => tenue !== champ).map((tenue) => [tenue]) : []);
/** Les champs du terrain nu du décor au chemin `decor` de son porteur : son milieu et la provenance de celui-ci.
 *  MyEdO/game#7466 */
const champsDuTerrainNu = (...decor: string[]) => (['milieu', 'provenanceDuMilieu'] as const satisfies readonly (keyof DecorDeCarte)[]).map((champ) => [...decor, champ]);

/** Les choix du contexte d'une région `region` au chemin `chemin` : de sa parente, chaque région de la carte qui ne la
 *  contiendrait pas par ses parentes, ni elle-même ni l'une de ses sous-régions (`dansLaRegion`), posée entière
 *  (`{ id }`) ou par son identifiant. MyEdO/game#5490 */
function choixDeLaRegion(region: Region, chemin: readonly Segment[], { projet }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (chemin[0] !== 'parent') return undefined;
  const carte = { regions: projet.worldMap?.regions };
  return (carte.regions ?? []).filter((r) => !dansLaRegion(carte, region.id, r)).map((r) => ({ valeur: chemin.length > 1 ? r.id : { id: r.id }, libelle: r.label, refus: null }));
}

/** Les points d'entrée de la scène `id` du cadre `cadre`, chacun par son nom. */
const entreesDeLaScene = (id: string | undefined, { projet }: CadreDuPorteur): readonly ChoixDuContexte[] =>
  Object.keys(projet.scenes.find((sc) => sc.id === id)?.entryPoints ?? {}).map((nom) => ({ valeur: nom, libelle: nom, refus: null }));

/** Les profils neufs qu'un lieu reçoit à son port et à son marché absents (`portNeuf`, `marcheNeuf`), chacun son libellé. */
const PROFILS_NEUFS_DU_LIEU = {
  port: { neuf: portNeuf, libelle: 'ecran.editeur.lieu.portNeuf' },
  market: { neuf: marcheNeuf, libelle: 'ecran.editeur.lieu.marcheNeuf' },
} as const;

/** Les ports du catalogue qu'un lieu reçoit à son port absent : chaque port de l'Index (`navalPorts`), son profil
 *  entier tiré du catalogue (`resolvePortRef`). MDG 78-81 */
const portsDuCatalogue = (cat: Catalogue): readonly ChoixDuContexte[] =>
  collectionDuCatalogue('navalPorts', cat).map((p) => ({ valeur: resolvePortRef({ navalPort: { id: p.id } }, cat), libelle: `${p.label} (${p.region})`, refus: null }));

/** Les offres d'un établissement (`PlaceService.offres`). */
const OFFRES = ['offres'] as const;

/** Les sièges du gouvernement d'un lieu (`Gouvernement.sieges`). */
const SIEGES = ['sieges'] as const;

/** Les choix que le contexte de l'établissement `sv` pose au chemin `chemin` de sa donnée : à ses offres absentes, puis au
 *  rang qui suit sa dernière offre, l'offre neuve que ses offres laissent libre (`offreNeuve`), par son identifiant. #5476 */
function choixDesOffres(sv: PlaceService | undefined, chemin: readonly Segment[]): readonly ChoixDuContexte[] | undefined {
  const offres = sv?.offres ?? [];
  const neuve = offreNeuve(offres);
  if (chemin.length === 1 && chemin[0] === OFFRES[0]) return sv?.offres ? undefined : [{ valeur: [neuve], libelle: neuve.id, refus: null }];
  return auRangNeuf(chemin, OFFRES, offres.length) ? poseNeuf(neuve) : undefined;
}

/** Les choix que le contexte du lieu `lieu` pose au chemin `chemin` de sa donnée : au niveau d'un établissement, chaque
 *  niveau que sa sorte déclare (`niveauxDeLaSorte`) ; à son point d'entrée, ceux de sa scène (`entreesDeLaScene`) ; à
 *  son port ou à son marché absent, son profil neuf (`PROFILS_NEUFS_DU_LIEU`), et, au port, chaque port du catalogue
 *  (`portsDuCatalogue`) ; au rang qui suit le dernier siège de son gouvernement, le siège neuf (`siegeNeuf`). #3606 ;
 *  MyEdO/game#5479 */
function choixDuLieu(lieu: MapPlace, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const [cle, ...reste] = chemin;
  const service = cle === 'services' && typeof reste[0] === 'number' ? lieu.services?.[reste[0]] : undefined;
  if (service && reste.length === 2 && reste[1] === 'niveau') {
    return niveauxDeLaSorte(service, cadre.catalogue).map((_, k) => ({ valeur: k + 1, libelle: t('codex.fiche.niveauN', { n: k + 1 }), refus: null }));
  }
  if (cle === 'services' && typeof reste[0] === 'number') return choixDesOffres(service, reste.slice(1));
  const sieges = lieu.gouvernement?.sieges ?? [];
  if (cle === 'gouvernement' && auRangNeuf(reste, SIEGES, sieges.length)) return poseNeuf(siegeNeuf(sieges));
  if (reste.length) return undefined;
  if (cle === 'entry') return entreesDeLaScene(lieu.scene.id, cadre);
  if ((cle !== 'port' && cle !== 'market') || lieu[cle] !== undefined) return undefined;
  const { neuf, libelle } = PROFILS_NEUFS_DU_LIEU[cle];
  return [{ valeur: neuf(), libelle: t(libelle), refus: null }, ...(cle === 'port' ? portsDuCatalogue(cadre.catalogue) : [])];
}

/** Les lieux d'où part un billet de la route `route` (`routeBilletSchema.depuis`) : son lieu de départ si elle est à sens
 *  unique (`from`), sinon chacune de ses extrémités, chacun posé entier (`{ id }`) ou par son identifiant (`id`, `cle`). */
const departsDuBillet = (route: MapRoute, cle: Segment | undefined, { projet }: CadreDuPorteur): readonly ChoixDuContexte[] =>
  (route.from ? [route.from] : [route.a, route.b]).map(({ id }) => ({ valeur: cle === undefined ? { id } : id, libelle: projet.worldMap?.places.find((p) => p.id === id)?.label ?? id, refus: null }));

/** Les modes de la route `route` que retient `retenu`, chacun à son libellé (`travelModeLabels`). */
function modesDeLaRoute(route: MapRoute, cat: Catalogue, retenu: (mode: string) => boolean = () => true): ChoixDuContexte[] {
  const libelles = travelModeLabels(cat);
  return route.modes.filter(retenu).map((mode) => ({ valeur: mode, libelle: libelles[mode] ?? mode, refus: null }));
}

/** Les modes de voyage catalogués ou réservés, hors des doublons de la route. */
const modesDeVoyage = (route: MapRoute, rang: number, cat: Catalogue): ChoixDuContexte[] =>
  Object.entries(travelModeLabels(cat))
    .filter(([mode]) => mode === route.modes[rang] || !route.modes.some((m) => m === mode))
    .map(([valeur, libelle]) => ({ valeur, libelle, refus: null }));

/** Les clés des prix d'un billet en `mode` (`prixParClasseSchema`) : chaque classe de passage de son véhicule. */
const classesDuBillet = (mode: Segment, cat: Catalogue): ChoixDuContexte[] =>
  (typeof mode === 'string' ? vehicleTravel(mode, cat)?.classes ?? [] : []).map((c) => ({ valeur: c.id, libelle: c.label, refus: null }));

/** Les routes que la suite du billet en `mode` de la route `route` couvre au rang `rang` : chaque autre route de la carte
 *  qui offre ce mode, hors de celles que sa suite couvre déjà, la courante restant offerte, chacune nommée par ses
 *  extrémités. EDO 09 l.65 */
function suitesDuBillet(route: MapRoute, mode: Segment, rang: number, { projet }: CadreDuPorteur): ChoixDuContexte[] {
  const carte = projet.worldMap;
  const suite = route.billets?.[mode]?.suite ?? [];
  const nom = (ref: { id: string }) => carte?.places.find((p) => p.id === ref.id)?.label ?? ref.id;
  return (carte?.routes ?? [])
    .filter((r) => r.id !== route.id && r.modes.some((m) => m === mode) && (r.id === suite[rang] || !suite.includes(r.id)))
    .map((r) => ({ valeur: r.id, libelle: `${nom(r.a)} → ${nom(r.b)}`, refus: null }));
}

/** Les choix que le contexte d'un billet de la route `route`, en `mode`, pose sous lui au chemin `reste` : ses départs
 *  (`departsDuBillet`) ; les routes de sa suite (`suitesDuBillet`) ; les clés de son prix et de celui de chaque palier
 *  de son marchandage (`classesDuBillet`). EDO 09 l.65 */
function choixDuBillet(route: MapRoute, mode: Segment, reste: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const [cle, ...sous] = reste;
  if (cle === 'depuis' && (sous.length === 0 || (sous.length === 1 && sous[0] === 'id'))) return departsDuBillet(route, sous[0], cadre);
  if (cle === 'price' && !sous.length) return classesDuBillet(mode, cadre.catalogue);
  if (cle === 'suite' && sous.length === 1 && typeof sous[0] === 'number') return suitesDuBillet(route, mode, sous[0], cadre);
  const [paliers, rang, prix, ...plus] = sous;
  return cle === 'marchandage' && paliers === 'paliers' && typeof rang === 'number' && prix === 'price' && !plus.length ? classesDuBillet(mode, cadre.catalogue) : undefined;
}

/** Les choix que le contexte de la route `route` pose au chemin `chemin` de sa donnée : chacun de ses modes
 *  (`modesDeVoyage`) ; les clés de ses billets, chacun
 *  de ses modes à passage payant (`vehicleTravel`), et sous l'un d'eux, ceux du billet (`choixDuBillet`) ; les clés de
 *  sa vitesse, chacun de ses modes ; au rang qui suit sa dernière péripétie, la péripétie neuve (`peripetieNeuve`) ; à
 *  son embuscade, de son point d'entrée, ceux de sa scène (`entreesDeLaScene`), de sa rencontre, chaque rencontre de sa
 *  scène. #3606 */
function choixDeLaRoute(route: MapRoute, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const [ambush, cle, ...reste] = chemin;
  if (ambush === 'billets') return cle === undefined ? modesDeLaRoute(route, cadre.catalogue, (mode) => vehicleTravel(mode, cadre.catalogue) !== undefined) : choixDuBillet(route, cle, reste, cadre);
  if (ambush === 'speed') return cle === undefined ? modesDeLaRoute(route, cadre.catalogue) : undefined;
  if (ambush === 'modes' && typeof cle === 'number' && !reste.length) return modesDeVoyage(route, cle, cadre.catalogue);
  if (ambush === 'perils' && cle === (route.perils?.length ?? 0) && !reste.length) {
    const neuve = peripetieNeuve();
    return [{ valeur: neuve, libelle: neuve.label, refus: null }];
  }
  if (ambush !== 'ambush' || reste.length) return undefined;
  const id = route.ambush?.scene.id;
  if (cle === 'entry') return entreesDeLaScene(id, cadre);
  if (cle !== 'encounter') return undefined;
  return (cadre.projet.scenes.find((sc) => sc.id === id)?.encounters ?? []).map((e) => ({ valeur: e.id, libelle: e.id, refus: null }));
}

/** Les champs qu'offre, sous la sous-collection à clé au chemin `parent`, de ses éléments `elements` de schéma
 *  `schema` : de chacun, à son rang, chaque champ hors de son identifiant, que le geste dédié change en propageant
 *  (`renommerElement`) ; le rang qui suit le dernier, où l'élément neuf s'ajoute. La sous-collection entière n'est pas
 *  offerte : aucun raccourcissement ne la réécrit, son élément se retire par le geste dédié (`retirerElement`). #3606 B8 */
const champsDesElements = (parent: readonly Segment[], schema: unknown, elements: readonly unknown[]): CheminsOfferts =>
  [...elements.flatMap((_, i) => champsSauf(schema, ['id']).map(([cle]) => [...parent, i, cle])), [...parent, elements.length]];

/** Les lignes de l'identité d'un état. */
const LIGNES = [...IDENTITE, 'lignes'] as const;

/** Les champs qu'offre le formulaire d'un indice : chacun de son schéma hors de son identifiant et de ses stades, et
 *  ceux de ses stades (`champsDesElements`). */
const champsDeLIndice = (indice: Indice): CheminsOfferts =>
  [...champsSauf(indiceSchema, ['id', 'stades']), ...champsDesElements(STADES, indiceStadeSchema, indice.stades)];

/** `chemin` est-il, sous `parent`, le rang qui suit les `n` éléments de sa sous-collection ? */
const auRangNeuf = (chemin: readonly Segment[], parent: readonly Segment[], n: number): boolean =>
  chemin.length === parent.length + 1 && parent.every((cle, i) => chemin[i] === cle) && chemin[parent.length] === n;

/** L'élément neuf posé par son identifiant, seul choix. */
const poseNeuf = <V extends { id: string }>(valeur: V): readonly ChoixDuContexte[] => [{ valeur, libelle: valeur.id, refus: null }];

/** Les choix que le contexte de l'indice `indice`, dans le cadre `cadre`, pose au chemin `chemin` de sa donnée : au rang
 *  qui suit son dernier stade, le stade neuf, d'identifiant frais (`idFrais`), à prose vide (`NarratifEditor`, `addStade`) ;
 *  à un de ses renvois (`refs`), chaque autre indice de son narratif, hors de ceux qu'il renvoie déjà, le courant restant
 *  offert. #3606 */
function choixDeLIndice(indice: Indice, chemin: readonly Segment[], { projet: { narratif } }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (auRangNeuf(chemin, STADES, indice.stades.length)) return poseNeuf({ id: idFrais('stade', indice.stades), prose: '' });
  const [refs, rang, ...reste] = chemin;
  if (refs !== 'refs' || typeof rang !== 'number' || reste.length) return undefined;
  const poses = indice.refs ?? [];
  return narratif.indices
    .filter((i) => i.id !== indice.id && (i.id === poses[rang] || !poses.includes(i.id)))
    .map((i) => ({ valeur: i.id, libelle: i.titre || i.id, refus: null }));
}

/** Les champs qu'offre le formulaire d'une Ambition : chacun de son schéma hors de son identifiant et de ses étapes, et
 *  ceux de ses étapes (`champsDesElements`). MyEdO/game#7019 */
const champsDeLAmbition = (ambition: Ambition): CheminsOfferts =>
  [...champsSauf(ambitionSchema, ['id', 'etapes']), ...champsDesElements(ETAPES, etapeDAmbitionSchema, ambition.etapes)];

/** Le choix que le contexte de l'Ambition `ambition`, dans le cadre `cadre`, pose au rang qui suit sa dernière étape :
 *  l'étape neuve, d'identifiant frais parmi les étapes de toutes les Ambitions du narratif (`idFrais`), soldée toujours.
 *  MyEdO/game#7019 */
function choixDeLAmbition(ambition: Ambition, chemin: readonly Segment[], { projet: { narratif } }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (!auRangNeuf(chemin, ETAPES, ambition.etapes.length)) return undefined;
  return poseNeuf({ id: idFrais('etape', ambition.etapes, narratif.ambitions.flatMap((a) => a.etapes)), desc: t('ecran.editeur.narratif.etapeNeuve'), quand: { kind: 'always' } });
}

/** Les emprises de la scène (`Scene.emprises`). */
const EMPRISES = ['emprises'] as const;

/** Le choix que le contexte de la scène `scene`, dans le cadre `cadre`, pose au rang qui suit sa dernière emprise :
 *  l'emprise neuve, de valeur neuve tirée de son schéma (`valeurNeuveDe`), d'identifiant frais (`idFrais`), son contour le
 *  carré d'une case au coin du plan, que le formulaire déplace ; au rang qui suit son dernier quai ou son dernier ponton, le
 *  sien, d'identifiant frais parmi les deux, sa géométrie à l'origine du plan relevé ; au rang qui suit son dernier
 *  tracé d'un genre du terrain (`LISTES_DU_TERRAIN`), le sien, du même carré ; au rang qui suit son dernier bâtiment,
 *  un bâtiment neuf fait de la première emprise libre, et sous l'un d'eux ses éléments neufs (`choixDuBatiment`). */
function choixDeLaScene(scene: Scene, chemin: readonly Segment[], { catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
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
function champsDeLEtat(etat: EtatNarratif, { catalogue }: CadreDuPorteur): CheminsOfferts {
  const identite = identiteDe(etat);
  const forme = champsSauf(formeAuPoint(formeDEtatSchema, etat.forme, catalogue)!.noeud, ['kind', 'valeurs', ...(identite ? ['identite'] : [])]).map((c) => ['forme', ...c]);
  const valeurs = FORMES_D_ETAT[etat.forme.kind].valeursDeclarees ? champsDesElements(VALEURS_D_ETAT, valeurDEtatSchema, valeursDeclarees(etat)) : [];
  return [...champsSauf(etatNarratifSchema, ['id', 'forme']), ...forme, ...valeurs, ...(identite ? champsDeLIdentite(identite) : [])];
}

/** Les retraits déclarés de l'état `etat` : son identité, et chacune de ses lignes. */
const retraitsDeLEtat = (etat: EtatNarratif): CheminsOfferts => {
  const identite = identiteDe(etat);
  return identite ? [IDENTITE, ...identite.lignes.map((_, j) => [...LIGNES, j])] : [];
};

/** Les choix que le contexte de l'état `etat` pose au chemin `chemin` de sa donnée : au rang qui suit sa dernière valeur
 *  déclarée, la valeur neuve, d'identifiant frais (`idFrais`), libellée de son rang (`NarratifEditor`, « Ajouter une
 *  valeur ») ; à son identité absente, l'identité neuve (`identiteNeuve`) ; au rang qui suit son dernier repère, le
 *  repère neuf (`repereNeuf`) ; au rang qui suit sa dernière ligne, chaque ligne neuve (`lignesNeuves`) d'une race du catalogue, libellée de
 *  son espèce et de son sexe, que l'écriture de l'état couvre (`etatCouvert`). #3606 */
function choixDeLEtat(etat: EtatNarratif, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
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
function choixDuPreset(preset: PresetPnj, chemin: readonly Segment[], { projet: { narratif }, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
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

const leTitre = ({ titre }: { titre: string }): string => titre;
const leLibelle = ({ label }: { label: string }): string => label;

/** Une route se nomme de ses deux lieux. */
function nomDeLaRoute(route: MapRoute, { projet: { worldMap } }: CadreDuPorteur): string {
  const [de, vers] = [route.a, route.b].map(({ id }) => worldMap?.places.find((p) => p.id === id)?.label ?? id);
  return t('ecran.editeur.logique.route.nom', { de, vers });
}

const LIBELLE_DES_MOTIFS = libellesDesMotifs('seme', 'symbole', 'aplat', 'trace');
/** Un élément du décor se nomme de son motif et du lieu qu'il montre. */
function nomDuMotifPose({ motif, lieu }: PoseDeCarte | ZoneDeCarte | TraceDeCarte, { catalogue }: CadreDuPorteur): string {
  const nom = LIBELLE_DES_MOTIFS[motif], du = entreeDe('locations', lieu?.id, catalogue)?.label;
  return du ? t('ecran.editeur.logique.motifDuLieu', { motif: nom, lieu: du }) : nom;
}

/** Ce que déclare le formulaire d'une entrée de chaque registre créable du narratif (`RegistreCreable`) : son schéma,
 *  ses champs, chacun hors de son identifiant, que le renommage propage (`renommeAuProjet`), et les choix de son
 *  contexte ; d'un indice, ses champs (`champsDeLIndice`) aux choix de son contexte (`choixDeLIndice`) ; d'un PNJ, les
 *  choix du sien (`choixDuPreset`) ; d'un état, ses champs (`champsDeLEtat`), ses retraits déclarés (`retraitsDeLEtat`)
 *  et les choix de son contexte (`choixDeLEtat`) ; d'un objet, ses champs hors aussi de son enveloppe de catalogue
 *  (`type`, que pose son corps neuf). */
const FORMULAIRES_DES_REGISTRES: { readonly [R in RegistreCreable]: Pick<FormulaireDuPorteur<DonneeDuPorteur[R]>, 'schema' | 'champs' | 'retraits' | 'choix' | 'nom'> } = {
  affaires: { schema: affaireSchema, nom: leTitre, champs: () => champsSauf(affaireSchema, ['id']) },
  indices: { schema: indiceSchema, nom: leTitre, champs: champsDeLIndice, choix: choixDeLIndice },
  presetsPnj: { schema: presetPnjSchema, nom: (preset, { catalogue }) => preset.profil?.label ?? entreeDe('creatures', preset.base?.id, catalogue)?.label, champs: () => champsSauf(presetPnjSchema, ['id']), choix: choixDuPreset },
  documents: { schema: documentNarratifSchema, nom: leTitre, champs: () => champsSauf(documentNarratifSchema, ['id']) },
  etats: { schema: etatNarratifSchema, nom: leLibelle, champs: champsDeLEtat, retraits: retraitsDeLEtat, choix: choixDeLEtat },
  ambitions: { schema: ambitionSchema, nom: leTitre, champs: champsDeLAmbition, choix: choixDeLAmbition },
  origines: { schema: origineSchema, champs: () => champsSauf(origineSchema, ['id']) },
  clotures: { schema: clotureSchema, nom: leTitre, champs: () => champsSauf(clotureSchema, ['id']) },
  objets: {
    schema: trappingEntree,
    nom: leLibelle,
    champs: () => champsSauf(trappingEntree, ['id', 'type', ...CHAMPS_DE_POSSESSION_RESERVES_AU_CATALOGUE]),
  },
};

/** Le formulaire d'une entrée de chaque registre créable du narratif (`FORMULAIRES_DES_REGISTRES`) : dans la collection
 *  du narratif sous la clé du registre, sélectionnée sous elle, désignée par la portée `narratif`, listé à la zone
 *  Logique. */
const formulairesDesRegistres = tableTotale<RegistreCreable, unknown>(Object.keys(FORMULAIRES_DES_REGISTRES) as RegistreCreable[],
  (registre) => ({ acces: { document: 'narratif', collection: registre }, sel: registre, portee: 'narratif', logique: true, ...FORMULAIRES_DES_REGISTRES[registre] })) as { readonly [R in RegistreCreable]: Omit<FormulaireDuPorteur<DonneeDuPorteur[R]>, 'acces'> & { acces: AccesAuDocument<'narratif', DonneeDuPorteur[R]> } };

/** Le formulaire d'une entité, par son type : d'un personnage, ses champs (`champsDuPersonnage`), aux choix de son
 *  contexte (`choixDuPersonnage`) ; d'un décor, son biais, son échelle, sa surélévation, ses verrous, l'établissement qu'il affiche et ses actions authorées (`ACTIONS_DU_DECOR`), aux choix de son contexte
 *  (`choixDuDecor`), son assise s'écrivant à ses places ; d'un départ de héros, aucun champ. */
const FORMULAIRE_DU_TYPE: { readonly [K in EntityKind]: Omit<FormulaireDuPorteur<SceneEntity>, 'acces' | 'sel' | 'schema' | 'exclus'> } = {
  personnage: { champs: champsDuPersonnage, choix: choixDuPersonnage },
  prop: { champs: (ent, cadre) => [['biaisDeg'], ['echelle'], ['sureleveM'], ['verrous'], ...champDeLEtablissement(ent, cadre), ...champDuBati(ent, cadre), ACTIONS_DU_DECOR], choix: choixDuDecor },
  heroStart: { champs: () => [] },
};

/** Les choix que le narratif `narratif` pose à ses récits de rangée, chaque rangée de table (`rangeesNommees`) sans autre
 *  récit, par son nom : la liste absente et le rang qui suit le dernier, un récit neuf à ce nom ; d'un récit, sa rangée ;
 *  `undefined` d'un autre chemin. MyEdO/game#7827 */
function choixDesRecits(narratif: NarratifBlock, chemin: readonly Segment[], { catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const recits = narratif.recits ?? [];
  const [cle, rang, champ, ...reste] = chemin;
  if (cle !== 'recits' || reste.length || (champ !== undefined && champ !== 'rangee')) return undefined;
  const neuf = champ === undefined;
  if (neuf && (rang === undefined ? narratif.recits !== undefined : rang !== recits.length)) return undefined;
  return rangeesNommees(catalogue)
    .filter(({ rangee }) => !recits.some((r, i) => r.rangee === rangee.id && (neuf || i !== rang)))
    .map(({ rangee }) => {
      const libelle = rangee.label ?? rangee.id;
      const recit = { rangee: rangee.id, prose: libelle };
      return { valeur: !neuf ? rangee.id : rang === undefined ? [recit] : recit, libelle, refus: null };
    });
}

/** Les formulaires tirés du schéma, par sorte de porteur (`FormulaireDuPorteur`). D'une zone d'effet, son Test de
 *  traversée, ses effets à la traversée et à chaque Round, son rendu tant qu'elle dure (#3834), et le sens, le Test et la
 *  réussite de sa barrière (`barriere`) ; d'un déclencheur, le
 *  camp qui le déclenche en combat, sa condition d'entrée et son flux ; d'une entité, celui de son type (`FORMULAIRE_DU_TYPE`) ; d'un dialogue, son nœud de
 *  départ, ses nœuds et les entrées qu'il couvre, aux choix de son contexte (`choixDuDialogue`) ; d'une rencontre, ses
 *  circonstances, sa fin et les entrées qu'elle couvre, et de ses membres leur seule monture (`CHAMPS_DE_LA_RENCONTRE`) ;
 *  de la scène, porteur singulier de son document, son message de départ, son état magique, l'origine de son plan relevé, ses quais, ses pontons et ses bâtiments habités, les champs de ses emprises bâties (`champsDesElements`), aux choix de son contexte
 *  (`choixDeLaScene`), et les champs de ses couchages d'auberge déclarés
 *  (`champsDesCouchages`), le couchage s'ajoutant et se retirant par son écrivain (`PatchDeScene.repos.couchage`) ; d'un lieu, ses champs (`champsDuLieu`), aux
 *  choix de son contexte (`choixDuLieu`) ; d'une route, les siens (`CHAMPS_DE_LA_ROUTE`), aux choix de son contexte
 *  (`choixDeLaRoute`) ; d'une pose, d'une zone et d'un tracé de chaque décor de la carte, le sien et celui du plan de chaque ville, porteurs que le plan désigne et que la zone Logique liste, leur motif et leur
 *  lieu, la densité d'une zone semée, le milieu d'une zone et la largeur d'un tracé ; d'une région, les siens (`CHAMPS_DE_LA_REGION`) et, à plan, le motif de son symbole et le terrain nu de son décor (`champsDuTerrainNu`), aux
 *  choix de son contexte (`choixDeLaRegion`), son contour retiré par son retrait déclaré ; de la carte, porteur singulier de son document, son libellé, ses réglages, son échelle, son lieu de départ et le terrain nu de son décor ; de ses
 *  réglages, porteur singulier de leur document, ses axes actifs ; d'une entrée de chaque registre créable du narratif,
 *  le sien (`formulairesDesRegistres`) ; d'un écart, son motif, son entrée se changeant par le renommage ; du narratif,
 *  porteur singulier de son document, son ouverture. Chacun déclare la portée des avertissements qui le
 *  désignent ; ceux de la carte, la portée `worldMap` ; ceux du narratif, la portée `narratif`. */
export const FORMULAIRES: { readonly [S in SorteDePorteur]: FormulaireDuPorteur<DonneeDuPorteur[S]> } = {
  zone: { acces: { document: 'scene', collection: 'effectZones' }, sel: 'effectZone', schema: sceneEffectZoneSchema, champs: (zone) => [['crossTest'], ['onCross'], ...(zone.onCross ? [['franchit']] : []), ['perRound'], ['rendu'], ['who'], ...(zone.barriere ? [['barriere', 'deuxSens'], ['barriere', 'test'], ['barriere', 'reussite'], ['barriere', 'echec']] : [])] },
  declencheur: { acces: { document: 'scene', collection: 'triggers' }, sel: 'trigger', schema: triggerSchema, portee: 'trigger', logique: true, champs: () => [['camp'], ['when'], ['flow']] },
  entite: {
    acces: { document: 'scene', collection: 'entities' },
    sel: 'entity',
    portee: 'entity',
    schema: sceneEntitySchema,
    champs: (ent, cadre) => FORMULAIRE_DU_TYPE[ent.kind].champs(ent, cadre),
    choix: (ent, chemin, cadre) => FORMULAIRE_DU_TYPE[ent.kind].choix?.(ent, chemin, cadre),
    exclus: exclusDeLEntite,
  },
  dialogue: { acces: { document: 'scene', collection: 'dialogues' }, sel: 'dialogue', schema: dialogueSchema, portee: 'dialogue', logique: true, champs: () => [['start'], ['reprises'], ['nodes'], ['couvre']], choix: choixDuDialogue },
  rencontre: { acces: { document: 'scene', collection: 'encounters' }, sel: 'encounter', schema: encounterDefSchema, portee: 'encounter', logique: true, champs: champsDeLaRencontre },
  scene: { acces: { document: 'scene' }, schema: sceneSchema, champs: (scene) => [['startMessage'], ['magie'], ['milieux'], ['provenanceDesMilieux'], ['origineDuReleve'], ['fleuve'], ['quais'], ['pontons'], ...LISTES_DU_TERRAIN.map((liste) => [liste]), ['batiments'], ...champsDesElements(EMPRISES, empriseSchema, scene.emprises ?? []), ...champsDesCouchages(['rest'], scene.rest?.couchages)], choix: choixDeLaScene },
  lieu: {
    acces: { document: 'carte', collection: 'places' }, sel: 'place', schema: mapPlaceSchema, portee: 'worldMap', logique: true, nom: leLibelle, champs: champsDuLieu, choix: choixDuLieu,
    exclus: (chemin, valeur) => (chemin.length === 1 && chemin[0] === 'amarrage' && (valeur === undefined || valeur === 'simple') ? CHAMPS_DE_LA_CALE_SECHE.map((champ) => [champ]) : []),
  },
  route: { acces: { document: 'carte', collection: 'routes' }, sel: 'route', schema: mapRouteSchema, portee: 'worldMap', logique: true, nom: nomDeLaRoute, champs: () => CHAMPS_DE_LA_ROUTE, choix: choixDeLaRoute, retraits: (route) => (route.points ? [['points']] : []) },
  pose: { acces: { document: 'carte', collection: ['decor.poses', 'regions.plan.decor.poses'] }, sel: 'pose', schema: poseDeDecorSchema, portee: 'worldMap', logique: true, nom: nomDuMotifPose, champs: () => [['motif'], ['lieu']] },
  etendue: { acces: { document: 'carte', collection: ['decor.zones', 'regions.plan.decor.zones'] }, sel: 'etendue', schema: zoneDeDecorSchema, portee: 'worldMap', logique: true, nom: nomDuMotifPose, champs: (zone) => [['motif'], ...(NATURE_DES_MOTIFS[zone.motif] === 'seme' ? [['densite']] : []), ['milieu'], ['provenanceDuMilieu'], ['lieu']] },
  trace: { acces: { document: 'carte', collection: ['decor.traces', 'regions.plan.decor.traces'] }, sel: 'trace', schema: traceDeDecorSchema, portee: 'worldMap', logique: true, nom: nomDuMotifPose, champs: () => [['motif'], ['largeur'], ['lieu']] },
  region: {
    acces: { document: 'carte', collection: 'regions' }, sel: 'region', schema: regionSchema, portee: 'worldMap', logique: true, nom: leLibelle, choix: choixDeLaRegion,
    champs: (region) => [...CHAMPS_DE_LA_REGION, ...(region.plan ? [[...(['plan'] as const satisfies readonly (keyof Region)[]), 'motif']] : []), ...(region.plan?.decor ? champsDuTerrainNu('plan', 'decor') : [])],
    retraits: (region) => CHAMPS_POSES_DE_LA_REGION.filter((champ) => region[champ]).map((champ) => [champ]),
    exclus: exclusDeLaRegion,
  },
  carte: { acces: { document: 'carte' }, schema: worldMapSchema, portee: 'worldMap', champs: (carte) => [['label'], ['params'], ['echelle'], ['depart'], ['enceinteBatie'], ...(carte.decor ? champsDuTerrainNu('decor') : [])] },
  projet: { acces: { document: 'projet' }, schema: projetSchema, champs: () => [['activeAxes']] },
  ...formulairesDesRegistres as { readonly [R in RegistreCreable]: FormulaireDuPorteur<DonneeDuPorteur[R]> },
  ecart: { acces: { document: 'narratif', collection: 'ecartes' }, sel: 'ecart', schema: ecartSchema, portee: 'narratif', logique: true, champs: () => [['motif']] },
  narratif: { acces: { document: 'narratif' }, schema: narratifSchema, portee: 'narratif', champs: () => [['ouverture'], ['recits']], choix: choixDesRecits },
};

/** Le porteur de formulaire que la sélection `sel` désigne, le document `document` ouvert où la scène d'identifiant
 *  `sceneId` est montrée (`FORMULAIRES`, `sel`) : sa sorte et son identifiant, celui de la sélection ; sans sélection,
 *  le porteur singulier de ce document (`AccesDuPorteur`), sous son identifiant (`DocumentDuProjet.id`) ; `undefined`
 *  sans lui. */
export function porteurDeLaSel(sel: Sel, document: SorteDeDocument, sceneId: string): { sorte: SorteDePorteur; id: string } | undefined {
  const sortes = Object.keys(FORMULAIRES) as SorteDePorteur[];
  if (sel) {
    const sorte = sortes.find((k) => FORMULAIRES[k].sel === sel.type);
    return sorte && { sorte, id: (sel as Extract<Sel, { type: TypeDeSelParId }>).id };
  }
  const singulier = sortes.find((k) => accesDe(k).document === document && accesDe(k).collection === undefined);
  return singulier && { sorte: singulier, id: DOCUMENTS[document].id(sceneId) };
}

/** La sélection qui désigne le porteur de sorte `sorte` d'identifiant `id` (`FORMULAIRES`, `sel`) : aucune, du porteur
 *  qui n'en déclare pas. */
export function selDuPorteur(sorte: SorteDePorteur, id: string): Sel {
  const type = FORMULAIRES[sorte].sel;
  return type ? { type, id } : null;
}

/** Le porteur de formulaire que désigne un avertissement de portée `scope` et d'élément `refId` (`Warning`), dans le
 *  projet `projet` où la scène `sceneId` est montrée : parmi les sortes qui déclarent cette portée (`FORMULAIRES`,
 *  `portee`), celle dont un porteur du projet porte cet identifiant ; sans élément, le porteur singulier de son
 *  document ; `undefined` sans lui. #3606 */
export function porteurDeLaPortee(scope: Warning['scope'], refId: string | undefined, projet: ProjetDEdition, sceneId: string): { sorte: SorteDePorteur; id: string } | undefined {
  const sortes = (Object.keys(FORMULAIRES) as SorteDePorteur[]).filter((k) => FORMULAIRES[k].portee === scope);
  const sorte = sortes.find((k) => (refId === undefined
    ? accesDe(k).collection === undefined && DOCUMENTS[accesDe(k).document].lire(projet, sceneId) !== undefined
    : accesDe(k).collection !== undefined && porteurDuProjet(accesDe(k), projet, sceneId, refId) !== undefined));
  return sorte && { sorte, id: refId ?? DOCUMENTS[accesDe(sorte).document].id(sceneId) };
}

/** Où vit le porteur de sorte `sorte` (`FORMULAIRES`). */
export const accesDe = <S extends SorteDePorteur>(sorte: S): AccesDuPorteur<DonneeDuPorteur[S]> => (FORMULAIRES[sorte] as FormulaireDuPorteur<DonneeDuPorteur[S]>).acces;

/** Ce que l'accès d'un porteur dit de son document `doc` : ses porteurs, chacun avec son chemin depuis le document,
 *  et l'identifiant d'un porteur, là où la scène `sceneId` est montrée. */
interface LectureDeLAcces {
  document: DocumentDuProjet<unknown>;
  porteurs: (doc: unknown) => readonly { donnee: unknown; chemin: Segment[] }[];
  id: (porteur: unknown, sceneId: string) => string | undefined;
}

/** Les lectures déjà faites, par accès. */
const LECTURES = new WeakMap<object, LectureDeLAcces>();

/** L'objet ou la liste `doc` dont la valeur au chemin `chemin` devient `valeur`, chaque objet et chaque liste traversés
 *  copiés ; au chemin vide, `valeur`. */
const avecAuChemin = (doc: unknown, [pas, ...reste]: readonly Segment[], valeur: unknown): unknown =>
  pas === undefined ? valeur
    : Array.isArray(doc) ? doc.map((e, rang) => (rang === pas ? avecAuChemin(e, reste, valeur) : e))
      : { ...(doc as object), [pas]: avecAuChemin((doc as Record<string, unknown>)[pas], reste, valeur) };

/** Les valeurs de `doc` au chemin de clés `cles`, chacune avec son chemin depuis `doc` : chaque liste rencontrée,
 *  traversée ou au bout, rend chacun de ses éléments à son rang ; une clé absente n'en rend aucune. */
const auxCles = (doc: unknown, cles: readonly string[]): { donnee: unknown; chemin: Segment[] }[] =>
  cles.reduce<{ donnee: unknown; chemin: Segment[] }[]>((points, cle) => points.flatMap(({ donnee, chemin }) => {
    const valeur = auChemin(donnee, [cle]);
    if (valeur === undefined) return [];
    return Array.isArray(valeur) ? valeur.map((e, rang) => ({ donnee: e, chemin: [...chemin, cle, rang] })) : [{ donnee: valeur, chemin: [...chemin, cle] }];
  }), [{ donnee: doc, chemin: [] }]);

/** La lecture de l'accès `acces`, seule à le lire : dans chacune de ses collections, à son chemin pointé (`auxCles`),
 *  absente lue vide, chaque porteur à son chemin, identifié par la clé que le schéma de son document déclare à ses
 *  collections (`listeCle`, `collectionDe`), une liste traversée lue en son élément ; sans collection, le document
 *  seul, identifié par lui (`DocumentDuProjet.id`). #3606 MyEdO/game#4277 */
function lectureDe(acces: AccesDuPorteur<unknown>): LectureDeLAcces {
  const deja = LECTURES.get(acces);
  if (deja) return deja;
  const document = DOCUMENTS[acces.document] as unknown as DocumentDuProjet<unknown>;
  const chemins = acces.collection === undefined ? undefined : [acces.collection].flat().map((c) => (c as string).split('.'));
  const noeudsDe = (cles: readonly string[]) => cles.reduce<readonly unknown[]>((noeuds, cle, k) => {
    const pas = ouverts(pasDeDonnee(noeuds, cle));
    const rangs = k < cles.length - 1 ? pasDeDonnee(pas, 0) : [];
    return rangs.length ? ouverts(rangs) : pas;
  }, [document.schema]);
  const marque = chemins?.flatMap(noeudsDe).map(collectionDe).find((m) => m !== undefined);
  const lecture: LectureDeLAcces = chemins === undefined
    ? { document, porteurs: (doc) => [{ donnee: doc, chemin: [] }], id: (_doc, sceneId) => document.id(sceneId) }
    : {
      document,
      porteurs: (doc) => chemins.flatMap((cles) => auxCles(doc, cles)),
      id: (porteur) => (marque?.forme === 'liste' ? marque.de(porteur) : undefined),
    };
  LECTURES.set(acces, lecture);
  return lecture;
}

/** Les porteurs d'accès `acces` du projet `projet` où la scène `sceneId` est montrée (`lectureDe`) ; aucun si leur
 *  document est absent du projet. */
export function porteursDuProjet<D>(acces: AccesDuPorteur<D>, projet: ProjetDEdition, sceneId: string): readonly D[] {
  const { document, porteurs } = lectureDe(acces as AccesDuPorteur<unknown>);
  const doc = document.lire(projet, sceneId);
  return (doc === undefined ? [] : porteurs(doc).map((p) => p.donnee)) as readonly D[];
}

/** L'identifiant du porteur `porteur` d'accès `acces`, là où la scène `sceneId` est montrée (`lectureDe`). */
export const idDuPorteur = <D>(acces: AccesDuPorteur<D>, porteur: D, sceneId: string): string =>
  lectureDe(acces as AccesDuPorteur<unknown>).id(porteur, sceneId)!;

/** Le porteur d'accès `acces` et d'identifiant `id` du projet `projet` où la scène `sceneId` est montrée, et son chemin
 *  depuis son document (`lectureDe`) ; `undefined` sans lui. */
export function porteurDuProjet<D>(acces: AccesDuPorteur<D>, projet: ProjetDEdition, sceneId: string, id: string): { donnee: D; chemin: Segment[] } | undefined {
  const lecture = lectureDe(acces as AccesDuPorteur<unknown>);
  const doc = lecture.document.lire(projet, sceneId);
  return (doc === undefined ? undefined : lecture.porteurs(doc).find((p) => lecture.id(p.donnee, sceneId) === id)) as { donnee: D; chemin: Segment[] } | undefined;
}

/** Le projet `projet`, où la scène `sceneId` est montrée, dont le porteur d'accès `acces` qui porte l'identifiant de
 *  `avant` devient `apres`, à son chemin dans son document (`porteurDuProjet`, `DOCUMENTS`, `ecrire`). */
export function projetAvecLePorteur<D>(acces: AccesDuPorteur<D>, projet: ProjetDEdition, sceneId: string, avant: D, apres: D): ProjetDEdition {
  const { document, id } = lectureDe(acces as AccesDuPorteur<unknown>);
  const { chemin } = porteurDuProjet(acces, projet, sceneId, id(avant, sceneId)!)!;
  return document.ecrire(projet, sceneId, avecAuChemin(document.lire(projet, sceneId), chemin, apres));
}

/** Le formulaire tiré du schéma du porteur de sorte `sorte` (`FORMULAIRES`) : le nœud où s'écrit sa donnée `donnee`, à
 *  travers les unions de son schéma (`formeAuPoint`), les champs que sa donnée offre dans le cadre `cadre`, et ses
 *  retraits déclarés, aucun s'il n'en déclare pas. */
export function formeDuPorteur<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): FormeDuFormulaire {
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  return { noeud: formeAuPoint(formulaire.schema, donnee, cadre.catalogue)?.noeud, champs: formulaire.champs(donnee, cadre), retraits: retraitsDuPorteur(sorte, donnee) };
}

/** Le nom du porteur de sorte `sorte` et de donnée `donnee` (`FormulaireDuPorteur.nom`), `undefined` quand rien d'autre
 *  que son identifiant ne le nomme. #5671 */
export function nomDuPorteur<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): string | undefined {
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  return formulaire.nom?.(donnee, cadre) || undefined;
}

/** Les retraits déclarés du porteur de sorte `sorte`, de donnée `donnee` (`FormulaireDuPorteur.retraits`) ; aucun s'il
 *  n'en déclare pas. */
export function retraitsDuPorteur<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S]): CheminsOfferts {
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  return formulaire.retraits?.(donnee) ?? [];
}

/** Les chemins de la donnée du porteur de sorte `sorte` qu'exclut l'écriture de `valeur` au chemin `chemin`
 *  (`FormulaireDuPorteur.exclus`) ; aucun s'il n'en déclare pas. */
export function exclusDuPorteur(sorte: SorteDePorteur, chemin: readonly Segment[], valeur: unknown): CheminsOfferts {
  return FORMULAIRES[sorte].exclus?.(chemin, valeur) ?? [];
}

/** La clé qui identifie l'élément `element` de la liste de nœud `noeud` (`listeCle`, `collectionDe`) ; `undefined` d'une
 *  liste sans clé. */
export function cleDeLElement(noeud: unknown, element: unknown): string | undefined {
  const marque = collectionDe(noeud);
  return marque?.forme === 'liste' ? marque.de(element) : undefined;
}

/** La clé `cle` est-elle une référence narrative (`REFERENCES_NARRATIVES`) ? */
const estReferenceNarrative = (cle: Segment | undefined): cle is CleDeReferenceNarrative =>
  typeof cle === 'string' && Object.prototype.hasOwnProperty.call(REFERENCES_NARRATIVES, cle);

/** La clé `cle` est-elle une sous-référence narrative (`SOUS_REFERENCES`) ? */
const estSousReference = (cle: Segment | undefined): cle is CleDeSousReference =>
  typeof cle === 'string' && Object.prototype.hasOwnProperty.call(SOUS_REFERENCES, cle);

/** Le registre de la référence parente d'une sous-référence. */
type RegistreDeSousReference = (typeof REFERENCES_NARRATIVES)[(typeof SOUS_REFERENCES)[CleDeSousReference]];

/** Les sous-entrées de l'entrée `id` de chaque registre qu'une sous-référence désigne, dans le narratif `narratif` : les
 *  stades d'un indice (`entreesDeStades`), les valeurs déclarées d'un état (`valeursDeclarees`). */
const SOUS_ENTREES_DESIGNEES: { readonly [R in RegistreDeSousReference]: (narratif: NarratifBlock, id: string) => readonly { id: string; label: string }[] } = {
  indices: entreesDeStades,
  etats: (narratif, id) => valeursDeclarees(etatDeclare(narratif.etats, id)),
};

/** Les choix de la sous-référence au chemin `chemin` de la donnée `donnee`, sous la clé `cle` : quand sa référence
 *  parente, sa clé sœur (`SOUS_REFERENCES`), désigne une entrée, chacune de ses sous-entrées (`SOUS_ENTREES_DESIGNEES`) ;
 *  `undefined` sans elle, où la clé n'est pas une sous-référence. */
function choixDeLaSousReference(donnee: unknown, chemin: readonly Segment[], cle: CleDeSousReference, narratif: NarratifBlock): readonly ChoixDuContexte[] | undefined {
  const parente = SOUS_REFERENCES[cle];
  const porteur = auChemin(donnee, chemin.slice(0, -1));
  const id = estObjet(porteur) ? porteur[parente] : undefined;
  return typeof id === 'string' ? SOUS_ENTREES_DESIGNEES[REFERENCES_NARRATIVES[parente]](narratif, id).map((e) => ({ valeur: e.id, libelle: e.label, refus: null })) : undefined;
}

/** Les clés des dés d'étapes au chemin `chemin` de la donnée `donnee`, aux nœuds `noeuds` (`desDesEtapesSchema`) : chaque
 *  étape du générateur que désigne leur porteur, sous son libellé ; `undefined` ailleurs. MyEdO/game#7489 */
function choixDesEtapes(noeuds: readonly unknown[], donnee: unknown, chemin: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const porteur = auChemin(donnee, chemin.slice(0, -1));
  if (!estObjet(porteur) || !porteur.generateur || !ouverts(noeuds).includes(desDesEtapesSchema)) return undefined;
  return entreeDe('generateurs', (porteur.generateur as { id: string }).id, cat)?.etapes.map((e) => ({ valeur: e.id, libelle: e.label, refus: null }));
}

/** Un objet qui ouvre des portées locales (`ouvrirPortees`), avec son nœud : son schéma et sa valeur. */
type Ouvreur = readonly [unknown, unknown];

/** Les objets qui ouvrent des portées locales aux feuilles du porteur `porteur` du cadre `cadre` : lui-même, sa scène,
 *  la carte du monde de son projet et son projet. */
const ouvreursDuCadre = (porteur: Ouvreur, { scene, projet }: CadreDuPorteur): readonly Ouvreur[] => [porteur, [sceneSchema, scene], [worldMapSchema, projet.worldMap], [projetSchema, projet]];

/** Chaque entrée qu'admet la portée que déclare une feuille parmi `noeuds` (`porteeDuJugementLocal` : `ref(portee)`, ou
 *  `idDe(type, sousListe, { portee })`), résolue par le parse (`entreesDeLaPortee`) sur le premier des `ouvreurs` qui
 *  l'ouvre : son id, et son libellé, lu comme celui d'une entrée du catalogue (`LIBELLE_AU_LABEL`), sinon son id ;
 *  `undefined` sans une telle feuille, ou si aucun ne l'ouvre. */
function entreesDeLaFeuilleLocale(
  noeuds: readonly unknown[], ouvreurs: readonly Ouvreur[], ouvreursInterieursDesObjets: readonly Ouvreur[],
): readonly { id: string; libelle: string }[] | undefined {
  const portee = noeuds.map((n) => porteeDuJugementLocal(n)).find((p) => p !== undefined);
  if (portee === undefined) return undefined;
  const prioritaires = portee === OBJETS_DU_PROJET ? [...ouvreursInterieursDesObjets, ...ouvreurs] : ouvreurs;
  const entrees = prioritaires.map(([ouvreur, valeur]) => entreesDeLaPortee(ouvreur, valeur, portee)).find((e) => e !== undefined);
  return entrees && [...entrees].map(([id, e]) => ({ id, libelle: (estObjet(e) ? libelleDeLElement(e, LIBELLE_AU_LABEL.champs) : undefined) ?? id }));
}

/** Les choix du catalogue d'une feuille `idDe(type, sousListe, { portee })` parmi `noeuds` (`choixDeLaFeuilleDId`), qu'une
 *  référence ouverte offre avant ceux de sa portée ; aucun pour `ref(portee)`. */
const choixDuCatalogueOuvert = (noeuds: readonly unknown[], cat: Catalogue): ChoixDuContexte[] =>
  noeuds.map(declarationDeFeuilleDId).flatMap((d) => (d?.portee ? choixDeLaFeuilleDId(d, cat).map((e) => ({ valeur: e.id, libelle: e.label, refus: null })) : []));

/** Les choix d'une référence LOCALE aux nœuds `noeuds`, parmi les portées des `ouvreurs`, chacun sous le libellé de son
 *  entrée (`entreesDeLaFeuilleLocale`) : d'une feuille locale, chaque id que sa portée admet, après ceux de son catalogue
 *  si elle est ouverte (`choixDuCatalogueOuvert`), un record y contribuant le nœud de sa clé (`recordDuNoeud`), dont
 *  les choix sont les clés qu'il offre (`FieldDesc.contexte`) ; d'une référence `{ id }` dont l'identifiant en est une,
 *  chacun posé entier ; `undefined` sinon. */
export function choixDeLaReferenceLocale(
  noeuds: readonly unknown[], ouvreurs: readonly Ouvreur[], ouvreursInterieursDesObjets: readonly Ouvreur[] = [],
  cat: Catalogue = catalogueDuProcessus(),
): readonly ChoixDuContexte[] | undefined {
  const feuilles = noeuds.map((n) => recordDuNoeud(n)?.cle ?? n);
  const entrees = entreesDeLaFeuilleLocale(feuilles, ouvreurs, ouvreursInterieursDesObjets);
  if (entrees) return [...choixDuCatalogueOuvert(feuilles, cat), ...entrees.map(({ id, libelle }) => ({ valeur: id, libelle, refus: null }))];
  const ids = ouverts(pasDeDonnee(noeuds.filter(estRefEmboitee), 'id'));
  const emboites = entreesDeLaFeuilleLocale(ids, ouvreurs, ouvreursInterieursDesObjets);
  return emboites && [
    ...choixDuCatalogueOuvert(ids, cat).map((c) => ({ ...c, valeur: { id: c.valeur } })),
    ...emboites.map(({ id, libelle }) => ({ valeur: { id }, libelle, refus: null })),
  ];
}

/** Le lecteur des points de la donnée objet `donnee` sous le schéma `schema` (`lecteurDesPoints`), retenu par l'identité
 *  de la donnée : les champs d'un même formulaire lisent leurs chemins dans le même arbre. */
const lecteursRetenus = memoParIdentiteEtDeps<object, ReturnType<typeof lecteurDesPoints>>();
const lecteurDuPorteur = (schema: unknown, donnee: unknown): ReturnType<typeof lecteurDesPoints> =>
  estObjet(donnee) || Array.isArray(donnee) ? lecteursRetenus(donnee, [schema], () => lecteurDesPoints(schema, donnee)) : lecteurDesPoints(schema, donnee);

/** Les choix que le contexte du porteur de sorte `sorte`, de donnée `donnee`, pose au chemin `chemin` de sa donnée, dans
 *  leur ordre, dans le cadre `cadre` : sous une adresse de prose, ceux de son `Source/` (`choixSousUneAdresse`) ; d'une
 *  référence narrative, chaque entrée du registre que son narratif désigne (`entreesNarratives`), hors d'une référence
 *  au catalogue sous la même clé (`estRefEmboitee`, `declarationDeFeuilleDId`) ; d'une
 *  sous-référence, chaque sous-entrée de l'entrée que désigne sa référence parente (`choixDeLaSousReference`) ; des dés
 *  d'un générateur, chacune de ses étapes (`choixDesEtapes`) ; d'une référence locale, chaque élément que sa portée
 *  admet, ouverte par le porteur, sa scène ou son projet (`choixDeLaReferenceLocale`, `ouvreursDuCadre`), restreints à ceux de son porteur s'il en pose (`FORMULAIRES`) ;
 *  sinon ceux de son porteur ; `undefined` : ceux du nœud. */
export function choixDuChamp<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const cle = chemin[chemin.length - 1];
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  const lire = lecteurDuPorteur(formulaire.schema, donnee);
  const deLAdresse = choixSousUneAdresse(lire, chemin, cadre.source);
  if (deLAdresse) return deLAdresse;
  const { noeuds } = lire(chemin);
  if (estReferenceNarrative(cle) && !noeuds.some((n) => estRefEmboitee(n) || declarationDeFeuilleDId(n) !== undefined)) return entreesNarratives(cadre.projet.narratif, cle).map((e) => ({ valeur: e.id, libelle: e.label, refus: null }));
  const sous = estSousReference(cle) ? choixDeLaSousReference(donnee, chemin, cle, cadre.projet.narratif) : undefined;
  if (sous) return sous;
  const ouvreursInterieursDesObjets: Ouvreur[] = [];
  for (let rang = 0; rang < chemin.length; rang++) {
    const { noeuds: ancetres, valeur } = lire(chemin.slice(0, rang));
    for (const n of ancetres) if (porteesOuvertes(n).includes(OBJETS_DU_PROJET)) ouvreursInterieursDesObjets.push([n, valeur]);
  }
  const etapes = choixDesEtapes(noeuds, donnee, chemin, cadre.catalogue);
  if (etapes) return etapes;
  const porteur = sorte === 'projet' ? cadre.projet : donnee;
  const locaux = choixDeLaReferenceLocale(noeuds, ouvreursDuCadre([formulaire.schema, porteur], cadre), ouvreursInterieursDesObjets.reverse(), cadre.catalogue);
  const duPorteur = formulaire.choix?.(donnee, chemin, cadre);
  return locaux && duPorteur ? duPorteur.filter((c) => locaux.some((l) => memeJsonCanonique(l.valeur, c.valeur))) : locaux ?? duPorteur;
}

/** Le formulaire du porteur de sorte `sorte`, de donnée `donnee`, dans le cadre `cadre` (`champsDuFormulaire`) : sur
 *  sa forme (`formeDuPorteur`), aux choix de son contexte (`choixDuChamp`), sur le `Source/` et sous le catalogue du
 *  cadre. */
export const formulaireDe = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): FieldDesc[] =>
  champsDuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, (chemin) => choixDuChamp(sorte, donnee, chemin, cadre), cadre.source, cadre.catalogue);
