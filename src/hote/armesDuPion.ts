/** LES ARMES ET LES BOUCLIERS D'UN PION : ce qu'un hôte peint d'une chose portée (MyEdO/game#6442). */
import { dessinDeLArme, dessinDuBouclier, rangementDe } from '../noyau/index';
import type { DessinDeLArme, DessinDuBouclier, PorteeDeComposition } from '../noyau/index';
import type { TeteDessinee } from './figurinesEnVue';

/** Une chose portée d'une portée. */
type ChosePortee = PorteeDeComposition['portees'][number];

/** Une arme portée, à peindre par l'hôte. */
export type ArmeDessinee = DessinDeLArme;
/** L'arme que dessine la chose portée `portee`, à la facture de la race de `tete` ; `undefined` si elle n'en dessine pas. MyEdO/game#6442 */
export const armeDessineePortee = (portee: Pick<ChosePortee, 'cle' | 'mains'> | undefined, tete?: Pick<TeteDessinee, 'facture'>): ArmeDessinee | undefined =>
  portee?.cle.champ === 'apparence' ? dessinDeLArme(portee.cle, { mains: portee.mains, facture: tete?.facture }) : undefined;

/** Un bouclier porté, à peindre par l'hôte. */
export type BouclierDessine = DessinDuBouclier;
/** Le bouclier que dessine la chose portée `portee` ; `undefined` si elle n'en dessine pas. MyEdO/game#6442 */
export const bouclierDessinePorte = (portee: Pick<ChosePortee, 'cle'> | undefined): BouclierDessine | undefined =>
  portee?.cle.champ === 'apparence' ? dessinDuBouclier(portee.cle) : undefined;

/** Où l'hôte montre la chose portée `portee` quand elle est rangée : au dos, à la ceinture d'un côté ; `undefined` s'il ne la montre pas. */
export const rangementPorte = (portee: Pick<ChosePortee, 'point'>) => rangementDe(portee.point);
export type RangementPorte = NonNullable<ReturnType<typeof rangementPorte>>;
