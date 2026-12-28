/**
 * LES ÉCHANTILLONS DU MONDE (#3802) : ce que le jeu dessine en 3D hors des modèles servis, famille par famille (chaque
 * décor, chaque sol, chaque matière de relief et de toit, chaque apparence de mur), chacun posé dans une scène que
 * bâtissent les écrivains de l'éditeur (`sceneEdit`) et dessiné par les lecteurs que le jeu sert à son hôte : le volume
 * (`volumeDuMonde`), les arêtes (`aretesDeLaScene`), les nappes de toit
 * (`toitsDuMonde`) et les couronnes crénelées (`couronnesDuMonde`, `cretesDesFacades`).
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { matieresDuCatalogue } from '../../data/schemas/catalogue/matieres';
import { structureAppearance } from './volume/structures';
import { empreinteDuProp } from '../../data/schemas/props.types';
import { parLibelle } from '../../lib/ordre.mjs';
import { PARTS_RELIEF } from '../../data/schemas/materials.types';
import { roofProfileSchema, eaveSideSchema } from '../../data/schemas/defs-scenes/scene';
import { addArchitectureBody, addBuildingMass, addFacadeSection, patchBuildingMass, patchFacadeSection } from '../sceneEdit/architecture';
import { addLayer, fillTerrainRect } from '../sceneEdit/terrain';
import { paintHeight, patchWall, setEdgeWall } from '../sceneEdit/murs';
import { placeEntity } from '../sceneEdit/selection';
import { setReliefDefault } from '../sceneEdit/racine';
import { canonEdge, emptyScene, setStructureDown, type CellSide, type Scene, type WallSeg, type WallSide } from './scene';
import { memoByDeps, memoParIdentite } from '../../lib/memoParIdentite';
import { HORS_PROJET } from './idsDEntites';
import { METRES_PER_LEVEL, STEP_MAX_M } from './relief';
import { estAbsent, terrainBuilt, terrainKitDEscalier, terrainSolidHeightM } from './terrain';
import { aretesDeLaScene, type AreteDessinee } from './aretes';
import { cotesDeMarchesDeLaScene, type CoteDeMarches } from './cotesDeMarches';
import { piecesDeToitDeLaScene, type PieceDeToitPosee } from './piecesDeToit';
import { couronnesDuMonde, toitsDuMonde, volumeDuMonde, type NappeDuMonde, type VolumeDuMonde } from './volume/volume';

/** Une famille d'échantillons : les décors (`props.json`), les sols (`terrains.json`, hors de l'absence de sol,
 *  `estAbsent`, qui ne se dessine pas), les matières de relief et de toit (`materials.json`, domaines `relief` et
 *  `roof`) et les apparences de mur (`structureAppearance.json`). */
export type FamilleDEchantillon = 'decor' | 'sol' | 'relief' | 'toit' | 'mur';

/** Une famille d'échantillons telle que l'atelier la liste : son id, son libellé, et chacune de ses entrées, l'id et le
 *  libellé de sa donnée. */
export interface FamilleDEchantillons {
  id: FamilleDEchantillon;
  libelle: string;
  entrees: { id: string; libelle: string }[];
}

/** Un échantillon dessiné : ce que le jeu sert à son hôte pour une scène, son volume, ses arêtes, ses côtés de
 *  marches, ses pièces de toit, ses nappes de toit et ses couronnes crénelées. */
export interface EchantillonDessine {
  monde: VolumeDuMonde;
  aretes: AreteDessinee[];
  cotesDeMarches: CoteDeMarches[];
  piecesDeToit: PieceDeToitPosee[];
  toits: NappeDuMonde[];
  couronnes: NappeDuMonde[];
}

/** Le bord, en cases, laissé autour de ce qu'un échantillon montre. */
const BORD = 1;
/** Le côté, en cases, de la scène d'un sol. */
const COTE_DU_SOL = 5;

/** La scène d'un échantillon : `l` × `h` cases, le sol de la semence (`emptyScene`). */
const sceneVide = (l: number, h: number, cat: Catalogue): Scene => emptyScene('echantillon', l, h, cat);

/** Le décor `id` posé au centre d'une scène taillée à son empreinte (`empreinteDuProp`), bordée de `BORD`. */
function sceneDuDecor(id: string, cat: Catalogue): Scene {
  const { w, h } = empreinteDuProp(entreeDe('props', id, cat), {}, cat['semences-de-scene.json'].metresPerTile);
  const taillee = sceneVide(w + 2 * BORD, h + 2 * BORD, cat);
  const centre = { x: (taillee.dimensions.w - 1) / 2, y: (taillee.dimensions.h - 1) / 2 };
  return placeEntity(taillee, HORS_PROJET, { mode: 'entite', kind: 'prop', ref: id }, { x: BORD, y: BORD }, 0, centre, cat).scene;
}

/** Les cases de la volée d'un sol à marches, montant d'un cran franchissable (`STEP_MAX_M`) chacune vers le nord, du
 *  pied de la volée à son palier. */
const VOLEE_DU_SOL = { x: 2, marches: 3 };

/** Une scène de `COTE_DU_SOL` cases de côté couverte du terrain `id` ; pour un terrain à marches (`terrainKitDEscalier`),
 *  une volée (`VOLEE_DU_SOL`) dont la case du haut affleure le palier au bord nord, dont les côtés bordent le sol. */
function sceneDuSol(id: string, cat: Catalogue): Scene {
  const couverte = fillTerrainRect(sceneVide(COTE_DU_SOL, COTE_DU_SOL, cat), { x: 0, y: 0, w: COTE_DU_SOL, h: COTE_DU_SOL }, id);
  if (!terrainKitDEscalier(id, cat)) return couverte;
  const { x, marches } = VOLEE_DU_SOL;
  const crans = Array.from({ length: marches }, (_, i) => ({ y: marches - i, h: (i + 1) * STEP_MAX_M }));
  return [...crans, { y: 0, h: marches * STEP_MAX_M }].reduce((s, { y, h }) => paintHeight(s, { x, y }, h, 1), couverte);
}

/** Le premier sol bâti de `terrains.json` sans bloc plein (`terrainBuilt`, `terrainSolidHeightM`) : celui qui ne se
 *  raccorde pas en pente à la marche du sol de la semence, que borde alors une rampe (`floorFaces`). */
const solBati = (cat: Catalogue): string =>
  collectionDuCatalogue('terrains', cat).find((t) => terrainBuilt(t.id, cat) && terrainSolidHeightM(t.id, cat) === 0)?.id
  ?? cat['semences-de-scene.json'].terrain.id;

/** Une terrasse dont chaque partie de relief (`PARTS_RELIEF`) est de la matière `id` : une case haussée d'un étage, que
 *  bordent des falaises ; une case haussée d'une marche, que borde une rampe vers le sol bâti voisin (`solBati`) ; un
 *  tablier à un étage sur la couche du dessus, au-dessus du sol, porté par ses piliers. */
function sceneDuRelief(id: string, cat: Catalogue): Scene {
  const posee = PARTS_RELIEF.reduce((s, part) => setReliefDefault(s, part, { id }), sceneVide(7, 3, cat));
  const falaise = paintHeight(posee, { x: 1, y: 1 }, METRES_PER_LEVEL, 1);
  const rampe = paintHeight(fillTerrainRect(falaise, { x: 4, y: 1, w: 1, h: 1 }, solBati(cat)), { x: 3, y: 1 }, STEP_MAX_M, 1);
  const tablier = fillTerrainRect(addLayer(rampe, 1, cat), { x: 5, y: 1, w: 1, h: 1 }, cat['semences-de-scene.json'].terrain.id, 1);
  return paintHeight(tablier, { x: 5, y: 1 }, METRES_PER_LEVEL, 1, 1);
}

/** Les murs du pourtour de l'emprise `foot` sur la couche 0, de la façade d'un pan posé à l'éditeur
 *  (`semencesDeScene.facade`) : ceux que prolongent les pignons d'un toit. */
function murerLEmprise(scene: Scene, foot: { x: number; y: number; w: number; h: number }, cat: Catalogue): Scene {
  const cotes: { x: number; y: number; side: CellSide }[] = [];
  for (let x = foot.x; x < foot.x + foot.w; x++) cotes.push({ x, y: foot.y, side: 'N' }, { x, y: foot.y + foot.h - 1, side: 'S' });
  for (let y = foot.y; y < foot.y + foot.h; y++) cotes.push({ x: foot.x, y, side: 'O' }, { x: foot.x + foot.w - 1, y, side: 'E' });
  return cotes.reduce((s, { x, y, side }) => {
    const arete = canonEdge(x, y, side);
    return patchWall(setEdgeWall(s, x, y, side, 0, 'wall'), arete.x, arete.y, arete.side, 0, { appearance: cat['semences-de-scene.json'].facade.id });
  }, scene);
}

/** Les quatre profils de toit (`roofProfileSchema`) côte à côte, chacun la masse non carrée d'un corps muré
 *  (`murerLEmprise`), couverte de la matière `id` ; l'appentis égoutte du premier côté que le schéma nomme
 *  (`eaveSideSchema`). Le pignon y montre ses rives et sa faîtière son faîte. */
function sceneDuToit(id: string, cat: Catalogue): Scene {
  const profils = roofProfileSchema.options;
  const pied = { w: 2, h: 3 };
  const scene = sceneVide(BORD + profils.length * (pied.w + BORD), pied.h + 2 * BORD, cat);
  return profils.reduce((s, profile, rang) => {
    const foot = { x: BORD + rang * (pied.w + BORD), y: BORD, ...pied };
    const corps = addArchitectureBody(murerLEmprise(s, foot, cat), undefined, foot);
    const masse = addBuildingMass(corps.scene, corps.id, foot, 0, cat)!;
    return patchBuildingMass(masse.scene, corps.id, masse.id, { profilDuToit: profile, material: { id }, ...(profile === 'shed' ? { eaveSide: eaveSideSchema.options[0] } : {}) });
  }, scene);
}

/** Un pan de l'enclos d'un mur : son arête canonique, et ce qui s'y pose. */
interface PanDeLEnclos {
  x: number;
  y: number;
  side: Extract<WallSide, 'N' | 'E'>;
  arete: 'wall' | 'door';
  patch: Partial<WallSeg>;
  abattu?: true;
  /** sa case `(x, y)` haussée d'un étage (`METRES_PER_LEVEL`). */
  hausse?: true;
}

/** L'enclos de deux cases d'un mur : un mur, une porte fermée, une porte ouverte, une fenêtre, une fenêtre close et une
 *  brèche (la structure de la semence, `semences-de-scene.json › facade`, abattue) ; au sud, une porte double fermée
 *  entre deux murs (`ouverturesDeLaScene`, `src/noyau/monde/aretes.ts`) ; à l'est, une échelle (LDB 15 l.55) contre
 *  une case haussée. */
const ENCLOS: readonly PanDeLEnclos[] = [
  { x: 1, y: 1, side: 'N', arete: 'wall', patch: {} },
  { x: 2, y: 1, side: 'N', arete: 'door', patch: { closed: true } },
  { x: 1, y: 2, side: 'N', arete: 'door', patch: {} },
  { x: 2, y: 2, side: 'N', arete: 'wall', patch: { window: true } },
  { x: 0, y: 1, side: 'E', arete: 'wall', patch: { window: true, shuttered: true } },
  { x: 2, y: 1, side: 'E', arete: 'wall', patch: {}, abattu: true },
  { x: 0, y: 3, side: 'N', arete: 'wall', patch: {} },
  { x: 1, y: 3, side: 'N', arete: 'door', patch: { closed: true } },
  { x: 2, y: 3, side: 'N', arete: 'door', patch: { closed: true } },
  { x: 3, y: 3, side: 'N', arete: 'wall', patch: {} },
  { x: 3, y: 2, side: 'N', arete: 'wall', patch: { climb: { kind: 'ladder' } }, hausse: true },
];

/** La case maçonnée d'une apparence à couronne (`parapet`), à l'écart de l'enclos : haussée d'un étage au-dessus de ses
 *  voisines, pour que la façade couronnée de ses quatre côtés la ceigne (`cretesDesFacades`). */
const CRENELEE = { x: 4, y: 1 };

/** L'enclos (`ENCLOS`) dont chaque pan porte l'apparence `id`, et, pour une apparence à couronne, la case maçonnée
 *  (`CRENELEE`), corps du type `defauts-de-compilation.json › ouvrage`
 *  dont une façade de cette apparence ceint les quatre côtés. */
function sceneDuMur(id: string, cat: Catalogue): Scene {
  const crenelee = structureAppearance(id, cat).parapet !== undefined;
  const enclos = ENCLOS.reduce((s, { x, y, side, arete, patch, abattu, hausse }) => {
    const pose = patchWall(setEdgeWall(s, x, y, side, 0, arete, abattu ? cat['semences-de-scene.json'].facade.id : undefined), x, y, side, 0, { ...patch, appearance: id });
    const haussee = hausse ? paintHeight(pose, { x, y }, METRES_PER_LEVEL, 1) : pose;
    return abattu ? setStructureDown(haussee, x, y, side, 0, true) : haussee;
  }, sceneVide(crenelee ? CRENELEE.x + 1 + BORD : 4, 4, cat));
  if (!crenelee) return enclos;
  const corps = addArchitectureBody(paintHeight(enclos, CRENELEE, METRES_PER_LEVEL, 1), cat['defauts-de-compilation.json'].ouvrage, { ...CRENELEE, w: 1, h: 1 });
  const aretes = (['N', 'E', 'S', 'O'] as const).map((side) => canonEdge(CRENELEE.x, CRENELEE.y, side));
  const facade = addFacadeSection(corps.scene, corps.id, aretes[0], id, cat)!;
  return patchFacadeSection(facade.scene, corps.id, facade.id, { edges: aretes });
}

/** Chaque famille : son libellé, ses entrées, et la scène qui montre l'une d'elles. */
const FAMILLES: Record<FamilleDEchantillon, { libelle: string; entrees: (cat: Catalogue) => readonly { id: string; label: string }[]; scene: (id: string, cat: Catalogue) => Scene }> = {
  decor: { libelle: 'Décor', entrees: (cat) => collectionDuCatalogue('props', cat), scene: sceneDuDecor },
  sol: { libelle: 'Sol', entrees: (cat) => collectionDuCatalogue('terrains', cat).filter((t) => !estAbsent(t.id, cat)), scene: sceneDuSol },
  relief: { libelle: 'Relief', entrees: (cat) => matieresDuCatalogue('relief', cat), scene: sceneDuRelief },
  toit: { libelle: 'Toit', entrees: (cat) => matieresDuCatalogue('roof', cat), scene: sceneDuToit },
  mur: { libelle: 'Mur et ouverture', entrees: (cat) => cat['structureAppearance.json'] ?? [], scene: sceneDuMur },
};

/** Les familles d'échantillons, chacune ses entrées dans l'ordre de leurs libellés (`parLibelle`). PUR. */
export function famillesDEchantillons(cat: Catalogue = catalogueDuProcessus()): FamilleDEchantillons[] {
  return (Object.keys(FAMILLES) as FamilleDEchantillon[]).map((id) => ({
    id,
    libelle: FAMILLES[id].libelle,
    entrees: FAMILLES[id].entrees(cat).map((e) => ({ id: e.id, libelle: e.label })).sort((a, b) => parLibelle(a.libelle, b.libelle)),
  }));
}

const sceneRetenue = memoParIdentite((_cat: Catalogue) => memoByDeps<Scene>());

/** La scène qui montre l'entrée `id` de la famille `famille`, retenue par famille, id et catalogue. PUR. */
export function sceneDEchantillon(famille: FamilleDEchantillon, id: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  return sceneRetenue(cat)([famille, id], () => FAMILLES[famille].scene(id, cat));
}

/** La scène de l'échantillon, sous un regard qui ne retire rien (`immersion`), avec les types de décor servis par
 *  un modèle dans `decorsServis`. PUR. */
export function echantillonDessine(scene: Scene, decorsServis?: ReadonlySet<string>, cat?: Catalogue): EchantillonDessine;
/** L'échantillon de l'entrée `id` de la famille `famille`, sous un regard qui ne retire rien (`immersion`). PUR. */
export function echantillonDessine(famille: FamilleDEchantillon, id: string, cat?: Catalogue): EchantillonDessine;
export function echantillonDessine(familleOuScene: FamilleDEchantillon | Scene, idOuDecors: string | ReadonlySet<string> | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): EchantillonDessine {
  const scene = typeof familleOuScene === 'string' ? sceneDEchantillon(familleOuScene, idOuDecors as string, cat) : familleOuScene;
  const decorsServis = typeof idOuDecors === 'string' ? undefined : idOuDecors;
  return { monde: volumeDuMonde(scene, decorsServis, cat), aretes: aretesDeLaScene(scene, cat), cotesDeMarches: cotesDeMarchesDeLaScene(scene, cat), piecesDeToit: piecesDeToitDeLaScene(scene, cat), toits: toitsDuMonde(scene, decorsServis, cat), couronnes: couronnesDuMonde(scene, cat) };
}
