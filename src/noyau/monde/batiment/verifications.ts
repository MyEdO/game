/** Ce qui cloche dans un bâtiment dont le plan se tient (`plan.ts`) : pièces qu'on n'atteint pas, passages gênés, logements traversés, sol sans pièce. MyEdO/game#7260 */
import { aireOrientee, resteSansConvexes } from '../../../geometry/contour';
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
/** Au-delà (m²), le sol d'un niveau décrit que nulle pièce ne couvre se signale. */
const SOL_SANS_PIECE_M2 = 1;

/** Les pièces atteintes, et les nœuds foulés de chaque passage, depuis les portes de façade du rez, tous battants ouverts,
 *  entre les `pleins`, sans poser le pied dans une pièce `interdite`. */
export function atteindre(plan: PlanDuBatiment, { interdite = () => false, pleins }: { interdite?: (piece: string) => boolean; pleins?: MilieuDesBatiments['obstacles'] } = {}) {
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

/** Les maisons de `scene` hors du bâtiment `b`, pleines jusqu'à leur corniche. */
export const maisonsVoisines = (scene: Pick<Scene, 'emprises' | 'metresPerTile' | 'origineDuReleve'>, b: Pick<Batiment, 'emprises'>): NonNullable<MilieuDesBatiments['obstacles']> =>
  [...emprisesDuBati(scene).values()].filter((e) => !b.emprises.includes(e.id)).map(({ anneau, h }) => ({ bas: 0, haut: h, contour: anneau.map(([x, y]) => ({ x, y })) }));

/** Les signalements d'un bâtiment, en français, prêts pour l'Atelier ; sans pièce, son dedans n'est pas décrit. */
export function signalementsDuBatiment(b: Batiment, plan: PlanDuBatiment, pleins?: MilieuDesBatiments['obstacles']): string[] {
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
      if (!c.comble && b.etat !== 'chantier') dits.push(t('bati.signalement.niveau-sans-piece', { niveau: c.niveau, emprise: c.emprise }));
      continue;
    }
    const couvert = c.pieces.flatMap((p) => convexesDe(p.contour));
    const reste = convexesDe(c.contour).flatMap((t) => resteSansConvexes(t.map(({ x, y }) => [x, y]), couvert))
      .reduce((s, r) => s + Math.abs(aireOrientee(r.map(([x, y]) => ({ x, y })))), 0);
    if (reste > SOL_SANS_PIECE_M2) dits.push(t('bati.signalement.sol-sans-piece', { niveau: c.niveau, aire: reste.toFixed(1).replace('.', ',') }));
  }
  return dits;
}
