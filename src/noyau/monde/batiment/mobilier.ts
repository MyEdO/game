/** Où se tiennent les meubles d'une pièce, sans barrer porte, escalier ni fenêtre, et ceux d'une maison que personne n'a décrite. PUR, sans catalogue :
 *  il se calcule dans le fil du bâti. MyEdO/game#7949 */
import { aireOrientee, carreDeLaDistanceAuSegment, dansLeContour, seCoupent } from '../../../geometry/contour';
import { auMillieme } from '../../../lib/auMillieme';
import { hash32, seedStream } from '../../../lib/hash';
import { boucheLaVitre, type Vitre } from '../bati/vitres';
import { cotesDe, type Paroi, passagesDuPlan, type PlanDuBatiment, type PlancherDuPlan, plancherSous, type Point, pointDansLeContour } from './plan';
import type { TrainDeVie, Usage } from './trainsDeVie';

/** La place (m) d'un décor autour de son ancre, son dos en `y0`, et sa hauteur. */
export interface Gabarit { x0: number; x1: number; y0: number; y1: number; bas: number; haut: number }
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
/** Le retrait (m) d'un meuble au sol d'une pièce sans murs à elle. */
const RETRAIT_M = 0.15;
/** Un même meuble posé au sol se répète deux fois au plus par pièce, et une fois de plus par tant de m². */
const SEMBLABLES = { auMoins: 2, parM2: 70 };
/** Le sol (m²) au-delà duquel une pièce se meuble aussi en son milieu, de ce qui tient au sol (m) et ne monte pas plus haut que `hautM`. */
const MILIEU = { aireM2: 40, basM: 0.1, hautM: 1.3, part: 0.6 };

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

/** Les meubles de la pièce `contour` du plancher `c` de `plan`, à leurs places tirées de `graine`. */
export function meublerLaPiece(plan: PlanDuBatiment, c: PlancherDuPlan, contour: readonly Point[], { part, besoins }: Pick<TrainDeVie, 'part' | 'besoins'>, gabarits: Gabarits, { passages, vitres, conduits, hauteurLibre, rue }: GenesDuMobilier, graine: number): MeubleDuPlan[] {
  const { sol, trous, plafond } = plancherSous(plan.planchers, pointDansLeContour(contour), c.niveau)!, alea = seedStream(graine);
  const duRez: Usage = rue?.length && !rue.some((p) => dansLeContour(p, contour)) ? 'arriere' : 'rez', usage: Usage = c.comble ? 'comble' : c.niveau > 0 ? 'etage' : duRez, liste = besoins[usage] ?? besoins.rez, aire = Math.abs(aireOrientee(contour)), plein = aire * part, auPlus = Math.max(MEUBLES_PAR_PIECE, aire / SOL_PAR_MEUBLE_M2);
  const seuils = passages.filter(({ y }) => Math.abs(y - sol) < 1).map(({ p }) => p), pris: Point[][] = [], siens: MeubleDuPlan[] = [];
  const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const murs = c.parois.filter(({ nature, a, b: z }) => nature !== 'gardeCorps' && pres({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 }, contour, 0.3));
  const jours = vitres.filter((v) => v.haut > sol && v.bas < plafond), corps = conduits.filter((k) => k.haut > sol + 0.05 && k.bas < plafond);
  const encombres = [...trous, ...corps.map((k) => k.contour)];
  let couvert = 0;
  const repetes = SEMBLABLES.auMoins + Math.floor(aire / SEMBLABLES.parM2);
  const tient = (g: Gabarit, pose: PoseDeMeuble) => {
    const q = contourDuGabarit(g, pose);
    return q.every((p) => dansLeContour(p, contour) && (!hauteurLibre || !c.comble || hauteurLibre(p.x, p.y) > g.haut + SOUS_LE_TOIT_M))
      && !murs.some(({ a, b: z, epaisseur }) => q.some((p) => carreDeLaDistanceAuSegment(p, a, z) < (epaisseur / 2) ** 2) || cotesDe(q).some((s) => seCoupent(s.a, s.b, a, z)))
      && !encombres.some((t) => seGenent(t, q, ENTRE_MEUBLES_M)) && !pris.some((t) => seGenent(t, q, ENTRE_MEUBLES_M)) && !seuils.some((p) => pres(p, q, DEVANT_UN_PASSAGE_M))
      && !jours.some((v) => boucheLaVitre(v, { contour: q, bas: sol, haut: sol + g.haut })) ? q : undefined;
  };
  const poseAuHasard = (g: Gabarit, auSol?: boolean, dEquerre?: boolean): PoseDeMeuble | undefined => {
    if (auSol || !murs.length) {
      const p = { x: x0 + alea() * (x1 - x0), y: y0 + alea() * (y1 - y0) };
      return pres(p, contour, 0) && !cotesDe(contour).some(({ a, b: z }) => carreDeLaDistanceAuSegment(p, a, z) < RETRAIT_M ** 2)
        ? { x: auMillieme(p.x), z: auMillieme(p.y), lacet: dEquerre && murs.length ? Math.round((capDuMur(murs[0]) + 90 * Math.floor(4 * alea())) % 360 * 100) / 100 : Math.round(alea() * 72) * 5 % 360, niveau: c.niveau } : undefined;
    }
    const mur = murs[Math.floor(alea() * murs.length)], t = alea(), m = milieuDe(contour);
    const p = { x: mur.a.x + (mur.b.x - mur.a.x) * t, y: mur.a.y + (mur.b.y - mur.a.y) * t }, l = Math.hypot(m.x - p.x, m.y - p.y) || 1;
    return poseContreLeMur(g, { x: p.x + (m.x - p.x) / l * 0.3, z: p.y + (m.y - p.y) / l * 0.3 }, c.niveau, { ...mur, contour }, Infinity);
  };
  let dernier: { g: Gabarit; pose: PoseDeMeuble } | undefined;
  /** Pose le meuble `prop` à la première place de `places` qui le tient, et la rend. */
  const poser = (prop: string, g: Gabarit, places: Iterable<PoseDeMeuble | undefined>) => {
    for (const pose of places) {
      const q = pose && tient(g, pose);
      if (!q) continue;
      pris.push(q);
      couvert += Math.abs(aireOrientee(q));
      siens.push({ ...pose, prop, emprise: c.emprise!, sol });
      return pose;
    }
  };
  function* auHasard(g: Gabarit, auSol?: boolean, dEquerre?: boolean) { for (let n = 0; n < ESSAIS; n++) yield poseAuHasard(g, auSol, dEquerre); }
  for (let i = 0; i < 2 * Math.max(liste.length, auPlus) && siens.length < auPlus && couvert < plein; i++) {
    const { choix: souhaits, auSol, autour, une } = liste[i % liste.length], choix = souhaits.filter((id) => gabarits[id] && (autour || gabarits[id].bas > MILIEU.basM || siens.filter((m) => m.prop === id).length < repetes));
    if (!choix.length || (une && i >= liste.length)) continue;
    const prop = choix[Math.floor(alea() * choix.length)], g = gabarits[prop];
    if (sol + g.haut > plafond - SOUS_LE_TOIT_M && !c.comble) continue;
    const auMilieu = !auSol && i >= liste.length && aire > MILIEU.aireM2 && g.bas < MILIEU.basM && g.haut < MILIEU.hautM && alea() < MILIEU.part;
    if (!autour) { const pose = poser(prop, g, auHasard(g, auSol || auMilieu, auMilieu)); dernier = pose && { g, pose }; continue; }
    if (!dernier) continue;
    const libres = placesAutour(dernier.g, dernier.pose, g).map((pose) => ({ pose, rang: alea(), biais: (alea() - 0.5) * SIEGE.biaisDeg })).sort((p, q) => p.rang - q.rang);
    for (const { pose, biais } of libres.slice(0, autour)) poser(prop, g, [{ ...pose, x: auMillieme(pose.x), z: auMillieme(pose.z), lacet: Math.round((pose.lacet + biais + 720) % 360 * 100) / 100 }]);
  }
  return siens;
}

/** Les pièces de `plan` à meubler : celles de chaque niveau d'une emprise, ou le niveau entier s'il n'en a pas. */
export const piecesAMeubler = (plan: PlanDuBatiment) => plan.planchers.flatMap((c) => (!c.emprise || c.aCiel || c.balcon ? []
  : (c.pieces.length ? c.pieces : [{ id: '', contour: c.contour }]).map((piece) => ({ plancher: c, piece, graine: (cle: string) => hash32(cle, c.emprise!, c.niveau, piece.id) }))));
