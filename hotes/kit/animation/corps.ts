/**
 * LE CORPS D'UNE FIGURINE : ses pièces lues (`piecesDuDessin`), et ce qui les fait bouger, mesuré sur le dessin lui-même —
 * les os de ses bras, ses deux jambes, l'étoffe de sa robe, ses yeux et sa bouche. MyEdO/game#7981
 */
import type { Piece, Trace, TraitDuVisage } from './dessin';
import { boiteDe, couvre, lignesDe, union, type Boite, type Ligne, type Point, type Segment } from './trace';

/** Un tracé d'un corps : ses points, et sa part de la boîte de sa pièce. */
export interface TraceDuCorps extends Trace {
  lignes: Ligne[];
  large: number;
  haut: number;
  /** Il porte la lumière de la scène sur son bord : le plus grand aplat de sa pièce. */
  bord: boolean;
  /** Il couvre l'emmanchure d'un bras au repos, et s'efface dès que le bras bouge. */
  raccord: boolean;
}
export interface PieceDuCorps { nom: string; parent?: string; pivot: Point; boite: Boite; traces: TraceDuCorps[] }

/** Un bras : ses trois points au repos, la longueur et l'angle de ses deux os. */
export interface Bras { epaule: Point; coude: Point; poignet: Point; longueurs: readonly [haut: number, bas: number]; angles: readonly [haut: number, bas: number] }
/** Une jambe : ses trois articulations, les deux bouts de sa semelle, son sol, et l'unité de sa taille. */
export interface Jambe { traces: TraceDuCorps[]; hanche: Point; genou: Point; cheville: Point; semelle: readonly [talon: number, pointe: number]; sol: number; unite: number }
/** Une robe : la demi-largeur de son ourlet et son étoffe, qui suit la foulée des jambes. */
export interface Robe { demi: number; traces: TraceDuCorps[] }
/** Un visage : la boîte de chacun de ses yeux, et celle de sa bouche. */
export interface Visage { yeux: readonly Boite[]; bouche: Boite | null }

export interface Corps {
  /** Ses pièces, de dessous à dessus. */
  pieces: readonly PieceDuCorps[];
  /** L'ordonnée de sa hanche, autour de laquelle son buste penche. */
  hanche: number;
  largeur: number;
  /** Ses bras, à gauche puis à droite de l'écran ; `null` pour un corps qui n'en articule pas deux. */
  bras: readonly [Bras, Bras] | null;
  /** Ses jambes, à gauche puis à droite de l'écran ; la même deux fois sous une robe. */
  jambes: readonly [Jambe, Jambe] | null;
  robe: Robe | null;
  visage: Visage | null;
  /** L'arme de sa main droite : son angle au repos, ce qui en dépasse au-dessus du poing, et ce qui en descend dessous. */
  arme: { angle: number; auDessus: number; sousLePoing: number } | null;
  /** Son visage passe devant ses bras : il porte la tête en avant de ses épaules. */
  voute: boolean;
  /** Le même corps dessiné de trois quarts, tourné vers la droite : ce que montre la vue `profil`. Son arme est du côté de qui
   *  regarde, et `epaules` dit où sont ses bras, celui du fond puis celui de l'arme. */
  deCote?: Corps & { epaules: readonly [Point, Point] };
  epaules?: readonly [Point, Point];
}

/** La hauteur de la hanche du corps étalon, à la mesure de laquelle se règlent les jambes. */
const HANCHE_ETALON = 44;
const COTES = ['gauche', 'droite'] as const;

/** Les jambes d'un seul dessin (`jambes`), séparées à l'aplomb de l'entrejambe, un pagne au bassin ; d'un bloc, une robe. */
function jambesSeparees(pieces: readonly Piece[]): Piece[] {
  return pieces.flatMap((piece) => {
    if (piece.nom !== 'jambes') return [piece];
    const h = -piece.pivot[1], pleine = (t: Trace, y: number) => !!t.fond && couvre(lignesDe(t.segments), 0, y * -h);
    if (piece.traces.some((t) => pleine(t, 0.3))) return [{ ...piece, nom: 'robe' }];
    let ceint = false;
    const [membres, bassin]: [Trace[], Trace[]] = [[], []];
    for (const t of piece.traces) {
      const [x, y, l, haut] = t.boite, court = y + haut < -0.3 * h;
      ceint ||= court && x < -3 && x + l > 3 && pleine(t, 0.8);
      (ceint && court ? bassin : membres).push(t);
    }
    const jambe = (cote: -1 | 1): Piece => ({
      nom: `jambe-${COTES[cote < 0 ? 0 : 1]}`, pivot: [cote * 0.13 * h, piece.pivot[1]],
      traces: membres.flatMap((t) => { const segments = duCote(t, cote); return segments.length ? [{ ...t, segments }] : []; }),
    });
    return [jambe(-1), jambe(1), ...(bassin.length ? [{ ...piece, nom: 'bassin', traces: bassin }] : [])];
  });
}

/** Les sous-tracés de `t` qui descendent du côté `cote` de l'axe ; celui qui le traverse y est coupé. */
function duCote(t: Trace, cote: -1 | 1): Segment[] {
  const sous: Segment[][] = [];
  for (const s of t.segments) (s[0] === 'M' ? (sous[sous.length] = []) : sous[sous.length - 1]).push(s);
  return sous.flatMap((s) => {
    const [x, , l] = boiteDe(lignesDe(s).flatMap((q) => q.points)), [dedans, dehors] = cote < 0 ? [x < -0.5, x + l > 0.5] : [x + l > 0.5, x < -0.5];
    return !dedans ? [] : dehors ? lignesDe(s).flatMap((q) => auCote(q, cote)) : s;
  });
}
/** Les segments de `ligne`, ses points serrés à l'aplomb de l'axe quand elle le traverse, pour la jambe du côté `cote`. */
function auCote({ points, close }: Ligne, cote: -1 | 1): Segment[] {
  const dehors = ([x]: Point) => x * cote < 0, n = points.length;
  const garde = points.filter((p, i) => !dehors(p) || !dehors(points[(i + 1) % n]) || !dehors(points[(i + n - 1) % n]));
  return [...garde.map(([x, y], i): Segment => [i ? 'L' : 'M', dehors([x, y]) ? 0 : x, y]), ...(close ? [['Z'] as Segment] : [])];
}

const plusGrandAplat = (traces: readonly TraceDuCorps[]) =>
  traces.filter((t) => t.fond && t.opaciteDuFond === 1 && t.large > 0.5 && t.haut > 0.4).sort((a, b) => b.boite[2] * b.boite[3] - a.boite[2] * a.boite[3])[0];

function piecesDuCorps(pieces: readonly Piece[]): PieceDuCorps[] {
  const boites = new Map<string, Boite>();
  for (const { nom, traces } of pieces) boites.set(nom, union([...(boites.has(nom) ? [boites.get(nom)!] : []), ...traces.map((t) => t.boite)]));
  const lues = pieces.map(({ nom, parent, pivot, traces }): PieceDuCorps => {
    const boite = boites.get(nom)!;
    return { nom, ...(parent ? { parent } : {}), pivot, boite, traces: traces.map((t) => ({ ...t, lignes: lignesDe(t.segments), large: t.boite[2] / boite[2], haut: t.boite[3] / boite[3], bord: false, raccord: false })) };
  });
  for (const nom of boites.keys()) {
    const les = lues.filter((q) => q.nom === nom), aplat = plusGrandAplat(les.flatMap((q) => q.traces));
    if (aplat) aplat.bord = true;
    if (/^bras-/.test(nom) && les.length > 3) for (const t of les[les.length - 1].traces) t.raccord = true;
  }
  return lues;
}

function brasDe(pieces: readonly PieceDuCorps[]): Corps['bras'] {
  const lus = COTES.map((cote): Bras | null => {
    const [haut, bas, main] = ['bras', 'avant-bras', 'main'].map((nom) => pieces.find((q) => q.nom === `${nom}-${cote}`)?.pivot);
    if (!haut || !bas || !main) return null;
    const os = (a: Point, b: Point) => [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.atan2(b[1] - a[1], b[0] - a[0])];
    const [[l1, a1], [l2, a2]] = [os(haut, bas), os(bas, main)];
    return { epaule: haut, coude: bas, poignet: main, longueurs: [l1, l2], angles: [a1, a2] };
  });
  return lus[0] && lus[1] ? [lus[0], lus[1]] : null;
}

/** La jambe que dessinent `traces`, de hanche `hanche`, ses articulations au milieu de son dessin, chaque point serré assez
 *  pour plier. */
function jambeDe(traces: readonly TraceDuCorps[], hanche: Point, { tibia, pied }: { tibia?: Point; pied?: Point } = {}): Jambe {
  const unite = -hanche[1] / HANCHE_ETALON, genouY = hanche[1] * 0.48, chevilleY = hanche[1] * 0.15;
  const pliees = traces.map((t) => ({ ...t, lignes: lignesDe(t.segments, 1.8 * unite).filter((l) => l.points.length > 1) }));
  const points = pliees.flatMap((t) => t.lignes.flatMap((l) => l.points));
  const axe = (y: number, pres: number) => {
    const X = points.filter((p) => Math.abs(p[1] - y) < pres * unite).map((p) => p[0]);
    return X.length ? (Math.min(...X) + Math.max(...X)) / 2 : hanche[0];
  };
  const semelle = points.filter((p) => p[1] > -3 * unite).map((p) => p[0]);
  return {
    traces: pliees, hanche, genou: tibia ?? [axe(genouY, 3), genouY], cheville: pied ?? [axe(chevilleY * 1.7, 2), chevilleY],
    semelle: semelle.length ? [Math.min(...semelle), Math.max(...semelle)] : [hanche[0], hanche[0]], sol: Math.max(...points.map((p) => p[1])), unite,
  };
}

const SEGMENTS_DE_JAMBE = ['jambe', 'tibia', 'pied'] as const;
/** Vrai du nom d'une pièce que dessine une jambe entière (`Corps.jambes`). */
export const estUneJambe = (nom: string): boolean => /^(jambe|tibia|pied)-/.test(nom);
/** Les jambes d'un corps, et sa robe : les pieds dessinés sous l'étoffe y sont ceux d'une seule jambe, jouée deux fois. */
function jambesDe(pieces: readonly PieceDuCorps[]): Pick<Corps, 'jambes' | 'robe'> {
  const [gauche, droite] = COTES.map((cote) => {
    const [cuisse, tibia, pied] = SEGMENTS_DE_JAMBE.map((nom) => pieces.filter((q) => q.nom === `${nom}-${cote}`));
    const traces = pieces.filter((q) => estUneJambe(q.nom) && q.nom.endsWith(cote)).flatMap((q) => q.traces);
    return cuisse.length && traces.length ? jambeDe(traces, cuisse[0].pivot, { tibia: tibia[0]?.pivot, pied: pied[0]?.pivot }) : null;
  });
  if (gauche && droite) return { jambes: [gauche, droite], robe: null };
  const robe = pieces.find((q) => q.nom === 'robe'), etoffe = robe?.traces.findIndex((t, i) => i > 0 && t.fond !== undefined && couvre(t.lignes, 0, robe.pivot[1] * 0.5)) ?? -1;
  if (!robe || etoffe < 1) return { jambes: null, robe: null };
  const pieds = robe.traces.slice(0, etoffe).flatMap((t) => {
    const lignes = t.lignes.filter((l) => { const [x, , l2] = boiteDe(l.points); return x + l2 / 2 > 0; });
    return lignes.length ? [{ ...t, segments: duCote(t, 1) }] : [];
  });
  if (!pieds.length) return { jambes: null, robe: null };
  const jambe = jambeDe(pieds, [union(pieds.map((t) => boiteDe(lignesDe(t.segments).flatMap((l) => l.points))))[0] + 3.2, robe.pivot[1]]);
  return { jambes: [jambe, jambe], robe: { demi: robe.traces[etoffe].boite[2] / 2, traces: robe.traces.slice(etoffe) } };
}

function visageDe(tete: PieceDuCorps | undefined): Visage | null {
  const du = (trait: TraitDuVisage) => (tete?.traces ?? []).filter((t) => t.visage === trait).map((t) => t.boite);
  const yeux: Boite[] = [];
  for (const b of [...du('oeil'), ...du('pupille')].filter(([, , l]) => l < tete!.boite[2] * 0.4)) {
    const i = yeux.findIndex(([x, , l]) => b[0] < x + l && x < b[0] + b[2]);
    if (i < 0) yeux.push(b); else yeux[i] = union([yeux[i], b]);
  }
  return yeux.length ? { yeux, bouche: du('bouche').length ? union(du('bouche')) : null } : null;
}

/** L'arme que dessine `arme`, tenue en `poing`. Son angle est celui du manche qui dépasse sous le poing, son bout pris en son milieu :
 *  un fer large tromperait. Sans manche dessous, il va du poing à son point le plus lointain, vers le haut d'abord. */
function armeDe(arme: PieceDuCorps | undefined, poing: Point | undefined): Corps['arme'] {
  if (!arme || !poing) return null;
  const [hx, hy] = poing, points = arme.traces.flatMap((t) => t.lignes.flatMap((l) => l.points));
  const loin = points.reduce((a, p) => { const d = Math.hypot(p[0] - hx, p[1] - hy) * (p[1] < hy ? 1.6 : 1); return d > a.d ? { d, p } : a; }, { d: 0, p: poing }).p;
  const versLeFer = Math.atan2(loin[0] - hx, hy - loin[1]), dessous = (angle: number) => points.map(([x, y]) => (y - hy) * Math.cos(angle) - (x - hx) * Math.sin(angle)), bas = dessous(versLeFer), bout = Math.max(0, ...bas);
  const pied = points.filter((_, i) => bas[i] > bout - 3), milieu = [0, 1].map((k) => { const v = pied.map((p) => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; });
  const angle = bout < 5 ? versLeFer : Math.atan2(hx - milieu[0], milieu[1] - hy);
  return { angle, auDessus: Math.hypot(loin[0] - hx, loin[1] - hy), sousLePoing: Math.max(0, ...dessous(angle)) };
}

/** Le corps que dessinent `lues`. */
export function corpsDe(lues: readonly Piece[]): Corps {
  const pieces = piecesDuCorps(jambesSeparees(lues)), la = (nom: string) => pieces.find((q) => q.nom === nom);
  const buste = la('buste') ?? pieces[0], bras = brasDe(pieces), visage = visageDe(la('tete')), oeil = visage?.yeux[0];
  const epaule = bras?.[0].epaule[1] ?? 0;
  return {
    pieces, bras, visage, ...jambesDe(pieces), hanche: buste.pivot[1], largeur: buste.boite[2], arme: armeDe(la('arme-droite'), bras?.[1].poignet),
    voute: !!oeil && !!bras && oeil[1] + oeil[3] + (5 * -epaule) / 60 > epaule - (5 * -epaule) / 60,
  };
}
