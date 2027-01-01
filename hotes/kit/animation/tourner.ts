/**
 * UN CORPS DE TROIS QUARTS PRÊT À JOUER : la figurine que l'hôte a tournée vers la droite, ses jambes mises d'aplomb pour marcher, les pans de son
 * manteau et ses épaulières à part ; ses bras, ses armes et son carquois restent ceux de sa face, que le studio pose et anime. MyEdO/game#7981
 */
import { etoffeDe, jambesSeparees, sousLaRobe } from './corps';
import type { Piece, Trace } from './dessin';
import { boiteDe, lignesDe, simplifies, type Point, type Segment } from './trace';

/** Le milieu de ce que `traces` couvrent, à chaque hauteur. */
function milieuDe(traces: readonly Trace[]): (y: number) => number {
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
  return (y) => {
    const r = Math.max(0, Math.min(rangs.length - 1, (y - haut) / PAS)), [a, b] = [rangs[Math.floor(r)], rangs[Math.ceil(r)]], k = r % 1;
    const [g, d] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    return (g + d) / 2;
  };
}

/** Chaque point de `segments` passé par `ou`, ses traits droits coupés pour suivre la courbure. */
function deplaces(segments: readonly Segment[], ou: (p: Point) => Point): Segment[] {
  return lignesDe(segments, 3).flatMap(({ points, close }) => [...points.map((p, i): Segment => [i ? 'L' : 'M', ...ou(p)]), ...(close ? [['Z'] as Segment] : [])]);
}
type Bord = 'droite' | 'gauche' | 'col';
/** Les tracés de `segments` dont le milieu est à droite de l'axe, ou à sa gauche ; un `col` couvre les deux épaules. */
function duCote(segments: readonly Segment[], bord: Bord): Segment[] {
  const traces: Segment[][] = [];
  for (const s of segments) if (s[0] === 'M') traces.push([s]); else traces[traces.length - 1].push(s);
  return traces.filter((s) => { const [x, , l] = boiteDe(lignesDe(s).flatMap((q) => q.points)); return bord === (x < -l / 4 && x > (-3 * l) / 4 ? 'col' : x + l / 2 > 0 ? 'droite' : 'gauche'); }).flat();
}
const refait = (t: Trace, segments: readonly Segment[]): Trace => ({ ...t, segments, boite: boiteDe(lignesDe(segments).flatMap((l) => l.points)) });
/** La jambe `les`, d'aplomb sous sa hanche : dessinée écartée, son genou et sa cheville reviennent sous elle, et son pied avec eux. */
function dAplomb(les: readonly Piece[]): Piece[] {
  if (!les.some((q) => q.traces.length)) return [];
  const [hx, hy] = les[0].pivot, milieu = milieuDe(les.flatMap((q) => q.traces)), de = (nom: string) => les.find((q) => q.nom.startsWith(nom))?.pivot;
  const [gx, gy] = de('tibia') ?? [milieu(hy * GENOU), hy * GENOU], [cx, cy] = de('pied') ?? [milieu(hy * CHEVILLE), hy * CHEVILLE];
  const axe = (y: number) => (y < gy ? hx + (gx - hx) * Math.max(0, (y - hy) / (gy - hy)) : y < cy ? gx + ((cx - gx) * (y - gy)) / (cy - gy) : cx);
  const ou = ([x, y]: Point): Point => [x - axe(y), y];
  return les.map((q) => ({ ...q, pivot: ou(q.pivot), traces: q.traces.map((t) => refait(t, deplaces(t.segments, ou))) }));
}
/** Où sont le genou et le dessus du pied d'une jambe d'un seul tenant, en part de la hauteur de sa hanche. */
const GENOU = 0.48, CHEVILLE = 0.26;

/** De combien un tracé tourné, coupé en courbes très courtes, peut s'écarter de son dessin. */
const FINESSE = 0.05;
/** Ce que le studio pose et anime à part. */
const A_PART = /^((avant-)?bras|main|arme)-|^(bouclier|carquois)$/;
/** Les pièces à jouer du corps que l'hôte a dessiné de face (`deFace`) et tourné (`tournee`), de dessous à dessus, et ses épaules, celle du fond puis celle de l'arme ; `null` s'il n'a ni buste, ni bras, ni tête. */
export function tourner(deFace: readonly Piece[], tournee: readonly Piece[]): { pieces: Piece[]; epaules: readonly [Point, Point] } | null {
  const pieces = jambesSeparees(tournee.filter((q) => /^bras-/.test(q.nom) || !A_PART.test(q.nom)).map((q) => ({ ...q, traces: q.traces.map((t) => refait(t, simplifies(t.segments, FINESSE))) }))), les = (...noms: string[]) => pieces.filter((q) => noms.includes(q.nom)), [gauche] = les('bras-gauche'), [droite] = les('bras-droite');
  if (!les('buste').length || !gauche || !droite || !les('tete').length) return null;
  const epaules: [Point, Point] = [droite.pivot, gauche.pivot];
  const dessous = jambesSeparees(deFace).filter((q) => q.nom === 'robe').map(sousLaRobe);
  const jambe = dAplomb([...les('jambe-droite', 'tibia-droite', 'pied-droite').map((q) => ({ ...q, traces: q.traces.filter((t) => !t.pan) })), ...dessous.flatMap((d) => (d ? [{ nom: 'jambe-droite', pivot: d.hanche, traces: d.pied }] : []))]);
  const jambes = (['gauche', 'droite'] as const).flatMap((cote) => jambe.map((q) => ({ ...q, nom: q.nom.replace('droite', cote) })));
  /** Les pans d'un manteau ouvert, celui du fond puis celui de devant. */
  const pans = ([['pan-fond', 'jambe-droite'], ['pan', 'jambe-gauche']] as const).flatMap(([nom, jambe]) => les(jambe).map((q) => ({ ...q, nom, traces: q.traces.filter((t) => t.pan) })).filter((q) => q.traces.length));
  const epaulieres = les('epaules').flatMap((q) => ([['gauche', 'epaules', gauche.pivot], ['droite', 'epaule-fond', droite.pivot], ['col', 'buste', q.pivot]] as const).flatMap(([bord, nom, pivot]) => {
    const traces = q.traces.flatMap((t) => { const segments = duCote(t.segments, bord); return segments.length ? [refait(t, segments)] : []; });
    return traces.length ? [{ ...q, nom, pivot, traces }] : [];
  }));
  return { epaules, pieces: [...les('dos'), ...jambes, ...pans, ...les('bassin'), ...les('robe').map((q) => ({ ...q, traces: etoffeDe(q) })), ...les('buste'), ...epaulieres, ...les('tete'), ...deFace.filter((q) => A_PART.test(q.nom))] };
}
