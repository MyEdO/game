/**
 * LE DESSIN SERVI D'UN MORCEAU : ses lots et les vantaux de ses portes en octets, calculés à la construction de la page et
 * lus au fil de la marche. Un en-tête JSON, puis des suites de valeurs, octet par octet. Une maison est faite de pavés : la
 * place et le motif d'un sommet se déduisent presque toujours de ceux d'avant, et seul ce qui ne se déduit pas s'écrit ; de
 * même ses normales, qui se retirent de ses triangles. MyEdO/game#7374
 */
import type { LotDeBati } from './atelier';
import { normales } from './normalesDuLot';

export interface DessinDeMorceau {
  lots: LotDeBati[];
  /** Les lots du vantail ouvragé de chaque porte qui en a un, sous l'id de la porte. */
  vantaux: [porte: string, lots: LotDeBati[]][];
}

/** Les pas des positions (m) et des coordonnées de texture (motif). */
const PAS_M = 1 / 1024, PAS_UV = 1 / 1024;
/** L'écart, en pas et par canal, sous lequel une valeur déduite tient lieu de la vraie. */
const ECART_M = 1, ECART_UV = 2, ECART_NORMALE = 6;
/** Les sommets d'avant où chercher la même place, ou la même arête. */
const FENETRE = 64;
/** Les échelles (motifs par mètre) d'un lot, et les sens où une arête mesurée se reporte sur le motif. */
const ECHELLES = 4, SENS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** L'arête (m) sous laquelle son échelle se lit mal. */
const ARETE_SURE_M = 0.2;

/** Comment un sommet se déduit : 0, il s'écrit ; puis la place d'un sommet d'avant ; puis le sommet d'avant suivi d'une arête
 *  déjà vue, dans son sens ou à rebours ; puis, pour le motif seul, suivi de la longueur de l'arête à l'une des échelles. */
const MEME = 0, ARETE = FENETRE, REBOURS = 2 * FENETRE, MESURE = 3 * FENETRE;

type LotEcrit = Pick<LotDeBati, 'tranche' | 'portee' | 'mat'> & {
  sommets: number; indices: number; larges: boolean; usure: boolean; teintes: number;
  /** Les places et les motifs écrits : ceux d'un premier sommet de face, ceux des suivants. */
  places: [number, number]; motifs: [number, number];
  echelles: number[]; pente: number;
};
interface EnTete { lots: LotEcrit[]; vantaux: [porte: string, combien: number][] }

/** Par sommet, 1 s'il ouvre une face : aucun triangle ne va d'une face à l'autre. */
function ouvertures(indices: ArrayLike<number>, sommets: number): Uint8Array {
  const ouvre = new Uint8Array(sommets);
  let fin = -1;
  for (let i = 0; i < indices.length; i += 3) {
    const bas = Math.min(indices[i], indices[i + 1], indices[i + 2]);
    if (bas > fin) ouvre[bas] = 1;
    fin = Math.max(fin, indices[i], indices[i + 1], indices[i + 2]);
  }
  return ouvre;
}

/** Des valeurs de `n` canaux dans l'ordre des sommets, que `predire` déduit de celles d'avant, à `ecart` près. */
interface Suite {
  n: 2 | 3;
  ecart: number;
  ouvre: Uint8Array;
  /** Ce que le `mode` au-delà de `MESURE` ajoute au canal `c` du sommet d'avant `i`. */
  mesurer?: (i: number, mode: number, c: number) => number;
  mesures: number;
  /** La part du premier canal que porte le second, à l'ouverture d'une face ; sans elle, une ouverture s'écrit depuis la précédente. */
  pente?: number;
}
/** Le canal `c` du sommet `i` de `v`, déduit au `mode`. */
function deduire(v: Int32Array, { n, mesurer }: Suite, i: number, mode: number, c: number): number {
  if (mode <= ARETE) return v[(i - mode + MEME) * n + c];
  if (mode > MESURE) return v[(i - 1) * n + c] + mesurer!(i, mode - MESURE - 1, c);
  const rebours = mode > REBOURS, d = mode - (rebours ? REBOURS : ARETE), arete = v[(i - d) * n + c] - v[(i - d - 1) * n + c];
  return v[(i - 1) * n + c] + (rebours ? -arete : arete);
}
/** Ce dont s'écrit l'écart du canal `c` du sommet `i`, faute de se déduire. */
function reference(v: Int32Array, { n, ouvre, pente }: Suite, i: number, c: number, face: number): number {
  if (!ouvre[i]) return i ? v[(i - 1) * n + c] : 0;
  if (pente === undefined) return face < 0 ? 0 : v[face * n + c];
  return c ? Math.round(pente * v[i * n]) : 0;
}
/** Remplace `v` par ce que `relever` en relira. Rend le mode de chaque sommet, et les écarts écrits des ouvertures et des suivants. */
function abreger(v: Int32Array, suite: Suite): { modes: Uint8Array; ecrits: [number[], number[]] } {
  const { n, ecart, ouvre, mesures } = suite, sommets = v.length / n, modes = new Uint8Array(sommets), ecrits: [number[], number[]] = [[], []];
  const derniers = MESURE + mesures;
  let face = -1;
  for (let i = 0; i < sommets; i++) {
    const convient = (mode: number) => {
      for (let c = 0; c < n; c++) if (Math.abs(deduire(v, suite, i, mode, c) - v[i * n + c]) > ecart) return false;
      return true;
    };
    let mode = 0;
    for (let d = 1; !mode && d <= FENETRE && d <= i; d++) if (convient(d)) mode = d;
    if (!ouvre[i]) {
      for (let m = MESURE + 1; !mode && m <= derniers; m++) if (convient(m)) mode = m;
      for (let d = 1; !mode && d <= FENETRE && d < i; d++) mode = convient(REBOURS + d) ? REBOURS + d : convient(ARETE + d) ? ARETE + d : 0;
    }
    modes[i] = mode;
    for (let c = 0; c < n; c++) {
      if (mode) v[i * n + c] = deduire(v, suite, i, mode, c);
      else ecrits[ouvre[i] ? 0 : 1].push(v[i * n + c] - reference(v, suite, i, c, face));
    }
    if (ouvre[i]) face = i;
  }
  return { modes, ecrits };
}
/** Relit les valeurs qu'`abreger` a laissées. */
function relever(modes: Uint8Array, ecrits: readonly [Int32Array, Int32Array], suite: Suite): Int32Array {
  const { n, ouvre } = suite, v = new Int32Array(modes.length * n), lus = [0, 0];
  let face = -1;
  for (let i = 0; i < modes.length; i++) {
    const mode = modes[i], source = ouvre[i] ? 0 : 1;
    for (let c = 0; c < n; c++) v[i * n + c] = mode ? deduire(v, suite, i, mode, c) : reference(v, suite, i, c, face) + ecrits[source][lus[source]++];
    if (ouvre[i]) face = i;
  }
  return v;
}

const suiteDesPlaces = (ouvre: Uint8Array): Suite => ({ n: 3, ecart: ECART_M, ouvre, mesures: 0 });
/** La longueur (pas) de l'arête qui finit au sommet `i`. */
const longueur = (places: Int32Array, i: number): number => {
  const [x, y, z] = [0, 1, 2].map((c) => places[3 * i + c] - places[3 * i - 3 + c]);
  return Math.sqrt(x * x + y * y + z * z);
};
function suiteDesMotifs(ouvre: Uint8Array, places: Int32Array, echelles: readonly number[], pente: number): Suite {
  const pas = echelles.map((e) => (e * PAS_M) / PAS_UV);
  return { n: 2, ecart: ECART_UV, ouvre, mesures: pas.length * SENS.length, pente, mesurer: (i, mesure, c) => Math.round(longueur(places, i) * pas[mesure >> 2]) * SENS[mesure & 3][c] };
}
const mediane = (valeurs: number[]) => valeurs.sort((a, b) => a - b)[valeurs.length >> 1];
/** Les échelles les plus fréquentes d'un lot, et la pente du motif à l'ouverture de ses faces. */
function reglesDuMotif(motifs: Int32Array, places: Int32Array, ouvre: Uint8Array): { echelles: number[]; pente: number } {
  const parEchelle = new Map<number, number[]>(), pentes: number[] = [];
  ouvre.forEach((ouverture, i) => {
    const u = motifs[2 * i], v = motifs[2 * i + 1];
    if (ouverture) {
      if (u > 0.1 / PAS_UV) pentes.push(v / u);
      return;
    }
    const du = Math.abs(u - motifs[2 * i - 2]), dv = Math.abs(v - motifs[2 * i - 1]), l = longueur(places, i);
    if (Math.min(du, dv) > ECART_UV || l < ARETE_SURE_M / PAS_M) return;
    const echelle = (Math.max(du, dv) * PAS_UV) / (l * PAS_M), cle = Math.round(100 * echelle), lues = parEchelle.get(cle);
    if (lues) lues.push(echelle);
    else parEchelle.set(cle, [echelle]);
  });
  const echelles = [...parEchelle.values()].sort((a, b) => b.length - a.length).slice(0, ECHELLES).map((lues) => +mediane(lues).toFixed(5));
  return { echelles, pente: pentes.length ? +mediane(pentes).toFixed(4) : 0 };
}

/** Remplace `v`, les normales d'un lot, par leur écart à celles de ses triangles, nul s'il ne se voit pas ; `sens` −1 les rend. */
function deduireLesNormales(v: Int8Array, places: Float32Array, indices: LotDeBati['indices'], mat: string, sens: 1 | -1): Int8Array {
  const prevues = normales(places, indices, mat);
  for (let i = 0; i < v.length; i += 4) {
    const ecarts = [0, 1, 2].map((c) => v[i + c] - sens * prevues[i + c]), tait = sens > 0 && ecarts.every((e) => Math.abs(e) <= ECART_NORMALE);
    ecarts.forEach((e, c) => { v[i + c] = tait ? 0 : e; });
  }
  return v;
}

type Entiers = Uint8Array | Uint16Array | Uint32Array;
/** Un entier signé rangé parmi les naturels, les plus petits d'abord. */
const replier = (v: number) => (v << 1) ^ (v >> 31);
const etendre = (v: number) => (v >>> 1) ^ -(v & 1);
const ecartsEcrits = (valeurs: readonly number[]) => Uint32Array.from(valeurs, replier);
const enPas = (valeurs: Float32Array, pas: number) => Int32Array.from(valeurs, (v) => Math.round(v / pas));
const enValeurs = (rangs: Int32Array, pas: number) => Float32Array.from(rangs, (r) => r * pas);
const auxOctets = (t: Int8Array) => new Uint8Array(t.buffer, t.byteOffset, t.byteLength);

/** Range `valeurs`, `n` par sommet, dans `octets` à partir de `debut` : un canal après l'autre, l'octet faible avant le fort. */
function ranger(octets: Uint8Array, debut: number, valeurs: Entiers, n: number): number {
  const combien = valeurs.length / n, large = valeurs.BYTES_PER_ELEMENT;
  for (let c = 0; c < n; c++) for (let i = 0; i < combien; i++) {
    for (let o = 0; o < large; o++) octets[debut + (c * large + o) * combien + i] = valeurs[i * n + c] >>> (8 * o);
  }
  return debut + valeurs.byteLength;
}
/** Relit dans `valeurs` ce que `ranger` a écrit. */
function relire<T extends Entiers>(octets: Uint8Array, debut: number, valeurs: T, n: number): T {
  const combien = valeurs.length / n, large = valeurs.BYTES_PER_ELEMENT;
  for (let c = 0; c < n; c++) for (let i = 0; i < combien; i++) {
    let v = 0;
    for (let o = 0; o < large; o++) v |= octets[debut + (c * large + o) * combien + i] << (8 * o);
    valeurs[i * n + c] = v;
  }
  return valeurs;
}
/** `valeurs`, chacune en écart à celle de `n` rangs avant, et leur retour dans `lues`. */
const enEcarts = (valeurs: Entiers, n: number) => Uint32Array.from(valeurs, (v, i) => replier(v - (i < n ? 0 : valeurs[i - n])));
function desEcarts<T extends Entiers>(ecarts: Int32Array, lues: T, n: number): T {
  ecarts.forEach((e, i) => { lues[i] = e + (i < n ? 0 : lues[i - n]); });
  return lues;
}

/** Les octets de `dessin`. */
export function ecrireLeDessin({ lots, vantaux }: DessinDeMorceau): Uint8Array<ArrayBuffer> {
  const suites: [Entiers, number][] = [];
  const ecrire = (l: LotDeBati): LotEcrit => {
    const sommets = l.positions.length / 3, ouvre = ouvertures(l.indices, sommets), places = enPas(l.positions, PAS_M), motifs = enPas(l.uv, PAS_UV);
    const p = abreger(places, suiteDesPlaces(ouvre)), regles = reglesDuMotif(motifs, places, ouvre), m = abreger(motifs, suiteDesMotifs(ouvre, places, regles.echelles, regles.pente));
    const palette = new Map<string, number>(), rangs = new Uint16Array(sommets);
    for (let i = 0; i < sommets; i++) {
      const teinte = l.couleurs.subarray(3 * i, 3 * i + 3).join();
      if (!palette.has(teinte)) palette.set(teinte, palette.size);
      rangs[i] = palette.get(teinte)!;
    }
    suites.push([enEcarts(l.indices, 3), 3], [p.modes, 1], [ecartsEcrits(p.ecrits[0]), 3], [ecartsEcrits(p.ecrits[1]), 3], [m.modes, 1], [ecartsEcrits(m.ecrits[0]), 2], [ecartsEcrits(m.ecrits[1]), 2],
      [auxOctets(deduireLesNormales(l.normales.slice(), enValeurs(places, PAS_M), l.indices, l.mat, 1)), 4], [Uint16Array.from([...palette.keys()].flatMap((t) => t.split(',').map(Number))), 3], [rangs, 1]);
    if (l.usures) suites.push([enEcarts(l.usures, 4), 4]);
    return {
      tranche: l.tranche, portee: l.portee, mat: l.mat, sommets, indices: l.indices.length, larges: l.indices instanceof Uint32Array, usure: !!l.usures, teintes: palette.size,
      places: [p.ecrits[0].length, p.ecrits[1].length], motifs: [m.ecrits[0].length, m.ecrits[1].length], ...regles,
    };
  };
  const enTete: EnTete = { lots: [...lots, ...vantaux.flatMap(([, siens]) => siens)].map(ecrire), vantaux: vantaux.map(([porte, siens]) => [porte, siens.length]) };
  const tete = new TextEncoder().encode(JSON.stringify(enTete));
  const octets = new Uint8Array(4 + tete.length + suites.reduce((n, [s]) => n + s.byteLength, 0));
  new DataView(octets.buffer).setUint32(0, tete.length, true);
  octets.set(tete, 4);
  let debut = 4 + tete.length;
  for (const [suite, n] of suites) debut = ranger(octets, debut, suite, n);
  return octets;
}

/** Le dessin que portent `tampon`, les octets d'`ecrireLeDessin`. */
export function lireLeDessin(tampon: ArrayBuffer): DessinDeMorceau {
  const octets = new Uint8Array(tampon), longueurDeTete = new DataView(tampon).getUint32(0, true);
  const enTete = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + longueurDeTete))) as EnTete;
  let debut = 4 + longueurDeTete;
  const suite = <T extends Entiers>(valeurs: T, n: number): T => {
    relire(octets, debut, valeurs, n);
    debut += valeurs.byteLength;
    return valeurs;
  };
  const ecarts = (combien: number, n: number) => Int32Array.from(suite(new Uint32Array(combien), n), etendre);
  const lots = enTete.lots.map(({ tranche, portee, mat, sommets, indices: combien, larges, usure, teintes, places: [pOuvertures, pSuivants], motifs: [mOuvertures, mSuivants], echelles, pente }): LotDeBati => {
    const indices = desEcarts(ecarts(combien, 3), larges ? new Uint32Array(combien) : new Uint16Array(combien), 3);
    const ouvre = ouvertures(indices, sommets), places = relever(suite(new Uint8Array(sommets), 1), [ecarts(pOuvertures, 3), ecarts(pSuivants, 3)], suiteDesPlaces(ouvre)), positions = enValeurs(places, PAS_M);
    const uv = enValeurs(relever(suite(new Uint8Array(sommets), 1), [ecarts(mOuvertures, 2), ecarts(mSuivants, 2)], suiteDesMotifs(ouvre, places, echelles, pente)), PAS_UV);
    const normalesLues = deduireLesNormales(new Int8Array(suite(new Uint8Array(4 * sommets), 4).buffer), positions, indices, mat, -1);
    const palette = suite(new Uint16Array(3 * teintes), 3), couleurs = new Uint16Array(3 * sommets);
    suite(new Uint16Array(sommets), 1).forEach((rang, i) => { for (let c = 0; c < 3; c++) couleurs[3 * i + c] = palette[3 * rang + c]; });
    return { tranche, portee, mat, positions, uv, normales: normalesLues, couleurs, indices, ...(usure && { usures: desEcarts(ecarts(4 * sommets, 4), new Uint8Array(4 * sommets), 4) }) };
  });
  let rang = lots.length - enTete.vantaux.reduce((n, [, combien]) => n + combien, 0);
  const propres = lots.slice(0, rang);
  return { lots: propres, vantaux: enTete.vantaux.map(([porte, combien]) => [porte, lots.slice(rang, rang += combien)]) };
}
