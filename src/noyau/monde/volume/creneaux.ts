/**
 * LA CRÉNELURE (#3476, #6528, #6529) : la couronne d'un parcours (`couronnesDesParcours`), que portent les murs d'arête
 * fortifiés (`StructureAppearanceDef.parapet`, `couronnesDuMonde` de `./volume`) et les façades couronnées des corps
 * d'architecture (`cretesDesFacades`), en volumes fermés du pivot.
 */
import type { WallPart } from '../../../data/schemas/structureAppearance.types';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../../../data/schemas/datasets';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { isoPxToM } from '../iso';
import { METRES_PER_LEVEL, STEP_MAX_M } from '../relief';
import { PREFIXE_TUILE_EFFONDREE, canonEdge, casesDeLArete, signatureDesFlags, tileCollapsed, type SceneDuVolume, type WallSide } from '../scene';
import { memoByRefDeps } from '../sceneMemo';
import { edgeKey, facadeEdges } from '../facades';
import { aretesA } from '../wallIndex';
import { terrainAbsent } from '../terrain';
import { wallMatterM } from './montants';
import { displayHeightAt, presenteDansLaGrille } from './pente';
import { edgeAppearance, facadeStructureAppearance, sommetDuMur } from './structures';
import type { Face, GP } from './types';
import { gpToWorld, polyNormal } from './worldTris';

type StructureAppearanceDef = Catalogue['structureAppearance.json'][number];

/** Une arête de case que couronne `apparence` (`parapet`) à partir de la hauteur `baseH` : l'arête `side`
 *  de la case (`x`, `y`) (`wallEnds`). `dedans` dit de quel côté de l'arête est la maçonnerie qui porte la couronne, dans
 *  le sens des coordonnées croissantes (1), décroissantes (-1), ou 0 pour un mur d'arête, que la couronne coiffe centrée. */
export interface AreteCouronnee {
  x: number;
  y: number;
  side: 'N' | 'E';
  baseH: number;
  apparence: EntreeVivante<StructureAppearanceDef>;
  dedans: -1 | 0 | 1;
}

/** Une arête couronnée dans le repère de son parcours : `axe`, la coordonnée le long de laquelle il file ; `ligne`, sa
 *  coordonnée en travers ; `debut`, où l'arête commence le long de l'axe. */
interface Troncon { axe: 'x' | 'y'; ligne: number; debut: number; arete: AreteCouronnee; rang: number }

const tronconDe = (arete: AreteCouronnee, rang: number): Troncon =>
  arete.side === 'N' ? { axe: 'x', ligne: arete.y - 0.5, debut: arete.x - 0.5, arete, rang } : { axe: 'y', ligne: arete.x + 0.5, debut: arete.y - 0.5, arete, rang };

/** Deux arêtes de la même couronne : même apparence, même hauteur au millimètre. */
const memeCouronne = (a: AreteCouronnee, b: AreteCouronnee) => a.apparence.id === b.apparence.id && Math.abs(a.baseH - b.baseH) < 1e-3;

/** Le virage du parcours `troncons` à son bout (`fin` : le dernier, sinon le premier), dans le repère de sa profondeur
 *  (positive vers la maçonnerie, vers les coordonnées croissantes pour un mur d'arête) : 1 quand le parcours qui le
 *  prolonge d'équerre part du côté des profondeurs positives (angle saillant d'une maçonnerie), -1 de l'autre (angle
 *  rentrant), 0 pour un bout libre. Un mur d'arête ne tourne que vers un seul autre. */
function virage(troncons: readonly Troncon[], fin: boolean, tous: readonly Troncon[]): -1 | 0 | 1 {
  const { axe, ligne, arete } = troncons[0];
  const bout = fin ? troncons[troncons.length - 1].debut + 1 : troncons[0].debut;
  const versLeParcours = fin ? -1 : 1;
  const candidats = tous.flatMap((t): (-1 | 1)[] => {
    if (t.axe === axe || t.ligne !== bout || !memeCouronne(t.arete, arete)) return [];
    const part = t.debut === ligne ? 1 : t.debut + 1 === ligne ? -1 : 0;
    if (part === 0) return [];
    if (arete.dedans === 0) return t.arete.dedans === 0 ? [part] : [];
    const sens = (part * arete.dedans) as -1 | 1;
    return t.arete.dedans === sens * versLeParcours ? [sens] : [];
  });
  if (arete.dedans === 0) return candidats.length === 1 ? candidats[0] : 0;
  return candidats.includes(1) ? 1 : candidats.includes(-1) ? -1 : 0;
}

/** L'épaisseur (m) de la couronne que porte `arete` : celle de son mur pour un mur d'arête (`wallMatterM`), sinon celle de
 *  son parapet. */
const epaisseurDe = ({ apparence, dedans }: AreteCouronnee): number => (dedans === 0 ? wallMatterM(apparence) : apparence.parapet!.epaisseurM);

/** Une couronne passe-t-elle au-dessus de `autre` à leur jonction : plus haute, ou, à hauteur égale, d'apparence
 *  première dans l'ordre des ids (un ordre fixe départage deux couronnes distinctes de même hauteur). */
const couvre = (a: AreteCouronnee, autre: AreteCouronnee) => a.baseH > autre.baseH + 1e-3 || (Math.abs(a.baseH - autre.baseH) < 1e-3 && a.apparence.id < autre.apparence.id);

/** De combien de mètres le bout libre (`virage` nul) du parcours `troncons` à son bout (`fin`) se prolonge (positif) ou
 *  recule (négatif) le long de son axe, pour joindre la couronne d'équerre qu'il rencontre sans vide ni recouvrement :
 *  - contre un mur d'arête qu'il butte en son milieu (jonction en T de murs d'arête), il recule jusqu'à sa face, ou la
 *    traverse jusqu'à sa face opposée s'il le couvre (`couvre`) ;
 *  - à l'angle d'une autre couronne (de hauteur ou d'apparence autre), du côté de la maçonnerie à l'angle saillant, la
 *    couronne qui couvre l'autre se prolonge de l'épaisseur de celle-ci et ferme l'angle ; l'autre s'arrête à l'angle.
 *  0 ailleurs. */
function prolongement(troncons: readonly Troncon[], fin: boolean, tous: readonly Troncon[]): number {
  const { axe, ligne, arete } = troncons[0];
  const bout = fin ? troncons[troncons.length - 1].debut + 1 : troncons[0].debut;
  const versLeParcours = fin ? -1 : 1;
  const rencontres = tous.flatMap((t) => {
    if (t.axe === axe || t.ligne !== bout || (t.arete.dedans === 0) !== (arete.dedans === 0)) return [];
    const part = t.debut === ligne ? 1 : t.debut + 1 === ligne ? -1 : 0;
    return part === 0 ? [] : [{ arete: t.arete, part }];
  });
  if (arete.dedans === 0) {
    if (rencontres.length === 2) return (couvre(arete, rencontres[0].arete) ? 1 : -1) * (epaisseurDe(rencontres[0].arete) / 2);
    return rencontres.length === 1 && !memeCouronne(rencontres[0].arete, arete) && couvre(arete, rencontres[0].arete) ? epaisseurDe(rencontres[0].arete) / 2 : 0;
  }
  const angle = rencontres.find(({ arete: autre, part }) => part * arete.dedans === 1 && autre.dedans === versLeParcours && !memeCouronne(autre, arete));
  return angle && couvre(arete, angle.arete) ? epaisseurDe(angle.arete) : 0;
}

/** Les merlons d'un parcours de `longueurM` mètres, chacun de son début à sa fin, au rythme de l'apparence (`merlonM`,
 *  `creneauM`) étiré pour tomber juste sur le parcours. Un bout qui fait l'angle (`angles`) porte un merlon entier, le
 *  bras du merlon d'angle ; tout autre bout finit par un demi-créneau, sans merlon collé à ce qu'il rejoint. Un seul
 *  merlon plein quand un bras d'angle ne dépasserait pas l'épaisseur `epaisseurM` de l'onglet. */
function merlonsDuParcours(longueurM: number, angles: readonly [boolean, boolean], { merlonM, creneauM }: NonNullable<StructureAppearanceDef['parapet']>, epaisseurM: number): [number, number][] {
  const demiCreneaux = angles.filter((angle) => !angle).length;
  const nombre = Math.max(demiCreneaux === 0 ? 2 : 1, Math.round((longueurM + creneauM * (1 - demiCreneaux / 2)) / (merlonM + creneauM)));
  const etire = longueurM / (nombre * merlonM + (nombre - 1 + demiCreneaux / 2) * creneauM);
  if (demiCreneaux < 2 && etire * merlonM <= epaisseurM) return [[0, longueurM]];
  const premier = angles[0] ? 0 : creneauM / 2;
  return Array.from({ length: nombre }, (_, i): [number, number] => {
    const depart = etire * (premier + i * (merlonM + creneauM));
    return [depart, i === nombre - 1 && angles[1] ? longueurM : depart + etire * merlonM];
  });
}

/** LA COURONNE D'UN PARCOURS (#6528). Les arêtes couronnées `aretes` se chaînent en parcours : alignées, bout à bout,
 *  de la même couronne (`memeCouronne`) et du même côté de leur maçonnerie. Chaque parcours porte, en volumes fermés
 *  tournés vers leur dehors : son parapet plein et son arase, à l'épaisseur du parapet (`epaisseurM`), côté maçonnerie
 *  et affleurant la face de l'arête, ou, pour un mur d'arête, centrés sur lui à sa propre épaisseur (`wallMatterM`) ;
 *  un cordon en saillie au pied du parapet, côté dehors (sur les deux faces d'un mur d'arête) ; ses merlons
 *  (`merlonsDuParcours`) d'un bout à l'autre. À un angle (`virage`), les deux parcours se joignent en onglet ; à
 *  l'angle saillant d'une maçonnerie et au coude d'un mur d'arête, leurs deux merlons entiers font le merlon d'angle ; à
 *  la rencontre d'une autre couronne, un bout libre se prolonge ou recule (`prolongement`). Un
 *  volume se coupe à chaque limite de case : chaque face va à son arête. La part d'une crête de maçonnerie n'a aucune
 *  face à la coupe ni à l'onglet ; celle d'un mur d'arête, qu'un hôte cache seule (`aretesDegagees`), s'y ferme,
 *  dos à dos avec sa voisine. Rend les faces de chaque
 *  arête, dans l'ordre de `aretes` ; `mpt` : le côté d'une case en mètres. PUR. */
export function couronnesDesParcours(aretes: readonly AreteCouronnee[], mpt: number): Face[][] {
  const faces: Face[][] = aretes.map(() => []);
  const tous = aretes.map(tronconDe);
  const parcours = new Map<string, Troncon[]>();
  for (const t of tous) {
    const cle = `${t.axe}|${t.ligne}|${t.arete.dedans}`;
    (parcours.get(cle) ?? parcours.set(cle, []).get(cle)!).push(t);
  }
  for (const alignes of parcours.values()) {
    alignes.sort((a, b) => a.debut - b.debut);
    const restants = new Set(alignes);
    for (const premier of alignes) {
      if (!restants.delete(premier)) continue;
      const suite = [premier];
      for (let suivant: Troncon | undefined = premier; suivant;) {
        const dernier: Troncon = suivant;
        suivant = [...restants].find((t) => t.debut === dernier.debut + 1 && memeCouronne(t.arete, dernier.arete));
        if (suivant) { restants.delete(suivant); suite.push(suivant); }
      }
      couronneDuParcours(suite, tous, mpt, faces);
    }
  }
  return faces;
}

/** Pose dans `faces` (par rang d'arête) la couronne du parcours `troncons`, bout à bout (`couronnesDesParcours`). */
function couronneDuParcours(troncons: readonly Troncon[], tous: readonly Troncon[], mpt: number, faces: Face[][]): void {
  const { axe, ligne, debut, arete: { apparence, baseH, dedans } } = troncons[0];
  const par = apparence.parapet!;
  const n = troncons.length;
  const virages = [virage(troncons, false, tous), virage(troncons, true, tous)] as const;
  const sens = dedans || 1;
  const ferme = dedans === 0;
  const enCases = (metres: number): number => metres / mpt;
  const prolonges = virages.map((v, i) => (v === 0 ? enCases(prolongement(troncons, i === 1, tous)) : 0));
  /** Le point du parcours à `s` cases de son début et à la profondeur `d` (m), reculé ou avancé le long de l'onglet à un
   *  bout qui tourne, ou de son prolongement à un bout libre (`prolongement`). */
  const point = (s: number, d: number, h: number): GP => {
    const le = debut + s + (s === 0 ? virages[0] * enCases(d) - prolonges[0] : Math.abs(s - n) < 1e-9 ? prolonges[1] - virages[1] * enCases(d) : 0);
    const travers = ligne + sens * enCases(d);
    return axe === 'x' ? { x: le, y: travers, h } : { x: travers, y: le, h };
  };
  /** Le vecteur du repère de la scène (x, y, hauteur) qui suit le parcours de `le` et s'enfonce de `d`. */
  const vers = (le: number, d: number, haut: number) => (axe === 'x' ? { x: le, y: sens * d, h: haut } : { x: sens * d, y: le, h: haut });
  const poser = (rang: number, part: WallPart, poly: GP[], dehors: { x: number; y: number; h: number }) => {
    const normale = polyNormal(poly.map((p) => gpToWorld(p, mpt)));
    if (!normale) return;
    const tournee = normale.x * dehors.x + normale.z * dehors.y + normale.y * dehors.h >= 0;
    faces[rang].push({ poly: tournee ? poly : [...poly].reverse(), material: { domain: 'structure', id: apparence.id, part }, oriented: true });
  };
  /** Le volume de `part` de `m0` à `m1` mètres du début du parcours, des profondeurs `d0` à `d1` et des hauteurs `h0` à
   *  `h1`, coupé à chaque limite de case : ses deux joues, son dessus s'il est `coiffe`, ses bouts s'ils sont dits, et,
   *  sur un mur d'arête (`ferme`), chaque coupe et chaque onglet. */
  const volume = (part: WallPart, [m0, m1]: readonly [number, number], [d0, d1]: readonly [number, number], [h0, h1]: readonly [number, number], coiffe: boolean, bouts: readonly [boolean, boolean]) => {
    const [s0, s1] = [enCases(m0), enCases(m1)];
    for (let k = Math.floor(s0 + 1e-9); k < n && k < s1 - 1e-9; k++) {
      const [a, b] = [Math.max(s0, k), Math.min(s1, k + 1)];
      const rang = troncons[k].rang;
      for (const [d, dehors] of [[d0, -1], [d1, 1]] as const) poser(rang, part, [point(a, d, h1), point(b, d, h1), point(b, d, h0), point(a, d, h0)], vers(0, dehors, 0));
      if (coiffe) poser(rang, part, [point(a, d0, h1), point(b, d0, h1), point(b, d1, h1), point(a, d1, h1)], vers(0, 0, 1));
      if ((bouts[0] && a === s0) || (ferme && Math.abs(a - k) < 1e-9)) poser(rang, part, [point(a, d0, h1), point(a, d1, h1), point(a, d1, h0), point(a, d0, h0)], vers(-1, 0, 0));
      if ((bouts[1] && b === s1) || (ferme && Math.abs(b - k - 1) < 1e-9)) poser(rang, part, [point(b, d0, h1), point(b, d1, h1), point(b, d1, h0), point(b, d0, h0)], vers(1, 0, 0));
    }
  };
  const longueurM = n * mpt;
  const libres = [virages[0] === 0, virages[1] === 0] as const;
  const angles = [virages[0], virages[1]].map((v) => (dedans === 0 ? v !== 0 : v === 1)) as [boolean, boolean];
  const epaisseurM = dedans === 0 ? wallMatterM(apparence) : par.epaisseurM;
  const epaisseur: [number, number] = dedans === 0 ? [-epaisseurM / 2, epaisseurM / 2] : [0, epaisseurM];
  const pied = baseH + par.heightLevelFrac * METRES_PER_LEVEL;
  const arase = pied - isoPxToM(par.arasePx);
  const sommet = pied + isoPxToM(par.merlonHeightPx);
  const cordons: [number, number][] = [[epaisseur[0] - par.cordonSaillieM, epaisseur[0]], ...(dedans === 0 ? [[epaisseur[1], epaisseur[1] + par.cordonSaillieM] as [number, number]] : [])];
  for (const cordon of cordons) volume('bande', [0, longueurM], cordon, [baseH, baseH + par.cordonM], true, libres);
  volume('parapet', [0, longueurM], epaisseur, [baseH, arase], false, libres);
  const merlons = merlonsDuParcours(longueurM, angles, par, epaisseurM);
  /** Les bouts à fermer d'un volume de `m0` à `m1` : ceux qui sont un bout libre du parcours. */
  const fermes = (m0: number, m1: number) => [m0 === 0 && libres[0], m1 === longueurM && libres[1]] as const;
  const creneau = (m0: number, m1: number) => { if (m1 > m0) volume('arase', [m0, m1], epaisseur, [arase, pied], true, fermes(m0, m1)); };
  merlons.forEach(([m0, m1], i) => {
    creneau(i === 0 ? 0 : merlons[i - 1][1], m0);
    volume('arase', [m0, m1], epaisseur, [arase, pied], false, fermes(m0, m1));
    volume('merlon', [m0, m1], epaisseur, [pied, sommet], true, [m0 > 0 || libres[0], m1 < longueurM || libres[1]]);
  });
  creneau(merlons[merlons.length - 1][1], longueurM);
}

/** Les couches de `scene` vues par son volume, retenues par couches de la scène, tuiles effondrées
 *  (`signatureDesFlags`) et identité du catalogue (`terrainAbsent` lit les terrains). */
const couchesRetenues = memoByRefDeps<SceneDuVolume['layers'], SceneDuVolume['layers']>();

/** Les couches de `scene` vues par son volume : une tuile d'étage effondrée (`tileCollapsed`) y est absente
 *  (`terrainAbsent`), comme une case où rien n'est bâti ; sans tuile effondrée, les couches mêmes de la scène, et chaque
 *  couche sans tuile effondrée elle-même. */
export const couchesDuVolume = (scene: Readonly<SceneDuVolume>, cat: Catalogue): SceneDuVolume['layers'] => {
  const signature = signatureDesFlags(scene, PREFIXE_TUILE_EFFONDREE);
  if (!signature) return scene.layers;
  const { w } = scene.dimensions;
  return couchesRetenues(scene.layers, [signature, cat], () => scene.layers.map((couche) => {
    const effondrees = couche.z > 0 ? couche.tiles.flatMap((_, i) => (tileCollapsed(scene, i % w, Math.floor(i / w), couche.z) ? [i] : [])) : [];
    if (!effondrees.length) return couche;
    const tiles = [...couche.tiles];
    for (const i of effondrees) tiles[i] = terrainAbsent(cat);
    return { ...couche, tiles };
  }));
};

/** La crête d'une arête de façade couronnée. */
export interface CreteDePerimetre {
  /** La case maçonnée qui la porte. */
  case: { x: number; y: number; z: number };
  /** L'arête où elle se dresse (`canonEdge`), à l'étage de sa façade. */
  arete: { x: number; y: number; side: WallSide; z: number };
  apparence: EntreeVivante<StructureAppearanceDef>;
  /** Les faces de sa couronne sur cette arête (`couronnesDesParcours`). */
  faces: Face[];
}

/** Les crêtes des façades couronnées de `scene` (#6529) : chaque arête droite d'une section de façade (`FacadeSection`) dont
 *  l'apparence (`facadeStructureAppearance`) porte un `parapet`, à l'étage de la façade, porte la part de la couronne de
 *  son parcours (`couronnesDesParcours`) assise à la surface de sa case maçonnée (`displayHeightAt`), côté case. Des deux
 *  cases que l'arête sépare (`casesDeLArete`), la maçonnée est celle présente à l'étage de la façade
 *  (`presenteDansLaGrille`) dont la surface dépasse d'au moins `STEP_MAX_M` la plus haute surface présente de l'autre
 *  colonne aux étages qui ne la dépassent pas ; aucune ne l'est, l'arête n'a pas de crête. Une arête où se dresse à cet
 *  étage un mur d'arête (`aretesA`) qui monte à moins d'une marche de cette surface (`sommetDuMur`) n'en a pas non plus :
 *  le mur porte sa couronne (`couronnesDuMonde`) ; un mur plus bas n'habille que le pied de la maçonnerie. La lecture se
 *  fait sur les couches du volume (`couchesDuVolume`) : une tuile effondrée ne porte plus de crête. Une arête n'en porte
 *  qu'une, celle de la première façade qui la nomme. Une crête n'est PAS un `WallSeg` : elle ne coupe NI le passage NI
 *  la LdV plongeante. PUR. */
export function cretesDesFacades(entree: SceneDuVolume, cat: Catalogue = catalogueDuProcessus()): CreteDePerimetre[] {
  const scene: SceneDuVolume = { ...entree, layers: couchesDuVolume(entree, cat) };
  const out: Omit<CreteDePerimetre, 'faces'>[] = [];
  const couronnees: AreteCouronnee[] = [];
  const vues = new Set<string>();
  const murs = facadeEdges(scene);
  /** La plus haute surface présente de la colonne (x, y) aux étages ≤ z ; -∞ sans aucune. */
  const sommet = (x: number, y: number, z: number) => Math.max(-Infinity, ...scene.layers.flatMap((l) =>
    l.z <= z && presenteDansLaGrille(scene, x, y, l.z, cat) ? [displayHeightAt(scene, x, y, l.z, cat)] : []));
  for (const body of scene.architecture ?? [])
    for (const section of body.facades) {
      const apparence = facadeStructureAppearance(section.appearance, cat);
      if (!apparence.parapet) continue;
      for (const edge of section.edges) {
        if (edge.side === '/' || edge.side === '\\') continue;
        const z = edge.z ?? section.z;
        const arete = canonEdge(edge.x, edge.y, edge.side);
        const cle = edgeKey({ ...arete, z });
        if (vues.has(cle)) continue;
        vues.add(cle);
        const [a, b] = casesDeLArete(arete.x, arete.y, arete.side);
        const maconnee = [[a, b], [b, a]].find(([c, autre]) =>
          presenteDansLaGrille(scene, c.x, c.y, z, cat) && displayHeightAt(scene, c.x, c.y, z, cat) >= sommet(autre.x, autre.y, z) + STEP_MAX_M)?.[0];
        if (!maconnee) continue;
        const surface = displayHeightAt(scene, maconnee.x, maconnee.y, z, cat);
        if (aretesA(scene, arete.x, arete.y, arete.side, z).some((seg) => sommetDuMur(scene, seg, edgeAppearance(murs.get(edgeKey(seg)), seg, cat), cat) > surface - STEP_MAX_M)) continue;
        out.push({ case: { ...maconnee, z }, arete: { ...arete, z }, apparence });
        couronnees.push({ ...arete, baseH: surface, apparence, dedans: (maconnee === a) === (arete.side === 'N') ? 1 : -1 });
      }
    }
  const faces = couronnesDesParcours(couronnees, sceneMetresPerTile(scene));
  return out.map((crete, i) => ({ ...crete, faces: faces[i] }));
}
