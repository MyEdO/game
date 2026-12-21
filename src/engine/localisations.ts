import type { CritTableKey } from '../data/schemas/catalogue/criticals';
import type { Main } from './types';

/** Localisations d'impact. LDB 13 l.140-145. */
export const LOCALISATIONS_DE_COUP = ['tete', 'brasG', 'brasD', 'corps', 'jambeG', 'jambeD'] as const;
/** Une Localisation de la table d'impact. */
export type HitLocation = (typeof LOCALISATIONS_DE_COUP)[number];

/** Le bras de chaque main : tout le monde est droitier, la main directrice au bras droit. #153 */
const BRAS_DE_LA_MAIN = { main: 'brasD', secondaire: 'brasG' } as const satisfies Record<Main, HitLocation>;

/** Le bras qui porte la main `main`. #153 */
export function brasDeLaMain(main: Main): HitLocation {
  return BRAS_DE_LA_MAIN[main];
}

/** La main que porte le bras `loc` ; aucune pour une autre Localisation. #153 */
export function mainDuBras(loc: HitLocation | undefined): Main | undefined {
  return (Object.keys(BRAS_DE_LA_MAIN) as Main[]).find((m) => BRAS_DE_LA_MAIN[m] === loc);
}

/** Le membre qui a porté l'attaque : la tête d'une morsure ou d'un coup de cornes, une jambe d'un piétinement, le bras
 *  de la main de l'arme tenue ou des mains nues. LRCC 23 l.245 ; maison (#6026) : la jambe droite, le bras directeur
 *  d'une arme sans main, le Corps des autres familles d'attaque. */
export function membreDeLAttaque(attackKind: string | undefined, main: Main | undefined): HitLocation {
  if (attackKind === 'morsure' || attackKind === 'cornes') return 'tete';
  if (attackKind === 'pietinement') return 'jambeD';
  if (attackKind === undefined || attackKind === 'arme') return brasDeLaMain(main ?? 'main');
  return 'corps';
}

/** La Localisation d'une zone sans côté (`critTableSchema`) : le bras directeur (#153) ; maison (#6026) : la jambe droite.
 *  Lustria 79 l.105 */
export function localisationDeLaZone(zone: CritTableKey): HitLocation {
  if (zone === 'bras') return brasDeLaMain('main');
  if (zone === 'jambe') return 'jambeD';
  return zone;
}
