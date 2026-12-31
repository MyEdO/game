/**
 * LE PLAN D'UN BÂTIMENT (MyEdO/game#7260) : la seule dérivation des pièces et des passages tracés, en mètres du relevé.
 * Deux lecteurs : la 3D (`batir.ts`) et l'espace libre où l'on marche et voit sans cases (`espaceLibre.ts`).
 *
 * Un mur ne se trace pas : le bord commun de deux pièces est l'axe de leur cloison. Les deux espaces qu'un passage relie se
 * lisent au point où il est posé.
 */
import earcut from 'earcut';
import {
  abscisseSurLeSegment,
  aireCommune,
  aireOrientee,
  carreDeLaDistanceAuSegment,
  contourRecule,
  croisement,
  dansLeContour,
} from '../../../geometry/contour';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { CONTREMARCHE_M, ENJAMBEE_M, EYE_H, RAYON_DE_L_OEIL_M } from '../relief';

export interface Point { x: number; y: number }
type Cloison = NonNullable<Batiment['cloison']>;
type Passage = NonNullable<Batiment['passages']>[number];
export type NatureDeParoi = 'facade' | 'cloison' | 'gardeCorps';

/** Un percement, en mètres le long de l'axe de sa paroi ; `bas` et `haut` au-dessus du plancher ; `battant`, sa porte
 *  à l'arrivée du groupe, et `derobee`, la pièce d'où une bibliothèque la cache ; `travee`, une ouverture d'arcade, qui n'est pas un passage nommé. `passage` nomme la porte de l'emprise, ou `<bâtiment>|<passage>`. */
export interface BaieDuPlan { passage: string; debut: number; fin: number; bas: number; haut: number; battant?: Extract<Passage, { type: 'baie' }>['battant']; derobee?: string; balcon?: true; travee?: true }
/** Un mur ou un garde-corps de `a` à `b`, son axe, de la cote `bas` à la cote `haut`. */
export interface Paroi {
  nature: NatureDeParoi; a: Point; b: Point; epaisseur: number; bas: number; haut: number; baies: BaieDuPlan[];
  matiere?: Cloison['matiere'];
  /** Le sens (unitaire) du vide où ce bord, crevé, s'effondre sans garde-corps. */
  creve?: Point;
}
/** Une part de volée : une montée droite, ou un palier (`marches` nul) ; `contour` la borne au sol, `massif` est la cote d'où monte la pierre pleine qui la porte. */
export interface Troncon { a: Point; b: Point; bas: number; haut: number; marches: number; contour: Point[]; massif?: number }
/** Une volée ; `bois`, les ajouts de la façade la bâtissent avec leur passerelle. */
export interface VoleeDuPlan { passage: string; bas: number; haut: number; largeur: number; troncons: Troncon[]; trappe?: true; pierre?: true; bois?: true }
/** Un plancher : celui d'un niveau d'une emprise, ou celui d'une pièce de cave ou du dehors ; `trous`, des convexes. */
export interface PlancherDuPlan {
  niveau: number; sol: number; plafond: number; contour: Point[]; trous: Point[][];
  /** L'emprise dont `contour` est la façade ; aucune pour une cave ou une pièce du dehors. */
  emprise?: string;
  comble?: true;
  /** Le plancher d'une maison qui tombe en ruine : ses vides sont des trous. */
  creve?: true;
  /** Une cave voûtée de pierre. */
  voute?: true;
  /** Une terrasse, que borde un parapet et que rien ne couvre, ou une fosse creusée dans le sol de la rue. */
  aCiel?: true;
  /** Les fûts des tourelles où ce comble se prolonge. */
  tourelles?: Point[][];
  /** Le balcon d'une façade, que ses ajouts bâtissent, et jusqu'à son garde-corps s'il est de `bois`. */
  balcon?: true;
  bois?: true;
  /** Le plancher d'une pièce, relevé ou abaissé de celui de son étage, qui porte ses murs. */
  releve?: true;
  pieces: { id: string; contour: Point[]; releveM?: number }[];
  parois: Paroi[];
}
/** L'ascenseur qui dessert de la rue un passage de façade : le `seuil` de ce passage au nu du mur, la cote `haut` de son plancher, et `dehors`, le sens (unitaire) de la rue. */
export interface AscenseurDuPlan { passage: string; seuil: Point; dehors: Point; haut: number; largeur: number }
/** Le plan d'un bâtiment ; `matiere`, celle de ses cloisons, habille aussi le dedans de ses façades et, de pierre, ses sols ; le torchis
 *  laisse voir l'ossature d'une façade. `dallage` : son rez-de-chaussée est de pierre. `sansMur`, les pièces de chaque limite ouverte ou en arcade. */
export interface PlanDuBatiment { id: string; matiere: Cloison['matiere']; dallage: boolean; sansMur: readonly (readonly string[])[]; planchers: PlancherDuPlan[]; volees: VoleeDuPlan[]; ascenseurs: AscenseurDuPlan[] }
/** Le niveau d'une emprise du bâtiment, sa première d'abord : sa façade et ses cotes. */
export type CorpsDuNiveau = Pick<PlancherDuPlan, 'niveau' | 'sol' | 'plafond' | 'contour' | 'comble' | 'creve' | 'aCiel' | 'tourelles'> & { emprise: string };
/** Un balcon : son emprise, son étage, dont `sureleveM` le relève, sa dalle, et sa baie posée sur la façade ; `bois`, ses ajouts en bâtissent aussi le garde-corps ; `ouvert`, où son bord mène chez le voisin. Sans dalle, la seule baie
 *  où aboutit la passerelle d'en face. */
export interface BalconDuCorps { id: string; emprise: string; niveau: number; sureleveM?: number; contour: Point[]; baie: Point; largeurM: number; hauteurM: number; bois?: true; ouvert?: Point }

/** L'écart (m) sous lequel deux bords tracés sont le même. */
export const TOLERANCE_M = 0.05;
/** L'écart (m) à un mur jusqu'auquel un passage lui appartient. */
const PORTEE_DU_PASSAGE_M = 0.35;
/** La hauteur libre qu'une volée garde sous le plancher qu'elle perce. */
export const HAUTEUR_DE_TETE_M = EYE_H + 0.15;
/** L'épaisseur (m) d'un plancher et de ses solives, où s'arrêtent les murs d'une cave couverte. */
export const PLANCHER_M = 0.15;
/** Le plus court segment (m) d'un trajet qui porte une marche. */
const GIRON_MINIMAL_M = 0.2;
export const HAUTEUR_DE_GARDE_CORPS_M = 0.94;
const EPAISSEUR_DE_GARDE_CORPS_M = 0.08;
/** Le bout de garde-corps (m) qu'une volée ne laisse pas à côté d'elle. */
const BOUT_DE_GARDE_CORPS_M = 0.2;

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
export const entrePoints = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** Le vecteur unitaire de `a` vers `b`. */
const direction = (a: Point, b: Point): Point => {
  const l = distance(a, b);
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
};
export const cotesDe = (contour: readonly Point[]) => contour.map((a, i) => ({ a, b: contour[(i + 1) % contour.length] }));
const aBord = (p: Point, contour: readonly Point[], marge = TOLERANCE_M) =>
  cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) <= marge ** 2);
/** Le rectangle de demi-largeur `r` autour de l'axe `a`–`b`. */
export function bande(a: Point, b: Point, r: number): Point[] {
  const u = direction(a, b), n = { x: -u.y * r, y: u.x * r };
  return [{ x: a.x + n.x, y: a.y + n.y }, { x: b.x + n.x, y: b.y + n.y }, { x: b.x - n.x, y: b.y - n.y }, { x: a.x - n.x, y: a.y - n.y }];
}
/** La porte `p` donne-t-elle sur la pièce `piece`, son contour au plan ? */
export const donneSur = (p: { x: number; z: number; niveau: number }, piece: { niveau: number; contour: readonly Point[] }) =>
  piece.niveau === p.niveau && aBord({ x: p.x, y: p.z }, piece.contour, PORTEE_DU_PASSAGE_M);

interface Bord { a: Point; b: Point; gauche?: string; droite?: string; horsBornes?: true }

/** Les bords de `contours`, coupés là où un sommet d'un autre s'y pose, chacun une fois, avec ce qui le touche des deux
 *  côtés selon `quoi`, et là où ils croisent `bornes` ; deux morceaux alignés aux mêmes voisins n'en font qu'un.
 *  `horsBornes` : le morceau est hors de `bornes`, ou le long d'elles. */
function bordsPartages(contours: readonly (readonly Point[])[], quoi: (p: Point) => string | undefined, bornes: readonly (readonly Point[])[] = []): Bord[] {
  const sommets = contours.flat(), vus: Bord[] = [];
  for (const contour of contours) for (const { a, b } of cotesDe(contour)) {
    const l = distance(a, b), u = direction(a, b);
    const coupes = [0, l, ...sommets.filter((p) => carreDeLaDistanceAuSegment(p, a, b) <= TOLERANCE_M ** 2)
      .map((p) => abscisseSurLeSegment(p, a, b) * l), ...bornes.flatMap(cotesDe).flatMap((c) => croisement(a, b, c.a, c.b) ?? []).map((t) => t * l)].sort((p, q) => p - q);
    let dernier: Bord | undefined;
    for (let i = 1; i < coupes.length; i++) {
      if (coupes[i] - coupes[i - 1] <= TOLERANCE_M) continue;
      const p = entrePoints(a, b, coupes[i - 1] / l), q = entrePoints(a, b, coupes[i] / l), m = entrePoints(p, q, 0.5);
      if (vus.some((v) => carreDeLaDistanceAuSegment(m, v.a, v.b) <= TOLERANCE_M ** 2)) { dernier = undefined; continue; }
      const cote = (s: number) => quoi({ x: m.x + s * 2 * TOLERANCE_M * -u.y, y: m.y + s * 2 * TOLERANCE_M * u.x });
      const bord: Bord = { a: p, b: q, gauche: cote(1), droite: cote(-1), ...(bornes.length && !bornes.some((c) => dansLeContour(m, c) && !aBord(m, c)) && { horsBornes: true }) };
      if (dernier && dernier.gauche === bord.gauche && dernier.droite === bord.droite && dernier.horsBornes === bord.horsBornes) dernier.b = q;
      else vus.push(dernier = bord);
    }
  }
  return vus;
}

/** Les tronçons d'une volée dont l'axe suit `trajet` de `bas` à `haut` : une montée droite par segment, un palier à chaque
 *  coude, les marches réparties au prorata des longueurs montantes. Un segment trop court pour une marche prolonge le palier. */
export function tronconsDeVolee(trajet: readonly Point[], largeur: number, bas: number, haut: number): Troncon[] {
  const r = largeur / 2, n = trajet.length - 1;
  const montees = trajet.slice(1).map((q, i) => {
    const p = trajet[i], u = direction(p, q), debut = i ? r : 0, longueur = distance(p, q) - debut - (i < n - 1 ? r : 0);
    return { p, q, u, debut, longueur: longueur < GIRON_MINIMAL_M ? 0 : longueur };
  });
  const total = montees.reduce((s, m) => s + m.longueur, 0), marches = Math.ceil((haut - bas) / CONTREMARCHE_M);
  const cote = (k: number) => bas + (haut - bas) * k / marches;
  const troncons: Troncon[] = [];
  let parcouru = 0, gravies = 0;
  montees.forEach(({ p, q, u, debut, longueur }, i) => {
    const sur = (d: number): Point => ({ x: p.x + u.x * d, y: p.y + u.y * d });
    const palier = (a: Point, b: Point) => troncons.push({ a, b, bas: cote(gravies), haut: cote(gravies), marches: 0, contour: bande(a, b, r) });
    if (!longueur && i && i < n - 1) return void palier(sur(-r), sur(distance(p, q) + r));
    if (i && montees[i - 1].longueur) palier(sur(-r), sur(r));
    parcouru += longueur;
    const suivantes = total ? Math.round(marches * parcouru / total) : 0, a = sur(debut), b = sur(debut + longueur);
    if (suivantes > gravies) troncons.push({ a, b, bas: cote(gravies), haut: cote(suivantes), marches: suivantes - gravies, contour: bande(a, b, r) });
    gravies = suivantes;
  });
  return troncons;
}

/** L'écart (m) d'un corps debout au pied d'une volée, comme à son arrivée. */
export const DEVANT_UNE_VOLEE_M = RAYON_DE_L_OEIL_M + 0.08;
/** La part de la place libre d'une pièce ou d'un étage sous laquelle un passage n'ouvre qu'un recoin. */
export const PART_D_UN_RECOIN = 0.5;
/** Où se tient un corps devant le pied et devant l'arrivée d'un trajet. */
export function boutsDuTrajet(trajet: readonly Point[]) {
  const n = trajet.length, devant = (a: Point, b: Point) => entrePoints(a, b, 1 + DEVANT_UNE_VOLEE_M / distance(a, b));
  return { pied: devant(trajet[1], trajet[0]), tete: devant(trajet[n - 2], trajet[n - 1]) };
}
export const boutsDeVolee = ({ troncons }: Pick<VoleeDuPlan, 'troncons'>) =>
  ({ pied: boutsDuTrajet([troncons[0].a, troncons[0].b]).pied, tete: boutsDuTrajet([troncons[troncons.length - 1].a, troncons[troncons.length - 1].b]).tete });

/** L'écart (m) à la tête d'une volée où se tient sa dernière marche : au bord même, l'arrondi la perd entre marche et plancher. */
const DERNIERE_MARCHE_M = 0.05;
/** Un passage du plan, en points où un corps se tient tour à tour, et leurs cotes : les bouts et les coudes d'une volée,
 *  ou les deux côtés de la baie d'une `paroi` du niveau `niveau`. */
export interface PassageDuPlan { id: string; chaine: Point[]; cotes: number[]; baie?: { paroi: NatureDeParoi; niveau: number } }

/** Les passages du plan, volées d'abord, à `recul` mètres devant une baie ou un bout de volée. */
export function passagesDuPlan(plan: PlanDuBatiment, recul: number): PassageDuPlan[] {
  const devant = (a: Point, b: Point, d = recul) => entrePoints(a, b, -d / distance(a, b));
  /** Les coudes d'un palier, à une demi-largeur de ses bouts : deux s'il fait demi-tour. */
  const coudes = (a: Point, b: Point, r: number) => distance(a, b) - 2 * r > 1e-6 ? [devant(a, b, -r), devant(b, a, -r)] : [entrePoints(a, b, 0.5)];
  const volees = plan.volees.map(({ passage, troncons, largeur, bas, haut }): PassageDuPlan => {
    const pied = troncons[0], tete = troncons[troncons.length - 1];
    const places = [{ p: devant(pied.a, pied.b), h: bas }, ...troncons.flatMap((t) => (t.marches ? [t.a] : coudes(t.a, t.b, largeur / 2)).map((p) => ({ p, h: t.bas }))),
      { p: devant(tete.b, tete.a, -DERNIERE_MARCHE_M), h: haut }, { p: devant(tete.b, tete.a), h: haut }];
    return { id: passage, chaine: places.map(({ p }) => p), cotes: places.map(({ h }) => h) };
  });
  const baies = plan.planchers.flatMap(({ niveau, sol, parois }) => parois.flatMap(({ nature, a, b, baies }) => baies.filter((o) => !o.travee).map((o): PassageDuPlan => {
    const m = entrePoints(a, b, (o.debut + o.fin) / 2 / distance(a, b)), u = direction(a, b), n = { x: -u.y * recul, y: u.x * recul };
    const chaine = [{ x: m.x + n.x, y: m.y + n.y }, { x: m.x - n.x, y: m.y - n.y }];
    return { id: o.passage, cotes: chaine.map((p) => plan.planchers.find((c) => (c.releve || c.balcon) && c.niveau === niveau && dansLeContour(p, c.contour))?.sol ?? sol), chaine, baie: { paroi: nature, niveau } };
  })));
  return [...volees, ...baies.filter(({ baie }) => baie!.paroi !== 'gardeCorps')];
}

/** Les convexes que la volée ôte au plancher de la cote `y` : ce qu'elle a de plus haut que `y` moins la hauteur de tête. */
export function tremiesDe({ troncons, largeur }: Pick<VoleeDuPlan, 'troncons' | 'largeur'>, y: number): Point[][] {
  const seuil = y - HAUTEUR_DE_TETE_M;
  return troncons.flatMap(({ a, b, bas, haut, contour }) => {
    if (haut <= seuil) return [];
    if (bas >= seuil || haut === bas) return [contour];
    return [bande(entrePoints(a, b, (seuil - bas) / (haut - bas)), b, largeur / 2)];
  });
}

/** `p` est-il au-dessus de ce plancher, tourelles comprises ? */
export const surLePlancher = (p: Point, { contour, tourelles }: Pick<PlancherDuPlan, 'contour' | 'tourelles'>) => dansLeContour(p, contour) || !!tourelles?.some((t) => dansLeContour(p, t));

/** Le plancher du niveau `niveau` sous `p` : celui, relevé, de sa pièce, ou celui de son étage. */
export const plancherSous = (planchers: readonly PlancherDuPlan[], p: Point, niveau: number) => {
  const ici = planchers.filter((c) => c.niveau === niveau && dansLeContour(p, c.contour));
  return ici.find((c) => c.releve) ?? ici[0];
};

export const dansUn = (p: Point, contours: readonly (readonly Point[])[]) => contours.some((c) => dansLeContour(p, c));

const CLOISON_PAR_DEFAUT: Cloison = { matiere: 'mortar', epaisseurM: 0.14 };
/** L'aire (m²) d'une pièce qu'un plancher peut couvrir sans compter pour son plafond. */
const AIRE_BASSE_M2 = 0.05;
const MUR_DE_CAVE: Cloison = { matiere: 'stone', epaisseurM: 0.4 };
/** L'écart (m) à la face d'un mur sous lequel un bord n'a pas besoin de garde-corps. */
const LONGE_UN_MUR_M = 0.12;

/** Une porte de façade du rez, posée sur l'emprise (`PorteDuBati`). */
export type SeuilDuRez = { id: string; x: number; z: number; largeur: number; hauteur: number };

/** Un point de l'intérieur du contour. */
export function pointDansLeContour(contour: readonly Point[]): Point {
  const [i, j, k] = earcut(contour.flatMap(({ x, y }) => [x, y])).slice(0, 3).map((n) => contour[n]);
  return { x: (i.x + j.x + k.x) / 3, y: (i.y + j.y + k.y) / 3 };
}

/** Le refus d'un bâtiment dont le plan ne se tient pas : ce qui cloche, nommé. */
export class PlanRefuse extends Error {}
const refuser = (batiment: string, faute: string): never => { throw new PlanRefuse(`Bâtiment « ${batiment} » : ${faute}`); };

const enPlan = (contour: readonly { x: number; z: number }[]): Point[] => contour.map(({ x, z }) => ({ x, y: z }));

/** La position de `p` le long de l'axe de `paroi`, et son écart à cet axe. */
function surLaParoi({ a, b }: Paroi, p: Point) {
  const t = abscisseSurLeSegment(p, a, b);
  return { le: t * distance(a, b), ecart: Math.sqrt(carreDeLaDistanceAuSegment(p, a, b)) };
}

/** La hauteur (m) de mur qui reste au-dessus des ouvertures d'une arcade, sous son plafond. */
const TYMPAN_M = 0.4;
/** Ce dont une arcade dépasse de chaque paire de façades qu'elle habille (m). */
const JEU_D_UNE_ARCADE_M = 0.06;
/** Les ouvertures d'une arcade de `l` mètres sous un plafond à `hauteurM`, entre des piliers aussi larges que leur mur est épais. */
function traveesDArcade(l: number, hauteurM: number, { traveeM, epaisseurM: pilier }: { traveeM: number; epaisseurM: number }): BaieDuPlan[] {
  const n = Math.max(1, Math.round((l - pilier) / (traveeM + pilier))), jour = (l - (n + 1) * pilier) / n, haut = Math.max(HAUTEUR_DE_TETE_M, hauteurM - TYMPAN_M);
  if (jour < 2 * RAYON_DE_L_OEIL_M) return [];
  return Array.from({ length: n }, (_, i) => ({ passage: `travee-${i}`, debut: pilier + i * (jour + pilier), fin: (i + 1) * (jour + pilier), bas: 0, haut, travee: true as const }));
}

/** Perce la paroi la plus proche de `p`, et la façade mitoyenne quand deux emprises s'y touchent ; les parois percées. */
export function percer(parois: readonly Paroi[], p: Point, baie: Omit<BaieDuPlan, 'debut' | 'fin'>, largeur: number, portee = PORTEE_DU_PASSAGE_M): Paroi[] {
  const proches = parois.map((paroi) => ({ paroi, ...surLaParoi(paroi, p) })).filter(({ ecart }) => ecart <= portee).sort((m, n) => m.ecart - n.ecart);
  if (!proches.length) return [];
  const u = direction(proches[0].paroi.a, proches[0].paroi.b);
  const percees = proches.filter(({ paroi }, i) => {
    const v = direction(paroi.a, paroi.b);
    return !i || (paroi.nature === 'facade' && proches[0].paroi.nature === 'facade' && Math.abs(u.x * v.y - u.y * v.x) < 0.1);
  });
  for (const { paroi, le } of percees) paroi.baies.push({ ...baie, debut: le - largeur / 2, fin: le + largeur / 2 });
  return percees.map(({ paroi }) => paroi);
}

/** Le sol de la rue, où monte une volée sortie d'une fosse. */
const RUE = { niveau: 0, sol: 0 };
/** Une fosse à ciel ouvert : une cave que rien ne couvre. */
export const estUneFosse = (c: Pick<PlancherDuPlan, 'niveau' | 'aCiel'>) => c.niveau < 0 && !!c.aCiel;

/** Le contour en convexes. */
export const convexesDe = (contour: Point[]): Point[][] => {
  const n = contour.length, signes = contour.map((p, i) => {
    const q = contour[(i + 1) % n], r = contour[(i + 2) % n];
    return Math.sign(Math.round(((q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x)) * 1e6));
  }).filter(Boolean);
  if (signes.every((s) => s === signes[0])) return [contour];
  const plat = contour.flatMap(({ x, y }) => [x, y]), indices = earcut(plat);
  return Array.from({ length: indices.length / 3 }, (_, i) => indices.slice(3 * i, 3 * i + 3).map((k) => contour[k]));
};

/** Le plan du bâtiment `b`, dont `corps` donne les niveaux des emprises et `seuils` les portes de façade du rez. */
export function planDuBatiment(b: Batiment, corps: readonly CorpsDuNiveau[], seuils: readonly SeuilDuRez[] = [], balcons: readonly BalconDuCorps[] = []): PlanDuBatiment {
  const parDefaut = b.cloison ?? CLOISON_PAR_DEFAUT;
  const pieces = (b.pieces ?? []).map((p) => ({ ...p, contour: enPlan(p.contour), vides: (p.vides ?? []).map(enPlan) }));
  const planchers: PlancherDuPlan[] = corps.map((c) => ({ ...c, pieces: [], trous: [], parois: [] }));

  for (const { emprise, niveau, sureleveM = 0, contour, bois } of balcons) {
    if (!contour.length) continue;
    const etage = corps.find((c) => c.emprise === emprise && c.niveau === niveau)!;
    planchers.push({ niveau, sol: etage.sol + sureleveM, plafond: etage.plafond, contour, balcon: true, ...(bois && { bois }), pieces: [], trous: [], parois: [] });
  }

  const caves = pieces.filter((p) => p.niveau < 0);
  if (caves.length && !b.caveM) return refuser(b.id, `la pièce « ${caves[0].id} » est à la cave, dont la profondeur manque.`);
  for (const p of caves) planchers.push({ niveau: -1, sol: -b.caveM!, plafond: 0, contour: p.contour, pieces: [p], trous: [], parois: [], ...(p.voute && { voute: p.voute }), ...(p.dehors && { aCiel: p.dehors }) });
  for (const p of pieces) {
    if (caves.includes(p)) continue;
    if (p.dehors) {
      const cote = corps.find((c) => c.niveau === p.niveau);
      if (!cote) return refuser(b.id, `la pièce « ${p.id} » est au niveau ${p.niveau}, que ses emprises n’ont pas.`);
      planchers.push({ niveau: p.niveau, sol: cote.sol, plafond: cote.plafond, contour: p.contour, pieces: [p], trous: [], parois: [] });
      continue;
    }
    const milieu = pointDansLeContour(p.contour);
    const plancher = planchers.find((c) => c.emprise && c.niveau === p.niveau && dansLeContour(milieu, c.contour));
    if (!plancher) return refuser(b.id, `la pièce « ${p.id} » est hors de ses emprises au niveau ${p.niveau}.`);
    plancher.pieces.push(p);
    plancher.trous.push(...p.vides.flatMap(convexesDe));
  }

  const releves = planchers.filter((c) => c.emprise).flatMap((c) => c.pieces.flatMap((p): PlancherDuPlan[] => {
    if (!p.releveM) return [];
    return [{ niveau: c.niveau, sol: c.sol + p.releveM, plafond: c.plafond, contour: p.contour, releve: true, pieces: [p], trous: [], parois: [] }];
  }));
  // Le plancher d'une pièce relevée remplace à l'étage celui qui le porte.
  for (const r of releves) if (r.niveau) for (const c of planchers) if (c.emprise && c.niveau === r.niveau) c.trous.push(...convexesDe(r.contour).filter((t) => aireCommune(c.contour, t) > TOLERANCE_M));
  for (const p of pieces) if (!p.dehors && p.niveau >= 0) {
    const etage = plancherSous(planchers, pointDansLeContour(p.contour), p.niveau)!, dessus = releves.filter((r) => r.niveau === p.niveau + 1 && r.sol < etage.plafond && convexesDe(r.contour).some((t) => aireCommune(p.contour, t) > AIRE_BASSE_M2));
    if (Math.min(etage.plafond, ...dessus.map((r) => r.sol)) - etage.sol - (p.releveM ?? 0) < (p.releveM || dessus.length ? HAUTEUR_DE_TETE_M + PLANCHER_M : 0)) return refuser(b.id, `la pièce « ${p.id} » est trop basse de plafond.`);
  }
  /** Le plancher relevé du niveau `niveau` qui couvre `p`. */
  const releveSous = (p: Point, niveau: number) => releves.find((c) => c.niveau === niveau && dansLeContour(p, c.contour));

  /** Le mur `a`–`b` du niveau `niveau`, coupé où change le plafond qui le couvre, chaque pan jusqu'au plus bas de ses deux côtés. */
  const pansSousLePlafond = (a: Point, q: Point, niveau: number, plafond: number) => {
    const dessus = releves.filter((r) => r.niveau === niveau + 1), l = distance(a, q), u = direction(a, q), pans: { a: Point; b: Point; haut: number }[] = [];
    const coupes = [0, ...dessus.flatMap((r) => cotesDe(r.contour)).flatMap((c) => croisement(a, q, c.a, c.b) ?? []), 1].sort((s, t) => s - t);
    coupes.slice(1).forEach((fin, i) => {
      if ((fin - coupes[i]) * l <= TOLERANCE_M) return;
      const m = entrePoints(a, q, (coupes[i] + fin) / 2), haut = Math.min(...[1, -1].map((s) => releveSous({ x: m.x - s * 2 * TOLERANCE_M * u.y, y: m.y + s * 2 * TOLERANCE_M * u.x }, niveau + 1)?.sol ?? plafond)), dernier = pans[pans.length - 1];
      if (dernier?.haut === haut) dernier.b = entrePoints(a, q, fin);
      else pans.push({ a: dernier?.b ?? a, b: entrePoints(a, q, fin), haut });
    });
    if (pans.length) pans[pans.length - 1].b = q;
    return pans;
  };

  const sousTrappe: Point[][] = [];
  const volees = (b.passages ?? []).flatMap((p): VoleeDuPlan[] => {
    if (p.type !== 'volee') return [];
    const trajet = enPlan(p.trajet), n = trajet.length, [pied, tete] = [trajet[0], trajet[n - 1]], auDela = entrePoints(trajet[n - 2], tete, 1 + TOLERANCE_M / distance(trajet[n - 2], tete));
    const sousLePied = releveSous(pied, p.niveau) ?? planchers.find((c) => c.niveau === p.niveau && dansLeContour(pied, c.contour));
    const bas = sousLePied?.sol ?? (p.niveau === 0 ? 0 : refuser(b.id, `le pied de l’escalier « ${p.id} » n’est sur aucun plancher du niveau ${p.niveau}.`));
    const arrivee: Pick<PlancherDuPlan, 'niveau' | 'sol' | 'emprise' | 'releve' | 'bois'> = [...planchers.filter((c) => !c.emprise || !releveSous(auDela, c.niveau)), ...releves].filter((c) => c.sol > bas + CONTREMARCHE_M && (dansLeContour(tete, c.contour) || aBord(tete, c.contour))).sort((c, d) => c.sol - d.sol)[0]
      ?? (sousLePied && estUneFosse(sousLePied) ? RUE : undefined) ?? refuser(b.id, `l’arrivée de l’escalier « ${p.id} » n’est sous aucun plancher.`);
    const volee = { passage: `${b.id}|${p.id}`, bas, haut: arrivee.sol, largeur: p.largeurM, troncons: tronconsDeVolee(trajet, p.largeurM, bas, arrivee.sol), ...(p.trappe && { trappe: p.trappe }), ...(p.pierre && { pierre: p.pierre }), ...(arrivee.bois && { bois: arrivee.bois }) };
    const tremies = tremiesDe(volee, arrivee.sol);
    if (arrivee.niveau !== p.niveau) for (const c of [...planchers, ...releves]) if (c === arrivee ? c.emprise || c.releve : arrivee.releve && c.niveau === arrivee.niveau && (c.releve || (c.emprise && dansLeContour(tete, c.contour)))) c.trous.push(...tremies);
    if (p.trappe) sousTrappe.push(...tremies);
    return [volee];
  });
  // Une volée de pierre est pleine jusqu'à son pied, sauf où l'on monte dessus ou dessous, dans la cage d'une tour : elle s'y voûte.
  const aLAplomb = (t: Troncon) => (d: Troncon) => aireCommune(d.contour, t.contour) > AIRE_BASSE_M2;
  for (const v of volees) if (v.pierre) for (const t of v.troncons) {
    if (!volees.some((d) => (d === v ? v.troncons.filter((e) => e.haut + HAUTEUR_DE_TETE_M <= t.bas) : d.troncons).some(aLAplomb(t)))) t.massif = v.bas;
  }

  for (const plancher of planchers) {
    const { niveau, sol, plafond, contour, trous, emprise, parois, creve } = plancher;
    const vides = creve ? pieces.filter((p) => plancher.pieces.some(({ id }) => id === p.id)).flatMap((p) => p.vides.flatMap(convexesDe)) : [];
    const gardeCorps = (a: Point, q: Point, cote = sol): Paroi => ({ nature: 'gardeCorps', a, b: q, epaisseur: EPAISSEUR_DE_GARDE_CORPS_M, bas: cote, haut: cote + HAUTEUR_DE_GARDE_CORPS_M, baies: [] });
    const relevement = (id?: string) => plancher.pieces.find((p) => p.id === id)?.releveM ?? 0;
    // Le toit et les tourelles ferment un comble qui se prolonge ; leurs murs ne suivent pas la façade.
    if (emprise && !plancher.tourelles) {
      const sens = Math.sign(aireOrientee(contour)), r = RETOUR_DE_POSE_M / 2;
      for (const { a, b: q } of cotesDe(contour)) {
        const u = direction(a, q), n = { x: -u.y * sens * r, y: u.x * sens * r };
        parois.push({ nature: plancher.aCiel ? 'gardeCorps' : 'facade', a: { x: a.x + n.x, y: a.y + n.y }, b: { x: q.x + n.x, y: q.y + n.y }, epaisseur: 2 * r, bas: sol, haut: plafond, baies: [] });
      }
    }
    // Les pièces : leurs bords communs, et ceux qui ne donnent sur aucune autre.
    const cave = niveau < 0, voisines = cave ? caves : plancher.pieces, tete = cave && !plancher.aCiel ? plafond - PLANCHER_M : plafond;
    const chez = (p: Point) => voisines.find((q) => dansLeContour(p, q.contour))?.id;
    const dedans = emprise ? contourRecule(contour, RETOUR_DE_POSE_M).map((boucle) => boucle.map(({ debut }): Point => debut)) : [];
    for (const { a, b: q, gauche, droite, horsBornes } of bordsPartages(voisines.map((p) => p.contour), chez, dedans)) {
      // Deux caves voisines ont chacune leur plancher, et un seul mur.
      if (gauche === droite || horsBornes || (cave && (gauche ?? droite) !== plancher.pieces[0].id)) continue;
      const limite = b.limites?.find(({ entre }) => entre.length === (gauche && droite ? 2 : 1) && entre.every((id) => id === gauche || id === droite));
      const [g, d] = [relevement(gauche), relevement(droite)];
      if (limite?.forme === 'ouverte') {
        if (Math.abs(g - d) > ENJAMBEE_M) parois.push(gardeCorps(a, q, sol + Math.max(g, d)));
        continue;
      }
      if (!limite && !emprise && !cave) continue;
      // La rue s'arrête au bord d'une fosse.
      if (estUneFosse(plancher) && !(gauche && droite)) parois.push(gardeCorps(a, q, RUE.sol));
      const { matiere, epaisseurM } = limite?.forme === 'cloison' || limite?.forme === 'arcade' ? limite : cave && !(gauche && droite) ? MUR_DE_CAVE : parDefaut;
      if (limite?.forme === 'gardeCorps') parois.push(gardeCorps(a, q, sol + Math.max(g, d)));
      else for (const pan of pansSousLePlafond(a, q, niveau, tete)) parois.push({ nature: 'cloison', ...pan, epaisseur: epaisseurM, bas: niveau > 0 ? sol + Math.min(g, d) : sol, baies: limite?.forme === 'arcade' ? traveesDArcade(distance(pan.a, pan.b), pan.haut - sol, limite) : [], matiere });
    }
    // Un garde-corps borde ce d'où l'on tombe : un trou, ou le bord d'une pièce du dehors en étage.
    const murs = [...parois];
    const garder = (contours: Point[][], quoi: (p: Point) => string | undefined, tombe: (gauche?: string, droite?: string) => boolean) => {
      for (const { a, b: q, gauche, droite } of bordsPartages(contours, quoi)) {
        const m = entrePoints(a, q, 0.5), u = direction(a, q), r = (gauche === 'plein' ? 1 : -1) * EPAISSEUR_DE_GARDE_CORPS_M / 2;
        const surLePlein = (p: Point) => ({ x: p.x - u.y * r, y: p.y + u.x * r });
        if (tombe(gauche, droite) && !murs.some((p) => surLaParoi(p, m).ecart <= p.epaisseur / 2 + LONGE_UN_MUR_M)) {
          const vers = Math.sign(r), creux = { x: u.y * vers, y: -u.x * vers };
          parois.push({ ...gardeCorps(surLePlein(a), surLePlein(q)), ...(creve && dansUn({ x: m.x + creux.x * 0.05, y: m.y + creux.y * 0.05 }, vides) && { creve: creux }) });
        }
      }
    };
    if (emprise) garder(trous.filter((t) => !sousTrappe.includes(t) && !releves.some((r) => r.niveau === niveau && aireCommune(r.contour, t) > AIRE_BASSE_M2)), (p) => dansUn(p, trous) ? 'creux' : dansLeContour(p, contour) ? 'plein' : undefined, (g, d) => !!g && !!d && g !== d);
    else if (niveau > 0 || plancher.balcon) {
      const voisins = planchers.filter((c) => Math.abs(c.sol - sol) < CONTREMARCHE_M).map((c) => c.contour);
      garder([contour], (p) => dansUn(p, voisins) ? 'plein' : undefined, (g, d) => g !== d);
    }
    const gardes = parois.filter((p) => p.nature === 'gardeCorps');
    if (plancher.balcon) for (const { id, ouvert, largeurM, contour: dalle } of balcons) if (ouvert && dalle === contour) percer(gardes, ouvert, { passage: id, bas: 0, haut: Infinity }, largeurM + 0.3, 0.5);
    for (const { passage, bas, haut, largeur, troncons } of volees) {
      const cotes = [sol, ...(estUneFosse(plancher) ? [RUE.sol] : []), ...(emprise ? releves.filter((c) => c.niveau === niveau).map((c) => c.sol) : [])];
      for (const bout of [...(cotes.includes(bas) ? [troncons[0].a] : []), ...(cotes.includes(haut) ? [troncons[troncons.length - 1].b] : [])]) for (const g of percer(gardes, bout, { passage, bas: 0, haut: Infinity }, largeur, 0.15)) {
        const baie = g.baies[g.baies.length - 1], l = distance(g.a, g.b);
        if (baie.debut < BOUT_DE_GARDE_CORPS_M) baie.debut = 0;
        if (baie.fin > l - BOUT_DE_GARDE_CORPS_M) baie.fin = l;
      }
    }
    if (niveau === 0 && emprise) for (const { id, x, z, largeur, hauteur } of seuils) percer(murs.filter((p) => p.nature === 'facade'), { x, y: z }, { passage: id, bas: 0, haut: hauteur, battant: 'ferme' }, largeur);
  }

  for (const { id, emprise, niveau, sureleveM = 0, baie, largeurM, hauteurM } of balcons)
    percer(planchers.filter((c) => c.emprise === emprise && c.niveau === niveau).flatMap((c) => c.parois).filter((m) => m.nature === 'facade'), baie, { passage: id, bas: sureleveM, haut: sureleveM + hauteurM, balcon: true }, largeurM);
  const ascenseurs: AscenseurDuPlan[] = [];
  for (const p of b.passages ?? []) {
    if (p.type === 'volee') continue;
    const murs = planchers.filter((c) => c.niveau === p.niveau).flatMap((c) => c.parois).filter((m) => m.nature !== 'gardeCorps');
    const percees = percer(murs, { x: p.x, y: p.z }, { passage: `${b.id}|${p.id}`, bas: 0, haut: p.hauteurM, ...(p.battant && { battant: p.battant }), ...(p.derobee && { derobee: p.derobee.id }) }, p.largeurM);
    if (!percees.length) return refuser(b.id, `le passage « ${p.id} » n’est sur aucun mur du niveau ${p.niveau}.`);
    if (p.derobee) {
      const cachee = pieces.find((q) => q.id === p.derobee!.id)!;
      if (!donneSur(p, cachee)) return refuser(b.id, `le passage « ${p.id} » se dérobe à la pièce « ${cachee.id} », où il ne donne pas.`);
    }
    if (p.niveau === 0 && percees.length === 1 && percees[0].nature === 'facade') return refuser(b.id, `le passage « ${p.id} » est sur la façade du rez-de-chaussée, où la porte se pose sur l’emprise.`);
    for (const { a, b: q, baies } of percees) {
      const { debut, fin } = baies[baies.length - 1];
      if (debut < -TOLERANCE_M || fin > distance(a, q) + TOLERANCE_M) return refuser(b.id, `le passage « ${p.id} » déborde de son mur.`);
    }
    if (!p.ascenseur) continue;
    if (percees.length !== 1 || percees[0].nature !== 'facade') return refuser(b.id, `le passage « ${p.id} » n’est pas sur une façade libre, où un ascenseur monte de la rue.`);
    const [{ a, b: q, epaisseur, bas }] = percees, u = direction(a, q), axe = entrePoints(a, q, surLaParoi(percees[0], { x: p.x, y: p.z }).le / distance(a, q));
    const sens = dansUn({ x: axe.x + epaisseur * -u.y, y: axe.y + epaisseur * u.x }, planchers.filter((c) => c.niveau === p.niveau).map((c) => c.contour)) ? -1 : 1, dehors = { x: -u.y * sens, y: u.x * sens };
    ascenseurs.push({ passage: `${b.id}|${p.id}`, dehors, haut: bas, largeur: p.largeurM, seuil: { x: axe.x + (dehors.x * epaisseur) / 2, y: axe.y + (dehors.y * epaisseur) / 2 } });
  }
  // Une limite ouverte ou en arcade entre deux emprises s'ouvre dans leurs deux façades, que l'arcade habille.
  for (const limite of b.limites ?? []) if (limite.forme === 'ouverte' || limite.forme === 'arcade') {
    const chez = planchers.filter((c) => c.emprise && c.pieces.some(({ id }) => limite.entre.includes(id)));
    if (new Set(chez.map((c) => c.emprise)).size < 2) continue;
    const jointes = chez.flatMap((c) => c.pieces.filter(({ id }) => limite.entre.includes(id))), facades = chez.flatMap((c) => c.parois).filter((m) => m.nature === 'facade');
    for (const { a, b: q, gauche, droite } of bordsPartages(jointes.map((p) => p.contour), (p) => jointes.find((j) => dansLeContour(p, j.contour))?.id)) if (gauche && droite) {
      const l = distance(a, q), [{ niveau, sol, plafond, parois }] = chez, murs = 2 * RETOUR_DE_POSE_M, arcade = limite.forme === 'arcade' && { ...limite, epaisseurM: Math.max(limite.epaisseurM, murs + JEU_D_UNE_ARCADE_M) };
      const travees = traveesDArcade(l, plafond - sol, arcade || { traveeM: l, epaisseurM: murs });
      for (const { debut, fin, ...baie } of travees) percer(facades, entrePoints(a, q, (debut + fin) / 2 / l), baie, fin - debut);
      if (arcade) parois.push({ nature: 'cloison', a, b: q, epaisseur: arcade.epaisseurM, bas: sol, haut: Math.min(plafond, ...pansSousLePlafond(a, q, niveau, plafond).map((pan) => pan.haut)), baies: travees, matiere: arcade.matiere });
    }
  }
  if (releves.length) {
    // Le seuil d'une baie est au plancher le plus haut des deux pièces qu'elle joint.
    const plein = planchers.filter((c) => c.emprise);
    for (const { niveau, parois } of plein) for (const { nature, a, b: q, epaisseur, bas, haut: plafond, baies } of parois) if (nature !== 'gardeCorps') for (const o of baies) if (!o.balcon) {
      const m = entrePoints(a, q, (o.debut + o.fin) / 2 / distance(a, q)), u = direction(a, q), r = epaisseur + 2 * TOLERANCE_M;
      const cotes = [1, -1].map((s) => ({ x: m.x - s * u.y * r, y: m.y + s * u.x * r })), hautes = cotes.flatMap((p) => releveSous(p, niveau) ?? []);
      if (!hautes.length) continue;
      const etage = plein.find((c) => c.niveau === niveau)!.sol, cotesDuSol = cotes.map((p) => releveSous(p, niveau)?.sol ?? etage);
      if (cotes.some((p) => !plein.some((c) => c.niveau === niveau && dansLeContour(p, c.contour)))) return refuser(b.id, `la pièce « ${hautes[0].pieces[0].id} » est relevée devant une porte du dehors.`);
      const seuil = Math.max(...cotesDuSol) - bas, haut = Math.min(seuil + o.haut, plafond - bas - TOLERANCE_M);
      if (haut - seuil < HAUTEUR_DE_TETE_M) return refuser(b.id, `le plafond est trop bas au passage « ${o.passage.slice(b.id.length + 1)} ».`);
      Object.assign(o, { bas: seuil, haut });
    }
  }
  return { id: b.id, matiere: parDefaut.matiere, dallage: !!b.dallage, sansMur: (b.limites ?? []).filter(({ forme }) => forme === 'ouverte' || forme === 'arcade').map(({ entre }) => entre), planchers: [...planchers, ...releves], volees, ascenseurs };
}
