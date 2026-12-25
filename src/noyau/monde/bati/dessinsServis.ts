/**
 * LE DESSIN SERVI D'UN MORCEAU : ses lots et les vantaux de ses portes en octets, calculés à la construction de la page et
 * lus au fil de la marche. Un en-tête JSON, puis chaque suite de valeurs au pas de sa précision, en écarts d'un sommet au
 * suivant et octet par octet, ce qui la rend compressible. MyEdO/game#7374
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
type LotEcrit = Pick<LotDeBati, 'tranche' | 'portee' | 'mat'> & { sommets: number; indices: number; larges: boolean; usure: boolean; place: Cadre; motif: Cadre };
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
function ranger(octets: Uint8Array, debut: number, valeurs: Entiers | Uint8Array, n: number): number {
  const combien = valeurs.length / n, large = valeurs.BYTES_PER_ELEMENT;
  for (let c = 0; c < n; c++) {
    let avant = 0;
    for (let i = 0; i < combien; i++) {
      const v = valeurs[i * n + c], ecart = v - avant;
      avant = v;
      for (let o = 0; o < large; o++) octets[debut + (c * large + o) * combien + i] = ecart >> (8 * o);
    }
  }
  return debut + valeurs.byteLength;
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

const auxOctets = (t: Int8Array) => new Uint8Array(t.buffer, t.byteOffset, t.byteLength);

/** Les octets de `dessin`. */
export function ecrireLeDessin({ lots, vantaux }: DessinDeMorceau): Uint8Array<ArrayBuffer> {
  const suites: [Entiers | Uint8Array, number][] = [];
  const ecrire = (l: LotDeBati): LotEcrit => {
    const place = quantifier(l.positions, 3, PAS_M), motif = quantifier(l.uv, 2, PAS_UV);
    suites.push([place.rangs, 3], [motif.rangs, 2], [auxOctets(l.normales), 4], [l.couleurs, 3], [l.indices, 3]);
    if (l.usures) suites.push([l.usures, 2]);
    return { tranche: l.tranche, portee: l.portee, mat: l.mat, sommets: l.positions.length / 3, indices: l.indices.length, larges: l.indices instanceof Uint32Array, usure: !!l.usures, place: place.cadre, motif: motif.cadre };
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
  const octets = new Uint8Array(tampon), longueur = new DataView(tampon).getUint32(0, true);
  const enTete = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + longueur))) as EnTete;
  let debut = 4 + longueur;
  const suite = <T extends Entiers | Uint8Array>(valeurs: T, n: number): T => {
    relire(octets, debut, valeurs, n);
    debut += valeurs.byteLength;
    return valeurs;
  };
  const lots = enTete.lots.map(({ tranche, portee, mat, sommets, indices, larges, usure, place, motif }): LotDeBati => ({
    tranche, portee, mat,
    positions: etaler(suite(new Uint16Array(3 * sommets), 3), place),
    uv: etaler(suite(new Uint16Array(2 * sommets), 2), motif),
    normales: new Int8Array(suite(new Uint8Array(4 * sommets), 4).buffer),
    couleurs: suite(new Uint16Array(3 * sommets), 3),
    indices: suite(larges ? new Uint32Array(indices) : new Uint16Array(indices), 3),
    ...(usure && { usures: suite(new Uint8Array(2 * sommets), 2) }),
  }));
  let rang = lots.length - enTete.vantaux.reduce((n, [, combien]) => n + combien, 0);
  const propres = lots.slice(0, rang);
  return { lots: propres, vantaux: enTete.vantaux.map(([porte, combien]) => [porte, lots.slice(rang, rang += combien)]) };
}
