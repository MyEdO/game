/**
 * LE GÉNÉRATEUR DES EMPRISES d'une scène (`Scene.emprises`, conception « ville » § 4.3) : ce que chaque emprise tire de
 * sa recette (`buildings.json`) et de sa graine, une fois par scène et catalogue — ses étages, la pente et le faîte de
 * son toit (`empriseResolue`), ses côtés mitoyens (`aveugles`), ses cases couvertes (`casesCouvertes`) —, et ce qu'elle
 * émet dans les sorties existantes : les faces de sa masse percée de ses baies (`facesDeMasse`) et les arêtes de
 * ses travées (`aretesDesEmprises`), toutes deux lues d'un seul producteur des travées (`traveesDesEmprises`). Le
 * contour est en cases, la case (x, y) centrée sur le point (x, y). PUR.
 *
 * Valeurs du générateur reprises du prototype d'Ubersreik (`merchantHouse` de `ubersreik/dist/city.js`) : l'aléa
 * d'étage (`story`), la règle des petites emprises (`petit`) et la part de baies par pan (`bays` des villas, une baie
 * par 2,87 m) ; la porte de chaque façade libre du rez va à la travée la plus proche du milieu qui ne recouvre aucune
 * voisine ; la mitoyenneté est la règle `shared` de l'atelier (`atelier/murs.py`). Les pièces de kit posées sur la
 * masse et leurs baies suivent `FACADES_DES_KITS`.
 */
import type { AreteDessinee } from '../aretes';
import type { Face, GP } from './types';
import type { MaterialRef } from '../../../data/schemas/materials.types';
import { entreeDe, type Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { FACADES_DES_KITS, LONGUEUR_DE_PAN_M, RETOUR_DE_POSE_M, SAILLIE_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { aireCommune, aireOrientee, carreDeLaDistanceAuSegment, contourRecule, seCoupent, type BordRecule } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { hash32, seedStream } from '../../../lib/hash';
import { dansLeContour, enveloppeConvexe } from '../../decorDeCarte';
import { heightAt, type Emprise, type Scene } from '../scene';
import { memoByRefDeps } from '../sceneMemo';
import { inMapBounds } from '../zones';
import { partsDesCases, type PartsDesCases } from './partsDesCases';
import { hauteurDeLApparence, structureAppearance } from './structures';
import { gpToWorld, polyNormal } from './worldTris';
import { reculAuNoeud } from '../piecesDeToit';

type Point = { readonly x: number; readonly y: number };
type CaseDuPlan = { x: number; y: number };

/** La vue de la scène que lit le générateur. */
type SceneDesEmprises = Pick<Scene, 'metresPerTile' | 'dimensions' | 'layers' | 'roofDefaults'> & { emprises?: readonly Emprise[] };

/** La plus petite part principale (m²) d'une case marchable : en deçà, la case est couverte. */
const PART_MARCHABLE_MIN_M2 = 0.25;
/** Mitoyenneté : le décalage vers le dehors des cinq témoins d'un côté (m), leurs places le long du côté, la distance
 *  (m) sous laquelle une autre emprise masque un témoin, et la longueur (m) sous laquelle un côté n'est jamais aveugle. */
const DECALAGE_DES_TEMOINS_M = 0.21;
const PLACES_DES_TEMOINS = [0.15, 0.38, 0.5, 0.62, 0.85] as const;
const VOISINE_PROCHE_M = 0.32;
const COTE_MITOYEN_MIN_M = 0.25;
/** La longueur (m) sous laquelle un côté libre ne porte aucune pièce, seulement le pan de sa masse. */
const PAN_MIN_M = 1;
/** La part des pans à fenêtre, hors porte. */
const PART_DE_FENETRES = 0.7;
/** L'aléa (m) ajouté à la hauteur d'étage du type ou de l'apparence. */
const ALEA_D_ETAGE_M = 0.27;
/** Une emprise est petite, d'un seul étage, quand le petit côté (m) ou l'aire (m²) de sa boîte orientée est en deçà. */
const PETIT_COTE_M = 3.6;
const PETITE_AIRE_M2 = 19;
/** La distance (m) de part et d'autre du milieu d'une arête où se lisent les cases qu'elle sépare. */
const ECART_DES_CASES_M = 0.5;

const AUCUNE_EMPRISE: readonly Emprise[] = [];

/** Le côté de rang `k` du contour `anneau`, sa longueur, et sa normale unitaire vers le dehors : à droite du côté si
 *  le contour est `direct` (`aireOrientee` positive), à gauche sinon. */
function coteDuContour(anneau: readonly Point[], k: number, direct: boolean): { a: Point; b: Point; longueur: number; dehors: Point } {
  const m = anneau.length, a = anneau[k], b = anneau[(k + 1) % m];
  const longueur = Math.hypot(b.x - a.x, b.y - a.y);
  const droite = { x: (b.y - a.y) / longueur, y: (a.x - b.x) / longueur };
  return { a, b, longueur, dehors: direct ? droite : { x: -droite.x, y: -droite.y } };
}

/** Les cases dont le carré touche la boîte du contour : de (`x0`, `y0`) à (`x1`, `y1`) compris. */
function boiteDeCases(contour: readonly Point[]): { x0: number; y0: number; x1: number; y1: number } {
  const caseDe = (v: number) => Math.floor(v + 0.5);
  return {
    x0: caseDe(Math.min(...contour.map((p) => p.x))), y0: caseDe(Math.min(...contour.map((p) => p.y))),
    x1: caseDe(Math.max(...contour.map((p) => p.x))), y1: caseDe(Math.max(...contour.map((p) => p.y))),
  };
}

/** Combien des `parCote²` points du raster de l'œil de la case (`x`, `y`) le contour (non dilaté) contient. */
function pointsDansLaCase(contour: readonly Point[], x: number, y: number, parCote: number): number {
  let n = 0;
  for (let v = 0; v < parCote; v++) for (let u = 0; u < parCote; u++)
    if (dansLeContour({ x: x - 0.5 + (u + 0.5) / parCote, y: y - 0.5 + (v + 0.5) / parCote }, contour)) n++;
  return n;
}

/** La CASE MAÎTRESSE du contour `contour` : celle dont il contient le plus de points du raster de l'œil (`parCote`
 *  par côté de case), la première rangée par rangée à égalité ; aucune s'il n'en contient aucun. PUR. */
export function caseMaitresse(contour: readonly Point[], parCote: number): CaseDuPlan | undefined {
  const { x0, y0, x1, y1 } = boiteDeCases(contour);
  let [meilleure, retenue]: [number, CaseDuPlan | undefined] = [0, undefined];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const n = pointsDansLaCase(contour, x, y, parCote);
    if (n > meilleure) [meilleure, retenue] = [n, { x, y }];
  }
  return retenue;
}

const couvertesRetenues = memoByRefDeps<readonly Emprise[], ReadonlyMap<string, readonly CaseDuPlan[]>>();

/** Les CASES COUVERTES de chaque emprise de `scene`, par id, rangée par rangée : le seul producteur des cases d'une
 *  emprise. Une case est couverte quand sa part principale (`partsDesCases`) fait moins de `PART_MARCHABLE_MIN_M2` ; elle
 *  va à chaque emprise qui contient son centre, sinon à la première de celles qui contiennent le plus de ses points.
 *  Une emprise dont aucune case couverte n'a le centre dans son contour couvre en plus sa case maîtresse
 *  (`caseMaitresse`). Retenues par liste d'emprises et échelle (`memoByRefDeps`). PUR. */
export function casesCouvertes(scene: Pick<Scene, 'metresPerTile'> & { emprises?: readonly Emprise[] }): ReadonlyMap<string, readonly CaseDuPlan[]> {
  const emprises = scene.emprises ?? AUCUNE_EMPRISE;
  return couvertesRetenues(emprises, [sceneMetresPerTile(scene)], () => couvrir(emprises, partsDesCases(scene)));
}

function couvrir(emprises: readonly Emprise[], parts: PartsDesCases): ReadonlyMap<string, readonly CaseDuPlan[]> {
  const seuil = PART_MARCHABLE_MIN_M2 / parts.pasM ** 2;
  const couverte = (x: number, y: number) => {
    const [i, j] = [x - parts.x0, y - parts.y0];
    return i >= 0 && j >= 0 && i < parts.largeur && j < parts.hauteur && parts.taille[j * parts.largeur + i] < seuil;
  };
  const boites = new Map(emprises.map((e) => [e, boiteDeCases(e.contour)]));
  const parEmprise = new Map(emprises.map((e): [string, CaseDuPlan[]] => [e.id, []]));
  for (let y = parts.y0; y < parts.y0 + parts.hauteur; y++) for (let x = parts.x0; x < parts.x0 + parts.largeur; x++) {
    if (!couverte(x, y)) continue;
    let porteuses = emprises.filter((e) => dansLeContour({ x, y }, e.contour));
    if (!porteuses.length) {
      let meilleure = 0;
      for (const e of emprises) {
        const b = boites.get(e)!;
        if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue;
        const n = pointsDansLaCase(e.contour, x, y, parts.parCote);
        if (n > meilleure) [meilleure, porteuses] = [n, [e]];
      }
    }
    for (const e of porteuses) parEmprise.get(e.id)!.push({ x, y });
  }
  for (const e of emprises) {
    const b = boites.get(e)!;
    let couvre = false;
    for (let y = b.y0; y <= b.y1 && !couvre; y++) for (let x = b.x0; x <= b.x1 && !couvre; x++)
      couvre = couverte(x, y) && dansLeContour({ x, y }, e.contour);
    if (couvre) continue;
    const maitresse = caseMaitresse(e.contour, parts.parCote);
    const cases = parEmprise.get(e.id)!;
    if (maitresse && !cases.some((c) => c.x === maitresse.x && c.y === maitresse.y)) cases.push(maitresse);
  }
  for (const cases of parEmprise.values()) cases.sort((p, q) => p.y - q.y || p.x - q.x);
  return parEmprise;
}

const aveuglesRetenus = memoByRefDeps<readonly Emprise[], ReadonlyMap<string, readonly boolean[]>>();

/** Par côté du contour de `emprise` (le côté de rang k joint ses sommets k et k + 1), est-il AVEUGLE, mitoyen d'une
 *  autre emprise de `scene` : `pansOuverts` posé, tout côté qu'il ne nomme pas ; sinon la règle `shared` — un côté d'au
 *  moins `COTE_MITOYEN_MIN_M` dont au plus un des cinq témoins (`PLACES_DES_TEMOINS`, décalés de
 *  `DECALAGE_DES_TEMOINS_M` vers le dehors) n'a aucune autre emprise à moins de `VOISINE_PROCHE_M`. `emprise` est une
 *  emprise de `scene`. Retenus par liste d'emprises et échelle (`memoByRefDeps`). PUR. */
export function aveugles(scene: Pick<Scene, 'metresPerTile'> & { emprises?: readonly Emprise[] }, emprise: Emprise): readonly boolean[] {
  const emprises = scene.emprises ?? AUCUNE_EMPRISE;
  const mpc = sceneMetresPerTile(scene);
  return aveuglesRetenus(emprises, [mpc], () => mitoyennetes(emprises, mpc)).get(emprise.id)!;
}

function mitoyennetes(emprises: readonly Emprise[], mpc: number): ReadonlyMap<string, readonly boolean[]> {
  const anneaux = emprises.map((e) => {
    const anneau = e.contour.map((p) => ({ x: p.x * mpc, y: p.y * mpc }));
    const [xs, ys] = [anneau.map((p) => p.x), anneau.map((p) => p.y)];
    return { anneau, direct: aireOrientee(anneau) > 0, x0: Math.min(...xs) - VOISINE_PROCHE_M, x1: Math.max(...xs) + VOISINE_PROCHE_M, y0: Math.min(...ys) - VOISINE_PROCHE_M, y1: Math.max(...ys) + VOISINE_PROCHE_M };
  });
  const r2 = VOISINE_PROCHE_M ** 2;
  const masque = (p: Point, q: (typeof anneaux)[number]) => p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 && p.y <= q.y1
    && (dansLeContour(p, q.anneau) || q.anneau.some((a, k) => carreDeLaDistanceAuSegment(p, a, q.anneau[(k + 1) % q.anneau.length]) < r2));
  return new Map(emprises.map((e, i) => [e.id, e.contour.map((_, k) => {
    if (e.pansOuverts) return !e.pansOuverts.includes(k);
    const { a, b, longueur, dehors } = coteDuContour(anneaux[i].anneau, k, anneaux[i].direct);
    if (longueur < COTE_MITOYEN_MIN_M) return false;
    const visibles = PLACES_DES_TEMOINS.map((t) => ({
      x: a.x + (b.x - a.x) * t + dehors.x * DECALAGE_DES_TEMOINS_M,
      y: a.y + (b.y - a.y) * t + dehors.y * DECALAGE_DES_TEMOINS_M,
    })).filter((p) => !anneaux.some((q, j) => j !== i && masque(p, q)));
    return visibles.length <= 1;
  })]));
}

/** Le nombre de TRAVÉES d'un côté libre de `longueurM` mètres : une par `LONGUEUR_DE_PAN_M`, au moins une, et aucune
 *  sous `PAN_MIN_M`. PUR. */
export function travees(longueurM: number): number {
  return longueurM < PAN_MIN_M ? 0 : Math.max(1, Math.round(longueurM / LONGUEUR_DE_PAN_M));
}

/** Un étage d'une emprise : son pied (m, le sol de l'emprise plus les étages du dessous), sa hauteur (m) et l'id de
 *  l'apparence de ses murs (`structureAppearance.json`). */
export interface EtageDEmprise { readonly piedM: number; readonly hauteurM: number; readonly apparence: string }

/** Ce qu'une emprise tire de sa recette et de sa graine : ses étages du rez au dernier, la pente de son toit (°), et
 *  son faîte — son angle (°, au repère de la scène, de +x vers +y), sa ligne de `de` à `a` au milieu de la boîte du
 *  contour orientée sur lui, et sa demi-portée, en cases. */
export interface EmpriseResolue {
  readonly etages: readonly EtageDEmprise[];
  readonly penteDeg: number;
  readonly faite: { readonly angleDeg: number; readonly de: Point; readonly a: Point; readonly demiPortee: number };
}

/** L'étendue du contour `contour` sur l'axe unitaire `u` et sur sa normale. */
function etendues(contour: readonly Point[], u: Point): { u0: number; u1: number; v0: number; v1: number } {
  const us = contour.map((p) => p.x * u.x + p.y * u.y), vs = contour.map((p) => p.y * u.x - p.x * u.y);
  return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
}

/** La boîte orientée du contour : la plus petite en aire parmi celles qu'oriente un côté de son enveloppe convexe
 *  (`enveloppeConvexe`), l'angle (rad) de son grand côté et ses deux côtés, en cases. */
function boiteOrientee(contour: readonly Point[]): { angle: number; grand: number; petit: number } {
  const tour = enveloppeConvexe(contour);
  let boite = { angle: 0, grand: 0, petit: 0, aire: Infinity };
  tour.forEach((a, i) => {
    const b = tour[(i + 1) % tour.length], l = Math.hypot(b.x - a.x, b.y - a.y);
    if (!l) return;
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    const { u0, u1, v0, v1 } = etendues(tour, u);
    const [du, dv] = [u1 - u0, v1 - v0];
    if (du * dv >= boite.aire) return;
    boite = du >= dv
      ? { angle: Math.atan2(u.y, u.x), grand: du, petit: dv, aire: du * dv }
      : { angle: Math.atan2(u.x, -u.y), grand: dv, petit: du, aire: du * dv };
  });
  return boite;
}

const resoluesRetenues = memoByRefDeps<readonly Emprise[], ReadonlyMap<string, EmpriseResolue>>();

/** L'emprise `emprise` de `scene` résolue (`EmpriseResolue`). Le nombre d'étages : `levels`, sinon un si l'emprise est
 *  petite (`PETIT_COTE_M`, `PETITE_AIRE_M2`), sinon tiré dans la plage `etages` du type, sinon un. Le rez prend
 *  `apparenceDuRez`, les étages l'une des `apparencesDesEtages` tirée, sinon celle du rez. La hauteur d'étage :
 *  `hauteurDEtageM` de l'emprise, sinon celle du type, sinon `hauteurDeLApparence`, plus l'aléa d'étage tiré. Le sol
 *  est le plus bas de ses cases couvertes (`casesCouvertes`). La pente : `pitchDeg` de l'emprise, sinon tirée dans la
 *  plage du type, sinon la pente de référence de la scène. Le faîte suit `ridgeDeg`, sinon le grand côté de la boîte
 *  orientée du contour. Chaque tirage a son flux, `seedStream(hash32(graine, '<usage>'))`. Retenues par liste
 *  d'emprises, catalogue et champs lus (`memoByRefDeps`). PUR. */
export function empriseResolue(scene: SceneDesEmprises, emprise: Emprise, cat: Catalogue = catalogueDuProcessus()): EmpriseResolue {
  const emprises = scene.emprises ?? AUCUNE_EMPRISE;
  const deps = [cat, sceneMetresPerTile(scene), scene.dimensions, scene.layers, scene.roofDefaults];
  return resoluesRetenues(emprises, deps, () => new Map(emprises.map((e) => [e.id, resoudre(scene, e, cat)]))).get(emprise.id)!;
}

function resoudre(scene: SceneDesEmprises, emprise: Emprise, cat: Catalogue): EmpriseResolue {
  const type = entreeDe('buildings', emprise.style.id, cat);
  const tirage = (usage: string) => seedStream(hash32(emprise.graine, usage))();
  const mpc = sceneMetresPerTile(scene);
  const boite = boiteOrientee(emprise.contour);
  const petite = boite.petit * mpc < PETIT_COTE_M || boite.grand * boite.petit * mpc ** 2 < PETITE_AIRE_M2;
  const plage = type?.etages;
  const niveaux = emprise.levels ?? (petite || !plage ? 1 : plage.min + Math.floor(tirage('etages') * (plage.max - plage.min + 1)));
  const rez = structureAppearance(type?.apparenceDuRez?.id, cat);
  const choix = type?.apparencesDesEtages;
  const haut = choix ? structureAppearance(choix[Math.floor(tirage('apparence') * choix.length)], cat) : rez;
  const alea = ALEA_D_ETAGE_M * tirage('hauteur');
  const cases = casesCouvertes(scene).get(emprise.id) ?? [];
  const sol = cases.length ? Math.min(...cases.map((c) => heightAt(scene, c.x, c.y))) : 0;
  const etages: EtageDEmprise[] = [];
  for (let i = 0, pied = sol; i < niveaux; i++) {
    const apparence = i === 0 ? rez : haut;
    const hauteurM = emprise.hauteurDEtageM ?? (type?.hauteurDEtageM ?? hauteurDeLApparence(apparence)) + alea;
    etages.push({ piedM: pied, hauteurM, apparence: apparence.id });
    pied += hauteurM;
  }
  const pente = type?.pitchDeg;
  const angleDeg = emprise.ridgeDeg ?? ((((boite.angle * 180) / Math.PI) % 180) + 180) % 180;
  const u = { x: Math.cos((angleDeg * Math.PI) / 180), y: Math.sin((angleDeg * Math.PI) / 180) };
  const { u0, u1, v0, v1 } = etendues(emprise.contour, u);
  const vm = (v0 + v1) / 2;
  const auPlan = (s: number): Point => ({ x: u.x * s - u.y * vm, y: u.y * s + u.x * vm });
  return {
    etages,
    penteDeg: emprise.pitchDeg ?? (pente ? pente.min + tirage('pente') * (pente.max - pente.min) : scene.roofDefaults.pitchDeg),
    faite: { angleDeg, de: auPlan(u0), a: auPlan(u1), demiPortee: (v1 - v0) / 2 },
  };
}

/** Une face de la masse : le polygone `poly`, de matière `material`, parcouru pour que sa normale (`polyNormal`) donne
 *  sur `vers` (cases et mètres, comme `poly`). */
function faceTournee(poly: GP[], material: MaterialRef, vers: GP, mpc: number): Face {
  const n = polyNormal(poly.map((p) => gpToWorld(p, mpc)));
  const dehors = gpToWorld(vers, mpc);
  const tourne = n !== null && n.x * dehors.x + n.y * dehors.y + n.z * dehors.z < 0;
  return { poly: tourne ? [...poly].reverse() : poly, material, oriented: true };
}

type Kit = keyof typeof FACADES_DES_KITS;
type PieceDeTravee = 'mur' | 'fenetre' | 'porte-fermee';

/** La baie percée d'une travée, sur son côté : de `u0` à `u1` (m depuis le premier sommet du côté), de `basM` à
 *  `hautM` (m), le `cadre` de sa fenêtre, le cintre d'une porte cintrée (sa naissance, m, et la demi-largeur de la
 *  porte de son modèle, m). */
interface BaieDeTravee {
  readonly u0: number; readonly u1: number; readonly basM: number; readonly hautM: number;
  readonly cadre?: readonly [number, number];
  readonly cintre?: { readonly naissanceM: number; readonly demiModeleM: number };
}

/** Une travée d'un côté libre d'une emprise : son côté `k`, son étage `i`, son rang `j`, son milieu et son sens (cases,
 *  le dehors à `(-sens.y, sens.x)`), sa pièce, et la baie de sa fenêtre ou de sa porte. Une travée masquée n'est pas
 *  rendue. */
interface TraveeDEmprise {
  readonly k: number; readonly i: number; readonly j: number;
  readonly milieu: Point; readonly sens: Point;
  readonly piece: PieceDeTravee;
  readonly baie?: BaieDeTravee;
}

/** Une emprise mesurée pour ses travées : son contour en mètres, la hauteur de ses murs, la boîte de son contour
 *  élargie de `SAILLIE_DE_POSE_M`. */
interface EmpriseMesuree { readonly e: Emprise; readonly anneau: readonly Point[]; readonly basM: number; readonly hautM: number; readonly boite: Boite }
type Boite = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/** Une travée en cours de pose : son emprise, ses rangs, son kit, son côté (premier sommet `a` et direction `u` en
 *  mètres, `dehors`), son intervalle `t0`..`t1` (m) le long du côté, la hauteur de son étage, et la boîte de sa bande
 *  de pose entière. */
interface TraveePosee {
  readonly emprise: EmpriseMesuree; readonly k: number; readonly i: number; readonly j: number; readonly n: number;
  readonly kit: Kit; readonly a: Point; readonly u: Point; readonly dehors: Point; readonly t0: number; readonly t1: number;
  readonly basM: number; readonly hautM: number; readonly boite: Boite;
}

/** L'aire (m²) au-delà de laquelle une bande de pose recouvre une surface voisine. */
const AIRE_DE_RECOUVREMENT_M2 = 1e-4;

/** Le kit de façade de l'étage `etage` de l'emprise `e` (`FACADES_DES_KITS`), qui a une porte au rez (`rez`) haute
 *  d'au plus l'étage. Frontière de la donnée : un kit hors de la table, un rez sans porte ou trop bas lève une erreur
 *  qui nomme l'emprise, l'apparence et le kit. */
function kitDeLEtage(e: Emprise, etage: EtageDEmprise, rez: boolean, cat: Catalogue): Kit {
  const kit = structureAppearance(etage.apparence, cat).kit;
  const lieu = `emprise ${e.id}, apparence ${etage.apparence}, kit ${kit ?? 'aucun'}`;
  if (!kit || !(kit in FACADES_DES_KITS)) throw new Error(`${lieu} : aucune façade sur la masse (FACADES_DES_KITS)`);
  const porte = FACADES_DES_KITS[kit as Kit].pieces['porte-fermee'];
  if (rez && !porte) throw new Error(`${lieu} : kit de rez sans porte-fermee (FACADES_DES_KITS)`);
  if (rez && porte && etage.hauteurM < porte.hautM) throw new Error(`${lieu} : rez de ${etage.hauteurM} m, sous sa porte de ${porte.hautM} m`);
  return kit as Kit;
}

/** L'angle intérieur (rad) du contour `anneau`, de sens direct si `direct`, à son sommet `v`. */
function angleInterieur(anneau: readonly Point[], v: number, direct: boolean): number {
  const n = anneau.length, c = anneau[v], p = anneau[(v + n - 1) % n], q = anneau[(v + 1) % n];
  const [u, w] = [{ x: p.x - c.x, y: p.y - c.y }, { x: q.x - c.x, y: q.y - c.y }];
  const angle = Math.atan2(u.x * w.y - u.y * w.x, u.x * w.x + u.y * w.y) * (direct ? -1 : 1);
  return ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
}

/** La marge d'ONGLET (m) d'un côté libre à un sommet d'angle intérieur `angle` (rad) : ce dont une pièce posée
 *  (`RETOUR_DE_POSE_M` au dedans, `SAILLIE_DE_POSE_M` au dehors) y déborderait sur la bissectrice (`reculAuNoeud`). */
const margeDOnglet = (angle: number): number =>
  angle < Math.PI ? reculAuNoeud(angle / 2, RETOUR_DE_POSE_M) : reculAuNoeud(Math.PI - angle / 2, SAILLIE_DE_POSE_M);

/** La bande de pose de la travée `t` réduite à la fraction `f` de sa longueur, centrée : du dedans (`RETOUR_DE_POSE_M`)
 *  au dehors (`SAILLIE_DE_POSE_M`), en mètres. */
function bandeDe(t: Pick<TraveePosee, 'a' | 'u' | 'dehors' | 't0' | 't1'>, f: number): Point[] {
  const [m, d] = [(t.t0 + t.t1) / 2, ((t.t1 - t.t0) * f) / 2];
  const p = (s: number, w: number) => ({ x: t.a.x + t.u.x * s + t.dehors.x * w, y: t.a.y + t.u.y * s + t.dehors.y * w });
  return [p(m - d, -RETOUR_DE_POSE_M), p(m + d, -RETOUR_DE_POSE_M), p(m + d, SAILLIE_DE_POSE_M), p(m - d, SAILLIE_DE_POSE_M)];
}

const boiteDe = (pts: readonly Point[], marge = 0): Boite => ({
  x0: Math.min(...pts.map((p) => p.x)) - marge, y0: Math.min(...pts.map((p) => p.y)) - marge,
  x1: Math.max(...pts.map((p) => p.x)) + marge, y1: Math.max(...pts.map((p) => p.y)) + marge,
});
const seCroisent = (a: Boite, b: Boite) => a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0;
const enHauteur = (a: { basM: number; hautM: number }, b: { basM: number; hautM: number }) => Math.min(a.hautM, b.hautM) - Math.max(a.basM, b.basM) > 0;

const traveesRetenues = memoByRefDeps<readonly Emprise[], ReadonlyMap<string, readonly TraveeDEmprise[]>>();

/** Les TRAVÉES des emprises de `scene`, par id : le seul producteur de leurs pièces et de leurs baies, que lisent
 *  `aretesDesEmprises` et `facesDeMasse`. Sur chaque côté libre (`aveugles`), à chaque étage, les travées (`travees`)
 *  se comptent sur le côté privé de ses marges d'ONGLET (`margeDOnglet`) aux deux sommets. La bande d'une travée est
 *  l'étendue réelle de sa pièce (`FACADES_DES_KITS`) : le long du côté, `etendue` × la travée, centrée ; en travers, de
 *  −`RETOUR_DE_POSE_M` à +`SAILLIE_DE_POSE_M` ; en hauteur, son étage. Dans l'ordre : par côté libre du rez, la porte va
 *  à la travée la plus proche du milieu (à égalité, la plus basse) dont la bande de porte ne recouvre le contour
 *  d'aucune autre emprise ni ne traverse un côté non adjacent de la sienne ; puis chaque autre travée, étage par
 *  étage, côté par côté, tire sa pièce au flux `pieces` de la graine (une fenêtre pour `PART_DE_FENETRES` des
 *  tirages, sinon un mur) ; enfin une pièce d'étendue non nulle est masquée si sa bande traverse un côté non adjacent
 *  de son emprise, ou recouvre (`aireCommune`, plus de `AIRE_DE_RECOUVREMENT_M2`), à des hauteurs qui se croisent, le
 *  contour d'une autre emprise ou la bande d'une pièce d'une autre emprise. Retenues par liste d'emprises, catalogue
 *  et champs lus (`memoByRefDeps`). PUR. */
function traveesDesEmprises(scene: SceneDesEmprises, cat: Catalogue): ReadonlyMap<string, readonly TraveeDEmprise[]> {
  const emprises = scene.emprises ?? AUCUNE_EMPRISE;
  const deps = [cat, sceneMetresPerTile(scene), scene.dimensions, scene.layers, scene.roofDefaults];
  return traveesRetenues(emprises, deps, () => poserLesTravees(scene, emprises, cat));
}

function poserLesTravees(scene: SceneDesEmprises, emprises: readonly Emprise[], cat: Catalogue): ReadonlyMap<string, readonly TraveeDEmprise[]> {
  const mpc = sceneMetresPerTile(scene);
  const mesurees = emprises.map((e): EmpriseMesuree => {
    const anneau = e.contour.map((p) => ({ x: p.x * mpc, y: p.y * mpc }));
    const { etages } = empriseResolue(scene, e, cat);
    const dernier = etages[etages.length - 1];
    return { e, anneau, basM: etages[0].piedM, hautM: dernier.piedM + dernier.hauteurM, boite: boiteDe(anneau, SAILLIE_DE_POSE_M) };
  });
  const parEmprise = mesurees.map((X) => {
    const { e, anneau } = X;
    const { etages } = empriseResolue(scene, e, cat);
    const aveugle = aveugles(scene, e);
    const direct = aireOrientee(anneau) > 0;
    const marges = anneau.map((_, v) => margeDOnglet(angleInterieur(anneau, v, direct)));
    const parCote: TraveePosee[][] = [];
    etages.forEach((etage, i) => {
      const kit = kitDeLEtage(e, etage, i === 0, cat);
      anneau.forEach((a, k) => {
        if (aveugle[k]) return;
        const b = anneau[(k + 1) % anneau.length];
        const { dehors } = coteDuContour(e.contour, k, direct);
        const longueur = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / longueur, y: (b.y - a.y) / longueur };
        const [m0, m1] = [marges[k], marges[(k + 1) % anneau.length]];
        const reste = longueur - m0 - m1;
        const n = reste > 0 ? travees(reste) : 0;
        const ts: TraveePosee[] = [];
        for (let j = 0; j < n; j++) {
          const t = { emprise: X, k, i, j, n, kit, a, u, dehors, t0: m0 + (reste * j) / n, t1: m0 + (reste * (j + 1)) / n, basM: etage.piedM, hautM: etage.piedM + etage.hauteurM };
          ts.push({ ...t, boite: boiteDe(bandeDe(t, 1)) });
        }
        if (ts.length) parCote.push(ts);
      });
    });
    return { X, etages, parCote };
  });
  const traverseUnCoteNonAdjacent = (t: TraveePosee, bande: readonly Point[]) => {
    const anneau = t.emprise.anneau, n = anneau.length;
    return anneau.some((a, k) => {
      if (k === t.k || (k + 1) % n === t.k || (t.k + 1) % n === k) return false;
      const b = anneau[(k + 1) % n];
      return dansLeContour(a, bande) || bande.some((p, m) => seCoupent(p, bande[(m + 1) % bande.length], a, b));
    });
  };
  const toucheUnContour = (t: TraveePosee, bande: readonly Point[]) => traverseUnCoteNonAdjacent(t, bande) || mesurees.some((Y) =>
    Y !== t.emprise && seCroisent(t.boite, Y.boite) && enHauteur(t, Y) && aireCommune(Y.anneau, bande) > AIRE_DE_RECOUVREMENT_M2);
  const pieces = new Map<TraveePosee, PieceDeTravee>();
  for (const { X, parCote } of parEmprise) {
    const tirage = seedStream(hash32(X.e.graine, 'pieces'));
    for (const ts of parCote) {
      const porte = ts[0].i === 0
        ? ts.filter((t) => !toucheUnContour(t, bandeDe(t, FACADES_DES_KITS[t.kit].pieces['porte-fermee']!.etendue)))
          .sort((p, q) => Math.abs(p.j - Math.floor(p.n / 2)) - Math.abs(q.j - Math.floor(q.n / 2)) || p.j - q.j)[0]
        : undefined;
      for (const t of ts) pieces.set(t, t === porte ? 'porte-fermee' : tirage() < PART_DE_FENETRES ? 'fenetre' : 'mur');
    }
  }
  const etendue = (t: TraveePosee) => FACADES_DES_KITS[t.kit].pieces[pieces.get(t)!]!.etendue;
  const toutes = [...pieces.keys()];
  const bandes = new Map(toutes.map((t) => [t, bandeDe(t, etendue(t))]));
  const boites = new Map(toutes.map((t) => [t, boiteDe(bandes.get(t)!)]));
  const masquee = (t: TraveePosee) => {
    if (!etendue(t)) return false;
    const bande = bandes.get(t)!;
    return toucheUnContour(t, bande) || toutes.some((o) => o.emprise !== t.emprise && etendue(o) > 0 && enHauteur(t, o)
      && seCroisent(boites.get(t)!, boites.get(o)!) && aireCommune(bandes.get(o)!, bande) > AIRE_DE_RECOUVREMENT_M2);
  };
  return new Map(parEmprise.map(({ X, etages, parCote }) => [X.e.id, parCote.flat().filter((t) => !masquee(t)).map((t): TraveeDEmprise => {
    const piece = pieces.get(t)!;
    const longueur = t.t1 - t.t0, milieu = (t.t0 + t.t1) / 2;
    const direct = { x: (t.u.x * longueur) / mpc, y: (t.u.y * longueur) / mpc };
    const sens = -direct.y * t.dehors.x + direct.x * t.dehors.y >= 0 ? direct : { x: -direct.x, y: -direct.y };
    const etage = etages[t.i];
    const pieceDuKit = FACADES_DES_KITS[t.kit].pieces;
    const baie = ((): BaieDeTravee | undefined => {
      if (piece === 'fenetre') {
        const { baie: f, cadre } = pieceDuKit.fenetre;
        const demi = (f.largeur * longueur) / 2;
        return { u0: milieu - demi, u1: milieu + demi, basM: etage.piedM + f.bas * etage.hauteurM, hautM: etage.piedM + f.haut * etage.hauteurM, cadre };
      }
      if (piece === 'porte-fermee') {
        const p = pieceDuKit['porte-fermee']!;
        const demi = (p.largeur * longueur) / 2;
        return { u0: milieu - demi, u1: milieu + demi, basM: etage.piedM, hautM: etage.piedM + p.hautM, ...(p.naissanceM === undefined ? {} : { cintre: { naissanceM: etage.piedM + p.naissanceM, demiModeleM: (p.largeur * LONGUEUR_DE_PAN_M) / 2 } }) };
      }
      return undefined;
    })();
    return { k: t.k, i: t.i, j: t.j, milieu: { x: (t.a.x + t.u.x * milieu) / mpc, y: (t.a.y + t.u.y * milieu) / mpc }, sens, piece, ...(baie ? { baie } : {}) };
  })]));
}

/** Les faces de la MASSE d'un côté d'emprise, à la case couverte la plus proche du milieu du côté (`casesCouvertes`),
 *  clé `emprise|<id>|<rang du côté>` ; les planchers de l'emprise, à la case couverte la plus proche du centre de son
 *  contour, clé `emprise|<id>|planchers`. */
export interface FacesDeMasse { readonly cle: string; readonly case: { x: number; y: number; z: number }; readonly faces: readonly Face[] }

/** Le nombre de segments de l'intrados d'une porte cintrée. */
const SEGMENTS_DE_L_INTRADOS = 8;

/** L'INTRADOS de la baie cintrée `baie` : l'arc segmentaire de son modèle, par (±`demiModeleM`, naissance) et (0,
 *  sommet), en `SEGMENTS_DE_L_INTRADOS` cordes, étiré en largeur comme la pièce posée ; ses points (u, h) de `u0` à
 *  `u1`, et le centre de l'arc. */
function intrados(baie: BaieDeTravee, cintre: NonNullable<BaieDeTravee['cintre']>): { points: { u: number; h: number }[]; centre: { u: number; h: number } } {
  const d = cintre.demiModeleM, etirement = (baie.u1 - baie.u0) / (2 * d), milieu = (baie.u0 + baie.u1) / 2;
  const fleche = baie.hautM - cintre.naissanceM;
  const rayon = (d * d + fleche * fleche) / (2 * fleche), centre = baie.hautM - rayon, ouverture = Math.asin(d / rayon);
  const points = Array.from({ length: SEGMENTS_DE_L_INTRADOS + 1 }, (_, s) => {
    const phi = -ouverture + (2 * ouverture * s) / SEGMENTS_DE_L_INTRADOS;
    return { u: milieu + Math.sin(phi) * rayon * etirement, h: centre + Math.cos(phi) * rayon };
  });
  return { points, centre: { u: milieu, h: centre } };
}

/** [−`RETOUR_DE_POSE_M`, 0] privé de `cadre` : les profondeurs (m, depuis le contour, négatives vers le dedans) des
 *  tableaux d'une baie. */
function profondeursDesTableaux(cadre?: readonly [number, number]): [number, number][] {
  if (!cadre) return [[-RETOUR_DE_POSE_M, 0]];
  const [c0, c1] = [Math.min(...cadre), Math.max(...cadre)];
  return ([[-RETOUR_DE_POSE_M, Math.min(0, c0)], [Math.max(-RETOUR_DE_POSE_M, c1), 0]] as [number, number][]).filter(([a, b]) => b > a);
}

/** La MASSE des emprises de `scene`. Chaque côté porte ses pans sur le contour : un côté aveugle (`aveugles`), un pan
 *  pleine hauteur à l'apparence du dernier étage ; un côté libre, par étage, un pan à l'apparence de l'étage percé des
 *  baies de ses travées (`traveesDesEmprises`) : bandes pleines, allège, linteau (la tête d'une porte cintrée suit son
 *  `intrados`), puis les tableaux de chaque baie à la même matière, du contour à −`RETOUR_DE_POSE_M`, privés du `cadre`
 *  de sa fenêtre : deux joues, l'appui d'une fenêtre, le linteau ou l'intrados. Derrière, la coque (`defauts-de-compilation.json › enversDEmprise`),
 *  tournée vers le dedans, sur le contour reculé de `RETOUR_DE_POSE_M` (`contourRecule`, l'érosion par le disque) : une
 *  paroi par bord reculé du côté, percée de la part des mêmes baies qui tombe sur le bord, et une face pleine, du pied
 *  au sommet, par corde de l'arc d'un sommet rentrant, dans l'entrée du côté qui en part. Les planchers
 *  (`plancherDEmprise`) couvrent chaque boucle du contour reculé, au pied de chaque étage, plus un plafond par boucle
 *  au haut du dernier. Une emprise sans case couverte n'émet rien. PUR. */
export function facesDeMasse(scene: SceneDesEmprises, cat: Catalogue = catalogueDuProcessus()): FacesDeMasse[] {
  const mpc = sceneMetresPerTile(scene);
  const couvertes = casesCouvertes(scene);
  const travees = traveesDesEmprises(scene, cat);
  const { enversDEmprise, plancherDEmprise } = cat['defauts-de-compilation.json'];
  const ombre: MaterialRef = { domain: 'prop', id: enversDEmprise.id };
  const plancher: MaterialRef = { domain: 'terrain', id: plancherDEmprise.id };
  return (scene.emprises ?? AUCUNE_EMPRISE).flatMap((e) => {
    const cases = couvertes.get(e.id) ?? [];
    if (!cases.length) return [];
    const proche = (p: Point) => cases.reduce((m, c) => ((c.x - p.x) ** 2 + (c.y - p.y) ** 2 < (m.x - p.x) ** 2 + (m.y - p.y) ** 2 ? c : m));
    const { etages } = empriseResolue(scene, e, cat);
    const aveugle = aveugles(scene, e);
    const n = e.contour.length;
    const direct = aireOrientee(e.contour) > 0;
    const cotes = e.contour.map((_, k) => coteDuContour(e.contour, k, direct));
    const boucles = contourRecule(e.contour, RETOUR_DE_POSE_M / mpc);
    const bords = boucles.flat();
    const [bas, dernier] = [etages[0], etages[etages.length - 1]];
    const sommet = dernier.piedM + dernier.hauteurM;
    const auPlan = (p: Point, h: number): GP => ({ x: p.x, y: p.y, h });
    /** La normale gauche d'un bord reculé : vers le dedans, ses boucles étant de sens direct. */
    const versLeDedans = ({ debut, fin }: BordRecule): GP => ({ x: debut.y - fin.y, y: fin.x - debut.x, h: 0 });
    const desCotes = cotes.map(({ a, b, dehors }, k): FacesDeMasse => {
      const longueur = Math.hypot(b.x - a.x, b.y - a.y) * mpc;
      const u = { x: (b.x - a.x) * mpc / longueur, y: (b.y - a.y) * mpc / longueur };
      const point = (t: number, w: number, h: number): GP =>
        ({ x: a.x + (u.x * t + dehors.x * w) / mpc, y: a.y + (u.y * t + dehors.y * w) / mpc, h });
      const le = (t: number) => ({ x: u.x * t, y: u.y * t, h: 0 });
      const [dessus, dessous] = [{ x: 0, y: 0, h: 1 }, { x: 0, y: 0, h: -1 }];
      const leCote = (t: number): Point => ({ x: a.x + (u.x * t) / mpc, y: a.y + (u.y * t) / mpc });
      /** La paroi qui suit la droite `ligne` (t, m le long du côté ↦ point du plan), de `t0` à `t1`, de `basM` à
       *  `hautM`, percée de `baies`. */
      const paroi = (ligne: (t: number) => Point, t0: number, t1: number, basM: number, hautM: number, baies: readonly BaieDeTravee[], material: MaterialRef, vers: GP): Face[] => {
        const en = (t: number, h: number) => auPlan(ligne(t), h);
        const rect = (u0: number, u1: number, h0: number, h1: number) =>
          faceTournee([en(u0, h0), en(u1, h0), en(u1, h1), en(u0, h1)], material, vers, mpc);
        const faces: Face[] = [];
        let curseur = t0;
        for (const baie of [...baies].sort((p, q) => p.u0 - q.u0)) {
          if (baie.u0 > curseur) faces.push(rect(curseur, baie.u0, basM, hautM));
          if (baie.basM > basM) faces.push(rect(baie.u0, baie.u1, basM, baie.basM));
          if (baie.cintre) {
            const arc = intrados(baie, baie.cintre).points;
            faces.push(faceTournee([...arc.map((p) => en(p.u, p.h)), en(baie.u1, hautM), en(baie.u0, hautM)], material, vers, mpc));
          } else if (baie.hautM < hautM) faces.push(rect(baie.u0, baie.u1, baie.hautM, hautM));
          curseur = baie.u1;
        }
        if (t1 > curseur) faces.push(rect(curseur, t1, basM, hautM));
        return faces;
      };
      /** Les tableaux de `baie`, à la matière `material`. */
      const tableaux = (baie: BaieDeTravee, material: MaterialRef): Face[] => profondeursDesTableaux(baie.cadre).flatMap(([w0, w1]) => {
        const joue = (t: number, h0: number, h1: number, vers: GP) =>
          faceTournee([point(t, w0, h0), point(t, w1, h0), point(t, w1, h1), point(t, w0, h1)], material, vers, mpc);
        const plat = (h: number, vers: GP) =>
          faceTournee([point(baie.u0, w0, h), point(baie.u1, w0, h), point(baie.u1, w1, h), point(baie.u0, w1, h)], material, vers, mpc);
        const haut = baie.cintre?.naissanceM ?? baie.hautM;
        const faces = [joue(baie.u0, baie.basM, haut, le(1)), joue(baie.u1, baie.basM, haut, le(-1))];
        if (baie.cadre) faces.push(plat(baie.basM, dessus));
        if (!baie.cintre) return [...faces, plat(baie.hautM, dessous)];
        const { points, centre } = intrados(baie, baie.cintre);
        return [...faces, ...points.slice(1).map((q, s) => {
          const p = points[s], m = { u: (p.u + q.u) / 2, h: (p.h + q.h) / 2 };
          return faceTournee([point(p.u, w0, p.h), point(q.u, w0, q.h), point(q.u, w1, q.h), point(p.u, w1, p.h)], material,
            { ...le(centre.u - m.u), h: centre.h - m.h }, mpc);
        })];
      });
      /** La coque du côté, de `basM` à `hautM` : une paroi sur chacun de ses bords reculés, percée de la part de
       *  `baies` qui tombe sur le bord ; une baie cintrée qui déborde du bord y est percée droite. */
      const coque = (basM: number, hautM: number, baies: readonly BaieDeTravee[]): Face[] => bords.flatMap((r) => {
        if (!('cote' in r) || r.cote !== k) return [];
        const [t0, t1] = [Math.min(r.tDebut, r.tFin) * mpc, Math.max(r.tDebut, r.tFin) * mpc];
        const ligne = (t: number): Point => {
          const f = (t / mpc - r.tDebut) / (r.tFin - r.tDebut);
          return { x: r.debut.x + (r.fin.x - r.debut.x) * f, y: r.debut.y + (r.fin.y - r.debut.y) * f };
        };
        const surLeBord = baies.filter((x) => x.u1 > t0 && x.u0 < t1).map((x): BaieDeTravee => (x.u0 >= t0 && x.u1 <= t1
          ? x : { u0: Math.max(x.u0, t0), u1: Math.min(x.u1, t1), basM: x.basM, hautM: x.hautM }));
        return paroi(ligne, t0, t1, basM, hautM, surLeBord, ombre, versLeDedans(r));
      });
      /** Les cordes de l'arc du sommet rentrant `k`, pleines du pied au sommet. */
      const cordes = bords.flatMap((r) => ('sommet' in r && r.sommet === k
        ? [faceTournee([auPlan(r.debut, bas.piedM), auPlan(r.fin, bas.piedM), auPlan(r.fin, sommet), auPlan(r.debut, sommet)], ombre, versLeDedans(r), mpc)]
        : []));
      const structure = (apparence: string): MaterialRef => ({ domain: 'structure', id: apparence, part: 'face' });
      const faces = aveugle[k]
        ? [...paroi(leCote, 0, longueur, bas.piedM, sommet, [], structure(dernier.apparence), { x: dehors.x, y: dehors.y, h: 0 }),
          ...coque(bas.piedM, sommet, [])]
        : etages.flatMap((etage, i) => {
          const baies = (travees.get(e.id) ?? []).filter((t) => t.k === k && t.i === i && t.baie).map((t) => t.baie!);
          const [h0, h1] = [etage.piedM, etage.piedM + etage.hauteurM];
          return [
            ...paroi(leCote, 0, longueur, h0, h1, baies, structure(etage.apparence), { x: dehors.x, y: dehors.y, h: 0 }),
            ...baies.flatMap((baie) => tableaux(baie, structure(etage.apparence))),
            ...coque(h0, h1, baies),
          ];
        });
      return { cle: `emprise|${e.id}|${k}`, case: { ...proche({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), z: 0 }, faces: [...faces, ...cordes] };
    });
    const centre = { x: e.contour.reduce((s, p) => s + p.x, 0) / n, y: e.contour.reduce((s, p) => s + p.y, 0) / n };
    const plan = (boucle: readonly BordRecule[], h: number, vers: GP) => faceTournee(boucle.map((r) => auPlan(r.debut, h)), plancher, vers, mpc);
    const planchers = [
      ...etages.flatMap((etage) => boucles.map((boucle) => plan(boucle, etage.piedM, { x: 0, y: 0, h: 1 }))),
      ...boucles.map((boucle) => plan(boucle, sommet, { x: 0, y: 0, h: -1 })),
    ];
    return [...desCotes, { cle: `emprise|${e.id}|planchers`, case: { ...proche(centre), z: 0 }, faces: planchers }];
  });
}

/** Une arête d'emprise : une `AreteDessinee` sans sa palette, son bloc ni sa pose sur la masse, que pose
 *  `aretesDeLaScene`, de la famille d'un kit de `FACADES_DES_KITS`, avec l'id de son apparence
 *  (`structureAppearance.json`) et la case de son dehors. */
export type AreteDEmprise = Omit<AreteDessinee, 'palette' | 'bloc' | 'surLaMasse' | 'famille'> & {
  readonly famille: Kit; readonly apparence: string; readonly dehors: { x: number; y: number; z: number };
};

/** Les ARÊTES des emprises de `scene` : une par travée non masquée (`traveesDesEmprises`), clé
 *  `emprise|<id>|<rang du côté>|<travée>|<étage>`, son milieu sur le contour et son `sens` (cases, le dehors à
 *  `(-sens.y, sens.x)`), ses cases à `ECART_DES_CASES_M` de part et d'autre de son milieu, dans la carte, le pied et la
 *  hauteur de son étage, sa pièce (la porte reportée du rez, une fenêtre ou un mur), le kit de son étage. PUR. */
export function aretesDesEmprises(scene: SceneDesEmprises, cat: Catalogue = catalogueDuProcessus()): AreteDEmprise[] {
  const mpc = sceneMetresPerTile(scene);
  const caseDe = (p: Point) => ({ x: Math.floor(p.x + 0.5), y: Math.floor(p.y + 0.5), z: 0 });
  const travees = traveesDesEmprises(scene, cat);
  return (scene.emprises ?? AUCUNE_EMPRISE).flatMap((e) => {
    const { etages } = empriseResolue(scene, e, cat);
    return (travees.get(e.id) ?? []).map(({ k, i, j, milieu, sens, piece }): AreteDEmprise => {
      const etage = etages[i];
      const longueur = Math.hypot(sens.x, sens.y);
      const dehors = { x: -sens.y / longueur, y: sens.x / longueur };
      const ecart = ECART_DES_CASES_M / mpc;
      const caseDuDehors = caseDe({ x: milieu.x + dehors.x * ecart, y: milieu.y + dehors.y * ecart });
      const caseDuDedans = caseDe({ x: milieu.x - dehors.x * ecart, y: milieu.y - dehors.y * ecart });
      return {
        cle: `emprise|${e.id}|${k}|${j}|${i}`,
        cases: [caseDuDehors, caseDuDedans].filter((c) => inMapBounds(scene.dimensions, c)),
        milieu, sens,
        pied: etage.piedM,
        piece,
        position: 'seule',
        famille: kitDeLEtage(e, etage, i === 0, cat),
        hauteurM: etage.hauteurM,
        apparence: etage.apparence,
        dehors: caseDuDehors,
      };
    });
  });
}
