/** LES ARMES ET LES BOUCLIERS D'UN PION : ce qu'un hôte peint d'une chose portée (MyEdO/game#6442). */
import { armeRangeeAu, dessinDeLArme, dessinDuBouclier } from '../noyau/index';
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

/** Où se dessine l'arme que la chose portée `portee` range ; `undefined`, nulle part. MyEdO/game#6063 */
export const rangementDeLArme = ({ point }: Pick<ChosePortee, 'point'>): ReturnType<typeof armeRangeeAu> => (point === undefined ? undefined : armeRangeeAu(point));
