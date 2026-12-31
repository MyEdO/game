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
/** Une robe : ses demi-largeurs, à étages égaux de la hanche au sol, et son étoffe, qui suit les jambes. */
export interface Robe { largeurs: number[]; traces: TraceDuCorps[] }
/** Un visage : la boîte de chacun de ses yeux, aucun pour qui n'en a pas, et celle de sa bouche. */
export interface Visage { yeux: readonly Boite[]; bouche: Boite | null }
/** Les boîtes où se lit le haut d'un visage de `bouche` : ses yeux, ou sa bouche pour qui n'en a pas. */
export const hautDuVisage = (yeux: readonly Boite[], bouche: Boite): readonly Boite[] => (yeux.length ? yeux : [bouche]);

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
  /** L'arme de sa main droite : le point de son dessin que serre le poing, son angle au repos, ce qui en dépasse au-dessus du poing, et ce qui en descend dessous. */
  arme: { poing: Point; angle: number; auDessus: number; sousLePoing: number; /** Ce que mesure en travers le bout de ce qu'on tient : un fer, une masse ; une pointe est étroite. */ tete: number; /** Les deux bouts de sa corde, du haut vers le bas. */ corde?: readonly [Point, Point]; /** Elle s'épaule. */ crosse?: true; /** Un bâton, qu'on plante devant soi. */ baton?: true; /** Ce qui pend au bout d'une chaîne : où elle tient au manche, son angle au dessin, et sa longueur jusqu'au bout de la boule. */ fleau?: { attache: Point; angle: number; long: number } } | null;
  /** Son visage passe devant ses bras : il porte la tête en avant de ses épaules. */
  voute: boolean;
  /** Le même corps dessiné de trois quarts, tourné vers la droite : ce que montre la vue `profil`. Son arme est du côté de qui
   *  regarde, et `epaules` dit où sont ses bras, celui du fond puis celui de l'arme. */
  deCote?: Corps & { epaules: readonly [Point, Point] };
  epaules?: readonly [Point, Point];
}

/** La hauteur de la hanche du corps étalon, à la mesure de laquelle se règlent les jambes. */
const HANCHE_ETALON = 44;
/** L'écart des points d'un dessin qui plie, à l'étalon. */
const SERRE = 1.8;
const COTES = ['gauche', 'droite'] as const;

/** Les jambes d'un seul dessin (`jambes`), séparées à l'aplomb de l'entrejambe, un pagne au bassin ; d'un bloc, une robe. */
export function jambesSeparees(pieces: readonly Piece[]): Piece[] {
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
    return { nom, ...(parent ? { parent } : {}), pivot, boite, traces: traces.map((t) => ({ ...t, lignes: lignesDe(t.segments, nom === 'robe' ? SERRE * (-pivot[1] / HANCHE_ETALON) : Infinity), large: t.boite[2] / boite[2], haut: t.boite[3] / boite[3], bord: false, raccord: false })) };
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

/** Les étages où se mesure une robe, de la hanche au sol. */
const ETAGES = 8;
/** La jambe que dessinent `traces`, de hanche `hanche`, ses articulations au milieu de son dessin, chaque point serré assez
 *  pour plier. */
function jambeDe(traces: readonly TraceDuCorps[], hanche: Point, { tibia, pied }: { tibia?: Point; pied?: Point } = {}): Jambe {
  const unite = -hanche[1] / HANCHE_ETALON, genouY = hanche[1] * 0.48, chevilleY = hanche[1] * 0.15;
  const pliees = traces.map((t) => ({ ...t, lignes: lignesDe(t.segments, SERRE * unite).filter((l) => l.points.length > 1) }));
  const points = pliees.flatMap((t) => t.lignes.flatMap((l) => l.points));
  const axe = (y: number, pres: number) => {
    const X = points.filter((p) => Math.abs(p[1] - y) < pres * unite).map((p) => p[0]);
    return X.length ? (Math.min(...X) + Math.max(...X)) / 2 : hanche[0];
  };
  const semelle = points.filter((p) => p[1] > -3 * unite).map((p) => p[0]);
  /** Une botte haute ne plie pas : le genou est au-dessus d'elle. */
  const bottes = traces.filter((t) => t.fond && t.boite[1] + t.boite[3] > -3 * unite && t.boite[1] > hanche[1] * 0.62).map((t) => t.boite[1] - 1.6 * unite), auGenou = Math.min(tibia?.[1] ?? genouY, ...bottes);
  return {
    traces: pliees, hanche, genou: tibia && auGenou === tibia[1] ? tibia : [axe(auGenou, 3), auGenou], cheville: pied ?? [axe(chevilleY * 1.7, 2), chevilleY],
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
  const robe = pieces.find((q) => q.nom === 'robe');
  /** Qui est assis ou porté ne marche pas : ses jambes ne touchent pas le sol. */
  if (gauche && droite) return { jambes: Math.max(gauche.sol, droite.sol) > gauche.hanche[1] * 0.3 ? [gauche, droite] : null, robe: robe ? robeDe(robe.traces, robe.pivot[1]) : null };
  const dessous = robe && sousLaRobe(robe);
  if (!dessous) return { jambes: null, robe: null };
  const jambe = jambeDe(dessous.pied, dessous.hanche);
  return { jambes: [jambe, jambe], robe: robeDe(dessous.etoffe, robe.pivot[1]) };
}
/** Les parts de la hauteur de la hanche entre lesquelles s'affine, sous une robe, la jambe qu'un ourlet levé découvre ; rien n'en monte plus haut. */
const [SOUS_LE_GENOU, A_MI_CUISSE] = [0.34, 0.62];
/** `segments`, d'une jambe d'axe `x0`, affinés du genou à mi-cuisse et coupés là. */
const sousLaCuisse = (segments: readonly Segment[], hanche: number, x0: number): Segment[] =>
  lignesDe(segments, 2).filter(({ points }) => points.some(([, y]) => y > A_MI_CUISSE * hanche)).flatMap(({ points, close }) => [...points.map(([x, y], i): Segment => {
    const Y = Math.max(A_MI_CUISSE * hanche, y); return [i ? 'L' : 'M', x0 + (x - x0) * (1 - 0.55 * Math.max(0, Math.min(1, (Y / hanche - SOUS_LE_GENOU) / 0.14))), Y];
  }), ...(close ? [['Z'] as Segment] : [])]);
/** Le rang, dans une pièce `robe`, du premier tracé de l'étoffe qui couvre ses pieds ; -1 pour qui n'en a pas. */
const rangDeLEtoffe = ({ traces, pivot: [x, y] }: { traces: readonly Trace[]; pivot: Point }) => traces.findIndex((t) => t.fond !== undefined && couvre(lignesDe(t.segments), x, y * 0.5));
/** L'étoffe d'une pièce `robe`, sans ses pieds. */
export const etoffeDe = <T extends Trace>(robe: { traces: readonly T[]; pivot: Point }): T[] => robe.traces.slice(Math.max(0, rangDeLEtoffe(robe)));
/** Ce que dessine une pièce `robe` : le pied de droite, l'aplomb de sa hanche, et l'étoffe qui les couvre ; rien pour une robe sans pied. */
export function sousLaRobe<T extends Trace>({ traces, pivot }: { traces: readonly T[]; pivot: Point }): { pied: T[]; hanche: Point; etoffe: T[] } | null {
  const etoffe = rangDeLEtoffe({ traces, pivot });
  const cote = traces.slice(0, Math.max(0, etoffe)).map((t) => duCote(t, 1)), X = cote.flatMap((s) => lignesDe(s, 2)).flatMap((l) => l.points).filter(([, y]) => Math.abs(y / pivot[1] - SOUS_LE_GENOU) < 0.08).map(([x]) => x), axe = X.length ? (Math.min(...X) + Math.max(...X)) / 2 : 0;
  const pied = cote.flatMap((du, i) => { const t = traces[i], segments = sousLaCuisse(du, pivot[1], axe); return segments.length ? [{ ...t, segments, boite: boiteDe(lignesDe(segments).flatMap((l) => l.points)) }] : []; });
  return pied.length ? { pied: pied.some((t) => t.boite[1] < pivot[1] * SOUS_LE_GENOU) ? pied : [tigeDe(pied, pivot[1]), ...pied], hanche: [union(pied.map((t) => t.boite))[0] + 3.2, pivot[1]], etoffe: traces.slice(etoffe) } : null;
}
/** La tige que l'étoffe cache au-dessus d'un `pied` dessiné sans sa jambe, jusqu'à mi-cuisse : un talon levé la découvre. */
function tigeDe<T extends Trace>(pied: readonly T[], hanche: number): T {
  const pleins = pied.filter((t) => t.fond && t.opaciteDuFond === 1), [y0, bottine] = pleins.reduce<[number, T]>((a, t) => (t.boite[1] < a[0] ? [t.boite[1], t] : a), [Infinity, pied[0]]);
  const X = lignesDe(bottine.segments).flatMap((l) => l.points).filter(([, y]) => y < y0 + bottine.boite[3] * 0.4).map(([x]) => x), [g, d] = [Math.min(...X), Math.max(...X)], haut = hanche * A_MI_CUISSE;
  const segments: Segment[] = [['M', g, y0 + 1], ['L', g, haut], ['L', d, haut], ['L', d, y0 + 1], ['Z']];
  return { ...bottine, segments, boite: boiteDe([[g, haut], [d, y0 + 1]]) };
}
function robeDe(traces: TraceDuCorps[], hanche: number): Robe {
  const bord = traces[0].lignes.flatMap((l) => l.points);
  return { traces, largeurs: Array.from({ length: ETAGES + 1 }, (_, i) => Math.max(1, ...bord.filter(([, y]) => Math.abs(y - hanche * (1 - i / ETAGES)) < -hanche / ETAGES).map(([x]) => Math.abs(x)))) };
}

function visageDe(tetes: readonly PieceDuCorps[]): Visage | null {
  const du = (trait: TraitDuVisage) => tetes.flatMap((q) => q.traces).filter((t) => t.visage === trait).flatMap((t) => t.lignes.map((l) => boiteDe(l.points)));
  const yeux: Boite[] = [], [, , large] = tetes.length ? union(tetes.map((q) => q.boite)) : [0, 0, 0];
  for (const b of [...du('oeil'), ...du('pupille')].filter(([, , l]) => l < large * 0.4)) {
    const i = yeux.findIndex(([x, , l]) => b[0] < x + l && x < b[0] + b[2]);
    if (i < 0) yeux.push(b); else yeux[i] = union([yeux[i], b]);
  }
  const bouche = du('bouche');
  return yeux.length || bouche.length ? { yeux, bouche: bouche.length ? union(bouche) : null } : null;
}

/** Ce qui pend au manche de `arme`, s'il en pend quelque chose : au premier point de sa chaîne, ou au milieu de son premier maillon. */
function fleauDe({ traces }: PieceDuCorps): NonNullable<Corps['arme']>['fleau'] {
  const maillon = traces.find((t) => t.arme === 'chaine'), boule = traces.filter((t) => t.arme === 'boule');
  if (!maillon || !boule.length) return undefined;
  const { points, close } = maillon.lignes[0], [mx, my, ml, mh] = maillon.boite, attache: Point = close ? [mx + ml / 2, my + mh / 2] : points[0], [x, y, l, h] = union(boule.map((t) => t.boite));
  const angle = Math.atan2(y + h / 2 - attache[1], x + l / 2 - attache[0]);
  return { attache, angle, long: Math.max(...boule.flatMap((t) => t.lignes.flatMap((q) => q.points)).map(([X, Y]) => (X - attache[0]) * Math.cos(angle) + (Y - attache[1]) * Math.sin(angle))) };
}

/** L'arme que dessine `arme`, tenue en `poing`. Son angle est celui du manche qui dépasse sous le poing, son bout pris en son milieu :
 *  un fer large tromperait. Sans manche dessous, il va du poing à son point le plus lointain, vers le haut d'abord ; celui d'un arc est
 *  l'angle de sa corde, celui d'une arme de poing l'angle de son canon. */
function armeDe(arme: PieceDuCorps | undefined): Corps['arme'] {
  if (!arme) return null;
  const poing = arme.pivot;
  const corde = arme.traces.find((t) => t.arme === 'corde')?.lignes[0].points;
  if (corde) {
    const [[x1, y1], [x2, y2]] = corde[0][1] < corde[1][1] ? corde : [corde[1], corde[0]];
    return { poing, angle: Math.atan2(x1 - x2, y2 - y1), auDessus: Math.hypot(x1 - poing[0], y1 - poing[1]), sousLePoing: Math.hypot(x2 - poing[0], y2 - poing[1]), tete: 0, corde: [[x1, y1], [x2, y2]] };
  }
  const [hx, hy] = poing, points = arme.traces.filter((t) => t.arme !== 'chaine' && t.arme !== 'boule').flatMap((t) => t.lignes.flatMap((l) => l.points)), fleau = fleauDe(arme);
  const loin = points.reduce((a, p) => { const d = Math.hypot(p[0] - hx, p[1] - hy) * (p[1] < hy ? 1.6 : 1); return d > a.d ? { d, p } : a; }, { d: 0, p: poing }).p;
  const versLeFer = Math.atan2(loin[0] - hx, hy - loin[1]), dessous = (angle: number) => points.map(([x, y]) => (y - hy) * Math.cos(angle) - (x - hx) * Math.sin(angle)), bas = dessous(versLeFer), bout = Math.max(0, ...bas);
  const pied = points.filter((_, i) => bas[i] > bout - 3), milieu = [0, 1].map((k) => { const v = pied.map((p) => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; });
  const canon = arme.traces.find((t) => t.arme === 'canon')?.lignes[0].points.map((p, i, tous): Point => { const [X, Y] = tous[(i + 1) % tous.length]; return [X - p[0], Y - p[1]]; }).reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
  const sens = canon && Math.sign(canon[0] * (loin[0] - hx) + canon[1] * (loin[1] - hy));
  const angle = canon ? Math.atan2(sens! * canon[0], -sens! * canon[1]) : bout < 5 ? versLeFer : Math.atan2(hx - milieu[0], milieu[1] - hy);
  const auDessus = Math.hypot(loin[0] - hx, loin[1] - hy), enTravers = arme.traces.filter((t) => t.arme !== 'chaine').flatMap((t) => t.lignes.flatMap((l) => l.points)).filter(([x, y]) => (x - hx) * Math.sin(angle) - (y - hy) * Math.cos(angle) > 0.6 * auDessus).map(([x, y]) => (x - hx) * Math.cos(angle) + (y - hy) * Math.sin(angle));
  return { poing, angle, auDessus, sousLePoing: Math.max(0, ...dessous(angle)), tete: enTravers.length ? Math.max(...enTravers) - Math.min(...enTravers) : 0, ...(arme.traces.some((t) => t.arme === 'crosse') ? { crosse: true } : {}), ...(fleau ? { fleau } : {}) };
}

/** Le corps que dessinent `lues`. */
export function corpsDe(lues: readonly Piece[]): Corps {
  /** Une troupe sur un seul socle bouge d'un bloc, ses membres dans l'ordre de leur dessin. */
  const troupe = lues.some((q) => q.nom === 'buste-2');
  const pieces = piecesDuCorps(troupe ? lues.map((q, i) => ({ nom: `membre-${i}`, pivot: q.pivot, traces: q.traces })) : jambesSeparees(lues)), la = (nom: string) => pieces.find((q) => q.nom === nom);
  const buste = la('buste') ?? pieces[0], bras = brasDe(pieces), visage = visageDe(pieces.filter((q) => q.nom === 'tete')), oeil = visage?.yeux[0];
  const epaule = bras?.[0].epaule[1] ?? 0;
  return {
    pieces, bras, visage, ...jambesDe(pieces), hanche: buste.pivot[1], largeur: buste.boite[2], arme: bras && armeDe(la('arme-droite')),
    voute: !!oeil && !!bras && epaule - oeil[1] - oeil[3] < -epaule * (buste.boite[2] > 41 ? 1 / 6 : 0.146),
  };
}
