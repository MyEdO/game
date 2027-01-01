/**
 * Les actions du noyau (#2817 D5, D9) : la composition UNIQUE des fabriques `(get, set) => actions`, que
 * lisent chaque propriétaire de l'état, le store web (`src/state/store.ts`) comme la partie
 * (`partie.ts`). Une fabrique ajoutée ici sert les deux.
 */
import type { Get, SetDesClesReservees } from './flowTypes';
import { type CloturesDuJet, creerReglageDuJet, creerVerbesDeJet } from './rollFlowSpecs';
import type { CorpsDesReglages } from './reglagesDuJet';
import { choixDuCombat, cloturesDuCombat, reglagesDuCombat, sortiesDuCombat, validationsDuCombat } from './combat/fenetres';
import { gestesDuCombat } from './combat/gestes';
import { creerActionsDesTestsDeScene, reglagesDesTestsDeScene } from './testsDeScene';
import type { CorpsDesChoix } from './choixDesFenetres';
import { choixDuMedecin, creerActionsDuMedecin, sortiesDuMedecin, validationsDuMedecin } from './medicFlow';
import { choixDeConversation } from './conversation';
import { choixDeCampagne, creerActionsDeCampagne, sortiesDeCampagne } from './campagne';
import { choixDeLEquipage, creerActionsDeLEquipage, sortiesDeLEquipage } from './shipCrew';
import { choixDuVoyageEnMer, creerActionsDuVoyageEnMer } from './voyageEnMer/actions';
import { choixDeLaSemaineEnMer, creerActionsDesActivitesEnMer, validationsDeLaSemaineEnMer } from './seaActivities';
import {
  choixDeLaCreation,
  creerActionsDeLaCreation,
  creerLaLevee,
  creerSuiteDesBrouillons,
  sortiesDeLaCreation,
  validationsDeLaCreation,
} from './creation/creationEnCours';
import { choixDuMarchand, creerActionsDuMarchand, sortiesDuMarchand, validationsDuMarchand } from './inspectionDeLEtal';
import { choixDuButin, creerActionsDIssueDeCombat, sortiesDIssueDeCombat } from './issueDeCombat';
import { choixDuRepos, creerActionsDuRepos, sortiesDuRepos, validationsDuRepos } from './ouvertureDuRepos';
import { choixDInterlude, validationsDInterlude } from './interlude/choix';
import { choixDeLaBataille, validationsDeBatailleDeMasse } from './chocDeBataille';
import { creerActionsDeBatailleDeMasse, sortiesDeBatailleDeMasse } from './massBattleFlow';
import { choixDesMarches } from './cargaison';
import { choixDuLieu, creerActionsDuLieu, sortiesDuLieu } from './lieuFlow';
import { creerActionsDesSecours } from './secours';
import { creerActionsDeLaSuite } from './suiteDeLaPartie';
import { choixDesPreparatifs, creerActionsDesPreparatifs, sortiesDesPreparatifs, validationsDesPreparatifs } from './preparerLeDepart';
import { type SortiesDeFenetre, creerSortieDeFenetre } from './sortieDeFenetre';
import { sortiesDuChapitre, validationsDuChapitre } from './chapitreRecap';
import { creerActionsDeTaverne, sortiesDeLaTaverne } from './tavernFlow';
import { creerActionsDuVoyage, sortiesDuVoyage, validationsDuVoyage } from './avanceeDuTrajet';
import { creerActionsDuPort, sortiesDuPort } from './portFlow';
import { creerActionsDuMarcheTerrestre, sortiesDuMarcheTerrestre } from './landMarketFlow';
import { type ValidationsDeFenetre, creerValidationDeFenetre } from './validationDeFenetre';
import type { JeuDuNoyau, MachinerieDuNoyau } from './machinerieDuNoyau';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import { creerChoixDeFenetre } from './choixDeFenetre';
import { creerVerbesDeLaBarre } from './verbesDeLaBarre';
import { creerActionsDOrientation } from './orientation';
import { creerActionsDeManoeuvre } from './shipManeuver';
import { creerActionsDEntreeEnScene } from './entreeEnScene';
import { creerActionsDInterlude } from './interlude/cloture';
import { creerActionsDesFaveurs } from './favorFlow';
import { creerActionsDeLEchangeDePiece } from './echangeDePiece';
import { creerActionsDuNavireDeCampagne } from './navireDeCampagne';
import { creerActionsDesPossessions } from './possessionsFlow';
import { creerActionsDeMarche } from './marcheDuGroupe';
import { creerActionsDeFranchissement } from './gesteDArete';
import { creerActionsDInteraction } from './interactionsDExploration';
import { creerActionsDeLObjetPrevu } from './objetPrevu';
import { creerActionsDuPlan } from './delegationDuPlan';
import { creerActionsDesLieutenants } from './lieutenantsFlow';
import { creerActionsDeLaPrime } from './prime';
import { creerActionsDuDeploiement } from './deploiement';
import { creerActionsDesPieges } from './pieges';
import { creerActionsDeLaCharge } from './repartitionDeLaCharge';
import { creerActionsDeLaProgression } from './progressionDOffice';
import { creerActionsDeReparation } from './reparationFlow';
import { creerActionsDuMecanisme } from './usureDArmure';
import { creerActionsDesDes } from './battleRng';
import { creerActionsDeLEcriture } from './ecritureDeParchemin';
import { creerActionsDuPrisme } from './prismeDePouvoir';
import { creerActionsDuJournal } from './journal';
import { creerActionsDuReseau } from './reseau';
import { creerActionsDuContenuDuProjet } from './contenuDuProjet';
import { creerActionsDAvanceeDHorloge, creerActionsDHorloge } from './horloge';
import { creerFabriqueDIds } from './idsDuMonde';
import { creerActionsDuTourDeCampagne } from './tourDeCampagne/actions';
import { creerActionsDuChantier } from './chantierDuLieu';
import { creerActionsDeLaGarde } from './garde';
import { creerActionsDesChefsDePoste } from './chefsDePoste';
import { creerActionsDuConseil } from './siegerEnVille';
import { creerActionsDuSiege } from './siegesDuTour';
import { creerActionsDuCoffre } from './affairesDuCoffre';
import { creerActionsDesCaptifs } from './sortDesCaptifs';
import { creerActionsDesChefs } from './chefs';
import { creerActionsDesAccords } from './accords';
import { creerActionsDeLaSolde } from './soldeDesTroupes';
import { creerActionsDeLHumeur } from './humeurDesLieux';
import { creerActionsDesSites } from './sites';
import { creerActionsDesPostesDeVoyage } from './rolesDeMarche';
import { creerActionsDuBillet } from './billetFlow';
import { creerActionsDeLaPlongee } from './plongee';
import { creerActionsDuGroupe } from './actionsDuGroupe';
import { creerActionsDeLOffre } from './offreDeRecrues';

/** Le corps de la clôture de chaque flux, que seul `jetValider(flux)` appelle : un flux sans clôture ne compile pas. */
function cloturesDuJet(get: Get, set: SetDesClesReservees): CloturesDuJet {
  return {
    ...cloturesDuCombat(get, set),
  } satisfies CloturesDuJet;
}

/** Le corps de chaque réglage d'un jet, que seul `jetRegler(flux, reglage, …)` appelle : un réglage déclaré
 *  (`ReglagesDuJet`) sans corps ne compile pas. */
function reglagesDuJet(get: Get, set: SetDesClesReservees): CorpsDesReglages {
  return {
    ...reglagesDuCombat(get, set),
    ...reglagesDesTestsDeScene(get, set),
  } satisfies CorpsDesReglages;
}

/** Le corps de chaque choix d'une fenêtre, que seul `fenetreChoisir(fenetre, axe, …)` appelle : un choix déclaré
 *  (`ChoixDesFenetres`) sans corps ne compile pas. */
function choixDesFenetres(get: Get, set: SetDesClesReservees): CorpsDesChoix {
  return {
    ...choixDuCombat(get, set),
    ...choixDuMedecin(get, set),
    ...choixDeConversation(get, set),
    ...choixDeCampagne(get, set),
    ...choixDeLEquipage(get, set),
    ...choixDuVoyageEnMer(get, set),
    ...choixDeLaSemaineEnMer(get, set),
    ...choixDeLaCreation(get, set),
    ...choixDuMarchand(get, set),
    ...choixDuButin(get, set),
    ...choixDuRepos(get, set),
    ...choixDInterlude(get, set),
    ...choixDeLaBataille(get, set),
    ...choixDesMarches(get, set),
    ...choixDuLieu(get, set),
    ...choixDesPreparatifs(get, set),
  } satisfies CorpsDesChoix;
}

/** Le corps de la sortie de chaque fenêtre qui se ferme, que seul `fenetreFermer` appelle : une fenêtre qui déclare sa
 *  `sortie` sans corps ne compile pas. */
function sortiesDeFenetre(get: Get, set: SetDesClesReservees): SortiesDeFenetre {
  return {
    ...sortiesDuCombat(get, set),
    ...sortiesDuChapitre(get, set),
    ...sortiesDeCampagne(get, set),
    ...sortiesDeBatailleDeMasse(get, set),
    ...sortiesDeLaCreation(get, set),
    ...sortiesDuMarchand(get, set),
    ...sortiesDeLaTaverne(get, set),
    ...sortiesDIssueDeCombat(get, set),
    ...sortiesDuMedecin(get, set),
    ...sortiesDuRepos(get, set),
    ...sortiesDeLEquipage(get, set),
    ...sortiesDuVoyage(get, set),
    ...sortiesDesPreparatifs(get, set),
    ...sortiesDuLieu(get, set),
    ...sortiesDuPort(get, set),
    ...sortiesDuMarcheTerrestre(get, set),
  } satisfies SortiesDeFenetre;
}

/** Le corps de la validation de chaque fenêtre qui se valide, que seul `fenetreValider` appelle : une fenêtre qui déclare
 *  sa `validation` sans corps ne compile pas. */
function validationsDeFenetre(get: Get, set: SetDesClesReservees): ValidationsDeFenetre {
  return {
    ...validationsDuCombat(get, set),
    ...validationsDuChapitre(get, set),
    ...validationsDInterlude(get, set),
    ...validationsDuMarchand(get, set),
    ...validationsDuRepos(get, set),
    ...validationsDuMedecin(get, set),
    ...validationsDuVoyage(get, set),
    ...validationsDesPreparatifs(get, set),
    ...validationsDeLaSemaineEnMer(get, set),
    ...validationsDeLaCreation(get, set),
    ...validationsDeBatailleDeMasse(get, set),
  } satisfies ValidationsDeFenetre;
}

/** Les actions du noyau sur le propriétaire `get`/`set` (le `set` brut, qui écrit aussi les clés
 *  réservées de leurs seuls écrivains), une fabrique par concept. */
export function creerActionsDuNoyau(get: Get<JeuDuNoyau>, set: SetDesClesReservees): ActionsDuNoyau & MachinerieDuNoyau {
  const combat = gestesDuCombat(get, set);
  return {
    // Les verbes de jet, le flux en argument : leur SEUL écrivain.
    ...creerVerbesDeJet(get, set, cloturesDuJet(get, set)),
    // Le réglage d'un jet, le flux et le réglage en arguments : son SEUL écrivain.
    ...creerReglageDuJet(get, set, reglagesDuJet(get, set)),
    // Le choix d'une fenêtre, la fenêtre et l'axe en arguments : son SEUL écrivain.
    ...creerChoixDeFenetre(get, set, choixDesFenetres(get, set)),
    // La sortie d'une fenêtre, la fenêtre en argument : son SEUL écrivain.
    ...creerSortieDeFenetre(get, set, sortiesDeFenetre(get, set)),
    // La validation d'une fenêtre, la fenêtre en argument : son SEUL écrivain.
    ...creerValidationDeFenetre(get, set, validationsDeFenetre(get, set)),
    ...combat,
    // Les verbes de la barre, chacun jugé par l'offre qui le déclare, puis joué par son corps du combat.
    ...creerVerbesDeLaBarre(get, set, combat),
    ...creerActionsDOrientation(get, set),
    ...creerActionsDeManoeuvre(get, set),
    ...creerActionsDeCampagne(get, set),
    ...creerActionsDEntreeEnScene(get, set),
    ...creerActionsDInterlude(get, set),
    ...creerActionsDeBatailleDeMasse(get, set),
    ...creerActionsDesFaveurs(get, set),
    ...creerActionsDuGroupe(get, set),
    ...creerActionsDeLOffre(get, set),
    ...creerActionsDeLaCreation(get, set),
    ...creerSuiteDesBrouillons(get, set),
    ...creerLaLevee(get, set),
    ...creerActionsDuNavireDeCampagne(get, set),
    ...creerActionsDeLEchangeDePiece(get, set),
    ...creerActionsDesPossessions(get, set),
    ...creerActionsDeMarche(get, set),
    ...creerActionsDeFranchissement(get, set),
    ...creerActionsDInteraction(get, set),
    ...creerActionsDuMarchand(get, set),
    ...creerActionsDeLObjetPrevu(get, set),
    ...creerActionsDuPlan(get, set),
    ...creerActionsDesLieutenants(get, set),
    ...creerActionsDeLaPrime(get, set),
    ...creerActionsDuDeploiement(get, set),
    ...creerActionsDesPieges(get, set),
    ...creerActionsDeLaCharge(get, set),
    ...creerActionsDeLaProgression(get, set),
    ...creerActionsDeReparation(get, set),
    ...creerActionsDuMecanisme(get, set),
    ...creerActionsDeTaverne(get, set),
    ...creerActionsDesDes(get, set),
    ...creerActionsDIssueDeCombat(get, set),
    ...creerActionsDuMedecin(get, set),
    ...creerActionsDuRepos(get, set),
    ...creerActionsDeLEquipage(get, set),
    ...creerActionsDesTestsDeScene(get, set),
    ...creerActionsDeLEcriture(get, set),
    ...creerActionsDuPrisme(get, set),
    ...creerActionsDuJournal(get, set),
    ...creerActionsDuReseau(get, set),
    ...creerActionsDuContenuDuProjet(get, set),
    ...creerActionsDAvanceeDHorloge(get, set),
    ...creerFabriqueDIds(get, set),
    ...creerActionsDHorloge(get, set),
    ...creerActionsDuTourDeCampagne(get, set),
    ...creerActionsDeLaGarde(get, set),
    ...creerActionsDuChantier(get, set),
    ...creerActionsDesChefsDePoste(get, set),
    ...creerActionsDuConseil(get, set),
    ...creerActionsDuSiege(get, set),
    ...creerActionsDesCaptifs(get, set),
    ...creerActionsDuCoffre(get, set),
    ...creerActionsDesChefs(get, set),
    ...creerActionsDesAccords(get, set),
    ...creerActionsDeLaSolde(get, set),
    ...creerActionsDeLHumeur(get, set),
    ...creerActionsDesSites(get, set),
    ...creerActionsDuVoyage(get, set),
    ...creerActionsDesPreparatifs(get, set),
    ...creerActionsDesSecours(get, set),
    ...creerActionsDeLaSuite(get, set),
    ...creerActionsDuLieu(get, set),
    ...creerActionsDesPostesDeVoyage(get, set),
    ...creerActionsDuBillet(get, set),
    ...creerActionsDuPort(get, set),
    ...creerActionsDuVoyageEnMer(get, set),
    ...creerActionsDesActivitesEnMer(get, set),
    ...creerActionsDeLaPlongee(get, set),
    ...creerActionsDuMarcheTerrestre(get, set),
  };
}
