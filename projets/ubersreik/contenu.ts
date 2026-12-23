/** LE CONTENU DU PROJET UBERSREIK (MyEdO/game#5994) : la taille de son groupe, ce qu'il déclare à l'ouverture de sa
 *  partie, dont les profils des compagnies de l'IA et le réglage de son tour de campagne, et sa campagne, le paquet du
 *  plan redessiné d'Ubersreik (`ContenuDUnJeu`, `src/hote/contenu.ts`), remis à sa partie (`partie.ts`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { campagneDuPaquet, type BuiltinCampaign, type ProfilsDeCompagnie, type ReglageDuTour } from '../../src/noyau';
import ubersreikProjet from './ubersreik-projet.json';

/** Le paquet du projet : le plan d'Ubersreik, ses quartiers et leurs établissements, ses compagnies de départ, la scène
 *  de rencontre de chacun de ses lieux et la scène des rues. MyEdO/game#5994 */
export const ubersreik: BuiltinCampaign = campagneDuPaquet(ubersreikProjet, 'ubersreik-projet.json');

/** Une recrue de profil. */
type Recrue = ProfilsDeCompagnie[string]['recrues'][number];

/** La fiche d'une recrue du bestiaire. */
type FicheDeRecrue = Extract<Recrue, { fiche: unknown }>['fiche'];

/** `n` recrues de la créature `ref` du bestiaire, au parcours des carrières `carrieres` (`ParcoursDeCarriere`). */
const creatures = (n: number, ref: FicheDeRecrue['ref'], carrieres: NonNullable<FicheDeRecrue['parcours']>['carrieres']): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: { ref, parcours: { carrieres } } }));

/** Un profil des compagnies de départ, aux buts `buts`, de toutes ses recrues `liste` : une recrue par jour, à une portée
 *  d'un kilomètre, la traversée de la ville, huit heures de marche par jour, et un repli sous la moitié de son effectif.
 *  Valeur d'adaptation MyEdO/game#5994, MyEdO/game#6081 */
const profil = (buts: NonNullable<ProfilsDeCompagnie[string]['ordres']>['buts'], liste: readonly Recrue[]): ProfilsDeCompagnie[string] => ({
  effectif: liste.length, recrues: liste,
  periode: 24 * 60, recompense: { bareme: 'seance/bonne' }, ordres: { buts, portee: 1, heuresParJour: 8, seuilDeRepli: 1 / 2 },
});

/** Les profils, un par puissance de la ville, chacun des membres que le livre d'Ubersreik de la Boîte d'initiation lui
 *  donne : la patrouille du Guet d'un sergent et de trois hommes, les gangs du Baron de voyous et d'un voleur, les
 *  rançonneurs Havrebas halflings, les Doigts Crochus, voleurs et prêtre de Ranald. Le Guet chasse et défend, les gangs
 *  vivent de leurs délits, conquièrent et chassent, les Doigts Crochus tiennent leur tripot. Chaque recrue porte la
 *  carrière de son rôle : le sergent Sergent de la Milice, l'homme du Guet Milicien, le voyou et le halfling
 *  Coupe-jarret, le racketteur Rançonneur, le voleur Voleur, le voleur aguerri Maître voleur, le prêtre de Ranald
 *  Prêtre-voleur. Les chasseurs de primes vivent des avis du tableau de la Marktplatz (DSLF 104 l.43-65), et le recherché,
 *  un voleur qui a son nom sur l'avis, se terre, sans but. Valeur
 *  d'adaptation MyEdO/game#5993 (passages cités), MyEdO/game#5994, MyEdO/game#6083, MyEdO/game#7420,
 *  MyEdO/game#7467 */
const PROFILS: ProfilsDeCompagnie = {
  'patrouille-du-guet': profil({ chasser: 1, defendre: 0.6 }, [...creatures(1, 'sergent-du-guet', { milicien: 3 }), ...creatures(3, 'homme-du-guet', { milicien: 2 })]),
  'bande-du-baron': profil({ sevir: 1.5, conquerir: 1, chasser: 0.6 }, [...creatures(3, 'voyou', { ranconneur: 1 }), ...creatures(1, 'voleur', { voleur: 2 })]),
  'bande-havrebas': profil({ sevir: 1.5, conquerir: 1, chasser: 0.6 }, [...creatures(2, 'halfling', { ranconneur: 1 }), ...creatures(2, 'racketteur', { ranconneur: 2 })]),
  'doigts-crochus': profil({ sevir: 1, defendre: 0.8 }, [...creatures(2, 'voleur', { voleur: 2 }), ...creatures(1, 'voleur-aguerri', { voleur: 3 }), ...creatures(1, 'pretre-voleur-de-ranald-niveau-2', { 'pretre-voleur': 2 })]),
  'chasseurs-de-primes': profil({ servir: 1 }, creatures(2, 'chasseur-de-primes-dslf', { 'chasseur-de-primes': 2 })),
  recherche: profil({}, [{ carriere: 'voleur', budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }]),
};

/** La levée de chaque puissance de la ville, sous le profil de ses compagnies de départ, au plafond de celles-ci plus
 *  une : les gangs chaque semaine, le Guet et les Doigts Crochus chaque quinzaine ; les chasseurs de primes chaque quinzaine,
 *  une compagnie ; le tribunal recherche un voleur de plus chaque semaine, quatre au plus, chacun caché dans la ville sous un
 *  mandat tiré (DSLF 104 l.67-90). Valeur d'adaptation MyEdO/game#6081, MyEdO/game#7467 */
const LEVEES: NonNullable<ReglageDuTour['levees']> = {
  'guet-d-ubersreik': { profil: 'patrouille-du-guet', label: 'Levée du Guet', rythme: { semaines: 2 }, plafond: 4 },
  'gangs-du-baron': { profil: 'bande-du-baron', label: 'Levée du Baron', rythme: { semaines: 1 }, plafond: 3 },
  'clan-havrebas': { profil: 'bande-havrebas', label: 'Levée des Havrebas', rythme: { semaines: 1 }, plafond: 3 },
  'doigts-crochus': { profil: 'doigts-crochus', label: 'Levée des Doigts Crochus', rythme: { semaines: 2 }, plafond: 2 },
  'chasseurs-de-primes': { profil: 'chasseurs-de-primes', label: 'Chasseurs de primes', rythme: { semaines: 2 }, plafond: 1 },
  recherches: {
    profil: 'recherche', label: 'Recherché', rythme: { semaines: 1 }, plafond: 4, cachee: true,
    puis: [{ op: 'tirageCommun', table: { id: 'mandat-du-tribunal' }, cible: 'heros' }],
  },
};

/** Le tour d'un jour, la rencontre `rencontre` de chaque scène de lieu (le plateau de son quartier) et les levées
 *  (`LEVEES`) ; une rencontre de rue se joue au combat de sa rue (`MapRoute.ambush`). Valeur d'adaptation
 *  MyEdO/game#5994, MyEdO/game#6081, MyEdO/game#6082 */
const REGLAGE_DU_TOUR: ReglageDuTour = { duree: 24 * 60, rencontre: 'rencontre', levees: LEVEES, rencontres: 'jouees' };

/** Les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, aucune richesse
 *  de départ de compagnie, les profils de ses compagnies et le réglage du tour, sa composition sans règle maison ; sa
 *  seule campagne, ni scénario de test ni fiche de dossier. */
export const contenu: ContenuDUnJeu = {
  id: 'ubersreik',
  formatDuContenu: null,
  successionDuPatron: null,
  offreLesPretires: true,
  tientUneReserve: false,
  richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: { regles: {} },
  tailleDuGroupe: 4,
  campagnes: [ubersreik],
  scenarios: [],
  dossiers: [],
};
