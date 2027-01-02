/** Où se tiennent les meubles d'une pièce, sans barrer porte, escalier ni fenêtre, et ceux d'une maison que personne n'a décrite. PUR, sans catalogue :
 *  il se calcule dans le fil du bâti. MyEdO/game#7949 */
import { aireOrientee, carreDeLaDistanceAuSegment, dansLeContour, seCoupent } from '../../../geometry/contour';
import { type BoiteDuPlan, boiteDe } from '../../../geometry/indexDeBoites';
import { auMillieme } from '../../../lib/auMillieme';
import { hash32, seedStream } from '../../../lib/hash';
import { boucheLaVitre, DEVANT_M, type Vitre } from '../bati/vitres';
import { EYE_H, RAYON_DE_L_OEIL_M } from '../relief';
import {
  bande,
  cotesDe,
  entrePoints,
  type Paroi,
  passagesDuPlan,
  type PlanDuBatiment,
  type PlancherDuPlan,
  plancherSous,
  type Point,
  pointDansLeContour,
  type Troncon,
} from './plan';
import type { Besoin, TrainDeVie, Usage } from './trainsDeVie';

/** La place (m) d'un décor autour de son ancre, son dos en `y0`, et sa hauteur ; combien il en `couche`, combien s'y assoient, et ses `postes`, où l'on se tient pour y travailler. */
export interface Gabarit { x0: number; x1: number; y0: number; y1: number; bas: number; haut: number; couche?: number; assises?: number; postes?: readonly { x: number; y: number }[] }
/** Les gabarits des décors, par type. */
export type Gabarits = Readonly<Record<string, Gabarit>>;
/** L'ancre d'un meuble au relevé (m), son cap (degrés, 0 au nord, 90 à l'est) et son niveau, −1 à la cave. */
export interface PoseDeMeuble { x: number; z: number; lacet: number; niveau: number }
/** Un meuble posé sur le sol `sol` (m). */
export interface MeubleDuPlan extends PoseDeMeuble { prop: string; emprise: string; sol: number }

/** Le jeu (m) entre un mur et le dos du meuble qui s'y adosse. */
export const JEU_AU_MUR_M = 0.02;
/** Le vide (m) gardé entre deux meubles, et devant une porte ou un bout d'escalier. */
const ENTRE_MEUBLES_M = 0.12;
export const DEVANT_UN_PASSAGE_M = 0.75;
/** Le jeu (m) d'un meuble sous le toit d'un comble ou sous un plafond. */
const SOUS_LE_TOIT_M = 0.15;
/** Les places essayées pour un meuble ; les meubles d'une pièce au plus, et le sol (m²) qui en admet un de plus dans une grande. */
const ESSAIS = 40, MEUBLES_PAR_PIECE = 14, SOL_PAR_MEUBLE_M2 = 2.5;
/** Le vide (m) entre un siège et sa table, la table (m) qui en tient deux du même côté, et ce dont on le laisse de travers (degrés). */
const SIEGE = { reculM: ENTRE_MEUBLES_M + 0.02, deuxM: 1.3, biaisDeg: 24 };
/** La montée (m) d'une tranche de volée, et l'épaisseur (m) de ses marches et de ses limons. */
const TRANCHE_M = 0.5, SOUS_FACE_M = 0.2;
/** Le retrait (m) d'un meuble au sol d'une pièce sans murs à elle. */
const RETRAIT_M = 0.15;
/** Un même meuble posé au sol se répète deux fois au plus par pièce, et une fois de plus par tant de m². */
const SEMBLABLES = { auMoins: 2, parM2: 70 };
/** Le sol (m²) au-delà duquel une pièce se meuble aussi en son milieu, de ce qui tient au sol (m) et ne monte pas plus haut que `hautM`. */
const MILIEU = { aireM2: 40, basM: 0.1, hautM: 1.3, part: 0.6 };

/** Le pas (m) des places où un corps se cherche dans une pièce, et l'écart (m) où il est à un seuil ou à son poste. */
const PAS_M = 0.2, AU_SEUIL_M = 0.9, AU_POSTE_M = 0.35;
/** Le rayon (m) d'un corps qui se serre, et jusqu'où (m) d'un seuil il le fait. */
const SERRE = { rayonM: 0.15, auSeuilM: 0.6 };
/** L'écart (m) de cote qu'un pas franchit, de la pièce à son seuil. */
const UN_PAS_M = 0.25;
/** Le pas (m) des places d'un couchage le long d'un mur, et la part du sol d'une pièce que ses couchages prennent au plus, tant qu'un moindre y tient ; de combien (m) il s'approche plus d'un passage qu'un autre meuble ; sous quelle hauteur (m) il n'est qu'une paillasse, qui laisse juste passer un corps. */
const COUCHAGE = { pasM: 0.1, part: 0.4, pres: 0.15, ausolM: 0.3 };
/** Les tables essayées avant de s'asseoir sans elles, et les sièges voulus. */
const TABLEE = { essais: 6, auMoins: 2, auPlus: 4 };

export const milieuDe = (contour: readonly Point[]): Point => ({ x: contour.reduce((s, p) => s + p.x, 0) / contour.length, y: contour.reduce((s, p) => s + p.y, 0) / contour.length });
const pres = (p: Point, contour: readonly Point[], m: number) => dansLeContour(p, contour) || cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < m ** 2);
/** Vrai si les contours `p` et `q` se touchent, ou s'approchent à moins de `m` mètres. */
export const seGenent = (p: readonly Point[], q: readonly Point[], m: number) => p.some((u) => pres(u, q, m)) || q.some((u) => pres(u, p, m))
  || cotesDe(p).some((s) => cotesDe(q).some((u) => seCoupent(s.a, s.b, u.a, u.b)));

/** La pose d'un décor de gabarit `gabarit` au point `p` du relevé, dos tourné au mur, et contre lui si son dos en est à moins de `porteeM` ; du côté de `p`, ou de
 *  celui que `contour` enferme quand `p` est dans l'épaisseur du mur. */
export function poseContreLeMur({ y0 }: Gabarit, p: { x: number; z: number }, niveau: number, { a, b, epaisseur, contour }: Pick<Paroi, 'a' | 'b' | 'epaisseur'> & { contour?: readonly Point[] }, porteeM: number): PoseDeMeuble {
  const long = Math.hypot(b.x - a.x, b.y - a.y), n = { x: -(b.y - a.y) / long, z: (b.x - a.x) / long };
  const ecart = (p.x - a.x) * n.x + (p.z - a.y) * n.z, cote = ecart < 0 ? -1 : 1, nu = cote * (epaisseur / 2 + JEU_AU_MUR_M) - ecart;
  const sens = contour && Math.abs(ecart) < epaisseur / 2 && !dansLeContour({ x: p.x + n.x * nu, y: p.z + n.z * nu }, contour) ? -cote : cote;
  const recul = sens * ecart - epaisseur / 2 + y0 < porteeM ? sens * (epaisseur / 2 - y0 + JEU_AU_MUR_M) - ecart : 0;
  const lacet = Math.atan2(sens * n.x, -sens * n.z) * 180 / Math.PI;
  return { x: auMillieme(p.x + n.x * recul), z: auMillieme(p.z + n.z * recul), lacet: Math.round((lacet + 360) % 360 * 100) / 100, niveau };
}
/** Le cap (degrés, de 0 à 360) d'un mur. */
const capDuMur = ({ a, b }: Pick<Paroi, 'a' | 'b'>) => (Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI + 360) % 360;
/** Le rectangle au sol d'un décor de gabarit `gabarit` posé en `pose`. */
export function contourDuGabarit({ x0, x1, y0, y1 }: Gabarit, { x, z, lacet }: PoseDeMeuble): Point[] {
  const angle = lacet * Math.PI / 180, nx = Math.sin(angle), nz = -Math.cos(angle);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([u, v]) => ({ x: x + nz * u + nx * v, y: z - nx * u + nz * v }));
}

/** Les places d'un siège de gabarit `siege` au bord d'une table de gabarit `table` posée en `pose`, tourné vers elle. */
function placesAutour(table: Gabarit, pose: PoseDeMeuble, siege: Gabarit): PoseDeMeuble[] {
  const [cx, cy, l, p] = [(table.x0 + table.x1) / 2, (table.y0 + table.y1) / 2, table.x1 - table.x0, table.y1 - table.y0], recul = siege.y1 + SIEGE.reculM;
  const cote = (long: number) => (long > SIEGE.deuxM ? [-long / 4, long / 4] : [0]), angle = pose.lacet * Math.PI / 180, nx = Math.sin(angle), nz = -Math.cos(angle);
  const places = [...cote(l).flatMap((d) => [[cx + d, table.y1 + recul, 180], [cx + d, table.y0 - recul, 0]]), ...cote(p).flatMap((d) => [[table.x1 + recul, cy + d, 90], [table.x0 - recul, cy + d, 270]])];
  return places.map(([u, v, cap]) => ({ x: pose.x + nz * u + nx * v, z: pose.z - nx * u + nz * v, lacet: pose.lacet + cap, niveau: pose.niveau }));
}

/** Ce qui gêne un meuble dans toute la maison : les bouts des passages, ses fenêtres, les conduits de ses cheminées, et la hauteur libre du comble ; `rue`, où l'on entre du dehors. */
export interface GenesDuMobilier {
  passages: readonly { p: Point; y: number }[];
  vitres: readonly Vitre[];
  conduits: readonly { contour: readonly Point[]; bas: number; haut: number }[];
  hauteurLibre?: (x: number, z: number) => number;
  rue?: readonly Point[];
}
/** Les bouts des passages de `plan`, et leurs cotes. */
export const boutsDesPassages = (plan: PlanDuBatiment) => passagesDuPlan(plan, 0).flatMap(({ id, chaine, cotes }) => chaine.map((p, i) => ({ id, p, y: cotes[i] })));
/** Les points des bords sans mur de deux pièces de `plan`, et leurs cotes : on y passe de l'une à l'autre. */
export const bordsOuverts = (plan: PlanDuBatiment) => plan.sansMur.flatMap((entre) => {
  const [de, vers] = entre.map((id) => plan.planchers.flatMap((c) => c.pieces.flatMap((p) => (p.id === id ? [{ sol: c.sol, contour: p.contour }] : [])))[0]);
  return !de || !vers ? [] : cotesDe(de.contour).flatMap(({ a, b }) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / AU_SEUIL_M);
    return Array.from({ length: n }, (_, i) => entrePoints(a, b, (i + 0.5) / n)).filter((p) => cotesDe(vers.contour).some((c) => carreDeLaDistanceAuSegment(p, c.a, c.b) < JEU_AU_MUR_M ** 2)).flatMap((p) => [de, vers].map(({ sol }) => ({ p, y: sol })));
  });
});

/** La montée `t` d'une volée en tranches, chacune au-dessus de sa sous-face, d'un seul bloc où la pierre la porte : on dort, on range et l'on passe sous le haut d'un escalier. */
const tranchesDe = ({ a, b, bas, haut, marches, contour, massif }: Troncon, largeur: number) => {
  if (!marches || massif !== undefined) return [{ contour, bas: massif ?? bas - SOUS_FACE_M, haut }];
  const n = Math.ceil((haut - bas) / TRANCHE_M), cote = (i: number) => bas + (haut - bas) * i / n;
  return Array.from({ length: n }, (_, i) => ({ contour: bande(entrePoints(a, b, i / n), entrePoints(a, b, (i + 1) / n), largeur / 2), bas: cote(i) - SOUS_FACE_M, haut: cote(i + 1) }));
};

/** Ce qui borne le mobilier de la pièce `contour` du plancher `c` de `plan` : son sol, son plafond, ses murs, ce qui l'encombre et ses seuils. */
function bornesDeLaPiece(plan: PlanDuBatiment, c: PlancherDuPlan, contour: readonly Point[], { passages, conduits }: Pick<GenesDuMobilier, 'passages' | 'conduits'>) {
  const { sol, trous, plafond } = plancherSous(plan.planchers, pointDansLeContour(contour), c.niveau)!, siens = passages.filter(({ p, y }) => Math.abs(y - sol) < 1 && pres(p, contour, 0.3));
  return {
    sol, plafond, murs: c.parois.filter(({ nature, a, b }) => nature !== 'gardeCorps' && pres({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, contour, 0.3)),
    encombres: [...trous.map((contour) => ({ contour, bas: -Infinity })), ...[...plan.volees.flatMap(({ troncons, largeur }) => troncons.flatMap((t) => tranchesDe(t, largeur))), ...conduits].filter((k) => k.haut > sol + 0.05 && k.bas < plafond).map(({ contour: q, bas }) => ({ contour: q, bas }))],
    seuils: siens.map(({ p }) => p), dePlainPied: siens.filter(({ y }) => Math.abs(y - sol) < UN_PAS_M).map(({ p }) => p),
  };
}

/** Le sol d'une pièce où un corps se tient, en places d'un pas : ce que ses meubles en prennent, et ce qu'on en atteint depuis ses seuils. */
function solDeLaPiece(contour: readonly Point[], { sol, murs, encombres, dePlainPied }: ReturnType<typeof bornesDeLaPiece>) {
  const { x0, y0, x1, y1 } = boiteDe(contour), large = Math.ceil((x1 - x0) / PAS_M) + 1, n = large * (Math.ceil((y1 - y0) / PAS_M) + 1);
  const place = (k: number): Point => ({ x: x0 + (k % large) * PAS_M, y: y0 + Math.floor(k / large) * PAS_M }), pleins = new Uint8Array(n), vues = new Uint8Array(n);
  /** Les places à moins de `m` mètres de ce que la boîte enferme et que `dit` retient. */
  const autour = (b: BoiteDuPlan, m: number, dit: (p: Point) => boolean) => {
    const places: number[] = [], rang = (v: number, d: number) => Math.ceil((v - d) / PAS_M), fin = (v: number, d: number) => Math.floor((v - d) / PAS_M);
    for (let j = Math.max(0, rang(b.y0 - m, y0)); j <= fin(b.y1 + m, y0) && j * large < n; j++) for (let i = Math.max(0, rang(b.x0 - m, x0)); i <= fin(b.x1 + m, x0) && i < large; i++) {
      const k = j * large + i;
      if (dit(place(k))) places.push(k);
    }
    return places;
  };
  // Au sortir d'une volée, un corps se coule le long du mur et enjambe la dernière marche.
  const auSeuil = (p: Point) => dePlainPied.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < SERRE.auSeuilM);
  for (let k = 0; k < n; k++) if (!dansLeContour(place(k), contour)) pleins[k] = 1;
  for (const { a, b, epaisseur } of murs) for (const k of autour(boiteDe([a, b]), epaisseur / 2 + RAYON_DE_L_OEIL_M, (p) => carreDeLaDistanceAuSegment(p, a, b) < (epaisseur / 2 + (auSeuil(p) ? SERRE.rayonM : RAYON_DE_L_OEIL_M)) ** 2)) pleins[k] = 1;
  for (const { contour: t, bas } of encombres) if (bas < sol + EYE_H) for (const k of autour(boiteDe(t), RAYON_DE_L_OEIL_M, (p) => pres(p, t, RAYON_DE_L_OEIL_M) && !auSeuil(p))) pleins[k] = 1;
  /** Foule les places libres depuis `de`. */
  const fouler = (de: readonly number[]) => {
    const file = de.filter((k) => !pleins[k]);
    for (const k of file) vues[k] = 1;
    for (let k = file.pop(); k !== undefined; k = file.pop()) for (const v of [k % large ? k - 1 : -1, (k + 1) % large ? k + 1 : -1, k - large, k + large]) if (v >= 0 && v < n && !pleins[v] && !vues[v]) { vues[v] = 1; file.push(v); }
  };
  const entrees = dePlainPied.map((s) => autour({ x0: s.x, y0: s.y, x1: s.x, y1: s.y }, AU_SEUIL_M, (p) => Math.hypot(p.x - s.x, p.y - s.y) < AU_SEUIL_M).filter((k) => !pleins[k])).filter((l) => l.length);
  const vu = (l: readonly number[]) => l.some((k) => vues[k]);
  /** Les seuils que l'on joint d'un même pas, la pièce vide. */
  const groupes: number[][][] = [];
  for (const e of entrees) {
    const sien = groupes.find(([tete]) => { vues.fill(0); fouler(tete); return vu(e); });
    if (sien) sien.push(e);
    else groupes.push([e]);
  }
  return {
    /** Les places d'où l'on se couche dans le meuble de contour `q`, ou s'y assoit si `assis`, et celles de ses `postes`. */
    abords: (q: readonly Point[], g: Gabarit, pose: PoseDeMeuble, assis = false) => [
      ...(g.couche || assis ? [autour(boiteDe(q), RAYON_DE_L_OEIL_M + PAS_M, (p) => pres(p, q, RAYON_DE_L_OEIL_M + PAS_M))] : []),
      ...enPlace(pose, g.postes ?? []).map((a) => autour({ x0: a.x, y0: a.y, x1: a.x, y1: a.y }, AU_POSTE_M, (p) => Math.hypot(p.x - a.x, p.y - a.y) < AU_POSTE_M)),
    ],
    /** Prend au sol ce que couvre le meuble de contour `q`, et rend de quoi l'y rendre. */
    prendre: (q: readonly Point[]) => {
      const pris = autour(boiteDe(q), RAYON_DE_L_OEIL_M, (p) => pres(p, q, RAYON_DE_L_OEIL_M));
      for (const k of pris) pleins[k]++;
      return () => { for (const k of pris) pleins[k]--; };
    },
    /** Lesquels des `abords` on atteint d'un seuil. */
    atteints: (abords: readonly (readonly number[])[]) => { vues.fill(0); for (const g of groupes) for (const e of g) fouler(e); return abords.map(vu); },
    /** Vrai si l'on va encore d'un seuil à l'autre, et de l'un d'eux à chacun des `abords`. */
    seTraverse: (abords: readonly (readonly number[])[]) => {
      vues.fill(0);
      return groupes.every((g) => { fouler(g[0]); return g.every(vu); }) && abords.every(vu);
    },
  };
}
/** Les points `locaux` d'un décor posé en `pose`, au relevé. */
const enPlace = ({ x, z, lacet }: PoseDeMeuble, locaux: readonly { x: number; y: number }[]): Point[] => {
  const angle = lacet * Math.PI / 180, nx = Math.sin(angle), nz = -Math.cos(angle);
  return locaux.map(({ x: u, y: v }) => ({ x: x + nz * u + nx * v, y: z - nx * u + nz * v }));
};

/** Combien l'on couche et combien de postes l'on tient dans la pièce `contour`, à portée de ses seuils, entre les `meubles` de son niveau. */
export function placesAtteintes(plan: PlanDuBatiment, c: PlancherDuPlan, contour: readonly Point[], gabarits: Gabarits, genes: Pick<GenesDuMobilier, 'passages' | 'conduits'>, meubles: readonly MeubleDuPlan[]) {
  const ici = meubles.filter((m) => m.niveau === c.niveau && dansLeContour({ x: m.x, y: m.z }, contour)), compte = { couchages: 0, postes: 0 };
  if (!ici.some(({ prop }) => gabarits[prop].couche || gabarits[prop].postes)) return compte;
  const sol = solDeLaPiece(contour, bornesDeLaPiece(plan, c, contour, genes));
  for (const m of ici) if (gabarits[m.prop].bas < EYE_H) sol.prendre(contourDuGabarit(gabarits[m.prop], m));
  for (const m of ici) {
    const g = gabarits[m.prop], vus = sol.atteints(sol.abords(contourDuGabarit(g, m), g, m));
    if (g.couche && vus.shift()) compte.couchages += g.couche;
    compte.postes += vus.filter(Boolean).length;
  }
  return compte;
}

/** Le chantier d'une pièce : ses `meubles` se posent besoin après besoin, à des places tirées de `graine`, sans couper le chemin d'un seuil, d'un couchage ni d'un poste. */
export function chantierDeLaPiece(plan: PlanDuBatiment, c: PlancherDuPlan, contour: readonly Point[], gabarits: Gabarits, genes: GenesDuMobilier, graine: number) {
  const { vitres, hauteurLibre, rue } = genes, bornes = bornesDeLaPiece(plan, c, contour, genes), { sol, plafond, murs, encombres, seuils, dePlainPied } = bornes, alea = seedStream(graine);
  const duRez: Usage = rue?.length && !rue.some((p) => dansLeContour(p, contour)) ? 'arriere' : 'rez', usage: Usage = c.comble ? 'comble' : c.niveau > 0 ? 'etage' : duRez, aire = Math.abs(aireOrientee(contour));
  const auPlus = Math.max(MEUBLES_PAR_PIECE, aire / SOL_PAR_MEUBLE_M2), boite = boiteDe(contour), { x0, x1, y0, y1 } = boite, milieu = milieuDe(contour);
  const loin = (p: BoiteDuPlan, q: BoiteDuPlan, m: number) => p.x1 + m < q.x0 || q.x1 + m < p.x0 || p.y1 + m < q.y0 || q.y1 + m < p.y0;
  const jours = vitres.filter((v) => v.haut > sol && v.bas < plafond).map((v) => ({ v, b: boiteDe([v.a, v.b], DEVANT_M) })).filter(({ b }) => !loin(b, boite, 0));
  const cloisons = murs.map((mur) => ({ ...mur, boite: boiteDe([mur.a, mur.b], mur.epaisseur / 2) })), fixes = encombres.map(({ contour: q, bas }) => ({ q, bas, b: boiteDe(q) })).filter(({ b }) => !loin(b, boite, ENTRE_MEUBLES_M));
  const meubles: MeubleDuPlan[] = [], pris: { q: Point[]; b: BoiteDuPlan; abords: number[][]; rendre: () => void }[] = [], servis = new Set<Besoin>();
  let couvert = 0, marche: ReturnType<typeof solDeLaPiece> | undefined;
  const repetes = SEMBLABLES.auMoins + Math.floor(aire / SEMBLABLES.parM2);
  const sousLePlafond = (g: Gabarit) => c.comble || sol + g.haut <= plafond - SOUS_LE_TOIT_M;
  const tient = (g: Gabarit, pose: PoseDeMeuble) => {
    const q = contourDuGabarit(g, pose), b = boiteDe(q), devantM = !g.couche ? DEVANT_UN_PASSAGE_M : g.haut < COUCHAGE.ausolM ? RAYON_DE_L_OEIL_M + JEU_AU_MUR_M : DEVANT_UN_PASSAGE_M - COUCHAGE.pres, gene = (o: { q: readonly Point[]; b: BoiteDuPlan }) => !loin(o.b, b, ENTRE_MEUBLES_M) && seGenent(o.q, q, ENTRE_MEUBLES_M);
    return b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1 && !pris.some(gene) && q.every((p) => dansLeContour(p, contour) && (!hauteurLibre || !c.comble || hauteurLibre(p.x, p.y) > g.haut + SOUS_LE_TOIT_M))
      && !cloisons.some(({ a, b: z, epaisseur, boite: autour }) => !loin(autour, b, 0) && (q.some((p) => carreDeLaDistanceAuSegment(p, a, z) < (epaisseur / 2) ** 2) || cotesDe(q).some((s) => seCoupent(s.a, s.b, a, z))))
      && !fixes.some((o) => o.bas < sol + g.haut + SOUS_LE_TOIT_M && !loin(o.b, b, ENTRE_MEUBLES_M) && seGenent(o.q, q, g.couche ? JEU_AU_MUR_M : ENTRE_MEUBLES_M)) && !(g.couche ? dePlainPied : seuils).some((p) => p.x > b.x0 - devantM && p.x < b.x1 + devantM && p.y > b.y0 - devantM && p.y < b.y1 + devantM && pres(p, q, devantM))
      && !jours.some(({ v, b: jour }) => !loin(jour, b, 0) && boucheLaVitre(v, { contour: q, bas: sol, haut: sol + g.haut })) ? { q, b } : undefined;
  };
  /** Le gabarit de ce qui s'adosse : un meuble dont le poste est derrière lui y laisse la place d'un corps. */
  const adosse = (g: Gabarit): Gabarit => ({ ...g, y0: Math.min(g.y0, ...(g.postes ?? []).map((p) => p.y - RAYON_DE_L_OEIL_M - JEU_AU_MUR_M)) });
  const contreLeMur = (g: Gabarit, mur: Paroi, t: number, versLeMilieuM: number) => {
    const p = { x: mur.a.x + (mur.b.x - mur.a.x) * t, y: mur.a.y + (mur.b.y - mur.a.y) * t }, l = Math.hypot(milieu.x - p.x, milieu.y - p.y) || 1;
    return poseContreLeMur(adosse(g), { x: p.x + (milieu.x - p.x) / l * versLeMilieuM, z: p.y + (milieu.y - p.y) / l * versLeMilieuM }, c.niveau, { ...mur, contour }, Infinity);
  };
  const poseAuHasard = (g: Gabarit, auSol?: boolean, dEquerre?: boolean): PoseDeMeuble | undefined => {
    if (auSol || !murs.length) {
      const p = { x: x0 + alea() * (x1 - x0), y: y0 + alea() * (y1 - y0) };
      return pres(p, contour, 0) && !cotesDe(contour).some(({ a, b: z }) => carreDeLaDistanceAuSegment(p, a, z) < RETRAIT_M ** 2)
        ? { x: auMillieme(p.x), z: auMillieme(p.y), lacet: dEquerre && murs.length ? Math.round((capDuMur(murs[0]) + 90 * Math.floor(4 * alea())) % 360 * 100) / 100 : Math.round(alea() * 72) * 5 % 360, niveau: c.niveau } : undefined;
    }
    return contreLeMur(g, murs[Math.floor(alea() * murs.length)], alea(), 0.3);
  };
  /** Ôte les derniers meubles posés, au-delà des `n` premiers. */
  const garder = (n: number) => { for (meubles.length = n; pris.length > n;) { const { q, rendre } = pris.pop()!; rendre(); couvert -= Math.abs(aireOrientee(q)); } };
  let dernier: { g: Gabarit; pose: PoseDeMeuble } | undefined;
  /** Pose le meuble `prop` à la première place de `places` qui le tient et d'où l'on y va, et la rend. */
  const poser = (prop: string, g: Gabarit, places: Iterable<PoseDeMeuble | undefined>, assis = false) => {
    for (const pose of places) {
      const place = pose && tient(g, pose);
      if (!place) continue;
      marche ??= solDeLaPiece(contour, bornes);
      const abords = marche.abords(place.q, g, pose, assis), auSol = g.bas < EYE_H, rendre = auSol ? marche.prendre(place.q) : () => {};
      if ((auSol || abords.length) && !marche.seTraverse([...pris.flatMap((p) => p.abords), ...abords])) { rendre(); continue; }
      pris.push({ ...place, abords, rendre });
      couvert += Math.abs(aireOrientee(place.q));
      meubles.push({ ...pose, prop, emprise: c.emprise!, sol });
      return pose;
    }
  };
  function* auHasard(g: Gabarit, auSol?: boolean, dEquerre?: boolean) { for (let n = 0; n < ESSAIS; n++) yield poseAuHasard(g, auSol, dEquerre); }
  /** Les places d'un couchage le long des murs, un mur après l'autre et depuis ses coins, son long côté puis sa tête au mur ; puis au large, d'équerre. */
  function* lelongDesMurs(g: Gabarit) {
    const tourne: Gabarit = { ...g, x0: -g.y1, x1: -g.y0, y0: g.x0, y1: g.x1 }, depart = alea();
    for (const [debout, quart] of [[g, 0], [tourne, 90]] as const) for (let i = 0; i < murs.length; i++) {
      const mur = murs[(i + Math.floor(depart * murs.length)) % murs.length], long = Math.hypot(mur.b.x - mur.a.x, mur.b.y - mur.a.y), bord = Math.max(-debout.x0, debout.x1) + ENTRE_MEUBLES_M;
      for (let s = bord; s <= long / 2; s += COUCHAGE.pasM) for (const t of [s / long, 1 - s / long]) { const pose = contreLeMur(debout, mur, t, 0); yield { ...pose, lacet: (pose.lacet + quart) % 360 }; }
    }
    for (let y = y0 + RETRAIT_M; y < y1; y += 2 * PAS_M) for (let x = x0 + RETRAIT_M; x < x1; x += 2 * PAS_M) for (const cap of murs.length ? [0, 90] : []) yield { x: auMillieme(x), z: auMillieme(y), lacet: (capDuMur(murs[0]) + cap) % 360, niveau: c.niveau };
  }
  const auSolDe = (prop: string) => { const { x0: u0, x1: u1, y0: v0, y1: v1 } = gabarits[prop]; return (u1 - u0) * (v1 - v0); };
  /** Pose jusqu'à `combien` sièges de `choix` autour du dernier meuble posé. */
  const asseoir = (choix: readonly string[], combien: number) => {
    if (!dernier) return 0;
    const prop = choix[Math.floor(alea() * choix.length)], g = gabarits[prop];
    const libres = placesAutour(dernier.g, dernier.pose, g).map((pose) => ({ pose, rang: alea(), biais: (alea() - 0.5) * SIEGE.biaisDeg })).sort((p, q) => p.rang - q.rang);
    return libres.slice(0, combien).filter(({ pose, biais }) => poser(prop, g, [{ ...pose, x: auMillieme(pose.x), z: auMillieme(pose.z), lacet: Math.round((pose.lacet + biais + 720) % 360 * 100) / 100 }])).length;
  };
  return {
    meubles, garder,
    /** Repose les meubles `poses`, ôtés d'ici. */
    reposer: (poses: readonly MeubleDuPlan[]) => { for (const m of poses) poser(m.prop, gabarits[m.prop], [m]); },
    /** Couche jusqu'à `combien` personnes dans des lits de `choix`, et dit combien : au large, ou `serres` dans les moindres. */
    coucher(combien: number, choix: readonly string[], serres = false): number {
      const lits = choix.filter((id) => gabarits[id]?.couche && sousLePlafond(gabarits[id])).sort((p, q) => auSolDe(p) / gabarits[p].couche! - auSolDe(q) / gabarits[q].couche!);
      let couches = 0;
      for (const refuses = new Set<string>(); couches < combien;) {
        const restants = lits.filter((id) => !refuses.has(id)), parTete = serres ? 0 : (aire * COUCHAGE.part - couvert) / (combien - couches);
        const auLarge = restants.filter((id) => gabarits[id].couche! <= combien - couches && auSolDe(id) / gabarits[id].couche! <= parTete), prop = auLarge.length ? auLarge[Math.floor(alea() * auLarge.length)] : restants[0];
        if (prop === undefined) break;
        if (poser(prop, gabarits[prop], lelongDesMurs(gabarits[prop]))) couches += gabarits[prop].couche!;
        else refuses.add(prop);
      }
      return couches;
    },
    /** Pose un meuble où l'on travaille parmi les `besoins`, et dit s'il tient. */
    etablir(besoins: readonly Besoin[]): boolean {
      return besoins.some(({ choix, auSol }) => choix.some((id) => gabarits[id]?.postes && sousLePlafond(gabarits[id]) && (poser(id, gabarits[id], auHasard(gabarits[id], auSol)) ?? poser(id, gabarits[id], lelongDesMurs(gabarits[id])))));
    },
    /** Dresse la `table` et ses sièges pour `combien` personnes, ou des sièges seuls où elle ne tient pas avec eux. */
    attabler(combien: number, [table, siege]: readonly [Besoin, Besoin]) {
      const avant = meubles.length, auMoins = Math.min(combien, TABLEE.auMoins), sieges = siege.choix.filter((id) => gabarits[id]), tables = table.choix.filter((id) => gabarits[id] && sousLePlafond(gabarits[id]));
      for (const b of [table, siege]) servis.add(b);
      for (let n = 0; n < TABLEE.essais && tables.length; n++) {
        const prop = tables[Math.floor(alea() * tables.length)], g = gabarits[prop], pose = poser(prop, g, auHasard(g, table.auSol));
        dernier = pose && { g, pose };
        if (asseoir(sieges, Math.max(siege.autour!, Math.min(combien, TABLEE.auPlus))) >= auMoins) return;
        garder(avant);
      }
      for (let n = 0; n < auMoins; n++) { const prop = sieges[Math.floor(alea() * sieges.length)], g = gabarits[prop]; poser(prop, g, n ? lelongDesMurs(g) : auHasard(g)); }
    },
    /** Combien s'assoient ici. */
    assises: () => meubles.reduce((n, m) => n + (gabarits[m.prop].assises ?? 0), 0),
    /** Pose le long des murs des sièges de `choix`, à portée d'un seuil, jusqu'à `combien` places assises, et dit combien. */
    completer(combien: number, choix: readonly string[]): number {
      let assis = 0;
      for (const prop of choix) {
        // Chaque siège reprend la suite des places où le précédent s'est posé.
        const suite = lelongDesMurs(gabarits[prop]), places = { [Symbol.iterator]: () => ({ next: () => suite.next() }) };
        while (assis < combien && poser(prop, gabarits[prop], places, true)) assis += gabarits[prop].assises!;
      }
      return assis;
    },
    /** Pose le reste des besoins de `train`. */
    garnir({ part, besoins }: Pick<TrainDeVie, 'part' | 'besoins'>) {
      const liste = besoins[usage] ?? besoins.rez, plein = aire * part;
      dernier = undefined;
      for (let i = 0; i < 2 * Math.max(liste.length, auPlus) && meubles.length < auPlus && couvert < plein; i++) {
        const besoin = liste[i % liste.length], { choix: souhaits, auSol, autour, une } = besoin, choix = souhaits.filter((id) => gabarits[id] && (autour || gabarits[id].bas > MILIEU.basM || meubles.filter((m) => m.prop === id).length < repetes));
        if (!choix.length || servis.has(besoin) || (une && i >= liste.length)) continue;
        if (autour) { asseoir(choix, autour); continue; }
        const prop = choix[Math.floor(alea() * choix.length)], g = gabarits[prop];
        if (!sousLePlafond(g)) continue;
        const auMilieu = !auSol && i >= liste.length && aire > MILIEU.aireM2 && g.bas < MILIEU.basM && g.haut < MILIEU.hautM && alea() < MILIEU.part;
        const pose = poser(prop, g, auHasard(g, auSol || auMilieu, auMilieu));
        dernier = pose && { g, pose };
      }
    },
  };
}

/** Les meubles de la pièce `contour` du plancher `c` de `plan`, à leurs places tirées de `graine`. */
export function meublerLaPiece(plan: PlanDuBatiment, c: PlancherDuPlan, contour: readonly Point[], train: TrainDeVie, gabarits: Gabarits, genes: GenesDuMobilier, graine: number): MeubleDuPlan[] {
  const chantier = chantierDeLaPiece(plan, c, contour, gabarits, genes, graine);
  chantier.garnir(train);
  return chantier.meubles;
}

/** Les pièces de `plan` à meubler : celles de chaque niveau d'une emprise, ou le niveau entier s'il n'en a pas. */
export const piecesAMeubler = (plan: PlanDuBatiment) => plan.planchers.flatMap((c) => (!c.emprise || c.aCiel || c.balcon ? []
  : (c.pieces.length ? c.pieces : [{ id: '', contour: c.contour }]).map((piece) => ({ plancher: c, piece, graine: (cle: string) => hash32(cle, c.emprise!, c.niveau, piece.id) }))));
