/** LE CONTENU DU PROJET CHRONIQUES (#5631) : la taille de son groupe, ce qu'il déclare à l'ouverture de sa partie et sa
 *  campagne, le paquet du Reikland (`ContenuDUnJeu`, `src/hote/contenu.ts`), que remettent sa partie (`partie.ts`) et
 *  son entrée du pont (`godot.ts`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { campagneDuPaquet, type BuiltinCampaign } from '../../src/noyau';
import chroniquesProjet from './chroniques-projet.json';

/** Le paquet du projet, la carte du Reikland et la scène de rencontre de chacun de ses lieux. MyEdO/game#5631 */
export const chroniques: BuiltinCampaign = campagneDuPaquet(chroniquesProjet, 'chroniques-projet.json');

/** Les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, aucune richesse
 *  de départ de compagnie, aucun profil de compagnie de l'IA, sa composition sans règle maison ni modification ; sa seule
 *  campagne, ni scénario de test ni fiche de dossier. */
export const contenu: ContenuDUnJeu = {
  id: 'chroniques',
  formatDuContenu: null,
  successionDuPatron: null,
  tientUneReserve: false,
  richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: {},
  composition: { regles: {} },
  tailleDuGroupe: 4,
  campagnes: [chroniques],
  scenarios: [],
  dossiers: [],
};
