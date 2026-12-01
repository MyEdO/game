import { sauvegarderLaPartieDuRoguelite } from '../noyau';
import { reprendreLaPartie, type PartieDuRoguelite } from './etat';

/** Repart de la représentation JSON que l'hôte écrit. */
export function relireLaPartie(e: PartieDuRoguelite): PartieDuRoguelite {
  const save = sauvegarderLaPartieDuRoguelite(e.session, 'test');
  return reprendreLaPartie(JSON.parse(JSON.stringify(save)));
}
