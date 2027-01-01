/**
 * LE VOLUME DU MONDE d'une scène (#3476, #3948), que tout hôte du noyau dessine : les faces des builders purs,
 * triangulées (`faceGeometry`), orientées (`trianglesOrientes`) et colorées depuis la donnée, en morceaux à empreinte,
 * avec la hauteur de la surface de chaque case de chaque couche, et le masque de ce qu'un regard en retire. Repère des builders : X = est, Y = haut, Z = sud, en mètres, la case
 * (x, y) centrée sur (x·m, y·m) où m = `metresParCase`.
 */
import {
  CHAMPS_DU_VOLUME,
  PREFIXE_TUILE_EFFONDREE,
  heightAt,
  tileAt,
  structureIsDown,
  PREFIXE_STRUCTURE_ABATTUE,
  signatureDesFlags,
  solPraticable,
  type CellSide,
  type Scene,
  type SceneDuVolume,
  type WallSeg,
  CHAMPS_DES_COURONNES,
  CHAMPS_DU_BATI,
  type SceneDesCouronnes,
  type SceneDuBati,
} from '../scene';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { decorDuTerrain, terrainsAvecGlyphe } from '../terrain';
import { garanti } from '../../../lib/garanti';
import { tableTotale } from '../../../lib/tableTotale';
import { facesDuDessus } from './pente';
import { parseHex } from '../../../lib/couleurHex';
import { MISSING_TONE } from './missing';
import { NEIGHBOURS, capsSolid, floorFaces, isOverhang, montantsDeLaCouche } from './floors';
import { decorEnVolume, facesDuDecor } from './propVolumes';
import type { Dir4, Dir8 } from '../../../geometry/dir8';
import { ancreDuDecor } from '../footprint';
import { piedDuDecor, solDEtage } from '../poseDuDecor';
import { hash32, hash32AuMillieme } from '../../../lib/hash';
import { jsonCanonique, memeJsonCanonique } from '../../../lib/jsonCanonique.mjs';
import { enBase64 } from '../../../lib/base64';
import { couleurDeMatiere, nomDeMatiere, recetteDeMatiere, tintVarFactor } from './matieres';
import { faceDepthM } from './profondeur';
import { couchesDuVolume, couronnesDesParcours, cretesDesFacades } from './creneaux';
import { edgeAppearance, sommetDuMur } from './structures';
import { edgeKey, facadeEdges } from '../facades';
import { biasPoly, centreDeLaCarte, coplanarRanks, faceGeometry, faceQuadsOriented, trianglesDuPolygone, trianglesOrientes, type Tri } from './worldTris';
import { buildRoofs, nappeKey } from './toits';
import { facesDeMasse } from './emprises';
import { ornementsDuBati, type OrnementDuBati } from './ornements';
import { spaceCellKey } from './architectureVisibility';
import { aretesHorsDesNavires, provenanceDesNavires } from '../../planDeNavire';
import { memoByRefDeps } from '../sceneMemo';
import { memoByDeps } from '../../../lib/memoParIdentite';
import { calculProgressif, type CalculProgressif } from './calculProgressif';
import { mapLights } from '../vision';
import type { Face } from './types';

/**
 * D'où viennent les faces d'une surface du volume (`surfaces`) : rien pour le sol, le relief et les crêtes hors d'un
 * navire.
 */
interface Provenance {
  /**
   * l'id de l'entité du navire dont les ponts posent ses faces (`provenanceDesNavires`, `src/noyau/planDeNavire.ts`) :
   * le monde la touche (`cases`, rayon du pointeur, marche de l'œil) sans la peindre,
   * le navire se montrant par son modèle (`coques`) ; ses décors n'en portent pas.
   */
  navire?: string;
  /**
   * l'id de l'entité du navire dont elle est la mer, sur le rectangle de ses ponts à la couche de son pont le plus
   * bas (`MER`, le terrain du glyphe `~`, à la hauteur 0, à la place du sol de la scène hors de ses ponts) : le rayon
   * du pointeur la traverse, le monde la peint hors de la coque du modèle posé, sous la hauteur 0.
   */
  flottaison?: string;
  /**
   * présent sur les faces d'un décor qui éclaire (`mapLights`, `src/noyau/monde/vision.ts`) : le monde les peint, et
   * n'en porte pas l'ombre sous la lampe d'un foyer, que son luminaire masquerait (#3811).
   */
  luminaire?: true;
  /**
   * l'id du type de décor (`props.json`) dont la recette pose ses faces (`facesDuDecor`), décor d'une entité `prop`
   * ou du terrain (`decorDuTerrain`), ou ornement du bâti, chacun posé par une `PoseDeDecor`.
   */
  decor?: string;
  /**
   * présent sur les surfaces dont le modèle est servi par `decors` de la vue.
   * Leurs `positions` et `cases` restent dans le morceau pour le rayon du pointeur. Le modèle porte leur rendu.
   */
  priseSeulement?: true;
}

/** Les triangles d'une matière du volume, nommée `<domaine>--<id>` (`nomDeMatiere`) : ses sommets de `debut` inclus à
 *  `fin` exclu dans `positions`, et leur provenance. */
interface SurfaceDuVolume extends Provenance {
  matiere: string;
  debut: number;
  fin: number;
}

/** Une face listée du volume : sa case et sa couche, et sa provenance. */
interface FaceListee extends Provenance {
  face: Face;
  cell: { x: number; y: number; z: number };
}

/** Le genre d'un morceau du volume : `sol` (sol, relief, raccords, piliers), `pose` (mer, décors, crêtes et masses). */
type Genre = 'sol' | 'pose';

/** Le côté, en cases, du bloc carré de cases d'une couche que couvre un morceau du volume. */
export const CASES_PAR_MORCEAU = 8;

/** Le bloc `<z>/<bx>/<by>` de la case `c` d'une couche, au grain `CASES_PAR_MORCEAU` (`MorceauDuMonde.cle`, `AreteDessinee.bloc`). */
export function blocDeLaCase(c: { x: number; y: number; z: number }): string {
  return `${c.z}/${Math.floor(c.x / CASES_PAR_MORCEAU)}/${Math.floor(c.y / CASES_PAR_MORCEAU)}`;
}

/** L'octet du masque d'une case retirée ; 0 pour une case montrée. */
const RETIREE = 255;

/** La mer qui porte un navire posé, sur sa flottaison : le terrain du glyphe `~` des plans. */
const terrainDeLaMer = (cat: Catalogue) => garanti(terrainsAvecGlyphe(cat)['~'], '~', 'terrain de la mer');

/**
 * Des faces du monde triangulées, en tableaux plats que l'hôte charge tels quels.
 */
interface GeometrieDuMonde {
  /**
   * 3 nombres par sommet, 3 sommets par triangle, dans le sens trigonométrique vu du dehors. Chaque triangle porte le
   * dehors que lui donne la loi d'orientation (`orienterPoly`, `src/noyau/monde/volume/worldTris.ts`) : celui que la face
   * porte (une paroi vers sa voisine plus basse, une coquille de décor vers son dehors), sinon vers le haut une face
   * horizontale et hors de la carte une face verticale sans dehors (un montant) ; une face peut donc tourner le dos à la
   * caméra, et l'hôte rend et touche le volume des deux côtés.
   */
  positions: number[];
  /** Normale unitaire de la face de chaque sommet, 3 nombres par sommet, hors des surfaces `priseSeulement`. */
  normales: number[];
  /** Couleur sRGB opaque de chaque sommet (rouge, vert, bleu, alpha), canaux dans [0, 1], hors des surfaces `priseSeulement`. */
  couleurs: number[];
  /**
   * Coordonnées de texture de chaque sommet (`u`, `v`), 2 nombres par sommet, hors des surfaces `priseSeulement`, en
   * mètres dans le plan de sa face, ancrées à l'origine du monde (`planarFrame`, `src/noyau/monde/volume/worldTris.ts`) :
   * deux sommets d'une face y sont à leur distance dans le monde, et deux faces coplanaires se raccordent.
   */
  uv: number[];
  /**
   * La case de chaque triangle, sa couche comprise, 3 nombres par triangle (`x`, `y`, `z`), dans l'ordre des
   * triangles : toujours sur la carte, la case de la carte la plus proche pour une face posée hors d'elle (un décor
   * hors de la carte). Dans un morceau (`MorceauDuMonde`), sa couche est
   * une couche de la scène (`caseSurLaCarte`).
   */
  cases: number[];
  /**
   * une par matière et par provenance (`Provenance`), ses sommets de `debut` à `fin` exclu, dans l'ordre des
   * triangles : les triangles d'une même surface se suivent. Une matière se nomme `<domaine>--<id>` (`terrain--herbe`,
   * `relief--pierre`).
   */
  surfaces: SurfaceDuVolume[];
}

/**
 * Un morceau du volume (`MorceauDuMonde`) : les faces d'un genre des cases d'un bloc de `CASES_PAR_MORCEAU` ×
 * `CASES_PAR_MORCEAU` cases d'une couche de la scène, triangulées avec tout le volume. La face d'une case va au morceau
 * de sa case sur la carte (`caseSurLaCarte`, `cases`) : le sol, la mer, le décor à sa case d'ancrage, la crête à la case
 * crénelée qui la porte (`CreteDePerimetre.case`), quand la case de son arête peut sortir de la carte, la masse d'une
 * emprise à sa case couverte la plus proche du milieu de son côté (`FacesDeMasse.case`) ; une face
 * d'une couche absente de la scène (`Scene.layers`) va à la plus basse couche au-dessus d'elle, une face au-dessus de
 * la plus haute couche à aucun.
 */
export interface MorceauDuMonde extends GeometrieDuMonde {
  /**
   * `<genre>/<z>/<bx>/<by>` : le genre (`sol` : sol, relief, raccords, piliers ; `pose` : mer, décors, crêtes et masses), puis
   * le bloc de sa case sur la carte (`blocDeLaCase`).
   */
  cle: string;
  /**
   * L'empreinte de son contenu (`hash32` de ses surfaces et de sa rangée, poursuivi par `hash32AuMillieme` sur ses
   * tableaux, en base 36) : elle ne bouge que si l'une de ses faces change.
   */
  empreinte: string;
  /**
   * La première rangée, dans le masque du retrait (`RetraitDuMonde`), du plan de son genre et de sa couche : la case
   * `(x, y)` y est l'octet de la rangée `rangee + y`, colonne `x`.
   */
  rangee: number;
}

/**
 * Le volume du monde (`volumeDuMonde`, `src/noyau/monde/volume/volume.ts`) est la géométrie que les builders purs du
 * noyau dérivent de la scène, triangulée, orientée et colorée depuis la donnée : le sol de toutes les couches (terrain
 * par case et sa variance de teinte, relief, raccords, piliers), la crête de chaque arête de façade couronnée
 * (`cretesDesFacades`, `src/noyau/monde/volume/creneaux.ts`, matière `structure--<id>` de l'apparence à parapet de la
 * façade), en volumes fermés posés sur sa maçonnerie (`couronnesDesParcours`), la masse de chaque emprise
 * (`facesDeMasse`, `src/noyau/monde/volume/emprises.ts`, matière `structure--<id>` de l'apparence de chaque étage), et les décors,
 * chacun modelé par la recette de son type (`facesDuDecor`,
 * `src/noyau/monde/volume/propVolumes.ts`) : celui que le terrain pose sur chacune de ses cases (`decorDuTerrain`,
 * les arbres du bois), les entités `prop` de la scène et les ornements de son bâti (`ornementsDuBati`,
 * `src/noyau/monde/volume/ornements.ts` : décors de façade, souches des foyers à conduit et décors d'identité de
 * bâtiment) hors de ceux
 * qu'une nappe porte (`PoseDeDecor.nappe`, dans leur nappe), à la couleur de leur matériau de décor
 * (matière `prop--<id>`).
 * Il se publie dans le repère des builders, en mètres : X à l'est, Y en haut, Z au sud, la case (x, y) centrée sur (x ·
 * `metresParCase`, y · `metresParCase`). Les décors servis par un modèle gardent leurs triangles pour le rayon du
 * pointeur (`priseSeulement`). Ce qu'un regard en retire suit le masque de retrait (`RetraitDuMonde`).
 *
 * Les faces verticales du volume, des nappes et des couronnes prennent l'épaisseur que leur matière authore
 * (`faceDepthM`, `src/noyau/monde/volume/profondeur.ts`).
 */
export interface VolumeDuMonde {
  /** L'échelle de la scène, en mètres par case (`sceneMetresPerTile`). */
  metresParCase: number;
  /** Hauteur (m) de la surface de chaque case, par couche : `rangees[y][x]` (`heightAt`). */
  hauteurs: { z: number; rangees: number[][] }[];
  /** Ses morceaux (`MorceauDuMonde`), aucun vide ; chaque face du volume est dans un seul. */
  morceaux: MorceauDuMonde[];
}

/**
 * Le masque de ce qu'un regard retire du volume (`retraitDuMonde`) : des rangées d'octets, un plan de `h` rangées par
 * couche et par genre, dans l'ordre des couches de `hauteurs`. La couche d'indice `i` a son plan `sol` aux rangées
 * `2·i·h` à `2·i·h + h − 1`, son plan `pose` aux rangées `(2·i + 1)·h` à `(2·i + 2)·h − 1`. Une case retirée vaut
 * 255, une case montrée 0. Au plan `pose`, une case est retirée si elle est au couvercle ou au-dessus de la couche
 * active ; au plan `sol`, si elle est au couvercle, ou au-dessus de la couche active sans coiffer un bloc plein
 * (`capsSolid`, `src/noyau/monde/volume/floors.ts` : le chemin de ronde reste montré). Le plan `pose` porte la mer
 * d'un navire : elle suit la couche de son pont, bloc plein dessous ou non.
 */
export interface RetraitDuMonde {
  /** Les octets du masque, rangée après rangée, en base64. */
  masque: string;
  /** La largeur d'une rangée, en octets : la largeur `w` de la scène, en cases. */
  largeur: number;
  /** Le nombre total de rangées : deux plans de `h` rangées par couche. */
  rangees: number;
}

/**
 * La nappe de toit d'une masse de bâtiment (`nappeKey`) : ses pans, ses pignons (`buildRoofs`) et les ornements
 * du bâti qu'elle porte (`PoseDeDecor.nappe`), que l'hôte lève ensemble quand le groupe est dessous (`toitsLeves`).
 * Un ornement servi par un modèle contribue aux rangs coplanaires de la nappe. Ses triangles sont portés par le modèle.
 * Une couronne crénelée a la même forme.
 */
export interface NappeDuMonde extends GeometrieDuMonde {
  /** Sa clé : `nappeKey` pour une nappe, `edgeKey` pour une couronne. */
  cle: string;
  /** L'empreinte de son contenu (`hash32` de ses surfaces, poursuivi par `hash32AuMillieme` sur ses tableaux, en base 36). */
  empreinte: string;
}

/** Trois décimales : le millimètre, et le millième d'un canal de couleur. */
const arrondi = (v: number): number => Math.round(v * 1000) / 1000 + 0;

/** L'empreinte des entités `prop` de la scène, celles que le volume pose (`volumeDepuis`), chacune entière : elle
 *  change quand un décor est ajouté, retiré ou changé en jeu. PUR. */
export function empreinteDesDecors(scene: Scene): string {
  return hash32(...scene.entities.flatMap((e) => (e.kind === 'prop' ? [jsonCanonique(e)] : []))).toString(36);
}

/** Une face, sa case sur la carte, ses quads, et le rang de chacun d'eux (`coplanarRanks`). */
type FaceRangee = Readonly<FaceListee & { surLaCarte: Case; quads: QuadsDeFace; rangs: readonly number[] }>;

/** Les faces `faces` triangulées, chacune à sa case `surLaCarte`, les triangles d'une même surface à la suite.
 *  Les faces peintes sont orientées (`trianglesOrientes`) et colorées à la variance de teinte de leur case. */
function emballer(scene: Pick<Scene, 'dimensions' | 'metresPerTile'>, faces: readonly FaceRangee[], cat: Catalogue): GeometrieDuMonde {
  const mpt = sceneMetresPerTile(scene);
  const centre = centreDeLaCarte(scene.dimensions, mpt);
  const parMatiere = new Map<string, Provenance & { matiere: string; faces: number[] }>();
  faces.forEach(({ face, navire, flottaison, luminaire, decor, priseSeulement }, i) => {
    const matiere = nomDeMatiere(face.material);
    const cle = `${navire ?? ''}|${flottaison ?? ''}|${luminaire ?? ''}|${decor ?? ''}|${matiere}|${priseSeulement ?? ''}`;
    const provenance = {
      ...(navire ? { navire } : {}), ...(flottaison ? { flottaison } : {}), ...(luminaire ? { luminaire } : {}),
      ...(decor ? { decor } : {}), ...(priseSeulement ? { priseSeulement } : {}),
    };
    const groupe = parMatiere.get(cle) ?? parMatiere.set(cle, { matiere, ...provenance, faces: [] }).get(cle)!;
    groupe.faces.push(i);
  });
  const positions: number[] = [];
  const normales: number[] = [];
  const couleurs: number[] = [];
  const uv: number[] = [];
  const cases: number[] = [];
  const surfaces: SurfaceDuVolume[] = [];
  const ajouterTriangle = (sommets: Tri, { x, y, z }: Case) => {
    cases.push(x, y, z);
    for (const p of sommets) positions.push(arrondi(p.x), arrondi(p.y), arrondi(p.z));
  };
  for (const { faces: indices, ...surface } of parMatiere.values()) {
    const debut = positions.length / 3;
    for (const i of indices) {
      const { face, surLaCarte, quads, rangs } = faces[i];
      if (surface.priseSeulement) {
        // Les faces de `buildPropVolumes` portent déjà leur orientation. `faceGeometry` suit la même triangulation.
        quads.quads.forEach((q, j) => {
          const biaise = rangs[j] === 0 ? q : biasPoly(q, rangs[j]);
          for (const tri of trianglesDuPolygone(biaise)) ajouterTriangle(tri, surLaCarte);
        });
        continue;
      }
      const m = face.material;
      const ton = parseHex(couleurDeMatiere(m, cat)) ?? parseHex(MISSING_TONE)!;
      const recette = recetteDeMatiere(m, cat);
      const geometrie = faceGeometry(quads, rangs);
      trianglesOrientes(geometrie, centre).forEach(({ sommets, ordre, normale }, t) => {
        const n = normale ?? { x: 0, y: 1, z: 0 };
        ajouterTriangle(sommets, surLaCarte);
        sommets.forEach((p, k) => {
          const teinte = tintVarFactor(recette, { x: arrondi(p.x), y: arrondi(p.y), z: arrondi(p.z) }) / 255;
          const { u, v } = geometrie.uv[t][ordre[k]];
          normales.push(arrondi(n.x), arrondi(n.y), arrondi(n.z));
          couleurs.push(...ton.map((c) => arrondi(Math.min(1, c * teinte))), 1);
          uv.push(arrondi(u), arrondi(v));
        });
      });
    }
    surfaces.push({ ...surface, debut, fin: positions.length / 3 });
  }
  return { positions, normales, couleurs, uv, cases, surfaces };
}

/** L'empreinte d'une géométrie du monde et de sa rangée au masque, s'il en a une : `hash32` de ses surfaces et de sa
 *  rangée, poursuivi par `hash32AuMillieme` sur ses positions, ses normales, ses couleurs, ses UV et ses cases, en base 36. */
function empreinteDe({ positions, normales, couleurs, uv, cases, surfaces, rangee }: GeometrieDuMonde & { rangee?: number }): string {
  const h = [positions, normales, couleurs, uv, cases].reduce((acc, t) => hash32AuMillieme(t, acc), hash32(jsonCanonique(surfaces), rangee ?? ''));
  return h.toString(36);
}

/** La case `(x, y)` de la carte de `scene` la plus proche de `cell`, à la couche `z` de `cell`. */
const caseBornee = (scene: Pick<Scene, 'dimensions'>, { x, y, z }: { x: number; y: number; z: number }): { x: number; y: number; z: number } => {
  const { w, h } = scene.dimensions;
  return { x: Math.min(Math.max(x, 0), w - 1), y: Math.min(Math.max(y, 0), h - 1), z };
};

/** La case de la carte de `scene` la plus proche de `cell` (`caseBornee`), à la plus basse couche de la scène
 *  (`Scene.layers`) qui n'est pas sous la sienne : sa couche si la scène l'a ; `undefined` au-dessus de la plus haute. */
const caseSurLaCarte = (scene: Pick<Scene, 'dimensions' | 'layers'>, cell: Case): Case | undefined => {
  const z = Math.min(...scene.layers.map((l) => l.z).filter((lz) => lz >= cell.z));
  return Number.isFinite(z) ? { ...caseBornee(scene, cell), z } : undefined;
};

/** La rangée du masque où commence le plan du genre `genre` de la couche d'indice `i` (`scene.layers`), pour une scène
 *  de `h` rangées de cases. */
const rangeeDuPlan = (i: number, genre: Genre, h: number): number => (2 * i + (genre === 'pose' ? 1 : 0)) * h;

/** Le rayon (distance de Tchebychev, en cases) des lectures des faces de sol d'une case : `pente.ts` `dessusDe`,
 *  `traverseeLeLongDe` ; `floors.ts` `floorFaces`. */
const RAYON_DU_SOL = 2;

type Case = Readonly<{ x: number; y: number; z: number }>;

/** Une face du volume à sa place : sa case, son genre et sa provenance. */
type FacePlacee = Readonly<FaceListee & { genre: Genre }>;

/** Les quads orientés d'une face (`faceQuadsOriented`). */
type QuadsDeFace = Readonly<ReturnType<typeof faceQuadsOriented>>;

/** Une face rangée dans un morceau. */
type FaceDuMorceau = FacePlacee & FaceRangee;

/**
 * L'état d'où le volume d'une scène se reprend (`volumeDepuis`) : la scène vue par son volume (`SceneDuVolume`) dont il
 * est issu, les montants de chaque couche (`montantsDeLaCouche`, par case `x,y`), par couche et par case les faces de sol,
 * par décor posé (`PoseDeDecor.cle`) sa pose et ses faces, par crête
 * (sa case et son arête) ses faces, par côté d'emprise (`FacesDeMasse.cle`) les faces de sa masse, par case de
 * flottaison sa face de mer, les quads de chaque face, et par morceau ses faces, leurs rangs et le morceau.
 */
export interface EtatDuVolume {
  readonly catalogue: Catalogue;
  readonly scene: Readonly<SceneDuVolume>;
  readonly montants: ReadonlyMap<number, ReadonlyMap<string, readonly Face[]>>;
  readonly sols: ReadonlyMap<number, readonly (readonly Face[] | null)[]>;
  readonly decors: ReadonlyMap<string, DecorPose>;
  readonly cretes: ReadonlyMap<string, Readonly<{ canon: string; faces: readonly Face[] }>>;
  readonly masses: ReadonlyMap<string, Readonly<{ canon: string; faces: readonly Face[] }>>;
  readonly mer: ReadonlyMap<string, readonly Face[]>;
  readonly quads: ReadonlyMap<Face, QuadsDeFace>;
  readonly morceaux: ReadonlyMap<string, Readonly<{ faces: readonly FaceDuMorceau[]; morceau: MorceauDuMonde }>>;
}

/** Un décor posé dans le volume (`posesDuVolume`) : sa pose et sa case (`FaceListee.cell`). */
type PoseAuVolume = Readonly<{ pose: PoseDeDecor; cell: Case }>;

/** Un décor posé : sa pose, la case de sa teinte, et ses faces (`facesDuDecor`). */
type DecorPose = PoseAuVolume & Readonly<{ faces: readonly Face[] }>;

/**
 * Un décor posé dans le volume (`posesDesDecors`) : ce que ses faces (`facesDuDecor`) portent, le seul calcul de son
 * ancre, de son cap et de son pied, que le volume et le pont lisent tous deux.
 */
export interface PoseDeDecor {
  /**
   * son identité dans le monde : `entite/<id>` pour une entité `prop`, `terrain/<x,y,z>` de sa case pour le terrain,
   * `architecture/<corps>:<section>:<ornement>` pour un ornement de façade, `ornement/<corps>:<masse>:<rang>`
   * pour un ornement d'identité de bâtiment et `souche/<entité>` pour la souche d'un foyer (`ornementsDuBati`,
   * `OrnementDuBati.id`).
   */
  cle: string;
  /** l'id de son type de décor (`props.json`), celui que porte `decor` de ses surfaces. */
  prop: string;
  /**
   * le point de la scène, en cases continues (la case centrée sur l'entier), où se pose l'origine de sa recette :
   * `ancreDuDecor` pour une entité `prop`, le centre de sa case pour le décor du terrain, `OrnementDuBati.ancre`
   * pour un ornement du bâti.
   */
  ancre: { x: number; y: number };
  /**
   * son cap cardinal résolu (`capVolumique` du `facing` d'une entité `prop`, `S` sans lui ; celui de `decorDuTerrain` pour
   * le décor du terrain, `OrnementDuBati.cap` pour un ornement du bâti), dans le repère de `rotatePropLocal`
   * (`src/data/schemas/props.types.ts`) : `S` laisse la recette telle qu'authorée, chaque cran la tourne de 45° horaires.
   */
  cap: Dir4;
  /** les degrés horaires dont il tourne au-delà de `cap` (`SceneEntity.biaisDeg`), absent d'un décor droit (`OrnementDuBati.biaisDeg` pour un ornement du bâti). */
  biaisDeg?: number;
  /** combien de fois la taille de sa recette il prend (`SceneEntity.echelle`), absent à sa taille. VDM 39 l.106 */
  echelle?: number;
  /**
   * la hauteur de son pied, en mètres : `piedDuDecor` pour une entité `prop`, `heightAt` de sa case pour le terrain,
   * `solM + sureleveM` pour un ornement du bâti.
   */
  piedM: number;
  /** la case que portent ses triangles dans `cases` (`caseSurLaCarte`) : celle de son voile et de son retrait. */
  case: { x: number; y: number; z: number };
  /** l'id de son entité `prop`, absent pour le décor du terrain (`decorDuTerrain`). */
  entId?: string;
  /** présent quand il éclaire (`mapLights`), comme `luminaire` de ses surfaces. */
  luminaire?: true;
  /**
   * la nappe de toit qui le porte (`nappeKey`, `OrnementDuBati.nappe`). Elle porte ses faces de recette
   * (`toitsDuMonde`) ou son modèle. L'hôte retire l'ornement quand elle est levée (`toitsLeves`).
   */
  nappe?: string;
}

/** `a` et `b` posent-ils le même décor au même endroit, éclairant ou non de même ? */
const memePose = (a: PoseDeDecor, b: PoseDeDecor): boolean =>
  a.prop === b.prop && a.ancre.x === b.ancre.x && a.ancre.y === b.ancre.y && a.cap === b.cap && a.biaisDeg === b.biaisDeg && a.echelle === b.echelle && a.piedM === b.piedM
  && memeCase(a.case, b.case) && a.entId === b.entId && a.luminaire === b.luminaire && a.nappe === b.nappe;

/** Ce qu'un site déclare d'un décor à poser (`poser`). */
type APoser = Readonly<{
  cle: (surLaCarte: Case) => string; ref: string | undefined; facing: Dir8 | undefined; biaisDeg?: number; echelle?: number;
  ancre: { x: number; y: number }; piedM: number; cell: Case; entId?: string; luminaire?: true; nappe?: string;
}>;

/** Le décor `a` posé sur `scene`, s'il se dessine en volume (`decorEnVolume`) sur une couche de la scène
 *  (`caseSurLaCarte`). */
const poser = (
  scene: Pick<Scene, 'dimensions' | 'layers'>,
  { cle, ref, facing, cell, ...a }: APoser,
  cat: Catalogue,
): PoseAuVolume | undefined => {
  const resolu = decorEnVolume(ref, facing, cat);
  const surLaCarte = caseSurLaCarte(scene, cell);
  if (!resolu || !surLaCarte) return;
  return { pose: { cle: cle(surLaCarte), prop: resolu.prop.id, cap: resolu.cap, case: surLaCarte, ...a }, cell };
};

/** Le préfixe de la clé de pose (`PoseDeDecor.cle`) d'un ornement du bâti, par sa source. */
const PREFIXE_DE_CLE = { architecture: 'architecture', ornament: 'ornement', souche: 'souche' } as const satisfies Record<OrnementDuBati['source'], string>;

/** Les ornements du bâti de `scene` qui portent un cap (`ornementsDuBati`), posés (`poser`), chacun sur sa nappe
 *  porteuse s'il en a une. PUR. */
function* posesDuBati(scene: SceneDuBati, cat: Catalogue) {
  for (const o of ornementsDuBati(scene, cat)) {
    if (!o.cap) continue;
    const p = poser(scene, {
      cle: () => `${PREFIXE_DE_CLE[o.source]}/${o.id}`, ref: o.prop, facing: o.cap, ...(o.biaisDeg ? { biaisDeg: o.biaisDeg } : {}),
      ancre: o.ancre, piedM: o.solM + o.sureleveM, cell: o.case, ...(o.nappe ? { nappe: o.nappe } : {}),
    }, cat);
    if (p) yield p;
  }
}

/** Les décors posés de `scene` vue par son volume (`couchesDuVolume` appliqué) : celui que son terrain pose sur chaque
 *  case de chaque couche (`decorDuTerrain`), case par case, puis chaque entité `prop`, dans l'ordre des entités, puis
 *  les ornements du bâti (`posesDuBati`). Un décor d'étage de `maisons` (`solDEtage`) tient à la plus haute couche. PUR. */
function* posesDuVolume<T>(scene: Readonly<SceneDuVolume>, cat: Catalogue, retenir: (p: PoseAuVolume) => T, maisons = scene.emprises) {
  const { w, h } = scene.dimensions;
  const mpt = sceneMetresPerTile(scene);
  const luminaires = new Set(mapLights(scene, cat).map((source) => source.srcId));
  const poses: T[] = [];
  for (const { z } of scene.layers) for (let i = 0; i < w * h; i++) {
    const x = i % w, y = Math.floor(i / w);
    const decor = decorDuTerrain(tileAt(scene, x, y, z, cat), x, y, z, cat);
    if (decor) {
      const p = poser(scene, {
        cle: (c) => `terrain/${spaceCellKey(c.x, c.y, c.z)}`, ref: decor.prop, facing: decor.cap,
        ancre: { x, y }, piedM: heightAt(scene, x, y, z), cell: { x, y, z },
      }, cat);
      if (p) poses.push(retenir(p));
    }
    if ((i + 1) % 1024 === 0 || i + 1 === w * h) yield;
  }
  const meublee = { ...scene, emprises: maisons }, plusHaute = Math.max(...scene.layers.map((l) => l.z));
  let traites = 0;
  for (const ent of scene.entities) {
    if (ent.kind === 'prop') {
      const p = poser(scene, {
        cle: () => `entite/${ent.id}`, ref: ent.decor?.id, facing: ent.facing, ...(ent.biaisDeg ? { biaisDeg: ent.biaisDeg } : {}), ...(ent.echelle ? { echelle: ent.echelle } : {}),
        ancre: ancreDuDecor(ent, mpt, cat), piedM: piedDuDecor(meublee, ent, cat), entId: ent.id,
        cell: { ...ent.pos, z: solDEtage(meublee, ent, cat) === undefined ? ent.z ?? 0 : plusHaute },
        ...(luminaires.has(ent.id) ? { luminaire: true as const } : {}),
      }, cat);
      if (p) poses.push(retenir(p));
    }
    if (++traites % 128 === 0) yield;
  }
  for (const p of posesDuBati(scene, cat)) {
    poses.push(retenir(p));
    if (++traites % 128 === 0) yield;
  }
  return poses;
}

/** Le décor `pose` posé, ses faces modelées par la recette de son type (`facesDuDecor`) à l'échelle `mpt`. */
const decorPose = ({ pose, cell }: PoseAuVolume, mpt: number, cat: Catalogue): DecorPose => {
  const { prop, ancre, cap, biaisDeg, echelle, piedM, entId } = pose;
  const ancrage = { ancre, facing: cap, biaisDeg, echelle, baseHeightM: piedM, ...(entId !== undefined ? { entId } : {}) };
  return { pose, cell, faces: facesDuDecor(prop, ancrage, mpt, cat)! };
};

const memeCase = (a: Case, b: Case): boolean => a.x === b.x && a.y === b.y && a.z === b.z;

/** La reprise de `avant` vaut-elle pour `scene` : mêmes dimensions, échelle, matières de relief et suite des couches ? */
function memeCadre(avant: EtatDuVolume, scene: Readonly<SceneDuVolume>): boolean {
  const a = avant.scene;
  return a.dimensions.w === scene.dimensions.w && a.dimensions.h === scene.dimensions.h
    && sceneMetresPerTile(a) === sceneMetresPerTile(scene)
    && memeJsonCanonique(a.reliefDefaults, scene.reliefDefaults)
    && a.layers.length === scene.layers.length && a.layers.every((l, i) => l.z === scene.layers[i].z);
}

/** Les segments `walls` par arête (`edgeKey`), dans leur ordre. */
function parArete(walls: readonly WallSeg[]): Map<string, WallSeg[]> {
  const out = new Map<string, WallSeg[]>();
  for (const seg of walls) (out.get(edgeKey(seg)) ?? out.set(edgeKey(seg), []).get(edgeKey(seg))!).push(seg);
  return out;
}

/** Les cases `(x, y, z)` de `scene` dont le sol est à refaire depuis `avant` : dans toutes les couches, celles à
 *  `RAYON_DU_SOL` au plus d'une case dont la tuile, la hauteur ou un segment de `walls` (même objet, sinon même contenu)
 *  diffère ; et celles dont les montants diffèrent par contenu (la voûte de `capsSolid` comprise). */
function solARefaire(avant: EtatDuVolume, scene: Readonly<SceneDuVolume>, montants: EtatDuVolume['montants'], cat: Catalogue): (x: number, y: number, z: number) => boolean {
  const { w, h } = scene.dimensions;
  const a = avant.scene;
  const touchees: [number, number][] = [];
  scene.layers.forEach((couche, i) => {
    const { z } = couche;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const change = couche !== a.layers[i] && (tileAt(a, x, y, z, cat) !== tileAt(scene, x, y, z, cat)
          || heightAt(a, x, y, z) !== heightAt(scene, x, y, z));
        if (change) touchees.push([x, y]);
      }
  });
  if (a.walls !== scene.walls) {
    const [avantA, apresA] = [parArete(a.walls ?? []), parArete(scene.walls ?? [])];
    for (const cle of new Set([...avantA.keys(), ...apresA.keys()])) {
      const [sa, sb] = [avantA.get(cle) ?? [], apresA.get(cle) ?? []];
      if (sa.length === sb.length && sa.every((s, i) => memeJsonCanonique(s, sb[i]))) continue;
      for (const seg of [...sa, ...sb]) {
        touchees.push([seg.x, seg.y]);
        const voisine = NEIGHBOURS[seg.side as CellSide];
        if (voisine) touchees.push([seg.x + voisine[0], seg.y + voisine[1]]);
      }
    }
  }
  const marquees = new Uint8Array(w * h);
  for (const [cx, cy] of touchees)
    for (let y = Math.max(0, cy - RAYON_DU_SOL); y <= Math.min(h - 1, cy + RAYON_DU_SOL); y++)
      for (let x = Math.max(0, cx - RAYON_DU_SOL); x <= Math.min(w - 1, cx + RAYON_DU_SOL); x++) marquees[y * w + x] = 1;
  const montantsChanges = new Set<string>();
  for (const [z, parCase] of montants) {
    const anciens = avant.montants.get(z)!;
    for (const cle of new Set([...anciens.keys(), ...parCase.keys()]))
      if (!memeJsonCanonique(anciens.get(cle) ?? [], parCase.get(cle) ?? [])) montantsChanges.add(`${cle},${z}`);
  }
  return (x, y, z) => marquees[y * w + x] === 1 || montantsChanges.has(spaceCellKey(x, y, z));
}

/** Les faces d'un morceau sont-elles les mêmes : mêmes objets `Face` dans le même ordre, mêmes cases, même provenance,
 *  mêmes rangs de leurs quads ? */
const memesFaces = (a: readonly FaceDuMorceau[], b: readonly FaceDuMorceau[]): boolean =>
  a.length === b.length && a.every((f, i) => {
    const g = b[i];
    return f.face === g.face && memeCase(f.cell, g.cell) && memeCase(f.surLaCarte, g.surLaCarte) && f.navire === g.navire && f.flottaison === g.flottaison
      && f.luminaire === g.luminaire && f.decor === g.decor && f.priseSeulement === g.priseSeulement
      && f.rangs.length === g.rangs.length && f.rangs.every((r, j) => r === g.rangs[j]);
  });

/** Le volume du monde de `entree` (`volumeDuMonde`), ses couches vues par lui (`couchesDuVolume`), et l'état
 *  d'où le suivant se reprend, calculé depuis `precedent` : `null`, ou un état d'un autre cadre (`memeCadre`),
 *  refait tout, comme un changement de catalogue. Sinon, seul ce que la différence touche se refait. Le sol de chaque case de chaque couche
 *  (`floorFaces`), à refaire selon `solARefaire` ; la mer de la flottaison de chaque navire (`terrainDeLaMer`, à la hauteur 0,
 *  à la place du sol de la scène hors de ses ponts, sauf où l'on marche, `solPraticable`) ; les crêtes des façades couronnées (`cretesDesFacades`) et la
 *  masse de chaque côté d'emprise (`facesDeMasse`), reprises à contenu égal ; chaque décor posé (`posesDuVolume`) hors de ceux qu'une nappe porte
 *  (`PoseDeDecor.nappe`, `toitsDuMonde`), à son ancre, à son cap et sur son pied, repris à pose égale. Le rang
 *  coplanaire se calcule sur toutes les faces ; chaque face va au morceau de sa case sur la carte
 *  (`caseSurLaCarte`) et de son genre, aucun au-dessus de la plus haute couche ; un morceau aux mêmes faces
 *  (`memesFaces`) est repris, les autres se triangulent. Le sol et les crêtes d'une case que les ponts d'un navire
 *  posent portent ce navire (`provenanceDesNavires`) ; ses décors, non ; chaque face d'un décor porte `decor`, l'id
 *  de son type, et celles d'un décor qui éclaire (`mapLights`), `luminaire`. Les types de `decorsServis` gardent
 *  leurs triangles pour le rayon du pointeur (`priseSeulement`). `precedent` n'est
 *  jamais modifié. PUR. */
export function volumeDepuis(
  entree: Readonly<SceneDuVolume>, precedent: EtatDuVolume | null, decorsServis: ReadonlySet<string> | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { volume: VolumeDuMonde; etat: EtatDuVolume } {
  const scene: Readonly<SceneDuVolume> = { ...entree, layers: couchesDuVolume(entree, cat) };
  const mpt = sceneMetresPerTile(scene);
  const { w, h } = scene.dimensions;
  const provenance = provenanceDesNavires(scene, cat);
  const avant = precedent?.catalogue === cat && memeCadre(precedent, scene) ? precedent : null;
  const montants = new Map(scene.layers.map(({ z }) => [z, montantsDeLaCouche(scene, z, cat)]));
  const aRefaire = avant ? solARefaire(avant, scene, montants, cat) : () => true;
  const parCase = <T>(f: (x: number, y: number, z: number, i: number) => T) => new Map(scene.layers.map(({ z }) => [z, Array.from({ length: w * h }, (_, i) => f(i % w, Math.floor(i / w), z, i))]));
  const sols = parCase((x, y, z, i) =>
    avant && !aRefaire(x, y, z) ? avant.sols.get(z)![i] : floorFaces(scene, x, y, z, isOverhang(scene, x, y, z, cat), montants.get(z)!.get(`${x},${y}`) ?? [], cat));
  const decors = calculProgressif(posesDuVolume(scene, cat, (p) => p)).lire().filter(({ pose }) => !pose.nappe).map((p): DecorPose => {
    const ancien = avant?.decors.get(p.pose.cle);
    return ancien && memeCase(ancien.cell, p.cell) && memePose(ancien.pose, p.pose) ? ancien : decorPose(p, mpt, cat);
  });
  const enMer = [...provenance.flottaison].filter(([cle]) => {
    const [x, y, z] = cle.split(',').map(Number);
    return provenance.cases.has(cle) || !solPraticable(scene, x, y, z, undefined, cat);
  });
  const mer = new Map(enMer.map(([cle]): [string, readonly Face[]] => {
    const [x, y] = cle.split(',').map(Number);
    return [cle, avant?.mer.get(cle) ?? facesDuDessus({ x, y, h: 0, quarts: [], pente: false, marches: false, divisions: 1 }, terrainDeLaMer(cat))];
  }));
  const cretes = cretesDesFacades(scene, cat).map((c) => {
    const cle = `${spaceCellKey(c.case.x, c.case.y, c.case.z)}|${edgeKey(c.arete)}`;
    const canon = jsonCanonique(c.faces);
    const ancienne = avant?.cretes.get(cle);
    return { cle, case: c.case, canon, faces: ancienne?.canon === canon ? ancienne.faces : c.faces };
  });
  const masses = facesDeMasse(scene, cat).map((m) => {
    const canon = jsonCanonique(m.faces);
    const ancienne = avant?.masses.get(m.cle);
    return { cle: m.cle, case: m.case, canon, faces: ancienne?.canon === canon ? ancienne.faces : m.faces };
  });

  const duNavire = (cell: Case): Provenance => {
    const navire = provenance.cases.get(spaceCellKey(cell.x, cell.y, cell.z));
    return navire ? { navire } : {};
  };
  const placees: FacePlacee[] = [];
  for (const { z } of scene.layers)
    sols.get(z)!.forEach((faces, i) => {
      const cell = { x: i % w, y: Math.floor(i / w), z };
      const cle = spaceCellKey(cell.x, cell.y, z);
      if (!faces || (!provenance.cases.has(cle) && mer.has(cle))) return;
      for (const face of faces) placees.push({ face, cell, ...duNavire(cell), genre: 'sol' });
    });
  for (const [cle, navire] of enMer) {
    const [x, y, z] = cle.split(',').map(Number);
    for (const face of mer.get(cle)!) placees.push({ face, cell: { x, y, z }, flottaison: navire, genre: 'pose' });
  }
  for (const c of cretes) for (const face of c.faces) placees.push({ face, cell: c.case, ...duNavire(c.case), genre: 'pose' });
  for (const m of masses) for (const face of m.faces) placees.push({ face, cell: m.case, genre: 'pose' });
  for (const { pose, cell, faces } of decors) {
    const priseSeulement = decorsServis?.has(pose.prop) ? { priseSeulement: true as const } : {};
    const luminaire = pose.luminaire ? { luminaire: pose.luminaire } : {};
    for (const face of faces) placees.push({ face, cell, decor: pose.prop, ...luminaire, ...priseSeulement, genre: 'pose' });
  }

  const quads = new Map<Face, QuadsDeFace>();
  for (const { face } of placees) if (!quads.has(face)) quads.set(face, avant?.quads.get(face) ?? faceQuadsOriented(face, mpt, faceDepthM(face, cat)));
  const rangs = coplanarRanks(placees.flatMap(({ face }) => quads.get(face)!.quads));
  const indiceDe = new Map(scene.layers.map((l, i) => [l.z, i]));
  const parMorceau = new Map<string, { genre: Genre; z: number; faces: FaceDuMorceau[] }>();
  let k = 0;
  for (const f of placees) {
    const q = quads.get(f.face)!;
    const r = rangs.slice(k, (k += q.quads.length));
    const surLaCarte = caseSurLaCarte(scene, f.cell);
    if (!surLaCarte) continue;
    const cle = `${f.genre}/${blocDeLaCase(surLaCarte)}`;
    (parMorceau.get(cle) ?? parMorceau.set(cle, { genre: f.genre, z: surLaCarte.z, faces: [] }).get(cle)!).faces.push({ ...f, surLaCarte, quads: q, rangs: r });
  }
  const morceaux = new Map([...parMorceau].map(([cle, { genre, z, faces }]) => {
    const ancien = avant?.morceaux.get(cle);
    if (ancien && memesFaces(ancien.faces, faces)) return [cle, ancien];
    const contenu = { ...emballer(scene, faces, cat), rangee: rangeeDuPlan(indiceDe.get(z)!, genre, h) };
    return [cle, { faces, morceau: { cle, empreinte: empreinteDe(contenu), ...contenu } }];
  }));
  const hauteurs = scene.layers.map((l) => ({ z: l.z, rangees: Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => heightAt(scene, x, y, l.z))) }));
  return {
    volume: { metresParCase: mpt, hauteurs, morceaux: [...morceaux.values()].map((m) => m.morceau) },
    etat: {
      catalogue: cat, scene, montants, sols,
      decors: new Map(decors.map((d) => [d.pose.cle, d])),
      cretes: new Map(cretes.map((c) => [c.cle, c])),
      masses: new Map(masses.map((m) => [m.cle, m])),
      mer, quads, morceaux,
    },
  };
}

/** La scène vue par son volume : les champs `CHAMPS_DU_VOLUME` de `scene`, ses drapeaux réduits aux tuiles effondrées
 *  (`PREFIXE_TUILE_EFFONDREE`). */
const projectionDuVolume = (scene: Scene): SceneDuVolume => tableTotale(CHAMPS_DU_VOLUME, (c) => c === 'flags'
  ? Object.fromEntries(Object.entries(scene.flags).filter(([cle]) => cle.startsWith(PREFIXE_TUILE_EFFONDREE)))
  : scene[c]) as SceneDuVolume;

/** Le dernier volume calculé et son état de reprise, par l'identité du catalogue et les champs de la scène que lit le volume (`CHAMPS_DU_VOLUME`), les tuiles effondrées par la
 *  chaîne triée de leurs clés (`signatureDesFlags`) et les ids triés des décors servis. */
const volumeRetenu = memoByDeps<{ volume: VolumeDuMonde; etat: EtatDuVolume }>();
const volumeParScene = memoByRefDeps<Scene, VolumeDuMonde>();

/** Le volume du monde de `scene`, de toutes ses couches, en morceaux (`volumeDepuis`), repris du dernier calculé.
 *  Mémoïsé par scène, catalogue et contenu de `decorsServis` (`memoByRefDeps`). PUR. */
export function volumeDuMonde(
  scene: Scene, decorsServis: ReadonlySet<string> | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): VolumeDuMonde {
  const selection = decorsServis ? [...decorsServis].sort() : [];
  return volumeParScene(scene, [cat, ...selection], () => {
    const deps = [cat, ...CHAMPS_DU_VOLUME.map((c) => (c === 'flags' ? signatureDesFlags(scene, PREFIXE_TUILE_EFFONDREE) : scene[c])), ...selection];
    return volumeRetenu(deps, (precedent) => volumeDepuis(projectionDuVolume(scene), precedent?.value.etat ?? null, decorsServis, cat)).volume;
  });
}

/** Les décors posés de `scene` (`PoseDeDecor`), ceux dont le volume du monde (`volumeDuMonde`) pose les faces, dans
 *  son ordre (`posesDuVolume`), un décor d'étage au sol des `maisons` (`solDEtage`). Mémoïsés par scène, catalogue et
 *  maisons. PUR. */
const posesRetenues = memoByRefDeps<Scene, CalculProgressif<PoseDeDecor[]>>();

function calculDesPoses(scene: Scene, cat: Catalogue, maisons = scene.emprises) {
  return posesRetenues(scene, [cat, maisons], () => {
    const vue = projectionDuVolume(scene);
    return calculProgressif(posesDuVolume({ ...vue, layers: couchesDuVolume(vue, cat) }, cat, ({ pose }) => pose, maisons));
  });
}

export const preparerLesPosesDesDecors = (scene: Scene, cat: Catalogue, maisons = scene.emprises) =>
  calculDesPoses(scene, cat, maisons).preparer();

export function posesDesDecors(scene: Scene, cat: Catalogue = catalogueDuProcessus(), maisons = scene.emprises): PoseDeDecor[] {
  return calculDesPoses(scene, cat, maisons).lire();
}

/** Les octets du masque de ce que le regard retire du volume de `scene` (`volumeDuMonde`, `RetraitDuMonde`) : les cases
 *  des couches au-dessus de `activeZ` (sans lui, la plus haute), hors du sol d'une case qui coiffe un bloc plein
 *  (`capsSolid`, le chemin de ronde reste montré), et celles du `couvercle` (clés `x,y,z`, `spaceCellKey`), chacune dans
 *  le plan de son genre. PUR. */
export function octetsDuRetrait(
  scene: Scene, activeZ = Math.max(...scene.layers.map((l) => l.z)), couvercle: ReadonlySet<string> = new Set(),
  cat: Catalogue = catalogueDuProcessus(),
): Uint8Array {
  const { w, h } = scene.dimensions;
  const octets = new Uint8Array(2 * scene.layers.length * h * w);
  scene.layers.forEach(({ z }, i) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const couverte = couvercle.has(spaceCellKey(x, y, z));
        const dessus = z > activeZ;
        if (couverte || dessus) octets[(rangeeDuPlan(i, 'pose', h) + y) * w + x] = RETIREE;
        if (couverte || (dessus && !capsSolid(scene, x, y, z, cat))) octets[(rangeeDuPlan(i, 'sol', h) + y) * w + x] = RETIREE;
      }
  });
  return octets;
}

/** Le masque de ce que le regard retire du volume de `scene` (`octetsDuRetrait`), en base64. PUR. */
export function retraitDuMonde(
  scene: Scene, activeZ: number | undefined = undefined, couvercle: ReadonlySet<string> | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): RetraitDuMonde {
  return { masque: enBase64(octetsDuRetrait(scene, activeZ, couvercle, cat)), largeur: scene.dimensions.w, rangees: 2 * scene.layers.length * scene.dimensions.h };
}

/** Les dernières nappes de toit calculées, par le catalogue et les champs de la
 *  scène que lisent les ornements du bâti qu'elles portent (`CHAMPS_DU_BATI`, ceux des toits compris) et les ids triés des décors servis. */
const toitsRetenus = memoByDeps<NappeDuMonde[]>();
const toitsParScene = memoByRefDeps<Scene, NappeDuMonde[]>();

/** Les nappes de toit de `scene`, une par masse de bâtiment (`nappeKey`), chacune de ses pans et de ses pignons, des
 *  faces des ornements du bâti qu'elle porte (`posesDuBati`, `PoseDeDecor.nappe`) hors de `decorsServis`, et son
 *  empreinte. Mémoïsées par scène, catalogue et contenu de `decorsServis` (`memoByRefDeps`). PUR. */
export function toitsDuMonde(
  scene: Scene, decorsServis: ReadonlySet<string> | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): NappeDuMonde[] {
  const vue: SceneDuBati = scene;
  const selection = decorsServis ? [...decorsServis].sort() : [];
  return toitsParScene(scene, [cat, ...selection], () => toitsRetenus([cat, ...CHAMPS_DU_BATI.map((c) => vue[c]), ...selection], () => {
    const parNappe = new Map<string, FaceListee[]>();
    for (const el of buildRoofs(vue, undefined, cat)) {
      const cle = nappeKey(el.bodyId!, el.sectionId!);
      const faces = parNappe.get(cle) ?? parNappe.set(cle, []).get(cle)!;
      for (const face of el.faces) faces.push({ face, cell: el.cell });
    }
    for (const p of posesDuBati(vue, cat)) {
      if (!p.pose.nappe) continue;
      const faces = parNappe.get(p.pose.nappe) ?? parNappe.set(p.pose.nappe, []).get(p.pose.nappe)!;
      for (const face of decorPose(p, sceneMetresPerTile(vue), cat).faces)
        faces.push({ face, cell: p.cell, decor: p.pose.prop });
    }
    return [...parNappe].map(([cle, listees]) => nappe(vue, cle, listees, decorsServis, cat));
  }));
}

/** La nappe `cle` des faces `listees` de `scene`, de rangs communs (`coplanarRanks`), chacune rangée à la case de la
 *  carte la plus proche de la sienne (`caseBornee`), et son empreinte. */
const nappe = (scene: Pick<Scene, 'dimensions' | 'metresPerTile'>, cle: string, listees: readonly FaceListee[], decorsServis: ReadonlySet<string> | undefined, cat: Catalogue): NappeDuMonde => {
  const mpt = sceneMetresPerTile(scene);
  const faces = listees.map((f) => ({ ...f, quads: faceQuadsOriented(f.face, mpt, faceDepthM(f.face, cat)) }));
  const rangs = coplanarRanks(faces.flatMap(({ quads }) => quads.quads));
  let k = 0;
  const rangees = faces.flatMap((f): FaceRangee[] => {
    const r = rangs.slice(k, (k += f.quads.quads.length));
    return f.decor && decorsServis?.has(f.decor) ? [] : [{ ...f, surLaCarte: caseBornee(scene, f.cell), rangs: r }];
  });
  const geometrie = emballer(scene, rangees, cat);
  return { cle, empreinte: empreinteDe(geometrie), ...geometrie };
};

/** Les nappes de toit que le groupe dégage, posé sur `allies` (`clearedSpace`, `cutawayForSection`) : celles qui
 *  couvrent l'espace où il se tient. PUR. */
export function toitsLeves(scene: Scene, allies: readonly { x: number; y: number; z?: number }[], cat: Catalogue = catalogueDuProcessus()): string[] {
  return [...new Set(buildRoofs(scene, { allies: [...allies] }, cat).filter((el) => el.states.roofOccupied).map((el) => nappeKey(el.bodyId!, el.sectionId!)))];
}

/** Les clés (`nappeKey`) de toutes les nappes de toit de `scene` (`toitsDuMonde`). PUR. */
export function toutesLesNappes(scene: Scene, cat: Catalogue = catalogueDuProcessus()): string[] {
  return [...new Set(buildRoofs(scene, undefined, cat).map((el) => nappeKey(el.bodyId!, el.sectionId!)))];
}

/** Les dernières couronnes calculées, par le catalogue et les champs de la scène
 *  qu'elles lisent (`CHAMPS_DES_COURONNES`). */
const couronnesRetenues = memoByDeps<NappeDuMonde[]>();
const couronnesParScene = memoByRefDeps<Scene, NappeDuMonde[]>();

/** Les couronnes crénelées des murs fortifiés de `scene` hors des ponts de ses navires (`aretesHorsDesNavires`), de
 *  toutes ses couches (apparence à `parapet`), une par arête droite, nommée par sa clé (`edgeKey`) : la part sur cette
 *  arête de la couronne de son parcours (`couronnesDesParcours`), centrée sur le mur et posée au sommet de sa face
 *  pleine (`sommetDuMur`). Un mur abattu (`structureIsDown`) n'en
 *  porte aucune et ne fait partie d'aucun parcours : ses voisins finissent là par un bout libre ; un corps de garde
 *  (`door`) en brèche garde la sienne sur son linteau. Chacune avec son empreinte. Mémoïsées par scène et catalogue,
 *  puis retenues sur leurs entrées (`couronnesRetenues`). PUR. */
export function couronnesDuMonde(scene: Scene, cat: Catalogue = catalogueDuProcessus()): NappeDuMonde[] {
  const vue: SceneDesCouronnes = scene;
  return couronnesParScene(scene, [cat], () => couronnesRetenues([cat, ...CHAMPS_DES_COURONNES.map((c) => (c === 'flags' ? signatureDesFlags(vue, PREFIXE_STRUCTURE_ABATTUE) : vue[c]))], () => {
    const facades = facadeEdges(vue);
    const murs = aretesHorsDesNavires(vue, cat).flatMap((seg) => {
      const apparence = edgeAppearance(facades.get(edgeKey(seg)), seg, cat);
      if (!apparence.parapet || (seg.side !== 'N' && seg.side !== 'E')) return [];
      if (!apparence.door && structureIsDown(vue, seg)) return [];
      return [{ seg, arete: { x: seg.x, y: seg.y, side: seg.side, baseH: sommetDuMur(vue, seg, apparence, cat), apparence, dedans: 0 as const } }];
    });
    const faces = couronnesDesParcours(murs.map((m) => m.arete), sceneMetresPerTile(vue));
    return murs.map(({ seg }, i) => nappe(vue, edgeKey(seg), faces[i].map((face) => ({ face, cell: { x: seg.x, y: seg.y, z: seg.z ?? 0 } })), undefined, cat));
  }));
}
