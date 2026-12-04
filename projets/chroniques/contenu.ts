/** LE CONTENU DU PROJET CHRONIQUES (#5631, MyEdO/game#5585) : la taille de son groupe, ce qu'il déclare à l'ouverture de
 *  sa partie, dont le profil des compagnies de l'IA et le réglage de son tour de campagne, et sa campagne, le paquet du
 *  Reikland (`ContenuDUnJeu`, `src/hote/contenu.ts`), remis à sa partie (`partie.ts`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { campagneDuPaquet, type BuiltinCampaign, type ProfilsDeCompagnie, type ReglageDuTour } from '../../src/noyau';
import chroniquesProjet from './chroniques-projet.json';

/** Le paquet du projet : la carte du Reikland, ses compagnies de départ, la scène de rencontre de chacun de ses lieux et
 *  la scène de route. MyEdO/game#5631 */
export const chroniques: BuiltinCampaign = campagneDuPaquet(chroniquesProjet, 'chroniques-projet.json');

/** Une recrue de la carrière `carriere`, engagée sans budget. */
const recrue = (carriere: ProfilsDeCompagnie[string]['recrues'][number]['carriere']) => ({ carriere, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } });

/** Les conquérants, profil de toutes les compagnies de départ : deux guerriers et un éclaireur, une recrue par jour, qui
 *  conquièrent à huit heures de route par jour ; un éclaireur nourrit la compagnie au camp. Valeur d'adaptation
 *  MyEdO/game#5585, MyEdO/game#5803 */
const PROFILS: ProfilsDeCompagnie = {
  conquerants: {
    effectif: 3, recrues: [recrue('soldat'), recrue('garde'), recrue('eclaireur')],
    periode: 24 * 60, recompense: { bareme: 'seance/bonne' }, ordres: { cible: 'conquerir', heuresParJour: 8 },
  },
};

/** Le tour d'un jour, la rencontre `rencontre` de chaque scène de lieu et la scène de route `rencontre-en-chemin`.
 *  Valeur d'adaptation MyEdO/game#5585 */
const REGLAGE_DU_TOUR: ReglageDuTour = { duree: 24 * 60, rencontre: 'rencontre', sceneDeRoute: 'rencontre-en-chemin' };

/** Les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, aucune richesse
 *  de départ de compagnie, le profil des conquérants et le réglage du tour, sa composition sans règle maison ni
 *  modification ; sa seule campagne, ni scénario de test ni fiche de dossier. */
export const contenu: ContenuDUnJeu = {
  id: 'chroniques',
  formatDuContenu: null,
  successionDuPatron: null,
  offreLesPretires: true,
  tientUneReserve: false,
  richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: { regles: {} },
  tailleDuGroupe: 4,
  campagnes: [chroniques],
  scenarios: [],
  dossiers: [],
};
