import { GELER_LA_DONNEE, gelerProfond } from '../../lib/gelerProfond';
import type { EtatDeJeu } from '../etat';

/** Le paquet de campagne `paquet`, que la partie et ses sauvegardes partagent : rien ne l'écrit, le gel le prouve. */
export function paquetPartage(paquet: EtatDeJeu['campaignDoc']): EtatDeJeu['campaignDoc'] {
  if (paquet && GELER_LA_DONNEE) gelerProfond(paquet);
  return paquet;
}
