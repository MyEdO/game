/** Ce qui cloche dans un bâtiment dont le plan se tient (`plan.ts`) : pièces qu'on n'atteint pas, logements traversés, sol sans pièce. MyEdO/game#7260 */
import { aireOrientee, resteSansConvexes } from '../../../geometry/contour';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { t } from '../../../i18n';
import { espaceLibre } from './espaceLibre';
import { convexesDe, entrePoints, type PlanDuBatiment, type Point } from './plan';

/** Le pas (m) des nœuds d'un parcours. */
const MAILLE_M = 0.25;
/** Le recul (m) d'un nœud devant un passage ou un bout de volée. */
const RECUL_M = 0.6;
/** Au-delà (m²), le sol d'un niveau décrit que nulle pièce ne couvre se signale. */
const SOL_SANS_PIECE_M2 = 1;

/** Les pièces atteintes depuis les portes de façade du rez, tous battants ouverts, sans poser le pied dans une pièce `interdite`. */
export function piecesAtteintes(plan: PlanDuBatiment, interdite: (piece: string) => boolean = () => false): Set<string> {
  const rez = plan.planchers.filter((c) => c.niveau === 0);
  const libre = espaceLibre([plan], { ouverte: () => true, dehors: (p, y) => (Math.abs(y) < 1 && p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1 ? 0 : null) });
  const points = plan.planchers.flatMap((c) => c.contour).concat(plan.volees.flatMap((v) => v.troncons.flatMap((t) => t.contour)));
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y), x0 = Math.min(...xs) - 1.5, x1 = Math.max(...xs) + 1.5, y0 = Math.min(...ys) - 1.5, y1 = Math.max(...ys) + 1.5;

  const chaines: Point[][] = plan.volees.map(({ troncons }) => {
    const pied = troncons[0], tete = troncons[troncons.length - 1];
    const hors = (a: Point, b: Point) => entrePoints(a, b, -RECUL_M / Math.hypot(b.x - a.x, b.y - a.y));
    return [hors(pied.a, pied.b), ...troncons.map((t) => (t.marches ? t.a : entrePoints(t.a, t.b, 0.5))), tete.b, hors(tete.b, tete.a)];
  });
  const departs: Point[] = [];
  for (const { niveau, parois } of plan.planchers) for (const { nature, a, b, baies } of parois) for (const o of baies) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), m = entrePoints(a, b, (o.debut + o.fin) / 2 / l), n = { x: -(b.y - a.y) / l * RECUL_M, y: (b.x - a.x) / l * RECUL_M };
    const cotes = [{ x: m.x + n.x, y: m.y + n.y }, { x: m.x - n.x, y: m.y - n.y }];
    if (nature !== 'gardeCorps') chaines.push(cotes);
    if (nature === 'facade' && niveau === 0) departs.push(...cotes.filter((p) => !libre.pieceA(p, 0)));
  }
  const atteintes = new Set<string>(), vus = new Set<string>();
  const file = departs.map((p) => ({ p, y: 0 }));
  const cle = (p: Point, y: number) => `${Math.round(p.x * 50)},${Math.round(p.y * 50)},${Math.round(y / 1.2)}`;
  const visiter = (de: { p: Point; y: number }, vers: Point) => {
    if (vus.has(cle(vers, de.y)) || Math.hypot(vers.x - de.p.x, vers.y - de.p.y) < 1e-6) return;
    const y = libre.aller(de.p, vers, de.y);
    if (y === null || vus.has(cle(vers, y))) return;
    const piece = libre.pieceA(vers, y)?.piece;
    if (piece !== undefined && interdite(piece)) return;
    vus.add(cle(vers, y));
    if (piece !== undefined) atteintes.add(piece);
    file.push({ p: vers, y });
  };
  for (let i = 0; i < file.length; i++) {
    const ici = file[i], gx = Math.round(ici.p.x / MAILLE_M), gy = Math.round(ici.p.y / MAILLE_M);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) visiter(ici, { x: (gx + dx) * MAILLE_M, y: (gy + dy) * MAILLE_M });
    for (const chaine of chaines) for (const q of chaine) if (Math.hypot(q.x - ici.p.x, q.y - ici.p.y) <= MAILLE_M * 1.5) visiter(ici, q);
    for (const chaine of chaines) {
      const j = chaine.indexOf(ici.p);
      if (j > 0) visiter(ici, chaine[j - 1]);
      if (j >= 0 && j < chaine.length - 1) visiter(ici, chaine[j + 1]);
    }
  }
  return rez.length ? atteintes : new Set();
}

/** Les signalements d'un bâtiment, en français, prêts pour l'Atelier ; sans pièce, son dedans n'est pas décrit. */
export function signalementsDuBatiment(b: Batiment, plan: PlanDuBatiment): string[] {
  const pieces = b.pieces ?? [], dits: string[] = [];
  const nom = (id: string) => pieces.find((p) => p.id === id)?.label ?? id;
  const lieu = (id: string) => ({ piece: nom(id), id });
  const localVide = ({ label }: { label: string }) => t('bati.signalement.local-sans-piece', { local: label });
  if (!pieces.length) return (b.locaux ?? []).map(localVide);
  const atteintes = piecesAtteintes(plan);
  for (const p of pieces) if (!atteintes.has(p.id)) dits.push(t('bati.signalement.piece-isolee', lieu(p.id)));
  for (const local of b.locaux ?? []) {
    const siennes = pieces.filter((p) => p.local?.id === local.id);
    if (!siennes.length) { dits.push(localVide(local)); continue; }
    const seul = piecesAtteintes(plan, (id) => { const q = pieces.find((p) => p.id === id); return !!q?.local && q.local.id !== local.id; });
    const traversee = siennes.filter((p) => atteintes.has(p.id) && !seul.has(p.id));
    if (traversee.length) dits.push(t('bati.signalement.local-traverse', { local: local.label, pieces: traversee.map((p) => t('bati.signalement.piece', lieu(p.id))).join(', ') }));
  }
  if (b.locaux?.length) for (const p of pieces) if (!p.local && !p.commune) dits.push(t('bati.signalement.piece-a-personne', lieu(p.id)));
  for (const c of plan.planchers) {
    if (!c.emprise) continue;
    if (!c.pieces.length) {
      if (!c.comble) dits.push(t('bati.signalement.niveau-sans-piece', { niveau: c.niveau, emprise: c.emprise }));
      continue;
    }
    const couvert = c.pieces.flatMap((p) => convexesDe(p.contour));
    const reste = convexesDe(c.contour).flatMap((t) => resteSansConvexes(t.map(({ x, y }) => [x, y]), couvert))
      .reduce((s, r) => s + Math.abs(aireOrientee(r.map(([x, y]) => ({ x, y })))), 0);
    if (reste > SOL_SANS_PIECE_M2) dits.push(t('bati.signalement.sol-sans-piece', { niveau: c.niveau, aire: reste.toFixed(1).replace('.', ',') }));
  }
  return dits;
}
