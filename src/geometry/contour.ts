/**
 * CONTOUR FERMÉ du plan : une suite de sommets, le dernier relié au premier (`contourSchema`,
 * `data/schemas/grammaire/decor.ts`), et ses segments. Feuille PURE, sans dépendance, que lit le schéma qui refuse un
 * contour qui se croise (`contourSimpleSchema`). Elle porte aussi le RETRAIT d'un contour, son érosion par un disque
 * (`contourRecule`).
 */

/** Un sommet du plan. */
export interface Sommet { readonly x: number; readonly y: number }

/** La tolérance sous laquelle un écart signé est nul (`coupeSelonLEcart`). */
const EPS = 1e-9;

/** Décalages à gauche pour une largeur unitaire, sur les bissectrices aux coudes. */
export function normalesDeCoupe(axe: readonly Sommet[]):
  | { normales: Sommet[]; depart: Sommet; arrivee: Sommet }
  | { erreur: 'segment' | 'demi-tour' | 'axe'; indice: number } {
  const seuil = 1e-6;
  const normales: Sommet[] = [];
  let depart: Sommet | undefined, precedente: Sommet | undefined;
  for (let i = 1; i < axe.length; i++) {
    const dx = axe[i].x - axe[i - 1].x, dy = axe[i].y - axe[i - 1].y;
    const longueur = Math.hypot(dx, dy);
    if (longueur <= seuil) return { erreur: 'segment', indice: i };
    const v = { x: dx / longueur, y: dy / longueur };
    if (precedente) {
      const u = precedente;
      const diviseur = 1 + u.x * v.x + u.y * v.y;
      if (diviseur < seuil) return { erreur: 'demi-tour', indice: i - 1 };
      normales.push({ x: -(u.y + v.y) / diviseur, y: (u.x + v.x) / diviseur });
    } else {
      depart = v;
      normales.push({ x: -v.y, y: v.x });
    }
    precedente = v;
  }
  if (!depart || !precedente) return { erreur: 'axe', indice: axe.length };
  normales.push({ x: -precedente.y, y: precedente.x });
  return { normales, depart, arrivee: precedente };
}

/** Le contour d'un couloir large de `largeur` autour de l'axe `axe`, à la bissectrice de chaque coude. Un bout posé sur le côté
 *  d'un des `contours` s'arrête au long de ce côté ; un autre se coupe d'équerre. `undefined` d'un axe sans longueur ou
 *  qui revient sur lui-même. */
export function contourDuCouloir(axe: readonly Sommet[], largeur: number, contours: readonly (readonly Sommet[])[]): Sommet[] | undefined {
  const coupe = normalesDeCoupe(axe);
  if ('erreur' in coupe) return undefined;
  const demi = largeur / 2;
  /** Où le flanc du côté `signe` finit au bout `p`, qui regarde vers `u` : sur le mur qui passe en `p`, s'il ne le longe pas. */
  const auBout = (p: Sommet, normale: Sommet, u: Sommet, signe: number): Sommet => {
    const flanc = { x: p.x + signe * demi * normale.x, y: p.y + signe * demi * normale.y };
    for (const contour of contours) for (let i = 0; i < contour.length; i++) {
      const a = contour[i], b = contour[(i + 1) % contour.length], l = Math.hypot(b.x - a.x, b.y - a.y);
      const v = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, det = u.x * v.y - u.y * v.x;
      if (carreDeLaDistanceAuSegment(p, a, b) > 1e-6 || Math.abs(det) < 0.5) continue;
      const t = ((p.x - flanc.x) * v.y - (p.y - flanc.y) * v.x) / det;
      return { x: flanc.x + t * u.x, y: flanc.y + t * u.y };
    }
    return flanc;
  };
  const flanc = (signe: number) => axe.map((p, i): Sommet => {
    const normale = coupe.normales[i];
    if (i === 0) return auBout(p, normale, coupe.depart, signe);
    if (i === axe.length - 1) return auBout(p, normale, coupe.arrivee, signe);
    return { x: p.x + signe * demi * normale.x, y: p.y + signe * demi * normale.y };
  });
  return [...flanc(1), ...flanc(-1).reverse()];
}

/** Un sommet PORTEUR D'ATTRIBUTS : ses composantes, position d'abord (plan ou espace), puis les attributs qu'il porte (UV),
 *  toutes interpolées le long d'un côté (`pointDEcartNul`). */
export type SommetAAttributs = readonly number[];

const composantes = (p: Sommet | SommetAAttributs): readonly number[] => ('x' in p ? [p.x, p.y] : p);

/** Le point d'écart nul d'une arête `p`→`q` dont l'écart signé change de signe (`dp` en `p`, `dq` en `q`), par
 *  interpolation linéaire de l'écart, de chaque composante d'un sommet à attributs. Les deux bouts se prennent dans un
 *  ordre CANONIQUE (lexicographique des composantes) : deux polygones qui partagent l'arête la parcourent en sens
 *  opposés, et rendent le MÊME sommet au bit près. PUR. */
export function pointDEcartNul(p: Sommet, dp: number, q: Sommet, dq: number): Sommet;
export function pointDEcartNul(p: SommetAAttributs, dp: number, q: SommetAAttributs, dq: number): number[];
export function pointDEcartNul(p: Sommet | SommetAAttributs, dp: number, q: Sommet | SommetAAttributs, dq: number): Sommet | number[] {
  let [a, b] = [composantes(p), composantes(q)];
  const k = a.findIndex((v, i) => v !== b[i]);
  if (k >= 0 && b[k] < a[k]) [a, dp, b, dq] = [b, dq, a, dp];
  const t = dp / (dp - dq);
  const c = a.map((v, i) => v + (b[i] - v) * t);
  return 'x' in p ? { x: c[0], y: c[1] } : c;
}

/** Le polygone `pts` coupé le long de la ligne où son écart signé `d` (un par sommet, linéaire le long de chaque côté)
 *  s'annule : la part d'écart positif ou nul, puis celle d'écart négatif ou nul. Ordre des sommets conservé ; un sommet
 *  d'écart nul (à `EPS` près) appartient aux deux parts ; un sommet à attributs y garde ses attributs, interpolés aux
 *  points de coupe. PUR. */
export function coupeSelonLEcart<T extends Sommet>(pts: readonly T[], d: readonly number[]): (T | Sommet)[][];
export function coupeSelonLEcart<T extends SommetAAttributs>(pts: readonly T[], d: readonly number[]): (T | number[])[][];
export function coupeSelonLEcart(pts: readonly (Sommet | SommetAAttributs)[], d: readonly number[]): (Sommet | SommetAAttributs)[][] {
  const positive: (Sommet | SommetAAttributs)[] = [];
  const negative: (Sommet | SommetAAttributs)[] = [];
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length;
    if (d[i] >= -EPS) positive.push(p);
    if (d[i] <= EPS) negative.push(p);
    if ((d[i] > EPS && d[j] < -EPS) || (d[i] < -EPS && d[j] > EPS)) {
      const c = 'x' in p ? pointDEcartNul(p, d[i], pts[j] as Sommet, d[j]) : pointDEcartNul(p, d[i], pts[j] as SommetAAttributs, d[j]);
      positive.push(c);
      negative.push(c);
    }
  });
  return [positive, negative];
}

/** L'AIRE ORIENTÉE (même unité au carré) du contour fermé `contour`, par la somme de Gauss : positive dans le sens
 *  direct, négative dans le sens horaire. PUR. */
export function aireOrientee(contour: readonly Sommet[]): number {
  const n = contour.length;
  return contour.reduce((s, p, k) => s + p.x * contour[(k + 1) % n].y - contour[(k + 1) % n].x * p.y, 0) / 2;
}

/** L'aire (même unité au carré) commune au polygone simple `polygone` et au polygone CONVEXE `convexe` : `polygone`
 *  coupé par chaque côté de `convexe` (`coupeSelonLEcart`, écart = distance signée au côté, positive du côté de
 *  l'intérieur), puis l'aire de Gauss du reste. PUR. */
export function aireCommune(polygone: readonly Sommet[], convexe: readonly Sommet[]): number {
  const n = convexe.length;
  const sens = Math.sign(aireOrientee(convexe));
  if (sens === 0) return 0;
  let reste: readonly Sommet[] = polygone;
  for (let k = 0; k < n && reste.length >= 3; k++) {
    const a = convexe[k], b = convexe[(k + 1) % n];
    const ecarts = reste.map((p) => sens * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)));
    reste = coupeSelonLEcart(reste, ecarts)[0];
  }
  if (reste.length < 3) return 0;
  return Math.abs(aireOrientee(reste));
}

/** Ce qui reste du polygone CONVEXE `polygone` une fois ôtés les polygones CONVEXES `convexes` : des convexes, sommets à
 *  attributs compris (leurs deux premières composantes sont le plan). PUR. */
export function resteSansConvexes(polygone: readonly SommetAAttributs[], convexes: readonly (readonly Sommet[])[]): SommetAAttributs[][] {
  let restes: SommetAAttributs[][] = [[...polygone]];
  for (const convexe of convexes) {
    const sens = Math.sign(aireOrientee(convexe));
    restes = restes.flatMap((reste) => {
      const gardes: SommetAAttributs[][] = [];
      let dedans: SommetAAttributs[] = reste;
      for (let k = 0; k < convexe.length && dedans.length >= 3; k++) {
        const a = convexe[k], b = convexe[(k + 1) % convexe.length];
        const [part, dehors] = coupeSelonLEcart(dedans, dedans.map(([x, y]) => sens * ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x))));
        gardes.push(dehors);
        dedans = part;
      }
      return dedans.length < 3 ? [reste] : gardes.filter((g) => g.length >= 3 && Math.abs(aireOrientee(g.map(([x, y]) => ({ x, y })))) > EPS);
    });
  }
  return restes;
}

/** Le signe de l'aire orientée du triangle (`a`, `b`, `c`) : 1 à gauche de `a`→`b`, -1 à droite, 0 aligné. */
const sens = (a: Sommet, b: Sommet, c: Sommet): number => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

/** `c`, aligné sur `a`→`b`, tombe-t-il dans la boîte du segment [`a`, `b`]. */
const surLeSegment = (a: Sommet, b: Sommet, c: Sommet): boolean =>
  Math.min(a.x, b.x) <= c.x && c.x <= Math.max(a.x, b.x) && Math.min(a.y, b.y) <= c.y && c.y <= Math.max(a.y, b.y);

/** `p` est-il dans le polygone `sommets` (parité des croisements d'une demi-droite horizontale) ? */
export function dansLeContour(p: Sommet, sommets: readonly Sommet[]): boolean {
  let dedans = false;
  for (let i = 0, j = sommets.length - 1; i < sommets.length; j = i++) {
    const a = sommets[i], b = sommets[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dedans = !dedans;
  }
  return dedans;
}

/** L'abscisse, dans [0, 1], de la projection du point `p` sur le segment fermé [`a`, `b`] : le point du segment le plus
 *  proche de `p` est `a + t (b − a)` (0, donc `a`, si le segment est nul). PUR. */
export function abscisseSurLeSegment(p: Sommet, a: Sommet, b: Sommet): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Le carré de la distance du point `p` au segment fermé [`a`, `b`] (au point `a` si le segment est nul). PUR. */
export function carreDeLaDistanceAuSegment(p: Sommet, a: Sommet, b: Sommet): number {
  const { x: ax, y: ay } = a, px = p.x - ax, py = p.y - ay, dx = b.x - ax, dy = b.y - ay;
  const l = (px * dx + py * dy) / (dx * dx + dy * dy || 1), t = l < 0 ? 0 : l > 1 ? 1 : l, ex = px - t * dx, ey = py - t * dy;
  return ex * ex + ey * ey;
}

/** `p` est-il dans le polygone `sommets`, ou à `tolerance` au plus de son bord. PUR. */
export const dansLeContourOuSonBord = (p: Sommet, sommets: readonly Sommet[], tolerance: number): boolean =>
  sommets.some((a, i) => carreDeLaDistanceAuSegment(p, a, sommets[(i + 1) % sommets.length]) <= tolerance ** 2) || dansLeContour(p, sommets);

/** Les segments fermés [`a`, `b`] et [`c`, `d`] ont-ils un point commun, contact et recouvrement compris. PUR. */
export function seCoupent(a: Sommet, b: Sommet, c: Sommet, d: Sommet): boolean {
  const s1 = sens(a, b, c), s2 = sens(a, b, d);
  if (s1 * s2 > 0) return false;
  const s3 = sens(c, d, a), s4 = sens(c, d, b);
  if (s1 * s2 < 0 && s3 * s4 < 0) return true;
  return (s1 === 0 && surLeSegment(a, b, c)) || (s2 === 0 && surLeSegment(a, b, d))
    || (s3 === 0 && surLeSegment(c, d, a)) || (s4 === 0 && surLeSegment(c, d, b));
}

/** Le carré de l'écart de deux segments, nul s'ils se coupent. */
export const carreDeLEcart = (s: { a: Sommet; b: Sommet }, t: { a: Sommet; b: Sommet }): number => seCoupent(s.a, s.b, t.a, t.b) ? 0 : Math.min(
  carreDeLaDistanceAuSegment(s.a, t.a, t.b), carreDeLaDistanceAuSegment(s.b, t.a, t.b), carreDeLaDistanceAuSegment(t.a, s.a, s.b), carreDeLaDistanceAuSegment(t.b, s.a, s.b));

/** Le contour fermé `contour` se croise-t-il : deux de ses côtés NON ADJACENTS ont un point commun (le côté du
 *  dernier sommet au premier compris). Un triangle ne se croise jamais. PUR. */
export function contourSeCroise(contour: readonly Sommet[]): boolean {
  const n = contour.length;
  const cote = (i: number): [Sommet, Sommet] => [contour[i], contour[(i + 1) % n]];
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (seCoupent(...cote(i), ...cote(j))) return true;
    }
  return false;
}

/** Intersection des droites des façades décalées depuis le contour de référence ; `biaisM` s'ajoute au retrait du début d'un
 * côté à sa fin. Les rangs de côtés et les unités du plan sont conservés dans les deux sens de parcours. */
export function contourDuNiveau(
  contour: readonly Sommet[],
  retraits: readonly { niveau: number; cote: number; retraitM: number; biaisM?: number }[] | undefined,
  niveau: number,
  metresParUnite: number,
): { x: number; y: number }[] {
  if (!Number.isFinite(metresParUnite) || metresParUnite <= 0) throw new Error('L’échelle du plan doit être positive et finie.');
  if (!Number.isInteger(niveau) || niveau < 0) throw new Error('Le niveau doit être un entier positif ou nul.');
  const n = contour.length, aire = aireOrientee(contour);
  if (contourSeCroise(contour)) throw new Error('Le contour de référence se croise.');
  if (n < 3 || !Number.isFinite(aire) || aire === 0) throw new Error('Le contour de référence doit délimiter une surface.');
  const distances = new Map<number, { retraitM: number; biaisM: number }>();
  for (const retrait of retraits ?? []) {
    if (retrait.niveau !== niveau) continue;
    const { cote, retraitM, biaisM = 0 } = retrait;
    if (!Number.isInteger(cote) || cote < 0 || cote >= n) throw new Error(`Côté ${cote} hors du contour.`);
    if (distances.has(cote)) throw new Error(`Deux retraits sur le côté ${cote} au niveau ${niveau}.`);
    if (!Number.isFinite(retraitM) || retraitM === 0) throw new Error(`Le retrait du côté ${cote} doit être fini et non nul.`);
    distances.set(cote, { retraitM, biaisM });
  }
  const orientation = Math.sign(aire);
  const pans = contour.map((a, i) => {
    const b = contour[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y;
    const longueur = Math.hypot(dx, dy);
    if (longueur <= EPS) throw new Error(`Le côté ${i} du contour de référence est de longueur nulle.`);
    const { retraitM, biaisM } = distances.get(i) ?? { retraitM: 0, biaisM: 0 }, d = retraitM / metresParUnite;
    const x = -orientation * dy / longueur, y = orientation * dx / longueur;
    if (!biaisM) return { x, y, debut: d, fin: d };
    // La normale du côté biaisé, et l'écart de chacun de ses bouts le long d'elle.
    const biais = biaisM / metresParUnite, l = Math.hypot(longueur, biais), c = longueur / l, s = biais / l;
    return { x: x * c - dx / longueur * s, y: y * c - dy / longueur * s, debut: d * c, fin: (d + biais) * c };
  });
  const points = contour.map(({ x, y }, i) => {
    const avant = (i + n - 1) % n, a = pans[avant], b = pans[i];
    const det = a.x * b.y - a.y * b.x;
    if (Math.abs(det) <= EPS) {
      if (a.x * b.x + a.y * b.y < 0) throw new Error(`Le contour fait demi-tour au sommet ${i}.`);
      if (a.fin !== b.debut) throw new Error(`Les côtés alignés ${avant} et ${i} doivent avoir le même retrait.`);
      return { x: x + b.x * b.debut, y: y + b.y * b.debut };
    }
    return { x: x + (a.fin * b.y - b.debut * a.y) / det, y: y + (b.debut * a.x - a.fin * b.x) / det };
  });
  for (const [i, a] of points.entries()) {
    const b = points[(i + 1) % n], normale = pans[i];
    const longueur = orientation * ((b.x - a.x) * normale.y - (b.y - a.y) * normale.x);
    if (!Number.isFinite(longueur) || longueur <= EPS) throw new Error(`Le retrait écrase ou inverse le côté ${i}.`);
  }
  if (contourSeCroise(points)) throw new Error(`Le contour du niveau ${niveau} se croise après retrait.`);
  return points;
}

/** Le pas angulaire (rad) au plus des cordes d'un arc du contour reculé : π/32, une flèche d'au plus 0,3 mm à 0,25 m. */
const PAS_DE_L_ARC = Math.PI / 32;
/** La part du retrait au-delà de laquelle un morceau du contour reculé est à plus du retrait d'un côté : une tangence
 *  exacte (col ou lame de deux retraits) ne laisse rien. Sous elle, un candidat qui frôle la distance du retrait la
 *  touche (il s'y coupe, racine double), et deux débuts de bord à moins d'elle de la fin d'un bord sont au même point. */
const MARGE_DE_TANGENCE = 1e-9;
/** La part du retrait sous laquelle la fin d'un bord du contour reculé et le début du suivant se joignent. */
const TOLERANCE_DE_CHAINAGE = 1e-4;

/** Un BORD du contour reculé, de `debut` à `fin` : un morceau de la droite reculée du côté `cote` (`tDebut`, `tFin` :
 *  positions de `debut` et `fin` le long du côté, depuis son sommet `cote`), ou une corde de l'arc de rayon du retrait
 *  autour du sommet rentrant `sommet`. Rangs dans la numérotation du contour reçu. */
export type BordRecule = { readonly debut: Sommet; readonly fin: Sommet }
  & ({ readonly cote: number; readonly tDebut: number; readonly tFin: number } | { readonly sommet: number });

/** Le CONTOUR RECULÉ de `retrait` du contour simple `contour` : le bord des points du contour à plus de `retrait` de
 *  chacun de ses côtés (érosion par le disque), en boucles de bords chaînés, chacune dans le sens direct, une par
 *  morceau de l'intérieur ; aucune si rien ne reste. Les candidats sont chaque côté décalé de `retrait` vers le dedans,
 *  et l'arc de rayon `retrait` de chaque sommet rentrant, sauf un arc plus court que `TOLERANCE_DE_CHAINAGE` (sommet
 *  plat au bruit près), où les deux côtés reculés se chaînent ; chacun se coupe où sa distance à un autre côté vaut
 *  `retrait`, et un sous-morceau se garde si son milieu est à plus de `retrait` (`MARGE_DE_TANGENCE`) de tout autre
 *  côté. Un arc gardé se pose en cordes (`PAS_DE_L_ARC`). Chaque bord se chaîne au début le plus proche de sa fin
 *  (`TOLERANCE_DE_CHAINAGE`) ; plusieurs débuts au même point (`MARGE_DE_TANGENCE`, deux morceaux tangents) : celui qui
 *  tourne le plus à gauche, qui ferme chaque morceau de l'intérieur sur lui-même. Un bord sans suite lève une erreur
 *  qui nomme le contour. PUR. */
export function contourRecule(contour: readonly Sommet[], retrait: number): BordRecule[][] {
  const n = contour.length;
  const direct = aireOrientee(contour) > 0;
  const C = direct ? contour : [...contour].reverse();
  const cotes = C.map((a, k) => {
    const b = C[(k + 1) % n], L = Math.hypot(b.x - a.x, b.y - a.y);
    const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
    return { a, b, L, u, nu: { x: -u.y, y: u.x } };
  });
  const seuil2 = (retrait * (1 + MARGE_DE_TANGENCE)) ** 2;
  const loin = (X: Sommet, exclus: readonly number[]) =>
    cotes.every((c, s) => exclus.includes(s) || carreDeLaDistanceAuSegment(X, c.a, c.b) > seuil2);
  /** Les sous-intervalles gardés de [0, 1] du candidat `X(λ)`, coupé aux `coupes` ; deux gardés de suite restent
   *  séparés à leur coupe si elle touche le retrait d'un autre côté (tangence). */
  const gardes = (coupes: number[], X: (l: number) => Sommet, exclus: readonly number[]): [number, number][] => {
    coupes.sort((p, q) => p - q);
    const out: [number, number][] = [];
    let ouvert: number | undefined;
    for (let i = 0; i + 1 < coupes.length; i++) {
      const [l0, l1] = [coupes[i], coupes[i + 1]];
      if (l1 - l0 < 1e-12) continue;
      const ok = loin(X((l0 + l1) / 2), exclus);
      if (ok && ouvert !== undefined && !loin(X(l0), exclus)) { out.push([ouvert, l0]); ouvert = l0; }
      if (ok && ouvert === undefined) ouvert = l0;
      if (!ok && ouvert !== undefined) { out.push([ouvert, l0]); ouvert = undefined; }
    }
    if (ouvert !== undefined) out.push([ouvert, 1]);
    return out;
  };
  /** Les morceaux, rangs dans le contour DIRECT `C` ; `t0`, `t1` : positions le long du côté depuis son sommet. */
  const morceaux: { cote?: number; sommet?: number; a: Sommet; b: Sommet; t0: number; t1: number }[] = [];
  cotes.forEach((c, k) => {
    const p = { x: c.a.x + c.nu.x * retrait, y: c.a.y + c.nu.y * retrait }, d = { x: c.b.x - c.a.x, y: c.b.y - c.a.y };
    const len2 = d.x * d.x + d.y * d.y;
    const coupes = [0, 1];
    const dans01 = (l: number) => { if (l > 0 && l < 1) coupes.push(l); };
    cotes.forEach((o, s) => {
      if (s === k) return;
      const dm = d.x * o.nu.x + d.y * o.nu.y, w = (p.x - o.a.x) * o.nu.x + (p.y - o.a.y) * o.nu.y;
      if (Math.abs(dm) > 1e-15) for (const sg of [1, -1]) dans01((sg * retrait - w) / dm);
      for (const E of [o.a, o.b]) {
        const f = { x: p.x - E.x, y: p.y - E.y }, bb = 2 * (f.x * d.x + f.y * d.y), cc = f.x * f.x + f.y * f.y - retrait * retrait;
        const D = bb * bb - 4 * len2 * cc;
        if (D >= -8 * len2 * retrait * retrait * MARGE_DE_TANGENCE) for (const sg of [1, -1]) dans01((-bb + sg * Math.sqrt(Math.max(D, 0))) / (2 * len2));
      }
    });
    const X = (l: number) => ({ x: p.x + d.x * l, y: p.y + d.y * l });
    for (const [l0, l1] of gardes(coupes, X, [k])) morceaux.push({ cote: k, a: X(l0), b: X(l1), t0: l0 * c.L, t1: l1 * c.L });
  });
  const tol = retrait * TOLERANCE_DE_CHAINAGE;
  // l'arc du sommet rentrant v, entre le côté j = v − 1 qui y arrive et le côté v qui en part (virage à droite)
  cotes.forEach((ck, v) => {
    const j = (v + n - 1) % n, cj = cotes[j];
    if (cj.u.x * ck.u.y - cj.u.y * ck.u.x >= 0) return;
    const a0 = Math.atan2(cj.nu.y, cj.nu.x);
    const phi = Math.atan2(cj.nu.x * ck.nu.y - cj.nu.y * ck.nu.x, cj.nu.x * ck.nu.x + cj.nu.y * ck.nu.y);
    if (Math.abs(phi) * retrait <= tol) return;
    const V = C[v];
    const X = (f: number) => ({ x: V.x + retrait * Math.cos(a0 + phi * f), y: V.y + retrait * Math.sin(a0 + phi * f) });
    const coupes = [0, 1];
    const fraction = (al: number) => {
      let d = al - a0;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d <= -Math.PI) d += 2 * Math.PI;
      return d / phi;
    };
    const resoudre = (cosCible: number, base: number) => {
      if (Math.abs(cosCible) > 1 + MARGE_DE_TANGENCE) return;
      const w = Math.acos(Math.max(-1, Math.min(1, cosCible)));
      for (const al of [base + w, base - w]) { const f = fraction(al); if (f > 0 && f < 1) coupes.push(f); }
    };
    cotes.forEach((o, s) => {
      if (s === j || s === v) return;
      const dA = { x: V.x - o.a.x, y: V.y - o.a.y };
      for (const sg of [1, -1]) resoudre((sg * retrait - (dA.x * o.nu.x + dA.y * o.nu.y)) / retrait, Math.atan2(o.nu.y, o.nu.x));
      for (const E of [o.a, o.b]) {
        const d = { x: V.x - E.x, y: V.y - E.y }, dd = Math.hypot(d.x, d.y);
        if (dd > 0) resoudre(-dd / (2 * retrait), Math.atan2(d.y, d.x));
      }
    });
    for (const [f0, f1] of gardes(coupes, X, [j, v])) {
      const N = Math.max(1, Math.ceil((Math.abs(phi) * (f1 - f0)) / PAS_DE_L_ARC));
      for (let s = 0; s < N; s++) morceaux.push({ sommet: v, a: X(f0 + ((f1 - f0) * s) / N), b: X(f0 + ((f1 - f0) * (s + 1)) / N), t0: 0, t1: 0 });
    }
  });
  const bord = (m: (typeof morceaux)[number]): BordRecule => {
    if (m.sommet !== undefined) return { debut: m.a, fin: m.b, sommet: direct ? m.sommet : n - 1 - m.sommet };
    if (direct) return { debut: m.a, fin: m.b, cote: m.cote!, tDebut: m.t0, tFin: m.t1 };
    const L = cotes[m.cote!].L;
    return { debut: m.a, fin: m.b, cote: (((n - 2 - m.cote!) % n) + n) % n, tDebut: L - m.t0, tFin: L - m.t1 };
  };
  const libres = new Set(morceaux.map((_, i) => i));
  const boucles: BordRecule[][] = [];
  while (libres.size) {
    const premier = Math.min(...libres);
    libres.delete(premier);
    const boucle = [bord(morceaux[premier])];
    for (let courant = premier; ;) {
      const { a: debut, b: fin } = morceaux[courant];
      const ecart = (i: number) => Math.hypot(fin.x - morceaux[i].a.x, fin.y - morceaux[i].a.y);
      const suites = [premier, ...libres].filter((i) => ecart(i) <= tol);
      if (!suites.length) throw new Error(`contourRecule : bord sans suite, contour ${JSON.stringify(contour)}, retrait ${retrait}`);
      const auPoint = Math.min(...suites.map(ecart)) + retrait * MARGE_DE_TANGENCE;
      /** L'angle (rad, dans ]−π, π]) dont tourne vers la gauche le bord `i` après le bord courant. */
      const virage = (i: number) => {
        const [u, v] = [{ x: fin.x - debut.x, y: fin.y - debut.y }, { x: morceaux[i].b.x - morceaux[i].a.x, y: morceaux[i].b.y - morceaux[i].a.y }];
        const angle = Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y);
        return angle === -Math.PI ? Math.PI : angle;
      };
      const suite = suites.filter((i) => ecart(i) <= auPoint).reduce((m, i) => (virage(i) > virage(m) ? i : m));
      if (suite === premier) break;
      libres.delete(suite);
      boucle.push(bord(morceaux[suite]));
      courant = suite;
    }
    boucles.push(boucle);
  }
  return boucles;
}

/** L'enveloppe convexe des points `points` (chaîne monotone), ses sommets dans le sens des angles croissants du cadre,
 *  sans sommet aligné ni doublon : un seul sommet pour des points confondus. */
export function enveloppeConvexe(points: readonly Sommet[]): Sommet[] {
  const tries = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const croix = (o: Sommet, a: Sommet, b: Sommet) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const demi = (suite: readonly Sommet[]) => suite.reduce<Sommet[]>((h, p) => {
    while (h.length >= 2 && croix(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
    h.push(p);
    return h;
  }, []);
  const bas = demi(tries);
  const haut = demi([...tries].reverse());
  const tour = [...bas.slice(0, -1), ...haut.slice(0, -1)];
  return tour.length ? tour : tries.slice(0, 1);
}

/** Où le segment `a`–`b` croise le segment `c`–`d` : la fraction de `a` vers `b`, `undefined` sans croisement. */
export function croisement(a: Sommet, b: Sommet, c: Sommet, d: Sommet): number | undefined {
  if (Math.max(c.x, d.x) < Math.min(a.x, b.x) || Math.min(c.x, d.x) > Math.max(a.x, b.x) || Math.max(c.y, d.y) < Math.min(a.y, b.y) || Math.min(c.y, d.y) > Math.max(a.y, b.y)) return undefined;
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (det === 0) return undefined;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : undefined;
}

/** Les parts du segment `a`–`b` dans le contour, en fractions de `a` vers `b`. */
export function cordesDuContour(contour: readonly Sommet[], a: Sommet, b: Sommet): [number, number][] {
  const bornes = [0, 1];
  for (let i = 0; i < contour.length; i++) {
    const t = croisement(a, b, contour[i], contour[(i + 1) % contour.length]);
    if (t !== undefined) bornes.push(t);
  }
  if (bornes.length === 2 && !dansLeContour(a, contour)) return [];
  bornes.sort((s, t) => s - t);
  return bornes.slice(1).flatMap((fin, i): [number, number][] => {
    const debut = bornes[i], m = (debut + fin) / 2;
    return fin - debut > 1e-9 && dansLeContour({ x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m }, contour) ? [[debut, fin]] : [];
  });
}

/** Le secteur que `libre` ouvre autour de `centre`, `centre` compris : le long de chacun des `caps` (radians, croissants) et
 *  des caps qu'il faut entre deux d'entre eux pour que son bord suive à `finesse` près ce qui l'arrête, jusqu'à
 *  `portee(cap)` au plus. */
export function eventail(centre: Sommet, caps: readonly number[], portee: (cap: number) => number, libre: (p: Sommet) => boolean, finesse: number): Sommet[] {
  const a = (cap: number, r: number): Sommet => ({ x: centre.x + r * Math.cos(cap), y: centre.y + r * Math.sin(cap) });
  function rayonDe(cap: number, attendu?: number): number {
    const max = portee(cap);
    if (max <= 0) return 0;
    if (libre(a(cap, max))) return max;
    let [dedans, dehors] = [0, max];
    if (attendu !== undefined && attendu + finesse / 2 < max) {
      if (libre(a(cap, Math.max(0, attendu - finesse / 2)))) dedans = Math.max(0, attendu - finesse / 2);
      else dehors = Math.max(0, attendu - finesse / 2);
      if (dedans && !libre(a(cap, attendu + finesse / 2))) return attendu;
    }
    while (dehors - dedans > finesse / 2) {
      const milieu = (dedans + dehors) / 2;
      if (libre(a(cap, milieu))) dedans = milieu;
      else dehors = milieu;
    }
    return dedans;
  }
  const bord: Sommet[] = [];
  function entre(c: number, r: number, d: number, s: number) {
    if ((d - c) * Math.max(r, s) <= 2 * finesse) return;
    const m = (c + d) / 2, droit = r * Math.sin(m - c) + s * Math.sin(d - m), corde = droit ? r * s * Math.sin(d - c) / droit : 0;
    const rayon = rayonDe(m, corde);
    if (Math.abs(rayon - corde) <= finesse && Math.abs(r - s) <= Math.max(r, s) / 2) return;
    entre(c, r, m, rayon);
    bord.push(a(m, rayon));
    entre(m, rayon, d, s);
  }
  let precedent: { cap: number; r: number } | undefined;
  for (const cap of caps) {
    const r = rayonDe(cap);
    if (precedent) entre(precedent.cap, precedent.r, cap, r);
    bord.push(a(cap, r));
    precedent = { cap, r };
  }
  return [{ x: centre.x, y: centre.y }, ...bord];
}

/** La part du segment `a`–`b` dans le disque, en fractions de `a` vers `b`. */
export function cordeDuDisque(centre: Sommet, rayon: number, a: Sommet, b: Sommet): [number, number][] {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, ecart = Math.hypot(a.x - centre.x, a.y - centre.y);
  if (!l2) return ecart <= rayon ? [[0, 1]] : [];
  const milieu = ((centre.x - a.x) * dx + (centre.y - a.y) * dy) / l2;
  const demi2 = (rayon ** 2 - (a.x + dx * milieu - centre.x) ** 2 - (a.y + dy * milieu - centre.y) ** 2) / l2;
  if (demi2 <= 0) return [];
  const debut = Math.max(0, milieu - Math.sqrt(demi2)), fin = Math.min(1, milieu + Math.sqrt(demi2));
  return fin > debut ? [[debut, fin]] : [];
}

/** Le recul (cases, en plan) d'une arête à un nœud, quand elle y fait l'angle `angle` (radians, en plan) avec la plus
 *  proche des lignes de toit qui y aboutissent : ce dont sa pose, large de `demi` de chaque côté, y déborderait sur le
 *  pan de la voisine ; nul passé l'angle droit. */
export const reculAuNoeud = (angle: number, demi: number): number => (angle >= Math.PI / 2 - 1e-6 ? 0 : demi / Math.tan(angle));
