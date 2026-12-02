/**
 * La carte du Reikland du projet : ses lieux, chacun à son id du Codex des lieux (`locations.json`) et nommé par lui, sa
 * position et ses routes, valeurs d'adaptation mesurées sur la carte de garde de la 5e. MyEdO/game#5584
 */
import { arena, idDeLieuSchema, type Catalogue, type Scene, type WorldMap } from '../../src/noyau';
import { garanti } from '../../src/lib/garanti';

/** La provenance des km de chaque route. MyEdO/game#5584 */
const MESURE_DES_KM = { maison: 'mesure à vol d’oiseau sur la carte de garde de la 5e, MyEdO/game#5584' };

/** Chaque lieu de la carte par son id du Codex, à sa position en % du cadre. MyEdO/game#5584 */
const POSITIONS: Readonly<Record<string, { x: number; y: number }>> = {
  altdorf: { x: 63.2, y: 23.1 },
  weissbruck: { x: 50.7, y: 21.1 },
  bogenhafen: { x: 38.9, y: 43.2 },
  grunburg: { x: 62.4, y: 44.5 },
  kemperbad: { x: 76.9, y: 45.4 },
  diesdorf: { x: 77.5, y: 39.4 },
  dunkerlberg: { x: 71.7, y: 81.1 },
  rottfurt: { x: 65.3, y: 45.5 },
  auerswald: { x: 62.4, y: 53.6 },
  ubersreik: { x: 58.1, y: 65.6 },
  stimmigen: { x: 64.4, y: 72.7 },
  wheburg: { x: 34.4, y: 34.6 },
  eilhart: { x: 28.9, y: 28.5 },
  helmgart: { x: 23.3, y: 38.1 },
  zahnstadt: { x: 24.3, y: 31.5 },
  'tour-noire': { x: 10.8, y: 28.2 },
  holthusen: { x: 33.3, y: 21.1 },
  schilderheim: { x: 30.8, y: 13.2 },
  schadelheim: { x: 26.8, y: 17.2 },
  worlin: { x: 40.8, y: 22.0 },
  'monastere-de-la-parole-sacree': { x: 48.9, y: 16.9 },
  'chateau-drachenfels': { x: 37.8, y: 54.9 },
  helspire: { x: 31.1, y: 48.9 },
};

/** Chaque route de la carte, d'un lieu à l'autre, et ses km. MyEdO/game#5584 */
const ROUTES: readonly (readonly [string, string, number])[] = [
  ['altdorf', 'weissbruck', 145],
  ['weissbruck', 'bogenhafen', 210],
  ['altdorf', 'bogenhafen', 315],
  ['altdorf', 'grunburg', 155],
  ['grunburg', 'kemperbad', 170],
  ['kemperbad', 'diesdorf', 45],
  ['kemperbad', 'dunkerlberg', 265],
  ['grunburg', 'rottfurt', 35],
  ['grunburg', 'auerswald', 65],
  ['auerswald', 'ubersreik', 100],
  ['ubersreik', 'stimmigen', 90],
  ['stimmigen', 'dunkerlberg', 105],
  ['bogenhafen', 'ubersreik', 275],
  ['bogenhafen', 'wheburg', 80],
  ['wheburg', 'eilhart', 80],
  ['wheburg', 'helmgart', 130],
  ['helmgart', 'zahnstadt', 50],
  ['zahnstadt', 'tour-noire', 155],
  ['eilhart', 'holthusen', 75],
  ['holthusen', 'schilderheim', 65],
  ['schilderheim', 'schadelheim', 55],
  ['holthusen', 'worlin', 85],
  ['worlin', 'monastere-de-la-parole-sacree', 100],
  ['monastere-de-la-parole-sacree', 'altdorf', 170],
  ['bogenhafen', 'chateau-drachenfels', 85],
  ['bogenhafen', 'helspire', 100],
];

/** La scène de rencontre du lieu `lieu`. */
const sceneDuLieu = (lieu: string): string => `rencontre-${lieu}`;

/** La carte du Reikland et la scène de rencontre de chacun de ses lieux, nommés au Codex des lieux de `cat`. */
export function reikland(cat: Catalogue): { carte: WorldMap; scenes: Scene[] } {
  const codex = cat['locations.json'] ?? [];
  const lieux = Object.entries(POSITIONS).map(([id, pos]) => ({
    id: idDeLieuSchema.parse(id),
    label: garanti(codex.find((l) => l.id === id), id, 'lieu du Codex').label,
    pos,
    scene: { id: sceneDuLieu(id) },
  }));
  return {
    carte: {
      id: 'reikland',
      label: 'Le Reikland',
      places: lieux,
      routes: ROUTES.map(([a, b, km]) => ({
        id: `route-${a}-${b}`, a: { id: idDeLieuSchema.parse(a) }, b: { id: idDeLieuSchema.parse(b) }, km, modes: ['pied', 'diligence'], provenances: { km: MESURE_DES_KM },
      })),
    },
    scenes: lieux.map((l) => arena({ id: l.scene.id, label: l.label, w: 8, h: 8 })),
  };
}
