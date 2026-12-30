/**
 * UN CORPS TOURNÉ DE TROIS QUARTS : les pièces d'une figurine dessinée de face, telles qu'on les voit quand elle se tourne vers la
 * droite. Chaque pièce garde son contour, et ce qu'elle porte glisse autour d'elle comme autour
 * d'un tonneau. MyEdO/game#7981
 */
import { jambesSeparees, sousLaRobe } from './corps';
import type { Piece, Trace } from './dessin';
import { boiteDe, lignesDe, transformes, union, type Matrice, type Point, type Segment } from './trace';

/** De combien il se tourne, en radians. */
const TOUR = 0.62;
/** La part de sa largeur que garde un buste vu de trois quarts, et celle que garde une tête. */
const PROFONDEUR = { buste: 0.8, tete: 0.94 } as const;
/** La part que l'on voit encore de ce qui dépasse du côté où il se tourne : une oreille, une corne. */
const AU_LOIN = 0.5;
/** Où passe, sur un tonneau de rayon 1, ce qui est à `u` de son axe : ses deux bords ne bougent pas. */
function glisse(u: number): number {
  if (u <= -1) return u;
  if (u >= 1) return 1 + AU_LOIN * (u - 1);
  if (u < -0.5) return -1 + ((u + 1) / 0.5) * (1 + Math.sin(-Math.PI / 6 + TOUR));
  const fin = Math.cos(TOUR), a = Math.min(1, u / fin);
  return u > fin * 0.9 ? 0.97 + (0.03 * (u - fin * 0.9)) / (1 - fin * 0.9) : Math.min(0.97, Math.sin(Math.asin(a * fin) + TOUR));
}

/** La hauteur des yeux d'une tête, ou de son milieu s'ils ne sont pas nommés. */
function yeuxDe(traces: readonly Trace[]): number {
  const yeux = traces.filter((t) => t.visage === 'oeil' || t.visage === 'pupille'), [, y, , h] = union((yeux.length ? yeux : traces).map((t) => t.boite));
  return y + h / 2;
}
/** Le contour d'une pièce : à chaque hauteur, le milieu et la demi-largeur de ce qu'elle couvre. */
function contourDe(traces: readonly Trace[], crane: boolean): (y: number) => readonly [milieu: number, demi: number] {
  const pleins = traces.filter((t) => t.fond && t.opaciteDuFond > 0.9), lignes = (pleins.length ? pleins : traces).flatMap((t) => lignesDe(t.segments));
  const points = lignes.flatMap((l) => l.points), [, haut, , h] = boiteDe(points), PAS = 1, rangs = Array.from({ length: Math.ceil(h / PAS) + 1 }, (): [number, number] => [Infinity, -Infinity]);
  for (const { points: p } of lignes) p.forEach(([x1, y1], i) => {
    const [x2, y2] = p[(i + 1) % p.length], [a, b] = [Math.min(y1, y2), Math.max(y1, y2)];
    for (let r = Math.max(0, Math.floor((a - haut) / PAS)); r <= Math.min(rangs.length - 1, Math.ceil((b - haut) / PAS)); r++) {
      const y = Math.max(a, Math.min(b, haut + r * PAS)), x = y2 === y1 ? x1 : x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
      rangs[r] = [Math.min(rangs[r][0], x), Math.max(rangs[r][1], x)];
    }
  });
  /** Une hauteur que rien ne couvre, entre deux morceaux, prend le contour de celle du dessus. */
  rangs.forEach(([g, d], i) => { if (g > d) rangs[i] = rangs[i - 1]; });
  /** Une tête a la largeur de son crâne : ses oreilles, ses cornes et les bords de son chapeau en dépassent. */
  const yeux = crane ? yeuxDe(traces) : 0, larges = rangs.map(([g, d]) => (d - g) / 2).filter((w, i) => w > 0 && (!crane || Math.abs(haut + i * PAS - yeux) < 9)).sort((a, b) => a - b), auPlus = crane ? 1.1 * larges[Math.floor(larges.length * 0.3)] : Infinity;
  return (y) => {
    const r = Math.max(0, Math.min(rangs.length - 1, (y - haut) / PAS)), [a, b] = [rangs[Math.floor(r)], rangs[Math.ceil(r)]], k = r % 1;
    const [g, d] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    return (d - g) / 2 > auPlus ? [0, auPlus] : [(g + d) / 2, Math.max(0.5, (d - g) / 2)];
  };
}

/** Chaque point de `segments` passé par `ou`, ses traits droits coupés pour suivre la courbure. */
function deplaces(segments: readonly Segment[], ou: (p: Point) => Point): Segment[] {
  return lignesDe(segments, 3).flatMap(({ points, close }) => [...points.map((p, i): Segment => [i ? 'L' : 'M', ...ou(p)]), ...(close ? [['Z'] as Segment] : [])]);
}
/** Les tracés de `segments` dont le milieu est à droite de l'axe, ou à sa gauche. */
function duCote(segments: readonly Segment[], aDroite: boolean): Segment[] {
  const traces: Segment[][] = [];
  for (const s of segments) if (s[0] === 'M') traces.push([s]); else traces[traces.length - 1].push(s);
  return traces.filter((s) => { const [x, , l] = boiteDe(lignesDe(s).flatMap((q) => q.points)); return x + l / 2 > 0 === aDroite; }).flat();
}
const refait = (t: Trace, segments: readonly Segment[]): Trace => ({ ...t, segments, boite: boiteDe(lignesDe(segments).flatMap((l) => l.points)) });
const glissee = (q: Piece, [mx, , , , tx, ty]: Matrice): Piece => ({ ...q, pivot: [q.pivot[0] * mx + tx, q.pivot[1] + ty], traces: q.traces.map((t) => refait(t, transformes(t.segments, [mx, 0, 0, 1, tx, ty]))) });

/** Les pièces de `nom`, tournées autour de l'axe du corps, leur largeur à la part `part`, `devant` plus loin. */
function tournees(les: readonly Piece[], part: number, devant: number): Piece[] {
  if (!les.length) return [];
  const contour = contourDe(les.flatMap((q) => q.traces), les[0].nom === 'tete');
  const ou = ([x, y]: Point): Point => { const [m, w] = contour(y); return [(m + w * glisse((x - m) / w)) * part + devant, y]; };
  return les.map((q) => ({ ...q, pivot: [q.pivot[0] * part + devant, q.pivot[1]], traces: q.traces.map((t) => refait(t, deplaces(t.segments, ou))) }));
}

/** La jambe `les`, d'aplomb sous sa hanche : dessinée écartée, son genou et sa cheville reviennent sous elle, et son pied avec eux. */
function dAplomb(les: readonly Piece[]): Piece[] {
  if (!les.some((q) => q.traces.length)) return [];
  const [hx, hy] = les[0].pivot, milieu = contourDe(les.flatMap((q) => q.traces), false), de = (nom: string) => les.find((q) => q.nom.startsWith(nom))?.pivot;
  const [gx, gy] = de('tibia') ?? [milieu(hy * GENOU)[0], hy * GENOU], [cx, cy] = de('pied') ?? [milieu(hy * CHEVILLE)[0], hy * CHEVILLE];
  const axe = (y: number) => (y < gy ? hx + (gx - hx) * Math.max(0, (y - hy) / (gy - hy)) : y < cy ? gx + ((cx - gx) * (y - gy)) / (cy - gy) : cx);
  const ou = ([x, y]: Point): Point => [x - axe(y), y];
  return les.map((q) => ({ ...q, pivot: ou(q.pivot), traces: q.traces.map((t) => refait(t, deplaces(t.segments, ou))) }));
}
/** Où sont le genou et le dessus du pied d'une jambe d'un seul tenant, en part de la hauteur de sa hanche. */
const GENOU = 0.48, CHEVILLE = 0.26;

/** Les pièces `lues` d'une figurine de face tournées vers la droite, et ses deux épaules, celle du fond puis celle de l'arme ; `null`
 *  sans buste, sans tête ou sans ses deux bras. */
export function tourner(lues: readonly Piece[]): { pieces: Piece[]; epaules: readonly [Point, Point] } | null {
  const pieces = jambesSeparees(lues), les = (...noms: string[]) => pieces.filter((q) => noms.includes(q.nom)), [buste] = les('buste'), [gauche] = les('bras-gauche'), [droite] = les('bras-droite');
  if (!buste || !gauche || !droite || !les('tete').length) return null;
  /** Qui porte la tête en avant de ses épaules est dessiné déjà tourné. */
  if (les('tete')[0].pivot[0] > 0.5 * droite.pivot[0]) return { pieces, epaules: [gauche.pivot, droite.pivot] };
  const largeur = (droite.pivot[0] - gauche.pivot[0]) / 2, y = (droite.pivot[1] + gauche.pivot[1]) / 2;
  const epaules: [Point, Point] = [[0.5 * largeur, y + 0.4], [-0.4 * largeur, y - 0.4]];
  const robe = les('robe').map((q) => ({ q, dessous: sousLaRobe(q) }));
  /** Sous une robe, seul son pied est dessiné : il tourne à part de l'étoffe. */
  const jambe = dAplomb([...les('jambe-droite', 'tibia-droite', 'pied-droite'), ...robe.flatMap(({ dessous }) => (dessous ? [{ nom: 'jambe-droite', pivot: dessous.hanche, traces: dessous.pied }] : []))]);
  const jambes = (['gauche', 'droite'] as const).flatMap((cote) => jambe.map((q) => ({ ...q, nom: q.nom.replace('droite', cote) })));
  const epaulieres = les('epaules').flatMap((q) => ([[0, 'epaules', epaules[1], gauche.pivot], [1, 'epaule-fond', epaules[0], droite.pivot]] as const).flatMap(([cote, nom, [ex, ey], [, py]]) => {
    const traces = q.traces.flatMap((t) => { const segments = duCote(t.segments, !!cote); return segments.length ? [refait(t, segments)] : []; });
    if (!traces.length) return [];
    const [x, , l] = union(traces.map((t) => t.boite)), milieu = x + l / 2;
    return [glissee({ ...q, nom, pivot: [milieu, py], traces }, [1, 0, 0, 1, ex - milieu, ey - py])];
  }));
  return {
    epaules,
    pieces: [
      ...les('dos').map((q) => glissee(q, [0.8, 0, 0, 1, -0.3 * largeur, 0])),
      ...jambes,
      ...tournees(les('bassin'), PROFONDEUR.buste, 0), ...tournees(robe.map(({ q, dessous }) => (dessous ? { ...q, traces: dessous.etoffe } : q)), PROFONDEUR.buste, 0), ...tournees(les('buste'), PROFONDEUR.buste, 0),
      ...epaulieres, ...tournees(les('tete'), PROFONDEUR.tete, 0.12 * largeur),
      ...pieces.filter((q) => /^((avant-)?bras|main|arme)-|^bouclier$/.test(q.nom)),
    ],
  };
}
