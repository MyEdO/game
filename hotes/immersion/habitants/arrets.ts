/** OÙ L'ON S'ARRÊTE ET QUI L'ON SUIT : les points où l'on se tient devant un lieu, et la trace de qui mène une file. */
import type { PointDeVille as Point, PointDuChemin, RefDeTenue } from '../../../src/noyau/index';
import { distance } from './presence';

/** Où un passant se tient, et d'où à où il passe. */
export interface Marche {
  libre: (x: number, z: number) => boolean;
  /** Hors des portes : où l'on s'arrête devant un seuil. */
  stationnement: (x: number, z: number) => boolean;
  passe: (de: Point, vers: Point & { solM?: number }) => boolean;
  arriveeLibre: (x: number, z: number) => Point;
}
/** À quelles distances (m) d'un lieu on s'y tient, d'un étal on s'y sert, et l'écart de deux qui s'y tiennent. */
const DE_M = 1.9, A_M = 12, D_UN_ETAL_M = 4, ECART_M = 1.1;
/** Sur une place ouverte, ceux qui font cercle ; les suivants s'y dispersent, d'un pas (m) à chacun, jusqu'à tant de mètres. */
const ANGLE_D_OR = Math.PI * (3 - Math.sqrt(5)), EN_CERCLE = 12, DISPERSION_M = 3.2, AU_LARGE_M = 30;

/** Par lieu et par rang, le point où l'on se tient devant lui, tourné vers lui ; `undefined` : il n'y a plus de place. `ancre` dit d'où il s'aborde, et son cap en degrés ; `seuils`, les adresses qui ont une porte. */
export function devantLesLieux({ libre, stationnement, passe, arriveeLibre }: Marche, ancre: (ref: RefDeTenue) => Point & { lacet?: number }, seuils: ReadonlySet<string>) {
  const pris: Point[] = [], rangs = new Map<string, Generator<Point & { cap: number }>>(), tenus = new Map<string, (Point & { cap: number })[]>();
  function* autour(ref: RefDeTenue) {
    const ici = ancre(ref), etal = 'place' in ref, porte = 'local' in ref || ('adresse' in ref && seuils.has(ref.adresse));
    const admissible = porte ? stationnement : libre, angle = (ici.lacet ?? 0) * Math.PI / 180, origine = etal ? ici : arriveeLibre(ici.x, ici.z);
    let rang = 0;
    for (let r = DE_M; r <= (etal ? D_UN_ETAL_M : A_M) && (porte || etal || rang < EN_CERCLE); r += 0.7) {
      const n = Math.ceil(2 * Math.PI * r / 0.72);
      for (let k = 0; k < n; k++) {
        const a = angle + (k % 2 ? -1 : 1) * (0.24 + Math.floor(k / 2) * 2 * Math.PI / n), point = { x: origine.x + Math.sin(a) * r, z: origine.z - Math.cos(a) * r };
        if (!admissible(point.x, point.z) || pris.some((p) => distance(p, point) <= ECART_M) || (!etal && !passe(origine, point))) continue;
        pris.push(point);
        rang++;
        yield { ...point, cap: Math.atan2(origine.x - point.x, origine.z - point.z) };
      }
    }
    if (porte || etal) return;
    for (let k = 1, r: number; (r = DE_M + DISPERSION_M * Math.sqrt(k)) <= AU_LARGE_M; k += 0.5) {
      const a = angle + 2 * k * ANGLE_D_OR, point = { x: origine.x + Math.sin(a) * r, z: origine.z - Math.cos(a) * r };
      if (!libre(point.x, point.z) || pris.some((p) => distance(p, point) <= ECART_M) || !passe(origine, point)) continue;
      pris.push(point);
      yield { ...point, cap: a * ANGLE_D_OR };
    }
  }
  return (ref: RefDeTenue, rang: number): (Point & { cap: number }) | undefined => {
    const id = JSON.stringify(ref);
    let siens = tenus.get(id);
    if (!siens) {
      tenus.set(id, siens = []);
      rangs.set(id, autour(ref));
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
  let pas: PointDuChemin[] = [];
  return {
    /** Il se tient en `ici` ; `longueurM` : ce que la file couvre derrière lui, d'abord rangée en ligne droite où la rue le permet. */
    noter(ici: PointDuChemin & { cap: number }, longueurM: number) {
      const dernier = pas[pas.length - 1];
      if (!dernier) {
        for (let k = 0; k < 16 && !pas.length; k++) {
          const a = ici.cap + Math.PI + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 8, l = longueurM + PAS_M;
          const queue = { x: ici.x + Math.sin(a) * l, z: ici.z + Math.cos(a) * l };
          if (libre(queue.x, queue.z) && passe(queue, ici)) pas = [queue];
        }
      }
      if (dernier && distance(dernier, ici) < PAS_M) return;
      pas.push({ x: ici.x, z: ici.z, pontM: ici.pontM });
      if (pas.length > 2 + 2 * longueurM / PAS_M) pas.shift();
    },
    /** Le point de ses pas à `d` mètres derrière `ici`, à la cote du pont qui le porte. */
    derriere(ici: Point, d: number): PointDuChemin | undefined {
      let avant = ici, reste = d;
      for (let i = pas.length - 1; i >= 0; i--) {
        const l = distance(avant, pas[i]);
        if (l >= reste) return { x: avant.x + (pas[i].x - avant.x) * reste / (l || 1), z: avant.z + (pas[i].z - avant.z) * reste / (l || 1), pontM: pas[i].pontM };
        reste -= l;
        avant = pas[i];
      }
      return undefined;
    },
  };
}
