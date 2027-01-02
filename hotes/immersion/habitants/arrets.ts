/** OÙ L'ON S'ARRÊTE ET QUI L'ON SUIT : les points où l'on se tient devant une adresse, et la trace de qui mène une file. */
import type { PointDeVille as Point } from '../../../src/noyau/index';
import type { AdresseDeVille } from '../adresses';
import { distance } from './presence';

/** Où un passant se tient, et d'où à où il passe. */
export interface Marche {
  libre: (x: number, z: number) => boolean;
  /** Hors des portes : où l'on s'arrête devant l'adresse d'un seuil. */
  stationnement: (x: number, z: number) => boolean;
  passe: (de: Point, vers: Point) => boolean;
  arriveeLibre: (x: number, z: number) => Point;
}
/** À quelles distances (m) d'une adresse on s'y tient, et l'écart de deux qui s'y tiennent. */
const DE_M = 1.9, A_M = 12, ECART_M = 1.1;

/** Par adresse et par rang, le point où l'on s'y tient, tourné vers elle ; `undefined` : il n'y a plus de place. */
export function devantLesAdresses({ libre, stationnement, passe, arriveeLibre }: Marche, adresses: ReadonlyMap<string, AdresseDeVille>, seuils: ReadonlySet<string>) {
  const pris: Point[] = [], rangs = new Map<string, Generator<Point & { cap: number }>>(), tenus = new Map<string, (Point & { cap: number })[]>();
  function* autour({ id, arrivee }: AdresseDeVille) {
    const admissible = seuils.has(id) ? stationnement : libre, angle = arrivee.lacet * Math.PI / 180, origine = arriveeLibre(arrivee.x, arrivee.z);
    for (let r = DE_M; r <= A_M; r += 0.7) {
      const n = Math.ceil(2 * Math.PI * r / 0.72);
      for (let k = 0; k < n; k++) {
        const a = angle + (k % 2 ? -1 : 1) * (0.24 + Math.floor(k / 2) * 2 * Math.PI / n), point = { x: origine.x + Math.sin(a) * r, z: origine.z - Math.cos(a) * r };
        if (!admissible(point.x, point.z) || pris.some((p) => distance(p, point) <= ECART_M) || !passe(origine, point)) continue;
        pris.push(point);
        yield { ...point, cap: Math.atan2(origine.x - point.x, origine.z - point.z) };
      }
    }
  }
  return (id: string, rang: number): (Point & { cap: number }) | undefined => {
    let siens = tenus.get(id);
    if (!siens) {
      tenus.set(id, siens = []);
      rangs.set(id, autour(adresses.get(id)!));
    }
    while (siens.length <= rang) {
      const suivant = rangs.get(id)!.next();
      if (suivant.done) return undefined;
      siens.push(suivant.value);
    }
    return siens[rang];
  };
}

/** L'écart (m) de deux pas retenus. */
const PAS_M = 0.2;

/** Les pas de qui mène une file, du plus ancien au dernier ; vides tant qu'il n'en a pas fait. */
export function suivreLaTrace({ libre, passe }: Pick<Marche, 'libre' | 'passe'>) {
  let pas: Point[] = [];
  return {
    /** Il se tient en `ici` ; `longueurM` : ce que la file couvre derrière lui, d'abord rangée en ligne droite où la rue le permet. */
    noter(ici: Point & { cap: number }, longueurM: number) {
      const dernier = pas[pas.length - 1];
      if (!dernier) {
        for (let k = 0; k < 16 && !pas.length; k++) {
          const a = ici.cap + Math.PI + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 8, l = longueurM + PAS_M;
          const queue = { x: ici.x + Math.sin(a) * l, z: ici.z + Math.cos(a) * l };
          if (libre(queue.x, queue.z) && passe(queue, ici)) pas = [queue];
        }
      }
      if (dernier && distance(dernier, ici) < PAS_M) return;
      pas.push({ x: ici.x, z: ici.z });
      if (pas.length > 2 + 2 * longueurM / PAS_M) pas.shift();
    },
    /** Le point de ses pas à `d` mètres derrière `ici`. */
    derriere(ici: Point, d: number): Point | undefined {
      let avant = ici, reste = d;
      for (let i = pas.length - 1; i >= 0; i--) {
        const l = distance(avant, pas[i]);
        if (l >= reste) return { x: avant.x + (pas[i].x - avant.x) * reste / (l || 1), z: avant.z + (pas[i].z - avant.z) * reste / (l || 1) };
        reste -= l;
        avant = pas[i];
      }
      return undefined;
    },
  };
}
