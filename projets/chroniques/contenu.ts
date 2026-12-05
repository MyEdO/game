/** LE CONTENU DU PROJET CHRONIQUES (#5631, MyEdO/game#5585) : la taille de son groupe, ce qu'il déclare à l'ouverture de
 *  sa partie, dont les profils des compagnies de l'IA et le réglage de son tour de campagne, et sa campagne, le paquet du
 *  Reikland (`ContenuDUnJeu`, `src/hote/contenu.ts`), remis à sa partie (`partie.ts`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { campagneDuPaquet, type BuiltinCampaign, type ProfilsDeCompagnie, type ReglageDuTour } from '../../src/noyau';
import chroniquesProjet from './chroniques-projet.json';

/** Le paquet du projet : la carte du Reikland, ses compagnies de départ, la scène de rencontre de chacun de ses lieux et
 *  la scène de route. MyEdO/game#5631 */
export const chroniques: BuiltinCampaign = campagneDuPaquet(chroniquesProjet, 'chroniques-projet.json');

/** Les vivres d'une recrue, en tête de son équipement de niveau 1. LDB 18 l.342 ; valeur d'adaptation MyEdO/game#5906 */
const RATIONS = Array.from({ length: 3 }, () => ({ id: 'ration' }) as const);

/** Le livre du projet : les plans du garde et de l'éclaireur, carrières de recrue sans plan dans la base, chacun ses
 *  vivres et la première Caractéristique de son niveau 1. Valeur d'adaptation MyEdO/game#5906 */
const LIVRE = {
  'plans-de-carriere.json': ([['garde', 'Garde', 'capacite-de-combat'], ['eclaireur', 'Éclaireur', 'endurance']] as const).map(([id, label, carac]) => ({
    id, type: 'plans-de-carriere', label, maison: `plan de la recrue ${id} des compagnies de Chroniques, MyEdO/game#5906`, carriere: { id },
    talents: {}, competences: {}, caracteristiques: { 1: [carac] }, equipement: { 1: RATIONS },
  } as const)),
} as const;

/** Le plan du soldat de la base, ses vivres en tête de son équipement de niveau 1, le reste tel quel. Valeur d'adaptation
 *  MyEdO/game#5906 */
const MODIFICATIONS = {
  plansDeCarriere: {
    soldat: {
      equipement: {
        1: [...RATIONS, { id: 'arme-simple' }, { id: 'bouclier' }, { id: 'plastron-de-cuir' }],
        2: [{ id: 'plastron' }, { id: 'heaume' }, { id: 'arc' }, { id: 'fleche' }],
      },
    },
  },
} satisfies NonNullable<ContenuDUnJeu['composition']['modifications']>;

/** Une recrue de la carrière `carriere`, engagée sans budget. */
const recrue = (carriere: Extract<ProfilsDeCompagnie<typeof LIVRE>[string]['recrues'][number], { carriere: unknown }>['carriere']) => ({ carriere, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } });

/** Un profil des compagnies de départ, aux buts `buts` : deux guerriers et un éclaireur, une recrue par jour, à une portée
 *  de 120 km et huit heures de route par jour ; un éclaireur nourrit la compagnie au camp. Valeur d'adaptation
 *  MyEdO/game#5585, MyEdO/game#5803, MyEdO/game#5956 */
const profil = (buts: NonNullable<ProfilsDeCompagnie[string]['ordres']>['buts']): ProfilsDeCompagnie<typeof LIVRE>[string] => ({
  effectif: 3, recrues: [recrue('soldat'), recrue('garde'), recrue('eclaireur')],
  periode: 24 * 60, recompense: { bareme: 'seance/bonne' }, ordres: { buts, portee: 120, heuresParJour: 8 },
});

/** Les conquérants, les gardiens et les chasseurs. Valeur d'adaptation MyEdO/game#5956 */
const PROFILS: ProfilsDeCompagnie<typeof LIVRE> = {
  conquerants: profil({ conquerir: 1, chasser: 0.5 }),
  gardiens: profil({ defendre: 1, conquerir: 0.3 }),
  chasseurs: profil({ chasser: 1, conquerir: 0.3 }),
};

/** Le tour d'un jour, la rencontre `rencontre` de chaque scène de lieu et la scène de route `rencontre-en-chemin`.
 *  Valeur d'adaptation MyEdO/game#5585 */
const REGLAGE_DU_TOUR: ReglageDuTour = { duree: 24 * 60, rencontre: 'rencontre', sceneDeRoute: 'rencontre-en-chemin' };

/** Les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, aucune richesse
 *  de départ de compagnie, les profils de ses compagnies et le réglage du tour, sa composition sans règle maison, le plan du
 *  soldat modifié et son livre ; sa seule campagne, ni scénario de test ni fiche de dossier. */
export const contenu: ContenuDUnJeu<typeof LIVRE> = {
  id: 'chroniques',
  formatDuContenu: null,
  successionDuPatron: null,
  offreLesPretires: true,
  tientUneReserve: false,
  richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: { regles: {}, modifications: MODIFICATIONS, livre: LIVRE },
  tailleDuGroupe: 4,
  campagnes: [chroniques],
  scenarios: [],
  dossiers: [],
};
