import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { VerbesDeJet } from './rollFlowSpecs';
import type { VerbeDeReglage } from './reglagesDuJet';
import type { VerbeDeChoix } from './choixDesFenetres';
import type { IdDIntention } from './designations';
import type { VerbesDeLaBarreDAttaque } from './combat/gestes/attaque';
import type { GestesDEquipement, VerbesDeLaBarreDEquipement } from './combat/gestes/equipement';
import type { GestesDuTour, VerbesDeLaBarreDuTour } from './combat/gestes/tour';
import type { GestesDuChamp, VerbesDeLaBarreDuChamp } from './combat/gestes/champ';
import type { VerbesDeLaBarreDeMonture } from './combat/gestes/monture';
import type { VerbesDeLaBarreDEquipage } from './combat/gestes/equipage';
import type { VerbesDeLaBarreDuMeneur } from './combat/gestes/meneur';
import type { GestesDeMagie } from './combat/gestes/magie';
import type { SortieDeLaBarre } from './verbesDeLaBarre';
import type { SortieDeFenetre } from './sortieDeFenetre';
import type { ValidationDeFenetre } from './validationDeFenetre';
import type { ActionsDeCampagne } from './campagne';
import type { ActionsDesFaveurs } from './favorFlow';
import type { ActionsDuGroupe } from './actionsDuGroupe';
import type { ActionsDeBatailleDeMasse } from './massBattleFlow';
import type { ActionsDInterlude } from './interlude/cloture';
import type { ActionsDeLaCreation } from './creation/creationEnCours';
import type { ActionsDeLOffre } from './offreDeRecrues';
import type { ActionsDeMarche } from './marcheDuGroupe';
import type { ActionsDesLieutenants } from './lieutenantsFlow';
import type { ActionsDeLaPrime } from './prime';
import type { ActionsDuDeploiement } from './deploiement';
import type { ActionsDeLaProgression } from './progressionDOffice';
import type { ActionsDuReseau } from './reseau';
import type { ActionsDuContenuDuProjet } from './contenuDuProjet';
import type { ActionsDeLEcriture } from './ecritureDeParchemin';
import type { ActionsDuPrisme } from './prismeDePouvoir';
import type { ActionsDeLaCharge } from './repartitionDeLaCharge';
import type { ActionsDeLObjetPrevu } from './objetPrevu';
import type { ActionsDuPlan } from './delegationDuPlan';
import type { ActionsDInteraction } from './interactionsDExploration';
import type { ActionsDeFranchissement } from './gesteDArete';
import type { ActionsDesSites } from './sites';
import type { ActionsDuMarchand } from './inspectionDeLEtal';
import type { ActionsDeTaverne } from './tavernFlow';
import type { ActionsDeReparation } from './reparationFlow';
import type { ActionsDuMecanisme } from './usureDArmure';
import type { ActionsDuMedecin } from './medicFlow';
import type { ActionsDuRepos } from './ouvertureDuRepos';
import type { ActionsDHorloge } from './horloge';
import type { ActionsDuTourDeCampagne } from './tourDeCampagne/actions';
import type { ActionsDeLaGarde } from './garde';
import type { ActionsDuChantier } from './chantierDuLieu';
import type { ActionsDesChefsDePoste } from './chefsDePoste';
import type { ActionsDuConseil } from './siegerEnVille';
import type { ActionsDesCaptifs } from './sortDesCaptifs';
import type { ActionsDuCoffre } from './affairesDuCoffre';
import type { ActionsDesAccords } from './accords';
import type { ActionsDesChefs } from './chefs';
import type { ActionsDuSiege } from './siegesDuTour';
import type { ActionsDeLaSolde } from './soldeDesTroupes';
import type { ActionsDeLHumeur } from './humeurDesLieux';
import type { ActionsDuVoyage } from './avanceeDuTrajet';
import type { ActionsDesSecours } from './secours';
import type { ActionsDeLaSuite } from './suiteDeLaPartie';
import type { ActionsDesPreparatifs } from './preparerLeDepart';
import type { ActionsDuLieu } from './lieuFlow';
import type { ActionsDuBillet } from './billetFlow';
import type { ActionsDesPostesDeVoyage } from './rolesDeMarche';
import type { ActionsDeLEquipage } from './shipCrew';
import type { ActionsDesPossessions } from './possessionsFlow';
import type { ActionsDuNavireDeCampagne } from './navireDeCampagne';
import type { ActionsDeLEchangeDePiece } from './echangeDePiece';
import type { ActionsDuPort } from './portFlow';
import type { ActionsDesActivitesEnMer } from './seaActivities';
import type { ActionsDeLaPlongee } from './plongee';
import type { ActionsDuVoyageEnMer } from './voyageEnMer/actions';
import type { ActionsDuMarcheTerrestre } from './landMarketFlow';

/** Ce qu'un verbe reçoit sans le désigner, parce que le geste le crée : le brouillon d'un héros et l'id que son roster
 *  lui donne (`HerosEngage`). Exempt de désignation seulement : l'hôte en lit chaque champ à sa forme (`lireALaForme`). */
export type HorsDesignation<T> = T;
/** L'Indice d'intérêts d'un placement en banque, choisi entre 1 et 10 (LDB 23 l.166). */
export type IndiceDePlacement = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
/** Un pas relatif au cap du meneur (`avancerDUnPas`). */
export type PasRelatif = 'avant' | 'arriere' | 'gauche' | 'droite';

/** Les gestes de la BARRE de l'actif (#3610) : chacun est le verbe qu'une offre du registre déclare (`ENTREES_PAR_RUN`,
 *  `verbesDeLaBarre.ts`), et nul autre geste ne le joue. Le refus de son geste le juge (`refusDuGeste`), dont l'offre
 *  est la projection : refusé, et dit, hors de l'entrée qui l'admet ; l'intention que cette offre arme s'arme chez l'émetteur. */
export interface VerbesDeLaBarre extends
  VerbesDeLaBarreDAttaque, VerbesDeLaBarreDEquipement, VerbesDeLaBarreDuTour, VerbesDeLaBarreDuChamp, VerbesDeLaBarreDeMonture,
  VerbesDeLaBarreDEquipage, VerbesDeLaBarreDuMeneur {
  /** Arme l'intention de l'offre `intentionId` (`ActionDef.intent`) : sa portée se peint, le clic du champ la commet. */
  armerLIntention: (intentionId: IdDIntention) => void;
}

/** Les actions de JEU (#2817 D5) : tout hôte les porte ; aucune action d'interface. */
export interface ActionsDuNoyau extends
  VerbesDeJet, VerbeDeReglage, VerbeDeChoix, VerbesDeLaBarre, GestesDEquipement, GestesDuTour, GestesDuChamp, GestesDeMagie,
  SortieDeLaBarre, SortieDeFenetre, ValidationDeFenetre, ActionsDeCampagne, ActionsDesFaveurs, ActionsDuGroupe,
  ActionsDeBatailleDeMasse, ActionsDInterlude, ActionsDeLaCreation, ActionsDeLOffre, ActionsDeMarche, ActionsDesLieutenants,
  ActionsDeLaPrime, ActionsDuDeploiement, ActionsDeLaProgression, ActionsDuReseau, ActionsDuContenuDuProjet, ActionsDeLEcriture,
  ActionsDuPrisme, ActionsDeLaCharge, ActionsDeLObjetPrevu, ActionsDuPlan, ActionsDInteraction, ActionsDeFranchissement,
  ActionsDesSites, ActionsDuMarchand, ActionsDeTaverne, ActionsDeReparation, ActionsDuMecanisme, ActionsDuMedecin,
  ActionsDuRepos, ActionsDHorloge, ActionsDuTourDeCampagne, ActionsDeLaGarde, ActionsDuChantier, ActionsDesChefsDePoste,
  ActionsDuConseil, ActionsDesCaptifs, ActionsDuCoffre, ActionsDesAccords, ActionsDesChefs, ActionsDuSiege, ActionsDeLaSolde,
  ActionsDeLHumeur, ActionsDuVoyage, ActionsDesSecours, ActionsDeLaSuite, ActionsDesPreparatifs, ActionsDuLieu, ActionsDuBillet,
  ActionsDesPostesDeVoyage, ActionsDeLEquipage, ActionsDesPossessions, ActionsDuNavireDeCampagne, ActionsDeLEchangeDePiece,
  ActionsDuPort, ActionsDesActivitesEnMer, ActionsDeLaPlongee, ActionsDuVoyageEnMer, ActionsDuMarcheTerrestre {}

/** Un geste écrit en verbe du noyau et ses arguments, tel qu'un hôte le joue. */
export interface GesteDuNoyau {
  verbe: keyof ActionsDuNoyau;
  args: unknown[];
}

/** Un geste du noyau et ce qui le ferme maintenant (`null` : il se joue). */
export interface GesteFermable { geste: GesteDuNoyau; refus: RaisonDuRefus | null }

/** Le clic du champ, en combat comme en exploration : la case, et ce qu'elle porte. En combat, un premier clic pose
 *  l'aperçu, le même clic le confirme (`battle.preview`). */
export const CLIC_DU_CHAMP = 'cliquerLaCase' satisfies keyof ActionsDuNoyau;
