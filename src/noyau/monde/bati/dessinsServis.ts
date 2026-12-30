/**
 * LE DESSIN SERVI D'UN MORCEAU : ses lots et les vantaux de ses portes en octets, calculés à la construction de la page et
 * lus au fil de la marche. Un en-tête JSON, puis chaque suite de valeurs au pas de sa précision, en écarts à ce que le reste du
 * dessin en annonce et octet par octet, ce qui la rend compressible. MyEdO/game#7374 #8044
 */
import type { LotDeBati } from './atelier';

export interface DessinDeMorceau {
  lots: LotDeBati[];
  /** Les lots du vantail ouvragé de chaque porte qui en a un, sous l'id de la porte. */
  vantaux: [porte: string, lots: LotDeBati[]][];
}

/** Les plus petits pas des positions (m) et des coordonnées de texture (motif) ; un lot plus étendu en prend un plus grand. */
const PAS_M = 1 / 2048, PAS_UV = 1 / 4096;
const RANGS = 65535;

type Entiers = Uint16Array | Uint32Array;
interface Cadre { min: number[]; pas: number }
/** `places` et `motifs` : combien de sommets ne reprennent pas la place, ou le motif, d'un autre. */
type LotEcrit = Pick<LotDeBati, 'tranche' | 'portee' | 'mat'> & { sommets: number; indices: number; larges: boolean; usure: boolean; place: Cadre; places: number; motif: Cadre; motifs: number; teintes: number };
interface EnTete { lots: LotEcrit[]; vantaux: [porte: string, combien: number][] }

/** `valeurs` par groupes de `n`, au pas `pas` au moins depuis leur minimum. */
function quantifier(valeurs: Float32Array, n: number, pas: number): { cadre: Cadre; rangs: Uint16Array } {
  const min = Array.from({ length: n }, () => Infinity), max = min.map(() => -Infinity);
  valeurs.forEach((v, i) => { min[i % n] = Math.min(min[i % n], v); max[i % n] = Math.max(max[i % n], v); });
  const cadre = { min, pas: Math.max(pas, ...max.map((m, i) => (m - min[i]) / RANGS)) };
  return { cadre, rangs: Uint16Array.from(valeurs, (v, i) => Math.min(RANGS, Math.round((v - min[i % n]) / cadre.pas))) };
}
const etaler = (rangs: Uint16Array, { min, pas }: Cadre) => Float32Array.from(rangs, (r, i) => min[i % min.length] + r * pas);

/** Range `valeurs`, `n` par sommet, dans `octets` à partir de `debut` : un canal après l'autre, l'octet faible avant le fort. */
function ranger(octets: Uint8Array, debut: number, valeurs: Entiers | Uint8Array, n: number): void {
  const combien = valeurs.length / n, large = valeurs.BYTES_PER_ELEMENT;
  for (let c = 0; c < n; c++) {
    let avant = 0;
    for (let i = 0; i < combien; i++) {
      const v = valeurs[i * n + c], ecart = v - avant;
      avant = v;
      for (let o = 0; o < large; o++) octets[debut + (c * large + o) * combien + i] = ecart >> (8 * o);
    }
  }
}
/** Relit dans `valeurs` ce que `ranger` a écrit. */
function relire<T extends Entiers | Uint8Array>(octets: Uint8Array, debut: number, valeurs: T, n: number): T {
  const combien = valeurs.length / n, large = valeurs.BYTES_PER_ELEMENT;
  for (let c = 0; c < n; c++) {
    let v = 0;
    for (let i = 0; i < combien; i++) {
      let ecart = 0;
      for (let o = 0; o < large; o++) ecart |= octets[debut + (c * large + o) * combien + i] << (8 * o);
      // le tableau replie la somme sur sa largeur
      valeurs[i * n + c] = v + ecart;
      v = valeurs[i * n + c];
    }
  }
  return valeurs;
}

const auxOctets = (t: Int8Array | Uint16Array) => new Uint8Array(t.buffer, t.byteOffset, t.byteLength);

/** Ce que les triangles d'un lot disent de ses sommets : ceux qui commencent une face, et ceux qui en ferment le parallélogramme, sous les trois autres. */
interface Plan { tetes: Uint8Array; angles: Int32Array }
function planDe(indices: Entiers, sommets: number): Plan {
  const tetes = new Uint8Array(sommets), angles = new Int32Array(3 * sommets).fill(-1);
  for (let j = 0; j < indices.length; j += 3) {
    const [a, b, c] = [indices[j], indices[j + 1], indices[j + 2]];
    if (b === a + 1) tetes[a] = 1;
    if (j && a === indices[j - 3] && b === indices[j - 1] && c === b + 1) angles.set([a, indices[j - 2], b], 3 * c);
  }
  return { tetes, angles };
}
/** La valeur `c` attendue du sommet `i`, sur les `n` de chacun : celle qui ferme son parallélogramme, sinon celle du sommet d'avant. */
function attendue(rangs: Uint16Array, n: number, { angles }: Plan, i: number, c: number): number {
  const a = angles[3 * i];
  if (a >= 0) return rangs[a * n + c] + rangs[angles[3 * i + 2] * n + c] - rangs[angles[3 * i + 1] * n + c];
  return i ? rangs[(i - 1) * n + c] : 0;
}
/** Un écart sur seize bits, les petits d'abord, quel que soit leur signe. */
const plier = (ecart: number) => { const e = (ecart << 16) >> 16; return (e << 1) ^ (e >> 31); };
const deplier = (e: number) => (e >> 1) ^ -(e & 1);
/** Le plus loin qu'un sommet reprend la valeur d'un autre. */
const RECUL = 255;

/** `rangs`, `n` par sommet : de combien de sommets reculer pour retrouver chacun, ou zéro, et l'écart des autres à leur valeur attendue, un canal après l'autre. */
function reprendre(rangs: Uint16Array, n: number, plan: Plan): { reculs: Uint8Array; ecarts: Uint16Array } {
  const reculs = new Uint8Array(rangs.length / n), ecarts = Array.from({ length: n }, (): number[] => []), derniers = new Map<number, number>();
  for (let i = 0; i < reculs.length; i++) {
    let cle = 0;
    for (let c = 0; c < n; c++) cle = cle * (RANGS + 1) + rangs[i * n + c];
    const recul = i - (derniers.get(cle) ?? -Infinity);
    derniers.set(cle, i);
    if (recul <= RECUL) reculs[i] = recul;
    else for (let c = 0; c < n; c++) ecarts[c].push(plier(rangs[i * n + c] - attendue(rangs, n, plan, i, c)));
  }
  return { reculs, ecarts: Uint16Array.from(ecarts.flat()) };
}
/** Ce que `reprendre` a reçu. */
function rendre(reculs: Uint8Array, ecarts: Uint16Array, n: number, plan: Plan): Uint16Array {
  const rangs = new Uint16Array(reculs.length * n), nouveaux = ecarts.length / n;
  let k = 0;
  for (let i = 0; i < reculs.length; i++) {
    for (let c = 0; c < n; c++) rangs[i * n + c] = reculs[i] ? rangs[(i - reculs[i]) * n + c] : attendue(rangs, n, plan, i, c) + deplier(ecarts[c * nouveaux + k]);
    if (!reculs[i]) k++;
  }
  return rangs;
}

/** Les trois canaux attendus de la normale du sommet `i` : celle de la face qu'il commence, sinon celle du sommet d'avant. */
function normaleAttendue(places: Uint16Array, normales: Int8Array, { tetes }: Plan, i: number): readonly [number, number, number] {
  if (!tetes[i] || 3 * i + 8 >= places.length) return i ? [normales[4 * i - 4], normales[4 * i - 3], normales[4 * i - 2]] : [0, 0, 0];
  const e = (s: number, c: number) => places[3 * (i + s) + c] - places[3 * (i + 1) + c];
  const x = e(2, 1) * e(0, 2) - e(2, 2) * e(0, 1), y = e(2, 2) * e(0, 0) - e(2, 0) * e(0, 2), z = e(2, 0) * e(0, 1) - e(2, 1) * e(0, 0);
  const k = 127 / (Math.sqrt(x * x + y * y + z * z) || 1);
  return [Math.round(x * k), Math.round(y * k), Math.round(z * k)];
}
/** Les écarts des `normales` à leur valeur attendue, un canal après l'autre. */
function ecartsDesNormales(normales: Int8Array, places: Uint16Array, plan: Plan): Int8Array {
  const n = normales.length / 4, ecarts = new Int8Array(3 * n);
  for (let i = 0; i < n; i++) normaleAttendue(places, normales, plan, i).forEach((v, c) => { ecarts[c * n + i] = normales[4 * i + c] - v; });
  return ecarts;
}
/** Les normales dont `ecartsDesNormales` a rendu les `ecarts`. */
function normalesDes(ecarts: Int8Array, places: Uint16Array, plan: Plan): Int8Array {
  const n = ecarts.length / 3, normales = new Int8Array(4 * n);
  for (let i = 0; i < n; i++) normaleAttendue(places, normales, plan, i).forEach((v, c) => { normales[4 * i + c] = v + ecarts[c * n + i]; });
  return normales;
}

/** Le rang de la couleur de chaque sommet parmi les `teintes` du lot. */
function teinter(couleurs: Uint16Array): { teintes: Uint16Array; rangs: Uint16Array } {
  const teintes: number[] = [], connues = new Map<string, number>();
  const rangs = Uint16Array.from({ length: couleurs.length / 3 }, (_, i) => {
    const teinte = couleurs.subarray(3 * i, 3 * i + 3), cle = teinte.join();
    let rang = connues.get(cle);
    if (rang === undefined) {
      connues.set(cle, (rang = connues.size));
      teintes.push(...teinte);
    }
    return rang;
  });
  return { teintes: Uint16Array.from(teintes), rangs };
}

/** Les octets de `dessin`. */
export function ecrireLeDessin({ lots, vantaux }: DessinDeMorceau): Uint8Array<ArrayBuffer> {
  /** Chaque suite, et le nombre de ses canaux que `ranger` sépare, ou zéro si elle l'est déjà. */
  const suites: [Entiers | Uint8Array, canaux: number][] = [];
  const ecrire = (l: LotDeBati): LotEcrit => {
    const place = quantifier(l.positions, 3, PAS_M), motif = quantifier(l.uv, 2, PAS_UV), sommets = l.positions.length / 3, plan = planDe(l.indices, sommets);
    const places = reprendre(place.rangs, 3, plan), motifs = reprendre(motif.rangs, 2, plan), { teintes, rangs } = teinter(l.couleurs);
    suites.push([l.indices, 3], [places.reculs, 0], [auxOctets(places.ecarts), 0], [motifs.reculs, 0], [auxOctets(motifs.ecarts), 0], [auxOctets(ecartsDesNormales(l.normales, place.rangs, plan)), 0], [teintes, 3], [rangs, 1]);
    if (l.usures) suites.push([l.usures, 4]);
    return {
      tranche: l.tranche, portee: l.portee, mat: l.mat, sommets, indices: l.indices.length, larges: l.indices instanceof Uint32Array, usure: !!l.usures,
      place: place.cadre, places: places.ecarts.length / 3, motif: motif.cadre, motifs: motifs.ecarts.length / 2, teintes: teintes.length / 3,
    };
  };
  const enTete: EnTete = { lots: [...lots, ...vantaux.flatMap(([, siens]) => siens)].map(ecrire), vantaux: vantaux.map(([porte, siens]) => [porte, siens.length]) };
  const tete = new TextEncoder().encode(JSON.stringify(enTete));
  const octets = new Uint8Array(4 + tete.length + suites.reduce((n, [s]) => n + s.byteLength, 0));
  new DataView(octets.buffer).setUint32(0, tete.length, true);
  octets.set(tete, 4);
  let debut = 4 + tete.length;
  for (const [suite, n] of suites) {
    if (n) ranger(octets, debut, suite, n);
    else octets.set(suite, debut);
    debut += suite.byteLength;
  }
  return octets;
}

/** Le dessin que portent `tampon`, les octets d'`ecrireLeDessin`. */
export function lireLeDessin(tampon: ArrayBuffer): DessinDeMorceau {
  const octets = new Uint8Array(tampon), longueur = new DataView(tampon).getUint32(0, true);
  const enTete = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + longueur))) as EnTete;
  let debut = 4 + longueur;
  const suite = <T extends Entiers | Uint8Array>(valeurs: T, n: number): T => {
    relire(octets, debut, valeurs, n);
    debut += valeurs.byteLength;
    return valeurs;
  };
  const brute = (n: number) => octets.slice(debut, (debut += n));
  const lots = enTete.lots.map(({ tranche, portee, mat, sommets, indices: triangles, larges, usure, place, places, motif, motifs, teintes }): LotDeBati => {
    const indices = suite(larges ? new Uint32Array(triangles) : new Uint16Array(triangles), 3), plan = planDe(indices, sommets);
    const rangsDe = (n: number, nouveaux: number) => { const reculs = brute(sommets); return rendre(reculs, new Uint16Array(brute(2 * n * nouveaux).buffer), n, plan); };
    const ici = rangsDe(3, places), uv = rangsDe(2, motifs), normales = normalesDes(new Int8Array(brute(3 * sommets).buffer), ici, plan), palette = suite(new Uint16Array(3 * teintes), 3), couleurs = suite(new Uint16Array(sommets), 1);
    return {
      tranche, portee, mat, positions: etaler(ici, place), normales, couleurs: Uint16Array.from({ length: 3 * sommets }, (_, i) => palette[3 * couleurs[Math.floor(i / 3)] + (i % 3)]),
      uv: etaler(uv, motif), indices, ...(usure && { usures: suite(new Uint8Array(4 * sommets), 4) }),
    };
  });
  let rang = lots.length - enTete.vantaux.reduce((n, [, combien]) => n + combien, 0);
  const propres = lots.slice(0, rang);
  return { lots: propres, vantaux: enTete.vantaux.map(([porte, combien]) => [porte, lots.slice(rang, rang += combien)]) };
}
