/**
 * La carte du Reikland du projet : ses lieux, chacun à son id du Codex des lieux (`locations.json`) et nommé par lui, sa
 * position et ses liens, valeurs d'adaptation relevées sur la carte de garde de la 5e. MyEdO/game#5584 ; MyEdO/game#5608
 */
import { arena, idDeLieuSchema, type Catalogue, type Scene, type WorldMap } from '../../src/noyau';
import { garanti } from '../../src/lib/garanti';

/** La carte de garde de la 5e et le ticket de son relevé, que cite la provenance des km de chaque lien. */
const RELEVE = 'carte de garde de la 5e, MyEdO/game#5608';

/** Les modes, le cours d'eau et la provenance des km de chaque nature de lien. MyEdO/game#5608 */
const NATURES = {
  route: { modes: ['pied', 'diligence'], maison: `mesure le long du tracé d’une route de la ${RELEVE}` },
  sentier: { modes: ['pied'], maison: `mesure le long du tracé d’un sentier de la ${RELEVE}` },
  fleuve: { modes: ['barge-fluviale'], river: true, maison: `mesure le long du tracé d’un cours d’eau de la ${RELEVE}` },
  liaison: { modes: ['pied'], maison: `liaison déduite à vol d’oiseau faute de chemin lisible sur la ${RELEVE}` },
  'liaison-et-route': { modes: ['pied'], maison: `mesure le long du tracé d’une route, puis liaison déduite à vol d’oiseau faute de chemin lisible, sur la ${RELEVE}` },
  'liaison-et-sentier': { modes: ['pied'], maison: `mesure le long du tracé d’un sentier, puis liaison déduite à vol d’oiseau faute de chemin lisible, sur la ${RELEVE}` },
} as const satisfies Record<string, { modes: readonly string[]; river?: true; maison: string }>;

/** Chaque lieu de la carte par son id du Codex, à la position de son symbole en % du cadre. MyEdO/game#5608 */
const POSITIONS: Readonly<Record<string, { x: number; y: number }>> = {
  altdorf: { x: 62.5, y: 20.7 },
  schilderheim: { x: 35.2, y: 16.0 },
  essel: { x: 38.9, y: 17.5 },
  holthusen: { x: 33.4, y: 23.4 },
  'tour-noire': { x: 11.1, y: 28.5 },
  eilhart: { x: 28.8, y: 31.0 },
  wheburg: { x: 35.8, y: 36.9 },
  helmgart: { x: 30.0, y: 37.9 },
  bogenhafen: { x: 42.4, y: 41.7 },
  tahme: { x: 50.5, y: 38.2 },
  fielbach: { x: 63.8, y: 31.9 },
  grunburg: { x: 66.5, y: 42.7 },
  auerswald: { x: 67.1, y: 57.0 },
  ubersreik: { x: 57.9, y: 64.6 },
  stimmigen: { x: 63.7, y: 72.0 },
  dunkelberg: { x: 68.6, y: 79.5 },
  kemperbad: { x: 76.9, y: 48.5 },
  nuln: { x: 76.0, y: 86.7 },
  carroburg: { x: 48.0, y: 16.9 },
  schadelheim: { x: 28.0, y: 16.0 },
  uhland: { x: 23.9, y: 15.3 },
  geetberg: { x: 16.5, y: 20.9 },
  pfront: { x: 18.7, y: 22.8 },
  garmdek: { x: 28.3, y: 26.4 },
  mellerfelden: { x: 22.7, y: 29.7 },
  penzkirchen: { x: 19.6, y: 32.5 },
  zahnstadt: { x: 22.4, y: 33.2 },
  hallt: { x: 26.3, y: 34.6 },
  worlin: { x: 39.5, y: 19.9 },
  prie: { x: 43.5, y: 21.4 },
  kalegan: { x: 50.3, y: 22.9 },
  walfen: { x: 59.4, y: 20.6 },
  gient: { x: 35.7, y: 27.4 },
  skaggerdorf: { x: 41.1, y: 29.0 },
  gerlbach: { x: 40.4, y: 33.3 },
  drakenburg: { x: 34.2, y: 43.9 },
  bogensee: { x: 34.7, y: 56.5 },
  schrabwald: { x: 43.7, y: 49.5 },
  jettenberg: { x: 47.7, y: 44.9 },
  havelfurt: { x: 49.1, y: 40.4 },
  siedlung: { x: 50.3, y: 56.0 },
  weissbruck: { x: 50.1, y: 26.8 },
  blutroch: { x: 50.9, y: 32.3 },
  bruckthin: { x: 55.9, y: 26.3 },
  prieze: { x: 65.5, y: 33.3 },
  badenborn: { x: 68.2, y: 38.8 },
  buxhead: { x: 66.3, y: 39.0 },
  diesdorf: { x: 76.2, y: 40.5 },
  mackenstein: { x: 69.5, y: 50.8 },
  rottfurt: { x: 65.5, y: 50.5 },
  stromdorf: { x: 64.3, y: 57.9 },
  oberwald: { x: 71.7, y: 55.4 },
  stirgau: { x: 73.0, y: 67.4 },
  'grissenwald-hameau': { x: 75.7, y: 74.5 },
  'chateau-grauenberg': { x: 44.0, y: 33.5 },
  'chateau-drachenfels': { x: 38.3, y: 56.4 },
  'chateau-reikguard': { x: 67.7, y: 35.3 },
  'chateau-wittgenstein': { x: 73.7, y: 57.4 },
  'manoir-steirlich': { x: 58.8, y: 56.3 },
  'fort-du-sang': { x: 67.9, y: 85.5 },
  'monastere-de-la-parole-sacree': { x: 53.1, y: 18.8 },
  'grand-hospice': { x: 63.5, y: 13.6 },
  helspire: { x: 27.9, y: 45.9 },
  'pierres-chantantes': { x: 25.0, y: 19.9 },
  'cercle-de-pierres-noires': { x: 50.7, y: 29.4 },
  drachenberg: { x: 36.7, y: 39.9 },
  'tertre-de-krell': { x: 48.7, y: 66.0 },
};

/** Le symbole des lieux dont la nature n'est pas une Taille, relevée sur la carte de garde de la 5e (MyEdO/game#5620)
 *  ou au livre. MyEdO/game#5628 */
const MOTIFS: Readonly<Record<string, NonNullable<WorldMap['places'][number]['motif']>>> = {
  altdorf: 'lieu/capitale', // carte de garde de la 5e, MyEdO/game#5620 : « ville à cartouche (grand écu impérial) »
  'cercle-de-pierres-noires': 'lieu/cercle', // carte de garde de la 5e, MyEdO/game#5620 : « cercle de pierres »
  'chateau-drachenfels': 'lieu/chateau', // carte de garde de la 5e, MyEdO/game#5620 : « château »
  'chateau-grauenberg': 'lieu/chateau', // carte de garde de la 5e, MyEdO/game#5620 : « château » ; MSRC 13 l.258
  'chateau-reikguard': 'lieu/chateau', // carte de garde de la 5e, MyEdO/game#5620 : « château » ; MSRC 13 l.207
  'chateau-wittgenstein': 'lieu/chateau', // carte de garde de la 5e, MyEdO/game#5620 : « château » ; MSR 09 l.8
  drachenberg: 'relief/montagne', // LDB 52 l.65
  'fort-du-sang': 'lieu/chateau', // carte de garde de la 5e, MyEdO/game#5620 : « forteresse »
  'grand-hospice': 'lieu/monastere', // carte de garde de la 5e, MyEdO/game#5620 : « hospice »
  helspire: 'lieu/tour', // carte de garde de la 5e, MyEdO/game#5620 : « tour »
  'manoir-steirlich': 'lieu/chateau', // carte de garde de la 5e, MyEdO/game#5620 : « manoir »
  'monastere-de-la-parole-sacree': 'lieu/monastere', // carte de garde de la 5e, MyEdO/game#5620 : « monastère »
  'pierres-chantantes': 'lieu/cercle', // carte de garde de la 5e, MyEdO/game#5620 : « pierres levées »
  'tertre-de-krell': 'lieu/tombe', // carte de garde de la 5e, MyEdO/game#5620 : « tertre »
  'tour-noire': 'lieu/tour', // carte de garde de la 5e, MyEdO/game#5620 : « tour »
};

/** Chaque lien de la carte, de sa nature, d'un lieu à l'autre, et ses km ; le passage par un carrefour ou par un lieu
 *  hors du Codex relie ses voisins, km sommés. MyEdO/game#5608 */
const LIENS: readonly (readonly [keyof typeof NATURES, string, string, number])[] = [
  ['fleuve', 'altdorf', 'fielbach', 91],
  ['fleuve', 'altdorf', 'walfen', 38],
  ['fleuve', 'altdorf', 'weissbruck', 162],
  ['fleuve', 'badenborn', 'chateau-reikguard', 36],
  ['fleuve', 'badenborn', 'diesdorf', 111],
  ['fleuve', 'bogenhafen', 'chateau-grauenberg', 78],
  ['fleuve', 'buxhead', 'fielbach', 63],
  ['fleuve', 'buxhead', 'grunburg', 28],
  ['fleuve', 'carroburg', 'monastere-de-la-parole-sacree', 85],
  ['fleuve', 'carroburg', 'prie', 75],
  ['fleuve', 'chateau-grauenberg', 'weissbruck', 98],
  ['fleuve', 'chateau-reikguard', 'prieze', 32],
  ['fleuve', 'chateau-wittgenstein', 'kemperbad', 81],
  ['fleuve', 'chateau-wittgenstein', 'stirgau', 85],
  ['fleuve', 'diesdorf', 'kemperbad', 67],
  ['fleuve', 'dunkelberg', 'stimmigen', 88],
  ['fleuve', 'eilhart', 'holthusen', 83],
  ['fleuve', 'essel', 'schilderheim', 48],
  ['fleuve', 'essel', 'worlin', 21],
  ['fleuve', 'fielbach', 'prieze', 22],
  ['fleuve', 'grissenwald-hameau', 'nuln', 95],
  ['fleuve', 'grissenwald-hameau', 'stirgau', 66],
  ['fleuve', 'holthusen', 'schilderheim', 68],
  ['fleuve', 'kalegan', 'weissbruck', 34],
  ['fleuve', 'monastere-de-la-parole-sacree', 'walfen', 93],
  ['fleuve', 'prie', 'worlin', 57],
  ['fleuve', 'schadelheim', 'schilderheim', 85],
  ['fleuve', 'siedlung', 'ubersreik', 114],
  ['fleuve', 'stimmigen', 'ubersreik', 92],
  ['liaison', 'altdorf', 'grand-hospice', 52],
  ['liaison', 'blutroch', 'cercle-de-pierres-noires', 21],
  ['liaison', 'drachenberg', 'wheburg', 24],
  ['liaison', 'eilhart', 'garmdek', 34],
  ['liaison', 'gerlbach', 'skaggerdorf', 32],
  ['liaison', 'gient', 'holthusen', 39],
  ['liaison', 'havelfurt', 'jettenberg', 37],
  ['liaison', 'pierres-chantantes', 'schadelheim', 45],
  ['liaison', 'schadelheim', 'uhland', 49],
  ['liaison-et-route', 'dunkelberg', 'fort-du-sang', 103],
  ['liaison-et-route', 'fort-du-sang', 'nuln', 101],
  ['liaison-et-sentier', 'bogensee', 'chateau-drachenfels', 163],
  ['liaison-et-sentier', 'bogensee', 'schrabwald', 150],
  ['liaison-et-sentier', 'chateau-drachenfels', 'schrabwald', 83],
  ['liaison-et-sentier', 'eilhart', 'penzkirchen', 167],
  ['liaison-et-sentier', 'helmgart', 'helspire', 67],
  ['liaison-et-sentier', 'mellerfelden', 'penzkirchen', 59],
  ['liaison-et-sentier', 'penzkirchen', 'pfront', 76],
  ['liaison-et-sentier', 'penzkirchen', 'tour-noire', 160],
  ['liaison-et-sentier', 'penzkirchen', 'zahnstadt', 98],
  ['route', 'altdorf', 'bruckthin', 90],
  ['route', 'auerswald', 'mackenstein', 56],
  ['route', 'blutroch', 'bruckthin', 76],
  ['route', 'blutroch', 'tahme', 49],
  ['route', 'bogenhafen', 'havelfurt', 90],
  ['route', 'bogenhafen', 'schrabwald', 72],
  ['route', 'bruckthin', 'grunburg', 182],
  ['route', 'diesdorf', 'grunburg', 133],
  ['route', 'diesdorf', 'kemperbad', 66],
  ['route', 'dunkelberg', 'nuln', 125],
  ['route', 'dunkelberg', 'stimmigen', 86],
  ['route', 'grissenwald-hameau', 'kemperbad', 209],
  ['route', 'grissenwald-hameau', 'nuln', 107],
  ['route', 'havelfurt', 'tahme', 26],
  ['route', 'kemperbad', 'mackenstein', 96],
  ['route', 'schrabwald', 'siedlung', 92],
  ['route', 'siedlung', 'ubersreik', 115],
  ['route', 'stimmigen', 'ubersreik', 91],
  ['sentier', 'auerswald', 'oberwald', 56],
  ['sentier', 'auerswald', 'stromdorf', 34],
  ['sentier', 'badenborn', 'chateau-reikguard', 31],
  ['sentier', 'bogenhafen', 'wheburg', 87],
  ['sentier', 'chateau-grauenberg', 'gerlbach', 42],
  ['sentier', 'chateau-reikguard', 'prieze', 30],
  ['sentier', 'chateau-wittgenstein', 'oberwald', 29],
  ['sentier', 'drakenburg', 'helmgart', 88],
  ['sentier', 'drakenburg', 'wheburg', 64],
  ['sentier', 'dunkelberg', 'stimmigen', 178],
  ['sentier', 'eilhart', 'hallt', 40],
  ['sentier', 'eilhart', 'helmgart', 52],
  ['sentier', 'eilhart', 'mellerfelden', 88],
  ['sentier', 'eilhart', 'pfront', 140],
  ['sentier', 'eilhart', 'tour-noire', 269],
  ['sentier', 'eilhart', 'zahnstadt', 207],
  ['sentier', 'geetberg', 'pfront', 29],
  ['sentier', 'hallt', 'zahnstadt', 46],
  ['sentier', 'helmgart', 'wheburg', 67],
  ['sentier', 'mackenstein', 'rottfurt', 47],
  ['sentier', 'manoir-steirlich', 'stromdorf', 80],
  ['sentier', 'manoir-steirlich', 'ubersreik', 86],
  ['sentier', 'mellerfelden', 'pfront', 77],
  ['sentier', 'mellerfelden', 'tour-noire', 161],
  ['sentier', 'mellerfelden', 'zahnstadt', 98],
  ['sentier', 'pfront', 'tour-noire', 179],
  ['sentier', 'pfront', 'zahnstadt', 116],
  ['sentier', 'siedlung', 'tertre-de-krell', 129],
  ['sentier', 'stromdorf', 'ubersreik', 101],
  ['sentier', 'tour-noire', 'zahnstadt', 157],
];

/** La scène de rencontre du lieu `lieu`. */
const sceneDuLieu = (lieu: string): string => `rencontre-${lieu}`;

/** La carte du Reikland et la scène de rencontre de chacun de ses lieux, nommés au Codex des lieux de `cat` qui porte leur Taille. */
export function reikland(cat: Catalogue): { carte: WorldMap; scenes: Scene[] } {
  const codex = cat['locations.json'] ?? [];
  const lieux = Object.entries(POSITIONS).map(([id, pos]) => {
    const entree = garanti(codex.find((l) => l.id === id), id, 'lieu du Codex');
    return {
      id: idDeLieuSchema.parse(id),
      label: entree.label,
      pos,
      ...(entree.taille !== undefined && { taille: entree.taille }),
      ...(MOTIFS[id] !== undefined && { motif: MOTIFS[id] }),
      scene: { id: sceneDuLieu(id) },
    };
  });
  return {
    carte: {
      id: 'reikland',
      label: 'Le Reikland',
      places: lieux,
      routes: LIENS.map(([nature, a, b, km]) => {
        const { modes, maison, ...cours } = NATURES[nature];
        return {
          id: `${nature}-${a}-${b}`, a: { id: idDeLieuSchema.parse(a) }, b: { id: idDeLieuSchema.parse(b) }, km, modes: [...modes], ...cours, provenances: { km: { maison } },
        };
      }),
    },
    scenes: lieux.map((l) => arena({ id: l.scene.id, label: l.label, w: 8, h: 8 })),
  };
}
