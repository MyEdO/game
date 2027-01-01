/** Les gestes des bras d'une figurine : au repos, en garde, campée de face, à une main ou à deux. */
import type { ArmeDessinee } from '../../src/hote/armesDuPion';

/** Un geste : le coude puis le poing, chacun depuis l'épaule d'où pend le bras, vers l'avant du corps ; et ce que penche
 *  l'arme tenue. */
export interface Geste { coude: readonly [number, number]; poing: readonly [number, number]; pente: number }

/** Les gestes du bras avant (`arme`), qui mène l'arme, et du bras arrière, au repos, prêt, ou à sa seconde arme. */
export const GESTES = {
  pendant: { coude: [2.2, 9.4], poing: [4.4, 18.4], pente: 0 },
  griffeAvant: { coude: [5.8, 7.6], poing: [14, 6], pente: 0 },
  griffeArriere: { coude: [-3.4, 9.6], poing: [7.4, 13], pente: 0 },
  aLaHanche: { coude: [-7.4, 9], poing: [0.4, 16.6], pente: 0 },
  garde: { coude: [5.4, 10.2], poing: [13.6, 8], pente: 20 },
  basse: { coude: [4.6, 10], poing: [11.6, 13], pente: 58 },
  dressee: { coude: [5.4, 9.6], poing: [13, 7], pente: 8 },
  haute: { coude: [9.2, 1.4], poing: [14.6, -7.6], pente: -20 },
  baissee: { coude: [5, 9.4], poing: [6.4, 18], pente: 118 },
  courte: { coude: [4.6, 10], poing: [13, 9.4], pente: 34 },
  brandie: { coude: [8, 4.6], poing: [14, -3], pente: -12 },
  pret: { coude: [-6.4, 8.6], poing: [-1.6, 16.4], pente: 0 },
  leve: { coude: [-5.8, 9.4], poing: [2.6, 9.4], pente: 0 },
  ecarte: { coude: [-7.4, 6.6], poing: [-12.6, 13], pente: 0 },
  bas: { coude: [-4.4, 9.6], poing: [-5.8, 18.6], pente: 0 },
  seconde: { coude: [-7, 8.8], poing: [-6.4, 18], pente: -118 },
  dague: { coude: [-6.8, 9.4], poing: [2.4, 14.6], pente: 64 },
} as const satisfies Record<string, Geste>;

/** Les gardes à l'épée, dont chacun tient la sienne. */
export const GARDES = ['garde', 'basse', 'haute', 'garde', 'baissee'] as const;
/** Celles d'un corps voûté, dont la tête pend où passerait une lame levée. */
export const GARDES_VOUTEES = ['garde', 'basse', 'baissee'] as const;
/** Celles d'une hampe tenue d'une main, dont la pointe ne va jamais au sol. */
export const GARDES_DE_HAMPE = ['garde', 'dressee', 'basse'] as const;
/** Ce que fait en garde le bras qui ne tient rien. */
export const BRAS_LIBRES = ['leve', 'ecarte', 'pret', 'bas'] as const;
/** Les ports d'une arme qu'une main lève prête à frapper, ceux d'une arme courte, et ceux d'une hampe dont le pied touche le sol. */
export const BRANDIES: ReadonlySet<ArmeDessinee['port']> = new Set(['lourde', 'brandie', 'fleau', 'pendante']);
export const COURTES: ReadonlySet<ArmeDessinee['port']> = new Set(['courte', 'arbalete']);
export const HASTES: ReadonlySet<ArmeDessinee['port']> = new Set(['haste', 'baton']);

/** Les gestes d'un corps campé de face, chaque bras compté vers le dehors ; `plantee`, les deux poings au pommeau. */
export const DE_FACE = {
  basse: { coude: [6.4, 9], poing: [6.8, 17.6], pente: 125 },
  enTravers: { coude: [6.4, 9.4], poing: [-3.6, 11.4], pente: -45 },
  offerte: { coude: [4.8, 10], poing: [12.4, 4.2], pente: 8 },
  offerteAuLarge: { coude: [6.4, 9.8], poing: [15, 6.4], pente: 18 },
  epaulee: { coude: [4.6, 10.8], poing: [10, 10.6], pente: -12 },
  dressee: { coude: [5, 10.4], poing: [3.8, 5.2], pente: 32 },
  plantee: { coude: [3.6, 10.4], poing: [-8.6, 16.6], pente: 180 },
  haste: { coude: [3.6, 10.8], poing: [15, 6.6], pente: 2 },
  hanche: { coude: [7.4, 8.8], poing: [0.2, 16.4], pente: 0 },
  appui: { coude: [6.4, 8.6], poing: [2.6, 16.8], pente: 0 },
  serre: { coude: [4.4, 9.6], poing: [6.8, 18.4], pente: 0 },
  auBouclier: { coude: [5.4, 8.6], poing: [2.8, 14.6], pente: 0 },
  ballant: { coude: [3, 10], poing: [3.6, 20], pente: 0 },
  ceinture: { coude: [6.4, 9], poing: [-4.4, 15.2], pente: 0 },
  renes: { coude: [4.6, 9], poing: [-7.2, 9.8], pente: -60 },
  renesDeSquelette: { coude: [5.4, 13], poing: [-5.6, 14.6], pente: -60 },
  brandieEnSelle: { coude: [8.4, 7], poing: [15.4, 0], pente: 12 },
  arc: { coude: [3.8, 10.6], poing: [14.6, 6.4], pente: 8 },
  arcEnSelle: { coude: [7.6, 8.4], poing: [16, 2.6], pente: -16 },
  griffe: { coude: [6.4, 8.4], poing: [11.6, 13.4], pente: 0 },
} as const satisfies Record<string, Geste>;
/** Comment un corps campé de face tient une arme d'une main : une lame, puis une arme lourde, dont il ne lève jamais la tête à bout de bras. */
export const CAMPES = ['basse', 'epaulee', 'plantee', 'offerte', 'epaulee'] as const;
export const CAMPES_D_UNE_LOURDE = ['plantee', 'epaulee', 'basse'] as const;
/** Ce que fait au repos le bras qui ne tient rien d'un corps campé de face. */
export const BRAS_AU_REPOS = ['ballant', 'ceinture', 'hanche', 'serre'] as const;

/** Une arme tenue des deux mains par un corps campé de face : le milieu de sa prise, depuis celui des épaules, ce que ses
 *  deux poings s'écartent le long d'elle, ce qu'elle penche, et le coude droit depuis son épaule. */
export interface PriseADeuxMains { milieu: readonly [number, number]; ecart: number; pente: number; coude: readonly [number, number] }
export const A_DEUX_MAINS = {
  enTravers: { milieu: [0.6, 11.8], ecart: 13, pente: 45, coude: [3.6, 13] },
  haste: { milieu: [2.4, 11.4], ecart: 14, pente: 17, coude: [3.6, 13] },
  hasteAuLarge: { milieu: [11.4, 15], ecart: 10, pente: 5, coude: [9.4, 7] },
  tir: { milieu: [0.6, 11.8], ecart: 12.4, pente: 44, coude: [3.6, 13] },
  tirAuLarge: { milieu: [2.6, 15.4], ecart: 12, pente: 66, coude: [1.6, 18.6] },
} as const satisfies Record<string, PriseADeuxMains>;
