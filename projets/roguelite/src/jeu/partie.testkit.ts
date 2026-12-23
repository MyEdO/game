import { sauvegarderLaPartieDuRoguelite } from '../noyau';
import { reprendreLaPartie, type PartieDuRoguelite } from './etat';

/** La représentation JSON que l'hôte écrit. */
export const sauverLaPartie = (e: PartieDuRoguelite): string => JSON.stringify(sauvegarderLaPartieDuRoguelite(e.session, 'test'));

/** Repart de la représentation JSON que l'hôte écrit. */
export const relireLaPartie = (e: PartieDuRoguelite): PartieDuRoguelite => reprendreLaPartie(JSON.parse(sauverLaPartie(e)));
