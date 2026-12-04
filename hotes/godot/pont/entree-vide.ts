/** L'ENTRÉE VIDE DU PONT (#4936) : le pont démarré (`demarrerLePont`) sur un contenu sans campagne, sans scénario remis
 *  ni fiche, l'entrée que la suite de la construction bâtit par `--entree` (`hotes/godot/construire.hors-store.test.ts`). */
import { demarrerLePont } from './entree';

demarrerLePont({ id: 'vide', formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} }, tailleDuGroupe: 4, campagnes: [], scenarios: [], dossiers: [] });
