/** Ce qui ferme un jet, ce qui en refuse un, et un Test étendu mené. */
import type { NatureDEntree } from '../data/schemas/grammaire/mecanique/declencheurs';
import type { HitLocation } from './localisations';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import type { FauteDeDonnee } from './fauteDeDonnee';
import type { FaitDeDureeDeMaladie } from './faits';
import type { Condition } from './flowCore';
import type { CodexTarget } from './ruleRefs';
import type { TestDesigne } from './skills';
import type { Availability, CharKey, ConditionUnlock, FireArc } from './types';
import type { Money, Status } from './money';
import type { RaisonSansObjet } from './ops/sansObjet';
import type { PeriodeDeDose } from './consumables';
import type { PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import type { PosteDuLieu } from './effectifs';
import type { PrerequisDeBataille } from './activities';
import type { Echelle } from '../geometry/grid';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { RegleOptionnelleId } from './policy';
import type { HealMode } from './healing';
import type { ReserveVariee } from './talentEffects';
import type { CibleDAugmentation } from './advancement';
import type { RefDesignee, RefTypee } from '../data/schemas/grammaire/ref';
import type { PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import type { Coeur } from './modeleDeProgression';

/** Ce qui arrive à des prisonniers de guerre : pris ; leur rançon demandée ; rachetés ; échangés ; enrôlés ; fidèles aux leurs ; vendus ; relâchés ; évadés, faute de gardes ou de pain ;
 *  repris par les leurs ; livrés à la justice ; finis par une Activité (`factions.captifs.voies`). MyEdO/game#7707 ; MyEdO/game#5215 */
export const SORTS_DES_PRISONNIERS = ['pris', 'rancon', 'rachetes', 'echanges', 'enroles', 'fideles', 'vendus', 'relaches', 'evades', 'affames', 'delivres', 'livres', 'voie'] as const;
/** Ce qu'un vainqueur fait de ses prisonniers, parmi `SORTS_DES_PRISONNIERS`. */
export type SortDesPrisonniers = (typeof SORTS_DES_PRISONNIERS)[number];

/** La raison nommée d'un refus de pose d'un navire (`RefusDePose`, `noyau/planDeNavire.ts`). */
export type RaisonDuRefusDePose = 'horsDeLaZone' | 'echouage' | 'occupee' | 'collision';

/** Ce qui ferme un verbe du cycle de jet, ou la sortie d'une fenêtre (`sortieFermee`, `noyau/modalArbiter.ts`), maintenant ;
 *  `libelleDeLaFermeture` (`noyau/codex/refus.ts`) donne son libellé. */
export type FermetureDuJet =
  | 'sansJet' | 'nonOffert' | 'sansActeur' | 'rangeeTemoin' | 'jetImpose' | 'jetFige'
  | 'jetNonLance' | 'influencesDues' | 'jetLance' | 'jetReussi' | 'jetRate' | 'dejaRelance' | 'dejaPris'
  | 'sansChance' | 'chanceInterdite' | 'sansResilience' | 'sansDestin' | 'destinGarde' | 'sansBaseDeChance' | 'reserveAuxHeros'
  | 'deNonFixable' | 'desFixesInactifs' | 'usageDeSeancePris' | 'sansMalusALever' | 'sansVoieDInversion' | 'sansIssueOfferte'
  | 'choixCritiqueDu' | 'actionEngagee'
  | 'choixDu' | 'etapeHoteEnAttente' | 'horsSiege' | 'etapesDues' | 'etapesJouees' | 'soinEnCours' | 'paieDue' | 'halteDeVoyage' | 'herosADesigner'
  | 'quorumAttendu' | 'noteNonCouverte' | 'evenementsATirer' | 'revenusObliges' | 'rienARepartir' | 'choixAReprendre'
  | 'preparationDeBataille' | 'batailleEnCours' | 'batailleTerminee' | 'testSpectaculaireDu' | 'lieuOccupe';

/** Ce que nomme un refus de tentative : le Test d'une Compétence ou d'une Caractéristique, ou une action. */
export type QuoiRefuse = TestDesigne | { action: NomDeDonnee };
/** Ce qu'une étape de cascade attend, par son interaction (`stepInteraction`). */
export type AttenteDEtape = 'jet' | 'table' | 'de' | 'batch' | 'quantite' | 'choix' | 'affichage';
/** Un refus adressé à l'auteur : il cite par son `id` une désignation que la donnée ou l'état ne suit pas, sans libellé à
 *  dire. Un geste du joueur n'en rend un que s'il désigne ce que l'écran ne lui offre pas. #6853 */
type RefusPourLAuteur =
  | { motif: 'herosInconnu' | 'lanceurAbsent' | 'cibleAbsente' | 'sortAbsent' | 'medecinAbsent'
      | 'documentInconnu' | 'entiteAbsente' | 'sceneInconnue' | 'marchandAbsent'
      | 'lieuInconnu' | 'compagnieInconnue' | 'factionInconnue' | 'etablissementInconnu'
      | 'rencontreInconnue' | 'rencontreEnLice' | 'adversaireAttendu' | 'adversaireSansEmplacement' | 'regleOptionnelleInconnue' | 'ficheInconnue'
      | 'pretireInconnu' | 'jeuInconnu' | 'rangeeInconnue' | 'indiceInconnu'
      | 'carriereInconnue' | 'especeInconnue' | 'enginInconnu' | 'vehiculeInconnu'; id: string }
  | { motif: 'valeurNonConforme'; id: string; valeur: string }
  | { motif: 'gabaritsRefuses'; id: string; fautes: readonly string[] }
  | { motif: 'membreHorsReserve'; id: string; compagnie: string }
  | { motif: 'autreEtape'; vise: string; etape: PlayerText; id: string; attendu: AttenteDEtape }
  | { motif: 'pasCetteInteraction'; etape: PlayerText; id: string; attendu: AttenteDEtape; sert: AttenteDEtape }
  | { motif: 'choixInconnu'; cle: string; etape: PlayerText; voies: readonly string[] }
  | { motif: 'leveeFactionInconnue'; faction: string }
  | { motif: 'leveeProfilInconnu'; faction: string; profil: string }
  | { motif: 'politiqueInconnue'; faction: string; valeur: string }
  | { motif: 'politiqueSansRepli'; faction: string }
  | { motif: 'politiqueCondition'; faction: string; valeur: string }
  | { motif: 'politiqueConduite'; faction: string; valeur: string; lieu: string }
  | { motif: 'leveeCondition'; faction: string }
  | { motif: 'politiqueButs'; faction: string; valeur: string; raison: RaisonDuRefus }
  | { motif: 'leveeRecrueRefusee'; faction: string; raison: RaisonDuRefus }
  | { motif: 'equipeSansPoste'; sorte: string; poste: string }
  | { motif: 'leveeRythmeNonEntier'; faction: string; rythme: number }
  | { motif: 'leveePlafondNonEntier'; faction: string; plafond: number }
  | { motif: 'scenarioPoidsNonEntier'; scenario: string; poids: number }
  | { motif: 'reponseActiviteInconnue'; activite: string }
  | { motif: 'reponseProfilInconnu'; activite: string; profil: string }
  | { motif: 'routeSansPlateau'; route: string }
  | { motif: 'plateauDeRouteAbsent'; route: string; scene: string }
  | { motif: 'routeSansRencontre'; route: string; scene: string; rencontre: string }
  | { motif: 'sceneDeLieuAbsente'; lieu: NomDeDonnee; scene: string }
  | { motif: 'sceneSansRencontre'; lieu: NomDeDonnee; scene: string; rencontre: string }
  | { motif: 'enceinteSansAssaut'; lieu: NomDeDonnee; scene: string }
  | { motif: 'departProfilInconnu'; lieu: NomDeDonnee; compagnie: NomDeDonnee; profil: string }
  | { motif: 'departRecrueRefusee'; lieu: NomDeDonnee; compagnie: NomDeDonnee; raison: RaisonDuRefus }
  | { motif: 'factionSansDepart' | 'factionSansEspece'; faction: { id: string } }
  | { motif: 'ambitionInconnue' | 'ambitionPersonnelle'; lieu: NomDeDonnee; compagnie: NomDeDonnee; ambition: string }
  | { motif: 'ambitionSansOrdres'; lieu: NomDeDonnee; compagnie: NomDeDonnee; ambition: string; profil: string }
  | { motif: 'especeSansCarriere'; espece: { id: string }; carriere: { id: string } }
  | { motif: 'aucuneEspeceAdmise'; faction: { id: string }; carriere: { id: string } }
  | { motif: 'profilEffectif'; recrues: number; effectif: number }
  | { motif: 'profilTroupe'; troupe: number }
  | { motif: 'profilPeriode'; periode: number }
  | { motif: 'profilRenforts'; renforts: number }
  | { motif: 'profilDepart'; depart: number }
  | { motif: 'ordresPortee'; portee: number }
  | { motif: 'ordresReserve'; reserve: number }
  | { motif: 'ordresSeuilDeRepli'; seuil: number }
  | { motif: 'ordresRapportMin'; rapport: number }
  | { motif: 'ordresContratMin'; montant: number }
  | { motif: 'ordresPesentReplier' }
  | { motif: 'ordresPoids'; but: string; poids: number }
  | { motif: 'ordresAllure'; heures: number };
/** Pourquoi un geste, un Test ou une étape de flux n'a pas lieu, rédigée par `humanizeRefus`. `qui` : le sujet nommé du
 *  refus (personne, compagnie, établissement, indice, Test authoré), figé à sa naissance ; absent (`null`) : personne
 *  dans le groupe. Un champ de nom est un `NomDeDonnee`, jamais une phrase composée. `jetFerme` : ce qui ferme le verbe
 *  (`FermetureDuJet`). `reparationNonTentable` : personne dans le groupe ne peut tenter la réparation fluviale
 *  `reparation`. `raison` : le refus intérieur qu'une enveloppe emboîte (`progressionRefusee`, `careerRefused`). LDB 09 l.30 */
export type RaisonDuRefus =
  /** `source` : ce qui interdit la Compétence au porteur (`conditionGating`). LDB 48 l.35 */
  | { motif: 'nonTentable'; qui: NomDeDonnee | null; quoi: QuoiRefuse; source?: NomDeDonnee }
  | { motif: 'recuperationNonTentable'; etat: NomDeDonnee }
  | { motif: 'reparationNonTentable'; reparation: 'greement' | 'breche' }
  | { motif: 'pose'; pose: RaisonDuRefusDePose; navire: NomDeDonnee }
  | { motif: 'manoeuvreFermee'; manoeuvre: NomDeDonnee; condition: Condition }
  /** `minute` : celle de `gameTime` où elle rouvre. */
  | { motif: 'manoeuvreEnDelai'; manoeuvre: NomDeDonnee; minute: number }
  | { motif: 'attelageIncomplet' | 'vehiculeHorsDUsage' | 'vehiculeALArret' | 'vehiculeDejaAvance' | 'vehiculeSansChoc' }
  /** L'État `etat` du véhicule arrête sa marche. EW 17 l.20 */
  | { motif: 'vehiculeArrete'; etat: NomDeDonnee }
  /** L'État `etat` du véhicule en fait une épave. EW 19 l.122 */
  | { motif: 'vehiculeEpave'; etat: NomDeDonnee }
  | { motif: 'stationDejaServie'; station: NomDeDonnee }
  | { motif: 'bordFerme' | 'enPlongee' | 'cibleHorsDeLEau' }
  | { motif: 'pieceDejaTiree' | 'pieceHorsService'; arme: NomDeDonnee }
  /** EW 20 l.54 */
  | { motif: 'allongeDuBord'; arme: NomDeDonnee }
  /** Un coup coincé dans la pièce `arme` y reste encore `rounds` Rounds. DPG 30 l.165-167 */
  | { motif: 'pieceCoincee'; arme: NomDeDonnee; rounds: number }
  | { motif: 'tropGrandPourLaPlace'; qui: NomDeDonnee; vehicule: NomDeDonnee }
  | { motif: 'allieRetenu'; qui: NomDeDonnee }
  /** Le véhicule n'a que `reserve` points de `jauge`, le geste en coûte `cout`. */
  | { motif: 'reserveDuVehicule'; jauge: NomDeDonnee; cout: number; reserve: number }
  | { motif: 'horsDeLaRoute'; qui: NomDeDonnee }
  | { motif: 'bourseInsuffisante'; cout: Money }
  | { motif: 'coffreInsuffisant'; objet: { id: string }; n: number; stock: number }
  | { motif: 'gesteOffertFerme'; rouvre: number }
  | { motif: 'prixSansPayeur' | 'calePleine' | 'surcharge' | 'chantierInterrompu' }
  | { motif: 'sansSuite' | 'rienAReprendre' }
  | { motif: 'sansNavire' | 'pasAQuai' | 'gesteMaritimeIndisponible' | 'equipageABord' | 'aucunPosteAArmer' }
  | { motif: 'sansConstructeur' | 'sansReparateur' | 'sansMateriaux' | 'aucuneBlessureARestaurer' }
  | { motif: 'entretienSansNavire' | 'entretienIndisponible' }
  | { motif: 'aucuneCible' | 'sansHerosVivant' | 'aucunDialogue' | 'aucuneSceneDOrigine' | 'atterrissageImpossible'
      | 'etablissementNonDesigne' | 'interludeDejaOuvert' | 'horsDInterlude' | 'nuitARegler' | 'sansCarte' | 'niLieuNiRoute' | 'horsDesLieux'
      | 'enRoute' | 'candidatsDejaLa' | 'recruesNonAdmises' | 'recruesDejaEngagees' }
  | { motif: 'horsDuTrajet' | 'horsDuTrajetParEtapes' | 'horsDEtape' | 'horsDeLaJournee' | 'horsDeLaDescente' | 'etapeDejaOuverte' | 'lieuSansIntegrite'
      | 'sansBeteEnSelle' | 'sansBeteEnRoute' | 'sansBeteEnFuite' | 'tenantIndesigne' }
  | { motif: 'sansMarche' | 'sansPort' | 'pasUnEtablissement' | 'prerequisNonRempli' | 'sansRepos' }
  | { motif: 'jetFerme'; fermeture: FermetureDuJet }
  | { motif: 'caracteristiqueInexistante' | 'tableEpuisee' | 'pxInsuffisants' | 'talentMax' | 'unknownSkill' | 'unknownLevel'
      | 'sameLevel' | 'descenteFermee' | 'levelNotCompleted' | 'jumpNeedsGm' | 'especeFermee' | 'factionFermee' | 'niveauFerme' | 'newCareerFirstLevel' }
  | { motif: 'incompatible'; avec: RefTypee<'talent' | 'trait' | 'skill'> }
  | { motif: 'carrierePrealable'; carrieres: readonly string[] }
  | { motif: 'carriereAProlonger'; carriere: { id: string }; niveau: number }
  | { motif: 'parcoursSansTalent'; talent: { id: string } }
  | { motif: 'interditALEspece' | 'horsDuCulte' | 'secretDuMetier' | 'notCovered' | 'alreadyDesignated' | 'takenByOther' | 'darkOnlyOne' | 'darkNeedsNormal' | 'darkNeedsTeacher' }
  | { motif: 'domainCap'; cap: number }
  | { motif: 'prevDomain'; domain: { id: string }; advances: number; known: number; sorts: number; augmentations: number }
  | { motif: 'protectionInterdite'; qui: NomDeDonnee; par: { category: 'careers' | 'plansDeCarriere'; id: string } }
  | { motif: 'campSansCompagnie' | 'groupeEngage' | 'personneTropCharge' | 'chargeSansPreneur' }
  | { motif: 'sansBienDePrix' | 'sansAllie' }
  | { motif: 'reserveDeFocalisationCourte'; n: number; stock: number }
  | { motif: 'reserveInsuffisante'; qui: NomDeDonnee; reserve: ReserveVariee; n: number; stock: number }
  | { motif: 'membresTropCharges'; membres: readonly { qui: NomDeDonnee; porte: number; max: number }[] }
  | { motif: 'blessuresInsuffisantes'; qui: NomDeDonnee; n: number; max: number }
  | { motif: 'sansMise' | 'priantBeni' | 'sansCompetenceDeSoin' | 'sansActeDeSoin' | 'indiceSansNouveau' | 'testFerme'
      | 'compagnieAilleurs' | 'compagnieEnnemie' | 'compagnieSansBesoin' | 'compagnieSansPlace' | 'meceneDejaPose' | 'faveurDejaDue' | 'rumeurConnue' | 'siteFouille' | 'etablissementVacant' | 'tenantAbsent' | 'sansPlace' | 'echoppeFermee' | 'sansCommerce'
      | 'etablissementAcheve' | 'compagnieEnDouble' | 'compagnieSansMembre' | 'membreEnDouble'
      | 'rienAEnseigner' | 'membreMort' | 'rienASoigner' | 'soigneurSansActe' | 'acteNonPropose' | 'poserHorsDuTour' | 'mainsGantelees' | 'armureHorsDeSaTaille'; qui: NomDeDonnee }
  | { motif: 'factionDejaPrise'; faction: { id: string } }
  | { motif: 'especeRefusee'; faction: { id: string }; espece: { id: string } }
  | { motif: 'francTireurRefuse'; faction: { id: string }; creature: { id: string } }
  | { motif: 'effectifComplet'; faction: { id: string }; max: number }
  | RefusPourLAuteur
  | FauteDeDonnee
  | { motif: 'pointsManquants'; car: CharKey }
  | { motif: 'pointsSousLeMinimum'; car: CharKey; min: number }
  | { motif: 'pointsAuDelaDuMaximum'; car: CharKey; max: number }
  | { motif: 'totalDesPoints'; pose: number; total: number }
  | { motif: 'stateLockFlee'; qui: NomDeDonnee; etat: { id: string } }
  | { motif: 'outOfTrade' | 'repliqueReconnue'; objet: NomDeDonnee }
  | { motif: 'sortsImprimes' | 'sortsDuGabarit' | 'personnageIllisible' | 'personnageDAutreFormat' | 'talentCarriereInconnu' }
  | { motif: 'horsListes' | 'horsImprimes'; sort: { id: string } }
  | { motif: 'quota'; sort: { id: string }; liste: NomDeDonnee; n: number }
  | { motif: 'inventoryLocked' | 'backgroundInCombat' | 'xpInCombat' | 'xpEntreLesAventures' | 'breakInCombat' }
  | { motif: 'objetSansPorteur' | 'objetBrise' | 'giveNotFound' | 'loadoutNotFound' | 'loadoutConjured' | 'loadoutLast' | 'loadoutItemNotFound'
      | 'loadoutWorn' | 'mainInutilisable' | 'offHandIneligible' | 'offHandTwoHanded' | 'sangleIncompatible' | 'ramasserInconnu'
      | 'ramasserSansHeros' }
  | { motif: 'possessionIntrouvable' | 'dejaAbandonnee' | 'possessionHorsDuGroupe' | 'dejaAvecLeGroupe' | 'reprendreEmbarquee' | 'pasEmbarquee' | 'beteConvalescente'
      | 'batailleEnCours' | 'pasMontable' | 'refuseLeCavalier' | 'pasMontee' | 'rienAForcer' | 'dejaForcee' | 'pasForcee' | 'aucunNavire' | 'calesPleines' | 'lieeASonMaitre'
      | 'beteMorte' | 'pasAttelable' | 'tropPetitePourTirer' | 'dejaAttelee' | 'beteEnSelle' | 'pasAttelee' | 'aucunVehiculeAAtteler' }
  | { motif: 'vehiculeSansAttelage' | 'attelageTropCharge' | 'vehiculeTropCharge' | 'vehiculeSansPlace'; vehicule: NomDeDonnee }
  /** Le rythme qui ferait aller le véhicule à `m`, au-delà de ce que tient l'équipe présente (`rythmesDeRoute`). EW 16 l.37-39 */
  | { motif: 'rythmeIntenable'; vehicule: NomDeDonnee; m: number }
  | { motif: 'attelageAuComplet'; vehicule: NomDeDonnee; max: number }
  | { motif: 'attelageSousLeMinimum'; vehicule: NomDeDonnee; n: number; minimum: number }
  | { motif: 'beteHorsDEtat'; bete: NomDeDonnee }
  | { motif: 'pasAvecLeGroupe'; geste?: 'embarquer' }
  | { motif: 'grimoirePlein' | 'grimoireEntame' | 'apparenceNonAdmise' | 'apparenceSansCatalogue' | 'rangementNonAdmis' | 'doublureManquante' | 'inajustable' | 'mecanismeBloque' | 'mecanismeLibre' | 'objetHorsDuMonde' | 'poserConjure' | 'objetIncessible' | 'poserSansScene' | 'ramasserHorsDePortee'; objet: NomDeDonnee }
  | { motif: 'hommeDeMainSEquipe' | 'acheteDeSaSolde'; qui: NomDeDonnee }
  | { motif: 'armureNeVaPas' | 'stowTooBig' | 'bienDeLHomme'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'giveSelf' | 'poserHorsDuGroupe'; porteur: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'giveNotColocated'; porteur: NomDeDonnee; destinataire: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'possessionAilleurs' | 'possessionChargee' | 'possessionDEntreprise'; chose: NomDeDonnee }
  | { motif: 'coqueSansEaux'; navire: NomDeDonnee }
  | { motif: 'pieceSansAffut'; piece: NomDeDonnee }
  | { motif: 'embarquementNature'; enfant: NomDeDonnee; hote: NomDeDonnee }
  | { motif: 'embarquementCapacite'; used: number; capacity: number }
  | { motif: 'heroOfAnotherSeat' | 'champFerme' | 'ambitionEntamee' | 'ambitionTenace' | 'ambitionNonOfferte' | 'etapeNonDeclarable' | 'inapteALaDestinee' | 'aucunePrediction' | 'predictionEnAttente' | 'destineeFixee' }
  | { motif: 'predictionHorsLongueur'; max: number }
  | { motif: 'unknownSlot' | 'mainSansEntrainement' | 'seuilDeCorruption'; qui: NomDeDonnee }
  | { motif: 'pxInsuffisantsDuHeros'; qui: NomDeDonnee; cout: number }
  | { motif: 'charNeedsMentor'; qui: NomDeDonnee; quoi: CibleDAugmentation }
  | { motif: 'advancedSkillOutOfCareer' | 'skillNotAcquirable'; qui: NomDeDonnee; competence: RefDesignee }
  | { motif: 'talentOutOfCareer'; qui: NomDeDonnee; talent: RefDesignee }
  | { motif: 'progressionRefusee'; qui: NomDeDonnee; quoi: CibleDAugmentation | { talent: RefDesignee }; raison: RaisonDuRefus }
  | { motif: 'careerRefused' | 'designateRefused'; qui: NomDeDonnee; raison: RaisonDuRefus }
  | { motif: 'hoteSeul' | 'siegeHoteSeul' | 'rienAREpartir' | 'cotiersAvantLeJet' | 'groupeVide' | 'guestPending' | 'lancementParLHote' | 'niveauEtBudget'
      | 'sansFormat' | 'partyInCombat' | 'seatSlotsSpent' | 'herosDecede' | 'herosDamne' | 'herosALaRetraite' | 'horsDeLaReserve' | 'horsDUneReserve'
      | 'dejaDeLaCompagnie' | 'lienDePatronage' | 'retourAGages' }
  | { motif: 'horsDesPlaces' | 'sansPatron' | 'soiMeme' | 'dejaCePatron' | 'patronMort' | 'patronLie' | 'patronFrancTireur' | 'celebreMort' | 'aDesHommesDeMain'
      | 'autreCompagnie' | 'autreSiege' | 'hommeDeMainMort' | 'mutationHorsDuPlan' | 'mutationNecessaire' | 'limitesDeMutation' }
  | { motif: 'siegeHorsDeLaTable' | 'herosAbsentDuGroupe' | 'hommeDeMainSuitSonPatron' | 'emplacementInconnu' | 'emplacementOccupe'
      | 'compagnieHorsDeLaPartie' | 'editionEnPartie' | 'compagnieDuGroupe' | 'siegeDuMonde' | 'participantInconnu' | 'siegeEnReconnexion' }
  | { motif: 'partyFull'; max: number }
  | { motif: 'partyDuplicate' | 'prosthesisNotTrainable'; qui: NomDeDonnee }
  | { motif: 'prosthesisTrained'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'tenueParLIA'; compagnie: NomDeDonnee }
  | { motif: 'decideParUnAutreSiege' | 'creationDejaOuverte' | 'bandeAuTerme'; siege: NomDeDonnee }
  | { motif: 'varianteDUnAutreSigne'; signe: NomDeDonnee }
  | { motif: 'budgetInvalide'; px: number; argent: Money }
  | { motif: 'editionHorsCoeur'; edition: Coeur; coeur: Coeur }
  | { motif: 'niveauHorsCarriere'; carriere: { id: string }; niveau: number }
  | { motif: 'planInconnu' | 'profilInconnu' }
  | { motif: 'planHorsCarriere'; plan: { id: string }; carriere: { id: string } }
  | { motif: 'aucuneEspece'; carriere: { id: string } }
  | { motif: 'maxiAtteint'; talent: RefDesignee }
  | { motif: 'repartitionDesPoints'; total: number; raison: RaisonDuRefus }
  | { motif: 'sellRefused' | 'barterRefused' | 'craftRefused' | 'orderRefused'; raison: RaisonDuRefus }
  | { motif: 'offrandeExigee' | 'achatsOuverts' | 'activiteSansCible' | 'detteEnCours' | 'financementInterdit' | 'apportInvalide'
      | 'talentInconnu' | 'sansMaisonDeBanque' | 'mecenatHorsLieu' | 'bankIndiceHorsPlacement' | 'faveurDueAuHeros'
      | 'faveurImportanteHorsActivite' }
  | { motif: 'sansExpert' | 'drawPending' | 'deEnAttente' | 'noActivityLeft' | 'activiteHorsAccueil' | 'revenusObliges' | 'revenusInterditsIci' | 'sansCompetenceDeGain'
      | 'sourceSansCompetenceDeGain' | 'sourceInconnue' | 'sansEntreprise' | 'sansDetteDEntreprise' | 'dejaInvestisseur'
      | 'craftNoSkill' | 'craftNone' | 'inventionNonPlanifiee' | 'entrainementUnknown' | 'rituelNoSelection' | 'rituelEntame' | 'noSavoirMagie'
      | 'noPsychTrait' | 'psychTraitNotTarget' | 'sansArme' | 'noWeaponToMaster' | 'weaponNotTarget' | 'noArtefact' | 'artefactNotTarget'
      | 'noArmourToRepair' | 'armourNotTarget'
      | 'noSpellToMemorize' | 'spellNotTarget' | 'aucunAnimalADresser' | 'aucunFamilierAAmeliorer' | 'aucunObjetAEcouler' | 'aucunProduitAVendreIci' | 'aucunVentARefracter' | 'aucunObjetAGraver' | 'aucunObjetARetoucher' | 'depotRestreint' | 'depositPurseKo' | 'bankTierKo'
      | 'mecenatDepotKo' | 'faveurNonDue' | 'fermeAuxDetenus' | 'repondDUnDelit' | 'tuteurAbsentDeLaGeole' | 'carriereHorsDeLaGeole' | 'passageFerme' | 'sansAmende'; qui: NomDeDonnee }
  | { motif: 'possessionRequiseManquante'; qui: NomDeDonnee; objets: readonly { id: string }[] }
  | { motif: 'sansOutils' | 'sansAtelier'; qui: NomDeDonnee; metier: RefDesignee }
  | { motif: 'ouvrageHorsDuTalent'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'metierHorsDeLOuvrage'; qui: NomDeDonnee; objet: { id: string }; metiers: RefDesignee[] }
  | { motif: 'objetManquant'; qui: NomDeDonnee; objet: { id: string; spec?: string } }
  | { motif: 'composantManquant'; qui: NomDeDonnee; objet: { id: string }; creatures: string[]; unites: number }
  | { motif: 'qualiteInadmise' | 'qualiteDejaLa' | 'runeHorsForme'; qualite: { id: string } }
  | { motif: 'capacitesAuMaximum' | 'runesAuMaximum' | 'runesMajeuresAuMaximum'; max: number }
  | { motif: 'dejaMagique' | 'proprieteInconnue' }
  | { motif: 'sansRancuneDeSang'; qui: NomDeDonnee; qualite: { id: string } }
  /** L'objet `matiere` dont se tire une matière de l'ouvrage `objet`. HEPG 09 l.184 */
  | { motif: 'matiereManquante'; qui: NomDeDonnee; objet: { id: string }; matiere: { id: string } }
  | { motif: 'choixAFaire'; choix: 'ouvrage' | 'capacite' | 'batiment' | 'contact' | 'dieu' | 'benediction' | 'etablissement' | 'possession' | 'creancier'
      | 'competence' | 'sourceARelever' | 'depot' | 'sort' | 'groupe' | 'talent' | 'entrainement' | 'animal' | 'familier' | 'discipline' | 'ingredient' | 'objet' | 'rune' | 'atout' | 'vise' | 'sens' | 'identite' | 'arme' | 'cible' }
  | { motif: 'montantAChoisir'; min: number; max: number }
  | { motif: 'sommeAChoisir'; min: Money; max: Money }
  | { motif: 'specialisationDOuvrageAChoisir'; source: NomDeDonnee }
  | { motif: 'activiteHorsDuFamilier'; qui: NomDeDonnee; activite: NomDeDonnee }
  | { motif: 'activiteDUneBete'; qui: NomDeDonnee }
  | { motif: 'activiteFermee' | 'activiteSansVoie' | 'activiteDUnAutreLieu' | 'reserveeAuxDetenus' | 'apresLaBanque' | 'activiteDejaPrise'; activite: NomDeDonnee }
  | { motif: 'changementALIntermede' | 'expertRequis'; qui: NomDeDonnee; activite: NomDeDonnee }
  | { motif: 'reussiteSansObjet'; qui: NomDeDonnee; activite: NomDeDonnee; sansObjet: RaisonSansObjet | FaitDeDureeDeMaladie }
  | { motif: 'incomeBlocked'; qui: NomDeDonnee; evenement?: CodexTarget }
  | { motif: 'sourceInterdite'; source: NomDeDonnee; evenement?: CodexTarget }
  | { motif: 'sourceEnRepos'; source: NomDeDonnee }
  | { motif: 'sourceSansPiece'; source: NomDeDonnee }
  | { motif: 'apportHorsBourse' | 'craftMaterialsKo' | 'bourseDuPayeurInsuffisante'; qui: NomDeDonnee; cout: Money }
  | { motif: 'orderTooExpensive' | 'apportHorsRichesse' | 'apportAuDela'; cout: Money }
  | { motif: 'apportMinimal'; minimum: Money }
  | { motif: 'objetAuDelaDuPlafond'; cout: Money; plafond: Money }
  | { motif: 'mecenatMin'; min: Money }
  | { motif: 'etablissementSansCredit'; sorte: { id: string } }
  | { motif: 'bankIndiceHorsBornes'; indice: number }
  | { motif: 'outilManquant'; qui: NomDeDonnee; objet: { id: string } }
  | { motif: 'equipementInconnu' | 'artefactSansTarif' | 'inventionSansRecette' | 'ouvrageHorsDuRegistre' | 'artefactSansCeGroupe'; objet: { id: string } }
  | { motif: 'ingredientsSansEmplacement' | 'ingredientsLoin'; objet: NomDeDonnee }
  | { motif: 'orderInShops'; objet: NomDeDonnee; disponibilite: Availability }
  | { motif: 'talentNonApprenable' | 'talentManquant'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'rituelSansBete' | 'rituelSansFamilier' | 'rituelDUnFamilier' | 'rituelHorsDomaine' | 'rituelSansCreature' | 'rituelSansPortail' | 'rituelSansVies' | 'rituelPrealableManque'; sort: { id: string }; qui: NomDeDonnee }
  | { motif: 'rituelSansZone'; sort: { id: string }; zone: { id: string }; qui: NomDeDonnee }
  | { motif: 'traitContraireAuFamilier'; trait: { id: string }; creature: { id: string } }
  | { motif: 'rituelBeteDejaLiee' | 'rituelBeteSansTrait'; animal: NomDeDonnee; trait: { id: string } }
  | { motif: 'rituelBeteSansHarmonie'; animal: NomDeDonnee; qui: NomDeDonnee }
  | { motif: 'rituelNonAppris' | 'rituelNoFormula' | 'rituelNonJouable' | 'rituelEnCombat' | 'sortHorsCommande'; sort: { id: string } }
  | { motif: 'composantTropCher'; sort: { id: string }; cout: Money }
  | { motif: 'composantRequis'; qui: NomDeDonnee; sort: { id: string } }
  | { motif: 'objetHorsDesHeros' | 'rienATransferer' | 'aucunPorteurColocalise' | 'quantiteNulle' | 'transfertNonRetenu' }
  | { motif: 'enVenteAilleurs'; lieu: NomDeDonnee }
  | { motif: 'ciblePleine'; porteur: NomDeDonnee }
  | { motif: 'paiementEnObjetsRefuse'; objet: NomDeDonnee; n: number; stock: number }
  | { motif: 'horsDesAchatsDInterlude' | 'absentDesEtals' | 'panierVide' | 'panierFige' | 'rienAVendre' | 'repartitionSansMembre' | 'trocSansPrix'
      | 'trocSansStock' | 'rechercheSansDisponibilite' | 'journeeDeRecherchePassee' | 'rechercheDejaFaite' | 'commandeSansNom' | 'aucunMarcheARefuser' | 'marchandageOte'
      | 'marchandMefiant' | 'marchandageVerrouille' | 'dejaMarchande' | 'sansNegociateur' }
  | { motif: 'stockEpuise' | 'sansPrix' | 'preneurSansInteret' | 'irreparable' | 'bourseInsuffisantePourLaReparation' | 'bourseInsuffisantePourLAjustement' | 'detectionDejaTentee'; objet: NomDeDonnee }
  | { motif: 'evaluationARetenter'; objet: NomDeDonnee; jours: number }
  | { motif: 'dressageJuge' | 'factureJugee'; objet: NomDeDonnee }
  | { motif: 'commandeDejaPassee' | 'unAchatAuDessusDuStatut' | 'marchandageAuDessusDuStatut'; qui: NomDeDonnee }
  | { motif: 'trocExige'; n: number; objet: NomDeDonnee; dispo: number }
  | { motif: 'ecartDeTailleImpayable' | 'ecartDeTailleIrremboursable'; objet: NomDeDonnee; cout: Money }
  | { motif: 'contrepartieInsolvable'; compagnie: NomDeDonnee; montant: Money } | { motif: 'marchandSansFonds'; caisse: Money; montant: Money }
  | { motif: 'creationInachevee'; reste: 'race' | 'variante' | 'mutation' | 'carriere' | 'caracteristiques' | 'talents' | 'talentDeCarriere'
      | 'bourse' | 'planDeCarriere' | 'nom' | 'age' }
  | { motif: 'carriereSansNiveau1' | 'carriereHorsEspece' | 'reassignationUnique' | 'competenceDEspeceDouble' }
  | { motif: 'dotationsDuNiveauSuivant' | 'augmentationsDeCaracteristiques' | 'bonusDeCaracteristiques' | 'destinEtResilience'
      | 'augmentationsDeCarriere'; n: number; actuel: number }
  | { motif: 'sortsAChoisir'; liste: NomDeDonnee; n: number; actuel: number }
  | { motif: 'optionAChoisir'; option: NomDeDonnee }
  | { motif: 'competencesDEspece'; plus5: number; plus3: number }
  | { motif: 'specialisationAChoisir'; competence: NomDeDonnee }
  | { motif: 'maxAugmentationsParCompetence'; competence: NomDeDonnee; max: number }
  | { motif: 'augmentationsParPas'; competence: NomDeDonnee; pas: number }
  | { motif: 'competencePrise'; competence: RefDesignee; raison: RaisonDuRefus }
  | { motif: 'utilisationDuTalent' | 'utilisationDuTalentTire' | 'talentCarriereAbsent' | 'talentCarriereSansSpec'
      | 'talentCarriereNonCouvert'; talent: RefDesignee }
  | { motif: 'ordreRefuse'; compagnie: NomDeDonnee; raison: RaisonDuRefus }
  | { motif: 'budgetDeLaRecrue'; carriere: { id: string }; raison: RaisonDuRefus }
  | { motif: 'modeNonDesservi' | 'groupeNonMonte' | 'passageSansTarif' | 'groupeTropCharge' | 'sansMembreDebout' | 'prixDesAlimentsRegionInconnue' }
  | { motif: 'adversairesPlusGrands' | 'alreadyAiming' | 'aucuneArmeADesarmer' | 'frenzyOnly' | 'localGame' | 'noBattement'
      | 'noBattementTarget' | 'noCoupBas' | 'noRenversement' | 'aucunAvantageAPrendre' | 'noDesarmement' | 'aucunATromper' | 'noEntanglingWeapon' | 'runeEveillee' | 'noLoadedPostes'
      | 'pasAMainsNues' | 'noMeleeSet' | 'noVisor' | 'sansObturateurs' | 'noMoveToUndo' | 'noPushbackWeapon' | 'noRangedWeapon' | 'noShantySinger' | 'nothingToReload' | 'noTrample'
      | 'pushUndercrew' | 'shantyQuartSung' | 'singleLoadout' | 'sousLEtat' | 'spellNotFocusable' | 'stateNoRecoverTest'
      | 'unableToAct' | 'actionSpent' | 'noExtraAction' | 'actionIntacte' | 'actionDejaAchetee' | 'avantageIndividuel' | 'aucunEngageABattre' | 'movementStarted' | 'ruseInconnue' | 'noDressageEnCombat' | 'noDresserTarget' | 'noEmpriseTarget' | 'noCharmerTarget' | 'aucunEffraye' | 'influencePerdue' | 'noFrenzy'
      | 'noIntimiderTarget' | 'neCraintPlusCeRound' | 'noAimTarget' | 'noObservedTarget' | 'observationInterrompue' | 'noChargeTarget' | 'noMomentum' | 'noPosteManned' | 'noRank' | 'noReserveToVent' | 'noShieldsman' | 'noTeamToAid' | 'notAVehicle'
      | 'notAVessel' | 'notAtHelm' | 'notEngaged' | 'notMounted' | 'notRoundStart' | 'mainTenue' | 'personneNAgit' | 'bouclierUtilise'
      | 'sansCandidat' | 'sansCandidatDuContexte' | 'sansEntree' | 'effetSansGesteOffert' | 'gesteHorsCombat' | 'gesteOffertJoue' | 'prodigeDuRoundJoue' | 'sansMalusDIvresse' | 'loadoutSwapped' | 'hullHasNoBody' | 'alreadyEngaged' | 'cannotMove'
      | 'prone' | 'cannotRun' | 'courseDejaCourue' | 'encercle' | 'grappleResolved' | 'frappeEnAttente' | 'formationBloquee' | 'sansSortDissipable' | 'horsDIssue' | 'retenuAuCombat' | 'esquiveInterdite' | 'aucunPassageBas' | 'accule' | 'aucunGouffre' }
  | { motif: 'mouvementEpuise' | 'mouvementEntrelace' | 'nonPilote' | 'montureEmportee' | 'actionDeLaMonturePrise' | 'montureASonTour' | 'approcheNonArmee' | 'cibleDeSonCamp'; qui: NomDeDonnee }
  | { motif: 'tropHaut' | 'tropBas'; qui: NomDeDonnee; metres: number }
  | { motif: 'enVol' | 'pasEnVol' | 'auSol' | 'appareilDejaManoeuvre' | 'altitudeAuPlusHaut' | 'altitudeAuPlusBas'; qui: NomDeDonnee }
  | { motif: 'frenzyMustAttack' | 'engageAilleurs' | 'structureInentamable'; qui: NomDeDonnee; cible: NomDeDonnee }
  | { motif: 'detourneDeLaCible'; qui: NomDeDonnee; cible: NomDeDonnee; averti?: true }
  | { motif: 'cibleGratuiteInterdite' | 'cibleNonVivante'; qui: NomDeDonnee; attaque: NomDeDonnee }
  | { motif: 'binomeAuBouclier'; bouclier: NomDeDonnee; tientLeBouclier: boolean }
  | { motif: 'marcheSeulement'; temps: NomDeDonnee }
  | { motif: 'bordeeNoArc' | 'bordeeDechargee'; navire: NomDeDonnee; cote: FireArc }
  | { motif: 'bordeeHorsPortee' | 'bordeeSansServant'; navire: NomDeDonnee }
  | { motif: 'bordeeSurPassager'; qui: NomDeDonnee; navire: NomDeDonnee }
  | { motif: 'defenseNonGagnee'; geste: 'riposte' | 'degats' | 'repousser' }
  | { motif: 'ripostesPortees'; n: number; plafond: number }
  | { motif: 'elanInsuffisant'; qui: NomDeDonnee; cout: number; avantage: number }
  | { motif: 'stanceHeroOnlyCrowd' | 'stanceHeroOnlyHold' | 'stanceNoCrowd' | 'stanceNoMovementToYield' | 'stanceSansObjet' | 'stanceNotAShot'
      | 'approcheToiPourFrapper' | 'chargeHorsPortee' | 'desengageAvantDeRejoindre' | 'cibleHorsDePortee' | 'meleeOutOfRange'
      | 'sansJeteur' | 'sansParticipant' | 'sansPartenaire' | 'ligneDeVueMasquee' }
  | { motif: 'attaqueInterdite'; qui: NomDeDonnee; portee: PorteeDAssaut; source: NomDeDonnee }
  | { motif: 'determinationInterdite' | 'actionInterdite' | 'mouvementImpose' | 'elanIntransmissible' | 'armureInterdite'; qui: NomDeDonnee; source: NomDeDonnee }
  | { motif: 'armureInterditeLa'; qui: NomDeDonnee; lieux: HitLocation[]; source: NomDeDonnee }
  | { motif: 'attaqueImposee'; qui: NomDeDonnee; cible: NomDeDonnee; source: NomDeDonnee }
  | { motif: 'equipeTropReduite' | 'armeQuiEntrave' | 'armeHorsDeSaTaille' | 'sansSpecialisationDeTir'
      | 'engageSansPistolet' | 'armeARecharger'; qui: NomDeDonnee; arme: NomDeDonnee }
  | { motif: 'tirRapideSansArme'; qui: NomDeDonnee }
  | { motif: 'attaqueDuRoundPrise'; qui: NomDeDonnee }
  | { motif: 'tirTropProche'; arme: NomDeDonnee; bande: NomDeDonnee }
  | { motif: 'tirHorsArc'; arme: NomDeDonnee; cote: FireArc }
  | { motif: 'armesADistanceBannies'; arme: NomDeDonnee }
  | { motif: 'tirEmpecheParLeTemps'; arme: NomDeDonnee }
  | { motif: 'horsDuTirEnSelle'; arme: NomDeDonnee }
  | { motif: 'sansMunition'; arme: NomDeDonnee; munition: NomDeDonnee }
  | { motif: 'fearNoApproach'; qui: NomDeDonnee; source: NomDeDonnee }
  | { motif: 'ordreTropDangereux'; qui: NomDeDonnee }
  | { motif: 'actionInconnue'; id: string }
  | { motif: 'noFocusSkill'; qui: NomDeDonnee; sort: { id: string }; canaux?: string[] }
  | { motif: 'focusBlocked'; par: NomDeDonnee }
  | { motif: 'reserveDUnAutreVent'; vent: NomDeDonnee }
  | { motif: 'offreAbsente'; action: { id: string } | NomDeDonnee | null }
  | { motif: 'componentArcaneOnly'; sort: { id: string } }
  | { motif: 'componentNotAComponent'; objet: NomDeDonnee }
  /** ZI 47 l.113-115 */
  | { motif: 'versementSansSolvant' | 'versementSansDose'; objet: NomDeDonnee }
  /** LDB 10 ; CRB 021 l.740 */
  | { motif: 'objetPrevuSansTalent' | 'objetPrevuEpuise'; qui: NomDeDonnee }
  | { motif: 'objetPrevuHorsDesPoches'; qui: NomDeDonnee; objet: NomDeDonnee }
  /** MSRC 09 l.11, l.15, l.19 */
  | { motif: 'preparationSansCompetence'; objet: NomDeDonnee; competence: RefDesignee }
  | { motif: 'domaineNonPratique'; qui: NomDeDonnee; domaine: { id: string } }
  | { motif: 'preparationPerimee'; objet: NomDeDonnee; preparation: PreparationId }
  | { motif: 'objetPerime'; objet: NomDeDonnee; jours: number }
  | { motif: 'usageTropLongEnCombat'; objet: NomDeDonnee; minutes: number }
  /** ZI 47 l.147 */
  | { motif: 'dosesInsuffisantes'; objet: NomDeDonnee; restent: number; demande: number }
  | { motif: 'componentAlreadyBound'; objet: NomDeDonnee; sort: { id: string } }
  | { motif: 'sansApprenti'; sort: { id: string } }
  | { motif: 'sortDejaConnu' | 'sortInapprenable' | 'sortInconnuDuMaitre' | 'sortOublie' | 'grimoireRefuse' | 'grimoireMainsPrises' | 'supportSansCeSort' | 'spellUnknown'; qui: NomDeDonnee; sort: { id: string } }
  | { motif: 'sortsDuMaitreAtteints'; qui: NomDeDonnee; n: number }
  | { motif: 'sourceEnMouvement' | 'sansLameAPortee'; qui: NomDeDonnee }
  | { motif: 'sansPriant' | 'poursuiteSansParticipant' }
  /** HEPG 51 l.170, l.187, l.210 ; SWC 07 l.177 */
  | { motif: 'sansIntrigue' | 'intrigueHorsContexte' | 'intrigueReponseAttendue' | 'intrigueRienASonder' | 'intrigueDejaALInterlude' }
  | { motif: 'intrigueTropTot'; a: number }
  | { motif: 'offreRetiree' }
  | { motif: 'contenance'; porteur: NomDeDonnee; libre: number; capacite: number }
  | { motif: 'enCombat' | 'horsCombat'; effet: Effect['type'] }
  | { motif: 'regleEteinte'; regle: { id: RegleOptionnelleId } }
  | { motif: 'poseurAbsent' | 'leveeAuPlafond'; faction: { id: string } }
  | { motif: 'roleSansTitulaire'; role: { id: string } }
  | { motif: 'maladieDejaPortee'; qui: NomDeDonnee; maladie: { id: string } }
  | { motif: 'sansNiveau' | 'autreSorte'; sorte: { id: string } }
  | { motif: 'contactDejaSolide'; contact: NomDeDonnee }
  /** EDO 80 l.17 */
  | { motif: 'belierSansEffet'; degats: number; bonusDEndurance: number }
  | { motif: 'accesReserve'; texte: NomDeDonnee }
  | { motif: 'conditionsManquantes'; texte: NomDeDonnee; manque: Condition[] }
  | { motif: 'plafondDeFocalisation'; domaine: { id: string }; augmentations: number }
  | { motif: 'sorteDAmbitionFermee'; sorte: { id: string } }
  | { motif: 'marqueQuiInterdit'; marque: NomDeDonnee }
  | { motif: 'adversaireTropNombreux'; engages: number; max: number }
  | { motif: 'corpsConsacre'; qui: NomDeDonnee; sort: { id: string } }
  | { motif: 'cibleInattaquable'; qui: NomDeDonnee; sort?: { id: string } }
  | { motif: 'sortDejaActif'; qui: NomDeDonnee; sort: { id: string }; uneFois?: 'parCible' | 'parDomaine' }
  | { motif: 'conditionDeLancement'; sort: { id: string }; condition: Condition }
  | { motif: 'sortDeDeuxLanceurs'; sort: { id: string } }
  | { motif: 'projectileSansCible' | 'sansLigneDeVue' | 'sansObjetVise' | 'sansPorteVisee' | 'cibleHorsDesBetes'; sort: { id: string } }
  | { motif: 'sortHorsDePortee' | 'zoneHorsDePortee'; sort: { id: string }; portee: number; echelle?: Echelle }
  | { motif: 'incantationBloquee' | 'priereBloquee'; qui: NomDeDonnee; par: NomDeDonnee }
  | { motif: 'talentDePriereManquant'; qui: NomDeDonnee; talent: 'beni' | 'invocation' }
  | { motif: 'talentSuspendu'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'pouvoirPrete'; qui: NomDeDonnee; a: NomDeDonnee }
  | { motif: 'ventAbsent' | 'grimoireIllisible'; qui: NomDeDonnee; sort: { id: string }; domaine: { id: string } }
  | { motif: 'talentManquant'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'talentRetireParLePeche'; qui: NomDeDonnee; talent: 'beni' | 'invocation'; culte: { id: string }; peche: number; seuil: number }
  | { motif: 'priereImposee'; qui: NomDeDonnee; source: NomDeDonnee }
  /** Un geste que retient un Test de Conscience raté, `jusqua` sa fin, ou, sans terme, le culte de qui le ferait.
   *  LDB 40 l.25-31 ; LDB 41 l.76 ; CRB 066 l.77 */
  | { motif: 'gesteFerme'; qui: NomDeDonnee; culte: { id: string }; jusqua?: 'tour' | 'jour' }
  /** Un Test raté le retient dehors jusqu'au lendemain. VDM 61 l.21 */
  | { motif: 'nEntrePas'; qui: NomDeDonnee; entree: NatureDEntree }
  | { motif: 'soinsParLaBarre' | 'personneASoigner' | 'patientIntrouvable' | 'infirmerieFermee'
      | 'operationEnCours' | 'acteAuDelaDuRound' | 'soigneursDuRoundPris' | 'aideMedicaleRequise' | 'aucunChirurgien' | 'aucunSoigneurDAnimal' }
  | { motif: 'sansFournitures' | 'poseSansTest' | 'bandageAEngager' | 'exigeSoinAuxAnimaux' | 'sansGuerison'
      | 'sansSoinAuxAnimaux' | 'pasUnAnimal' | 'soinAuxAnimauxHorsActe' | 'dexteriteSansFiche' | 'bandageHorsEtatPanse'
      | 'dexteriteHorsEtatPanse' | 'dexteriteSansBandages' | 'soinIncidentUtilise' | 'soinDejaRecu' | 'soinHorsCombat'
      | 'etatVerrouille' | 'sansDetermination' | 'etatNonPorte' | 'remedeAEngager' | 'remedeSansTest' | 'testHorsDuRemede'
      | 'sansMetierDEmpoisonneur' | 'remedeASoi' | 'soinMagiqueSeul' | 'guerisonReservee' }
  | { motif: 'rienATraiter'; acte: HealMode }
  | { motif: 'verrouParActe' | 'verrouJusquALaFinDeLaRencontre'; acte: ConditionUnlock }
  | { motif: 'verrouDeLEtat'; etat: { id: string } }
  | { motif: 'verrouDUnPassif'; etat: { id: string }; par: CodexTarget }
  | { motif: 'determinationSansFenetre'; etat: { id: string }; source: CodexTarget }
  | { motif: 'horsDeLaHalle' | 'rienAAcheter' | 'sansPorteur' | 'horsDuNavire' | 'avitaillementVide' | 'eauSansSuivi' }
  | { motif: 'pasDuVin' | 'vinEvalue'; offre: NomDeDonnee }
  | { motif: 'lotMinimal'; min: number }
  | { motif: 'bourseSousPlancher'; plancher: Money }
  | { motif: 'bradageRefuse' | 'dumpRefused' | 'carburantHorsVente' | 'cargaisonIllicite'; cargaison: { id: string } }
  | { motif: 'venteAuLieuDAchat' | 'venteSansAcheteur'; cargaison: { id: string }; jour: number }
  | { motif: 'milieuDejaCherche' }
  | { motif: 'roleSansSolde' | 'aucunABord' | 'roleHorsDuProfil'; role: { id: string } }
  | { motif: 'vivreHorsVente'; vivre: { id: string } }
  | { motif: 'sansMaterielDeBord'; objet: { id: string } }
  | { motif: 'aucunMarinAEntrainer' | 'navireSansEncLibre' | 'entretienSansUsure' | 'entretienMatATerre' | 'entretienTravauxCaducs'
      | 'entretienSansEquipage' | 'testDeReparationManque' | 'reparationEnCaleSeche' | 'avarieNonReperee' | 'aRemplacer' }
  | { motif: 'entretienSansPieces' | 'entretienSansMateriaux' | 'sansPiecesDetachees'; enc: number }
  | { motif: 'activitesDuGroupeManquantes'; total: number; n: number }
  | { motif: 'aucunNavireEnEtat' | 'immobile' | 'virageSansPropulsion' | 'virageSansBarre' | 'plafondNul' | 'navireSansCoque' | 'hullIntact' | 'hullClean' | 'sansReparateurEnMer' | 'sansCaleSeche' | 'sansAtelierDAppareil'
      | 'reparationEnCours' | 'upgradeNotFound' | 'paieHorsBourse' }
  | { motif: 'caleSurchargee'; pct: number }
  | { motif: 'equipageSousLeMinimum'; n: number; minimum: number }
  | { motif: 'autonomieTropCourte'; distance: number; autonomie: number }
  | { motif: 'upgradeRequires' | 'upgradeSupports'; amelioration: { id: string }; autre: { id: string } }
  | { motif: 'upgradeIsTrait' | 'upgradeNoPrice' | 'upgradeEmbedded' | 'upgradeNeedsShipyard'; amelioration: { id: string } }
  | { motif: 'partieDejaEnCours' | 'equipeContreLaSalle' | 'aucunCompagnon' | 'personneDansLaSalle' | 'abandonEntreDeuxManches' }
  | { motif: 'challengerAbsent' | 'adversaireAbsent' | 'equipeSansCoequipier' | 'coequipierHorsEquipe'; jeu: { id: string } }
  | { motif: 'coequipierSansProfil'; jeu: { id: string }; profil: { id: string } }
  | { motif: 'potSansMise'; qui: NomDeDonnee }
  | { motif: 'horsDuTour' | 'consommableHorsDuTour' | 'ramasserHorsDuTour' | 'siegeSansCible' | 'patientHorsDeContact'
      | 'soigneurPnj' | 'consommableHorsRencontre' | 'corpsImmobile' | 'castCancelLocked'; qui: NomDeDonnee }
  | { motif: 'largageTropHaut' | 'largageHorsDeLAppareil' }
  | { motif: 'caseHorsDAtteinte' | 'caseSansChemin' | 'courseNonArmee' | 'determinationHorsCombat' | 'determinationSansMalusPsy'
      | 'soinNonArme' | 'cannotDispel' | 'cibleRepetee' | 'cibleIneligible' | 'plusEnMain' }
  | { motif: 'frenesieDoitCharger'; qui: NomDeDonnee; cible: NomDeDonnee }
  | { motif: 'navireAmarre' | 'bordeeSansNavire'; navire: NomDeDonnee }
  | { motif: 'sansEauSousLaCoque' | 'pontOccupe' | 'coqueEnPlongee'; qui: NomDeDonnee }
  | { motif: 'plongeeHorsDeLaMer' }
  | { motif: 'tirArmeDeMelee'; arme: NomDeDonnee }
  | { motif: 'objetNonConsommable' | 'remedeSansEffet'; objet: NomDeDonnee }
  | { motif: 'ciblesAuDela'; cap: number }
  | { motif: 'plafondDElan'; n: number }
  | { motif: 'magieDuTourClose' }
  | { motif: 'sortHorsDeLActionGratuite'; ni: number }
  | { motif: 'sortSansDegats' | 'formeNonOfferte' | 'blessuresHorsBornes' | 'choixDeCiblesNonOffert' | 'optionDuSortNonOfferte' | 'capDePousseeNonOffert' | 'domaineNonOffert' | 'axeFerme' | 'aucunPasARendre'
      | 'surincantationEpuisee' | 'surincantationExclusive' | 'horsCranDOption' | 'sortNonLance' | 'aucunJetADecliner' | 'tousLesJetsFaits' }
  | { motif: 'conditionDOptionNonTenue'; condition: Condition }
  | { motif: 'poseEnDouble'; pose: 'zone' | 'chain' | 'remplace' }
  | { motif: 'bandagesConditionDeLaDexterite' | 'fournitureSansEffet' | 'fournitureHorsContact' | 'soigneurEnCombat' | 'depecageEnCombat' | 'usageHorsCombat' }
  | { motif: 'consommableSansEffet'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'doseDejaPrise'; qui: NomDeDonnee; objet: NomDeDonnee; periode: PeriodeDeDose }
  | { motif: 'objetNonPorte' | 'mainOccupee' | 'motDePouvoirInconnu'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'objetHorsDeLaMainPrincipale'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'objetReserveAuxGroupes'; objet: NomDeDonnee; groupes: readonly string[] }
  | { motif: 'objetEnRecharge'; objet: NomDeDonnee; heures: number }
  | { motif: 'objetDepensePourLAventure'; objet: NomDeDonnee }
  | { motif: 'objetSansEntretien' | 'objetSansOccupant' | 'objetSansReaction'; objet: NomDeDonnee }
  | { motif: 'magieEndormie'; objet: NomDeDonnee; raison: CodexTarget | null }
  | { motif: 'consommableSansObjet'; qui: NomDeDonnee; objet: NomDeDonnee; sansObjet: RaisonSansObjet | FaitDeDureeDeMaladie }
  | { motif: 'prepDone' | 'allActed' | 'sceneHorsSituation' | 'roundJoue' | 'sceneResolue' | 'rallyHorsPhase' | 'rallyNobody' | 'aleaHorsRound' }
  | { motif: 'preparationRequise'; prerequis: PrerequisDeBataille }
  | { motif: 'postedCannot'; qui: readonly NomDeDonnee[]; action: NomDeDonnee }
  /** Ceux d'un camp qui n'ont pas de case où entrer en bataille. MyEdO/game#6102 */
  | { motif: 'combattantsSansPlace'; qui: readonly NomDeDonnee[] }
  | { motif: 'aucunPoste'; action: NomDeDonnee }
  | { motif: 'positionDejaRompue'; scene: NomDeDonnee }
  | { motif: 'aleaDejaPose'; alea: NomDeDonnee }
  | { motif: 'bourseDuHerosInsuffisante'; qui: NomDeDonnee; cout: Money }
  | { motif: 'aucuneSequence' | 'sequenceAuBilan' | 'reglageAbsent' | 'gesteAbsent' | 'gesteHorsDeSaRangee' | 'secondCoupImpose' | 'coupEngage' | 'chargeEngagee' }
  | { motif: 'pasAidant' | 'aidantPlusFort'; qui: NomDeDonnee; jeteur: NomDeDonnee }
  | { motif: 'tropDAidants'; jeteur: NomDeDonnee; n: number }
  | { motif: 'choixNonDeclare' | 'fenetreFermee' | 'choixHorsDeSaRangee' | 'choixFerme' | 'choixHorsBornes'
      | 'fenetreSansSortie' | 'fenetreSansValidation' }
  | { motif: 'abandonDemande' | 'abandonChoixEnCours' | 'abandonEntreDeuxTests' | 'armeDEnfoncementIndisponible' }
  | { motif: 'reglesALHote' | 'reglesVerrouilleesEnCombat' }
  | { motif: 'sansScene' | 'dialogueEnCours' | 'personneNePeutAgir' | 'niExplorationNiCombat' | 'combatTermine' | 'actionArmee'
      | 'aucunActif' | 'caseNonVoisine' | 'sansReceptionDuSaut' | 'passageMure' | 'simplePas' | 'franchissementNonOffert' }
  | { motif: 'pasLaMain' | 'doitSeDesengager' | 'surLaParoi' | 'mainsPrises' | 'paroiTropDifficile' | 'sommetInaccessible' | 'arriveeOccupee' | 'sauteurPasDebout'
      | 'meneurPasDebout'; qui: NomDeDonnee }
  | { motif: 'piedATerreRequis'; action: { id: string } }
  | { motif: 'mouvementInsuffisant'; qui: NomDeDonnee; cout: number; echelle?: Echelle; geste: 'grimper' | 'enjamber' | 'sauter' | 'seSuspendre' | 'franchirLeGouffre' }
  | { motif: 'testSansAction'; qui: NomDeDonnee; test: 'escalade' | 'chute' | 'saut' }
  | { motif: 'horsDePas' | 'formationAvantLeCombat' | 'herosVivantAttendu' | 'meneurEnCombat' | 'sautHorsDeLaCaseDuGroupe'
      | 'aucunSautVersLaCase' | 'accesHorsDePortee' | 'accesDejaOuvert' | 'corpsDansLaPorte' | 'porteVerrouillee' | 'porteSansVerrou' }
  | { motif: 'autreEtage'; etage: number }
  | { motif: 'tempsEnRounds' | 'tempsParLeTour' | 'dureeNonEntiere' }
  | { motif: 'planEnCombat' | 'tirageEnAttente' | 'echoppesSansObjet' }
  | { motif: 'achatNonOffert' | 'achatSansEffet'; qui: NomDeDonnee }
  | { motif: 'pxDeLaPremiereEtape'; etape: NomDeDonnee; px: number }
  | { motif: 'actionDExploration' | 'sansPlaceLibre' | 'placeHorsDeLAbord' | 'apportsHorsBourse' | 'fouilleHorsExploration'
      | 'horsPiece' | 'testHorsExploration' }
  | { motif: 'actionHorsDePortee'; action: NomDeDonnee }
  | { motif: 'aucunChemin'; x: number; y: number; etage: number | null }
  | { motif: 'figurantMuet'; qui: NomDeDonnee }
  | { motif: 'refuseDInteragir'; qui: NomDeDonnee; psychologie?: { id: string }; source?: NomDeDonnee }
  | { motif: 'propInerte' | 'toutTrouve'; objet: NomDeDonnee | null }
  | { motif: 'modificateurDuSite' | 'poursuivantsASemer' | 'fouilleEnCours' | 'horsSite' | 'autreSite' | 'autreRangee' | 'horsPiste'
      | 'fouilleClose' | 'semaineDeVisitePassee' | 'defensesAFranchir' | 'personneAuPoste' | 'sansGarde' | 'aucunCombattant' | 'siteDejaOuvert' | 'tableDeSitesInconnue' | 'siteSansBataille' }
  | { motif: 'fouilleAbsente'; rangee: NomDeDonnee }
  | { motif: 'horsDEtat'; qui: NomDeDonnee }
  | { motif: 'ecranDuLieuFerme' | 'chambrePleine' | 'piecesDejaRecoltees' | 'equipageComplet' | 'vivresSansSuivi' }
  | { motif: 'pointSansScene'; lieu: NomDeDonnee }
  | { motif: 'fretInsuffisant'; cargo: { id: string }; n: number; stock: number }
  | { motif: 'lieuHorsCarte' | 'routeAbsente' | 'departEnCombat' | 'deplacementParOrdre' | 'routeASensUnique'
      | 'destinationInconnue' | 'portBloque' }
  | { motif: 'posteNonTenu'; poste: { id: string } }
  /** Ce qui ferme le rang de lieutenant à un membre (`noyau/lieutenantsFlow.ts`). MyEdO/game#7875 */
  | { motif: 'dejaChef' | 'dejaLieutenant' | 'sansRang'; qui: NomDeDonnee }
  | { motif: 'lieutenantsAuComplet'; max: number }
  | { motif: 'deploiementClos' }
  | { motif: 'horsDuDeploiement'; qui: NomDeDonnee }
  | { motif: 'niveauTropBas'; qui: NomDeDonnee; niveau: number }
  | { motif: 'aucunTour' | 'campagneFinie' | 'tourRevele' | 'ordreNonOffert' | 'horsDuCamp' | 'tourApresLeCombat' | 'groupeEnScene' | 'sansRencontre'
      | 'autreRencontre' | 'autresCompagnies' | 'autresMembres' | 'autrePossession'
      | 'lieuOccupe' | 'partieNonAttendue' | 'partieIllisible' | 'horsDeSaPlage' | 'lieuChange' }
  | { motif: 'compagnieEnRoute' | 'eclaireurEnRoute' | 'eclaireurSeul' | 'compagnieOccupee' | 'compagnieSansVivant' | 'compagnieHorsCarte' | 'compagnieHorsDesLieux' | 'horsAgglomeration'
      | 'compagnieVaincue' | 'sansEclaireur' | 'retenueAuTravail' | 'lieuNonCommande' | 'chefAbsent' | 'sansTroupe' | 'devantLaPlace' | 'enfermee' | 'nAssiegePas' | 'navireLoinDeLaCompagnie'; compagnie: NomDeDonnee }
  /** Ce qui ferme un geste d'un héros au conseil d'une ville (`noyau/siegerEnVille.ts`). MyEdO/game#7769 */
  | { motif: 'sansConseil' | 'sansAffaire' | 'voixSansPrise' | 'voixAcquise' | 'voixHostile' | 'voixIncorruptible' | 'salleAcquise' | 'sansVoixAuConseil' | 'dejaAuConseil' | 'siegeFerme' | 'electionOuverte' | 'propositionRecente' }
  /** Ce qui ferme un chantier au lieu que l'on tient (`noyau/chantierDuLieu.ts`). MyEdO/game#6075 */
  | { motif: 'chantierOuvert' | import('./constructions').EmpechementDeBatir }
  /** Ce qui ferme un geste sur un captif de guerre (`noyau/sortDesCaptifs.ts`). MyEdO/game#7707 */
  | { motif: 'captifHorsDePortee' | 'ranconDemandee' | 'sansRancon' | 'captifSansDelit' | 'captifFidele' | 'essaiRecent' | 'echangeInegal' | 'captifDUnJoueur' | 'captifDesAutres' | 'lieuSansGuet' | 'siensSansArgent' | 'captifARegler' }
  /** Ce qui ferme un geste envers un chef (`noyau/chefs.ts`). MyEdO/game#7711 */
  | { motif: 'sansInterlocuteur' | 'dejaParle' | 'dejaOffert' | 'estimeTropBasse' | 'campHostile' | 'sansHommesADonner' | 'sonPropreCamp' | 'chefLoyal' | 'chefRival' | 'sansCamp' | 'posteSuperieurTenu' }
  /** Ce qui ferme un geste envers une compagnie franche (`noyau/compagniesFranches.ts`). MyEdO/game#7860 */
  | { motif: 'dejaLouee' | 'contratEnCours' | 'licenceRefusee' | 'pasDesSiens' | 'capitaineEnPlace' }
  | { motif: 'serviceTropCourt'; n: number }
  /** Ce qui ferme un accord entre factions (`noyau/accords.ts`). MyEdO/game#7712 */
  | { motif: 'neTraitePas' | 'horsLaLoi' | 'dejaLies' | 'sertUnAutre' | 'tropFaible' | 'nulAMarier' | 'dejaEnPaix' | 'refusRecent' | 'dejaPropose' | 'sansProposition' | 'dejaBienVu' | 'sansAccord' | 'rienADevoir'
      | 'dejaVerse' | 'neSeDemandePas' | 'sansEnnemi' | 'tientDejaUnLieu' | 'sansFiefARemettre' | 'mariageIndissoluble' | 'accordATerme' | 'accordTropNeuf' | 'duEnRetard' | 'cadeauRecent' | 'sansRefus' | 'serviceDejaDu' | 'dejaDesSiens'
      | 'neSeComprennentPas' | 'neVeutPasDArgent' | 'butinReclame' | 'rienARendre' }
  /** Ce qui ferme un geste du siège d'une place (`noyau/siegesDuTour.ts`). MyEdO/game#7708 */
  | { motif: 'sansFactionQuiPrenne' | 'garnisonCommandee' | 'neFaitPasDePrisonniers' | 'sommationRecente' | 'placeLibre' | 'conditionRefusee' | 'placeAffamee' }
  | { motif: 'placeFermee' | 'lieuEnVue'; lieu: NomDeDonnee }
  | { motif: 'approcheFaite'; compagnie: NomDeDonnee; lieu: NomDeDonnee }
  | { motif: 'statutTropBas'; statut: Status }
  | { motif: 'siegeDUneAutreClasse'; classes: readonly string[] }
  | { motif: 'affectationVide' | 'miliceAuLieu' | 'guetNonCommande' | 'posteTenu' | 'sansPoste' | 'travailAuLieu' | 'lieuOuvert' | 'horsDeLaColonie' | 'habitantsCalmes' | 'dejaIndemnises' }
  | { motif: 'travailFini'; travail: { id: string } }
  | { motif: 'equipeComplete'; travail: { id: string }; places: number }
  | { motif: 'posteRefuseDeServir'; poste: PosteDuLieu }
  | { motif: 'hommesManquants'; hommes: number }
  | { motif: 'compagnieDUnJoueur' }
  | { motif: 'compagnieDUnSiege'; compagnie: NomDeDonnee; siege: NomDeDonnee }
  | { motif: 'allureRefusee'; heures: number; max: number }
  | { motif: 'ordresAttendus' | 'siegeDistant'; sieges: readonly NomDeDonnee[] }
  | { motif: 'dureeDuTourNonEntiere'; duree: number }
  | { motif: 'delaiDOubliNonEntier'; oubli: number }
  | { motif: 'paliersDeVictoireNonCroissants'; rapports: readonly number[] };
/** Le refus nommé d'une ligne non tentable (`RollLineBase.refus`, `ligneSansJet`). */
export type RefusNonTentable = Extract<RaisonDuRefus, { motif: 'nonTentable' }>;

/** Un fait des lignes de grappin d'un abordage (`noyau/grappins.ts`), noms tels que le groupe les connaît à sa naissance
 *  (`nomDe`) : l'ennemi qui `tient` sa ligne, la `coque` halée de `rangees` ou `retenue` par `refus`, les coques `reunies`,
 *  la corde `rompue`, l'`echappee` du groupe. MSRC 43 l.68-70 ; EDO 80 l.17 */
export type FaitDuGrappin =
  | { genre: 'tient' | 'rompue'; nom: PlayerText }
  | { genre: 'halage'; coque: PlayerText; rangees: number }
  | { genre: 'retenue'; coque: NomDeDonnee; refus: RaisonDuRefusDePose }
  | { genre: 'reunies'; coque: PlayerText }
  | { genre: 'echappee' };

/** Un Test étendu mené par un porteur nommé. LDB 62 l.333 ; CRB 086 l.296 ; LDB 21 l.25 ; LDB 10 l.182 ; LDB 46 l.131-135 ;
 *  LDB 23 l.76, l.100 */
export type EtenduMene = 'recharge' | 'rechargeEnActions' | 'peur' | 'chirurgie' | 'reeducation' | 'focalisation' | 'ouvrage';
