/** Ce qui cloche dans un bâtiment dont le plan se tient (`plan.ts`) : pièces qu'on n'atteint pas, passages gênés, logements traversés, sol sans pièce. MyEdO/game#7260 */
import { aireOrientee, dansLeContour, resteSansConvexes } from '../../../geometry/contour';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { t } from '../../../i18n';
import { espaceLibre, type MilieuDesBatiments } from './espaceLibre';
import { emprisesDuBati } from '../bati/angles';
import type { Scene } from '../scene';
import { convexesDe, entrePoints, type PlanDuBatiment, type Point } from './plan';

/** Le pas (m) des nœuds d'un parcours. */
const MAILLE_M = 0.25;
/** Le recul (m) d'un nœud devant un passage ou un bout de volée. */
const RECUL_M = 0.6;
/** L'écart (m) à la tête d'une volée où se tient le nœud de sa dernière marche : au bord même, l'arrondi le perd entre marche et plancher. */
const DERNIERE_MARCHE_M = 0.05;
/** Le pas (m) dont se mesure la place libre d'une pièce. */
const PAS_DE_PLACE_M = 0.1;
/** La part de la place libre d'une pièce sous laquelle un passage n'ouvre qu'un recoin. */
const PART_D_UN_RECOIN = 0.5;
/** Au-delà (m²), le sol d'un niveau décrit que nulle pièce ne couvre se signale. */
const SOL_SANS_PIECE_M2 = 1;

type Pleins = MilieuDesBatiments['obstacles'];

/** L'espace d'un corps dans le plan, tous battants ouverts, entre les `pleins` : `pres` en borne les abords, et chaque passage
 *  y est une chaîne de nœuds à leurs cotes. */
function parcoursDe(plan: PlanDuBatiment, pleins?: Pleins) {
  const points = plan.planchers.flatMap((c) => c.contour).concat(plan.volees.flatMap((v) => v.troncons.flatMap((t) => t.contour)));
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y), x0 = Math.min(...xs) - 1.5, x1 = Math.max(...xs) + 1.5, y0 = Math.min(...ys) - 1.5, y1 = Math.max(...ys) + 1.5;
  const pres = ({ x, y }: Point) => x > x0 && x < x1 && y > y0 && y < y1;
  const libre = espaceLibre([plan], { ouverte: () => true, obstacles: pleins?.filter((o) => o.contour.some(pres)), dehors: (p, y) => (Math.abs(y) < 1 && pres(p) ? 0 : null) });

  const passages: { id: string; chaine: Point[]; cotes: number[] }[] = plan.volees.map(({ passage, troncons, bas, haut }) => {
    const pied = troncons[0], tete = troncons[troncons.length - 1];
    const hors = (a: Point, b: Point, recul = RECUL_M) => entrePoints(a, b, -recul / Math.hypot(b.x - a.x, b.y - a.y));
    return { id: passage, cotes: [bas, ...troncons.map((t) => t.bas), haut, haut], chaine: [hors(pied.a, pied.b), ...troncons.map((t) => (t.marches ? t.a : entrePoints(t.a, t.b, 0.5))), hors(tete.b, tete.a, -DERNIERE_MARCHE_M), hors(tete.b, tete.a)] };
  });
  const departs: Point[] = [];
  for (const { niveau, sol, parois } of plan.planchers) for (const { nature, a, b, baies } of parois) for (const o of baies) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), m = entrePoints(a, b, (o.debut + o.fin) / 2 / l), n = { x: -(b.y - a.y) / l * RECUL_M, y: (b.x - a.x) / l * RECUL_M };
    const cotes = [{ x: m.x + n.x, y: m.y + n.y }, { x: m.x - n.x, y: m.y - n.y }];
    if (nature !== 'gardeCorps') passages.push({ id: o.passage, cotes: [sol, sol], chaine: cotes });
    if (nature === 'facade' && niveau === 0) departs.push(...cotes.filter((p) => !libre.pieceA(p, 0)));
  }
  return { libre, passages, departs };
}

/** Les pièces atteintes, et les nœuds foulés de chaque passage, depuis les portes de façade du rez, tous battants ouverts,
 *  entre les `pleins`, sans poser le pied dans une pièce `interdite`. */
export function atteindre(plan: PlanDuBatiment, { interdite = () => false, pleins }: { interdite?: (piece: string) => boolean; pleins?: Pleins } = {}) {
  const { libre, passages, departs } = parcoursDe(plan, pleins);
  const chaines = passages.map((p) => p.chaine), pieces = new Set<string>(), file = departs.map((p) => ({ p, y: 0 }));
  const cle = (p: Point, y: number) => `${Math.round(p.x * 50)},${Math.round(p.y * 50)},${Math.round(y / 1.2)}`;
  const vus = new Set(file.map(({ p, y }) => cle(p, y)));
  /** Un pas voisin arrive à la cote d'où il part ; le long d'une volée, sous sa tête, le même point est aussi au rez. */
  const visiter = (de: { p: Point; y: number }, vers: Point, voisin = true) => {
    if ((voisin && vus.has(cle(vers, de.y))) || Math.hypot(vers.x - de.p.x, vers.y - de.p.y) < 1e-6) return;
    const y = libre.aller(de.p, vers, de.y);
    if (y === null || vus.has(cle(vers, y))) return;
    const piece = libre.pieceA(vers, y)?.piece;
    if (piece !== undefined && interdite(piece)) return;
    vus.add(cle(vers, y));
    if (piece !== undefined) pieces.add(piece);
    file.push({ p: vers, y });
  };
  for (let i = 0; i < file.length; i++) {
    const ici = file[i], gx = Math.round(ici.p.x / MAILLE_M), gy = Math.round(ici.p.y / MAILLE_M);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) visiter(ici, { x: (gx + dx) * MAILLE_M, y: (gy + dy) * MAILLE_M });
    for (const chaine of chaines) for (const q of chaine) if (Math.hypot(q.x - ici.p.x, q.y - ici.p.y) <= MAILLE_M * 1.5) visiter(ici, q);
    for (const chaine of chaines) {
      const j = chaine.indexOf(ici.p);
      if (j > 0) visiter(ici, chaine[j - 1], false);
      if (j >= 0 && j < chaine.length - 1) visiter(ici, chaine[j + 1], false);
    }
  }
  return { pieces, passages: passages.map(({ id, chaine, cotes }) => ({ id, foules: chaine.map((p, i) => [-0.01, 0.01].some((e) => vus.has(cle(p, cotes[i] + e)))) })) };
}

/** Les passages qui n'ouvrent qu'un recoin d'une pièce, coupée par un meuble, un vantail ouvert ou un mur. */
function recoins(plan: PlanDuBatiment, pleins: Pleins): { piece: string; passage: string }[] {
  const { libre, passages } = parcoursDe(plan, pleins), dits: { piece: string; passage: string }[] = [], volees = plan.volees.length;
  for (const { sol, pieces } of plan.planchers) for (const { id, contour } of pieces) {
    const y = (p: Point, de = p, cote = sol) => {
      const h = libre.aller(de, p, cote);
      return h !== null && Math.abs(h - sol) < PAS_DE_PLACE_M && dansLeContour(p, contour) ? h : null;
    };
    /** De `de`, tient-on moins de `places` places d'un seul tenant ? */
    const etroit = (de: Point, places: number) => {
      const vus = new Set(['0,0']), file = [{ i: 0, j: 0, p: de }];
      for (const { i, j, p } of file) if (vus.size >= places) return false; else for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) {
        const q = { x: de.x + u * PAS_DE_PLACE_M, y: de.y + v * PAS_DE_PLACE_M };
        if (vus.has(`${u},${v}`) || y(q, p) === null) continue;
        vus.add(`${u},${v}`);
        file.push({ i: u, j: v, p: q });
      }
      return vus.size < places;
    };
    const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y);
    let entiere = 0;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += PAS_DE_PLACE_M) for (let z = Math.min(...ys); z < Math.max(...ys); z += PAS_DE_PLACE_M) if (y({ x, y: z }) !== null) entiere++;
    passages.forEach(({ id: passage, chaine, cotes }, i) => {
      // D'une volée, son pied et sa dernière marche ; d'une baie, ses deux côtés.
      const noeuds = i < volees ? [0, chaine.length - 2] : [0, 1];
      if (noeuds.some((n) => Math.abs(cotes[n] - sol) < PAS_DE_PLACE_M && y(chaine[n]) !== null && etroit(chaine[n], PART_D_UN_RECOIN * entiere))
        && !dits.some((d) => d.piece === id && d.passage === passage)) dits.push({ piece: id, passage });
    });
  }
  return dits;
}

/** Les baies que nul ne franchit droit tant qu'une volée, sa rampe ou son échelle, tient devant : on y passe si elle s'ôte. */
function baiesBarrees(plan: PlanDuBatiment): { volee: string; passage: string }[] {
  const franchies = (volees: PlanDuBatiment['volees']) => {
    const { libre, passages } = parcoursDe({ ...plan, volees });
    return passages.slice(volees.length).filter(({ chaine: [de, vers], cotes }) => libre.aller(de, vers, cotes[0]) !== null).map((p) => p.id);
  };
  const toutes = new Set(franchies(plan.volees));
  return plan.volees.flatMap((v) => franchies(plan.volees.filter((w) => w !== v)).filter((id) => !toutes.has(id)).map((passage) => ({ volee: v.passage, passage })));
}

/** Les maisons de `scene` hors du bâtiment `b`, pleines jusqu'à leur corniche. */
export const maisonsVoisines = (scene: Pick<Scene, 'emprises' | 'metresPerTile' | 'origineDuReleve'>, b: Pick<Batiment, 'emprises'>): NonNullable<Pleins> =>
  [...emprisesDuBati(scene).values()].filter((e) => !b.emprises.includes(e.id)).map(({ anneau, h }) => ({ bas: 0, haut: h, contour: anneau.map(([x, y]) => ({ x, y })) }));

/** Les signalements d'un bâtiment, en français, prêts pour l'Atelier ; sans pièce, son dedans n'est pas décrit. */
export function signalementsDuBatiment(b: Batiment, plan: PlanDuBatiment, pleins?: Pleins): string[] {
  const pieces = b.pieces ?? [], dits: string[] = [];
  const nom = (id: string) => pieces.find((p) => p.id === id)?.label ?? id;
  const lieu = (id: string) => ({ piece: nom(id), id });
  const localVide = ({ label }: { label: string }) => t('bati.signalement.local-sans-piece', { local: label });
  if (!pieces.length) return (b.locaux ?? []).map(localVide);
  const { pieces: atteintes, passages } = atteindre(plan);
  for (const p of pieces) if (!atteintes.has(p.id)) dits.push(t('bati.signalement.piece-isolee', lieu(p.id)));
  const degages = pleins ? atteindre(plan, { pleins }).passages : passages;
  passages.forEach(({ id, foules }, i) => {
    if (i < plan.volees.length && !foules.slice(1, -1).some(Boolean)) dits.push(t('bati.signalement.escalier-bouche', { passage: id }));
    else if (foules.some((foule, n) => foule && !degages[i].foules[n])) dits.push(t('bati.signalement.passage-encombre', { passage: id }));
  });
  for (const barree of baiesBarrees(plan)) dits.push(t('bati.signalement.volee-devant-porte', barree));
  if (pleins) for (const { piece, passage } of recoins(plan, pleins)) dits.push(t('bati.signalement.recoin', { passage, ...lieu(piece) }));
  for (const local of b.locaux ?? []) {
    const siennes = pieces.filter((p) => p.local?.id === local.id);
    if (!siennes.length) { dits.push(localVide(local)); continue; }
    const { pieces: seul } = atteindre(plan, { interdite: (id) => { const q = pieces.find((p) => p.id === id); return !!q?.local && q.local.id !== local.id; } });
    const traversee = siennes.filter((p) => atteintes.has(p.id) && !seul.has(p.id));
    if (traversee.length) dits.push(t('bati.signalement.local-traverse', { local: local.label, pieces: traversee.map((p) => t('bati.signalement.piece', lieu(p.id))).join(', ') }));
  }
  if (b.locaux?.length) for (const p of pieces) if (!p.local && !p.commune) dits.push(t('bati.signalement.piece-a-personne', lieu(p.id)));
  for (const c of plan.planchers) {
    if (!c.emprise) continue;
    if (!c.pieces.length) {
      if (!c.comble && !b.chantier) dits.push(t('bati.signalement.niveau-sans-piece', { niveau: c.niveau, emprise: c.emprise }));
      continue;
    }
    const couvert = c.pieces.flatMap((p) => convexesDe(p.contour));
    const reste = convexesDe(c.contour).flatMap((t) => resteSansConvexes(t.map(({ x, y }) => [x, y]), couvert))
      .reduce((s, r) => s + Math.abs(aireOrientee(r.map(([x, y]) => ({ x, y })))), 0);
    if (reste > SOL_SANS_PIECE_M2) dits.push(t('bati.signalement.sol-sans-piece', { niveau: c.niveau, aire: reste.toFixed(1).replace('.', ',') }));
  }
  return dits;
}
