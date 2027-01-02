/** La découpe d'un niveau en pièces selon le train de vie de ses habitants : ses cloisons, leurs portes et leurs marches. PUR. MyEdO/game#7949 */
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { aireOrientee, carreDeLaDistanceAuSegment, carreDeLEcart, cordesDuContour, coupeSelonLEcart, dansLeContour } from '../../../geometry/contour';
import { auMillieme } from '../../../lib/auMillieme';
import { hash32, seedStream } from '../../../lib/hash';
import type { Vitre } from '../bati/vitres';
import { CONTREMARCHE_M, ENJAMBEE_M, RAYON_DE_L_OEIL_M } from '../relief';
import { METIERS } from './metiers';
import { cotesDe, passagesDuPlan, type PlancherDuPlan, type PlanDuBatiment, type Point } from './plan';
import { type Tenue, trainDuBati, type TrainDeVie, type TrainDeVieId, TRAINS_DE_VIE } from './trainsDeVie';

export type Piece = NonNullable<Batiment['pieces']>[number];
type Passage = NonNullable<Batiment['passages']>[number];
type Limite = NonNullable<Batiment['limites']>[number];
type Local = NonNullable<Batiment['locaux']>[number];

/** Ce qu'un train de vie fait d'un niveau : l'aire (m²) où tend une pièce, la part des pièces au plancher relevé, celle des cloisons de planches et celle des baies sans porte. */
export interface Decoupe { aire: number; relevees: number; planches: number; sansPorte: number }
export const DECOUPES: Record<TrainDeVieId, Decoupe> = {
  misere: { aire: 9, relevees: 0.75, planches: 0.45, sansPorte: 0.3 }, modeste: { aire: 15, relevees: 0.15, planches: 0.25, sansPorte: 0.15 }, aise: { aire: 24, relevees: 0, planches: 0, sansPorte: 0.05 },
  garde: { aire: 26, relevees: 0, planches: 0.2, sansPorte: 0.1 }, bureau: { aire: 22, relevees: 0, planches: 0, sansPorte: 0.05 }, remise: { aire: 60, relevees: 0, planches: 1, sansPorte: 0.4 }, ecurie: { aire: 60, relevees: 0, planches: 1, sansPorte: 0.4 },
  dispensaire: { aire: 30, relevees: 0, planches: 0, sansPorte: 0.05 }, musee: { aire: 40, relevees: 0, planches: 0, sansPorte: 0.6 }, grenier: { aire: 60, relevees: 0, planches: 1, sansPorte: 0.4 },
  nain: { aire: 18, relevees: 0, planches: 0, sansPorte: 0.3 }, atelierNain: { aire: 34, relevees: 0, planches: 0, sansPorte: 0.3 },
};
/** La plus petite pièce (m²), et son plus petit côté (m). */
const AIRE_MINIMALE_M2 = 4.5, COTE_MINIMAL_M = 1.7;
/** Le vide (m) gardé entre une cloison et une volée, un bout de volée ou une porte, une fenêtre. */
const JEUX_M = { volee: 0.2, seuil: 0.62, porte: 0.85, vitre: 0.14 };
export const PORTE = { largeurM: 0.85, hauteurM: 1.95 }, PLANCHES_M = 0.07, GIRON_M = 0.27, LARGEUR_DES_MARCHES_M = [0.8, 0.5];
/** La plus haute marche (m) d'un seuil. */
export const SEUIL_M = ENJAMBEE_M - 0.03;
export const COUPES_ESSAYEES = 24;
/** La maille (m) où un corps se cherche un chemin dans une pièce, et la portée (m) dont un seuil l'y rejoint, ce qu'il garde (m) d'un escalier ou d'un conduit, et la place (m) devant une porte. */
const MAILLE_M = 0.2, PORTEE_D_UN_SEUIL_M = 0.45, LONG_D_UN_PLEIN_M = 0.28, DEVANT_UNE_PORTE_M = 0.6;

export const auReleve = (contour: readonly Point[]) => contour.map(({ x, y }) => ({ x: auMillieme(x), z: auMillieme(y) }));
export const aire = (contour: readonly Point[]) => Math.abs(aireOrientee(contour));
export const entre = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const long = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
/** L'étendue (m) de `contour` le long de `u`, et la plus petite largeur où il tient. */
const etendueSelon = (contour: readonly Point[], u: Point) => { const v = contour.map((p) => p.x * u.x + p.y * u.y); return Math.max(...v) - Math.min(...v); };
const largeurDe = (contour: readonly Point[]) => Math.min(...cotesDe(contour).filter(({ a, b }) => long(a, b) > 0.05).map(({ a, b }) => etendueSelon(contour, { x: (a.y - b.y) / long(a, b), y: (b.x - a.x) / long(a, b) })));

/** Un morceau d'un niveau, et ce qu'il porte de fixe : le bout d'une volée, une porte du dehors ; `commune`, la cage d'une maison partagée, et `local`, le logement où il est. */
export interface Morceau { contour: Point[]; fixe: boolean; releveM: number; commune?: true; local?: Local; voisins: { vers: Morceau; porte?: Point; marches?: Marches }[] }
export interface Gene { volees: Point[][]; seuils: Point[]; /** Les portes du dehors plus hautes que l'étage, et de combien. */ hautes: { p: Point; h: number }[]; /** Les autres portes du dehors et bouts de volée. */ basses: { p: Point; h: 0 }[]; /** Où l'on se tient devant elles. */ abords: Point[]; vitres: { a: Point; b: Point }[]; pleins: Point[][] }

/** Sous cet écart (m), deux sommets d'une pièce sont le même coin. */
const MEME_COIN_M = 0.02;
/** La coupe de `contour` par la droite qui passe en `p` le long de `v` : ses deux parts, la première à gauche, et la corde qui les sépare. */
export function couper(contour: readonly Point[], p: Point, v: Point) {
  const loin = 200, [corde, autre] = cordesDuContour(contour, { x: p.x - v.x * loin, y: p.y - v.y * loin }, { x: p.x + v.x * loin, y: p.y + v.y * loin });
  if (!corde || autre) return;
  const au = (t: number): Point => ({ x: p.x + v.x * loin * (2 * t - 1), y: p.y + v.y * loin * (2 * t - 1) });
  const parts = coupeSelonLEcart(contour, contour.map((q) => (q.y - p.y) * v.x - (q.x - p.x) * v.y)).map((part) => part.filter((q, i) => long(q, part[(i + 1) % part.length]) > MEME_COIN_M));
  return parts.every((q) => q.length >= 3) ? { parts: parts as [Point[], Point[]], a: au(corde[0]), b: au(corde[1]) } : undefined;
}

/** Ce qu'une cloison du niveau `c` évite. */
export function geneDe(c: PlancherDuPlan, plan: PlanDuBatiment, { conduits = [], vitres = [] }: { conduits?: readonly { contour: readonly Point[]; bas: number; haut: number }[]; vitres?: readonly Vitre[] }): Gene {
  const ici = (bas: number, haut: number) => bas < c.plafond - 0.05 && haut > c.sol + 0.05;
  const hautes = c.parois.flatMap(({ a, b, baies }) => baies.filter((o) => o.balcon && o.bas > 0).map((o) => ({ p: entre(a, b, (o.debut + o.fin) / 2 / long(a, b)), h: o.bas })));
  const basses = passagesDuPlan(plan, 0.3).filter(({ chaine }) => !hautes.some(({ p }) => chaine.some((q) => long(p, q) < 0.4))).flatMap(({ chaine, cotes }) => chaine.filter((p, i) => Math.abs(cotes[i] - c.sol) < 0.1 && dansLeContour(p, c.contour)).map((p) => ({ p, h: 0 as const })));
  const tenus = passagesDuPlan(plan, DEVANT_UNE_PORTE_M).flatMap(({ chaine, cotes }) => [chaine[0], chaine[chaine.length - 1]].filter((p, i) => Math.abs(cotes[i && cotes.length - 1] - c.sol) < 0.1 && dansLeContour(p, c.contour)));
  const abords = basses.map(({ p }) => tenus.reduce((s, q) => (long(p, q) < long(p, s) ? q : s), tenus[0] ?? p)).filter((q, i, l) => long(q, basses[i].p) < 0.6 && l.indexOf(q) === i);
  return {
    hautes, basses, abords, volees: [...plan.volees.filter((v) => ici(v.bas, v.haut)).flatMap((v) => v.troncons.map((t) => t.contour)), ...c.trous],
    seuils: [...hautes, ...basses].map(({ p }) => p),
    vitres: vitres.filter((v) => ici(v.bas, v.haut)), pleins: conduits.filter((o) => ici(o.bas, o.haut)).map((o) => [...o.contour]),
  };
}

/** Va-t-on de chaque point de `seuils` à tous les autres dans la pièce `contour`, entre ses `pleins` ? */
function seTraverse(contour: readonly Point[], pleins: readonly (readonly Point[])[], seuils: readonly Point[]): boolean {
  if (!seuils.length) return true;
  const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), large = Math.ceil((Math.max(...xs) - x0) / MAILLE_M) + 1, haut = Math.ceil((Math.max(...ys) - y0) / MAILLE_M) + 1;
  const murs = cotesDe(contour), bords = pleins.map((o) => cotesDe(o)), pres = (cotes: typeof murs, p: Point, m = RAYON_DE_L_OEIL_M) => cotes.some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < m ** 2);
  const libres = new Map<number, boolean>(), libre = (k: number) => {
    const connu = libres.get(k);
    if (connu !== undefined) return connu;
    const p = { x: x0 + k % large * MAILLE_M, y: y0 + Math.floor(k / large) * MAILLE_M }, oui = dansLeContour(p, contour) && !pres(murs, p) && !pleins.some((o, i) => pres(bords[i], p, LONG_D_UN_PLEIN_M) || dansLeContour(p, o));
    libres.set(k, oui);
    return oui;
  };
  const autour = ({ x, y }: Point) => {
    const r = Math.ceil(PORTEE_D_UN_SEUIL_M / MAILLE_M), i = Math.round((x - x0) / MAILLE_M), j = Math.round((y - y0) / MAILLE_M), siens: { k: number; d: number }[] = [];
    for (let u = Math.max(0, i - r); u <= Math.min(large - 1, i + r); u++) for (let v = Math.max(0, j - r); v <= Math.min(haut - 1, j + r); v++) {
      const d = Math.hypot(x0 + u * MAILLE_M - x, y0 + v * MAILLE_M - y);
      if (d < PORTEE_D_UN_SEUIL_M && libre(v * large + u)) siens.push({ k: v * large + u, d });
    }
    return siens.sort((p, q) => p.d - q.d)[0]?.k;
  };
  const places = seuils.flatMap((s) => autour(s) ?? []);
  if (places.length < seuils.length) return false;
  const vus = new Set([places[0]]), manquent = new Set(places), file = [places[0]];
  while (file.length) {
    const k = file.pop()!, i = k % large;
    manquent.delete(k);
    if (!manquent.size) return true;
    for (const n of [i ? k - 1 : -1, i < large - 1 ? k + 1 : -1, k - large, k + large]) if (n >= 0 && n < large * haut && !vus.has(n) && libre(n)) { vus.add(n); file.push(n); }
  }
  return false;
}

/** Juge les coupes d'un niveau selon ce que ses cloisons évitent : de la coupe `essai` par une droite le long de `v`, ses parts et sa porte, tirée par `de`, si chaque part, entre ses `portes` déjà percées, reste une pièce où l'on passe. */
function jugeDesCoupes({ volees, seuils, abords, vitres, pleins }: Gene, de: () => number) {
  const cloisonDegagee = (p: Point, q: Point, portes: readonly Point[]) => {
    const longe = (contour: readonly Point[], m: number) => cotesDe(contour).some((s) => carreDeLEcart(s, { a: p, b: q }) < m ** 2) || dansLeContour(entre(p, q, 0.5), contour);
    return !volees.some((v) => longe(v, JEUX_M.volee)) && !pleins.some((v) => longe(v, 0.05)) && !seuils.some((s) => carreDeLaDistanceAuSegment(s, p, q) < JEUX_M.seuil ** 2) && !portes.some((s) => carreDeLaDistanceAuSegment(s, p, q) < JEUX_M.porte ** 2)
      && !vitres.some((v) => [p, q].some((s) => carreDeLaDistanceAuSegment(s, v.a, v.b) < JEUX_M.vitre ** 2));
  };
  return ({ parts, a: p, b: q }: NonNullable<ReturnType<typeof couper>>, v: Point, portes: readonly Point[]) => {
    const l = long(p, q);
    if (l < PORTE.largeurM + 0.42 || parts.some((r) => aire(r) < AIRE_MINIMALE_M2 || largeurDe(r) < COTE_MINIMAL_M) || !cloisonDegagee(p, q, portes)) return;
    const marge = PORTE.largeurM / 2 + 0.2, porte = entre(p, q, (marge + (l - 2 * marge) * de()) / l);
    const large = PORTE.largeurM / 2 / l, bouts = [-large, large].map((t) => ({ x: porte.x + t * (q.x - p.x), y: porte.y + t * (q.y - p.y) }));
    if (parts.some((r) => ![1, -1].some((s) => bouts.every((o) => dansLeContour({ x: o.x - s * JEUX_M.porte * v.y, y: o.y + s * JEUX_M.porte * v.x }, r))))) return;
    if ([...volees, ...pleins].some((r) => cotesDe(r).some((s) => carreDeLaDistanceAuSegment(porte, s.a, s.b) < 0.9 ** 2))) return;
    // Chaque part se traverse d'un seuil à l'autre, la porte neuve comprise.
    if (parts.some((r) => !seTraverse(r, [...volees, ...pleins], [...abords.filter((s) => dansLeContour(s, r)), ...[...portes.filter((s) => toucheLe(s, r)), porte].map((s) => devantLaPorte(s, r))]))) return;
    return { parts, porte };
  };
}
/** Ôte du morceau `m`, réduit à `garde`, sa part `otee`, que `porte` joint à lui : un morceau neuf, avec les voisins qui la touchaient. */
function separer(m: Morceau, garde: Point[], otee: Point[], porte: Point): Morceau {
  const autre: Morceau = { contour: otee, fixe: false, releveM: 0, voisins: [] };
  m.contour = garde;
  const [restent, partent] = [m.voisins.filter((v) => v.porte && toucheLe(v.porte, garde)), m.voisins.filter((v) => !(v.porte && toucheLe(v.porte, garde)))];
  m.voisins = [...restent, { vers: autre, porte }];
  autre.voisins = [...partent, { vers: m, porte }];
  for (const { vers } of partent) for (const v of vers.voisins) if (v.vers === m) v.vers = autre;
  return autre;
}
const niveauEntier = (c: PlancherDuPlan): Morceau => ({ contour: c.contour.map((p) => ({ ...p })), fixe: false, releveM: 0, voisins: [] });
const portesDe = (m: Morceau) => m.voisins.flatMap((v) => v.porte ?? []);

/** Le niveau `c`, ou ses `morceaux` hors de sa cage, coupés en morceaux d'environ `visee` m², une porte à chaque coupe. */
export function decouper(c: PlancherDuPlan, gene: Gene, visee: number, de: () => number, morceaux: Morceau[] = [niveauEntier(c)]): Morceau[] {
  const { volees, seuils, hautes, basses } = gene, juger = jugeDesCoupes(gene, de);
  /** Les portes du dehors et bouts de volée de `contour` qui n'imposent pas la hauteur de sa porte la plus haute. */
  const discordes = (contour: readonly Point[]) => {
    const ici = [...hautes, ...basses].filter(({ p }) => pres(p, contour)), haute = Math.max(...ici.map(({ h }) => h));
    return ici.filter(({ h }) => h < haute).length;
  };
  for (let i = 0; i < morceaux.length;) {
    const m = morceaux[i], portes = portesDe(m), discorde = discordes(m.contour);
    const coupe = m.commune || (!discorde && aire(m.contour) < Math.max(visee * (1.2 + 0.5 * de()), 2 * AIRE_MINIMALE_M2)) ? undefined : essayer();
    if (!coupe) { i++; continue; }
    morceaux.push(separer(m, ...coupe.parts, coupe.porte));

    function essayer() {
      for (let k = 0; k < COUPES_ESSAYEES * (discorde || aire(m.contour) > 2 * visee ? 8 : 1); k++) {
        // Une cloison part d'équerre d'un mur ou le longe, le plus souvent en travers de la pièce.
        const murs = cotesDe(m.contour).filter((s) => long(s.a, s.b) > 1), { a, b } = murs[Math.floor(de() * murs.length)], u = { x: (b.x - a.x) / long(a, b), y: (b.y - a.y) / long(a, b) }, n = { x: -u.y, y: u.x };
        const v = (etendueSelon(m.contour, u) > etendueSelon(m.contour, n)) === de() < 0.85 ? n : u, [g, h] = [m.contour[Math.floor(de() * m.contour.length)], m.contour[Math.floor(de() * m.contour.length)]], essai = couper(m.contour, entre(g, h, 0.25 + 0.5 * de()), v);
        if (!essai || (discorde && essai.parts.some((r) => discordes(r) >= discorde))) continue;
        const coupe = juger(essai, v, portes);
        if (coupe) return coupe;
      }
    }
  }
  for (const m of morceaux) m.fixe = seuils.some((p) => dansLeContour(p, m.contour)) || volees.some((v) => v.some((p) => dansLeContour(p, m.contour)));
  for (const { p, h } of hautes) for (const m of morceaux) if (pres(p, m.contour)) Object.assign(m, { fixe: true, releveM: h });
  return morceaux;
}

/** Les reculs (m) d'une cloison de cage essayés au-delà de ce qu'elle longe, et les portes essayées dans chacune. */
const RECULS_DE_CAGE_M = Array.from({ length: 13 }, (_, i) => i * 0.15), PAR_RANG_M = 0.2, PORTES_DE_CAGE = 4;
/** La cage du niveau `c` et ce qu'elle dessert : la plus petite part d'une coupe qui tient ses volées, ses trémies, ses portes du dehors et leurs abords,
 *  recoupée tant qu'elle laisse une pièce à un logement qu'elle dessert, ou de quoi en faire un autre, de la moitié de `foyerM2` au moins ; au tirage `rang`, plus large d'autant ; rien si le niveau n'y suffit pas. */
function encager(c: PlancherDuPlan, gene: Gene, foyerM2: number, rang: number, de: () => number): Morceau[] | undefined {
  const cage: Morceau = { ...niveauEntier(c), commune: true }, morceaux = [cage], juger = jugeDesCoupes(gene, de);
  const tenus = [...gene.volees.flat().map((p) => ({ p, m: JEUX_M.volee })), ...gene.seuils.map((p) => ({ p, m: JEUX_M.seuil })), ...gene.abords.map((p) => ({ p, m: RAYON_DE_L_OEIL_M }))];
  if (gene.hautes.length || !tenus.length) return;
  for (;;) {
    const portes = portesDe(cage), coupe = plusPetiteCage(portes);
    if (!coupe) return portes.length ? morceaux : undefined;
    morceaux.push(separer(cage, coupe.garde, coupe.otee, coupe.porte));
  }

  function plusPetiteCage(portes: readonly Point[]) {
    const centre = cage.contour[0], sens = cotesDe(cage.contour).filter(({ a, b }) => long(a, b) > 1).flatMap(({ a, b }) => { const u = { x: (b.x - a.x) / long(a, b), y: (b.y - a.y) / long(a, b) }; return [u, { x: -u.y, y: u.x }, { x: -u.x, y: -u.y }, { x: u.y, y: -u.x }]; });
    const essais = sens.filter((n, i) => sens.findIndex((o) => Math.hypot(o.x - n.x, o.y - n.y) < 0.02) === i).flatMap((n) => {
      const selon = (p: Point) => (p.x - centre.x) * n.x + (p.y - centre.y) * n.y, bord = Math.max(...tenus.map(({ p, m }) => selon(p) + m)) + 0.01, v = { x: -n.y, y: n.x };
      return RECULS_DE_CAGE_M.flatMap((recul) => {
        const d = bord + recul + rang * PAR_RANG_M, essai = couper(cage.contour, { x: centre.x + d * n.x, y: centre.y + d * n.y }, v), garde = essai?.parts.find((r) => r.every((p) => selon(p) < d + 0.001)), otee = essai?.parts.find((r) => r !== garde);
        return essai && garde && otee && aire(otee) >= (portes.some((p) => toucheLe(p, otee)) ? AIRE_MINIMALE_M2 : foyerM2 / 2) ? [{ essai, v, garde, otee }] : [];
      });
    }).sort((s, t) => aire(s.garde) - aire(t.garde));
    for (const { essai, v, garde, otee } of essais) for (let k = 0; k < PORTES_DE_CAGE; k++) {
      const coupe = juger(essai, v, portes);
      if (coupe) return { garde, otee, porte: coupe.porte };
    }
  }
}

/** L'étage d'un logement, dit après « Logement ». */
const ETAGES = ['du rez-de-chaussée', 'du premier', 'du deuxième', 'du troisième', 'du quatrième', 'du cinquième', 'du sixième'];
/** Donne à chaque suite de `morceaux` jointe par ses portes hors de la cage le logement qu'elle est ; les logements du niveau. */
function loger(morceaux: readonly Morceau[], niveau: number, libre: (prefixe: string) => string): Local[] {
  const locaux: Local[] = [];
  for (const m of morceaux) {
    if (m.commune || m.local) continue;
    const local = { id: libre('logement'), label: `Logement ${ETAGES[niveau] ?? `de l’étage ${niveau}`}${locaux.length ? `, ${locaux.length + 1}` : ''}` }, file = [m];
    locaux.push(local);
    for (const n of file) if (!n.commune && !n.local) { n.local = local; file.push(...n.voisins.map(({ vers }) => vers)); }
  }
  return locaux;
}
/** `p` est-il dans `contour`, ou dans le mur qui le borde ? */
const pres = (p: Point, contour: readonly Point[]) => dansLeContour(p, contour) || cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < 0.35 ** 2);
/** Où l'on se tient, dans la pièce `contour`, devant la porte `p` d'un de ses murs. */
const devantLaPorte = (p: Point, contour: readonly Point[]): Point => {
  const { a, b } = cotesDe(contour).reduce((s, t) => (carreDeLaDistanceAuSegment(p, t.a, t.b) < carreDeLaDistanceAuSegment(p, s.a, s.b) ? t : s)), l = long(a, b), n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
  const s = dansLeContour({ x: p.x + 0.1 * n.x, y: p.y + 0.1 * n.y }, contour) ? 1 : -1;
  return { x: p.x + s * DEVANT_UNE_PORTE_M * n.x, y: p.y + s * DEVANT_UNE_PORTE_M * n.y };
};
export const toucheLe = (p: Point, contour: readonly Point[]) => cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < 0.02 ** 2);

/** Les morceaux d'un niveau dits au bâtiment : une pièce chacun, une porte par cloison, des marches où la pièce en prend. */
export function decrire(morceaux: readonly Morceau[], c: PlancherDuPlan, { planches, sansPorte }: Decoupe, libre: (prefixe: string) => string) {
  const de = seedStream(hash32('portes', c.emprise!, c.niveau)), pieces = new Map(morceaux.map((m): [Morceau, Piece] => {
    const label = m.commune && c.niveau ? 'Escalier' : m.fixe ? (c.niveau ? 'Palier' : 'Entrée') : aire(m.contour) < 7 ? 'Réduit' : 'Chambre';
    return [m, { id: libre('piece'), label, niveau: c.niveau, contour: auReleve(m.contour), ...(m.local && { local: { id: m.local.id } }), ...(m.commune && { commune: m.commune }), ...(m.releveM && { releveM: m.releveM }) }];
  }));
  const passages: Passage[] = [], limites: Limite[] = [], vus = new Set<Morceau>();
  for (const m of morceaux) {
    vus.add(m);
    for (const { vers, porte, marches: dedans } of m.voisins) {
      if (vus.has(vers)) continue;
      const ids = [pieces.get(m)!.id, pieces.get(vers)!.id];
      if (porte) {
        const marches = marchesDeLaPorte(m, vers, porte), palier = m.commune || vers.commune;
        passages.push({ type: 'baie', id: libre('baie'), niveau: c.niveau, x: auMillieme(porte.x), z: auMillieme(porte.y), ...PORTE, ...(!marches && (palier || de() >= sansPorte) && { battant: !palier && de() < 0.35 ? 'ouvert' as const : 'ferme' as const }) });
        if (marches) passages.push({ type: 'volee', id: libre('marches'), niveau: c.niveau, ...auReleveDesMarches(marches) });
        if (de() < planches) limites.push({ forme: 'cloison', entre: ids, matiere: 'worn', epaisseurM: PLANCHES_M });
      } else {
        limites.push({ forme: 'ouverte', entre: ids });
        passages.push({ type: 'volee', id: libre('marches'), niveau: c.niveau, ...auReleveDesMarches(dedans!) });
      }
    }
  }
  return { pieces: [...pieces.values()], passages, limites };
}

export interface Marches { trajet: [Point, Point]; largeurM: number }
const auReleveDesMarches = ({ trajet, largeurM }: Marches) => ({ trajet: auReleve(trajet), largeurM });
/** Les marches qui descendent de `tete`, au bord `bord` du morceau `haut`, dans le morceau `bas`. */
function marchesDepuis(tete: Point, bord: { a: Point; b: Point }, bas: Morceau, haut: Morceau, largeurM: number): Marches {
  const l = long(bord.a, bord.b), vers = { x: -(bord.b.y - bord.a.y) / l, y: (bord.b.x - bord.a.x) / l }, s = dansLeContour({ x: tete.x + 0.2 * vers.x, y: tete.y + 0.2 * vers.y }, bas.contour) ? 1 : -1, recul = s * GIRON_M * Math.ceil((haut.releveM - bas.releveM) / CONTREMARCHE_M);
  return { trajet: [{ x: tete.x + recul * vers.x, y: tete.y + recul * vers.y }, tete], largeurM: auMillieme(largeurM) };
}
/** Les marches de la porte `porte`, si son seuil est trop haut pour un pas. */
export function marchesDeLaPorte(m: Morceau, n: Morceau, porte: Point): Marches | undefined {
  const [bas, haut] = m.releveM < n.releveM ? [m, n] : [n, m], bord = cotesDe(haut.contour).find((s) => toucheLe(porte, [s.a, s.b]));
  return bord && haut.releveM - bas.releveM > SEUIL_M ? marchesDepuis(porte, bord, bas, haut, PORTE.largeurM) : undefined;
}
/** Les marches qui montent du plus bas des morceaux ouverts `m` et `n` au plus haut, au bord qu'ils partagent. */
export function marchesEntre(m: Morceau, n: Morceau, de: () => number): Marches | undefined {
  const [bas, haut] = m.releveM < n.releveM ? [m, n] : [n, m];
  const bord = cotesDe(haut.contour).filter((s) => toucheLe(entre(s.a, s.b, 0.5), bas.contour)).sort((s, t) => long(t.a, t.b) - long(s.a, s.b))[0];
  if (!bord || haut.releveM - bas.releveM <= CONTREMARCHE_M) return;
  const l = long(bord.a, bord.b), largeurM = Math.min(l - 0.2, LARGEUR_DES_MARCHES_M[0] + LARGEUR_DES_MARCHES_M[1] * de()), marge = largeurM / 2 + 0.1;
  return largeurM < 0.75 ? undefined : marchesDepuis(entre(bord.a, bord.b, (marge + (l - 2 * marge) * de()) / l), bord, bas, haut, largeurM);
}

/** Ce que vaut l'aire d'une pièce d'office, plus large que celle que l'Atelier tire. */
const PIECE_D_OFFICE = 1.5;
/** Le vide (m) laissé à l'aplomb d'une souche pour l'âtre et sa gaine. */
const AUTOUR_D_UNE_SOUCHE_M = 0.8;
/** Les niveaux du `plan` où l'on vit, du rez-de-chaussée au dernier étage plein. */
export const niveauxHabitables = (plan: PlanDuBatiment) => plan.planchers.filter((c) => c.emprise && !c.comble && !c.aCiel);
/** Le sol (m²) d'un foyer dans une maison de ces `niveaux` habitables, si plusieurs s'y partagent ses étages. */
export function foyerPartage(niveaux: readonly { contour: readonly Point[] }[], tenue: Tenue): number | undefined {
  const { foyerM2 }: TrainDeVie = TRAINS_DE_VIE[trainDuBati(tenue)];
  return foyerM2 && (!tenue.metier || tenue.metier === 'logis') && niveaux.length > 1 && niveaux.reduce((s, c) => s + aire(c.contour), 0) >= 2 * foyerM2 ? foyerM2 : undefined;
}
/** Un tirage d'une découpe d'office, `partagee` entre plusieurs foyers ou d'un seul. */
interface Tirage { rang: number; partagee: boolean }
/** Le dedans d'office du bâtiment `b`, une maison que personne n'a décrite, bâti sur son `plan` d'un seul tenant : ses grands niveaux coupés en pièces de plain-pied, au tirage `tirage`, et le sol de son métier ;
 *  rien si elle ne se partage pas comme il le demande. */
export function dedansDOffice(b: Batiment, plan: PlanDuBatiment, tenue: Tenue, { vitres, souches }: { vitres: readonly Vitre[]; souches: readonly Point[] }, tirage?: Tirage): Batiment | undefined {
  const { metier } = tenue, train = trainDuBati(tenue), foyerM2 = tirage?.partagee ? foyerPartage(niveauxHabitables(plan), tenue) : undefined;
  if (tirage?.partagee && !foyerM2) return;
  const conduits = souches.map(({ x, y }) => ({ contour: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ x: x + u * AUTOUR_D_UNE_SOUCHE_M, y: y + v * AUTOUR_D_UNE_SOUCHE_M })), bas: -Infinity, haut: Infinity }));
  const rangs = new Map<string, number>(), libre = (prefixe: string) => { const n = (rangs.get(prefixe) ?? 0) + 1; rangs.set(prefixe, n); return `${prefixe}-${n}`; };
  const decoupe = DECOUPES[train], dallage = metier && metier !== 'logis' && METIERS[metier].dallage;
  if (!tirage) return dallage ? { ...b, dallage } : b;
  const niveaux: { c: PlancherDuPlan; morceaux: Morceau[] }[] = [], locaux: Local[] = [];
  for (const c of niveauxHabitables(plan)) {
    const gene = geneDe(c, plan, { conduits, vitres }), de = seedStream(hash32('office', c.emprise!, c.niveau, tirage.rang)), cage = foyerM2 && encager(c, gene, foyerM2, tirage.rang, de);
    if (foyerM2 && !cage) return;
    const morceaux = gene.hautes.length ? [] : decouper(c, gene, decoupe.aire * PIECE_D_OFFICE, de, cage || undefined);
    if (cage) locaux.push(...loger(morceaux, c.niveau, libre));
    niveaux.push({ c, morceaux });
  }
  // Un niveau d'un seul tenant est une pièce dès qu'un autre se coupe.
  if (niveaux.every(({ morceaux }) => morceaux.length < 2)) return dallage ? { ...b, dallage } : b;
  const dits = niveaux.map(({ c, morceaux }) => decrire(morceaux.length ? morceaux : [{ contour: c.contour, fixe: true, releveM: 0, voisins: [] }], c, decoupe, libre));
  return {
    ...b, ...(dallage && { dallage }), ...(locaux.length && { locaux }), pieces: [...b.pieces ?? [], ...dits.flatMap((d) => d.pieces)],
    passages: [...b.passages ?? [], ...dits.flatMap((d) => d.passages)], limites: [...b.limites ?? [], ...dits.flatMap((d) => d.limites)],
  };
}
