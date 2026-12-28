/**
 * LE TOUR DE CAMPAGNE (MyEdO/game#5753, #5695 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3) : chaque compagnie de
 * la carte reçoit un ordre (`ordonner`), celles de l'IA le leur à la révélation ; la révélation (`resoudreLeTour`) fait
 * partir les compagnies qui marchent et avance le temps du tour pas à pas (`reprendreLeTour`), chaque fin de tranche de
 * marche y jugeant sa fatigue, chaque arrivée y logeant sa compagnie et chaque croisement de camps hostiles sur une route
 * y révélant sa rencontre, qui suspend le pas jusqu'à son rendu ; à la fin du tour, il révèle les rencontres des camps
 * hostiles réunis à un même lieu, donne à une faction seule le lieu qu'elle doit conquérir, et clôt le tour quand aucune
 * n'attend. Une marche dans une même ville à plan se fait à l'ordre, sans prendre le tour (`marcheSurLeChamp`,
 * MyEdO/game#7024). Une partie neuve pose les compagnies de départ de sa
 * carte (`poserLesCompagniesDeDepart`, plan § 3.12) ; la clôture d'un tour lève les compagnies échues de chaque faction
 * (`leverDesCompagnies`, MyEdO/game#5959). Un seul écrivain de la position : l'op `deplacerCompagnie`.
 */
import { tempsSubiPar } from './meteoDuLieu';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import { memeCleDObjectif, type Compagnie, type Jeu, type Objective } from './etat';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { IdDeCompagnie, IdDeModeDeVoyage, IdDeProfil, IdDeRoute } from './designations';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { DureeEnJours } from '../data/schemas/grammaire/valeurs';
import type { IdDeLieu } from '../lib/idDeLieu';
import {
  BUTS_DE_CAMPAGNE,
  entreeDeNarration,
  type ButDeCampagne,
  type EntreeDuJournal,
  type FaitDuTour,
  type OuDuFait,
  type RaisonDuRefus,
} from '../engine/journal';
import type { IssueDuGroupe } from '../engine/combat';
import type { Possession } from '../engine/possession';
import { estLigneDeDR, type Combatant, type EffectSource, type LigneDeDR, type ModLine } from '../engine/types';
import { actorStatus, reactionAuStatutDe } from '../engine/social';
import { deDeReactionAuStatut } from '../data/schemas/catalogue/social';
import type { SaveGame } from './persistance/save';
import { idDeRosterDuMembre } from './persistance/roster';
import { etatDuHerosRetire } from './succession';
import { ecrireActeur } from './monde/combatants';
import type { GameOp } from '../engine/ops';
import type { Id } from '../data/schemas/grammaire/ref';
import { refusDuProfil, type ProfilsDeCompagnie } from './profilsDeCompagnie';
import { especesAdmises, newDraft } from './creation/brouillon';
import type { Livre } from '../data/schemas/catalogue/composition';
import { groupeDisponible, metiersAccueillis, postesSansTitulaire, recruesCherchees, valeurAuPoste, type Besoin } from './besoinsDeCompagnie';
import type { CompagnieDeDepart, MapPlace, WorldMap } from './worldMap';
import { aCourtDeVivres, vivresAssuresParmi } from '../engine/provisions';
import {
  cranEntre,
  estAllieDe,
  lieuDeLaFaction,
  memeTenant,
  memeVille,
  noeudDe,
  noeudsDuLieu,
  relationsDe,
  tenantDe,
  type Partie,
  ennemies,
} from '../engine/factions';
import type { Attitude } from '../data/schemas/grammaire/faction';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import { activitesDeVoyage, activityById } from '../engine/activities';
import { maxBy } from '../engine/pick';
import {
  ciblesDuGrief,
  griefsDuMonde,
  reclame,
  leseDuSite,
  type GriefDetenu,
} from './griefs';
import { lotDeLObjet, patchDesGriefs, patchDuTransfert, resolveCarrier } from './monde/carrier';
import { bourseBrass } from '../engine/bourse';
import { dayIndex, dureeEnJours, minutesParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { nomDe } from '../engine/nom';
import {
  compagniesDuParticipant,
  participantDeLaCompagnie,
  avecLaCompagnie, changerLaCompagnie,
  avecLaReserve,
  bandeSortie,
  compagnieParId,
  avecLaRouteFinie,
  compagniesQuiTiennent,
  detachesDeLaCompagnie,
  estUnePlaceDeLaCompagnie,
  tenantDeLaCompagnie,
  compagnieTenante,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  nommesPlaces,
  enLice,
  estDUnJoueur,
  estUnLieuDeSaFaction,
  herosDeLaReserve,
  hommesDebout,
  membreParId,
  membresDebout,
  videeParLaMort,
  type EtatDesCompagnies,
  membresARefaire,
  leveeAuPlafond,
  aDesCaptifs,
} from './compagnies';
import { avanceAvecEntretien } from './horloge';
import { checkPartyWiped } from './partyWipe';
import { parReprise } from './reprises';
import {
  bandesDesJoueurs,
  drapeauxDeLaBande,
  estTenueParUnSiege,
  joueursDeLaRencontre,
  nomDuSiege,
  siegeDeLaCompagnie,
  siegesDeLaRencontre,
  tenuParUnHumain,
  worldSeat,
} from './sieges';
import {
  arcsDesRoutes,
  cadreDe,
  designeLaRoute,
  designeLeLieu,
  distancesDepuis,
  enVille,
  lieuDuGroupe,
  lieuxParDistance,
  type MapRoute,
  otherEnd,
  placeById,
  regionDe,
  routesCliquables,
  routesConnues,
  villeDuLieu,
  profilDeVoyageDeLaRoute,
  routesFrom,
  saisonDeLaRoute,
  estHabite,
} from './worldMap';
import {
  avecLaBande,
  bandeRendue,
  memoireAvec,
  memoireDeLaCompagnie,
  minuteriesNeuves,
  parParticipant,
  type BandeRendue,
} from './partDesCles';
import { pourLeLecteur, sansLesNoms } from './visionDuGroupe';
import { journalAvec, type JournalTenu } from './journal';
import { logerLaCompagnieASonLieu } from './lieuDeLaReserve';
import { nourrieAuLieu, quitterLeTravail, retenueAuTravail, sansLeSou, seMettreAuTravail, travailOffert } from './travailDesCompagnies';
import { type MarquePosee } from '../engine/croissances';
import { conditionCtxDe, cotisationDeLaCompagnie, faitsDuMouvement, partagerLeGain, payFromGroup, prixHorsChoix, refusDuMontant } from './bourseFlow';
import {
  baseHoursPerDay,
  declareArrivalDiseases,
  devisDeTrajet,
  emettreLaFinDuVoyage,
  payerLesPeages,
  etapesDuJour,
  maxHoursPerDay,
  refusDuTrajet,
  vitesseAPied,
  vivresDuTrajet,
  seuilDEtape,
  seuilPasse,
  travelArrivalCare,
  type DevisDeTrajet,
} from './travelFlow';
import {
  metaDesVoyageurs,
  etatInitialDEtape,
  joursANourrir,
  heuresDuJour,
  heuresMarchees,
  marcheursDe,
  minuteDeMarche,
  trajetDEtape,
  tranchesFinissantEntre,
  type EtatDEtape,
  type TrancheDeMarche,
} from './voyageursDuTrajet';
import { applyTravelFatigue, travelModeLabels, type TravelMode } from '../engine/travel';
import { estJete } from '../engine/tests';
import { fromBrass, priceToMoney, toBrass, type Money } from '../engine/money';
import { catalogEntryOf } from '../engine/articles';
import { refusDAcces, walkFlow } from '../engine/flowCore';
import { objetsAuMonde } from '../engine/capabilities';
import { gabaritDObjet, trappingDuCatalogue, unitesDeLObjet, unitesDuTrapping } from '../engine/items';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import { dieStep, idDansLaSequence, libelleDuTeste, monoStep, openSequence, sourceDeLaGraine } from './rollSeam';
import { deSansFenetre } from './testSansFenetre';
import { etapeDeMarcheForcee } from './restFlow';
import { nightBands } from './nightBands';
import { touchActors } from './combatOrParty';
import { garanti } from '../lib/garanti';
import { numerote } from '../lib/numerote';
import { tableTotale } from '../lib/tableTotale';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import {
  applyEffects,
  cloturer,
  comptePorteursDeSuite,
  confierLaSuite,
  MAIN_RENDUE,
  nePeutPasDifferer,
  runFlow,
  sequenceEnAttente,
  montantAuSoldeDeLObjectif,
  solderCeQuiSEnVa,
  lignesDuStatut,
  reactionAuStatutActive,
} from './combatEffects';
import { issueOpposee, jetDeLOpposition, jouerPourLIA, runCascadeImmediate } from './cascade';
import { acheteurDesPrises } from './merchantFlow';
import { refusDuMarche } from './landMarketFlow';
import { lieuxDuNegoce, negocier, type FraisDeRoute } from './negoceDesCompagnies';
import { laisserLesSedentaires } from './gages';
import { contratsOuverts, lieuxDeLObjet, lieuxDesContrats, offresDesObjets } from './lieuFlow';
import { emplettesDesPreparatifs, faireLesEmplettes, faireReparer } from './achatsALEtal';
import { preparatifsDuTrajet, type Preparatif } from './preparatifs';
import {
  afficheDe,
  candidatEnVue,
  candidatsAuPoste,
  engagerLeCandidat,
  gagesOffertsAuPoste,
  metierDeLAffiche,
  lieuDeRecrutement,
  poserLAffiche,
  sonderLeLieu,
} from './recrutement';
import { previsionsDeTrajet, ravitaille, sePrepare, type TronconPaye } from './previsionsDeTrajet';
import { partagerLesSacs } from './partageDesSacs';
import { besoinsDuConvoi, cargaisonDe, livraisonDe, placeDansLesSacs } from './convoi';
import {
  creerLaCompagnie,
  objectifsEnCours,
  sorteDe,
  type OptionsDeCreationDeCompagnie,
  laisserPartirLeHeros,
} from './partyFlow';
import { engagerLEffectifDeDepart, recompenserLaCompagnie } from './piloteDesCompagnies';
import { delitsDe, delitsRecents, impunite, lieuxAPatrouiller, jugerLeTour } from './justiceDuTour';
import { applyOpsDuTour, jouerLesOpsDuTour } from './opsDuTour';
import { mettreAuxFers, remettreALaCompagnie, reprendreLesDetenus, tableauLePlusProche } from './justiceFlow';
import { chasserLeTour, jugerLaChasse, jugerLaTraque, remplirAuCombat } from './chasse';
import { detrousser, jugerLEmbuscade, prendreLaCargaison, tendreLEmbuscade } from './embuscade';
import { biensTenus, niveauDe } from './developpement';
import { ecrireLesMarques } from './marques';
import { allerAuxNouvelles } from './innFlow';
import { passerLesRumeurs } from './passageDesRumeurs';
import { attacheDeLEquipe, equipeDeTrop, equipesAEnvoyer, partirEnEquipe, remettreLesParts, rentrerAuRepaire, type EquipeDeRepaire } from './equipes';
import { chassesDe, lieuxDeLaCible, mandatsOuverts } from './mandats';
import { nombreDeMisHorsDeCombat } from '../engine/formule';
import { refusDuTermeDeBareme, type TermeDeBareme } from '../engine/modeleDeProgression';
import { valeurDeLaBande } from './valeurDuCombattant';
import { activitesDuSite, finirLaVisite, sansLeSite, siteAFouiller, siteIci, visiterLeSite, type EtatDuSite } from './sites';
import { surfaceTientLaMain } from './modalArbiter';
import { termeDUneBande } from './chapitreRecap';
import { refuserGeste } from './refusVisible';
import { battleRng } from './battleRng';
import { WORLD_STEP_OWNER, type Cloture, type ScheduledEffect, type Suite } from './pendings';
import { marquesDuMonde } from './monde/usable';
import { dire, listeEt, t } from '../i18n';
import { ligneDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import { fluxDerive, makeRNG } from '../engine/dice';
import { cleDuNoeud, refDeLieuDe } from '../data/schemas/grammaire/lieu';
import { catalogueDu } from '../engine/catalogueDu';
import { puissanceDesMachines } from './monde/machinesDeSiege';
import { apresLesPertes, nombreDHommes, presenceDuGuet, reunis, troupesDe } from '../engine/effectifs';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import {
  comblerait,
  engagerAuPlateau,
  aguerrirLesSurvivants,
  enseigneDeLaGarde,
  gardeDuLieu,
  hommesAMobiliser,
  hommesEnNombre,
  mettreSurPied,
  perdreDesHommes,
  peutRejoindreSonLieu,
  redeployerLesGuets,
  rejoindreSonLieu,
  rentrerAuLieu,
  tenantEnPersonne,
} from './garde';
import { entrainerLesPostes, pourvoirLesPostes, remplacerLesMorts } from './chefsDePoste';
import { suivreLesChefs } from './chefs';
import { DEFIER, jugerLeCommandement, jugerLeDefi, PRENDRE, suivreLesFranches, traiterAvecUneFranche } from './compagniesFranches';
import { ecrireLaFranche, estLibre, louerDesLeDepart, seLouent } from './franches';
import { compterLHumeur, constaterAuLieu, suivreLHumeur } from './humeurDesLieux';
import { suivreLesRefugies } from './refugies';
import { APPROCHES, menerLesApproches, refusDApprocher, seApproche, servirLeComplice, type Approche } from './approches';
import { aUnComplice, gardesSues, groupeVoitLaGarde, observatrice, retenirLesGarnisons } from './renseignement';
import { ecrireLaVie, jugerLaRencontre, leChef } from './viesDesChefs';
import { accueille, campDe, enTreve, lieuxAPortee, lieuxChezSoi, repliDe, seParcourt } from './camps';
import { suivreLesAccords } from './accords';
import { menerLaDiplomatie } from './diplomatieDeLIA';
import { compterLesEntentes, noterEntreLesCamps, unionDesVilles } from './ententes';
import { seBattent } from './hostilites';
import {
  ASSAILLANTS_PAR_DEFENSEUR, conduiteDuSiege, forceLEnceinteDe, hommesDeLaPlace, hommesDuCamp, lignesDeLaFaim, machinesDesCompagnies, peutAssaillir, peutSortir, placeAssiegee, pourraitAffamer,
  refusDuSiege, type PlaceAssiegee,
} from './placeAssiegee';
import {
  aDejaChoisi, alliablesDe, battentApresLesChoix, choixDeLEtape, choixDuTemperament, croisementAuLieu, etapesDuCroisement, hostilesDe, litLaReponse, reponsesALAlliance,
  type ChoixAuCroisement, type Croisement, type TemperamentsAuCroisement,
} from './croisement';
import { bandesVuesNotees, mondeVuPar, regardDe } from './vueDesBandes';
import { eclaireurDeLIA, partirEnEclaireur, refusDEclairer, rentrerLesEclaireurs } from './eclaireurs';
import { sEquiperDeSaBourse } from './delegationDuPlan';
import { compterLaBataille, meneurParmi, rangerLesBandes, tientSaBourse, type ReglageDesLieutenants } from './lieutenants';
import { suivreLesPlansDOffice } from './progressionDOffice';
import { jugerLaPiste, ouvrirLaPiste, pisterEnSecret, refusSansPisteur, seSuit } from './pistage';
import { mettreLeSiege, quitterLeLogement } from './siegesDuTour';
import { connaitLesPrisonniers } from './captifs';
import { prendreDeForce } from './priseDuLieu';
import {
  capturerLesVaincus,
  delivrerLesCaptifsDe,
  epargneAuxPertes,
  garderLesPrisonniers,
  preneurDuCamp,
  verserLesRanconsDe,
  chasserLaGarnison,
} from './prisonniers';
import { tenirLesConseils } from './affairesDeVille';
import { lignesDeLaSolde, retenirLaTroupe, solderLesTroupes } from './soldeDesTroupes';
import { avancerLesTravaux, ordonnerLesTravaux, puissanceDesTravaux } from './travauxDuLieu';
import { ajouterLaPossession } from './possessionsFlow';
import { battleOutcome, clampMight, mightReduction, puissancesDeDepart, type IssueDeLaBataille } from '../engine/massBattle';
import type { SuiteDeBataille } from './massBattleFlow';
import { buildActorView } from '../engine/actorView';
import type { ActorView } from '../engine/flowCore';
import { corruptionGain } from '../engine/corruption';
import { expositionsDues, nAttendQueDesExpositions } from './corruptionFlow';
import { COND, hasCondition, poserInconscientSiAbsent, purgerLesEtats, saigneAuRound } from '../engine/conditions';
import { fateSaveOrDie, survivreParLeDestin } from '../engine/fortune';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { estUnBien, type Applique } from '../engine/faits';
import { collectionDuCatalogue, entreeDe, entreeOfferteDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import type { Scene } from './monde/scene';
import type { ScenarioDeBataille } from './scenariosDeBataille';
import { placeDeLAdversaire, sceneAuxAdversaires } from './bandeDeRencontre';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';

/** L'ordre d'une compagnie pour un tour : tenir son lieu, occupée par une offre qui prend le tour (`occupee`) ou libre d'en recevoir un autre, assaillir la place qu'elle assiège ou qui l'assiège (`peutAssaillir`, MyEdO/game#7708), y travailler (`seMettreAuTravail`), en rejoindre les hommes et s'y dissoudre (`rejoindreSonLieu`, MyEdO/game#7672), guetter de ce lieu les voyageurs de la route `route`, ou qui gagne le lieu `lieu` (`embuscadesDuTour`, DSLF 099 l.7), approcher la place voisine `lieu` (`noyau/approches.ts`, MyEdO/game#7710), sortir de son camp au lieu `lieu`
 *  ou y porter ce camp (`noyau/camps.ts`, MyEdO/game#7875), ou voyager par la route
 *  `route` vers le lieu `vers` au mode `mode`, à `heuresParJour` heures de route par jour (absent : la base de la carte,
 *  `baseHoursPerDay`). LDB 51 l.195 ; LDB 08 l.107 ; plan § 3.17, § 3.18 ; MyEdO/game#7147 ; MyEdO/game#7467 */
export type OrdreDeCampagne = { verbe: 'tenir'; occupee?: true } | { verbe: 'travailler' } | { verbe: 'rejoindre' } | { verbe: 'assaillir' } | { verbe: 'embusquer'; route: IdDeRoute } | { verbe: 'embusquer'; lieu: IdDeLieu } | { verbe: 'pister'; proie: IdDeCompagnie } | { verbe: 'sortir' | 'camper'; lieu: IdDeLieu } | { verbe: Approche; lieu: IdDeLieu } | { verbe: 'deplacer'; route: IdDeRoute; vers: RefDeLieu; mode: IdDeModeDeVoyage; heuresParJour?: number };

/** La marche d'une compagnie, qui survit aux tours jusqu'à son arrivée (`arrivee`, minute de jeu), et l'état de ses
 *  Étapes sous la règle `voyage-etapes` (`EtatDEtape`, MyEdO/game#7127) : son mode (`mode`,
 *  plan § 3.18), sa minute de départ
 *  (`depart`), ses heures de marche pour la route entière (`heures`) et ses heures de route par jour (`H`), lues au devis
 *  du départ, et la minute d'où ses croisements restent à confronter (`aConfronterDepuis`) : son départ, ou la minute de
 *  la dernière rencontre en chemin qui l'a engagé (plan § 3.13) ; le
 *  nombre de ses tranches de marche jugées (`tranchesJugees`, plan § 3.17) ; le rang de son fait `depart`
 *  (`faitDuDepart`, `EtatDeJeu.faitsDuTour`), origine de son arrivée (MyEdO/game#7008) ; sur une piste (`piste`, `poursuivreLaPiste`) ou une sortie de plusieurs routes, celles qui la suivent encore et la minute où
 *  sa proie arrive ; sa position reste `Compagnie.position`, `null` en route. */
export interface TrajetDuTour extends EtatDEtape { route: IdDeRoute; mode: TravelMode; depuis: RefDeLieu; vers: RefDeLieu; depart: number; heures: number; H: number; arrivee: number; aConfronterDepuis: number; tranchesJugees: number; faitDuDepart: number; piste?: PisteDuTrajet }

/** Ce qui reste d'une piste : ses routes, dans l'ordre, et la minute après laquelle la dernière arrive. MyEdO/game#7875 */
export interface PisteDuTrajet { readonly routes: readonly IdDeRoute[]; readonly apres: number }

/** Où se tient une rencontre du tour : à un lieu, ou sur une route (plan § 3.13). */
export type OuDeLaRencontre = { lieu: RefDeLieu } | { route: IdDeRoute };

/** Une affaire du tour en attente : une rencontre révélée, où elle se tient, à un lieu, ou sur une route à la minute de
 *  son croisement (`minute`), les deux camps de compagnies qui s'y affrontent (plan § 3.13), et le rang de son fait
 *  `rencontre` (`fait`, `EtatDeJeu.faitsDuTour`), origine de son issue (MyEdO/game#7008) ; ou la visite de son site par la
 *  compagnie en expédition `visite`, tenue par un siège (`rencontreAuxDesDuMonde`) ou aux dés du monde derrière une
 *  séquence qui attend (`visiterOuAttendre`), à son lieu, la minute où elle commence, et le rang de son fait `arrivee` ou `expedition-partie`
 *  (MyEdO/game#7015, MyEdO/game#7201). Une rencontre jouée garde ceux qui l'ont fuie (`enfuis`, `finalizeBattle`), et ce que
 *  chaque camp a lu de son scénario (`introductions`, `introductionAdverse`).
 *  `rixe` : née d'un bras de fer où nul n'a cédé, à coups retenus (`finirLaRixe`), LDB 18 l.30 ; MyEdO/game#7194. MyEdO/game#7467 */
export type RencontreDuTour = (({ lieu: RefDeLieu; rixe?: true; rase?: true } | { route: IdDeRoute; minute: number }) & { camps: readonly [IdDeCompagnie[], IdDeCompagnie[]]; fait: number; enfuis?: readonly string[]; introductions?: readonly [string, string] })
  | { visite: IdDeCompagnie; lieu: RefDeLieu; minute: number; fait: number };

/** Ce qui a fait choisir à l'IA l'ordre d'une compagnie : son but et le lieu qu'il vise. MyEdO/game#5956 */
export interface MotifDeLIA { but: ButDeCampagne; cible: RefDeLieu }

/** Le tour de campagne : son numéro, son début (`gameTime`), la graine de reprise du tirage à son ouverture, les ordres
 *  donnés, les marches en cours et les rencontres révélées. `rencontres` non vide : le tour est révélé et les attend ; vide : il attend ses ordres.
 *  `mainRendue` : révélé, il s'est arrêté où le groupe est arrivé (`ReglageDuTour.rendLaMain`), et reprend à sa résolution. */
export interface TourDeCampagne {
  numero: number;
  debut: number;
  graine: number;
  ordres: Partial<Record<IdDeCompagnie, OrdreDeCampagne>>;
  readonly trajets: Readonly<Partial<Record<IdDeCompagnie, TrajetDuTour>>>;
  rencontres: RencontreDuTour[];
  mainRendue?: true;
  /** Les soldats sans maître que sa clôture met en bande (`formerLesBandes`), par lieu où ils se sont dispersés. AA 02 l.103 ; MyEdO/game#7713 */
  readonly disperses?: readonly { readonly lieu: IdDeLieu; readonly hommes: EffectifDuLieu }[];
}

/** La levée d'une faction : le profil (`profil`) et le libellé (`label`) de la compagnie qu'elle lève, son rythme, en jours ou
 *  en semaines du calendrier (`rythme`, `DureeEnJours`), et le plafond des compagnies de la faction (`plafond`) ; `puis`, les ops jouées sur son premier
 *  membre ; `cachee`, elle se cache (`Compagnie.cachee`), là où le sort la pose ; `transfugeDe`, elle n'engage personne :
 *  un membre d'une compagnie de cette faction la forme (`transfuge`). MyEdO/game#5959 ; MyEdO/game#7467 */
export interface LeveeDeFaction { profil: IdDeProfil; label: string; rythme: DureeEnJours; plafond: number; puis?: readonly GameOp[]; cachee?: true; transfugeDe?: Id<'faction'> }

/** La réponse à un grief : le profil (`profil`) et le libellé (`label`) de la compagnie que lève sa puissance lésée.
 *  MyEdO/game#6501 */
export interface ReponseAuGrief { profil: IdDeProfil; label: string }

/** La bande des déserteurs : la faction qui les recueille, le profil et le libellé de la bande qu'ils forment, et les factions dont les soldats désertent (`de`).
 *  AA 02 l.103 ; MyEdO/game#7713 */
export interface BandeDeDeserteurs { faction: Id<'faction'>; profil: IdDeProfil; label: string; de: readonly Id<'faction'>[] }

/** Ce que le jeu déclare du tour : sa durée, en minutes ou en semaines du calendrier (`dureeDuTour`), l'id de la
 *  rencontre, à ancre `adversaire`, que porte la scène de chaque lieu de la carte (`MapPlace.scene`) ; l'assaut d'un lieu
 *  clos a les siennes (`MapPlace.assaut`, `rencontreDAssaut`, MyEdO/game#7566) ; la levée de
 *  chaque faction qui en a une (`levees`, MyEdO/game#5959) et la réponse que lève la puissance lésée par un grief, par
 *  activité de poursuite (`reponses`, MyEdO/game#6501), et l'équipe qu'envoie le repaire d'un héros, par sorte (`equipes`,
 *  `noyau/equipes.ts`, MyEdO/game#7728), et la bande que forment les déserteurs (`deserteurs`, MyEdO/game#7713). Une rencontre en chemin se joue au combat de sa
 *  route (`MapRoute.ambush`, `plateauDeLaRencontre`). `rencontres` : une rencontre aux dés du monde
 *  (`rencontreAuxDesDuMonde`) se joue en combat (`jouees`) ou se résume sans combat (`resumees`, `resumerLaRencontre`).
 *  MyEdO/game#7010. `victoire` : les PX que vaut une rencontre gagnée aux membres vivants du camp vainqueur, par paliers de
 *  `rapport` croissant, le premier à 0 (`palierDeVictoire`) ; absent, aucun. MyEdO/game#7430. `combat` : les PX que chaque
 *  rencontre vaut aux deux camps, quelle qu'en soit l'issue (`payerLeCombat`) ; absent, aucun. MyEdO/game#5204. `oubli` : le délai, en
 *  jours ou en semaines du calendrier, au bout duquel une compagnie de l'IA qui ne tient rien sort de l'état
 *  (`dissoudreLesCompagnies`) ; absent, aucune n'en sort. MyEdO/game#7022. `fouille` : le site d'un lieu ne
 *  se fouille qu'après une bataille à ce lieu, chacun de ses camps y ayant une fouille neuve (`ouvrirLaFouille`), au
 *  modificateur du dé `vainqueur` pour le vainqueur (Lustria 84 l.11) ; absent, il se fouille en tout temps. MyEdO/game#5274. `scenarios` : les scénarios de bataille du
 *  jeu, tirés à chaque rencontre `jouees` (`scenarioDeLaRencontre`) et ignorés aux rencontres `resumees`, qui se jugent
 *  sans plateau ; absent, chaque rencontre garde l'objectif de sa scène. MyEdO/game#5215. `giteEtCouvert` : chaque compagnie paie de sa
 *  bourse, chaque jour, ceux de ses membres que rien ne loge (`CouvertDuJour`, `Combatant.gitePaye`) ; absent, ils mangent leur sac et campent. LDB 57 l.36.
 *  `trajets` : `locaux`, la carte tient dans la région de ses mercenaires, aucun ne quitte sa compagnie en route (`sedentairesParmi`). AA 09 l.461.
 *  `rendLaMain` : le tour s'arrête où le groupe arrive, avant sa fin, et lui rend la main (`TourDeCampagne.mainRendue`). MyEdO/game#7827.
 *  `croisement` : à la clôture, les bandes hostiles d'un même lieu choisissent de se battre ou non, celles de l'IA au tempérament du
 *  caractère de leur chef (`noyau/croisement.ts`) ; absent, elles se battent. `vue` : `voisins`, une bande ne voit des autres que
 *  celles de son lieu et des lieux qu'une route y joint (`noyau/vueDesBandes.ts`) ; absent, toutes. `eclaireurs`, sous `vue` : une bande envoie un membre par tour à un lieu qu'elle ne voit pas (`noyau/eclaireurs.ts`) ; absent, aucune.
 *  `pistage`, sous `vue` : une bande en suit une autre par son ordre (`noyau/pistage.ts`) ; absent, aucune. `lieutenants` : le chef d'une bande nomme des lieutenants (`noyau/lieutenants.ts`) ; absent, aucun.
 *  `planDOffice` : à la clôture de la semaine, les membres réglés ainsi dépensent leurs PX selon leur plan (`noyau/progressionDOffice.ts`) ; absent, nul ne le fait.
 *  `sansLouage` : la bande d'un joueur ne part à gages avec nulle autre (`noyau/compagnieRejointe.ts`) ; absent, elle le peut. `sansEvenements` : l'intermède ne tire
 *  aucun Événement (`noyau/interludeFlow.ts`) ; absent, il en tire. `entretienDOffice` : l'entretien quotidien se joue sans fenêtre, dit au journal (`openSequence`) ; `desDuMondeDOffice` : un dé qui n'est à aucun personnage tombe sans fenêtre (`deDuMondeDOffice`), et en bataille toute table ou tout dé nu (`deNuDOffice`) ;
 *  absent, chaque Test d'un héros tenu s'ouvre. `depuisLeCamp` : chaque bande vit à son camp (`Compagnie.camp`), en sort au plus une fois par tour, pour un lieu à
 *  sa portée, et y rentre à la clôture (`noyau/camps.ts`) ; absent, elle reste où elle marche. MyEdO/game#7875 */
export interface ReglageDuTour {
  duree: number | { semaines: number };
  rencontre: string;
  levees?: Partial<Record<Id<'faction'>, LeveeDeFaction>>;
  reponses?: Partial<Record<Id<'activity'>, ReponseAuGrief>>;
  equipes?: Partial<Record<Id<'serviceDeLieu'>, EquipeDeRepaire>>;
  deserteurs?: BandeDeDeserteurs;
  rencontres: 'jouees' | 'resumees';
  victoire?: readonly { rapport: number; px: TermeDeBareme }[];
  combat?: { survie: TermeDeBareme; antagoniste: TermeDeBareme };
  oubli?: DureeEnJours;
  fouille?: { vainqueur: number };
  scenarios?: readonly ScenarioDeBataille[];
  giteEtCouvert?: 'payes';
  trajets?: 'locaux';
  rendLaMain?: true;
  croisement?: TemperamentsAuCroisement;
  vue?: 'voisins';
  eclaireurs?: true;
  pistage?: true;
  lieutenants?: ReglageDesLieutenants;
  planDOffice?: true;
  sansLouage?: true;
  sansEvenements?: true;
  entretienDOffice?: true;
  desDuMondeDOffice?: true;
  depuisLeCamp?: true;
}

/** Les levées du réglage `r`, faction par faction, dans leur ordre de déclaration. */
const leveesDu = (r: ReglageDuTour) => Object.entries(r.levees ?? {}) as [Id<'faction'>, LeveeDeFaction][];
/** Les réponses du réglage `r`, activité de poursuite par activité, dans leur ordre de déclaration. */
const reponsesDu = (r: ReglageDuTour) => Object.entries(r.reponses ?? {}) as [Id<'activity'>, ReponseAuGrief][];

/** Les équipes du réglage `r`, sorte de repaire par sorte, dans leur ordre de déclaration. */
const equipesDu = (r: ReglageDuTour) => Object.entries(r.equipes ?? {}) as [Id<'serviceDeLieu'>, EquipeDeRepaire][];

/** La durée du réglage `r` en minutes, la semaine à celle du catalogue `cat` (`minutesParSemaine`). */
const dureeDuTour = (r: ReglageDuTour, cat: Catalogue): number =>
  typeof r.duree === 'number' ? r.duree : r.duree.semaines * minutesParSemaine(cat);

/** Les jours d'un tour de campagne ; 0 sans réglage du tour. PUR. */
export const joursDuTour = (s: Pick<Jeu, 'reglageDuTour'> & CatalogueDeLaPartie): number => (s.reglageDuTour ? dureeDuTour(s.reglageDuTour, s.catalogue) / MINUTES_PER_DAY : 0);

const TENIR: OrdreDeCampagne = { verbe: 'tenir' };
const TRAVAILLER: OrdreDeCampagne = { verbe: 'travailler' };
const REJOINDRE: OrdreDeCampagne = { verbe: 'rejoindre' };
export const ASSAILLIR: OrdreDeCampagne = { verbe: 'assaillir' };
/** L'ordre d'une compagnie dont une offre prend le tour (`offreDEtablissementSchema.prendLeTour`) : elle tient, et n'en
 *  reçoit plus d'autre ce tour. MyEdO/game#7467 */
export const OCCUPER_LE_TOUR: OrdreDeCampagne = { verbe: 'tenir', occupee: true };

/** Le tour 1 d'une partie neuve ouverte à la minute `debut` aux dés de la graine `graineDeLaPartie` : sa graine est la
 *  graine de reprise du tirage à l'ouverture (`RNGAGraine.graine`). */
export const premierTour = (debut: number, graineDeLaPartie: number): TourDeCampagne =>
  ({ numero: 1, debut, graine: makeRNG(graineDeLaPartie).graine(), ordres: {}, trajets: {}, rencontres: [] });

/** Ce qui refuse le réglage `r` sur la carte, les profils de compagnie et le catalogue de `s` et les scènes de la partie
 *  (`sceneDe`) : une durée non entière ou nulle, la scène d'un lieu qui manque aux scènes de la partie ou ne porte pas la
 *  rencontre du réglage à ancre `adversaire`, une route sans combat (`MapRoute.ambush`) ou dont la scène manque ou ne
 *  porte pas la rencontre de son combat à ancre `adversaire` (MyEdO/game#6082) ou qui porte un billet d'auteur à
 *  `suite` non vide, qu'une compagnie, partie route par route, ne tient pas (MyEdO/game#5894), une levée d'une
 *  faction absente du catalogue, d'un profil que le jeu ne déclare pas ou dont elle n'engage pas une recrue
 *  (`refusDuProfil`, MyEdO/game#5215), ou d'un rythme ou d'un plafond non entier ou nul
 *  (MyEdO/game#5959), une réponse d'une activité absente du catalogue ou sans poursuite, ou d'un profil que le jeu ne
 *  déclare pas (MyEdO/game#6501), l'équipe d'une sorte sans le poste où elle prend ses hommes, ou d'une faction ou d'un profil
 *  inconnus (MyEdO/game#7728), la bande des déserteurs d'une faction ou d'un profil inconnus (MyEdO/game#7713), un délai d'oubli non entier ou nul (MyEdO/game#7022), des paliers de victoire dont le
 *  premier rapport n'est pas 0, qui ne croissent pas ou dont le terme de barème est refusé (`refusDuTermeDeBareme`,
 *  MyEdO/game#7430), un modificateur de fouille qui n'est pas un entier positif ou nul (Lustria 84 l.11), un scénario de poids non entier ou nul (MyEdO/game#5215), un terme refusé des PX du combat (MyEdO/game#5204) ; `null` s'il est admis. Jugé à l'ouverture d'une partie
 *  (`ouvrirAuGroupe`, son registre des scènes) et au lancement d'un projet (`chargerLeProjet`, ses scènes). */
export function refusDuReglageDuTour(r: ReglageDuTour, s: Pick<Jeu, 'worldMap' | 'profilsDeCompagnie'> & { readonly catalogue?: Catalogue }, sceneDe: (id: string) => Scene | undefined): RaisonDuRefus | null {
  const entier = (n: number) => Number.isInteger(n) && n > 0;
  const duree = dureeDuTour(r, catalogueDu(s));
  if (!entier(duree)) return { motif: 'dureeDuTourNonEntiere', duree };
  for (const [faction, { profil, rythme: declare, plafond, transfugeDe = faction }] of leveesDu(r)) {
    const rythme = dureeEnJours(declare, catalogueDu(s));
    const inconnue = [faction, transfugeDe].find((f) => !entreeDe('factions', f, catalogueDu(s)));
    if (inconnue !== undefined) return { motif: 'leveeFactionInconnue', faction: inconnue };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'leveeProfilInconnu', faction, profil };
    const raison = refusDuProfil(s.profilsDeCompagnie[profil], catalogueDu(s), s.worldMap, faction);
    if (raison) return { motif: 'leveeRecrueRefusee', faction, raison };
    if (!entier(rythme)) return { motif: 'leveeRythmeNonEntier', faction, rythme };
    if (!entier(plafond)) return { motif: 'leveePlafondNonEntier', faction, plafond };
  }
  const oubli = r.oubli === undefined ? undefined : dureeEnJours(r.oubli, catalogueDu(s));
  if (oubli !== undefined && !entier(oubli)) return { motif: 'delaiDOubliNonEntier', oubli };
  if (r.victoire) {
    const rapports = r.victoire.map((p) => p.rapport);
    if (rapports[0] !== 0 || !rapports.every((n, i) => i === 0 || n > rapports[i - 1])) return { motif: 'paliersDeVictoireNonCroissants', rapports };
  }
  if (r.fouille && !(Number.isInteger(r.fouille.vainqueur) && r.fouille.vainqueur >= 0)) return { motif: 'modificateurDuSite' };
  const horsPoids = r.scenarios?.find(({ poids }) => !entier(poids));
  if (horsPoids) return { motif: 'scenarioPoidsNonEntier', scenario: horsPoids.id, poids: horsPoids.poids };
  const terme = [...(r.victoire ?? []).map((p) => p.px), ...(r.combat ? [r.combat.survie, r.combat.antagoniste] : [])].map(refusDuTermeDeBareme).find((x) => x !== null);
  if (terme) return terme;
  for (const [activite, { profil }] of reponsesDu(r)) {
    if (!entreeDe('activities', activite, catalogueDu(s))?.poursuite) return { motif: 'reponseActiviteInconnue', activite };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'reponseProfilInconnu', activite, profil };
  }
  for (const [sorte, { poste, profil, faction }] of equipesDu(r)) {
    if (!entreeDe('lieuxServices', sorte, catalogueDu(s))?.marques?.some((m) => m.id === poste && m.poste)) return { motif: 'equipeSansPoste', sorte, poste };
    if (!entreeDe('factions', faction, catalogueDu(s))) return { motif: 'leveeFactionInconnue', faction };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'leveeProfilInconnu', faction, profil };
  }
  if (r.deserteurs) {
    const { faction, profil, de } = r.deserteurs;
    const inconnue = [faction, ...de].find((f) => !entreeDe('factions', f, catalogueDu(s)));
    if (inconnue !== undefined) return { motif: 'leveeFactionInconnue', faction: inconnue };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'leveeProfilInconnu', faction, profil };
  }
  const porte = (doc: Scene, rencontre: string) => doc.encounters?.some((e) => e.id === rencontre && e.adversaire !== undefined);
  for (const route of s.worldMap?.routes ?? []) {
    if (!route.ambush) return { motif: 'routeSansPlateau', route: route.id };
    const { scene: { id: scene }, encounter: rencontre } = route.ambush;
    const doc = sceneDe(scene);
    if (!doc) return { motif: 'plateauDeRouteAbsent', route: route.id, scene };
    if (!porte(doc, rencontre)) return { motif: 'routeSansRencontre', route: route.id, scene, rencontre };
    if (Object.values(route.billets ?? {}).some((b) => b?.suite?.length)) return { motif: 'billetASuite', route: route.id };
  }
  for (const lieu of s.worldMap?.places ?? []) {
    const doc = sceneDe(lieu.scene.id);
    if (!doc) return { motif: 'sceneDeLieuAbsente', lieu: dataLabel(lieu.label), scene: lieu.scene.id };
    if (!porte(doc, r.rencontre)) {
      return { motif: 'sceneSansRencontre', lieu: dataLabel(lieu.label), scene: lieu.scene.id, rencontre: r.rencontre };
    }
    if (!lieu.assaut) continue;
    const enceinte = sceneDe(lieu.assaut.id);
    if (!enceinte) return { motif: 'sceneDeLieuAbsente', lieu: dataLabel(lieu.label), scene: lieu.assaut.id };
    if (!rencontreDAssaut(enceinte, 'groupe') || !rencontreDAssaut(enceinte, 'ennemis')) return { motif: 'enceinteSansAssaut', lieu: dataLabel(lieu.label), scene: lieu.assaut.id };
  }
  return null;
}

/** Une compagnie de départ de la carte, et son lieu. */
type DepartDeLaCarte = { lieu: MapPlace; compagnie: CompagnieDeDepart };

/** Les compagnies de départ de la carte `carte`, dans l'ordre de ses lieux puis de chaque liste. */
const departsDe = (carte: Pick<WorldMap, 'places'>): DepartDeLaCarte[] =>
  carte.places.flatMap((lieu) => (lieu.compagnies ?? []).map((compagnie) => ({ lieu, compagnie })));

/** Le premier des `departs` que la faction `faction` a pour sien, hors des compagnies franches qu'elle loue. */
const departDeLaFaction = (departs: readonly DepartDeLaCarte[], faction: string | undefined): DepartDeLaCarte | undefined =>
  departs.find(({ compagnie }) => compagnie.franche === undefined && compagnie.faction !== undefined && compagnie.faction.id === faction);

/** Ce qui refuse les compagnies de départ de la carte `carte` (`MapPlace.compagnies`) sous les profils `profils` que le jeu
 *  déclare et les Ambitions `ambitions` de la partie : une compagnie d'un profil qu'il ne déclare pas ; une Ambition
 *  (`CompagnieDeDepart.ambitionId`) qu'elle n'a pas, personnelle, ou donnée sous un profil sans ordres ;
 *  une recrue que sa faction n'engage pas sous `cat` (`refusDuProfil`) ; et les factions `humaines` des
 *  compagnies qu'aucun profil ne pilote : une faction prise deux fois, sans compagnie de départ, ou qui n'admet aucune
 *  espèce offerte (`especesAdmises`) ;
 *  `null` si elles sont admises. MyEdO/game#7020 ; MyEdO/game#5215 */
export function refusDesCompagniesDeDepart(
  carte: Pick<WorldMap, 'places'>, profils: ProfilsDeCompagnie<Livre>, ambitions: readonly Pick<Ambition, 'id' | 'sorte'>[], cat: Catalogue, humaines: readonly string[] = [],
): RaisonDuRefus | null {
  for (const { lieu, compagnie: { label: compagnie, profil, faction, ambitionId: ambition } } of departsDe(carte)) {
    if (!Object.keys(profils).includes(profil)) return { motif: 'departProfilInconnu', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), profil };
    const raison = refusDuProfil(profils[profil], cat, null, faction?.id);
    if (raison) return { motif: 'departRecrueRefusee', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), raison };
    if (ambition === undefined) continue;
    const entree = ambitions.find((a) => a.id === ambition);
    if (!entree) return { motif: 'ambitionInconnue', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), ambition };
    if (sorteDe(entree, { ambitionsPrises: [], catalogue: cat }).portee === 'heros') return { motif: 'ambitionPersonnelle', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), ambition };
    if (!profils[profil]!.ordres) return { motif: 'ambitionSansOrdres', lieu: dataLabel(lieu.label), compagnie: dataLabel(compagnie), ambition, profil };
  }
  for (const [rang, id] of humaines.entries()) {
    if (humaines.indexOf(id) !== rang) return { motif: 'factionDejaPrise', faction: { id } };
    if (!departDeLaFaction(departsDe(carte), id)) return { motif: 'factionSansDepart', faction: { id } };
    if (!especesAdmises({ ...newDraft(0, cat), faction: id }, cat).length) return { motif: 'factionSansEspece', faction: { id } };
  }
  return null;
}

/** Joue les ops du monde `ops`, sans référent ni héros visé. */
const jouerAuMonde = (get: Get, set: Set, ops: readonly GameOp[]): void =>
  void jouerLesOpsDuMonde(get, set, ops, { referent: () => undefined, heros: () => [] });

/** Crée la compagnie `label` sous le profil `profil` et selon `o` (`creerLaCompagnie`), numérotée quand une autre porte
 *  son nom (`numerote`, MyEdO/game#7576), et rend son id. */
function creerUneCompagnie(get: Get, set: Set, label: string, profil?: IdDeProfil, o?: OptionsDeCreationDeCompagnie): IdDeCompagnie {
  const noms = new Set(get().compagnies.map((c) => c.label));
  creerLaCompagnie(get, set, noms.has(label) ? numerote(label, noms, 2) : label, profil, o);
  const { compagnies } = get();
  return compagnies[compagnies.length - 1].id;
}

/** Pose la compagnie `id` au lieu `lieu` et la rallie à la faction `faction` si elle en a une, par les ops du monde
 *  `deplacerCompagnie` et `changerDeFaction`. */
const rallierAuLieu = (get: Get, set: Set, id: IdDeCompagnie, faction: Id<'faction'> | undefined, lieu: IdDeLieu): void =>
  jouerAuMonde(get, set, [{ op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } }, ...(faction === undefined ? [] : [{ op: 'changerDeFaction' as const, compagnie: { id }, faction: { id: faction } }])]);

/** Pose au lieu `lieu` la compagnie `label` du profil `profil`, ralliée à la faction `faction`, et rend son id : créée sous
 *  son profil et selon `o` (`creerUneCompagnie`, `OptionsDeCreationDeCompagnie`), posée à son lieu et ralliée à sa faction
 *  (`rallierAuLieu`), engagée à son effectif (`engagerLEffectifDeDepart`) ou formée du seul héros `transfuge`, pris où il
 *  est (`remettreALaCompagnie`), les engins et les véhicules de son profil à son premier membre
 *  (`ProfilDeCompagnie.engins`, MyEdO/game#7632 ; `vehicules`, MyEdO/game#7625),
 *  puis logée à son lieu (`logerLaCompagnieASonLieu`). `louee` : elle se loue, avec ses `hommes`, son contrat finit dans
 *  `franche` semaines, 0 : elle est libre, sans faction ; son premier membre en est le capitaine (MyEdO/game#7860). Geste
 *  UNIQUE de la pose de départ et de la levée. MyEdO/game#5959 */
function poserUneCompagnie(get: Get, set: Set, label: string, profil: IdDeProfil, faction: Id<'faction'> | undefined, lieu: IdDeLieu, o: OptionsDeCreationDeCompagnie = {}, transfuge?: string, louee?: Pick<CompagnieDeDepart, 'franche' | 'hommes'>): IdDeCompagnie {
  const franche = louee?.franche;
  const id = creerUneCompagnie(get, set, label, profil, o);
  rallierAuLieu(get, set, id, faction, lieu);
  if (franche !== undefined) louerDesLeDepart(get, set, id, franche, louee?.hommes);
  if (transfuge === undefined) engagerLEffectifDeDepart(get, set, id, get().profilsDeCompagnie[profil]);
  else remettreALaCompagnie(get, set, transfuge, id);
  const [chef] = effectifDeLaCompagnie(get(), id);
  if (chef && franche !== undefined) ecrireLaFranche(set, id, (f) => ({ ...f, capitaine: chef.id }));
  if (chef) {
    const { engins = [], vehicules = [] } = get().profilsDeCompagnie[profil];
    const aLui = { ownerId: chef.id, location: { kind: 'avec-son-proprietaire' as const }, items: [] };
    for (const trappingId of engins) ajouterLaPossession(get, set, { nature: 'engin', trappingId, ...aLui });
    for (const vehicleId of vehicules) ajouterLaPossession(get, set, { nature: 'vehicule', vehicleId, ...aLui });
  }
  logerLaCompagnieASonLieu(get, set, id);
  return id;
}

/** Pose les compagnies de départ de la carte de `get` (`MapPlace.compagnies`, admises par `refusDesCompagniesDeDepart`),
 *  chacune à son lieu : au premier départ de chaque faction `humaines`, dans leur ordre, une compagnie vide, sans profil,
 *  la compagnie du groupe pour la première ; puis, dans l'ordre de `worldMap.places` et de chaque liste, celle de l'IA
 *  aux autres départs (`poserUneCompagnie`), son Ambition de groupe
 *  (`CompagnieDeDepart.ambitionId`) posée par l'Effet `poserAmbition` au Flow de son premier membre ; une compagnie
 *  franche, si des compagnies se louent (`seLouent`). MyEdO/game#7020 ; MyEdO/game#5215 ; MyEdO/game#7860 */
function poserLesCompagniesDeDepart(get: Get, set: Set, humaines: readonly string[] = []): void {
  const departs = departsDe(get().worldMap ?? { places: [] });
  const prises = humaines.map((f) => garanti(departDeLaFaction(departs, f), f, 'départ de la faction'));
  for (const [rang, { lieu, compagnie: { label, faction } }] of prises.entries()) {
    rallierAuLieu(get, set, rang === 0 ? get().compagnieDuGroupe : creerUneCompagnie(get, set, label), faction?.id, lieu.id);
  }
  for (const { lieu, compagnie: { label, profil, faction, ambitionId, franche, hommes } } of departs.filter((d) => !prises.includes(d))) {
    if (franche !== undefined && !seLouent(get())) continue;
    const id = poserUneCompagnie(get, set, label, profil, faction?.id, lieu.id, {}, undefined, { franche, hommes });
    if (ambitionId === undefined) continue;
    const [membre] = effectifDeLaCompagnie(get(), id);
    nePeutPasDifferer(
      applyEffects(get, set, [{ type: 'poserAmbition', ambitionId }], undefined, undefined, { heroId: garanti(membre, id, 'membre de la compagnie de départ').id }),
      'Ambition de la compagnie de départ',
    );
  }
}

const aUnMembreVivant = (s: Jeu, id: IdDeCompagnie): boolean => effectifDeLaCompagnie(s, id).some((h) => !h.dead);
/** La compagnie `id` a-t-elle un membre debout (`membresDebout`). MyEdO/game#6081 */
const aUnMembreDebout = (s: Jeu, id: IdDeCompagnie): boolean => membresDebout(s, id).length > 0;

/** Le lieu `lieu` porte-t-il une place de la compagnie `c` : l'un de ses nœuds (`noeudsDuLieu`,
 *  `estUnePlaceDeLaCompagnie`). Lu par le but `defendre` (`CANDIDATS`). PUR. MyEdO/game#7129 */
const aSaPlaceAuLieu = (s: Jeu, c: Compagnie, lieu: IdDeLieu): boolean =>
  noeudsDuLieu(garanti(placeById(s.worldMap!, lieu), lieu, 'lieu candidat')).some((ref) => estUnePlaceDeLaCompagnie(s, c, ref));

/** Les compagnies qui se tiennent au lieu `lieu` pour le prendre : en lice (`enLice`), hors celle qui y mène une
 *  expédition (`Compagnie.pilotage.expedition`). MyEdO/game#7014 */
const preneusesAuLieu = (s: Jeu, lieu: IdDeLieu): Compagnie[] =>
  s.compagnies.filter((c) => c.position?.lieu === lieu && enLice(s, c) && c.pilotage?.expedition?.site !== lieu);

/** La partie qui tient le lieu `lieu` (`tenantDe`), une faction ou une compagnie qui s'y tient ; `undefined` : nul. PUR. */
function tenanteDuLieu(s: Jeu, lieu: IdDeLieu): Partie | undefined {
  const tenant = tenantDe(s, { lieu });
  return tenant !== null && 'faction' in tenant ? { faction: tenant.faction.id } : s.compagnies.find((c) => tenantEnPersonne(s, lieu, c));
}

/** Le lieu `lieu` est-il hostile à la faction `faction` : tenu par une faction ou une compagnie qui lui est ennemie (`tenanteDuLieu`,
 *  `ennemis`), ou une compagnie s'y tient à qui elle réclame un objet (`reclame`). Seule lecture de l'hostilité d'un
 *  lieu, avec `seBattent` pour deux parties ; la place d'une compagnie est `estUnePlaceDeLaCompagnie`. PUR.
 *  MyEdO/game#6501 ; MyEdO/game#7129 ; MyEdO/game#7191 */
function hostileAuLieu(s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'>, lieu: IdDeLieu): boolean {
  const tenante = tenanteDuLieu(s, lieu);
  return (tenante !== undefined && ennemies(relationsDe(s), { faction }, tenante))
    || s.compagnies.some((c) => c.position?.lieu === lieu && reclame(s)(faction, c.id));
}

/** Le lieu `lieu` est-il à prendre pour la faction `faction` : sans tenant (`tenantDe`), ou hostile à elle
 *  (`hostileAuLieu`), et aucune compagnie d'une autre faction avec qui elle ne se bat pas à ce lieu (`seBattent`) ne
 *  s'y tient pour le prendre (`preneusesAuLieu`), ni aucune garde avec qui elle ne se bat pas ne le défend (`gardeDuLieu`) ;
 *  sans faction, tout lieu l'est ; un camp en trêve (`enTreve`), jamais. Lu par le but `conquerir` (`CANDIDATS`) et la prise sans combat
 *  (`prendreLesLieuxSansCombat`). MyEdO/game#5958, MyEdO/game#7014, MyEdO/game#6501, MyEdO/game#7191, MyEdO/game#7672 */
function aPrendre(s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'> | undefined, lieu: IdDeLieu): boolean {
  if (enTreve(s, lieu)) return false;
  if (faction === undefined) return true;
  const battent = seBattent(s);
  const garde = gardeDuLieu(s, lieu);
  return (tenantDe(s, { lieu }) === null || hostileAuLieu(s, faction, lieu)) && (!garde || battent({ faction }, garde, { lieu }))
    && preneusesAuLieu(s, lieu).every((c) => c.faction === undefined || c.faction === faction || battent({ faction }, c, { lieu }));
}

/** Le refus de la marche de la compagnie `id` par la route `route` depuis `lieu` au mode `mode`, à l'allure
 *  `heuresParJour` : le siège qui ferme son départ ou son arrivée (`refusDuSiege`), puis le verdict du trajet (`refusDuTrajet`), passage payé compris ; `null` : elle marche. Verdict UNIQUE
 *  de la marche, de l'offre d'ordres, du refus d'`ordonner`, de la résolution du tour et du Dijkstra de l'IA. PUR. */
const refusDeLaMarche = (s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode, heuresParJour?: number, aPied?: number): RaisonDuRefus | null =>
  refusDuSiege(s, id, lieu, otherEnd(route, lieu)) ?? refusDuTrajet(s, { compagnie: id }, route, lieu, mode, { hoursPerDay: heuresParJour }, aPied);

/** Les modes où la compagnie `id` peut voyager par la route `route` depuis `lieu`, à l'allure `heuresParJour` : chaque
 *  mode de la route puis la selle, hors mer (plan § 3.14), que sa marche admet (`refusDeLaMarche`) ; dans cet ordre.
 *  Plan § 3.18 ; PUR. */
function modesDeLaCompagnie(s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, heuresParJour?: number, aPied?: number): TravelMode[] {
  const candidats = [...new Set<TravelMode>([...route.modes, 'monture'])].filter((m) => m !== 'mer');
  return candidats.filter((m) => refusDeLaMarche(s, id, route, lieu, m, heuresParJour, aPied) === null);
}

/** Les routes d'un lieu que la compagnie `id` connaît (`routesConnues`), ouvertes à elle par au moins un mode
 *  (`modesDeLaCompagnie`), à sa vitesse à pied `aPied` (`vitesseAPied`) ; ses conditions lues une fois pour tous les
 *  lieux. MyEdO/game#7023 ; MyEdO/game#5982 */
function routesOuvertes(s: Jeu, id: IdDeCompagnie, aPied: number = vitesseAPied(s, { compagnie: id })): (lieu: IdDeLieu) => MapRoute[] {
  const { worldMap } = s;
  if (!worldMap) return () => [];
  const ctx = conditionCtxDe(s, id);
  return (lieu) => routesConnues(worldMap, lieu, ctx).filter((r) => modesDeLaCompagnie(s, id, r, lieu, undefined, aPied).length > 0);
}

/** Le devis du voyage de la compagnie `id` par la route `route` depuis `lieu` au mode `mode`, à l'allure `heuresParJour` :
 *  le devis du trajet de la compagnie (`devisDeTrajet`), à sa vitesse à pied `aPied`. */
const devisDeMarche = (s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode, heuresParJour?: number, aPied?: number): DevisDeTrajet =>
  devisDeTrajet(s, { compagnie: id }, route, lieu, mode, { hoursPerDay: heuresParJour }, aPied);

/** La compagnie `id` marche-t-elle par la route `route` jusqu'à `vers` sans prendre le tour : ses deux bouts d'une même
 *  région à plan (`cadreDe`), en ville (`enVille`), hors du site de son expédition, que le tour visite
 *  (`Compagnie.pilotage.expedition`). Valeur maison du tour. PUR. MyEdO/game#7024 */
function marcheSurLeChamp(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, route: MapRoute, vers: IdDeLieu): boolean {
  const expedition = compagnieParId(s, id)?.pilotage?.expedition;
  return cadreDe(s.worldMap, { route: route.id }) !== null && [route.a.id, route.b.id].every((lieu) => enVille(s.worldMap, { lieu }, catalogueDu(s)))
    && !(expedition && !expedition.visitee && expedition.site === vers);
}

/** Les ordres qui font marcher : par une route, ou du camp jusqu'à un lieu. */
type OrdreDuCamp = Extract<OrdreDeCampagne, { verbe: 'sortir' | 'camper' }>;
const quitteLeCamp = (ordre: OrdreDeCampagne): ordre is OrdreDuCamp => ordre.verbe === 'sortir' || ordre.verbe === 'camper';
const faitMarcher = (ordre: OrdreDeCampagne): ordre is OrdreDuCamp | Extract<OrdreDeCampagne, { verbe: 'deplacer' }> => ordre.verbe === 'deplacer' || quitteLeCamp(ordre);

/** La marche que l'ordre `ordre` fait faire à la compagnie `id` : sa première route, son départ, son arrivée, son mode, son allure et son devis (`devisDeMarche`), et
 *  les routes qui la suivent (`PisteDuTrajet`) quand l'ordre mène à un lieu (`cheminVers`) ;
 *  `undefined` quand l'ordre ne la fait pas marcher (tenir, route absente de la carte, compagnie hors de tout lieu, aucun chemin). */
function marcheOrdonnee(s: Jeu, id: IdDeCompagnie, ordre: OrdreDeCampagne) {
  const depuis = compagnieParId(s, id)?.position;
  if (!depuis || !faitMarcher(ordre)) return undefined;
  if (quitteLeCamp(ordre)) {
    const [premier, ...suite] = cheminVers(s, id, depuis.lieu, ordre.lieu, undefined);
    return premier && {
      route: premier.route, depuis, vers: { lieu: premier.vers }, mode: premier.mode, heuresParJour: undefined, devis: devisDeMarche(s, id, premier.route, depuis.lieu, premier.mode),
      piste: suite.length ? { routes: suite.map((t) => t.route.id), apres: s.tourDeCampagne!.debut } : undefined,
    };
  }
  const { vers, mode, heuresParJour } = ordre;
  const route = s.worldMap?.routes.find((r) => r.id === ordre.route);
  return route && { route, depuis, vers, mode, heuresParJour, devis: devisDeMarche(s, id, route, depuis.lieu, mode, heuresParJour), piste: undefined };
}
type MarcheOrdonnee = NonNullable<ReturnType<typeof marcheOrdonnee>>;

/** La compagnie `id` peut-elle encore faire la marche de l'ordre `ordre` (`refusDeLaMarche`), l'horloge avancée depuis par les
 *  gestes des autres ; vrai d'un ordre qui ne la fait pas marcher. PUR. */
function marcheTenable(s: Jeu, id: IdDeCompagnie, ordre: OrdreDeCampagne): boolean {
  if (!faitMarcher(ordre)) return true;
  const marche = marcheOrdonnee(s, id, ordre);
  return marche !== undefined && refusDeLaMarche(s, id, marche.route, marche.depuis.lieu, marche.mode, marche.heuresParJour) === null;
}

/** L'ordre de guetter. */
type Guet = Extract<OrdreDeCampagne, { verbe: 'embusquer' }>;

/** Ce qu'un trajet dit de sa marche sur la route, sans l'état de ses Étapes ni le fait de son départ. */
type MarcheDuTour = Omit<TrajetDuTour, keyof EtatDEtape | 'faitDuDepart'>;

/** Le trajet qu'ouvre la marche ordonnée `marche` de la compagnie `id` (`marcheOrdonnee`) : au début du tour, à
 *  l'heure qu'il est pour le groupe, qui a pu vivre une part du tour où il se tenait. PUR. MyEdO/game#7827 */
function marcheDuTour(s: Jeu, id: IdDeCompagnie, { route, depuis, vers, mode, piste, devis: { plan, hours: H } }: MarcheOrdonnee): MarcheDuTour {
  const depart = id === s.compagnieDuGroupe ? s.gameTime : s.tourDeCampagne!.debut;
  const heures = garanti(plan, route.id, 'plan du trajet ordonné').travelMinutes / 60;
  return { route: route.id, mode, depuis, vers, depart, heures, H, arrivee: depart + minuteDeMarche(heures, H), aConfronterDepuis: depart, tranchesJugees: 0, ...(piste ? { piste } : {}) };
}

/** Les marches du tour de `s` : chaque trajet en cours, et, le tour non révélé, celle de chaque ordre donné (`marcheDuTour`). PUR. */
function marchesAnnoncees(s: Jeu): Record<IdDeCompagnie, MarcheDuTour | undefined> {
  const { ordres, trajets } = s.tourDeCampagne!;
  const annoncees = s.compagnies.flatMap(({ id }): [IdDeCompagnie, MarcheDuTour][] => {
    const ordre = ordres[id];
    const marche = ordre && marcheOrdonnee(s, id, ordre);
    return marche ? [[id, marcheDuTour(s, id, marche)]] : [];
  });
  return { ...Object.fromEntries(annoncees), ...trajets };
}

/** La route `route` se guette-t-elle : une route de terre, hors d'une ville (`enVille`). Valeur maison du tour. PUR.
 *  DSLF 099 l.7 */
const seGuette = (s: Jeu & Partial<CatalogueDeLaPartie>, route: MapRoute): boolean =>
  procedureDeLaVoie(route.voie?.id, catalogueDu(s)) !== 'mer' && !!route.modes?.some((m) => m === 'pied') && !enVille(s.worldMap, { route: route.id }, catalogueDu(s));

type OrdreDApproche = Extract<OrdreDeCampagne, { verbe: Approche }>;
const estUneApproche = (ordre: OrdreDeCampagne): ordre is OrdreDApproche => (APPROCHES as readonly string[]).includes(ordre.verbe);

/** Les ordres d'approcher (`APPROCHES`) que reçoit la compagnie `c` : repérer ou infiltrer chaque place au bout d'une de ses routes ouvertes `routes`, infiltrer celle qu'elle assiège (`seApproche`). PUR. ADE II 08 l.75, l.102 */
function ordresDApprocher(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie, lieu: IdDeLieu, routes: readonly MapRoute[]): OrdreDeCampagne[] {
  const voisines = [...new Set(routes.map((r) => otherEnd(r, lieu)))].filter((l) => seApproche(s, c, l));
  return [...voisines.flatMap((l) => APPROCHES.map((verbe): OrdreDeCampagne => ({ verbe, lieu: l }))),
    ...(c.assiege !== undefined && seApproche(s, c, lieu) ? [{ verbe: 'infiltrer' as const, lieu }] : [])];
}

/** Les ordres que la compagnie `c` reçoit pour les lieux à portée de son camp (`lieuxAPortee`) : sortir à chacun de ceux où l'on sort (`seParcourt`), ou en guetter les abords, et porter
 *  son camp à chacun de ceux qui l'accueillent (`accueille`) ; aucun sans `ReglageDuTour.depuisLeCamp`. PUR. MyEdO/game#7875 */
function ordresDuCamp(s: Jeu, c: Compagnie): OrdreDeCampagne[] {
  const portee = lieuxAPortee(s, c, conditionCtxDe(s, c.id));
  return [
    ...portee.filter(seParcourt).flatMap(({ id: lieu }): OrdreDeCampagne[] => [{ verbe: 'sortir', lieu }, { verbe: 'embusquer', lieu }]),
    ...portee.filter((p) => accueille(p, c)).map(({ id: lieu }): OrdreDeCampagne => ({ verbe: 'camper', lieu })),
  ];
}

/** Les ordres que la compagnie `compagnie` peut recevoir : tenir, travailler (`travailOffert`), rejoindre les hommes de son lieu (`peutRejoindreSonLieu`), guetter chaque route ouverte de son lieu qui
 *  se guette (`seGuette`), approcher une place (`ordresDApprocher`), pister chaque compagnie qu'elle peut suivre (`seSuit`), et voyager par chaque route ouverte de son
 *  lieu (`routesOuvertes`) à chacun de ses modes (`modesDeLaCompagnie`), l'allure absente ; d'un camp (`ReglageDuTour.depuisLeCamp`), à la place des ordres de la route, ceux de sa portée (`ordresDuCamp`), et tenir seul hors de lui. */
function ordresPossibles(s: Jeu, compagnie: IdDeCompagnie): OrdreDeCampagne[] {
  const c = compagnieParId(s, compagnie);
  const lieu = c?.position?.lieu;
  if (lieu === undefined) return [TENIR];
  const pistes = s.compagnies.filter(seSuit(s, c!)).map((x): OrdreDeCampagne => ({ verbe: 'pister', proie: x.id }));
  const surPlace = [TENIR, ...(travailOffert(s, compagnie) ? [TRAVAILLER] : []), ...pistes, ...(peutRejoindreSonLieu(s, c!) ? [REJOINDRE] : []), ...(peutAssaillir(s, c!) ? [ASSAILLIR] : [])];
  const camp = campDe(s, c!);
  if (camp !== undefined) return camp === lieu ? [...surPlace, ...ordresDuCamp(s, c!)] : [TENIR];
  const routes = routesOuvertes(s, compagnie)(lieu);
  return [...surPlace, ...routes.filter((r) => seGuette(s, r)).map((r): OrdreDeCampagne => ({ verbe: 'embusquer', route: r.id })), ...ordresDApprocher(s, c!, lieu, routes), ...routes.flatMap((r) => modesDeLaCompagnie(s, compagnie, r, lieu)
    .map((mode): OrdreDeCampagne => ({ verbe: 'deplacer', route: r.id, vers: { lieu: otherEnd(r, lieu) }, mode })))];
}

/** Les ordres `a` et `b` sont-ils le même : même verbe, pour un guet même route ou même lieu, pour une approche, une sortie ou un camp même lieu, pour une piste même proie, et pour une marche, même route vers le même lieu au même mode ;
 *  l'allure n'y entre pas (plan § 3.17, § 3.18). */
const memeOrdre = (a: OrdreDeCampagne, b: OrdreDeCampagne): boolean =>
  'lieu' in a ? b.verbe === a.verbe && 'lieu' in b && a.lieu === b.lieu : a.verbe === 'embusquer' ? b.verbe === 'embusquer' && !('lieu' in b) && a.route === b.route : a.verbe === 'pister' ? b.verbe === 'pister' && a.proie === b.proie : a.verbe !== 'deplacer' ? b.verbe === a.verbe
    : b.verbe === 'deplacer' && a.route === b.route && a.mode === b.mode && a.vers.lieu === b.vers.lieu && a.vers.etablissement === b.vers.etablissement;

/** Le tour déclaré : un réglage et un tour ; sinon le refus. */
export const refusSansTour = (s: Jeu): RaisonDuRefus | null => (s.reglageDuTour && s.tourDeCampagne ? null : { motif: 'aucunTour' });

/** L'allure `heures` est-elle refusée sur la carte `carte` : un entier hors de [1, `maxHoursPerDay`]. LDB 51 l.195 */
export const allureRefusee = (heures: number, carte: WorldMap | null): boolean =>
  !Number.isInteger(heures) || heures < 1 || heures > maxHoursPerDay(carte);

/** Refus du verbe `ordonner` : aucun tour déclaré, en combat, sous une fenêtre autre que l'écran du lieu et la carte
 *  qui tient la main (`surfaceTientLaMain`, MyEdO/game#5221, plan du lot B § « Ronde 2 du juge », G11), tour révélé,
 *  compagnie inconnue, la compagnie du groupe tant que son site est ouvert, compagnie occupée ce tour par une offre
 *  (`OCCUPER_LE_TOUR`), en route (son trajet la mène), sans membre vivant, hors carte, travail hors d'un lieu habité
 *  (`estHabite`, Lustria 83 l.100, valeur maison MyEdO/game#6083) ou d'une compagnie qui assiège son lieu (`Compagnie.assiege`), tout autre ordre que travailler tant
 *  qu'elle est retenue au travail (`retenueAuTravail`), guet d'une vaincue (`Compagnie.vaincue`), approche déjà
 *  tentée ou sans éclaireur (`refusDApprocher`), piste sans pisteur (`refusSansPisteur`), allure refusée (`allureRefusee`), marche refusée par une route connue de son lieu (`routesCliquables`, son accès réservé d'abord, puis
 *  `refusDeLaMarche`, passage compris), sortie refusée par le premier pas vers son lieu (`refusDeSortir`), ou ordre hors de l'offre (`ordresPossibles`) ; `null` : l'ordre est donné. PUR. MyEdO/game#7147 */
export function refusDOrdonner(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, ordre: OrdreDeCampagne): RaisonDuRefus | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (surfaceTientLaMain(s, 'ecranDuLieu', 'carteDuMonde', 'preparatifs')) return { motif: 'mainTenue' };
  if (s.tourDeCampagne!.rencontres.length) return { motif: 'tourRevele' };
  const c = compagnieParId(s, compagnie);
  if (!c) return { motif: 'compagnieHorsDeLaPartie' };
  if (s.site?.lieu && compagnie === s.compagnieDuGroupe) return { motif: 'siteDejaOuvert' };
  const recu = s.tourDeCampagne!.ordres[compagnie];
  if (recu?.verbe === 'tenir' && recu.occupee) return { motif: 'compagnieOccupee', compagnie: dataLabel(c.label) };
  if (s.tourDeCampagne!.trajets[compagnie]) return { motif: 'compagnieEnRoute', compagnie: dataLabel(c.label) };
  if (!aUnMembreVivant(s, compagnie)) return { motif: 'compagnieSansVivant', compagnie: dataLabel(c.label) };
  if (!c.position || !noeudDe(s.worldMap, c.position)) return { motif: 'compagnieHorsCarte', compagnie: dataLabel(c.label) };
  if (ordre.verbe === 'travailler' && !estHabite(s.worldMap, garanti(lieuDuGroupe(s, compagnie), compagnie, 'lieu de la compagnie'), catalogueDu(s))) return { motif: 'horsAgglomeration', compagnie: dataLabel(c.label) };
  if (ordre.verbe === 'travailler' && c.assiege !== undefined) return { motif: 'devantLaPlace', compagnie: dataLabel(c.label) };
  if (ordre.verbe !== 'travailler' && retenueAuTravail(s, compagnie)) return { motif: 'retenueAuTravail', compagnie: dataLabel(c.label) };
  if (ordre.verbe === 'embusquer' && c.vaincue) return { motif: 'compagnieVaincue', compagnie: dataLabel(c.label) };
  const approche = estUneApproche(ordre) && placeById(s.worldMap!, ordre.lieu) ? refusDApprocher(s, c, ordre.verbe, ordre.lieu) : null;
  if (approche) return approche;
  if (ordre.verbe === 'deplacer' && ordre.heuresParJour !== undefined && allureRefusee(ordre.heuresParJour, s.worldMap)) {
    return { motif: 'allureRefusee', heures: ordre.heuresParJour, max: maxHoursPerDay(s.worldMap) };
  }
  const sansPisteur = ordre.verbe === 'pister' ? refusSansPisteur(s, compagnie) : null;
  if (sansPisteur) return sansPisteur;
  const lieu = c.position.lieu;
  const ctx = conditionCtxDe(s, compagnie);
  const route = ordre.verbe === 'deplacer' && s.worldMap ? routesCliquables(s.worldMap, lieu, ctx).find((r) => r.route.id === ordre.route)?.route : undefined;
  const ferme = route && refusDAcces(route, ctx);
  if (ferme) return ferme;
  const refus = route && ordre.verbe === 'deplacer' ? refusDeLaMarche(s, compagnie, route, lieu, ordre.mode, ordre.heuresParJour) : null;
  if (refus) return refus;
  if (!ordresPossibles(s, compagnie).some((o) => memeOrdre(o, ordre))) return { motif: (campDe(s, c) ?? lieu) === lieu ? 'ordreNonOffert' : 'horsDuCamp' };
  return quitteLeCamp(ordre) ? refusDeSortir(s, compagnie, lieu, ordre.lieu) : null;
}

/** Le refus d'aller de `depuis` au lieu `vers` sur l'ordre de la compagnie `id` : aucun chemin ne lui est ouvert (`cheminVers`), et la marche de la première route
 *  qui y mène dit pourquoi (`refusDeLaMarche`) ; `null` : elle y va. PUR. MyEdO/game#7875 */
function refusDeSortir(s: Jeu, id: IdDeCompagnie, depuis: IdDeLieu, vers: IdDeLieu): RaisonDuRefus | null {
  if (cheminVers(s, id, depuis, vers, undefined).length) return null;
  const ctx = conditionCtxDe(s, id);
  const pas = distancesDepuis(depuis, (l) => arcsDesRoutes(routesConnues(s.worldMap!, l, ctx), l, (r) => r.km)).premierPas.get(vers);
  return (pas && refusDeLaMarche(s, id, pas, depuis, pas.modes[0])) ?? { motif: 'ordreNonOffert' };
}

/** L'offre d'ordres de la compagnie `compagnie` : chaque ordre possible (`ordresPossibles`) que `refusDOrdonner` admet ;
 *  vide quand elle n'en reçoit aucun. PUR. MyEdO/game#5221 */
const offreDOrdres = (s: Jeu, compagnie: IdDeCompagnie): OrdreDeCampagne[] =>
  ordresPossibles(s, compagnie).filter((o) => refusDOrdonner(s, compagnie, o) === null);

/** L'offre de marcher de la compagnie `compagnie` par la route `route` depuis `lieu` au mode `mode` : son ordre
 *  (`ordonner`), l'ordre déjà reçu (`donne`), celui de tenir, qui le retire (`TENIR`), et son refus (`refusDOrdonner`) ;
 *  `surLeChamp` : la marche ne prend pas le tour (`marcheSurLeChamp`). PUR. MyEdO/game#7024 */
export function gesteDeMarcher(s: Jeu, compagnie: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode): GesteFermable & { donne: boolean; surLeChamp: boolean } {
  const vers = otherEnd(route, lieu);
  const marche: OrdreDeCampagne = { verbe: 'deplacer', route: route.id, vers: { lieu: vers }, mode };
  const recu = s.tourDeCampagne?.ordres[compagnie];
  const donne = recu !== undefined && memeOrdre(recu, marche);
  const ordre = donne ? TENIR : marche;
  return { geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre), donne, surLeChamp: marcheSurLeChamp(s, compagnie, route, vers) };
}

/** L'offre des ordres qui se donnent au bout d'une route sans la prendre, à la compagnie `compagnie` qui se tient à `lieu` : guetter la route `route` (`seGuette`), repérer ou infiltrer la place où elle mène
 *  (`ordresDApprocher`) ; chacun son ordre (`ordonner`), l'ordre déjà reçu (`donne`), celui de tenir, qui le retire (`TENIR`), et son refus (`refusDOrdonner`). PUR. DSLF 099 l.7 ;
 *  ADE II 08 l.75, l.102 ; MyEdO/game#7467 ; MyEdO/game#7710 */
export function gestesDeLaRoute(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu): (GesteFermable & { ordre: 'embusquer' | Approche; donne: boolean })[] {
  const c = compagnieParId(s, compagnie);
  const offerts: OrdreDeCampagne[] = [...(seGuette(s, route) ? [{ verbe: 'embusquer' as const, route: route.id }] : []), ...(c ? ordresDApprocher(s, { ...c, assiege: undefined }, lieu, [route]) : [])];
  return offerts.flatMap((offert) => {
    if (offert.verbe !== 'embusquer' && !estUneApproche(offert)) return [];
    const recu = s.tourDeCampagne?.ordres[compagnie];
    const donne = recu !== undefined && memeOrdre(recu, offert);
    const ordre = donne ? TENIR : offert;
    return [{ ordre: offert.verbe, geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre), donne }];
  });
}

/** L'offre de pister la compagnie `proie` pour la compagnie `compagnie` : son ordre (`ordonner`), l'ordre déjà reçu (`donne`),
 *  celui de tenir, qui le retire (`TENIR`), et son refus (`refusDOrdonner`) ; `null` quand elle ne se suit pas (`seSuit`). PUR. MyEdO/game#7875 */
export function gesteDePister(s: Jeu, compagnie: IdDeCompagnie, proie: Compagnie): (GesteFermable & { donne: boolean }) | null {
  const c = compagnieParId(s, compagnie);
  if (!c || !seSuit(s, c)(proie)) return null;
  const piste: OrdreDeCampagne = { verbe: 'pister', proie: proie.id };
  const recu = s.tourDeCampagne?.ordres[compagnie];
  const donne = recu !== undefined && memeOrdre(recu, piste);
  const ordre = donne ? TENIR : piste;
  return { geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre), donne };
}

/** Un ordre du camp : sortir au lieu `lieu`, en guetter les abords ou y porter son camp. MyEdO/game#7875 */
export interface GesteDuCamp extends GesteFermable { ordre: 'sortir' | 'embusquer' | 'camper'; lieu: IdDeLieu }

/** L'ordre `ordre` de la compagnie `compagnie`, et son refus (`refusDOrdonner`). */
const gesteDOrdonner = (s: Jeu, compagnie: IdDeCompagnie, ordre: OrdreDeCampagne): GesteFermable => ({ geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre) });

/** L'offre de passer le tour où la compagnie `compagnie` se tient. PUR. */
export const gesteDeTenir = (s: Jeu, compagnie: IdDeCompagnie): GesteFermable => gesteDOrdonner(s, compagnie, TENIR);

/** L'offre des ordres du camp de la compagnie `compagnie` (`ordresDuCamp`), chacun à son lieu. PUR. MyEdO/game#7875 */
export function gestesDuCamp(s: Jeu, compagnie: IdDeCompagnie): GesteDuCamp[] {
  const c = compagnieParId(s, compagnie);
  return c ? ordresDuCamp(s, c).flatMap((o) => ('lieu' in o && (o.verbe === 'sortir' || o.verbe === 'embusquer' || o.verbe === 'camper') ? [{ ordre: o.verbe, lieu: o.lieu, ...gesteDOrdonner(s, compagnie, o) }] : [])) : [];
}

/** Les compagnies que tient le siège `siege` (`siegeDeLaCompagnie`), hors de celles qu'aucun siège ne mène (`compagnieTenante`) et
 *  de celles sans membre, la bande d'un autre joueur dans une partie dérivée (`partieDeLaBande`) comprise. */
const compagniesDuSiege = (s: Jeu, siege: number): Compagnie[] =>
  s.compagnies.filter((c) => siegeDeLaCompagnie(s, c.id) === siege && !compagnieTenante(s, c.id) && effectifDeLaCompagnie(s, c.id).length > 0);

/** Une compagnie du siège `siege` attend-elle son ordre : chez son joueur (`bandeSortie`), ou une offre d'ordres
 *  (`offreDOrdres`) et aucun ordre donné. PUR. */
const attendUnOrdre = (s: Jeu, siege: number): boolean =>
  compagniesDuSiege(s, siege).some((c) => bandeSortie(c) || (!s.tourDeCampagne?.ordres[c.id] && offreDOrdres(s, c.id).length > 0));

/** Les sièges, autres que le siège du monde (`worldSeat`), dont une compagnie attend son ordre : une offre d'ordres
 *  (`offreDOrdres`) et aucun ordre donné ; dans l'ordre de leur numéro. PUR. MyEdO/game#5221 */
export function siegesEnAttente(s: Jeu): number[] {
  const monde = worldSeat(s);
  const sieges = new Set(s.compagnies.map((c) => siegeDeLaCompagnie(s, c.id)).filter((siege) => siege !== monde));
  return [...sieges].filter((siege) => attendUnOrdre(s, siege)).sort((a, b) => a - b);
}

/** Pour chaque compagnie que tient le siège `siege` (`compagniesDuSiege`) : son offre d'ordres (`offreDOrdres`) et
 *  l'ordre qu'elle a reçu. PUR. MyEdO/game#5221 */
export const ordresDuSiege = (s: Jeu, siege: number): { compagnie: IdDeCompagnie; offre: OrdreDeCampagne[]; ordre?: OrdreDeCampagne }[] =>
  compagniesDuSiege(s, siege).map((c) => ({ compagnie: c.id, offre: offreDOrdres(s, c.id), ordre: s.tourDeCampagne?.ordres[c.id] }));

/** Refus du verbe `resoudreLeTour` : aucun tour déclaré, en combat, une fin de campagne due, consommée ou
 *  non, sans rencontre en attente (`termeDUneBande`, MyEdO/game#7432), sous une fenêtre autre que l'écran du lieu qui tient
 *  la main (`surfaceTientLaMain`, MyEdO/game#5221, plan du lot B § « Ronde 2 du juge », G11), tour déjà révélé, le site du
 *  groupe ouvert, la compagnie du groupe sur la carte avec un membre vivant hors de l'écran de son lieu (`lieuOuvert`, plan du lot B
 *  § « Rencontre du groupe (G3) »), un siège dont une compagnie attend son ordre (`siegesEnAttente`), ou une compagnie dont le
 *  marche ordonnée est refusée (`refusDeLaMarche`, passage compris : ses bourses ont pu se vider depuis l'ordre), nommée
 *  avec son refus ; `null` : le tour se résout. Verdict UNIQUE du verbe et de son offre (`gesteDeResoudreLeTour`). PUR. */
function refusDeResoudreLeTour(s: Jeu): RaisonDuRefus | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return { motif: 'tourApresLeCombat' };
  const rencontreEnAttente = s.tourDeCampagne!.rencontres.length > 0;
  const terme = rencontreEnAttente ? undefined : termeDUneBande(s);
  if (terme) return (terme.fin && !terme.fin.perdue) || terme.ferme || s.clotureConsommee ? { motif: 'campagneFinie' } : { motif: 'bandeAuTerme', siege: nomDuSiege(s.net, terme.bande.siege) };
  if (surfaceTientLaMain(s, 'ecranDuLieu')) return { motif: 'mainTenue' };
  if (rencontreEnAttente) return { motif: 'tourRevele' };
  if (s.site?.lieu) return { motif: 'siteDejaOuvert' };
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  if (groupe?.position && aUnMembreVivant(s, s.compagnieDuGroupe) && !s.lieuOuvert) return { motif: 'groupeEnScene' };
  const enAttente = siegesEnAttente(s);
  if (enAttente.length) return { motif: 'ordresAttendus', sieges: enAttente.map((siege) => nomDuSiege(s.net, siege)) };
  const { ordres } = s.tourDeCampagne!;
  for (const c of s.compagnies) {
    const ordre = ordres[c.id];
    const marche = ordre && marcheOrdonnee(s, c.id, ordre);
    const refus = marche ? refusDeLaMarche(s, c.id, marche.route, marche.depuis.lieu, marche.mode, marche.heuresParJour)
      : ordre && c.position && quitteLeCamp(ordre) ? refusDeSortir(s, c.id, c.position.lieu, ordre.lieu) : null;
    if (refus) return { motif: 'ordreRefuse', compagnie: dataLabel(c.label), raison: refus };
  }
  return null;
}

/** Le tour doit-il se dérouler sans que le groupe l'ordonne : le groupe est en route, ou a vécu où il se tient tout le temps du tour.
 *  PUR. MyEdO/game#7827 */
export const tourADerouler = (s: Jeu): boolean =>
  refusSansTour(s) === null && (!!s.tourDeCampagne!.trajets[s.compagnieDuGroupe] || s.gameTime >= finDuTour(s));

/** L'offre de résoudre le tour (`resoudreLeTour`) : son refus, `refusDeResoudreLeTour`. PUR. */
export const gesteDeResoudreLeTour = (s: Jeu): GesteFermable =>
  ({ geste: { verbe: 'resoudreLeTour', args: [] }, refus: refusDeResoudreLeTour(s) });

/** Les hommes hostiles à une compagnie, lieu par lieu : ceux des compagnies, et ceux des gardes (`forcesHostiles`). */
interface ForcesHostiles { readonly compagnies: ReadonlyMap<IdDeLieu, number>; readonly gardes: ReadonlyMap<IdDeLieu, number> }

/** La force hostile de chaque lieu pour la compagnie `c`. `compagnies` : les membres debout (`membresDebout`) des compagnies en lice
 *  (`enLice`) qui se trouvent à ce lieu, ou y marchent (le bout de la route de leur trajet, `TrajetDuTour.vers`), et qui
 *  s'y battent avec elle (`seBattent`). Un lieu absent n'en a aucune. À un lieu qui en a une s'ajoutent les membres
 *  debout des compagnies en lice qui s'y trouvent ou y marchent, qui ne s'y battent pas avec `c`, et qui se rallient
 *  (`seRallie`) aux compagnies hostiles du lieu contre `c`. `gardes` : les hommes qu'elle sait (`gardesSues`) à chaque lieu dont la garde (`enseigneDeLaGarde`)
 *  s'y battrait avec elle, qui n'en sortent pas. Des compagnies, celles que `c` voit, et celles dont elle se souvient où elle les a vues (`regardDe`, MyEdO/game#7875). PUR. MyEdO/game#5956 ; MyEdO/game#7129 ; MyEdO/game#7191 ; MyEdO/game#7672 */
function forcesHostiles(s: Jeu, c: Compagnie): ForcesHostiles {
  const battent = seBattent(s);
  const { trajets } = s.tourDeCampagne!;
  const regard = regardDe(s, c);
  const enJeu = s.compagnies.flatMap((x): { h: Compagnie; debout: number; lieux: ReadonlySet<IdDeLieu> }[] => {
    if (x.id === c.id) return [];
    const r = regard(x);
    if (!r.vue) return r.souvenir && r.souvenir.effectif > 0 && !r.partie ? [{ h: x, debout: r.souvenir.effectif, lieux: new Set([r.souvenir.lieu]) }] : [];
    return enLice(s, x) ? [{ h: x, debout: hommesDebout(s, x.id), lieux: new Set([x.position?.lieu, trajets[x.id]?.vers.lieu].filter((l): l is IdDeLieu => l !== undefined)) }] : [];
  });
  const forces = new Map<IdDeLieu, number>();
  const adverses = new Map<IdDeLieu, Compagnie[]>();
  for (const { h, debout, lieux } of enJeu) {
    for (const l of lieux) {
      if (!battent(c, h, { lieu: l })) continue;
      forces.set(l, (forces.get(l) ?? 0) + debout);
      adverses.set(l, [...adverses.get(l) ?? [], h]);
    }
  }
  for (const { h: a, debout, lieux } of enJeu) {
    for (const l of lieux) {
      const auLieu = (x: Compagnie, y: Compagnie) => battent(x, y, { lieu: l });
      if (adverses.has(l) && !auLieu(c, a) && seRallie(s, auLieu)(a, adverses.get(l)!, [c])) forces.set(l, forces.get(l)! + debout);
    }
  }
  const sait = gardesSues(s, observatrice(s, c.id));
  const gardes = new Map((s.worldMap?.places ?? []).flatMap(({ id: lieu }): [IdDeLieu, number][] => {
    const garde = enseigneDeLaGarde(s, lieu);
    const hommes = garde && battent(c, garde, { lieu }) ? sait(lieu)?.hommes ?? 0 : 0;
    return hommes ? [[lieu, hommes]] : [];
  }));
  return { compagnies: forces, gardes };
}

/** La compagnie `id` porte-t-elle ce que l'offre `offre` du lieu `lieu` lui confie : l'Encombrement donné tient dans ses sacs
 *  (`placeDansLesSacs`), ou elle recrute là de quoi le porter (`lieuDeRecrutement`). PUR. LDB 61 l.5 ; MyEdO/game#7625 */
function convoiTenable(s: Jeu & CatalogueDeLaPartie, lieu: IdDeLieu, id: IdDeCompagnie, offre: OffreDEtablissement): boolean {
  const donnes: { objet: string; qty: number }[] = [];
  walkFlow(offre.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'giveTrapping' && n.effet.objet) donnes.push({ objet: n.effet.objet.id, qty: n.effet.qty ?? 1 }); });
  const enc = donnes.reduce((n, { objet, qty }) => n + qty * (gabaritDObjet(objet, trappingDuCatalogue(s.catalogue))?.enc ?? 0), 0);
  return enc <= placeDansLesSacs(s, id) || lieuDeRecrutement(s, lieu) !== undefined;
}

/** Les contrats ouverts au lieu `lieu` que l'IA prend pour la compagnie `c` (`contratsOuverts`) : ceux dont le solde vaut au
 *  moins le `contratMin` de son profil, le prix de l'offre déduit, tous sans lui ; un contrat sans montant ne vaut rien ; un convoi, ceux dont ses sacs
 *  portent la cargaison, ou des bras recrutés au lieu (`convoiTenable`). MyEdO/game#7018 ; MyEdO/game#7625 ; DSLF 105 l.43 */
function contratsRetenus(s: Jeu & CatalogueDeLaPartie, lieu: IdDeLieu, c: Compagnie): ReturnType<typeof contratsOuverts> {
  const min = c.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres?.contratMin;
  const ouverts = contratsOuverts(s, lieu, c.id).filter(({ offre }) => convoiTenable(s, lieu, c.id, offre));
  if (min === undefined || !ouverts.length) return ouverts;
  const porteur = effectifDeLaCompagnie(s, c.id).find((h) => !h.dead)?.id;
  return ouverts.filter(({ offre }) => !walkFlow(offre.flow, (n) =>
    (n.kind === 'effet' && n.effet.type === 'setObjective' && (montantAuSoldeDeLObjectif(s, n.effet, porteur) ?? 0) - (offre.prix ? toBrass(prixHorsChoix(s, offre.prix, porteur).montant) : 0) >= min ? 'stop' : undefined)));
}

/** Un contrat que la compagnie `c` retient au lieu `lieu` (`contratsRetenus`) l'y attend-il : tous comptent, sauf l'exclusif qu'une
 *  autre, ordonnée avant elle ce tour-ci au même motif `servir`, y prend la première (`prendreUneOffre`). PUR. MyEdO/game#7625 */
function contratAPrendre(s: Jeu & CatalogueDeLaPartie, lieu: IdDeLieu, c: Compagnie): boolean {
  const devant = s.compagnies.filter((d) => d.id !== c.id && s.tourDeCampagne?.ordres[d.id] && d.pilotage?.motif?.but === 'servir' && d.pilotage.motif.cible.lieu === lieu);
  const pris = devant.flatMap((d) => contratsRetenus(s, lieu, d).slice(0, 1));
  return contratsRetenus(s, lieu, c).some(({ etablissement, offre }) => !offre.exclusif || !pris.some((p) => p.etablissement.id === etablissement.id && p.offre.id === offre.id));
}

/** Les lieux candidats de chaque but de la compagnie `c` parmi les lieux `lieux`, sous les forces hostiles `forces`
 *  (`forcesHostiles`) et les lieux `tenus` que visent ses objectifs en cours au but `defendre` : `conquerir`, ceux
 *  qu'elle peut prendre (`aPrendre`), sous `ordres.conquetesDeGuerre` ceux de qui est en guerre avec elle ; `defendre`, ceux qu'elle tient pour un objectif, et ceux qui portent une de ses
 *  places (`aSaPlaceAuLieu`) où se trouve, ou vers lesquels marche, une compagnie hostile, et, en dernier `recours`,
 *  toutes ses places ; `chasser`, ceux où se trouve, ou vers lesquels marche, une
 *  compagnie hostile, ceux d'un recherché qu'elle chasse (`lieuxDesChasses`), et, pour une faction de justice, ceux d'un délit récent (`lieuxAPatrouiller`) ; `explorer`, ceux dont le site offre encore une fouille (`siteAFouiller`) ; quand
 *  la fouille suit la bataille (`ReglageDuTour.fouille`), ceux où nulle force hostile ne se voit et que fouille qui sort de son camp (`fouillerSansCombat`), aucun sans camp ; `commercer`, ceux où elle négocierait (`lieuxDuNegoce`) ou dont un étal prend de ses prises (`acheteurDesPrises`), hors de son camp, où elle les vend quel que soit son ordre (`vendreSesPrises`) ; `servir`, ceux où un contrat l'attend (`lieuxDesContrats`, `contratAPrendre`), ou une
 *  offre qui donne un objet qu'elle cherche (`objetsCherches`, `offresDesObjets`) ;
 *  `sevir`, pour une faction à délits (`factions.delits`), ceux où le Guet veille (`presenceDuGuet`) ; `detrousser`, son lieu, quand elle y a un guet à tenir (`guetATenir`) ;
 *  `replier`, son foyer, le lieu de la levée d'une réponse (`Compagnie.pilotage.grief`), les lieux de
 *  sa faction (`estUnLieuDeSaFaction`), et, à membres à refaire (`membresARefaire`), ceux où elle sera nourrie
 *  (`nourrieAuLieu`) que ne tient pas un hostile (`tenuParUnHostile`).
 *  MyEdO/game#5956, MyEdO/game#5959, MyEdO/game#6112, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7129,
 *  MyEdO/game#7216, MyEdO/game#7224, MyEdO/game#7312 */
const CANDIDATS: Record<ButDeCampagne, (s: Jeu & CatalogueDeLaPartie, c: Compagnie, lieux: readonly IdDeLieu[], forces: ForcesHostiles, recours: boolean, tenus: readonly IdDeLieu[]) => IdDeLieu[]> = {
  conquerir: (s, c, lieux) => {
    const guerre = s.profilsDeCompagnie[c.pilotage!.profil]?.ordres?.conquetesDeGuerre;
    const relations = guerre ? relationsDe(s) : undefined;
    const enGuerre = (l: IdDeLieu) => {
      const tenante = tenanteDuLieu(s, l);
      return tenante !== undefined && cranEntre(relations!, c, tenante) === 'guerre';
    };
    return lieux.filter((l) => aPrendre(s, c.faction, l) && (!guerre || enGuerre(l)));
  },
  defendre: (s, c, lieux, forces, recours, tenus) => lieux.filter((l) => tenus.includes(l) || ((recours || forces.compagnies.has(l)) && aSaPlaceAuLieu(s, c, l))),
  chasser: (s, c, lieux, forces) => {
    const appels = lieuxAPatrouiller(s, c, lieux);
    const chasses = lieuxDesChasses(s, c.id);
    return lieux.filter((l) => forces.compagnies.has(l) || appels.has(l) || chasses.includes(l));
  },
  explorer: (s, c, lieux, forces) => (s.reglageDuTour?.fouille ? (campDe(s, c) === undefined ? [] : lieux.filter((l) => l !== c.position?.lieu && !forces.compagnies.has(l) && !forces.gardes.has(l) && seFouilleALaBataille(s, l)))
    : lieux.filter((l) => siteAFouiller(s, garanti(placeById(s.worldMap!, l), l, 'lieu candidat')))),
  commercer: (s, c, lieux) => {
    const negoce = c.position ? lieuxDuNegoce(s, c.id, c.position.lieu, lieux, fraisDeRoute(s, c)) : [];
    return lieux.filter((l) => negoce.includes(l) || (campDe(s, c) !== l && acheteurDesPrises(s, c.id, l) !== undefined));
  },
  servir: (s, c, lieux) => {
    const aContrats = lieuxDesContrats(s);
    const cherches = objetsCherches(s, c.id);
    return lieux.filter((l) => (aContrats.includes(l) && contratAPrendre(s, l, c))
      || (cherches.some((o) => lieuxDeLObjet(s, o).includes(l)) && offresDesObjets(s, l, c.id, cherches).length > 0));
  },
  sevir: (s, c, lieux) => (delitsDe(s, c) ? lieux.filter((l) => presenceDuGuet(placeById(s.worldMap!, l)) !== undefined) : []),
  detrousser: (s, c, lieux) => lieux.filter((l) => l === c.position?.lieu && guetATenir(s, c) !== undefined),
  replier: (s, c, lieux) => {
    const aRefaire = membresARefaire(s, c.id).length > 0;
    return lieux.filter((l) => l === c.pilotage?.grief?.site || estUnLieuDeSaFaction(s, c, l)
      || (aRefaire && nourrieAuLieu(s, c.id, garanti(placeById(s.worldMap!, l), l, 'lieu candidat')) && !tenuParUnHostile(s, c.faction, l)));
  },
};

/** Ce que coûte à la compagnie `c`, à l'allure de son profil, d'aller d'un lieu à un autre (`cheminVers`) : ses passages et ses péages prévus
 *  (`previsionsDeTrajet`), chaque trajet lu une fois. PUR. MyEdO/game#7625 */
function fraisDeRoute(s: Jeu & CatalogueDeLaPartie, c: Compagnie): FraisDeRoute {
  const heures = c.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres?.heuresParJour;
  const lus = new Map<string, number>();
  return (depuis, vers) => {
    const cle = `${depuis}>${vers}`;
    const lu = lus.get(cle);
    if (lu !== undefined) return lu;
    const { passages, peages } = previsionsDeTrajet(s, { compagnie: c.id }, { aller: cheminVers(s, c.id, depuis, vers, heures), sejour: 0, retour: [] });
    lus.set(cle, passages + peages);
    return passages + peages;
  };
}

/** Le guet que la compagnie `c` tiendrait ce tour : parmi ceux qu'elle peut recevoir (`ordresPossibles`), celui où passe, des marches annoncées (`marchesAnnoncees`), la proie (`proiesDe`) à la cargaison la
 *  plus riche (`cargaisonDe`), à égalité la première. PUR. DSLF 099 l.7 ; MyEdO/game#7467 ; MyEdO/game#7625 */
function guetATenir(s: Jeu, c: Compagnie): Guet | undefined {
  const guets = ordresPossibles(s, c.id).filter((o): o is Guet => o.verbe === 'embusquer');
  const marches = marchesAnnoncees(s);
  return guets.flatMap((guet) => proiesDe(s, c, guet, marches).map(({ proie, minute }) => ({ guet, minute, valeur: cargaisonDe(s, proie)?.valeur ?? 0 })))
    .sort((a, b) => b.valeur - a.valeur || a.minute - b.minute)[0]?.guet;
}

/** Les lieux des recherchés que chasse la compagnie `id` (`lieuxDeLaCible`). PUR. MyEdO/game#7467 */
const lieuxDesChasses = (s: Jeu, id: IdDeCompagnie): IdDeLieu[] => chassesDe(s, id).flatMap(({ objectif }) => lieuxDeLaCible(s, objectif) ?? []);

/** Les ids des objets que cherche la compagnie `id` : ceux que ses objectifs en cours lui demandent de détenir (Condition
 *  `hasItem`). PUR. MyEdO/game#7312 */
const objetsCherches = (s: Jeu, id: IdDeCompagnie): string[] =>
  objectifsEnCours(s, { compagnie: id }).flatMap(({ objectif: { quand } }) => (quand?.kind === 'hasItem' && quand.objet ? [quand.objet.id] : []));

/** La conduite que dérive la Condition `quand` d'un objectif sans conduite d'auteur : `grief` détenu, `explorer` les lieux
 *  de la carte dont la prise lèse sa faction (`leseDuSite`) ; `position`, `defendre` son lieu, où elle marche et reste ;
 *  `hasItem`, `servir` aux lieux dont une offre donne l'objet (`lieuxDeLObjet`) ; une livraison (`livraisonDe`), celle de
 *  l'objet tant que la compagnie `id` ne le porte pas, puis celle du lieu ; `undefined` pour tout autre. PUR.
 *  MyEdO/game#7113 ; MyEdO/game#7216 ; MyEdO/game#7312 */
function conduiteDuQuand(s: Jeu, id: IdDeCompagnie, quand: ConditionCondCtx | undefined): { but: ButDeCampagne; lieux: IdDeLieu[] } | undefined {
  const livraison = livraisonDe(quand);
  if (livraison) {
    const porte = unitesDuTrapping(effectifDeLaCompagnie(s, id), livraison.objet) >= livraison.nombre;
    return porte ? { but: 'defendre', lieux: [livraison.vers] } : { but: 'servir', lieux: [...lieuxDeLObjet(s, livraison.objet)] };
  }
  if (quand?.kind === 'grief' && quand.detenu) return { but: 'explorer', lieux: s.worldMap!.places.map((p) => p.id).filter((l) => leseDuSite(s, l) === quand.lese.id) };
  if (quand?.kind === 'position') return { but: 'defendre', lieux: [refDeLieuDe(quand.lieu).lieu] };
  if (quand?.kind === 'hasItem' && quand.objet) return { but: 'servir', lieux: [...lieuxDeLObjet(s, quand.objet.id)] };
  return undefined;
}

/** Le rapport de forces de la compagnie `c` au lieu `lieu` : ses membres debout (`membresDebout`) sur la
 *  force hostile du lieu (`forcesHostiles`), garde comprise, comptée `ASSAILLANTS_PAR_DEFENSEUR` fois à un lieu clos (`MapPlace.assaut`) où
 *  `c` n'a pas sa place (`aSaPlaceAuLieu`) et qu'elle n'a pas de quoi forcer (`forceLEnceinte`) ; infini sans force
 *  hostile. Valeur maison du tour. PUR. MyEdO/game#5956 ; MyEdO/game#7566 ; MyEdO/game#7632 */
const rapportDesHommes = (s: Jeu & CatalogueDeLaPartie, c: Compagnie, forces: ForcesHostiles, lieu: IdDeLieu): number => {
  const adverse = (forces.compagnies.get(lieu) ?? 0) + (forces.gardes.get(lieu) ?? 0);
  if (adverse === 0) return Infinity;
  const debout = hommesDebout(s, c.id);
  const clos = placeById(s.worldMap!, lieu)?.assaut !== undefined && !aSaPlaceAuLieu(s, c, lieu) && !forceLEnceinteDe(s, [c.id], debout);
  return debout / (clos ? adverse * ASSAILLANTS_PAR_DEFENSEUR : adverse);
};

/** Le rapport de forces de la compagnie `c` au lieu `lieu` (`rapportDesHommes`), borné à 1. PUR. MyEdO/game#5956 */
const rapportDeForces = (s: Jeu & CatalogueDeLaPartie, c: Compagnie, forces: ForcesHostiles, lieu: IdDeLieu): number =>
  Math.min(1, rapportDesHommes(s, c, forces, lieu));

/** Le lieu `lieu` se gagne-t-il en saison pour la compagnie `c` : elle s'y tient, ou l'une au moins de ses routes a son
 *  profil de voyage à l'une de ses saisons propices (`saisonsPropices`), ou n'en compte pas. PUR. Lustria 83 l.21 */
const enSaison = (s: Jeu & CatalogueDeLaPartie, c: Compagnie, lieu: IdDeLieu): boolean => c.position?.lieu === lieu || routesFrom(s.worldMap!, lieu).some((r) => {
  const profil = profilDeVoyageDeLaRoute(s.worldMap, r.id, s.catalogue);
  return profil.saisonsPropices?.some((id) => id === saisonDeLaRoute(s, r.id, s.catalogue).id) ?? true;
});

/** La valeur d'un lieu candidat pour chaque but : `conquerir` et `chasser`, le rapport de forces (`rapportDeForces`) ;
 *  `defendre`, 2 à un lieu où se trouve, ou vers lequel marche, une force hostile (`forcesHostiles`), 1 sinon ;
 *  `chasser` sans force hostile, 1 au lieu d'un recherché (`lieuxDesChasses`), sinon l'éveil du Guet (`lieuxAPatrouiller`) ; `explorer`, 1 en saison (`enSaison`), 0 sinon ; `commercer`, `servir`, `detrousser` et
 *  `replier`, 1 ; `sevir`, l'impunité du lieu (`impunite`). Valeurs maison du tour.
 *  MyEdO/game#5956, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7129 */
const VALEURS: Record<ButDeCampagne, (s: Jeu & CatalogueDeLaPartie, c: Compagnie, forces: ForcesHostiles, lieu: IdDeLieu) => number> = {
  conquerir: rapportDeForces,
  defendre: (_s, _c, forces, lieu) => (forces.compagnies.has(lieu) ? 2 : 1),
  chasser: (s, c, forces, lieu) => (forces.compagnies.has(lieu) ? rapportDeForces(s, c, forces, lieu) : lieuxDesChasses(s, c.id).includes(lieu) ? 1
    : garanti(lieuxAPatrouiller(s, c, [lieu]).get(lieu), lieu, 'délit récent du lieu')),
  explorer: (s, c, _forces, lieu) => (enSaison(s, c, lieu) ? 1 : 0),
  commercer: () => 1,
  servir: () => 1,
  sevir: (s, _c, _forces, lieu) => impunite(s, lieu),
  detrousser: () => 1,
  replier: () => 1,
};

/** Le lieu `lieu` est-il hostile à la faction `faction` (`hostileAuLieu`) ; sans faction, aucun ne l'est. Lu par l'abri
 *  du vaincu (`ordreDeLIA`) et par le relais des vivres (`relais`). MyEdO/game#6081, MyEdO/game#6501, MyEdO/game#7616 */
const tenuParUnHostile = (s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'> | undefined, lieu: IdDeLieu): boolean =>
  faction !== undefined && hostileAuLieu(s, faction, lieu);

/** Les lieux que vise la compagnie `c` levée pour un grief (`Compagnie.pilotage.grief`) : pour chaque compagnie que le
 *  grief poursuit (`ciblesDuGrief` : qui le détient, qui l'a pris, chacune dans sa portée), celui où elle se tient, ou le
 *  bout de son trajet (comme `forcesHostiles`, à ce que `c` voit ou se rappelle), tant que le grief vit, détenu, et désigne lésée la faction de `c` ;
 *  `undefined` : aucun motif actif. PUR. Lustria 85 l.27, l.39, l.45, l.51 ; MyEdO/game#6501 ; MyEdO/game#7023 */
function lieuxDuGrief(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): IdDeLieu[] | undefined {
  const uid = c.pilotage?.grief?.objet;
  const g = uid === undefined ? undefined : griefsDuMonde(s).find((x) => x.objet.uid === uid);
  const cibles = g && g.grief.lese === c.faction ? ciblesDuGrief(s, g) : [];
  if (!cibles.length) return undefined;
  const regard = regardDe(s, c);
  return [...new Set(cibles.flatMap((id) => {
    const cible = compagnieParId(s, id);
    const r = cible && regard(cible);
    return r && !r.vue ? [r.partie ? undefined : r.souvenir?.lieu] : [cible?.position?.lieu, s.tourDeCampagne?.trajets[id]?.vers.lieu];
  }))].filter((x): x is IdDeLieu => x !== undefined);
}

/** Le mode où l'IA fait voyager la compagnie `id` par la route `route` depuis `depart`, à l'allure `heuresParJour` : parmi
 *  ses modes (`modesDeLaCompagnie`), l'arrivée la plus tôt (`minuteDeMarche` au plan du devis, `devisDeMarche`), puis le passage
 *  le moins cher, puis l'ordre des modes. Plan § 3.18 ; aucun dé. PUR. */
function modeDeLIA(s: Jeu, id: IdDeCompagnie, route: MapRoute, depart: IdDeLieu, heuresParJour: number | undefined, aPied: number): TravelMode {
  const cles = modesDeLaCompagnie(s, id, route, depart, heuresParJour, aPied).map((mode) => {
    const { plan, hours, passage } = devisDeMarche(s, id, route, depart, mode, heuresParJour, aPied);
    return { mode, arrivee: minuteDeMarche(garanti(plan, route.id, 'plan du mode ouvert').travelMinutes / 60, hours), prix: passage?.cost ? toBrass(passage.cost) : 0 };
  });
  const [meilleur] = cles.sort((a, b) => a.arrivee - b.arrivee || a.prix - b.prix);
  return garanti(meilleur, route.id, 'mode de la route ouverte').mode;
}

/** Les distances en kilomètres de la compagnie `id` depuis `depuis` par ses routes ouvertes (`routesOuvertes`,
 *  `distancesDepuis`), et `cheminVers` : son chemin jusqu'à un lieu, au plus court, chaque route aux jours et au prix du
 *  passage de sa marche au mode de l'IA (`modeDeLIA`), aucun jour à celle qu'elle fait sur-le-champ (`marcheSurLeChamp`) ;
 *  vide sans chemin. Une route partagée par deux chemins se devise une fois. PUR. MyEdO/game#5982 */
export function routesDepuis(s: Jeu, id: IdDeCompagnie, depuis: IdDeLieu, heuresParJour?: number) {
  const aPied = vitesseAPied(s, { compagnie: id });
  const ouvertes = routesOuvertes(s, id, aPied);
  const atteints = distancesDepuis(depuis, (l) => arcsDesRoutes(ouvertes(l), l, (r) => r.km));
  const troncons = new Map<IdDeLieu, TronconPaye>();
  const tronconVers = (vers: IdDeLieu, route: MapRoute): TronconPaye => {
    const ici = otherEnd(route, vers);
    const mode = modeDeLIA(s, id, route, ici, heuresParJour, aPied);
    const { plan, passage, peages, etapes } = devisDeMarche(s, id, route, ici, mode, heuresParJour, aPied);
    return { route, mode, vers, jours: marcheSurLeChamp(s, id, route, vers) ? 0 : garanti(plan, route.id, 'plan de la route ouverte').days, passage: passage?.cost ? toBrass(passage.cost) : 0, peages, etapes };
  };
  const cheminVers = (cible: IdDeLieu): TronconPaye[] => {
    const chemin: TronconPaye[] = [];
    for (let ici = cible; ici !== depuis;) {
      const route = atteints.precedent.get(ici);
      if (!route) return [];
      const troncon = troncons.get(ici) ?? tronconVers(ici, route);
      troncons.set(ici, troncon);
      chemin.unshift(troncon);
      ici = otherEnd(route, ici);
    }
    return chemin;
  };
  return { ...atteints, cheminVers };
}

/** Le chemin de la compagnie `id` depuis `depuis` jusqu'au lieu `cible` (`routesDepuis`). */
export const cheminVers = (s: Jeu, id: IdDeCompagnie, depuis: IdDeLieu, cible: IdDeLieu, heuresParJour: number | undefined): TronconPaye[] =>
  routesDepuis(s, id, depuis, heuresParJour).cheminVers(cible);

/** Le départ du groupe vers le lieu `cible`, au plus court (`cheminVers`) : le lieu que gagne sa première marche et l'offre
 *  de la faire (`gesteDeMarcher`), ou d'ouvrir les préparatifs d'un chemin qui se prépare (`sePrepare`), les jours et le prix de tout
 *  le chemin, et s'il en mange sur ses sacs (`surSesSacs`, `vivresDuTrajet`) ; vers un voisin dont la route est fermée ou le passage hors de sa bourse, l'offre et son refus ; `null` sans chemin, hors de tout lieu, au lieu
 *  même, ou depuis un camp (`ReglageDuTour.depuisLeCamp`). PUR. MyEdO/game#7827 ; MyEdO/game#7888 */
export function departVers(s: Jeu & CatalogueDeLaPartie, cible: IdDeLieu): (GesteFermable & { par: IdDeLieu; surLeChamp: boolean; jours: number; prix: number; surSesSacs: boolean }) | null {
  const ici = lieuDuGroupe(s)?.id;
  if (ici === undefined || ici === cible || s.reglageDuTour?.depuisLeCamp) return null;
  const surSesSacs = (t: Pick<TronconPaye, 'route' | 'jours' | 'mode' | 'etapes'>) => vivresDuTrajet(s, { compagnie: s.compagnieDuGroupe }, t, t.mode, baseHoursPerDay(s.worldMap!)) !== null;
  const chemin = cheminVers(s, s.compagnieDuGroupe, ici, cible, undefined);
  if (!chemin.length) {
    const fermee = routesCliquables(s.worldMap!, ici, conditionCtxDe(s)).find(({ route }) => otherEnd(route, ici) === cible)?.route;
    if (!fermee) return null;
    const { geste, refus, surLeChamp } = gesteDeMarcher(s, s.compagnieDuGroupe, fermee, ici, fermee.modes[0]);
    const { plan, passage } = devisDeMarche(s, s.compagnieDuGroupe, fermee, ici, fermee.modes[0], undefined, vitesseAPied(s, { compagnie: s.compagnieDuGroupe }));
    const jours = surLeChamp ? 0 : plan?.days ?? 0;
    return { geste, refus, par: cible, surLeChamp, jours, prix: passage?.cost ? toBrass(passage.cost) : 0, surSesSacs: surSesSacs({ route: fermee, mode: fermee.modes[0], jours }) };
  }
  const [{ route, mode, vers }] = chemin;
  const { geste: marcher, refus, surLeChamp } = gesteDeMarcher(s, s.compagnieDuGroupe, route, ici, mode);
  const geste: GesteDuNoyau = !surLeChamp && chemin.some((x) => sePrepare(s, x.route, x.mode, x.jours)) ? { verbe: 'ouvrirLesPreparatifs', args: [route.id, mode, cible] } : marcher;
  const somme = (f: (t: TronconPaye) => number) => chemin.reduce((n, t) => n + f(t), 0);
  return { geste, refus, par: vers, surLeChamp, jours: somme((t) => t.jours), prix: somme((t) => t.passage), surSesSacs: chemin.some(surSesSacs) };
}

/** La part de ses vivres sous laquelle une compagnie se ravitaille avant de partir. Valeur maison MyEdO/game#7616 */
const PART_DES_VIVRES = 1 / 2;

/** Ce que la compagnie `id` prévoit avant de marcher vers le motif `motif`, le sien par défaut : les prévisions
 *  (`previsionsDeTrajet`) du chemin du lieu du motif (`cheminVers`), d'un tour sur place et, hors repli, du retour ; l'argent
 *  qu'elle garde (`frais`), ses passages, ses péages et la réserve de son profil (`ordres.reserve`), et les notes de ses haltes
 *  (`auberges`) ; et des
 *  sortes que son profil juge indispensables (`ordres.preparation`), dans son ordre, leurs `preparatifs`. `undefined` sans
 *  profil qui en juge. PUR. MyEdO/game#5602 */
function previsionsDeLIA(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, motif = compagnieParId(s, id)?.pilotage?.motif): { preparatifs: Preparatif[]; frais: number; auberges: number } | undefined {
  const c = compagnieParId(s, id);
  const depuis = c?.position?.lieu;
  const ordres = c?.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres;
  if (depuis === undefined || !motif || !ordres?.preparation?.length) return undefined;
  const { preparatifs, passages, peages, auberges } = previsionsDeTrajet(s, { compagnie: id }, {
    aller: cheminVers(s, id, depuis, motif.cible.lieu, ordres.heuresParJour), sejour: joursDuTour(s),
    retour: motif.but === 'replier' ? [] : cheminVers(s, id, motif.cible.lieu, depuis, ordres.heuresParJour),
  });
  return { preparatifs: ordres.preparation.flatMap((sorte) => preparatifs.filter((p) => p.sorte === sorte)), frais: Math.ceil(passages + peages + (ordres.reserve ?? 0)), auberges: Math.ceil(auberges) };
}

/** Les postes que le profil de la compagnie `id` juge indispensables à sa marche vers le motif `motif` (`ordres.postes`), que
 *  son chemin ou le site qu'il explore (`activitesDuSite`) demande et que nul n'y tient (`postesSansTitulaire`) ; et d'abord ceux de son convoi (`besoinsDuConvoi`), un par personne qui manque. PUR. MyEdO/game#5602 ;
 *  MyEdO/game#7616 ; MyEdO/game#7625 */
function postesAPourvoir(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depuis: IdDeLieu, motif: MotifDeLIA): Besoin[] {
  const c = compagnieParId(s, id);
  const ordres = c?.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres;
  const duConvoi = besoinsDuConvoi(s, id).flatMap(({ def, requis, qui }) => Array.from({ length: Math.max(0, requis - qui.length) }, (): Besoin => ({ poste: { activite: def.id } })));
  if (!ordres?.postes?.length) return duConvoi;
  const cat = s.catalogue;
  const aFouiller = motif.but === 'explorer' ? placeById(s.worldMap!, motif.cible.lieu) : undefined;
  const demandees = new Map([
    ...cheminVers(s, id, depuis, motif.cible.lieu, ordres.heuresParJour).flatMap(({ route }) => activitesDeVoyage([profilDeVoyageDeLaRoute(s.worldMap, route.id, cat)], cat)),
    ...(aFouiller ? activitesDuSite(s, aFouiller) : []),
  ].map((def) => [def.id, def] as const));
  return [...duConvoi, ...postesSansTitulaire(s, id).filter(({ poste }) => demandees.has(poste.activite))];
}

/** La compagnie `id` cherche à son lieu `depuis` (`lieuDeRecrutement`) ce qui lui manque : qui tiendrait les postes de sa
 *  route vers le motif `route` (`postesAPourvoir`), puis un homme de métier par tour pour ses rangs, quand elle ne le lève pas chez elle
 *  (`recruesCherchees`). Elle propose d'abord le besoin au groupe qui s'est dit prêt et y répond (`groupeDisponible`), comme les métiers qu'elle
 *  prend en plus sans les chercher (`metiersAccueillis`) ; sinon elle
 *  engage à gages le meilleur candidat à la valeur voulue, sa réserve (`ordres.reserve`) gardée (`engagerLeCandidat`), sinon pose
 *  une affiche aux plus hauts gages qu'elle peut payer ; rend si elle attend une réponse, un tour au plus. EDO 01 l.204-218 ;
 *  valeur maison MyEdO/game#5602 ; MyEdO/game#7781 */
function recruter(get: Get, set: Set, id: IdDeCompagnie, depuis: IdDeLieu, route?: MotifDeLIA): boolean {
  const lieu = lieuDeRecrutement(get(), depuis);
  if (lieu === undefined) return false;
  let attend = false;
  const reserve = get().profilsDeCompagnie[compagnieParId(get(), id)!.pilotage!.profil]?.ordres?.reserve ?? 0;
  const paie = (gages: number) => refusDuMontant(get(), fromBrass(gages + reserve), cotisationDeLaCompagnie(get(), id)) === null;
  const besoins: (Besoin & { vers?: IdDeLieu; enPlus?: true })[] = [
    ...(route ? postesAPourvoir(get(), id, depuis, route).map((b) => ({ ...b, vers: route.cible.lieu })) : []),
    ...recruesCherchees(get(), id).slice(0, 1),
    ...metiersAccueillis(get(), id).map((b) => ({ ...b, enPlus: true as const })),
  ];
  for (const { enPlus, ...b } of besoins) {
    const s = get();
    const { poste, valeur = 0 } = b;
    const affiche = afficheDe(s, id, lieu, poste);
    const recente = affiche !== undefined && dayIndex(s.gameTime) - affiche.pose < joursDuTour(s);
    const gages = gagesOffertsAuPoste(poste, s.catalogue).filter(paie).pop();
    const poser = (propose?: IdDeCompagnie) => poserLAffiche(set, { compagnie: id, lieu, ...b, gages: garanti(gages, id, 'gages offerts'), ...(propose !== undefined && { propose }) });
    if (gages !== undefined && !affiche?.declinee && (!affiche?.propose || recente) && groupeDisponible(s, id, lieu, b)) {
      if (!affiche?.propose) {
        poser(s.compagnieDuGroupe);
        get().ecrireAuJournal(entreeDeNarration(dire('recrutement.propose', { compagnie: designeLaCompagnie(s, id).nom, metier: metierDeLAffiche(poste, gages, s.catalogue), lieu: designeLeLieu(s.worldMap, lieu).nom })));
      }
      attend = true;
      continue;
    }
    if (enPlus) continue;
    sonderLeLieu(get, set, lieu, poste);
    const candidat = maxBy(candidatsAuPoste(get(), id, lieu, poste).map((c) => candidatEnVue(get(), id, c))
      .filter((c) => c.refus === null && c.valeur >= valeur && paie(toBrass(c.avance))), (c) => c.valeur)?.item;
    if (candidat && engagerLeCandidat(get, set, candidat.id, id)) continue;
    if (!affiche && gages === undefined) continue;
    if (!affiche) poser();
    attend ||= !affiche || recente;
  }
  return attend;
}

/** Les lieux que la compagnie atteint, à leur distance, et ceux qu'elle a quittés ce tour-ci. */
interface CheminsDuRelais { distance: ReadonlyMap<IdDeLieu, number>; lieux: readonly IdDeLieu[]; quittes: readonly IdDeLieu[] }

/** Le lieu le plus proche de `depart` qui ravitaille la compagnie `id` (`ravitaille`) et que ne tient pas un hostile (`tenuParUnHostile`), à égalité le premier. PUR. MyEdO/game#7616 */
const relais = (s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depart: IdDeLieu, { distance, lieux }: CheminsDuRelais): IdDeLieu | undefined =>
  lieux.filter((l) => l !== depart && !tenuParUnHostile(s, compagnieParId(s, id)?.faction, l)).sort((a, b) => distance.get(a)! - distance.get(b)!).find((l) => ravitaille(s, id, l));

/** Le lieu où la compagnie `id` prend d'abord ses vivres avant de suivre le motif `motif`, quand ses sacs portent moins de
 *  `PART_DES_VIVRES` de ce que son trajet demande (`previsionsDeLIA`) : le plus proche qui en vend (`relais`), si sa
 *  cotisation y paie ce qui manque, ses frais de route gardés ; le sien, `depart`, où elle travaille, si elle ne peut les payer ni là ni
 *  à l'étal de son lieu (`emplettesDesPreparatifs`) et que l'ordre y est recevable (`refusDOrdonner`) ; `undefined` sinon,
 *  au repli, et quand le plus proche est de ceux qu'elle a `quittes` ce tour-ci. Valeur maison. PUR. MyEdO/game#7616 */
function ravitaillement(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depart: IdDeLieu, motif: MotifDeLIA, chemins: CheminsDuRelais): IdDeLieu | undefined {
  if (motif.but === 'replier') return undefined;
  const previsions = previsionsDeLIA(s, id, motif);
  const vivres = previsions?.preparatifs.find((p) => p.sorte === 'vivres');
  const court = (p: Preparatif) => p.present < p.requis * PART_DES_VIVRES;
  if (!vivres || !court(vivres)) return undefined;
  const auTravail = () => (refusDOrdonner(s, id, TRAVAILLER) === null ? depart : undefined);
  if (ravitaille(s, id, depart)) {
    return emplettesDesPreparatifs(s, id, membresDebout(s, id).map((h) => h.id), [vivres], { reserve: previsions!.frais }).reste.some(court) ? auTravail() : undefined;
  }
  const prix = Math.min(...vivres.voies.map(([o]) => toBrass(priceToMoney(catalogEntryOf(o.id, s.catalogue)!.price))));
  if (refusDuMontant(s, fromBrass(prix * (vivres.requis - vivres.present) + previsions!.frais), cotisationDeLaCompagnie(s, id))) return auTravail();
  const etape = relais(s, id, depart, chemins);
  return etape !== undefined && chemins.quittes.includes(etape) ? undefined : etape;
}

/** Le lieu où la compagnie `id`, que son motif tient à son lieu `depart` et dont le profil se procure des vivres (`ordres.preparation`), va les refaire : le plus proche
 *  (`relais`), quand le sien ne la nourrit ni ne la ravitaille (`nourrieAuLieu`, `ravitaille`) et que ses sacs ne couvrent pas un tour
 *  de plus sur place et le chemin (`cheminVers`, `joursANourrir`, `aCourtDeVivres`) ; `undefined` sinon, et quand ce lieu est de ceux
 *  qu'elle a `quittes` ce tour-ci. PUR. MyEdO/game#7616 */
function releveDesVivres(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depart: IdDeLieu, chemins: CheminsDuRelais): IdDeLieu | undefined {
  const preparation = s.profilsDeCompagnie[compagnieParId(s, id)!.pilotage!.profil]?.ordres?.preparation;
  if (!preparation?.includes('vivres') || ravitaille(s, id, depart) || nourrieAuLieu(s, id, garanti(placeById(s.worldMap!, depart), depart, 'lieu de la compagnie'))) return undefined;
  const etape = relais(s, id, depart, chemins);
  if (etape === undefined || chemins.quittes.includes(etape)) return undefined;
  const membres = membresDebout(s, id);
  const jours = joursANourrir(s, membres, cheminVers(s, id, depart, etape, undefined)) + (vivresAssuresParmi(membres) ? 0 : joursDuTour(s));
  return aCourtDeVivres(membres, jours, s.catalogue).length ? etape : undefined;
}

/** Les buts qu'une bande de l'IA ne sert que chez elle, sous `ReglageDuTour.depuisLeCamp`. Valeur maison. MyEdO/game#7875 */
const BUTS_DU_CAMP: readonly ButDeCampagne[] = ['commercer', 'servir', 'sevir', 'replier'];

/** L'ordre que l'IA donne à la compagnie `id` sous son profil, et son motif : une compagnie franche libre (`estLibre`) et non vaincue tient ; au service d'un joueur (`Compagnie.sert`) et non vaincue, le sien, où elle se tient avec lui, sinon marcher vers lui, sans motif (MyEdO/game#7860) ; sans `ordres`, hors carte ou sans membre
 *  debout (`aUnMembreDebout`), ou cachée (`Compagnie.cachee`), tenir, sans motif ; retenue au travail (`retenueAuTravail`) sans être vaincue,
 *  travailler, sans motif ; sinon chaque lieu candidat d'un but (`CANDIDATS`) atteint par les routes ouvertes (`distancesDepuis`) vaut
 *  `poids × valeur ÷ (1 + km ÷ portee)`, sa valeur celle du but à ce lieu (`VALEURS`), et la plus grande utilité
 *  positive, égalité par l'ordre des buts (`BUTS_DE_CAMPAGNE`) puis par id du lieu, est son motif : marcher par la
 *  route du premier pas vers son lieu, à l'allure du profil (`ordres.heuresParJour`), ou, sur ce lieu même, guetter (`guetATenir`) au motif `detrousser` et tenir à tout autre ; sans
 *  utilité positive, tenir, sans motif. Ses membres debout sous `⌈effectif × ordres.seuilDeRepli⌉`, ou à membres à
 *  refaire (`aRefaire`, `membresARefaire`), les poids sont `{ replier: 1 }`, et ses buts (`ordres.buts`) seulement sans
 *  refuge atteint ; d'un camp, la première, sans membre à refaire, sort d'abord fouiller à son poids d'`explorer` là où nul hostile ne se voit (MyEdO/game#7875). Vaincue à son lieu (`Compagnie.vaincue`), valeur maison du tour, plan § 3.13 étendu au lieu : son lieu
 *  sort de ses candidats, et elle se replie vers un refuge (`replier`), sinon vers l'abri le plus proche que ne tient pas
 *  un hostile (`tenuParUnHostile`), égalité par id, motif `replier`, sinon selon ses buts. Hors repli, elle n'entre dans aucun lieu dont la garde la surpasse sous
 *  `ordres.rapportMin`, et ses buts sont
 *  d'abord ceux des conduites de ses objectifs en cours (`objectifsEnCours`), d'auteur, `chasser` au lieu de leur recherché (`lieuxDeLaCible`), ou dérivée de leur Condition
 *  (`conduiteDuQuand`), au poids 1 chacun, les candidats d'un but restreints aux lieux que visent ses objectifs de ce but,
 *  si chacun en vise, ceux que visent ses objectifs au but `defendre` candidats de ce but sans place ni menace
 *  (`CANDIDATS`) ; sans motif de leur part, ceux de son profil
 *  (`ordres.buts`) ; sans motif d'eux non plus, le dernier `recours` de `defendre` à son poids de profil, ses places sans
 *  menace comprises (`CANDIDATS`). Un repli n'entre dans aucun lieu
 *  à compagnie hostile (`forcesHostiles`), de compagnie ou de garde, ni en chemin ni au bout ; le mode du premier pas est celui de `modeDeLIA`. Le
 *  motif gardé de la compagnie (`Compagnie.pilotage.motif`) entre au choix comme le candidat déjà choisi : à poids positif,
 *  sa cible encore candidate de son but et autre que son lieu, il est son motif. Son expédition visitée
 *  (`Compagnie.pilotage.expedition`) la replie comme une vaincue, son site sorti de ses candidats. L'équipe attachée à une ville (`attacheDeLEquipe`) n'a de candidats que là. Levée pour un grief au
 *  motif actif (`lieuxDuGrief`), ses candidats de `chasser` et de `conquerir` ne sont que les lieux qu'il vise ; sans
 *  motif actif, elle rentre : repliée comme une vaincue, son lieu gardé, et sans repli ni abri, tenir. Tenir
 *  devient travailler, s'il est recevable (`refusDOrdonner`), pour une compagnie au travail ou sans le sou (`sansLeSou`),
 *  hors une compagnie sans travail que son motif `commercer`, `servir` ou `sevir` tient à son lieu. Sous un
 *  `ordres.rapportMin`, un lieu où son rapport de forces (`rapportDeForces`) est moindre sort de ses candidats de
 *  `chasser` et de `conquerir` (MyEdO/game#7566), sauf, à `conquerir`, une place qu'elle affamerait (`pourraitAffamer`). Devant une place, elle fait ce que veut son siège
 *  (`conduiteDuSiege`) : levé, elle part comme une vaincue ; prise dans la place, elle sort si elle le peut (`peutSortir`) (MyEdO/game#7708) ; qui attend y cherche un complice. Sans autre motif, elle fait repérer la voisine la moins forte de celles que son
 *  `rapportMin` lui interdit (MyEdO/game#7710). À court de vivres pour son chemin, elle travaille à son
 *  lieu pour les payer, ou son premier pas est celui de son ravitaillement (`ravitaillement`), ou, tenue à son lieu, celui de la relève de ses vivres (`releveDesVivres`), hors des
 *  lieux `quittes` ce tour-ci, son motif gardé. D'un camp (`campDe`), ses candidats sont lui et les lieux à sa portée où l'on sort (`lieuxAPortee`, `BUTS_DU_CAMP`), et elle y sort d'un trait. Aucun dé.
 *  PUR. MyEdO/game#5956, MyEdO/game#5959, MyEdO/game#6081, MyEdO/game#6112, MyEdO/game#7013, MyEdO/game#7014,
 *  MyEdO/game#6501, MyEdO/game#7020, MyEdO/game#7113, MyEdO/game#7129, MyEdO/game#7147, MyEdO/game#7216, MyEdO/game#7224 */
export function ordreDeLIA(monde: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, quittes: readonly IdDeLieu[] = []): { ordre: OrdreDeCampagne; motif?: MotifDeLIA } {
  const s = mondeVuPar(monde, id);
  const c = compagnieParId(s, id);
  const profil = c?.pilotage ? s.profilsDeCompagnie[c.pilotage.profil] : undefined;
  const ordres = profil?.ordres;
  const depart = c?.position?.lieu;
  if (depart === undefined || c!.cachee || !aUnMembreDebout(s, id)) return { ordre: TENIR };
  /** Travailler, si l'ordre est recevable (`refusDOrdonner`) ; sinon tenir. */
  const auTravail = (motif?: MotifDeLIA): { ordre: OrdreDeCampagne; motif?: MotifDeLIA } =>
    ({ ordre: refusDOrdonner(s, id, TRAVAILLER) === null ? TRAVAILLER : TENIR, ...(motif ? { motif } : {}) });
  /** Tenir au motif `motif` : au travail, ou sans le sou (`sansLeSou`), travailler (`auTravail`), hors d'une compagnie
   *  sans travail que son motif `commercer`, `servir` ou `sevir` retient à son lieu ce tour-ci. MyEdO/game#7147 */
  const tenir = (motif?: MotifDeLIA): { ordre: OrdreDeCampagne; motif?: MotifDeLIA } => {
    const affaire = !c!.travail && motif?.cible.lieu === depart && (motif.but === 'commercer' || motif.but === 'servir' || motif.but === 'sevir');
    return (c!.travail || sansLeSou(s, id)) && !affaire ? auTravail(motif) : { ordre: TENIR, ...(motif ? { motif } : {}) };
  };
  if (!c!.vaincue && retenueAuTravail(s, id)) return auTravail();
  if (!ordres || (estLibre(c!) && !c!.vaincue)) return tenir();
  const suit = c!.sert !== undefined && !c!.vaincue;
  const siege = c!.vaincue || suit ? undefined : conduiteDuSiege(s, c!, ordres.rapportMin ?? 0);
  const leve = siege === 'lever';
  if (siege === 'assaillir' || (!suit && peutSortir(s, c!))) return { ordre: ASSAILLIR, ...(c!.pilotage!.motif ? { motif: c!.pilotage!.motif } : {}) };
  if (siege === 'tenir') return { ordre: refusDOrdonner(s, id, { verbe: 'infiltrer', lieu: depart }) === null ? { verbe: 'infiltrer', lieu: depart } : TENIR, ...(c!.pilotage!.motif ? { motif: c!.pilotage!.motif } : {}) };
  const part = c!.vaincue || leve;
  const expedition = c!.pilotage!.expedition;
  const visitee = expedition?.visitee === true;
  const aPied = vitesseAPied(s, { compagnie: id });
  const ouvertes = routesOuvertes(s, id, aPied);
  const arcsLus = new Map<IdDeLieu, ReturnType<typeof arcsDesRoutes>>();
  const arcs = (l: IdDeLieu) => {
    const lus = arcsLus.get(l) ?? arcsDesRoutes(ouvertes(l), l, (r) => r.km);
    arcsLus.set(l, lus);
    return lus;
  };
  const attache = attacheDeLEquipe(s, c!);
  const villes = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(s.worldMap, l) };
  const portee = campDe(s, c!) === undefined ? undefined : new Set([depart, ...lieuxAPortee(s, c!, conditionCtxDe(s, id)).filter(seParcourt).map((p) => p.id)]);
  const chemins = (evites?: ReadonlySet<IdDeLieu>) => {
    const { distance, premierPas } = distancesDepuis(depart, arcs, evites);
    return { distance, premierPas, lieux: [...distance.keys()].filter((l) => (portee?.has(l) ?? true) && !(part && l === depart) && !(visitee && l === expedition!.site) && (attache === undefined || memeVille(villes, attache, l))).sort() };
  };
  type Chemins = ReturnType<typeof chemins>;
  const marcher = (pas: MapRoute, vers: IdDeLieu): OrdreDeCampagne => (portee ? { verbe: 'sortir', lieu: vers }
    : { verbe: 'deplacer', route: pas.id, vers: { lieu: otherEnd(pas, depart) }, mode: modeDeLIA(s, id, pas, depart, ordres.heuresParJour, aPied), ...(ordres.heuresParJour === undefined ? {} : { heuresParJour: ordres.heuresParJour }) });
  if (c!.sert !== undefined && suit) {
    const ou = monde.tourDeCampagne?.trajets[c!.sert]?.vers.lieu ?? compagnieParId(monde, c!.sert)?.position?.lieu;
    const sien = ou === depart ? monde.tourDeCampagne?.ordres[c!.sert] : undefined;
    const vers = sien?.verbe === 'deplacer' ? sien.vers.lieu : ou;
    const pas = vers === undefined ? undefined : chemins().premierPas.get(vers);
    if (vers !== undefined && pas) return { ordre: marcher(pas, vers) };
    return { ordre: sien && !['deplacer', 'travailler', 'rejoindre', ...APPROCHES].includes(sien.verbe) && refusDOrdonner(s, id, sien) === null ? sien : TENIR };
  }
  const forces = forcesHostiles(monde, c!);
  const affamable = (l: IdDeLieu) => pourraitAffamer(s, c!, l, forces.gardes.get(l) ?? 0, (forces.compagnies.get(l) ?? 0) + (forces.gardes.get(l) ?? 0));
  const garde = c!.pilotage!.motif;
  const vises = lieuxDuGrief(monde, c!);
  const rentre = c!.pilotage!.grief !== undefined && vises === undefined;
  const conduites = objectifsEnCours(s, { compagnie: id }).flatMap(({ objectif, conduite }) => {
    const cible = lieuxDeLaCible(s, objectif);
    const d: { but: ButDeCampagne; lieux?: IdDeLieu[] } | undefined = conduite ? { but: conduite.but, ...(conduite.lieu ? { lieux: [conduite.lieu.id] } : {}) }
      : cible ? { but: 'chasser', lieux: cible } : conduiteDuQuand(s, id, objectif.quand);
    return d ? [d] : [];
  });
  const butsDesObjectifs = tableTotale(conduites.map(({ but }) => but), () => 1);
  /** Les lieux que visent les objectifs en cours au but `but` : l'union de leurs `lieux` ; `undefined` sans objectif de ce
   *  but, ou si l'un n'en vise aucun. */
  const visesDesObjectifs = (but: ButDeCampagne): IdDeLieu[] | undefined => {
    const lieux = conduites.filter((d) => d.but === but).map((d) => d.lieux);
    return lieux.length > 0 && lieux.every((l) => l !== undefined) ? lieux.flat() : undefined;
  };
  const tenus = conduites.flatMap((d) => (d.but === 'defendre' ? d.lieux ?? [] : []));
  type Visees = (but: ButDeCampagne) => readonly IdDeLieu[] | undefined;
  const candidats = (but: ButDeCampagne, lieux: readonly IdDeLieu[], visees: Visees, recours: boolean): IdDeLieu[] => {
    const restreints = [vises && (but === 'chasser' || but === 'conquerir') ? vises : undefined, visees(but), portee && BUTS_DU_CAMP.includes(but) ? [depart] : undefined].filter((v) => v !== undefined);
    const lus = CANDIDATS[but](s, c!, lieux.filter((l) => restreints.every((v) => v.includes(l))), forces, recours, tenus);
    return ordres.rapportMin === undefined || (but !== 'chasser' && but !== 'conquerir') ? lus
      : lus.filter((l) => rapportDeForces(s, c!, forces, l) >= ordres.rapportMin! || (but === 'conquerir' && affamable(l)));
  };
  const choisir = ({ distance, lieux }: Chemins, buts: Partial<Record<ButDeCampagne, number>>, visees: Visees = () => undefined, recours = false) => {
    if (garde && (buts[garde.but] ?? 0) > 0 && garde.cible.lieu !== depart && candidats(garde.but, lieux, visees, recours).includes(garde.cible.lieu)) return { motif: garde };
    let meilleur: { utilite: number; motif: MotifDeLIA } | undefined;
    for (const but of BUTS_DE_CAMPAGNE) {
      const poids = buts[but] ?? 0;
      if (poids <= 0) continue;
      for (const lieu of candidats(but, lieux, visees, recours)) {
        const utilite = poids * VALEURS[but](s, c!, forces, lieu) / (1 + distance.get(lieu)! / ordres.portee);
        if (utilite > (meilleur?.utilite ?? 0)) meilleur = { utilite, motif: { but, cible: { lieu } } };
      }
    }
    return meilleur;
  };
  const abri = ({ distance, lieux }: Chemins): { motif: MotifDeLIA } | undefined => {
    const [lieu] = lieux.filter((l) => !tenuParUnHostile(s, c!.faction, l)).sort((a, b) => distance.get(a)! - distance.get(b)!);
    return lieu === undefined ? undefined : { motif: { but: 'replier', cible: { lieu } } };
  };
  const debout = hommesDebout(s, id);
  const sousLeSeuil = ordres.seuilDeRepli !== undefined && debout < Math.ceil(profil!.effectif * ordres.seuilDeRepli);
  const aRefaire = membresARefaire(s, id).length > 0;
  const aLAbri = chemins(new Set([...forces.compagnies.keys(), ...forces.gardes.keys()]));
  const partout = chemins(new Set([...forces.gardes.keys()].filter((l) => rapportDeForces(s, c!, forces, l) < (ordres.rapportMin ?? 0) && !affamable(l))));
  const glane = sousLeSeuil && portee && !part && !aRefaire && !visitee && !rentre ? choisir(aLAbri, { explorer: ordres.buts.explorer }) : undefined;
  const repli = glane ?? (sousLeSeuil || part || aRefaire || visitee || rentre ? choisir(aLAbri, { replier: 1 }) : undefined) ?? (part || rentre ? abri(aLAbri) : undefined);
  if (!repli && rentre) return tenir();
  const [meilleur, par] = repli ? [repli, aLAbri]
    : [choisir(partout, butsDesObjectifs, visesDesObjectifs) ?? choisir(partout, ordres.buts) ?? choisir(partout, { defendre: ordres.buts.defendre }, undefined, true), partout];
  if (!meilleur && comblerait(s, c!)) return { ordre: REJOINDRE };
  if (!meilleur) {
    const trop = (ordres.buts.chasser ?? 0) + (ordres.buts.conquerir ?? 0) > 0 && !c!.travail && !sansLeSou(s, id) ? [...new Set(ouvertes(depart).map((r) => otherEnd(r, depart)))]
      .filter((l) => forces.gardes.has(l) && refusDOrdonner(s, id, { verbe: 'reperer', lieu: l }) === null) : [];
    const [visee] = trop.sort((a, b) => rapportDeForces(s, c!, forces, b) - rapportDeForces(s, c!, forces, a));
    return visee === undefined ? tenir() : { ordre: { verbe: 'reperer', lieu: visee } };
  }
  const { motif } = meilleur;
  const chemin = { ...par, quittes };
  const proie = motif.but === 'chasser' ? proieDuGrief(s, c!, motif.cible.lieu) : undefined;
  if (proie) return { ordre: proie, motif };
  const vivres = motif.cible.lieu === depart ? releveDesVivres(s, id, depart, chemin) : ravitaillement(s, id, depart, motif, chemin);
  if (vivres === depart) return { ordre: TRAVAILLER, motif };
  const vers = portee ? motif.cible.lieu : vivres ?? motif.cible.lieu;
  const pas = par.premierPas.get(vers);
  if (!pas && motif.but === 'detrousser') return { ordre: garanti(guetATenir(s, c!), id, 'guet à tenir'), motif };
  if (!pas) return motif.but === 'defendre' && comblerait(s, c!) ? { ordre: REJOINDRE, motif } : tenir(motif);
  return { ordre: marcher(pas, vers), motif };
}

/** L'ordre de pister la compagnie qui se tient au lieu `lieu` et à qui la faction de la compagnie `c` réclame un objet (`reclame`) ;
 *  `undefined` : aucune, ou l'ordre ne se donne pas. Valeur maison. PUR. MyEdO/game#7875 */
function proieDuGrief(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie, lieu: IdDeLieu): OrdreDeCampagne | undefined {
  const { faction } = c;
  if (!s.reglageDuTour?.pistage || faction === undefined) return undefined;
  const [regard, reclamee] = [regardDe(s, c), reclame(s)];
  return s.compagnies.filter((x) => regard(x).vue && x.position?.lieu === lieu && reclamee(faction, x.id))
    .map((x): OrdreDeCampagne => ({ verbe: 'pister', proie: x.id })).find((o) => refusDOrdonner(s, c.id, o) === null);
}

const memeLieu = (a: RefDeLieu, b: RefDeLieu): boolean => cleDuNoeud(a) === cleDuNoeud(b);

/** Les deux camps des compagnies `presentes`, dans leur ordre, parmi celles qui se battent avec une autre (`battent`,
 *  `seBattent` lié à l'endroit) : au premier, la première et chaque suivante qui ne se bat avec aucune du premier ; au
 *  second, chaque suivante qui se bat avec toutes celles du premier et avec aucune du second ; celle que ni l'un ni l'autre n'admet attend une rencontre suivante (N camps,
 *  MyEdO/game#5210). La compagnie du groupe passe la première, puis celles que tient un siège (`estTenueParUnSiege`), avant
 *  les autres (MyEdO/game#5221, plan du lot B § « Choix de G2 » ; MyEdO/game#6358). `null` quand le second est vide. Partage d'un lieu et
 *  d'une route. Puis chaque présente restée hors des deux camps entre à la fin de celui qui la rallie (`seRallie`) contre
 *  l'autre, l'un et l'autre tels que les a formés le partage. PUR. MyEdO/game#6081 ; MyEdO/game#7129 ; MyEdO/game#7191 */
function campsDe(s: Jeu, presentes: readonly Compagnie[], battent: (a: Compagnie, b: Compagnie) => boolean): Extract<RencontreDuTour, { camps: unknown }>['camps'] | null {
  const combattantes = presentes.filter((c) => presentes.some((d) => battent(c, d)));
  const passage = (c: Compagnie): number => (c.id === s.compagnieDuGroupe ? 0 : estTenueParUnSiege(s, c.id) ? 1 : 2);
  const premier: Compagnie[] = [];
  const second: Compagnie[] = [];
  for (const c of [...combattantes].sort((a, b) => passage(a) - passage(b))) {
    if (!premier.some((d) => battent(c, d))) premier.push(c);
    else if (premier.every((d) => battent(c, d)) && !second.some((d) => battent(c, d))) second.push(c);
  }
  if (!second.length) return null;
  const rallie = seRallie(s, battent);
  const [p, q] = [premier.map((c) => c.id), second.map((c) => c.id)];
  for (const c of presentes.filter((x) => !p.includes(x.id) && !q.includes(x.id))) (rallie(c, premier, second) ? p : rallie(c, second, premier) ? q : undefined)?.push(c.id);
  return [p, q];
}

/** La compagnie `x` se rallie-t-elle au camp `camp` contre le camp `autre` : aucun siège ne la tient
 *  (`estTenueParUnSiege`), elle tient pour alliée (`estAllieDe`, dans son seul sens) une compagnie
 *  de `camp` et d'aucune de `autre`, et elle ne se bat (`battent`) avec aucune de `camp`. Valeur maison du tour.
 *  Lustria 18 l.13, l.17 ; MyEdO/game#7129 */
function seRallie(s: Jeu & Partial<CatalogueDeLaPartie>, battent: (a: Compagnie, b: Compagnie) => boolean): (x: Compagnie, camp: readonly Compagnie[], autre: readonly Compagnie[]) => boolean {
  const relations = relationsDe(s);
  const alliee = (x: Compagnie, d: Compagnie) => estAllieDe(relations, x, d);
  return (x, camp, autre) => !estTenueParUnSiege(s, x.id)
    && camp.some((d) => alliee(x, d)) && !autre.some((d) => alliee(x, d)) && !camp.some((d) => battent(x, d));
}

/** Les rencontres de lieu du monde `s`, lieu par lieu dans l'ordre de `worldMap.places` : les compagnies présentes en
 *  lice (`enLice`), et la garde du lieu (`gardeDuLieu`), partagées en deux camps (`campsDe`) de celles qui s'y battent
 *  (`seBattent`) ; à une place assiégée, celles du siège (`rencontreDuSiege`). PUR. MyEdO/game#7191 ; MyEdO/game#7672 */
export function rencontresDuMonde(s: Jeu & Partial<CatalogueDeLaPartie>): Omit<Extract<RencontreDuTour, { camps: unknown; lieu: RefDeLieu }>, 'fait'>[] {
  const battent = seBattent(s);
  return (s.worldMap?.places ?? []).flatMap((p) => {
    const presentes = s.compagnies.filter((c) => c.position?.lieu === p.id && enLice(s, c));
    if (!presentes.length) return [];
    const auLieu = (a: Compagnie, b: Compagnie) => battent(a, b, { lieu: p.id });
    const siege = placeAssiegee(s, p.id);
    if (siege) return rencontreDuSiege(s, siege, presentes, auLieu);
    const garde = gardeDuLieu(s, p.id);
    const camps = campsDe(s, garde ? [...presentes, garde] : presentes, auLieu);
    return camps ? [{ lieu: { lieu: p.id }, camps }] : [];
  });
}

/** Les compagnies `a` et `b` se parlent-elles au lieu `lieu` du monde `s` : elles ne s'y battent pas (`seBattent`), et ne
 *  se tiennent ni pour rivales, ni pour hostiles, ni pour ennemies en guerre (`cranEntre`). Valeur maison du tour. PUR. MyEdO/game#7128 */
export function seParlent(s: Jeu & Partial<CatalogueDeLaPartie>): (a: Compagnie, b: Compagnie, lieu: IdDeLieu) => boolean {
  const battent = seBattent(s);
  const relations = relationsDe(s);
  const fermes: readonly Attitude[] = ['rival', 'hostile', 'guerre'];
  return (a, b, lieu) => !battent(a, b, { lieu }) && !fermes.includes(cranEntre(relations, a, b));
}

/** La rencontre de ce tour à la place assiégée `p`, où se tiennent les compagnies `presentes` : l'assaut du camp dont une compagnie l'a ordonné (`ASSAILLIR`), sans
 *  les camps rivaux ; sinon, en rase campagne (`RencontreDuTour.rase`), la sortie d'une compagnie enfermée qui l'a ordonnée, ou les secours arrivés ce tour (fait `arrivee`), que la
 *  garde rejoint si son camp vaut les assiégeants (`hommesDeLaPlace`) ; sinon les seuls camps rivaux, qui se disputent la place. PUR. AA 04 l.319-321 ; EER 071 l.13-19 */
function rencontreDuSiege(s: Jeu, p: PlaceAssiegee, presentes: readonly Compagnie[], battent: (a: Compagnie, b: Compagnie) => boolean): Omit<Extract<RencontreDuTour, { camps: unknown; lieu: RefDeLieu }>, 'fait'>[] {
  const { ordres, numero } = s.tourDeCampagne!;
  const lieu = { lieu: p.lieu };
  const assaille = (c: Compagnie) => ordres[c.id]?.verbe === 'assaillir';
  const assiegeantes = p.camps.flat();
  const assaut = p.camps.find((camp) => camp.some(assaille));
  if (assaut) return [{ lieu, camps: garanti(campsDe(s, [...presentes.filter((c) => assaut.includes(c) || !assiegeantes.includes(c)), p.garde], battent), p.lieu, 'camps de l’assaut') }];
  const arrivee = (c: Compagnie) => s.faitsDuTour.some(({ fait }) => fait.genre === 'arrivee' && fait.numero === numero && fait.compagnie.id === c.id);
  const enCampagne = p.defenseurs.some((c) => assaille(c) || arrivee(c));
  const camps = enCampagne ? campsDe(s, hommesDeLaPlace(s, p) >= hommesDuCamp(s, assiegeantes) ? [...presentes, p.garde] : presentes, battent)
    : campsDe(s, presentes.filter((c) => !p.defenseurs.includes(c)), battent);
  return camps ? [{ lieu, rase: true, camps }] : [];
}

/** Les bras de fer du monde `s` à son tour, lieu par lieu dans l'ordre de `worldMap.places` : à un lieu en ville
 *  (`enVille`), les compagnies présentes en lice (`enLice`) partagées en deux camps (`campsDe`) de celles dont le cran
 *  (`cranEntre`) est `rival` ou `hostile` et qui ne s'y battent pas (`seBattent`), quand une compagnie d'un camp y est
 *  arrivée au tour (fait `arrivee` à son numéro, `EtatDeJeu.faitsDuTour`). Le camp qui l'initie en premier : celui qui a
 *  un arrivant, et quand les deux en ont, celui qui compte le plus de membres debout (`membresDebout`), le premier de
 *  `campsDe` à égalité. Aucun dans une ville attaquée (`unionDesVilles`) ni un camp en trêve (`enTreve`). Valeur maison. PUR. DSLF 060 l.49 ; Lustria 18 l.25 ; MyEdO/game#7191 */
function brasDeFerDuMonde(s: Jeu & Partial<CatalogueDeLaPartie>): { lieu: IdDeLieu; camps: readonly [readonly IdDeCompagnie[], readonly IdDeCompagnie[]] }[] {
  const cat = catalogueDu(s);
  const relations = relationsDe(s);
  const battent = seBattent(s);
  const { numero } = s.tourDeCampagne!;
  const arrivees = s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'arrivee' && fait.numero === numero ? [fait] : []));
  const crans: readonly Attitude[] = ['rival', 'hostile'];
  const union = unionDesVilles(s, (c) => enLice(s, c));
  return (s.worldMap?.places ?? []).flatMap((p) => {
    if (!enVille(s.worldMap, { lieu: p.id }, cat) || enTreve(s, p.id) || union(p.id)) return [];
    const opposees = (a: Compagnie, b: Compagnie): boolean =>
      crans.includes(cranEntre(relations, a, b)) && !battent(a, b, { lieu: p.id });
    const camps = campsDe(s, s.compagnies.filter((c) => c.position?.lieu === p.id && enLice(s, c)), opposees);
    if (!camps) return [];
    const arrive = camps.map((camp) => camp.some((id) => arrivees.some((f) => f.compagnie.id === id && f.lieu.id === p.id)));
    if (!arrive[0] && !arrive[1]) return [];
    const [debout0, debout1] = camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));
    const secondInitie = arrive[0] && arrive[1] ? debout1 > debout0 : arrive[1];
    return [{ lieu: p.id, camps: secondInitie ? [camps[1], camps[0]] : camps }];
  });
}

/** La part de sa route que le trajet `tr` a faite depuis `depuis` à la minute `t`. PUR. */
const partFaite = (tr: MarcheDuTour, t: number): number =>
  1 - (heuresMarchees(tr.arrivee - tr.depart, tr.H) - heuresMarchees(t - tr.depart, tr.H)) / tr.heures;

/** La première minute où le trajet `tr` a passé `seuil` de ses `total` parts de route (`partFaite`), de la minute de marche de
 *  ce seuil (`minuteDeMarche`) ; `null` s'il ne le passe pas avant son arrivée. PUR. */
function minuteDuSeuil(tr: MarcheDuTour, seuil: number, total: number): number | null {
  let m = tr.depart + minuteDeMarche((seuil / total) * tr.heures, tr.H);
  while (m < tr.arrivee && !seuilPasse(seuil, partFaite(tr, m) * total)) m++;
  return m < tr.arrivee ? m : null;
}

/** La minute où les trajets `a` et `b`, sur la même route en sens inverse (lieux de départ distincts, l'établissement
 *  ignoré), se croisent avant la fin du tour `fin` : la première minute après celle d'où tous deux restent à confronter
 *  (`aConfronterDepuis`, la plus tardive des deux), au plus `fin` et avant chacune des deux arrivées, où leurs parts
 *  faites (`partFaite`) font la route entière ; `null` sans croisement à confronter. PUR. */
function croisement(a: TrajetDuTour, b: TrajetDuTour, fin: number): number | null {
  if (a.route !== b.route || a.depuis.lieu === b.depuis.lieu) return null;
  const croises = (t: number) => partFaite(a, t) + partFaite(b, t) >= 1 - 1e-9;
  let [bas, haut] = [Math.max(a.aConfronterDepuis, b.aConfronterDepuis), Math.min(fin, a.arrivee - 1, b.arrivee - 1)];
  if (haut <= bas || croises(bas) || !croises(haut)) return null;
  while (haut - bas > 1) {
    const milieu = Math.floor((bas + haut) / 2);
    if (croises(milieu)) haut = milieu;
    else bas = milieu;
  }
  return haut;
}

/** La fin du tour de `s` : son début et la durée du réglage (`dureeDuTour`) au catalogue de la partie. */
const finDuTour = (s: Jeu & Partial<CatalogueDeLaPartie>): number => s.tourDeCampagne!.debut + dureeDuTour(s.reglageDuTour!, catalogueDu(s));

/** Les tranches à pied (`TrajetDuTour.mode`) non jugées (rang au moins `tranchesJugees`) du trajet de la compagnie `id`
 *  au tour de `s` qui finissent dans ]`debut`, `fin`] ; aucune sans trajet. PUR. */
function tranchesAJuger(s: Jeu, id: IdDeCompagnie, debut: number, fin: number): TrancheDeMarche[] {
  const tr = s.tourDeCampagne!.trajets[id];
  if (tr?.mode !== 'pied') return [];
  return tranchesFinissantEntre(tr, debut, fin).filter((x) => x.rang >= tr.tranchesJugees);
}

/** La fatigue de marche du trajet de la compagnie `id` : chaque tranche non jugée qui finit dans la fenêtre du tour et au
 *  plus tard à `gameTime` (`tranchesAJuger`) se juge dans l'ordre, aux seuils du groupe (`travelFlow.ts`) : des heures qui
 *  atteignent la base (`baseHoursPerDay`) donnent à chaque membre qui marche (`marcheursDe`), la Fatigue d'Encombrement
 *  (`applyTravelFatigue`), écrite en faits d'État ; des heures qui la passent lui font passer le Test de marche forcée,
 *  étape `marche-forcee` jouée par la porte des jets (`openSequence`), au cœur de sa règle. Le trajet porte ensuite `tranchesJugees` au rang
 *  suivant la dernière jugée : idempotent. LDB 61 l.35-48 ; LDB 51 l.195 ; CRB 085 l.51 ; plan § 3.17 */
function jugerLaMarche(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const tranches = tranchesAJuger(s, id, s.tourDeCampagne!.debut, Math.min(finDuTour(s), s.gameTime));
  if (!tranches.length) return;
  const base = baseHoursPerDay(s.worldMap);
  for (const { heures } of tranches) {
    const { catalogue } = get();
    const membres = marcheursDe(get(), { compagnie: id });
    if (heures >= base - 1e-9) {
      const fatigue = membres.flatMap((h) => applyTravelFatigue(h, catalogue));
      set(touchActors(get(), membres.map((h) => h.id)));
      if (fatigue.length) get().ecrireAuJournal(fatigue);
    }
    if (heures <= base + 1e-9 || !entreeOfferteDe('regles', 'temps-de-voyage', catalogue)) continue;
    const etapes = membres.flatMap((h) => etapeDeMarcheForcee(h, tempsSubiPar(get(), h.id), catalogue) ?? []);
    openSequence(get, set, { title: testDeRegle('temps-de-voyage', 'marche-forcee', catalogue).label, purpose: 'test', steps: nightBands(etapes) });
  }
  const tranchesJugees = tranches[tranches.length - 1].rang + 1;
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { ...tour.trajets[id]!, tranchesJugees } } }));
}

/** Les minutes des croisements à confronter (`croisement`) au tour de `s` entre les compagnies `ids` en lice
 *  (`enLice`) et en marche, qui se battent deux à deux sur la route (`seBattent`). PUR. plan § 3.13 ; MyEdO/game#7191 */
function croisementsEntre(s: Jeu, ids: readonly IdDeCompagnie[]): number[] {
  const { trajets } = s.tourDeCampagne!;
  const fin = finDuTour(s);
  const battent = seBattent(s);
  const enMarche = ids.flatMap((id) => {
    const [c, tr] = [compagnieParId(s, id), trajets[id]];
    return c && tr && enLice(s, c) ? [{ c, tr }] : [];
  });
  return enMarche.flatMap((a, i) => enMarche.slice(i + 1).flatMap((b) => {
    const m = battent(a.c, b.c, { route: a.tr.route }) ? croisement(a.tr, b.tr, fin) : null;
    return m === null ? [] : [m];
  }));
}

/** Les embuscades du tour de `s` pour une compagnie à l'ordre `guet` : chaque proie que les marches `marches` mènent sur la route guettée, ou au lieu guetté par leur dernière route, et
 *  la minute de ce tour où elle en passe le milieu (`minuteDuSeuil`), sauf quand sa dernière rencontre (`aConfronterDepuis`) l'y a laissée, dans l'ordre de ces minutes. Une proie est une compagnie en
 *  lice (`enLice`) d'une autre faction, que la bande `bande` ne tient pas pour alliée (`estAllieDe`) et qui ne la surpasse pas
 *  en membres debout, l'une des deux au moins hors d'un siège (`estTenueParUnSiege`). Valeurs maison du tour. PUR.
 *  DSLF 099 l.7 ; MyEdO/game#7467 */
function proiesDe(s: Jeu & Partial<CatalogueDeLaPartie>, bande: Compagnie, guet: Guet, marches: Readonly<Record<IdDeCompagnie, MarcheDuTour | undefined>>): { proie: IdDeCompagnie; minute: number }[] {
  const { debut } = s.tourDeCampagne!;
  const relations = relationsDe(s);
  const force = membresDebout(s, bande.id).length;
  return s.compagnies.flatMap((c) => {
    const tr = marches[c.id];
    if (!tr || !('lieu' in guet ? tr.vers.lieu === guet.lieu && !tr.piste : tr.route === guet.route) || c.id === bande.id || !enLice(s, c) || membresDebout(s, c.id).length > force) return [];
    if (procedureDeLaVoie(premiereVoie(tr.mode, relations.cat), relations.cat) === 'fleuve') return [];
    if ((bande.faction !== undefined && bande.faction === c.faction) || estAllieDe(relations, bande, c)) return [];
    if (estTenueParUnSiege(s, bande.id) && estTenueParUnSiege(s, c.id)) return [];
    if (partFaite(tr, tr.aConfronterDepuis) + 2 / (60 * tr.heures) >= 1 / 2) return [];
    const minute = minuteDuSeuil(tr, 1, 2);
    return minute === null || minute <= debut || minute > finDuTour(s) ? [] : [{ proie: c.id, minute }];
  }).sort((a, b) => a.minute - b.minute);
}

/** Les embuscades du tour de `s` (`proiesDe`) que tend chaque compagnie en lice (`enLice`) à l'ordre `embusquer`, dans
 *  l'ordre de leurs minutes. PUR. DSLF 099 l.7 ; MyEdO/game#7467 */
function embuscadesDuTour(s: Jeu): { bande: IdDeCompagnie; proie: IdDeCompagnie; minute: number }[] {
  return s.compagnies.flatMap((c) => {
    const ordre = s.tourDeCampagne!.ordres[c.id];
    return ordre?.verbe === 'embusquer' && enLice(s, c) ? proiesDe(s, c, ordre, s.tourDeCampagne!.trajets).map((p) => ({ bande: c.id, ...p })) : [];
  }).sort((a, b) => a.minute - b.minute);
}

/** La minute où le trajet de la compagnie `id` au tour de `s` passe le seuil de sa prochaine Étape (`seuilDEtape`) : la
 *  première où ses km faits le passent (`minuteDuSeuil`) ; aucune sans
 *  Étape à venir avant son arrivée. PUR. EDOC 08 l.9 ; MyEdO/game#7127 */
function minuteDeLEtapeSuivante(s: Jeu, id: IdDeCompagnie): number[] {
  const tr = s.tourDeCampagne!.trajets[id];
  const trajet = trajetDEtape(s, { compagnie: id });
  const ouvertes = trajet?.etapesOuvertes ?? 0;
  if (!tr || !trajet || trajet.etapes === undefined || ouvertes === 0 || ouvertes >= trajet.etapes) return [];
  const minute = minuteDuSeuil(tr, seuilDEtape(trajet, ouvertes), trajet.km);
  return minute === null ? [] : [minute];
}

/** La minute du prochain pas du tour de `s` : la plus proche fin de tranche à pied non jugée (`tranchesAJuger`),
 *  arrivée d'un trajet, croisement à confronter (`croisementsEntre`), embuscade (`embuscadesDuTour`) ou seuil d'Étape (`minuteDeLEtapeSuivante`)
 *  strictement après `gameTime`, toutes compagnies confondues, sinon la fin du tour. PUR. plan § 3.13, § 3.17 ;
 *  MyEdO/game#6083 ; MyEdO/game#7127 */
function minuteDuProchainPas(s: Jeu): number {
  const fin = finDuTour(s);
  const apres = (m: number) => m > s.gameTime;
  const arrivees = Object.values(s.tourDeCampagne!.trajets).flatMap((tr) => (tr && apres(tr.arrivee) ? [tr.arrivee] : []));
  const croisements = croisementsEntre(s, s.compagnies.map((c) => c.id)).filter(apres);
  const embuscades = embuscadesDuTour(s).map((e) => e.minute).filter(apres);
  const etapes = s.compagnies.flatMap(({ id }) => minuteDeLEtapeSuivante(s, id)).filter(apres);
  return Math.min(fin, ...arrivees, ...croisements, ...embuscades, ...etapes, ...s.compagnies.flatMap(({ id }) => tranchesAJuger(s, id, s.gameTime, fin).map((x) => x.fin)));
}

/** Les Étapes que chaque trajet du tour de `s` à arriver après `gameTime` atteint à sa minute (`partFaite`), à la loi de
 *  `etapesDuJour`, jouées par sa chaîne, tenue ou non (`tenuParUnHumain`). Rend `true` quand la séquence d'une Étape
 *  attend ; rien quand une séquence attend déjà. EDOC 08 l.9 ; Lustria 83 l.9 ; MyEdO/game#7127 ; MyEdO/game#7138 */
function ouvrirLesEtapesAuPas(get: Get, set: Set): boolean {
  for (const { id } of get().compagnies) {
    if (sequenceEnAttente(get())) return false;
    const tr = get().tourDeCampagne!.trajets[id];
    const trajet = trajetDEtape(get(), { compagnie: id });
    if (!tr || !trajet || trajet.etapes === undefined || tr.arrivee <= get().gameTime) continue;
    openSequence(get, set, { title: t('tf.titreDuJour'), purpose: 'test', steps: etapesDuJour(get, { compagnie: id }, partFaite(tr, get().gameTime) * trajet.km) });
    if (sequenceEnAttente(get())) return true;
  }
  return false;
}

/** Les rencontres en chemin du tour de `s` à sa minute (`gameTime`), route par route dans l'ordre de `worldMap.routes` :
 *  les compagnies en marche sur la route dont un croisement à confronter avec une compagnie qui s'y bat avec elle
 *  (`croisementsEntre`) tombe au plus à `gameTime`, partagées en deux camps (`campsDe`, `seBattent`), datées de
 *  `gameTime`. PUR. plan § 3.13 ; MyEdO/game#7191 */
function rencontresEnChemin(s: Jeu): Omit<Extract<RencontreDuTour, { route: IdDeRoute }>, 'fait'>[] {
  const { trajets } = s.tourDeCampagne!;
  const battent = seBattent(s);
  return (s.worldMap?.routes ?? []).flatMap((r) => {
    const enChemin = s.compagnies.filter((c) => trajets[c.id]?.route === r.id && enLice(s, c));
    const croisent = enChemin.filter((c) => enChemin.some((d) => croisementsEntre(s, [c.id, d.id]).some((m) => m <= s.gameTime)));
    const camps = campsDe(s, croisent, (a, b) => battent(a, b, { route: r.id }));
    return camps ? [{ route: r.id, minute: s.gameTime, camps }] : [];
  });
}

/** Où se tient la rencontre `r`, désigné au journal : son lieu, ou les deux lieux de sa route (plan § 3.13). */
const designeOu = (s: Pick<Jeu, 'worldMap'>, r: OuDeLaRencontre): OuDuFait =>
  ('lieu' in r ? { lieu: designeLeLieu(s.worldMap, r.lieu.lieu) } : { route: designeLaRoute(s, r.route) });
/** Le nom de l'endroit de la rencontre `r` : son lieu, ou sa route de l'un à l'autre de ses lieux. */
export function nomDuLieuDe(s: Pick<Jeu, 'worldMap'>, r: OuDeLaRencontre): string {
  const ou = designeOu(s, r);
  return 'lieu' in ou ? ou.lieu.nom : t('rf.lieuRoute', { from: ou.route[0].nom, to: ou.route[1].nom });
}
/** Où se tient la rencontre `r`, sans ses camps ni rien d'autre : la rencontre du tour, son rapport (`RapportDeRencontre`). */
export const ouDeLaRencontre = (r: OuDeLaRencontre): OuDeLaRencontre => ('lieu' in r ? { lieu: r.lieu } : { route: r.route });

/** Écrit le fait du tour `fait` au journal du noyau, en entrée de sorte `tour`, et rend son rang (`EtatDeJeu.faitsDuTour`). */
const journaliser = (get: Get, fait: FaitDuTour): number => get().ecrireAuJournal({ sorte: 'tour', fait });

/** Les ids des membres morts de l'effectif des compagnies de `s` (`effectifDeLaCompagnie`). */
const mortsDesCompagnies = (s: EtatDesCompagnies): ReadonlySet<string> =>
  new Set(s.compagnies.flatMap((c) => effectifDeLaCompagnie(s, c.id).flatMap((h) => (h.dead ? [h.id] : []))));

/** Un fait `mort` au journal pour chaque membre de l'effectif d'une compagnie mort depuis `avant` (`mortsDesCompagnies`), à
 *  la cause de sa mort (`Combatant.deces`), dans l'ordre des compagnies et de leurs membres : à la rencontre
 *  (`rendreLaRencontre`) comme au temps du tour (`reprendreLeTour`). MyEdO/game#5959 ; MyEdO/game#7129 */
function journaliserLesMorts(get: Get, avant: ReadonlySet<string>): void {
  const s = get();
  for (const c of s.compagnies) {
    for (const heros of effectifDeLaCompagnie(s, c.id)) {
      if (heros.dead && !avant.has(heros.id)) journaliser(get, { genre: 'mort', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, c.id), heros: { id: heros.id, nom: nomDe(heros) }, ...(heros.deces && { cause: heros.deces.genre }) });
    }
  }
}

/** Joue l'op du monde `deplacerCompagnie` de la compagnie `id` vers `vers` (`null` : sur la route). */
function deplacer(get: Get, set: Set, id: IdDeCompagnie, vers: RefDeLieu | null): void {
  const ecrite = vers && { lieu: { id: vers.lieu }, ...(vers.etablissement ? { etablissement: { id: vers.etablissement } } : {}) };
  jouerAuMonde(get, set, [{ op: 'deplacerCompagnie', compagnie: { id }, vers: ecrite }]);
}

const avecLeTour = (set: Set, changer: (tour: TourDeCampagne) => TourDeCampagne): void =>
  set((s: Jeu) => ({ tourDeCampagne: s.tourDeCampagne && changer(s.tourDeCampagne) }));

/** Le fait de l'ordre `ordre` de la compagnie `id` au journal, avec le motif gardé de sa compagnie
 *  (`Compagnie.pilotage.motif`), dont il rend le rang. */
function journaliserLOrdre(get: Get, id: IdDeCompagnie, ordre: OrdreDeCampagne): number {
  const s = get();
  const motif = compagnieParId(s, id)?.pilotage?.motif;
  return journaliser(get, {
    genre: 'ordre', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), vers: faitMarcher(ordre) ? designeLeLieu(s.worldMap, ordre.verbe === 'deplacer' ? ordre.vers.lieu : ordre.lieu) : null,
    ...(ordre.verbe === 'camper' ? { camp: true as const } : {}),
    ...(ordre.verbe === 'travailler' ? { travail: true as const } : {}),
    ...(ordre.verbe === 'assaillir' ? { assaut: true as const } : {}),
    ...(ordre.verbe === 'embusquer' ? { guet: 'lieu' in ordre ? designeLeLieu(s.worldMap, ordre.lieu) : designeLaRoute(s, ordre.route) } : {}),
    ...(estUneApproche(ordre) && estDUnJoueur(garanti(compagnieParId(s, id), id, 'compagnie qui reçoit l’ordre')) ? { approche: { verbe: ordre.verbe, lieu: designeLeLieu(s.worldMap, ordre.lieu) } } : {}),
    ...(motif ? { but: motif.but, cible: designeLeLieu(s.worldMap, motif.cible.lieu) } : {}),
  });
}

/** La compagnie `id` fait sur-le-champ sa marche `marche` dans sa ville (`marcheSurLeChamp`), sans prendre le tour : elle
 *  vend ses prises (`vendreSesPrises`), s'équipe (`sEquiper`), quitte son travail et son logement, paie son passage, sort de son lieu, le groupe de sa scène et de la carte, et entre
 *  au lieu où mène `ordre` (`entrerAuLieu`), l'ordre qu'elle avait reçu retiré ; l'ordre se dit au journal avec le motif
 *  gardé de sa compagnie (`Compagnie.pilotage.motif`). MyEdO/game#7024, MyEdO/game#7402 */
function traverserLaVille(get: Get, set: Set, id: IdDeCompagnie, ordre: Extract<OrdreDeCampagne, { verbe: 'deplacer' }>, marche: MarcheOrdonnee): void {
  const { cost } = marche.devis.passage ?? {};
  vendreSesPrises(get, id);
  sEquiper(get, id, true);
  quitterLeTravail(get, set, id);
  if (cost) payerLePassage(get, set, id, cost);
  if (marche.devis.peages) payerLesPeages(get, set, marche.devis.peages, { compagnie: id });
  quitterLeLogement(get, set, id);
  avecLeTour(set, (tour) => ({ ...tour, ordres: sansLaCompagnie(tour.ordres, id) }));
  deplacer(get, set, id, null);
  if (id === get().compagnieDuGroupe) set({ worldMapOpen: false });
  entrerAuLieu(get, set, id, ordre.vers, journaliserLOrdre(get, id, ordre));
}

/** Avant les ordres du tour : les candidats que le groupe n'a pas engagés (`Compagnie.candidats`) quittent la partie
 *  (`laisserPartirLeHeros`), et leurs compagnies avec eux : ils n'ont part à aucun tour. MyEdO/game#5215 */
function renvoyerLesCandidats(get: Get, set: Set): void {
  for (const { id } of get().compagnies.filter((c) => c.candidats).flatMap(herosDeLaReserve)) laisserPartirLeHeros(get, set, id);
  set((s: Jeu) => ({ compagnies: s.compagnies.filter((c) => !c.candidats) }));
}

/** Le profil que l'IA prête, le temps d'un ordre, à la bande `c` d'un joueur absent de la table (`net.roomCode`,
 *  `estTenueParUnSiege`) : celui de la compagnie de départ de sa faction (`departDeLaFaction`) ; `undefined` : elle ne se prête pas.
 *  PUR. Valeur maison MyEdO/game#5325 */
const profilPrete = (s: Jeu, c: Compagnie): IdDeProfil | undefined =>
  (s.net.roomCode === null || c.pilotage || c.participant === undefined || c.candidats || estTenueParUnSiege(s, c.id) ? undefined
    : departDeLaFaction(departsDe(garanti(s.worldMap, 'worldMap', 'carte du tour')), c.faction)?.compagnie.profil);

/** Étape 1 : chaque compagnie pilotée sans ordre que l'offre admet, celles dont le profil pèse `detrousser` après les autres, dont elles lisent la marche (`marchesAnnoncees`) : son motif (`ordreDeLIA`) devient le motif gardé de
 *  son pilotage (`Compagnie.pilotage.motif`), retiré sans motif, et elle donne son ordre par `jouerPourLIA` et le verbe
 *  `ordonner`, au siège du monde (`WORLD_STEP_OWNER`) ; son expédition non visitée dont le motif quitte le site
 *  (`Compagnie.pilotage.expedition`) est retirée, sans fait ; le grief qui l'a levée (`Compagnie.pilotage.grief`) reste.
 *  Une marche dans sa ville faite sur-le-champ (`traverserLaVille`), elle donne le suivant, tenir plutôt que revenir
 *  à un lieu quitté. La bande d'un joueur absent donne le sien sous un profil prêté (`profilPrete`), sans que rien ne s'en écrive à la compagnie. Cède après chaque compagnie.
 *  MyEdO/game#5982, MyEdO/game#7024, MyEdO/game#7013, MyEdO/game#7014, MyEdO/game#6501, MyEdO/game#7224 */
function* donnerLesOrdresDeLIA(get: Get, set: Set): Generator<void, void> {
  const { compagnies, profilsDeCompagnie } = get();
  const guette = (c: Compagnie) => ((c.pilotage && profilsDeCompagnie[c.pilotage.profil]?.ordres?.buts.detrousser) ?? 0) > 0;
  for (const { id } of [...compagnies.filter((c) => !guette(c)), ...compagnies.filter(guette)]) {
    const quittes: IdDeLieu[] = [];
    while (donnerLOrdreDeLIA(get, set, id, quittes));
    yield;
  }
}

/** À un lieu où elle recrute (`lieuDeRecrutement`), la compagnie `id` plus nombreuse que l'effectif de son profil, sans compter qui lui est détaché, se sépare de ses
 *  gens à gages (`Combatant.gages`), du dernier engagé au premier (`laisserPartirLeHeros`) : ceux dont le départ n'emporte rien de
 *  sa cargaison (`cargaisonDe`), n'ajoute aucun besoin à son convoi (`besoinsDuConvoi`) et ne la prive d'aucun poste de son profil
 *  (`ordres.postes`), hors de qui porte une prise à grief. Valeur maison du tour. LDB 75 l.5 ; MyEdO/game#7625 */
function seSeparerDesBras(get: Get, set: Set, id: IdDeCompagnie, lieu: IdDeLieu): void {
  const { pilotage } = compagnieParId(get(), id)!;
  const { effectif, ordres } = garanti(get().profilsDeCompagnie[pilotage!.profil], id, 'profil de la compagnie');
  if (lieuDeRecrutement(get(), lieu) === undefined) return;
  const siens = () => effectifDeLaCompagnie(get(), id).filter((h) => !h.dead && h.gages?.detacheDe === undefined);
  const charge = (s: Jeu & CatalogueDeLaPartie) => cargaisonDe(s, id)?.enc ?? 0;
  const manquants = (s: Jeu & CatalogueDeLaPartie) => besoinsDuConvoi(s, id).reduce((n, { requis, qui }) => n + Math.max(0, requis - qui.length), 0);
  const tenus = (s: Jeu & CatalogueDeLaPartie) => (ordres?.postes ?? []).filter(({ poste, valeur }) =>
    membresDebout(s, id).some((h) => valeurAuPoste(h, { poste: { activite: poste }, valeur }, s.catalogue) !== null)).length;
  for (const { id: heros, gages, items } of siens().reverse()) {
    if (siens().length <= effectif) return;
    if (!gages || items?.some((i) => i.grief)) continue;
    const s = get();
    const sansLui = { ...s, compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, reserve: c.reserve.filter((m) => m.heros.id !== heros) })) };
    if (charge(sansLui) === charge(s) && manquants(sansLui) <= manquants(s) && tenus(sansLui) === tenus(s)) laisserPartirLeHeros(get, set, heros);
  }
}

/** La compagnie `id` donne son ordre (`donnerLesOrdresDeLIA`), ses bras en trop congédiés (`seSeparerDesBras`), tenir au lieu de partir tant qu'elle attend une réponse
 *  (`recruter`), sans recruter au repli ; vrai quand il l'a menée ailleurs dans sa ville : elle en
 *  attend un autre. `quittes` : les lieux qu'elle y a quittés, où elle ne retourne pas ce tour-ci. */
function donnerLOrdreDeLIA(get: Get, set: Set, id: IdDeCompagnie, quittes: IdDeLieu[]): boolean {
  const s = get();
  const compagnie = compagnieParId(s, id);
  if (!compagnie || s.tourDeCampagne!.ordres[id]) return false;
  const prete = profilPrete(s, compagnie);
  if (!compagnie.pilotage && !prete) return false;
  const { ordre: voulu, motif } = ordreDeLIA(prete ? { ...s, compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, pilotage: { profil: prete, dernierTour: 0 } })) } : s, id, quittes);
  const prevu = voulu.verbe === 'deplacer' && quittes.includes(voulu.vers.lieu) ? TENIR : voulu;
  if (refusDOrdonner(s, id, prevu) !== null) return false;
  const { lieu } = garanti(compagnie.position, id, 'lieu de la compagnie ordonnée');
  if (!prete) seSeparerDesBras(get, set, id, lieu);
  const marche = faitMarcher(prevu);
  const attend = !prete && motif?.but !== 'replier' && recruter(get, set, id, lieu, marche ? motif : undefined);
  const ordre = attend && marche ? TENIR : prevu;
  if (get() !== s && refusDOrdonner(get(), id, ordre) !== null) return false;
  if (!prete) set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => {
    const { motif: _garde, expedition, ...pilotage } = c.pilotage!;
    const gardee = expedition && (expedition.visitee || motif?.cible.lieu === expedition.site) ? { expedition } : {};
    return { ...c, pilotage: { ...pilotage, ...gardee, ...(motif ? { motif } : {}) } };
  }) }));
  jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.ordonner(id, ordre));
  eclaireurDeLIA(get, set, id, motif);
  quittes.push(lieu);
  return compagnieParId(get(), id)?.position?.lieu !== lieu;
}

/** La compagnie `id` paie `cout` de passage par sa cotisation (`payFromGroup`, motif `passage`) ; chaque porteur débité
 *  reçoit son fait d'argent au journal. LDB 51 l.178 */
function payerLePassage(get: Get, set: Set, id: IdDeCompagnie, cout: Money): void {
  const debits = garanti(payFromGroup(get, set, cout, { motif: 'passage' }, { compagnie: id }), id, 'passage payable (`refusDuTrajet`)');
  get().ecrireAuJournal(faitsDuMouvement(get(), debits, -1, { libelle: t('tour.journal.passage') }));
}

/** La compagnie `id`, pilotée et en lice (`enLice`), dont le profil pèse `commercer` (`ordres.buts`), vend à l'étal de son
 *  lieu qui en prend (`acheteurDesPrises`) les prises qu'il prend, quel que soit le motif de son ordre, sous un seul geste de l'IA (`jouerPourLIA`) et par les verbes du joueur : elle ouvre l'étal, y met chacune en vente, vend et ferme
 *  l'étal ; sans étal qui en prenne, rien. MyEdO/game#7016 ; MyEdO/game#7129 ; MyEdO/game#7346 */
function vendreSesPrises(get: Get, id: IdDeCompagnie): void {
  const s = get();
  const compagnie = compagnieParId(s, id);
  if (!compagnie?.pilotage || !compagnie.position || !enLice(s, compagnie) || !((s.profilsDeCompagnie[compagnie.pilotage.profil]?.ordres?.buts.commercer ?? 0) > 0)) return;
  const vente = acheteurDesPrises(s, id, compagnie.position.lieu);
  if (!vente) return;
  jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => {
    actions.ouvrirLaBoutique(vente.etal.id, id);
    for (const { uid } of vente.lots) actions.fenetreChoisir('marchand', 'ajouterALaVente', uid);
    actions.fenetreChoisir('marchand', 'vendre', true);
    if (get().merchant) actions.fenetreFermer('marchand');
  });
}

/** La compagnie `id` prend à son lieu la première offre ouverte qui donne un objet qu'elle cherche (`objetsCherches`,
 *  `offresDesObjets`), sinon le premier contrat qu'elle retient (`contratsRetenus`), sous un seul geste de l'IA
 *  (`jouerPourLIA`) et par le verbe du joueur (`prendreLOffre`) ; sans l'un ni l'autre, rien. MyEdO/game#7018 ;
 *  MyEdO/game#7312 */
function prendreUneOffre(get: Get, id: IdDeCompagnie): void {
  const s = get();
  const c = compagnieParId(s, id);
  const lieu = c?.position?.lieu;
  if (lieu === undefined) return;
  const [prise] = [...offresDesObjets(s, lieu, id, objetsCherches(s, id)), ...contratsRetenus(s, lieu, c!)];
  if (prise) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.prendreLOffre(prise.etablissement.id, prise.offre.id, id));
}

/** Ce que la route de la compagnie `id` demande : celle qu'elle suit, sinon celle de son motif (`previsionsDeLIA`). PUR.
 *  MyEdO/game#7616 */
function materielDeLaRoute(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): readonly Preparatif[] {
  const trajet = s.tourDeCampagne?.trajets[id];
  const route = trajet && s.worldMap?.routes.find((r) => r.id === trajet.route);
  return route ? preparatifsDuTrajet(s, { compagnie: id }, [{ route, jours: (trajet.arrivee - s.gameTime) / MINUTES_PER_DAY }]) : previsionsDeLIA(s, id)?.preparatifs ?? [];
}

/** Chaque membre de la compagnie `id` qui tient sa bourse (`tientSaBourse`) s'équipe de sa solde, par le pilote qui joue pour lui (`sEquiperDeSaBourse`) ; un fait du
 *  tour les groupe. MyEdO/game#7875 */
function equiperLesHommes(get: Get, id: IdDeCompagnie): void {
  const s = get();
  if (compagnieParId(s, id)?.position == null) return;
  const depenses = effectifDeLaCompagnie(s, id).filter((h) => tientSaBourse(s, h)).flatMap((h) => {
    jouerPourLIA(get, h.id, (actions) => sEquiperDeSaBourse(actions, get, h.id));
    return Math.max(0, bourseBrass(h) - bourseBrass(membreParId(get(), h.id)!)) || [];
  });
  if (depenses.length) journaliser(get, { genre: 'hommes-equipes', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), hommes: depenses.length, depense: depenses.reduce((n, x) => n + x, 0) });
}

/** La compagnie `id` qui part vers son motif achète aux étals de son lieu ce que son profil juge indispensable à son chemin
 *  (`previsionsDeLIA`, `emplettesDesPreparatifs`), payé de sa cotisation : ses vivres, ses frais de route mis de côté, puis,
 *  les notes de ses haltes gardées aussi, elle fait réparer ce qu'elle a d'abîmé (`faireReparer`) et achète le reste ; sous un seul geste de l'IA par passage (`jouerPourLIA`) et par les verbes du joueur
 *  (`faireLesEmplettes`). MyEdO/game#5602 */
function preparerLaRoute(get: Get, id: IdDeCompagnie): void {
  const acheter = (lesVivres: boolean) => {
    const s = get();
    const previsions = previsionsDeLIA(s, id);
    if (!previsions) return;
    const { emplettes } = emplettesDesPreparatifs(s, id, membresDebout(s, id).map((h) => h.id), previsions.preparatifs.filter((p) => (p.sorte === 'vivres') === lesVivres),
      { reserve: previsions.frais + (lesVivres ? 0 : previsions.auberges) });
    if (emplettes.length) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => faireLesEmplettes(actions, get, id, emplettes));
  };
  acheter(true);
  const previsions = previsionsDeLIA(get(), id);
  if (previsions) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => faireReparer(actions, get, id, previsions.frais + previsions.auberges));
  acheter(false);
}

/** La compagnie `id` s'équipe aux étals de son lieu : pour sa route si elle `part` (`preparerLaRoute`), puis ses membres à gages, de leur
 *  solde (`equiperLesHommes`). MyEdO/game#5602 ; MyEdO/game#7875 */
function sEquiper(get: Get, id: IdDeCompagnie, part: boolean): void {
  if (part) preparerLaRoute(get, id);
  equiperLesHommes(get, id);
}

/** Étape 2 : chaque ordre révélé, tenir à la place d'une marche devenue intenable (`marcheTenable`), s'écrit au journal, hors de l'ordre de pister que dit sa piste (`jugerLaPiste`), avec le motif gardé de sa compagnie (`Compagnie.pilotage.motif`) ;
 *  chaque compagnie vend ses prises à l'étal de son lieu (`vendreSesPrises`), puis s'y équipe (`sEquiper`), avant tout départ ; chaque compagnie qui tient ou travaille au lieu de
 *  son motif `servir` y prend une offre (`prendreUneOffre`), au lieu de son motif `commercer` y fait ses affaires à la halle (`negocier`), au lieu de son motif `explorer` sans expédition en cours y
 *  part en expédition (`partirEnExpedition`, à l'origine de son ordre) et visite son site (`visiterOuAttendre`, au rang
 *  de son fait `expedition-partie`) ; à l'ordre `travailler`, elle se met au travail
 *  (`seMettreAuTravail`), à tout autre, elle quitte le travail (`quitterLeTravail`) ; chaque compagnie qui marche paie son passage au devis de sa marche (`marcheOrdonnee`, dont
 *  `marcheTenable` garantit le plan et le paiement) par sa cotisation (`payFromGroup`), un
 *  fait d'argent par porteur débité, pose son trajet, son mode, ses heures et ses heures par jour lues à ce devis, son
 *  arrivée à la minute où elle a marché les heures du plan de ce devis (`minuteDeMarche`), quitte son logement
 *  (`quitterLeLogement`) et prend la route ; partie au motif `explorer` sans expédition en cours, elle part en expédition
 *  vers sa cible (`partirEnExpedition`), à l'origine de son ordre, sauf quand la fouille suit la bataille (`ReglageDuTour.fouille`).
 *  Cède avant chaque compagnie. LDB 51 l.172, l.178 ; plan § 3.18 ; MyEdO/game#5982, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7126,
 *  MyEdO/game#7346 */
function* revelerEtPartir(get: Get, set: Set, ids: readonly IdDeCompagnie[] = get().compagnies.map(({ id }) => id)): Generator<void, void> {
  for (const id of ids) {
    yield;
    const s = get();
    const { ordres } = s.tourDeCampagne!;
    const recu = ordres[id];
    const compagnie = compagnieParId(s, id);
    if (!recu || compagnie?.cachee) continue;
    const ordre = marcheTenable(s, id, recu) ? recu : TENIR;
    const pilotage = compagnie?.pilotage;
    const motif = pilotage?.motif;
    const expedition = motif?.but === 'explorer' && !s.reglageDuTour?.fouille && !pilotage?.expedition;
    const faitDeLOrdre = ordre.verbe === 'pister' ? undefined : journaliserLOrdre(get, id, ordre);
    vendreSesPrises(get, id);
    sEquiper(get, id, faitMarcher(ordre));
    if (!faitMarcher(ordre)) {
      const auLieuDuMotif = motif?.cible.lieu === compagnieParId(s, id)?.position?.lieu;
      if (auLieuDuMotif && motif?.but === 'servir') prendreUneOffre(get, id);
      if (auLieuDuMotif && motif?.but === 'commercer' && refusDuMarche(get(), id) === null) negocier(get, id, s.worldMap!.places.map((p) => p.id), fraisDeRoute(s, compagnie!));
      if (auLieuDuMotif && expedition && faitDeLOrdre !== undefined) {
        visiterOuAttendre(get, set, id, motif.cible, partirEnExpedition(get, set, id, motif.cible, faitDeLOrdre));
      }
    }
    if (ordre.verbe === 'travailler') seMettreAuTravail(get, set, id);
    else quitterLeTravail(get, set, id);
    if (ordre.verbe === 'rejoindre') {
      rejoindreLesHommes(get, set, id);
      continue;
    }
    const marche = marcheOrdonnee(s, id, ordre);
    if (!marche || faitDeLOrdre === undefined) continue;
    prendreLaRoute(get, set, id, marche.devis, marcheDuTour(s, id, marche), faitDeLOrdre);
    if (expedition) partirEnExpedition(get, set, id, motif.cible, faitDeLOrdre);
  }
}

/** La compagnie `id`, ses sédentaires laissés, paie le passage et les péages du devis `devis`, et quitte son lieu par la marche `marche`,
 *  l'état de ses Étapes lu une fois partie : fait `depart` à l'origine `origine`. */
function prendreLaRoute(get: Get, set: Set, id: IdDeCompagnie, { passage, peages, etapes, plan }: DevisDeTrajet, marche: MarcheDuTour, origine: number): void {
  const { mode, arrivee, route } = marche;
  laisserLesSedentaires(get, set, { compagnie: id });
  if (passage?.cost) payerLePassage(get, set, id, passage.cost);
  if (peages) payerLesPeages(get, set, peages, { compagnie: id });
  quitterLeLogement(get, set, id);
  deplacer(get, set, id, null);
  const designeLeMode = { id: mode, nom: travelModeLabels(catalogueDu(get()))[mode] };
  const { worldMap, tourDeCampagne } = get();
  const faitDuDepart = journaliser(get, { genre: 'depart', numero: tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), vers: designeLeLieu(worldMap, marche.vers.lieu), mode: designeLeMode, arrivee, origine });
  const etat = etapes === undefined ? {} : etatInitialDEtape(get(), { compagnie: id }, route, etapes, garanti(plan, route, 'plan du trajet ordonné').days);
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { ...marche, faitDuDepart, ...etat } } }));
}

/** La compagnie `id` part en expédition vers le site `site` (`Compagnie.pilotage.expedition`) : fait `expedition-partie`
 *  à l'origine `origine`, dont elle rend le rang. MyEdO/game#7014, MyEdO/game#7126 */
function partirEnExpedition(get: Get, set: Set, id: IdDeCompagnie, site: RefDeLieu, origine: number): number {
  const fait = journaliser(get, { genre: 'expedition-partie', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), site: designeLeLieu(get().worldMap, site.lieu), origine });
  set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, pilotage: { ...c.pilotage!, expedition: { site: site.lieu, fait } } })) }));
  return fait;
}

/** La compagnie `id` en expédition, à son site `lieu`, le visite aux dés du monde (`visiterLeSite`) quand aucune
 *  séquence n'attend (`sequenceEnAttente`) ; sinon, ou tenue par un siège (`rencontreAuxDesDuMonde`), elle met sa visite
 *  en attente (`TourDeCampagne.rencontres`) au rang du fait `fait`. Lustria 84 l.11 ; MyEdO/game#7015,
 *  MyEdO/game#7126, MyEdO/game#7201 */
function visiterOuAttendre(get: Get, set: Set, id: IdDeCompagnie, lieu: RefDeLieu, fait: number): void {
  if (rencontreAuxDesDuMonde(get(), [id]) && !sequenceEnAttente(get())) visiterLeSite(get, set, id);
  else avecLeTour(set, (tour) => ({ ...tour, rencontres: [...tour.rencontres, { visite: id, lieu, minute: get().gameTime, fait }] }));
}

/** Étape 3, le pas du temps du tour : tant qu'une séquence est ouverte, au slot ou parquée, le pas lui confie sa suite
 *  (`confierLaSuite`, clôture `reprendreLeTour`, avec les morts d'avant son pas) et rend la main, sans juger, avancer
 *  ni clore (MyEdO/game#5904) ; sinon, chaque ordre de pister, les autres partis (`prendreLaPiste`, MyEdO/game#7875), le partage des sacs de chaque compagnie que l'IA pilote (`partagerLesSacs`), la fatigue de marche de chaque trajet (`jugerLaMarche`) et les arrivées échues
 *  (`arriverALaMinute`), dont la visite qui ouvre une séquence lui confie aussi sa suite ; une affaire en attente
 *  suspend le pas, les morts de son temps depuis `morts` (`journaliserLesMorts`) dits, la première résumée si elle
 *  peut l'être (`resumerLaRencontre`), sinon jusqu'à son rendu (`rendreLaRencontre`, MyEdO/game#7015, MyEdO/game#7201) ; un croisement en chemin échu (`rencontresEnChemin`) suspend le pas : les morts de son temps
 *  depuis `morts` (`journaliserLesMorts`), puis ses rencontres révélées (`poserLesRencontres`), la première résumée si
 *  elle peut l'être (`resumerLaRencontre`), dont l'issue de la dernière reprend le pas (`suivreLIssue`) ; une embuscade échue (`embuscadesDuTour`) ouvre sa séquence (`tomberDansLEmbuscade`) ; avant la fin du tour, le temps avance au prochain pas
 *  (`minuteDuProchainPas`), et si cette avance ouvre une suite, le pas suivant lui est confié (`confierLaSuite`, clôture
 *  `reprendreLeTour`, avec les morts d'avant son pas) ; à la fin du tour, les morts de son temps depuis `morts`, puis sa
 *  clôture (`cloreLeTempsDuTour`). Le groupe arrivé avant elle, le pas s'arrête et lui rend la main (`TourDeCampagne.mainRendue`).
 *  L'avance se joue par reprises (`parReprise`). plan § 3.13, § 3.17 ; MyEdO/game#5982 ; MyEdO/game#7827 */
function reprendreLeTour(get: Get, set: Set, morts: ReadonlySet<string> = mortsDesCompagnies(get())): void {
  const suite = (): void => confierLaSuite(set, [{ verbe: 'reprendreLeTour', morts: [...morts] }]);
  for (;;) {
    if (get().pendingCascade || get().suspendedCascades.length) return suite();
    const pisteuse = prochainePisteuse(get());
    if (pisteuse) {
      prendreLaPiste(get, set, pisteuse);
      continue;
    }
    for (const { id, pilotage } of get().compagnies) if (pilotage && !estTenueParUnSiege(get(), id)) partagerLesSacs(get, id, () => materielDeLaRoute(get(), id));
    for (const { id } of get().compagnies) jugerLaMarche(get, set, id);
    if (ouvrirLesEtapesAuPas(get, set)) return suite();
    arriverALaMinute(get, set);
    if (get().pendingCascade || get().suspendedCascades.length) return suite();
    if (get().tourDeCampagne!.rencontres.length) {
      journaliserLesMorts(get, morts);
      return resumerLaRencontre(get, set);
    }
    const enChemin = rencontresEnChemin(get());
    if (enChemin.length) {
      journaliserLesMorts(get, morts);
      poserLesRencontres(get, set, enChemin);
      return resumerLaRencontre(get, set);
    }
    if (get().tourDeCampagne!.mainRendue) return journaliserLesMorts(get, morts);
    const [embuscade] = embuscadesDuTour(get());
    if (embuscade && embuscade.minute <= get().gameTime) {
      tomberDansLEmbuscade(get, set, embuscade);
      continue;
    }
    const pas = minuteDuProchainPas(get());
    if (get().gameTime >= pas) {
      journaliserLesMorts(get, morts);
      return cloreLeTempsDuTour(get, set);
    }
    const avant = comptePorteursDeSuite(get());
    return parReprise(get, avanceAvecEntretien(get, set, pas - get().gameTime), () => (comptePorteursDeSuite(get()) > avant ? suite() : reprendreLeTour(get, set, morts)));
  }
}

/** La compagnie dont l'ordre de pister se juge maintenant : celle dont la proie n'attend pas elle-même le sien, sinon, d'un cercle de
 *  pisteuses, la première ; `undefined` : toutes sont jugées. PUR. */
function prochainePisteuse({ compagnies, tourDeCampagne }: Jeu): { compagnie: IdDeCompagnie; proie: IdDeCompagnie } | undefined {
  const { ordres } = tourDeCampagne!;
  const pisteuses = compagnies.flatMap(({ id }) => {
    const ordre = ordres[id];
    return ordre?.verbe === 'pister' ? [{ compagnie: id, proie: ordre.proie }] : [];
  });
  return pisteuses.find(({ proie }) => ordres[proie]?.verbe !== 'pister') ?? pisteuses[0];
}

/** La compagnie `compagnie` a joué son ordre de pister (`OCCUPER_LE_TOUR`) et jette son Test : à l'étape de son siège (`ouvrirLaPiste`), sinon à l'insu
 *  de tous, et, sa piste tenue, part (`suivreLaPiste`). DSLF 118 l.66 ; MyEdO/game#7875 */
function prendreLaPiste(get: Get, set: Set, { compagnie, proie }: { compagnie: IdDeCompagnie; proie: IdDeCompagnie }): void {
  avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, [compagnie]: OCCUPER_LE_TOUR } }));
  if (!compagnieParId(get(), proie)) return;
  if (estTenueParUnSiege(get(), compagnie) && ouvrirLaPiste(get, set, compagnie, proie)) return;
  if (jugerLaPiste(get, compagnie, proie, pisterEnSecret(get(), compagnie))) suivreLaPiste(get, set, compagnie, proie);
}

/** La piste qui mène la compagnie `id` derrière la proie `proie` : son chemin jusqu'où la proie se tenait (`routesDepuis`), puis ses routes ;
 *  aucune route : la proie vient à elle, n'a pas bougé d'où elle est, nul chemin ne la joint, ou elle ne sort pas d'un camp en trêve (`enTreve`). PUR. MyEdO/game#7875 */
function pisteVers(s: Jeu, id: IdDeCompagnie, proie: IdDeCompagnie): PisteDuTrajet {
  const { debut, trajets } = s.tourDeCampagne!;
  const ici = compagnieParId(s, id)?.position?.lieu;
  const sienne = trajets[proie];
  const la = sienne?.depuis.lieu ?? compagnieParId(s, proie)?.position?.lieu;
  const apres = sienne?.arrivee ?? debut;
  const suite = sienne?.piste?.routes ?? [];
  const bout = suite.reduce((l, id) => l && otherEnd(garanti(s.worldMap!.routes.find((r) => r.id === id), id, 'route de la proie'), l), sienne?.vers.lieu ?? la);
  if (ici === undefined || la === undefined || bout === undefined || (sienne && bout === ici) || enTreve(s, bout)) return { routes: [], apres };
  const approche = ici === la ? [] : routesDepuis(s, id, ici).cheminVers(la).map(({ route }) => route.id);
  return { routes: ici !== la && !approche.length ? [] : [...approche, ...(sienne ? [sienne.route, ...suite] : [])], apres };
}

/** La compagnie `id` prend la première route de la piste `piste` à l'heure qu'il est, comme un autre départ (`prendreLaRoute`), au mode de l'IA
 *  (`modeDeLIA`), les suivantes gardées à son trajet ; la dernière arrive après la proie. Finie, ou sa route fermée, elle reste où elle est. MyEdO/game#7875 */
function poursuivreLaPiste(get: Get, set: Set, id: IdDeCompagnie, { routes: [route, ...routes], apres }: PisteDuTrajet, origine: number): void {
  const s = get();
  const ici = compagnieParId(s, id)?.position?.lieu;
  const voie = s.worldMap?.routes.find((r) => r.id === route);
  if (!voie || ici === undefined || !modesDeLaCompagnie(s, id, voie, ici).length) return;
  const ordre = { verbe: 'deplacer' as const, route: voie.id, vers: { lieu: otherEnd(voie, ici) }, mode: modeDeLIA(s, id, voie, ici, undefined, vitesseAPied(s, { compagnie: id })) };
  const ordonnee = garanti(marcheOrdonnee(s, id, ordre), id, 'marche de la piste');
  const { depart: _debut, arrivee: _prevue, ...marche } = marcheDuTour(s, id, ordonnee);
  const depart = s.gameTime;
  const arrivee = depart + minuteDeMarche(marche.heures, marche.H);
  prendreLaRoute(get, set, id, ordonnee.devis, { ...marche, depart, aConfronterDepuis: depart, ...(routes.length ? { arrivee, piste: { routes, apres } } : { arrivee: Math.max(arrivee, apres + 1) }) }, origine);
}

/** La compagnie `id` suit la proie `proie` (`pisteVers`), à l'origine de sa piste tenue (`jugerLaPiste`). MyEdO/game#7875 */
function suivreLaPiste(get: Get, set: Set, id: IdDeCompagnie, proie: IdDeCompagnie): void {
  const s = get();
  poursuivreLaPiste(get, set, id, pisteVers(s, id, proie), garanti(maxBy(s.faitsDuTour.filter(({ fait }) => fait.genre === 'piste' && fait.compagnie.id === id), ({ rang }) => rang), id, 'piste de la pisteuse').item.rang);
}

/** La proie `proie` tombe à sa minute dans l'embuscade de la bande `bande` : son trajet reste à confronter depuis elle
 *  (`aConfronterDepuis`), la bande a joué son tour (`OCCUPER_LE_TOUR`), et l'embuscade s'ouvre (`tendreLEmbuscade`).
 *  DSLF 099 l.9 ; MyEdO/game#7467 */
function tomberDansLEmbuscade(get: Get, set: Set, { bande, proie, minute }: ReturnType<typeof embuscadesDuTour>[number]): void {
  const trajet = garanti(get().tourDeCampagne!.trajets[proie], proie, 'trajet de la proie');
  avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, [bande]: OCCUPER_LE_TOUR }, trajets: { ...tour.trajets, [proie]: { ...trajet, aConfronterDepuis: minute } } }));
  tendreLEmbuscade(get, set, { bande, proie, route: trajet.route, mode: trajet.mode });
}

/** Les arrivées échues à la minute du temps du tour. Un trajet sous la règle `voyage-etapes` (`EtatDEtape`), aucune séquence
 *  n'attendant, finit d'abord sa dernière Étape (`etapesDuJour` à toute sa route), tenue ou non (`tenuParUnHumain`), à qui
 *  il confie sa fin (`finirLeTrajet`) ; une séquence attendant déjà, son arrivée attend le pas suivant. Sans elle, sa fin
 *  (`finirLeTrajet`). EDOC 08 l.90 ; Lustria 83 l.9 ; MyEdO/game#6083 ; MyEdO/game#7127 ; MyEdO/game#7138 */
function arriverALaMinute(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    const trajet = get().tourDeCampagne!.trajets[id];
    if (!trajet || trajet.arrivee > get().gameTime) continue;
    const etapes = trajet.etapes === undefined ? undefined : trajetDEtape(get(), { compagnie: id });
    if (!etapes) { finirLeTrajet(get, set, id); continue; }
    if (sequenceEnAttente(get())) return;
    const avant = comptePorteursDeSuite(get());
    openSequence(get, set, { title: t('tf.titreDuJour'), purpose: 'test', steps: etapesDuJour(get, { compagnie: id }, etapes.km) });
    cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'finirLeTrajet', compagnie: id }]);
  }
}

/** La fin du trajet de la compagnie `id`, sa dernière Étape finie : sous la règle `voyage-etapes` (`EtatDEtape`), la Phase
 *  d'arrivée de ses voyageurs (`travelArrivalCare`,
 *  `declareArrivalDiseases`) ; puis la compagnie à son lieu, logée (`logerLaCompagnieASonLieu`) dès cette minute, son
 *  trajet retiré et sa route gardée (`avecLaRouteFinie`, `entrerAuLieu`), d'où elle poursuit sa piste (`poursuivreLaPiste`). EDOC 09 l.19, l.21 ; LDB 10 l.864 ; MyEdO/game#6083, MyEdO/game#7127 */
function finirLeTrajet(get: Get, set: Set, id: IdDeCompagnie): void {
  const trajet = garanti(get().tourDeCampagne!.trajets[id], id, 'trajet qui arrive');
  if (trajet.diseasesAtStart) {
    const voyageurs = { compagnie: id };
    const care = [...travelArrivalCare(get, set, voyageurs), ...declareArrivalDiseases(get, set, voyageurs, trajet.diseasesAtStart)];
    if (care.length) get().ecrireAuJournal(care);
  }
  emettreLaFinDuVoyage(get, set, { compagnie: id });
  avecLeTour(set, (tour) => ({ ...tour, trajets: sansLaCompagnie(tour.trajets, id) }));
  set((etat: Jeu) => avecLaRouteFinie(etat, id, trajet.route, trajet.arrivee, heuresDuJour(trajet, dayIndex(trajet.arrivee - 1))));
  entrerAuLieu(get, set, id, trajet.vers, trajet.faitDuDepart);
  if (trajet.piste) poursuivreLaPiste(get, set, id, trajet.piste, trajet.faitDuDepart);
  if (get().tourDeCampagne!.trajets[id]) return;
  const s = get();
  if (id !== s.compagnieDuGroupe || !s.reglageDuTour?.rendLaMain || s.gameTime >= finDuTour(s)) return;
  avecLeTour(set, (tour) => ({ ...tour, mainRendue: true, ordres: sansLaCompagnie(tour.ordres, id) }));
}

/** Les entrées par compagnie `table` sans celle de la compagnie `id`. */
const sansLaCompagnie = <V,>(table: Readonly<Record<IdDeCompagnie, V>>, id: IdDeCompagnie): Record<IdDeCompagnie, V> =>
  Object.fromEntries(Object.entries(table).filter(([c]) => c !== id));

/** La compagnie `id` entre au lieu `vers`, y met le siège (`mettreLeSiege`), ou s'y loge (`logerLaCompagnieASonLieu`) : fait `arrivee` à l'origine `origine` ; en
 *  expédition (`Compagnie.pilotage.expedition`), à son site non visité, elle le
 *  visite (`visiterOuAttendre`, au rang de son fait `arrivee`) ; visitée, elle rentre à un lieu de sa faction autre que son site
 *  (`estUnLieuDeSaFaction`) : fait `expedition-rentree` à l'origine de son départ, expédition retirée. MyEdO/game#7014 */
function entrerAuLieu(get: Get, set: Set, id: IdDeCompagnie, vers: RefDeLieu, origine: number): void {
  const { numero } = get().tourDeCampagne!;
  deplacer(get, set, id, vers);
  set((s: Jeu) => bandesVuesNotees(s));
  mettreLeSiege(get, set, id);
  logerLaCompagnieASonLieu(get, set, id);
  const arrivee = journaliser(get, { genre: 'arrivee', numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, vers.lieu), origine });
  const c = compagnieParId(get(), id)!;
  const expedition = c.pilotage?.expedition;
  if (!expedition) return;
  if (!expedition.visitee && vers.lieu === expedition.site) visiterOuAttendre(get, set, id, vers, arrivee);
  if (!expedition.visitee || vers.lieu === expedition.site || !estUnLieuDeSaFaction(get(), c, vers.lieu)) return;
  journaliser(get, { genre: 'expedition-rentree', numero, compagnie: designeLaCompagnie(get(), id), site: designeLeLieu(get().worldMap, expedition.site), lieu: designeLeLieu(get().worldMap, vers.lieu), origine: expedition.fait });
  set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (x) => {
    const { expedition: _rentree, ...pilotage } = x.pilotage!;
    return { ...x, pilotage };
  }) }));
}

/** Révèle les rencontres `rencontres` du tour : la garde qu'une rencontre de lieu engage est mise sur pied (`mettreSurPied`), en
 *  fiches contre un joueur (`rencontreAuxDesDuMonde`) si le plateau tient les deux camps (`engagerAuPlateau`) ; chaque compagnie de leurs camps quitte le travail (`quitterLeTravail`),
 *  puis chacune au journal, où elle se tient, à sa minute sur une route, et ses camps, puis toutes en attente (`TourDeCampagne.rencontres`), celles qu'un joueur joue avant celles des dés du monde (MyEdO/game#7875), chacune au rang de son fait (`RencontreDuTour.fait`).
 *  Révélation UNIQUE du pas et de la clôture. */
function poserLesRencontres(get: Get, set: Set, rencontres: readonly (Omit<Extract<RencontreDuTour, { camps: unknown; lieu: RefDeLieu }>, 'fait'> | Omit<Extract<RencontreDuTour, { route: IdDeRoute }>, 'fait'>)[]): void {
  for (const r of rencontres) {
    if ('lieu' in r) mettreSurPied(get, set, r.lieu.lieu, r.camps.flat());
    if (!rencontreAuxDesDuMonde(get(), r.camps.flat())) engagerAuPlateau(get, set, r.camps);
    for (const id of r.camps.flat()) quitterLeTravail(get, set, id);
  }
  const s = get();
  const { numero } = s.tourDeCampagne!;
  const revelees = rencontres.map((r) => {
    const ou = 'lieu' in r ? { lieu: designeLeLieu(s.worldMap, r.lieu.lieu) } : { route: designeLaRoute(s, r.route), idDeRoute: r.route, minute: r.minute };
    return { ...r, fait: journaliser(get, { genre: 'rencontre', numero, ...ou, ...('lieu' in r && r.rixe ? { rixe: true } : {}), camps: [r.camps[0].map((c) => designeLaCompagnie(s, c)), r.camps[1].map((c) => designeLaCompagnie(s, c))] }) };
  });
  const auxDes = (r: RencontreDuTour) => 'camps' in r && rencontreAuxDesDuMonde(s, r.camps.flat());
  avecLeTour(set, (tour) => {
    const rencontres = [...tour.rencontres, ...revelees];
    return { ...tour, rencontres: [...rencontres.filter((r) => !auxDes(r)), ...rencontres.filter(auxDes)] };
  });
}

/** Le choix de la bande `c` au croisement `x`, quand aucun siège ne l'a dit : elle attaque si son ordre l'y portait déjà
 *  (`aDejaChoisi`), hors d'une rupture entre alliées ; sinon le tempérament du caractère de son chef (`choixDuTemperament`), tiré s'il lui manque (`ecrireLaVie`), devant les seules hostiles du
 *  croisement ; sans chef à caractère, une compagnie de l'IA attaque, et la bande d'un joueur absent laisse passer. MyEdO/game#7875 */
function choixSansSiege(get: Get, set: Set, x: Croisement, c: Compagnie, rupture: boolean): ChoixAuCroisement {
  if (!rupture && aDejaChoisi(get(), x, c)) return 'attaquer';
  if (!c.pilotage) return 'laisserPasser';
  ecrireLaVie(get, set, { compagnie: c.id }, (vie) => vie);
  const s = get();
  const caractere = leChef(s, { compagnie: c.id })?.vie?.caractere;
  if (!caractere) return 'attaquer';
  const hostiles = hostilesDe(x, c);
  const hommes = (d: Compagnie) => (d.garde ? nombreDHommes(d.effectif) : hommesDebout(s, d.id));
  const relations = relationsDe(s);
  const plusForts = [...hostiles].sort((a, b) => hommes(b) - hommes(a));
  const forces = { compagnies: new Map([[x.lieu, hostiles.reduce((n, d) => n + hommes(d), 0)]]), gardes: new Map<IdDeLieu, number>() };
  const [menace] = plusForts;
  const allie = hommes(menace) > hommes(c) ? alliablesDe(x, c).filter((d) => d !== menace && x.battent(d, menace)).sort((a, b) => hommes(b) - hommes(a))[0] : undefined;
  return choixDuTemperament(s.reglageDuTour!.croisement![caractere], {
    rapport: rapportDesHommes(s, c, forces, x.lieu), aPrendre: aPrendre(s, c.faction, x.lieu),
    enGuerre: hostiles.some((d) => cranEntre(relations, c, d) === 'guerre'), ...(allie ? { allie: allie.id } : {}),
  });
}

/** Le choix de chaque bande du croisement `x` : ceux des sièges, `choisis`, et les autres pris ici (`choixSansSiege`). MyEdO/game#7875 */
const choixDuCroisement = (get: Get, set: Set, x: Croisement, choisis: ReadonlyMap<IdDeCompagnie, ChoixAuCroisement>, rupture: boolean): Map<IdDeCompagnie, ChoixAuCroisement> =>
  new Map(x.bandes.map((c) => [c.id, choisis.get(c.id) ?? choixSansSiege(get, set, x, c, rupture)]));

/** Le croisement du lieu `lieu` (`croisementAuLieu`), ses choix faits (`choixDuCroisement`) : la
 *  rencontre de ceux qui se battent encore (`battentApresLesChoix`, `campsDe`) ; sans elle, les bandes se croisent (fait `croisement`), et
 *  chacune a sa fouille où le site s'ouvre à la bataille (`ouvrirLaFouille`) ; entre `allies` d'une bataille gagnée, plus rien. MyEdO/game#7875 */
function denouerLeCroisement(get: Get, set: Set, lieu: IdDeLieu, choisis: ReadonlyMap<IdDeCompagnie, ChoixAuCroisement>, allies?: readonly IdDeCompagnie[]): void {
  const x = garanti(croisementAuLieu(get(), lieu, allies), lieu, 'croisement du lieu');
  const choix = choixDuCroisement(get, set, x, choisis, allies !== undefined);
  const camps = campsDe(get(), x.presentes, battentApresLesChoix(x, choix));
  if (camps) return poserLesRencontres(get, set, [{ lieu: { lieu }, camps }]);
  if (allies) return;
  const s = get();
  const designees = (bandes: readonly Compagnie[]) => bandes.map((c) => designeLaCompagnie(s, c.id));
  const fouilles = seFouilleALaBataille(s, lieu) ? x.bandes.filter((c) => aUnMembreDebout(s, c.id)) : [];
  const fait = journaliser(get, { genre: 'croisement', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), compagnies: designees(x.bandes), ...(fouilles.length ? { fouilles: designees(fouilles) } : {}) });
  if (fouilles.length) ouvrirLaFouille(get, set, { lieu }, fouilles.map((c) => c.id), fait);
}

/** Ouvre les croisements des lieux `lieux`, entre les seules `allies` si elles sont données : les choix des sièges en une séquence
 *  (`etapesDuCroisement`), que l'applier de la dernière étape de chaque lieu dénoue ; un lieu où aucun siège ne choisit se
 *  dénoue tout de suite (`denouerLeCroisement`). La suite, les affaires du tour (`reprendreApresLeLieu`), leur est confiée. MyEdO/game#7875 */
function ouvrirLesCroisements(get: Get, set: Set, lieux: readonly IdDeLieu[], allies?: readonly IdDeCompagnie[]): void {
  const avant = comptePorteursDeSuite(get());
  const etapes = lieux.flatMap((lieu) => {
    const siennes = etapesDuCroisement(get(), garanti(croisementAuLieu(get(), lieu, allies), lieu, 'croisement du lieu'), allies);
    if (!siennes.length) denouerLeCroisement(get, set, lieu, new Map(), allies);
    return siennes;
  });
  if (etapes.length) openSequence(get, set, { title: t('tour.croisement.titre'), purpose: 'sequence', steps: etapes });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'reprendreApresLeLieu' }]);
}

/** Sous `ReglageDuTour.depuisLeCamp`, les bandes sorties de leur camp en un lieu où nul ne se bat, hors des lieux `disputes`, le fouillent, si son site s'ouvre à la
 *  bataille (`seFouilleALaBataille`) : fait `croisement`, puis leurs fouilles (`ouvrirLaFouille`). MyEdO/game#7875 */
function fouillerSansCombat(get: Get, set: Set, disputes: readonly IdDeLieu[]): void {
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    const s = get();
    if (!s.reglageDuTour!.depuisLeCamp || disputes.includes(lieu) || !seFouilleALaBataille(s, lieu)) continue;
    const sorties = s.compagnies.filter((c) => c.position?.lieu === lieu && !c.garde && campDe(s, c) !== lieu && enLice(s, c) && aUnMembreDebout(s, c.id));
    if (!sorties.length) continue;
    const compagnies = sorties.map((c) => designeLaCompagnie(s, c.id));
    ouvrirLaFouille(get, set, { lieu }, sorties.map((c) => c.id), journaliser(get, { genre: 'croisement', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), compagnies, fouilles: compagnies }));
  }
}

/** Étapes 5 et 6, clôture du temps du tour, ses arrivées faites (`arriverALaMinute`) : les rencontres de lieu révélées
 *  (`rencontresDuMonde`, `poserLesRencontres`), hors des lieux où des bandes choisissent d'abord (`ReglageDuTour.croisement`, `ouvrirLesCroisements`), la prise sans combat (`prendreLesLieuxSansCombat`), la fouille des bandes sorties sans combat (`fouillerSansCombat`), puis la première
 *  affaire résumée si elle peut l'être (`resumerLaRencontre`), et sans rencontre, les bras de fer puis la clôture du
 *  tour (`cloreApresLesBrasDeFer`). */
function cloreLeTempsDuTour(get: Get, set: Set): void {
  const croises = get().reglageDuTour!.croisement ? (get().worldMap?.places ?? []).flatMap((p) => (croisementAuLieu(get(), p.id) ? [p.id] : [])) : [];
  const rencontres = rencontresDuMonde(get()).filter((r) => !croises.includes(r.lieu.lieu));
  poserLesRencontres(get, set, rencontres);
  prendreLesLieuxSansCombat(get, set, croises);
  fouillerSansCombat(get, set, [...croises, ...rencontres.map((r) => r.lieu.lieu)]);
  if (croises.length) ouvrirLesCroisements(get, set, croises);
  else if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
  else cloreApresLesBrasDeFer(get, set);
}

/** La règle du bras de fer, enjeu de ses Tests et source de leurs Tests nommés (`testDeRegle`). DSLF 060 l.49 ;
 *  LDB 09 l.273 ; MyEdO/game#7191 */
const REGLE_DU_BRAS_DE_FER = { kind: 'regle', id: 'bras-de-fer-en-ville' } as const satisfies EffectSource;
/** Le Test nommé de chaque camp d'un bras de fer, l'initiateur puis l'autre. LDB 09 l.273 ; CRB 028 l.158 */
const TESTS_DU_BRAS_DE_FER = ['initier', 'tenir-tete'] as const;

/** La ligne du camp de `siens` hommes debout face à `autres` : le plus nombreux, ou deux fois plus. PUR. DSLF 060 l.51 ; Lustria 18 l.17 */
function lignesDuNombre(siens: number, autres: number, cat: Catalogue): LigneDeDR[] {
  const ligne = siens > autres ? ligneDeRegle('bras-de-fer-en-ville', siens >= 2 * autres ? 'deux-fois-plus-nombreux' : 'plus-nombreux', undefined, cat) : null;
  return ligne && estLigneDeDR(ligne) ? [ligne] : [];
}

/** Les bras de fer du tour (`brasDeFerDuMonde`) ouverts en une séquence à la porte des jets (`openSequence`), puis les rixes qui en restent et la clôture du tour
 *  (`cloreApresLesRixes`), qui leur sont confiées (`cloturer`), jouées tout de suite sans eux : chacun deux étapes
 *  de Test de groupe (`monoStep`), l'initiateur puis l'autre camp, chacun jeté par les membres debout de son camp
 *  (`membresDebout`) au Test nommé de la règle (`testDeRegle`), sous l'avantage de son nombre (`lignesDuNombre`), et pour l'initiateur l'écart de son Statut à celui du premier homme debout de
 *  l'autre camp (`lignesDuStatut`), que l'applier du bras de fer conclut à l'étape du second.
 *  DSLF 060 l.49-51 ; LDB 09 l.273 ; LDB 12 l.187-206 ; CRB 028 l.80 ; MyEdO/game#7191 ; MyEdO/game#7431 */
function cloreApresLesBrasDeFer(get: Get, set: Set): void {
  const s = get();
  const cat = catalogueDu(s);
  const stake = derivedStake(REGLE_DU_BRAS_DE_FER, cat);
  const steps = brasDeFerDuMonde(s).flatMap(({ lieu, camps }) => {
    const membres = camps.map((camp) => camp.flatMap((id) => membresDebout(s, id)));
    const debout = camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));
    return camps.map((camp, i) => {
      const { skill, difficulty } = testDeRegle('bras-de-fer-en-ville', TESTS_DU_BRAS_DE_FER[i], cat);
      const enFace = membres[1 - i][0];
      const face = i === 0 && enFace ? { skill, vsStatus: actorStatus(enFace, cat) } : undefined;
      const reaction = face && reactionAuStatutActive(face, cat) ? reactionAuStatutDe(deSansFenetre(deDeReactionAuStatut(cat), battleRng()), cat) : undefined;
      const duStatut = (h: Combatant) => face && lignesDuStatut(s, { lieu }, h, { ...face, monde: undefined, reaction }, cat);
      return garanti(monoStep({
        id: `bras-de-fer-${lieu}-${i}`, kind: 'brasDeFer', label: dataLabel(listeEt(camp.map((id) => designeLaCompagnie(s, id).nom))),
        difficulty, stake, groupe: { membres: membres[i] },
        test: (h) => {
          const l = duStatut(h);
          return [{ test: { skill }, ...(l ? { surLaCible: l.mods, sources: l.sources } : {}) }];
        },
        ligne: { surLeDR: (h) => [...lignesDuNombre(debout[i], debout[1 - i], cat), ...(duStatut(h)?.modsDR ?? [])] },
        meta: { lieu, compagnies: [...camp], differeLaSuite: true },
      }, cat), lieu, 'Test du bras de fer');
    });
  });
  const avant = comptePorteursDeSuite(get());
  if (steps.length) openSequence(get, set, { title: garanti(entreeDe('regles', REGLE_DU_BRAS_DE_FER.id, cat), REGLE_DU_BRAS_DE_FER.id, 'règle du bras de fer').label, purpose: 'test', steps });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'cloreApresLesRixes' }]);
}

/** La compagnie `c` établie, sans camp encore, là où elle se tient. */
const aSonCamp = (c: Compagnie): Compagnie => (c.camp === undefined && c.position ? { ...c, camp: c.position.lieu } : c);

/** Sous `ReglageDuTour.depuisLeCamp`, les affaires du tour réglées, chaque compagnie qui garde un membre vivant rentre à son camp (`campDe`), ou l'établit où son
 *  ordre `camper` l'a menée sans défaite : elle quitte son trajet et son logement, et se loge au camp. Vaincue à son camp, elle l'y reste ; son repaire perdu, elle se replie (`repliDe`), dit au journal. MyEdO/game#7875 */
function rentrerAuxCamps(get: Get, set: Set): void {
  if (!get().reglageDuTour?.depuisLeCamp) return;
  const { ordres } = get().tourDeCampagne!;
  for (const { id } of get().compagnies) {
    const c = compagnieParId(get(), id)!;
    const ancien = campDe(get(), c);
    if (ancien === undefined || c.garde || !aUnMembreVivant(get(), id)) continue;
    const ordre = ordres[id];
    const voulu = ordre?.verbe === 'camper' && c.position?.lieu === ordre.lieu && !c.vaincue ? ordre.lieu : ancien;
    const repli = repliDe(get(), c, voulu), camp = repli ?? voulu;
    if (repli !== undefined) journaliser(get, { genre: 'repli', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), repaire: designeLeLieu(get().worldMap, voulu), camp: designeLeLieu(get().worldMap, repli) });
    changerLaCompagnie(set, id, (x) => ({ ...x, camp }));
    if (c.position?.lieu === camp) continue;
    avecLeTour(set, (tour) => ({ ...tour, trajets: sansLaCompagnie(tour.trajets, id) }));
    gagner(get, set, id, camp);
  }
}

/** La compagnie `id` quitte son logement et se loge au lieu `lieu`, sans route ni jour. */
function gagner(get: Get, set: Set, id: IdDeCompagnie, lieu: IdDeLieu): void {
  quitterLeLogement(get, set, id);
  deplacer(get, set, id, { lieu });
  logerLaCompagnieASonLieu(get, set, id);
}

/** Le refus de passer chez soi, de la compagnie `compagnie` au lieu `lieu` : celui d'un ordre (`refusDOrdonner`), ou un lieu qui n'est ni son camp ni à elle
 *  (`lieuxChezSoi`) ; `null` : elle y passe. PUR. MyEdO/game#7875 */
export function refusDePasserChezSoi(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, lieu: IdDeLieu): RaisonDuRefus | null {
  const c = compagnieParId(s, compagnie);
  return refusDOrdonner(s, compagnie, TENIR) ?? (c && lieuxChezSoi(s, c).some((p) => p.id === lieu) ? null : { motif: 'ordreNonOffert' });
}

/** Ce qui empêche la compagnie `compagnie` d'envoyer un éclaireur au lieu `lieu` avant son ordre du tour (`refusDEclairer`) ; `null` : il part. PUR. MyEdO/game#7875 */
export const refusDEnvoyerUnEclaireur = (s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, lieu: IdDeLieu): RaisonDuRefus | null =>
  refusDOrdonner(s, compagnie, TENIR) ?? refusDEclairer(s, compagnie, lieu);

/** Le temps que passent à terre les vaincus sans secours (`agoniseSansSecours`) avant la clôture du tour. Valeur maison. MyEdO/game#7875 */
const MINUTES_DE_LA_DEROUTE = 60;

/** Une compagnie tenue par un siège a-t-elle un membre qui se vide de son sang (`saigneAuRound`) et plus personne debout pour le panser ? PUR. MyEdO/game#7875 */
const agoniseSansSecours = (s: Jeu): boolean => s.compagnies.some(({ id }) =>
  estTenueParUnSiege(s, id) && !aUnMembreDebout(s, id) && effectifDeLaCompagnie(s, id).some(saigneAuRound));

/** La suite du tour après ses bras de fer : la première rixe en attente, résumée si elle peut l'être (`resumerLaRencontre`) ; sans elle, l'agonie des vaincus sans secours (`agoniseSansSecours`), ses morts dits depuis `morts`, les éclaireurs puis les bandes rentrés (`rentrerLesEclaireurs`, `rentrerAuxCamps`), ce
 *  que rapporte chaque lieu (`rapporterLeLieu`), dans l'ordre de la carte, les chasses du tour (`chasserLeTour`), sa justice (`jugerLeTour`), la solde de ses troupes (`solderLesTroupes`), ses sièges (`tenirLesSieges`), ses rumeurs (`prendreLesNouvelles`) et sa clôture
 *  (`cloreLeTour`). */
function cloreApresLesRixes(get: Get, set: Set, morts?: readonly string[]): void {
  if (get().tourDeCampagne!.rencontres.length) return resumerLaRencontre(get, set);
  if (morts) journaliserLesMorts(get, new Set(morts));
  else if (agoniseSansSecours(get())) {
    return cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes: MINUTES_DE_LA_DEROUTE }, { verbe: 'cloreApresLesRixes', morts: [...mortsDesCompagnies(get())] }]);
  }
  rentrerLesEclaireurs(get, set);
  rentrerAuxCamps(get, set);
  cloturer(get, set, undefined, [
    ...(get().worldMap?.places ?? []).flatMap((p) => (p.rapporte ? [{ verbe: 'rapporterLeLieu', lieu: p.id } as const] : [])),
    { verbe: 'chasserLeTour' },
    { verbe: 'jugerLeTour' },
    { verbe: 'solderLesTroupes' },
    { verbe: 'tenirLesSieges' },
    { verbe: 'prendreLesNouvelles' },
    { verbe: 'cloreLeTour' },
  ]);
}

/** L'après d'une rixe `r` à l'issue `issue` : son fait `issue` au journal, ses morts s'il en est ; le camp vaincu cède la place (`cederLaPlace`), une impasse ne fait rien ; puis la suite du tour
 *  (`cloreApresLesRixes`). Ni lieu pris, ni prisonnier, ni Expérience. Valeur maison. LDB 18 l.30 ; MyEdO/game#7194 */
function finirLaRixe(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }>, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue'], morts: ReadonlySet<string>): void {
  const camps = vainqueurEtVaincu(r, issue);
  journaliser(get, { genre: 'issue', numero: get().tourDeCampagne!.numero, ...designeOu(get(), r), vainqueurs: camps && camps[0].map((c) => designeLaCompagnie(get(), c)), origine: r.fait });
  journaliserLesMorts(get, morts);
  if (camps) cederLaPlace(get, set, camps[0], camps[1]);
  avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
  cloreApresLesRixes(get, set);
}

/** Le camp `perdant` cède la place au camp `gagnant` (`vaincreAuLieu`), et ses factions en gardent rancune (`noterEntreLesCamps`). CRB 028 l.158 */
function cederLaPlace(get: Get, set: Set, gagnant: readonly IdDeCompagnie[], perdant: readonly IdDeCompagnie[]): void {
  vaincreAuLieu(get, set, gagnant, perdant);
  noterEntreLesCamps(get, set, perdant, gagnant, 'aCede');
}

/** La compagnie de l'IA `id`, dont un recherché échappe à qui le chasse, gagne le premier lieu voisin par ses routes ouvertes
 *  (`routesOuvertes`), sans délai, et s'y loge (`logerLaCompagnieASonLieu`) ; une compagnie d'un joueur reste où elle est, seule la
 *  poursuite a échoué. Valeur maison du tour. DSLF 104 l.17 ; MyEdO/game#7467 */
function fuirAuLieuVoisin(get: Get, set: Set, id: IdDeCompagnie): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie du fuyard');
  const ici = c.position?.lieu;
  const [route] = c.pilotage && ici ? routesOuvertes(get(), id)(ici) : [];
  if (!route || !ici) return;
  quitterLeLogement(get, set, id);
  deplacer(get, set, id, { lieu: otherEnd(route, ici) });
  logerLaCompagnieASonLieu(get, set, id);
}

/** Le rapport d'un lieu attend-il la séquence en cours ? Des Expositions seules ne le retiennent pas : celles de tous les lieux du tour
 *  tiennent en une fenêtre. MyEdO/game#7875 */
const unLieuAttend = (s: Jeu): boolean => sequenceEnAttente(s) && !nAttendQueDesExpositions(s);

/** Ce que rapporte le lieu `lieu` (`MapPlace.rapporte`) à la bande qui le tient, présente ou non : parmi les compagnies que
 *  désigne son tenant (`tenantDeLaCompagnie`) et qui ont un membre debout (`membresDebout`), celle qui se tient au lieu,
 *  sinon la première ; le Flow porté par son membre debout de moindre Corruption, le premier
 *  à égalité, chaque Exposition qu'il doit encore (`expositionsDues`) comptée à son pire gain
 *  (`corruptionGain`), puis son rapport (`direLeRapport`). Sans elle, rien. MyEdO/game#7431 */
function rapporterLeLieu(get: Get, set: Set, lieu: IdDeLieu): void {
  const s = get();
  const place = garanti(placeById(s.worldMap!, lieu), lieu, 'lieu qui rapporte');
  const tenant = tenantDe(s, { lieu });
  const tenantes = s.compagnies.filter((c) => tenantDeLaCompagnie(s, tenant, c) && aUnMembreDebout(s, c.id));
  const c = tenantes.find((x) => x.position?.lieu === lieu) ?? tenantes[0];
  if (!c) return;
  const dues = expositionsDues(s);
  const corruption = (h: Combatant) => dues.reduce((n, due) => (due.heroId === h.id ? n + corruptionGain(due.level, false, 0, catalogueDu(s), due.surEchec) : n), h.corruption ?? 0);
  const porteur = membresDebout(s, c.id).reduce((moindre, h) => (corruption(h) < corruption(moindre) ? h : moindre));
  const avant = { argent: bourseBrass(porteur), objets: comptesDesObjets(porteur) };
  const applique = runFlow(get, set, garanti(place.rapporte, lieu, 'ce que rapporte le lieu'), place.label, { heroId: porteur.id });
  cloturer(get, set, applique, [{ verbe: 'direLeRapport', lieu, compagnie: c.id, porteur: porteur.id, avant }]);
}

/** Les unités de chaque objet du catalogue que porte le héros `h` (`unitesDeLObjet`), par id de trapping. PUR. */
const comptesDesObjets = (h: Combatant): Record<string, number> =>
  objetsAuMonde(h).reduce<Record<string, number>>((n, it) => (it.trappingId === undefined ? n : { ...n, [it.trappingId]: (n[it.trappingId] ?? 0) + unitesDeLObjet(it) }), {});

/** Ce que le lieu a rapporté (`rapporterLeLieu`) : fait `rapport` au journal, l'argent et les objets que son porteur a de plus qu'`avant`, puis le partage de l'argent
 *  (`partagerLeGain`). MyEdO/game#7431 */
function direLeRapport(get: Get, set: Set, { lieu, compagnie, porteur, avant }: Extract<Cloture, { verbe: 'direLeRapport' }>): void {
  const s = get();
  const h = membreParId(s, porteur);
  if (!h) return;
  const objets = Object.entries(comptesDesObjets(h)).flatMap(([id, n]) => {
    const recus = n - (avant.objets[id] ?? 0);
    return recus > 0 ? [{ id, nom: garanti(entreeDe('trappings', id, catalogueDu(s)), id, 'objet rapporté').label, n: recus }] : [];
  });
  journaliser(get, { genre: 'rapport', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), compagnie: designeLaCompagnie(s, compagnie), argent: Math.max(0, bourseBrass(h) - avant.argent), objets });
  get().ecrireAuJournal(partagerLeGain(get, set, porteur, avant.argent), compagnie);
}

/** Ce qui fait tenir une compagnie au monde `s` : une place, qu'elle tient un nœud de la carte
 *  (`compagniesQuiTiennent`, `noeudsDuLieu`) ou un poste (`Compagnie.travail`) ; un objectif de la pile qu'elle porte
 *  (`memeCleDObjectif`) ou qu'elle pose (`Objective.poseur`) ; un grief qu'elle détient (`griefsDuMonde`) ou qui l'a levée
 *  (`Compagnie.pilotage.grief`), tant qu'il vit et poursuit une cible (`ciblesDuGrief`) ; un membre détaché qu'elle
 *  emploie (`detachesDeLaCompagnie`) ; un des siens en geôle (`EtatDeJeu.detenus`) ou recherché
 *  (`mandatsOuverts`). PUR. MyEdO/game#7022 ; MyEdO/game#7129 */
function tientAuMonde(s: Jeu & Partial<CatalogueDeLaPartie>): (c: Compagnie) => boolean {
  const places = compagniesQuiTiennent(s, (s.worldMap?.places ?? []).flatMap(noeudsDuLieu));
  const griefs = griefsDuMonde(s);
  const recherches = new Set(mandatsOuverts(s).map((m) => m.compagnie));
  const detenteurs = new Set(griefs.map((g) => g.compagnie));
  const poursuivis = new Set(griefs.filter((g) => ciblesDuGrief(s, g).length > 0).map((g) => g.objet.uid));
  return (c) => places.has(c.id) || c.travail !== undefined
    || s.objectives.some((o) => o.poseur === c.id || memeCleDObjectif(o, { id: o.id, porteur: { compagnie: c.id } }))
    || detenteurs.has(c.id) || (c.pilotage?.grief !== undefined && poursuivis.has(c.pilotage.grief.objet))
    || detachesDeLaCompagnie(s, c.id).length > 0 || s.detenus.some((d) => d.compagnie === c.id) || recherches.has(c.id);
}

/** La date de la liberté, à la clôture du tour d'un jeu qui règle l'oubli (`ReglageDuTour.oubli`) : chaque compagnie
 *  pilotée qui ne tient rien (`tientAuMonde`) et n'a pas sa date la reçoit, `gameTime`
 *  (`Compagnie.pilotage.libreDepuis`) ; chaque compagnie qui tient perd la sienne. MyEdO/game#7022 */
function daterLesCompagniesLibres(get: Get, set: Set): void {
  const s = get();
  if (s.reglageDuTour!.oubli === undefined) return;
  const tient = tientAuMonde(s);
  set((etat: Jeu) => ({ compagnies: etat.compagnies.map((c) => {
    if (!c.pilotage) return c;
    if (!tient(c)) return c.pilotage.libreDepuis === undefined ? { ...c, pilotage: { ...c.pilotage, libreDepuis: s.gameTime } } : c;
    const { libreDepuis: _tient, ...pilotage } = c.pilotage;
    return { ...c, pilotage };
  }) }));
}

/** La compagnie pilotée `c` de `s` est-elle oubliée : hors expédition (`Compagnie.pilotage.expedition`) et d'une compagnie franche, libre
 *  (`libreDepuis`) depuis au moins le délai d'oubli du réglage (`ReglageDuTour.oubli`). PUR. MyEdO/game#7022 */
function oubliee(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): boolean {
  const oubli = s.reglageDuTour!.oubli;
  const depuis = c.pilotage?.libreDepuis;
  return oubli !== undefined && depuis !== undefined && !c.franche && !c.pilotage!.expedition
    && s.gameTime - depuis >= dureeEnJours(oubli, catalogueDu(s)) * MINUTES_PER_DAY;
}

/** La compagnie `c` de `s`, levée pour un grief (`Compagnie.pilotage.grief`), est-elle rentrée : son grief sans motif
 *  actif (`lieuxDuGrief`), elle se tient à son foyer ou à un lieu de sa faction (`estUnLieuDeSaFaction`). PUR.
 *  Lustria 85 l.27 ; MyEdO/game#7224 */
function aRentre(s: Jeu, c: Compagnie): boolean {
  const lieu = c.position?.lieu;
  const grief = c.pilotage?.grief;
  return grief !== undefined && lieu !== undefined && lieuxDuGrief(s, c) === undefined && (lieu === grief.site || estUnLieuDeSaFaction(s, c, lieu));
}

/** Retire la compagnie `c` de l'état, ce qu'elle et ses morts laissent soldé (`solderCeQuiSEnVa`), avec elle son trajet, son ordre, les ordres de la pister, ses rumeurs, les possessions de ses membres et leurs objectifs,
 *  ses morts nommés retenus (`Jeu.personnagesTenus`) ; sa faction sans plus aucune compagnie ni levée au réglage
 *  (`ReglageDuTour.levees`), chaque lieu dont le tenant la désigne (`tenantDeLaCompagnie`) et qui ne compte plus d'homme en
 *  armes (`MapPlace.effectif`) perd son tenant ; ses établissements gardent le leur. Ses détenus passent à une compagnie de
 *  la faction de `heritiere` (`reprendreLesDetenus`), les captifs qu'elle gardait sont délivrés, les rançons qu'elle a payées versées (`verserLesRanconsDe`). MyEdO/game#7224 ; MyEdO/game#7672 */
function retirerDeLEtat(get: Get, set: Set, c: Compagnie, heritiere: Parameters<typeof reprendreLesDetenus>[1]): void {
  delivrerLesCaptifsDe(get, set, [c.id]);
  verserLesRanconsDe(get, set, c);
  const { id } = c;
  const membres = new Set(idsDesMembres(c));
  solderCeQuiSEnVa(get, set, id, membres);
  const s = get();
  const morts = nommesPlaces(effectifDeLaCompagnie(s, id).filter((h) => h.dead), s.catalogue);
  const reste = ({ porteur }: Pick<Objective, 'porteur'>): boolean => !porteur || ('compagnie' in porteur ? porteur.compagnie !== id : !membres.has(porteur.heros));
  const eteinte = c.faction !== undefined && !s.reglageDuTour?.levees?.[c.faction] && !s.compagnies.some((x) => x.id !== id && x.faction === c.faction);
  const liberes = eteinte ? (s.worldMap?.places ?? []).filter((p) => tenantDeLaCompagnie(s, tenantDe(s, { lieu: p.id }), c) && nombreDHommes(p.effectif) === 0).map((p) => [cleDuNoeud({ lieu: p.id }), null]) : [];
  set((etat: Jeu) => ({
    compagnies: etat.compagnies.filter((x) => x.id !== id), possessions: etat.possessions.filter((p) => !membres.has(p.ownerId)),
    tenants: { ...etat.tenants, ...Object.fromEntries(liberes) }, rumeurs: etat.rumeurs.filter((r) => r.porteur !== id),
    personnagesTenus: [...etat.personnagesTenus, ...morts],
    objectives: etat.objectives.filter(reste), objectifsSoldes: etat.objectifsSoldes.filter(reste), etapesFranchies: etat.etapesFranchies.filter(reste),
  }));
  avecLeTour(set, (tour) => ({
    ...tour, trajets: sansLaCompagnie(tour.trajets, id),
    ordres: Object.fromEntries(Object.entries(tour.ordres).filter(([c2, o]) => c2 !== id && !(o?.verbe === 'pister' && o.proie === id))),
  }));
  reprendreLesDetenus(set, heritiere);
}

/** Retire de l'état une compagnie dont le groupe a pris la tête (`retirerDeLEtat`), son logement clos (`quitterLeLogement`). MyEdO/game#7860 */
const absorber = (get: Get, set: Set) => (c: Compagnie): void => {
  quitterLeLogement(get, set, c.id);
  retirerDeLEtat(get, set, c, garanti(compagnieParId(get(), get().compagnieDuGroupe), c.id, 'compagnie du groupe'));
};

/** La compagnie `id` rejoint les hommes de son lieu (`rejoindreSonLieu`), fait `garnison-rejointe` au journal, et quitte
 *  l'état (`retirerDeLEtat`), son logement clos (`quitterLeLogement`). MyEdO/game#7672 */
function rejoindreLesHommes(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const c = compagnieParId(s, id)!;
  quitterLeLogement(get, set, id);
  const hommes = rejoindreSonLieu(get, set, c);
  journaliser(get, { genre: 'garnison-rejointe', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), lieu: designeLeLieu(s.worldMap, c.position!.lieu), ...(groupeVoitLaGarde(s, c.position!.lieu) ? { hommes } : {}) });
  retirerDeLEtat(get, set, c, c);
}

/** La dissolution, avant la clôture du tour : chaque compagnie pilotée, hors de celle qui attend un prisonnier (`aDesCaptifs`), dont les hommes sans chef rentrent (`rentrerAuLieu`), que la mort a vidée (`videeParLaMort`), ou
 *  née cachée (`LeveeDeFaction.cachee`) sans plus un membre recherché (`Casier.mandats`), ou sans plus un membre et qui ne tient rien (`tientAuMonde`) sous un réglage sans oubli (`ReglageDuTour.oubli`), à un lieu ou en marche, sinon rentrée (`rentree`), sinon que le jeu oublie (`oubliee`), où qu'elle soit, clôt son logement
 *  (`quitterLeLogement`) et sort de l'état, son trajet, son expédition et les possessions de ses membres avec elle. Vidée
 *  par la mort : fait `dissolution` au journal, où elle se tenait (son lieu, ou la route de son trajet), et, en
 *  expédition, fait `expedition-perdue` à l'origine de son départ. Rentrée : fait `reponse-rentree` à son lieu. Oubliée :
 *  fait `oubli`, ses membres vivants et où elle se tenait, sur la carte. Ses
 *  hommes vivants venus de l'effectif d'un lieu y rentrent (`rentrerAuLieu`), et elle sort de l'état (`retirerLaCompagnie`) ; une équipe de trop (`equipeDeTrop`) sort de même, ses hommes à leur repaire (`rentrerAuRepaire`), fait `equipe-rentree`. Ses détenus passent à une autre compagnie
 *  de sa faction, sans elle, ou d'une compagnie née cachée, quittent le jeu (`reprendreLesDetenus`) ; celle-ci sort sans un fait.
 *  MyEdO/game#5959, MyEdO/game#7014, MyEdO/game#7022, MyEdO/game#7129, MyEdO/game#7224, MyEdO/game#7467 */
function dissoudreLesCompagnies(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    const s = get();
    const c = compagnieParId(s, id)!;
    const videe = estVidee(s, c);
    const rentree = !videe && c.pilotage !== undefined && aRentre(s, c);
    const cause = videe ? 'videe' : rentree ? 'rentree' : equipeDeTrop(s, c) ? 'deTrop' : oubliee(s, c) ? 'oubliee' : null;
    if (c.pilotage && aDesCaptifs(s, id) && nombreDHommes(c.effectif) > 0 && !effectifDeLaCompagnie(s, id).some((h) => !h.dead)) {
      rentrerAuLieu(get, set, { ...c, reserve: [] }, s.tourDeCampagne!.trajets[id]?.vers.lieu);
      set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, ({ effectif: _effectif, ...reste }) => reste) }));
    }
    if (c.pilotage && cause && !aDesCaptifs(s, id)) retirerLaCompagnie(get, set, id, cause);
  }
}

/** Où le tour trouve la compagnie `c` de `s` : le nœud de sa position, ou la route de son trajet ; `null` hors de la carte. */
function ouDeLaCompagnie(s: Jeu, c: Compagnie): OuDeLaRencontre | null {
  const trajet = s.tourDeCampagne?.trajets[c.id];
  return c.position ? { lieu: c.position } : trajet ? { route: trajet.route } : null;
}

/** La levée de la faction de `c` la fait-elle naître cachée (`LeveeDeFaction.cachee`) ? */
const neeCachee = (s: Jeu, c: Compagnie): boolean => c.faction !== undefined && s.reglageDuTour!.levees?.[c.faction]?.cachee === true;

/** La compagnie `c` de `s`, à un lieu ou en marche, est-elle vidée : par la mort (`videeParLaMort`) ; née cachée
 *  (`neeCachee`), sans plus aucun membre recherché ; sinon sans effectif, dans un jeu sans oubli et quand elle ne tient
 *  plus au monde (`tientAuMonde`). PUR. */
const estVidee = (s: Jeu, c: Compagnie): boolean => ouDeLaCompagnie(s, c) !== null && (videeParLaMort(s, c.id) || (neeCachee(s, c)
  ? !effectifDeLaCompagnie(s, c.id).some((h) => h.casier?.mandats?.length)
  : !effectifDeLaCompagnie(s, c.id).length && s.reglageDuTour!.oubli === undefined && !tientAuMonde(s)(c)));

/** La compagnie `id`, hors du groupe, sort de l'état (`retirerDeLEtat`) : son logement clos (`quitterLeLogement`), le fait
 *  de sa `cause` au journal, vidée, rentrée, de trop ou oubliée (`dissoudreLesCompagnies`), ou sa bande qui quitte la
 *  partie, ses hommes venus de l'effectif d'un lieu rentrés (`rentrerAuLieu`), et ceux d'une équipe non vidée à leur
 *  repaire (`rentrerAuRepaire`). MyEdO/game#7129 ; MyEdO/game#5325 */
export function retirerLaCompagnie(get: Get, set: Set, id: IdDeCompagnie, cause: 'videe' | 'rentree' | 'deTrop' | 'oubliee' | 'quittee'): void {
  const s = get();
  const c = garanti(compagnieParId(s, id), id, 'compagnie qui sort de la partie');
  const numero = s.tourDeCampagne?.numero;
  const ou = ouDeLaCompagnie(s, c);
  quitterLeLogement(get, set, id);
  const compagnie = designeLaCompagnie(s, id);
  const expedition = c.pilotage?.expedition;
  const repaire = c.pilotage?.equipe;
  const auRepaire = cause !== 'videe' && repaire !== undefined && niveauDe(s, repaire) > 0;
  if (numero === undefined) get().ecrireAuJournal(entreeDeNarration(dire('tour.journal.bandePartie', { compagnie: compagnie.nom })));
  else if (cause === 'rentree') journaliser(get, { genre: 'reponse-rentree', numero, compagnie, lieu: designeLeLieu(s.worldMap, c.position!.lieu) });
  else if (cause === 'quittee') journaliser(get, { genre: 'bande-partie', numero, compagnie });
  else if (cause !== 'videe') {
    if (!auRepaire) journaliser(get, { genre: 'oubli', numero, compagnie, membres: effectifDeLaCompagnie(s, id).flatMap((h) => (h.dead ? [] : [{ id: h.id, nom: nomDe(h) }])), ...(ou ? designeOu(s, ou) : {}) });
  } else if (!neeCachee(s, c)) {
    journaliser(get, { genre: 'dissolution', numero, compagnie, ...designeOu(s, ou!) });
    if (expedition) journaliser(get, { genre: 'expedition-perdue', numero, compagnie, site: designeLeLieu(s.worldMap, expedition.site), origine: expedition.fait });
  }
  rentrerAuLieu(get, set, c, s.tourDeCampagne?.trajets[id]?.vers.lieu);
  retirerDeLEtat(get, set, c, neeCachee(s, c) ? { id } : c);
  const rentres = rentrerAuRepaire(get, set, c);
  if (auRepaire && numero !== undefined) journaliser(get, { genre: 'equipe-rentree', numero, compagnie, lieu: designeLeLieu(s.worldMap, repaire.lieu), ...(groupeVoitLaGarde(get(), repaire.lieu) ? { hommes: rentres } : {}) });
}

/** Le lieu où la faction `faction` lève une compagnie dans le monde `s` : parmi les lieux de la faction
 *  (`lieuDeLaFaction`) où ne se tient aucune compagnie en lice (`enLice`) avec qui elle s'y bat (`seBattent`), celui où
 *  elle compte le moins de compagnies, égalité par l'ordre de `worldMap.places`, hors d'un lieu dont la garnison n'a pas
 *  plus de `hommes` hommes à lui donner (`hommesAMobiliser`) ; `undefined` sans tel lieu. PUR.
 *  MyEdO/game#5959, MyEdO/game#6501, MyEdO/game#7191, MyEdO/game#7672 */
function lieuDeLaLevee(s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'>, hommes: number): IdDeLieu | undefined {
  const monde = { worldMap: s.worldMap, tenants: s.tenants, ...relationsDe(s) };
  const battent = seBattent(s);
  let choisi: { lieu: IdDeLieu; siennes: number } | undefined;
  for (const { id: lieu } of s.worldMap?.places ?? []) {
    const presentes = s.compagnies.filter((c) => c.position?.lieu === lieu);
    if (!lieuDeLaFaction(monde, { faction }, lieu) || hommesAMobiliser(s, { faction, position: { lieu } }) <= hommes || presentes.some((c) => enLice(s, c) && battent({ faction }, c, { lieu }))) continue;
    const siennes = presentes.filter((c) => c.faction === faction).length;
    if (!choisi || siennes < choisi.siennes) choisi = { lieu, siennes };
  }
  return choisi?.lieu;
}

/** Les lieux où peut se cacher un recherché : ceux dont le tableau d'annonces le plus proche (`tableauLePlusProche`)
 *  est celui du lieu `entour`, sans lui ceux qui en ont un. DSLF 104 l.7 ; MyEdO/game#7467 (maison) */
function cachettes(s: Jeu & CatalogueDeLaPartie, entour: IdDeLieu | undefined): IdDeLieu[] {
  const tableauDe = (lieu: IdDeLieu) => tableauLePlusProche(s, { lieu })?.lieu;
  const tableau = entour && tableauDe(entour);
  return (s.worldMap?.places ?? []).map((p) => p.id).filter((l) => {
    const sien = tableauDe(l);
    return sien !== undefined && (entour === undefined || sien === tableau);
  });
}

/** Le genre du dé de la cachette d'une levée. MyEdO/game#7467 */
const CACHETTE = 'cacherLaLevee';

/** Tire parmi `lieux` la cachette de la première compagnie de `levee`, au 1dN du monde, sa face au flux de l'état du
 *  tirage (`sourceDeLaGraine`) : l'étape s'arrête au siège du monde quand il fixe ses dés (`attendUnVraiChoix`), et son applier
 *  reprend la levée ; son tirage n'est dit que loin du groupe (`rowSurface: 'tirages'`). MyEdO/game#7467 ; #7589 */
function tirerLaCachette(get: Get, set: Set, levee: Extract<Cloture, { verbe: 'leverDesCompagnies' }>, lieux: readonly IdDeLieu[]): void {
  const rang = get().compagnies.length;
  const label = t('tour.cachette');
  const spec = { n: 1, sides: lieux.length };
  const etape = garanti(dieStep({
    id: idDansLaSequence(get, `${CACHETTE}-${levee.faction}-${rang}`), kind: CACHETTE, label, icon: 'navigation/des', worldOwner: true,
    spec, forcedRoll: sourceDeLaGraine([battleRng().graine(), 'cachette', rang].join(':'))(spec, label),
    meta: { leveeCachee: [levee], differeLaSuite: true },
  }), levee.faction, 'dé de la cachette');
  runCascadeImmediate(get, set, [etape], { title: label, purpose: 'sequence', rowSurface: 'tirages', arret: 'vraisChoix' });
}

/** Les levées échues à la clôture du tour : pour chaque faction du réglage (`ReglageDuTour.levees`), dans leur ordre,
 *  autant de compagnies que la fenêtre du tour, de son début à `gameTime`, franchit de multiples de son rythme ; rien pour
 *  la faction qui doit une réponse à ce tour (`reponseDue`). MyEdO/game#5959 ; MyEdO/game#7770 */
function leveesEchues(s: Jeu & CatalogueDeLaPartie): Extract<Cloture, { verbe: 'leverDesCompagnies' }>[] {
  const { gameTime, tourDeCampagne, reglageDuTour, catalogue } = s;
  const enReponse = new Set(griefsDuMonde(s).flatMap((g) => reponseDue(s, g)?.lese ?? []));
  return leveesDu(reglageDuTour!).filter(([faction]) => !enReponse.has(faction)).map(([faction, { rythme }]) => {
    const periode = dureeEnJours(rythme, catalogue) * MINUTES_PER_DAY;
    return { verbe: 'leverDesCompagnies', faction, nombre: Math.floor(gameTime / periode) - Math.floor(tourDeCampagne!.debut / periode) };
  });
}

/** Qui quitte les rangs de la faction `faction` : hors des engagés à gages, le dernier venu de sa compagnie en lice
 *  (`enLice`), à un lieu, qui compte le plus de membres debout, jamais son seul ; `undefined` sans telle compagnie. PUR. MyEdO/game#7467 (maison) */
function transfuge(s: Jeu, faction: Id<'faction'>): string | undefined {
  const rangs = maxBy(s.compagnies.filter((c) => c.faction === faction && c.position && enLice(s, c)).map((c) => membresDebout(s, c.id).filter((h) => !h.gages)), (m) => m.length)?.item ?? [];
  return rangs.length > 1 ? rangs[rangs.length - 1].id : undefined;
}

/** Lève `nombre` compagnies de la faction `faction` à sa levée du réglage (`ReglageDuTour.levees`), l'une après l'autre,
 *  chacune sous son plafond (les compagnies de la faction) et à son lieu (`lieuDeLaLevee`, `poserUneCompagnie`), son fait
 *  `levee` au journal ; cachée (`LeveeDeFaction.cachee`), à une cachette (`cachettes`, à l'entour de `entour`) que tire son
 *  dé (`tirerLaCachette`), `lieu` une fois tirée, sans fait. Les
 *  ops `puis` de la levée se jouent sur son premier membre (`jouerLesOpsDuTour`), et les suivantes sont confiées à leur suite.
 *  Rien sans levée, ni lieu, ni transfuge (`LeveeDeFaction.transfugeDe`). Ses recrues se tirent par la porte (`engagerLEffectifDeDepart`). MyEdO/game#5959 ; #6118 ; #7009 ;
 *  MyEdO/game#7467 */
function leverDesCompagnies(get: Get, set: Set, demande: Extract<Cloture, { verbe: 'leverDesCompagnies' }>): void {
  const { faction, nombre, entour } = demande;
  const s = get();
  const levee = s.reglageDuTour?.levees?.[faction];
  if (nombre <= 0 || !levee || leveeAuPlafond(s, faction)) return;
  const deserteur = levee.transfugeDe && transfuge(s, levee.transfugeDe);
  if (levee.transfugeDe && deserteur === undefined) return;
  const lieux = levee.cachee ? cachettes(s, entour) : [];
  if (demande.lieu === undefined && lieux.length > 1) return tirerLaCachette(get, set, demande, lieux);
  const lieu = demande.lieu ?? (levee.cachee ? lieux[0] : lieuDeLaLevee(s, faction, s.profilsDeCompagnie[levee.profil].effectif));
  if (lieu === undefined) return;
  const id = poserUneCompagnie(get, set, levee.label, levee.profil, faction, lieu, {}, deserteur);
  if (levee.cachee) set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, cachee: true })) }));
  else journaliser(get, { genre: 'levee', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, lieu) });
  const [premier] = effectifDeLaCompagnie(get(), id);
  const suite: Suite = [{ verbe: 'leverDesCompagnies', faction, nombre: nombre - 1, ...(entour === undefined ? {} : { entour }) }];
  if (levee.puis && premier) jouerLesOpsDuTour(get, set, { heros: premier.id, label: levee.label, ops: levee.puis }, suite);
  else cloturer(get, set, undefined, suite);
}

/** La réponse que le grief détenu `g` doit à ce tour dans le monde `s` : il désigne une puissance lésée
 *  au site de sa prise, poursuit une compagnie (`ciblesDuGrief` : qui le détient, qui l'a pris), est mûr (`reponse-au-pillage-delai` jours après sa prise), nulle
 *  compagnie en lice (`enLice`) ne porte son objet pour grief (`Compagnie.pilotage.grief`), ses réponses
 *  (`levees`) restent sous une, plus les relèves (`reponse-au-pillage-releves`) d'une activité à `releve`, et le site a un
 *  homme à donner (`hommesAMobiliser`) ; la compagnie que le réglage associe à son activité de poursuite
 *  (`ReglageDuTour.reponses`), `undefined` sans elle. PUR. Lustria 85 l.23-51 ; MyEdO/game#6501 ; MyEdO/game#7770 */
function reponseDue(s: Jeu & Partial<CatalogueDeLaPartie>, g: GriefDetenu) {
  const cat = catalogueDu(s);
  const { lese, site, poursuite, depuis, levees = 0 } = g.grief;
  const delai = regleActive('reponse-au-pillage-delai', cat);
  const reponse = s.reglageDuTour!.reponses?.[poursuite];
  const def = activityById(poursuite, cat);
  if (delai === undefined || !reponse || !def || lese === undefined || site === undefined) return undefined;
  const releves = def.poursuite?.releve ? regleActive('reponse-au-pillage-releves', cat) ?? 0 : 0;
  const due = s.gameTime >= depuis + dureeEnJours(delai, cat) * MINUTES_PER_DAY && levees < 1 + releves && ciblesDuGrief(s, g).length > 0
    && !s.compagnies.some((c) => c.pilotage?.grief?.objet === g.objet.uid && enLice(s, c)) && hommesAMobiliser(s, { faction: lese, position: { lieu: site } }) > 0;
  return due ? { reponse, def, lese, site } : undefined;
}

/** Les réponses aux griefs, à la clôture du tour : chaque grief détenu (`griefsDuMonde`) qui en doit une (`reponseDue`) fait
 *  lever à sa puissance lésée, au site de la prise (`poserUneCompagnie`), sa compagnie, sans richesse de départ
 *  (`sansRichesseDeDepart`), qui porte l'objet pour grief, le site pour foyer ;
 *  une réponse de plus à chaque grief détenu de même poursuite, même site et même détenteur, et le fait `levee`, le grief
 *  pour cause, au journal. Lustria 85 l.23-51 ; MyEdO/game#6501 ; MyEdO/game#7208 */
function leverLesReponses(get: Get, set: Set): void {
  for (const { objet: { uid } } of griefsDuMonde(get())) {
    const s = get();
    const g = garanti(griefsDuMonde(s).find((x) => x.objet.uid === uid), uid, 'grief détenu');
    const due = reponseDue(s, g);
    if (!due) continue;
    const { reponse, def, lese, site } = due;
    const { poursuite } = g.grief;
    const id = poserUneCompagnie(get, set, reponse.label, reponse.profil, lese, site, { sansRichesseDeDepart: true });
    const suivis = griefsDuMonde(get()).filter((x) => x.compagnie === g.compagnie && x.grief.poursuite === poursuite && x.grief.site === site);
    set(patchDesGriefs(get(), suivis, (x) => ({ ...x, levees: (x.levees ?? 0) + 1 }), catalogueDu(get())));
    set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, pilotage: { ...c.pilotage!, grief: { objet: uid, site } } })) }));
    journaliser(get, {
      genre: 'levee', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, site),
      grief: { objet: { id: uid, nom: g.objet.label }, poursuite: { id: poursuite, nom: def.label } },
    });
  }
}

/** Lève au repaire l'équipe que chacun doit à ce tour (`equipesAEnvoyer`, `poserUneCompagnie`), ses hommes pris à leur poste
 *  (`partirEnEquipe`), et son fait `levee` au journal. MyEdO/game#7728 */
function leverLesEquipes(get: Get, set: Set): void {
  for (const { ref, equipe: { poste, profil, label, faction } } of equipesAEnvoyer(get())) {
    const id = poserUneCompagnie(get, set, label, profil, faction, ref.lieu, { sansRichesseDeDepart: true });
    partirEnEquipe(get, set, id, ref, poste);
    journaliser(get, { genre: 'levee', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, ref.lieu) });
  }
}

/** Les soldats sans maître du tour (`TourDeCampagne.disperses`) se font brigands : ceux d'un lieu rejoignent la plus proche par les routes des bandes de la faction
 *  du réglage (`ReglageDuTour.deserteurs`) dans leur région ; sans elle, ils en forment une à ce lieu, ses membres pris parmi eux ; trop peu pour son profil, ils
 *  quittent le jeu ; fait `deserteurs` au journal. Valeur maison. AA 02 l.103 ; MyEdO/game#7713 */
function formerLesBandes(get: Get, set: Set): void {
  const { disperses } = get().tourDeCampagne!;
  if (!disperses) return;
  avecLeTour(set, ({ disperses: _disperses, ...tour }) => tour);
  const reglage = get().reglageDuTour?.deserteurs;
  if (!reglage) return;
  for (const { lieu, hommes } of disperses) {
    const s = get();
    const region = regionDe(s.worldMap, { lieu })?.id;
    const bandes = s.compagnies.filter((c) => c.faction === reglage.faction && c.pilotage && enLice(s, c));
    const proche = lieuxParDistance(s.worldMap!, lieu).filter((l) => regionDe(s.worldMap, { lieu: l })?.id === region)
      .flatMap((l) => bandes.filter((c) => c.position?.lieu === l))[0]?.id;
    if (proche === undefined && nombreDHommes(hommes) < s.profilsDeCompagnie[reglage.profil].effectif) continue;
    const bande = proche ?? poserUneCompagnie(get, set, reglage.label, reglage.profil, reglage.faction, lieu, { sansRichesseDeDepart: true });
    const enNombre = proche === undefined ? apresLesPertes(hommes, effectifDeLaCompagnie(get(), bande).length) : hommes;
    if (nombreDHommes(enNombre) > 0) set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, bande, (c) => ({ ...c, effectif: reunis(c.effectif ?? {}, enNombre) })) }));
    journaliser(get, {
      genre: 'deserteurs', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), hommes: nombreDHommes(hommes), compagnie: designeLaCompagnie(get(), bande),
      ...(proche === undefined ? { neuve: true } : {}),
    });
  }
}

/** Étape 6, la clôture du tour : le constat du groupe (`checkPartyWiped`, avant que ses
 *  morts ne se dissolvent), les compagnies libres datées (`daterLesCompagniesLibres`), les parts des équipes remises à leur chef (`remettreLesParts`), celles que la mort a vidées,
 *  les réponses rentrées et celles que le jeu oublie dissoutes (`dissoudreLesCompagnies`), les déserteurs mis en bande (`formerLesBandes`), les prisonniers gardés, nourris, rachetés ou relâchés (`garderLesPrisonniers`), les équipes des repaires levées (`leverLesEquipes`), le Guet porté où l'on sévit (`redeployerLesGuets`), les recrues entraînées, puis les chefs et les hommes morts remplacés (`entrainerLesPostes`, `pourvoirLesPostes`, `remplacerLesMorts`), les travaux avancés (`avancerLesTravaux`), puis l'humeur des
 *  habitants comptée (`compterLHumeur`) et suivie, les places approchées (`menerLesApproches`), ce que chacun retient des garnisons (`retenirLesGarnisons`), les travaux ordonnés (`suivreLHumeur`, `ordonnerLesTravaux`), les levées échues
 *  (`leveesEchues`, `leverDesCompagnies`) et le tour suivant (`passerAuTourSuivant`), chacun à la suite du précédent. */
function cloreLeTour(get: Get, set: Set): void {
  checkPartyWiped(get, set);
  daterLesCompagniesLibres(get, set);
  remettreLesParts(get, set);
  dissoudreLesCompagnies(get, set);
  formerLesBandes(get, set);
  garderLesPrisonniers(get, set, get().tourDeCampagne!.debut);
  leverLesEquipes(get, set);
  redeployerLesGuets(get, set, (lieu) => delitsRecents(get(), lieu));
  entrainerLesPostes(get, set, get().tourDeCampagne!.debut);
  pourvoirLesPostes(get, set);
  remplacerLesMorts(get, set, get().tourDeCampagne!.debut);
  avancerLesTravaux(get, set, get().tourDeCampagne!.debut);
  menerLesApproches(get, set, get().tourDeCampagne!.debut);
  retenirLesGarnisons(get, set, get().tourDeCampagne!.debut);
  cloturer(get, set, undefined, [{ verbe: 'compterLHumeur' }, { verbe: 'suivreLHumeur' }, ...leveesEchues(get()), { verbe: 'passerAuTourSuivant' }]);
}

/** Le tour suivant : les réponses aux griefs (`leverLesReponses`), les plans suivis d'office (`suivreLesPlansDOffice`), numéro suivant, début à `gameTime`, ordres vidés, graine
 *  de reprise du tirage. */
function passerAuTourSuivant(get: Get, set: Set): void {
  leverLesReponses(get, set);
  set((s: Jeu) => bandesVuesNotees(s));
  suivreLesPlansDOffice(get, set);
  const numero = get().tourDeCampagne!.numero;
  avecLeTour(set, (tour) => ({ ...tour, numero: numero + 1, debut: get().gameTime, graine: battleRng().graine(), ordres: {} }));
  journaliser(get, { genre: 'cloture', numero });
}

/** Ce qu'une affaire jouée dans sa partie dérivée rend au monde (`rendreLaRencontre`) : où elle se tient et son tour, les
 *  possessions de ses membres, les gens des biens de ses héros (`biensRendus`), son journal et ce que sa bande porte, dont
 *  ceux qu'on y a abattus (`BandeRendue`) ; pour une rencontre, son issue lue au camp du groupe, les compagnies de ses
 *  deux camps telles qu'elle les laisse et le groupe engagé (`party`) quand la compagnie du groupe en est, vide sinon
 *  (MyEdO/game#5221) ; pour une visite, ses membres vivants à l'entrée, moins ceux qui en sont partis, tels qu'elle les laisse (`party`) et le site tel
 *  qu'elle le laisse (`site`, MyEdO/game#7015). */
export type RapportDeRencontre = OuDeLaRencontre & {
  numero: number;
  party: Combatant[];
  possessions: Possession[];
  biens: { ref: RefDeLieu; marques: MarquePosee[] }[];
  journal: EntreeDuJournal[];
  /** Les membres mis à la geôle ou sortis du monde pendant l'affaire, chacun avec l'effet de son terme. MyEdO/game#7658 */
  detenus: { detenu: Jeu['detenus'][number]; termes: ScheduledEffect[] }[];
  /** Ce que garde la partie des héros sortis (`EtatDeSuccession.retires`). LDB 19 l.89 */
  retires: NonNullable<Jeu['succession']['retires']>;
  /** Ce que rend la compagnie du groupe de la partie dérivée, ceux qu'on y a abattus compris ; absent quand elle n'est
   *  pas de l'affaire. MyEdO/game#5325 */
  bande?: BandeRendue;
} & ({
  issue: IssueDuGroupe | 'impasse';
  compagnies: Compagnie[];
  enfuis: readonly string[];
  /** Les minuteries de la partie, hors de celles du groupe rendu. MyEdO/game#6358 */
  minuteries: ScheduledEffect[];
  /** Ce que chaque camp a lu de son scénario (`introductionAdverse`). MyEdO/game#6358 */
  introductions?: readonly [string, string];
  /** Les drapeaux de la partie. MyEdO/game#6358 */
  drapeaux: Jeu['flags'];
} | { site: EtatDuSite });

/** Les compagnies de l'affaire `r` : celles de ses deux camps, ou la compagnie en visite. */
export const compagniesDe = (r: RencontreDuTour): IdDeCompagnie[] => ('visite' in r ? [r.visite] : [...r.camps[0], ...r.camps[1]]);
const idsDesMembres = (c: Compagnie): string[] => c.reserve.map((m) => m.heros.id);
/** Les ids de l'effectif des compagnies `ids` de `s` (`effectifDeLaCompagnie`, `party` compris pour la compagnie du
 *  groupe). MyEdO/game#5221 */
const membresDe = (s: EtatDesCompagnies, ids: readonly IdDeCompagnie[]): ReadonlySet<string> =>
  new Set(ids.flatMap((id) => effectifDeLaCompagnie(s, id).map((h) => h.id)));

/** La rencontre de compagnies de la scène `doc` où le camp `assaillant` donne l'assaut (`EncounterDef.siege`,
 *  `EncounterDef.adversaire`). PUR. MyEdO/game#7566 */
const rencontreDAssaut = (doc: Scene, assaillant: 'groupe' | 'ennemis') => doc.encounters.find((e) => e.siege === assaillant && e.adversaire !== undefined);

/** Le camp de la rencontre `r` qui donne l'assaut au lieu `lieu` : celui dont aucune compagnie n'y a sa place
 *  (`aSaPlaceAuLieu`), l'autre en ayant une ; `undefined` : personne n'y tient l'enceinte contre l'autre. PUR. MyEdO/game#7566 */
function campAssaillant(s: Jeu, { camps }: Extract<RencontreDuTour, { camps: unknown }>, lieu: IdDeLieu): 'groupe' | 'ennemis' | undefined {
  const [groupe, ennemis] = camps.map((ids) => ids.some((id) => aSaPlaceAuLieu(s, garanti(compagnieParId(s, id), id, 'compagnie de la rencontre'), lieu)));
  return groupe === ennemis ? undefined : ennemis ? 'groupe' : 'ennemis';
}

/** Le plateau de l'affaire `r` du monde `s` : au lieu, la scène de son enceinte (`MapPlace.assaut`) et la rencontre où
 *  l'assaillant (`campAssaillant`) la force (`rencontreDAssaut`) ; sinon sa scène (`MapPlace.scene`), avec la rencontre du réglage
 *  (`ReglageDuTour.rencontre`) pour une rencontre, seule pour une visite (MyEdO/game#7015) ; ou le combat de sa route
 *  (`MapRoute.ambush`), sa scène et sa rencontre. PUR. MyEdO/game#6082 ; MyEdO/game#7566 */
export function plateauDeLaRencontre(s: Jeu, r: RencontreDuTour): { scene: string; rencontre?: string } {
  const carte = garanti(s.worldMap, 'worldMap', 'carte de la rencontre');
  if ('lieu' in r) {
    const { scene: { id: scene }, assaut } = garanti(placeById(carte, r.lieu.lieu), r.lieu.lieu, 'lieu de la rencontre');
    const assaillant = assaut && 'camps' in r ? campAssaillant(s, r, r.lieu.lieu) : undefined;
    if (assaut && assaillant) {
      const doc = garanti(sceneAuteurDuRegistre(assaut.id), assaut.id, 'scène de l’assaut');
      return { scene: assaut.id, rencontre: garanti(rencontreDAssaut(doc, assaillant), assaut.id, 'rencontre de l’assaut').id };
    }
    return 'visite' in r ? { scene } : { scene, rencontre: garanti(s.reglageDuTour, 'reglageDuTour', 'réglage du tour de la rencontre').rencontre };
  }
  const combat = garanti(carte.routes.find((x) => x.id === r.route)?.ambush, r.route, 'combat de la route de la rencontre');
  return { scene: combat.scene.id, rencontre: combat.encounter };
}

/** Ce qui distingue la rencontre `r` aux tirages d'un tour (`partieDeLaRencontre`, `scenarioDeLaRencontre`) : son lieu, ou sa route et sa
 *  minute. PUR. */
export const clesDeLaRencontre = (r: Extract<RencontreDuTour, { camps: unknown }>): (string | number)[] =>
  ('lieu' in r ? [cleDuNoeud(r.lieu)] : ['en-chemin', r.route, r.minute]);

/** La partie dérivée de la première affaire en attente de `monde`, la partie d'une bande du monde
 *  (`partieDeLAffaire`) : sans détenu, ses seules compagnies de l'affaire, celle du groupe, et les équipes des repaires,
 *  que `sourdsALAppel` compte, sans position ; pour une rencontre, celle-ci entière avec le groupe engagé
 *  (`party`) quand elle est d'un camp, sinon vide, sans `party` et hors carte (MyEdO/game#5221, plan du lot B
 *  § « Rencontre du groupe (G3) ») ; pour une rencontre en chemin, ses compagnies toutes sur la route, qui en guette une comprise (`embuscadesDuTour`) ; pour une visite, la compagnie en visite devient celle du groupe, ses membres vivants
 *  le groupe engagé et ses morts sa réserve, la compagnie du groupe du monde vide et hors carte, sans site ouvert
 *  (MyEdO/game#7015) ; aucun détenu ni l'effet de son terme (MyEdO/game#7658), les possessions de leurs membres (`membresDe`), son tour réduit à cette affaire, et le tirage du
 *  flux dérivé du tour à son lieu, à sa route et à sa minute, ou à la visite de sa compagnie (`fluxDerive`). PUR. */
export function partieDeLaRencontre(monde: SaveGame): SaveGame {
  const { data } = monde;
  const tour = garanti(data.tourDeCampagne, 'tourDeCampagne', 'tour de la partie du monde');
  const rencontre = garanti(tour.rencontres[0], tour.numero, 'rencontre en attente du tour');
  const ids = new Set(compagniesDe(rencontre));
  const visite = 'visite' in rencontre ? rencontre.visite : undefined;
  const groupeEngage = ids.has(data.compagnieDuGroupe);
  const effectif = visite === undefined ? [] : effectifDeLaCompagnie(data, visite);
  const compagnieDuGroupe = visite ?? data.compagnieDuGroupe;
  const compagnies = data.compagnies.flatMap((c) => {
    if (c.id === visite) return [{ ...c, reserve: c.reserve.filter((m) => m.heros.dead) }];
    return ids.has(c.id) ? ['lieu' in rencontre ? c : { ...c, position: null }] : c.id === data.compagnieDuGroupe ? [{ ...c, reserve: [], position: null }] : c.pilotage?.equipe ? [{ ...c, position: null }] : [];
  });
  const party = visite !== undefined ? effectif.filter((h) => !h.dead) : groupeEngage ? data.party : [];
  const membres = membresDe({ party, compagnies, compagnieDuGroupe }, [...ids]);
  const deLaRencontre = <T>(par: Partial<Record<IdDeCompagnie, T>>) => Object.fromEntries(Object.entries(par).filter(([id]) => ids.has(id)));
  const flux = fluxDerive(tour.graine, tour.numero, ...('visite' in rencontre ? ['visite', rencontre.visite] : clesDeLaRencontre(rencontre)));
  return {
    ...monde,
    sceneLabel: nomDuLieuDe(data, rencontre),
    data: {
      ...data, party, journal: [], reperesDuJournal: [], compagnies, compagnieDuGroupe, detenus: [], scheduledEffects: data.scheduledEffects.filter((e) => e.detenu === undefined),
      possessions: data.possessions.filter((p) => membres.has(p.ownerId)),
      tourDeCampagne: { ...tour, ordres: deLaRencontre(tour.ordres), trajets: deLaRencontre(tour.trajets), rencontres: [rencontre] },
    },
    tirage: flux.graine(),
  };
}

/** Ce que lit le rapport d'une affaire de sa partie dérivée. */
type PartieDeLAffaire = Parameters<typeof bandeRendue>[0] & Pick<Jeu, 'tourDeCampagne' | 'journal' | 'site' | 'sitesVisites' | 'worldMap' | 'tenants'>;

/** Ce que rend au monde la compagnie du groupe d'une partie dérivée (`bandeRendue`), hors ses possessions et ses détenus :
 *  les unes se jugent avec les membres du rapport, les autres sont restés au monde. PUR. */
function bandeDeLAffaire(partie: PartieDeLAffaire): BandeRendue {
  const { possessions: _possessions, detenus: _detenus, journal: _journal, ...bande } = bandeRendue(partie, (id) => id === partie.compagnieDuGroupe);
  return { ...bande, scheduledEffects: bande.scheduledEffects.filter((e) => e.detenu === undefined && (e.participant === undefined || estDuGroupeRendu(partie, e))) };
}

/** Ce que la partie dérivée `partie` a retenu ou sorti des siens : les détenus de l'affaire et les héros retirés. PUR. */
const gardesEtSortis = (partie: PartieDeLAffaire): Pick<RapportDeRencontre, 'detenus' | 'retires'> => ({
  detenus: partie.detenus.map((detenu) => ({ detenu, termes: partie.scheduledEffects.filter((e) => e.detenu === detenu.heros.id) })), retires: partie.succession.retires ?? {},
});
/** Les héros que rend le rapport `rapport` à la geôle. */
const gardes = (rapport: Pick<RapportDeRencontre, 'detenus'>): Combatant[] => rapport.detenus.map((d) => d.detenu.heros);

/** Les biens que tiennent les héros de `party` et leurs gens, tels que la partie dérivée `partie` les laisse. PUR. MyEdO/game#7728 */
const biensRendus = (partie: PartieDeLAffaire, party: readonly Combatant[]): RapportDeRencontre['biens'] =>
  biensTenus(partie).filter(({ heroId }) => party.some((h) => h.id === heroId)).map(({ ref, service }) => ({ ref, marques: [...service.marques ?? []] }));
/** La minuterie `effet` est-elle au participant qui tient le groupe de `partie` ? */
const estDuGroupeRendu = (partie: PartieDeLAffaire, effet: ScheduledEffect): boolean =>
  effet.participant === participantDeLaCompagnie(partie, partie.compagnieDuGroupe);

/** Le rapport de l'affaire jouée dans la partie dérivée `partie` (`partieDeLaRencontre`) : d'une rencontre, d'issue
 *  `issue`, où elle se tient et son tour, les compagnies de ses camps, le groupe engagé quand la compagnie du groupe en
 *  est, les possessions de leurs membres (`membresDe`) et son journal (MyEdO/game#5221) ; d'une visite, sans issue, son
 *  lieu et son tour, le groupe engagé, ses possessions, son journal, et le site tel qu'elle le laisse : ouvert, sinon
 *  connu à son lieu (`siteIci`, `sitesVisites`) (MyEdO/game#7015). PUR. */
export function rapportDeLaRencontre(partie: PartieDeLAffaire, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']): Extract<RapportDeRencontre, { issue: unknown }>;
export function rapportDeLaRencontre(partie: PartieDeLAffaire): RapportDeRencontre;
export function rapportDeLaRencontre(partie: PartieDeLAffaire, issue?: Extract<RapportDeRencontre, { issue: unknown }>['issue']): RapportDeRencontre {
  const tour = garanti(partie.tourDeCampagne, 'tourDeCampagne', 'tour de la partie dérivée');
  const rencontre = garanti(tour.rencontres[0], tour.numero, 'rencontre de la partie dérivée');
  if (issue === undefined) {
    const { lieu } = garanti('visite' in rencontre ? rencontre : undefined, tour.numero, 'visite de la partie dérivée');
    const ici = garanti(siteIci(partie, placeById(garanti(partie.worldMap, 'worldMap', 'carte de la visite'), lieu.lieu)), lieu.lieu, 'site de la visite');
    const site = partie.site ?? { lieu: ici.lieu.id, rangee: garanti(ici.rangee, lieu.lieu, 'rangée du site de la visite'), surPiste: ici.surPiste, closes: ici.closes };
    const party = effectifDeLaCompagnie(partie, partie.compagnieDuGroupe);
    const gens = [...party, ...partie.detenus.map((d) => d.heros)];
    return {
      lieu, numero: tour.numero, site, party, ...gardesEtSortis(partie),
      possessions: partie.possessions.filter((p) => gens.some((h) => h.id === p.ownerId)), biens: biensRendus(partie, gens), journal: [...partie.journal], bande: bandeDeLAffaire(partie),
    };
  }
  const ids = compagniesDe(garanti('visite' in rencontre ? undefined : rencontre, tour.numero, 'rencontre de la partie dérivée'));
  const compagnies = ids.map((id) => garanti(compagnieParId(partie, id), id, 'compagnie de la rencontre'));
  const auxFers = partie.detenus.map((d) => d.heros);
  const membres = new Set([...membresDe(partie, ids), ...auxFers.map((h) => h.id)]);
  const duGroupe = ids.includes(partie.compagnieDuGroupe);
  const party = duGroupe ? [...partie.party] : [];
  return {
    ...ouDeLaRencontre(rencontre), numero: tour.numero, issue, compagnies, ...gardesEtSortis(partie), ...(duGroupe ? { bande: bandeDeLAffaire(partie) } : {}), drapeaux: partie.flags,
    minuteries: partie.scheduledEffects.filter((e) => e.detenu === undefined && (!duGroupe || (e.participant !== undefined && !estDuGroupeRendu(partie, e)))), enfuis: ('camps' in rencontre ? rencontre.enfuis : undefined) ?? [], ...('camps' in rencontre && { introductions: rencontre.introductions }),
    party, possessions: partie.possessions.filter((p) => membres.has(p.ownerId)), biens: biensRendus(partie, [...party, ...auxFers]), journal: [...partie.journal],
  };
}

/** L'affaire des compagnies `compagnies` de `s`, par défaut la première en attente, se joue-t-elle en `auto` aux dés du
 *  monde : aucune n'est tenue (`tenuParUnHumain`). PUR. MyEdO/game#5221, plan du lot B § « Hôte du tour » ;
 *  MyEdO/game#7015 ; MyEdO/game#7138 */
export const rencontreAuxDesDuMonde = (s: Jeu, compagnies: readonly IdDeCompagnie[] = compagniesDe(s.tourDeCampagne!.rencontres[0])): boolean =>
  !compagnies.some((id) => tenuParUnHumain(s, id));

/** Refus d'ouvrir au monde la première affaire de la file de `s` : à une table à room (`net.roomCode`), un siège présent autre
 *  que celui du monde la tient seul (`siegesDeLaRencontre`), et la joue chez lui ; `null` sinon, une rencontre de bandes de
 *  plusieurs joueurs présents (`joueursDeLaRencontre`) comprise. PUR. MyEdO/game#5221,
 *  plan du lot B § « Siège distant (G6) » ; MyEdO/game#7015 ; MyEdO/game#6358 */
export function refusDeLaRencontreDistante(s: Jeu): RaisonDuRefus | null {
  const rencontre = garanti(s.tourDeCampagne?.rencontres[0], 'rencontres', 'rencontre en attente du tour');
  const distants = s.net.roomCode === null ? [] : siegesDeLaRencontre(s, compagniesDe(rencontre)).filter((siege) => siege !== 0);
  return distants.length && joueursDeLaRencontre(s).length < 2 ? { motif: 'siegeDistant', sieges: distants.map((siege) => nomDuSiege(s.net, siege)) } : null;
}

/** `a` et `b` désignent-ils le même endroit : le même lieu, ou la même route. */
const memeEndroit = (a: OuDeLaRencontre, b: OuDeLaRencontre): boolean =>
  'lieu' in a ? 'lieu' in b && memeLieu(a.lieu, b.lieu) : !('lieu' in b) && a.route === b.route;
/** `a` et `b` portent les mêmes ids, chacun autant de fois (multiensembles). */
const memesIds = (a: readonly string[], b: readonly string[]): boolean => {
  const [x, y] = [[...a].sort(), [...b].sort()];
  return x.length === y.length && x.every((id, i) => id === y[i]);
};
/** Les ids `rendus` sont-ils tous des ids `attendus`, chacun une fois au plus. */
const sansIntrus = (rendus: readonly string[], attendus: readonly string[]): boolean =>
  new Set(rendus).size === rendus.length && rendus.every((id) => attendus.includes(id));
/** Le rapport `rapport` rend-il en `rendus` les seuls `membres`, et tous les vivants que l'affaire n'a pas fait partir : sortis
 *  du jeu sans retour (`RapportDeRencontre.retires`), ou à gages et impayés (`reglerLesGages`). PUR. LDB 19 l.89 ; LDB 75 l.5 */
const rendTous = (rapport: RapportDeRencontre, membres: readonly Combatant[], rendus: readonly string[]): boolean =>
  sansIntrus(rendus, membres.map((h) => h.id))
  && membres.every((h) => h.dead || h.gages || rendus.includes(h.id) || [h.id, idDeRosterDuMembre(h)].some((id) => etatDuHerosRetire(rapport, id)?.sortie !== undefined));

/** Le rapport de rencontre `rapport` au groupe du monde `s` : les engagés de la bande qui tenait le groupe de la partie
 *  dérivée rentrés à leur réserve, et ceux du monde engagés, quand ce n'est pas la même. PUR. MyEdO/game#5325 */
function auGroupeDuMonde<R extends RapportDeRencontre>(s: Jeu, rapport: R): R {
  const sienne = rapport.bande?.compagnieDuGroupe;
  if (!('issue' in rapport) || sienne === undefined || sienne === s.compagnieDuGroupe) return rapport;
  const engages = new Set(s.party.map((h) => h.id));
  const duMonde = rapport.compagnies.find((c) => c.id === s.compagnieDuGroupe)?.reserve.filter((m) => engages.has(m.heros.id)) ?? [];
  return {
    ...rapport, party: duMonde.map((m) => m.heros),
    compagnies: rapport.compagnies.map((c) => (c.id === sienne ? { ...c, reserve: [...rapport.party.map((heros) => ({ heros, lieu: null })), ...c.reserve] }
      : c.id === s.compagnieDuGroupe ? { ...c, reserve: c.reserve.filter((m) => !engages.has(m.heros.id)) } : c)),
  };
}

/** Refus de `rendreLaRencontre`, appel de l'hôte (`Partie.rendreLaRencontre`) : aucun tour déclaré, en combat, sous une
 *  fenêtre autre que l'écran du lieu qui tient la main (`surfaceTientLaMain`), aucune affaire en attente, un rapport d'un
 *  autre endroit, d'un autre tour ou d'une autre sorte (rencontre ou visite) que la première, ou d'un autre site que celui
 *  de la visite ; pour une visite, un groupe engagé rendu (`RapportDeRencontre.party`) qui porte un autre que les
 *  membres de sa compagnie au monde (MyEdO/game#7015) ; pour une rencontre, d'autres compagnies que les siennes,
 *  une compagnie dont la réserve rendue porte un autre que ses membres (un membre passé d'une compagnie à l'autre ou
 *  en double compris), un groupe engagé rendu qui porte un autre que celui du monde quand la compagnie du groupe en
 *  est, quiconque sinon ; un membre vivant qui manque sans être parti (`rendTous`) ; ou une possession d'un autre propriétaire ; `null` : le rapport est rendu. PUR. MyEdO/game#5221 */
function refusDeRendreLaRencontre(s: Jeu, rapport: RapportDeRencontre): RaisonDuRefus | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (surfaceTientLaMain(s, 'ecranDuLieu')) return { motif: 'mainTenue' };
  const rencontre = s.tourDeCampagne!.rencontres[0];
  if (!rencontre) return { motif: 'sansRencontre' };
  if (rapport.numero !== s.tourDeCampagne!.numero || !memeEndroit(rapport, rencontre)) return { motif: 'autreRencontre' };
  const ids = compagniesDe(rencontre);
  if (rapport.bande && !ids.includes(rapport.bande.compagnieDuGroupe)) return { motif: 'autresCompagnies' };
  if ('visite' in rencontre) {
    if (!('site' in rapport) || rapport.site.lieu !== rencontre.lieu.lieu) return { motif: 'autreRencontre' };
    const rendus = [...rapport.party, ...gardes(rapport)].map((h) => h.id);
    if (!rendTous(rapport, effectifDeLaCompagnie(s, rencontre.visite), rendus)) return { motif: 'autresMembres' };
    return rapport.possessions.every((p) => rendus.includes(p.ownerId)) ? null : { motif: 'autrePossession' };
  }
  if ('site' in rapport) return { motif: 'autreRencontre' };
  if (!memesIds(rapport.compagnies.map((c) => c.id), ids)) return { motif: 'autresCompagnies' };
  if (rapport.compagnies.some((c) => !sansIntrus(idsDesMembres(c), idsDesMembres(compagnieParId(s, c.id)!)))) return { motif: 'autresMembres' };
  const party = ids.includes(s.compagnieDuGroupe) ? s.party : [];
  if (!sansIntrus(rapport.party.map((h) => h.id), party.map((h) => h.id))) return { motif: 'autresMembres' };
  const rendus = [...membresDe({ ...rapport, compagnieDuGroupe: s.compagnieDuGroupe }, ids), ...gardes(rapport).map((h) => h.id)];
  if (!rendTous(rapport, ids.flatMap((id) => effectifDeLaCompagnie(s, id)), rendus)) return { motif: 'autresMembres' };
  return rapport.possessions.every((p) => rendus.includes(p.ownerId)) ? null : { motif: 'autrePossession' };
}

/** La prise sans combat, valeur maison du tour, plan § 3.12 : chaque lieu, dans l'ordre de `worldMap.places`, dont les
 *  compagnies qui s'y tiennent pour le prendre (`preneusesAuLieu`) sont d'une seule faction, aucun combat en suspens, et
 *  que cette faction peut prendre (`aPrendre`) et qu'aucune garde ne défend (`gardeDuLieu`), passe à elle
 *  (`prendreDeForce`) ; aucun des lieux `croises`, où des bandes hostiles se croisent. MyEdO/game#7014 ; MyEdO/game#7672 */
function prendreLesLieuxSansCombat(get: Get, set: Set, croises: readonly IdDeLieu[]): void {
  for (const p of (get().worldMap?.places ?? []).filter(({ id }) => !croises.includes(id))) {
    const s = get();
    const presentes = preneusesAuLieu(s, p.id);
    const factions = new Set(presentes.map((c) => c.faction));
    const [faction] = factions;
    if (factions.size === 1 && faction !== undefined && aPrendre(s, faction, p.id) && !gardeDuLieu(s, p.id)) prendreDeForce(get, set, { lieu: p.id }, faction, presentes.map((c) => c.id));
  }
}

/** Les camps vainqueur et vaincu de la rencontre `r` à l'issue `issue` ; `null` : une impasse. */
const vainqueurEtVaincu = (r: Extract<RencontreDuTour, { camps: unknown }>, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']) =>
  (issue === 'impasse' ? null : issue === 'victoire' ? r.camps : [r.camps[1], r.camps[0]] as const);

/** La prise du lieu `lieu` d'une rencontre par le camp `vainqueur` sur le camp `vaincu` : si son tenant est une faction
 *  du camp vaincu, ou personne, ou si sa garde (`Compagnie.garde`) est vaincue, la faction de la première compagnie du camp
 *  vainqueur devient son tenant (op `changerDeTenant`), fait `prise` au journal ; rien tant qu'une garde le défend encore
 *  (`gardeDuLieu`). Valeur maison du tour, plan § 3.8. */
function prendreLeLieu(get: Get, set: Set, vainqueur: readonly IdDeCompagnie[], vaincu: readonly IdDeCompagnie[], lieu: RefDeLieu): void {
  const s = get();
  const faction = compagnieParId(s, vainqueur[0])?.faction;
  const tenant = tenantDe(s, lieu);
  const tenuParLeVaincu = tenant === null || vaincu.some((id) => {
    const { faction: f, garde } = garanti(compagnieParId(s, id), id, 'compagnie vaincue');
    return garde || (f !== undefined && memeTenant(tenant, { faction: { id: f } }));
  });
  if (faction !== undefined && tenuParLeVaincu && !gardeDuLieu(s, lieu.lieu)) prendreDeForce(get, set, lieu, faction, vainqueur);
}

/** L'après de la rencontre de lieu `r` à l'issue `issue` : la prise du lieu (`prendreLeLieu`) ; chaque compagnie du camp
 *  vaincu qui garde un membre vivant y est vaincue (`Compagnie.vaincue`), hors de lice (`enLice`), et le quitte à
 *  son premier ordre à membre debout (`ordreDeLIA`), et chaque compagnie du camp vainqueur ne l'est plus ; une impasse ne fait rien de
 *  cela. Puis la garde du lieu, dont le pays s'en ressent (constat `bataille`), quitte la partie, et sa garnison chassée avec elle (`chasserLaGarnison`).
 *  Valeur maison du tour, plan § 3.13 étendu au lieu. MyEdO/game#6081 ; MyEdO/game#7672 */
function apresLaRencontreDeLieu(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }> & { lieu: RefDeLieu }, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']): void {
  const camps = vainqueurEtVaincu(r, issue);
  if (camps) {
    const [vainqueur, vaincu] = camps;
    prendreLeLieu(get, set, vainqueur, vaincu, r.lieu);
    vaincreAuLieu(get, set, vainqueur, vaincu);
  }
  const garde = r.camps.flat().find((id) => compagnieParId(get(), id)?.garde);
  if (garde === undefined) return;
  constaterAuLieu(get, set, r.lieu.lieu, 'bataille');
  const captifs = camps !== null && connaitLesPrisonniers(get(), compagnieParId(get(), garde)!) && preneurDuCamp(get(), camps[0]) !== undefined;
  chasserLaGarnison(get, set, garde, r.lieu.lieu, captifs);
}

/** Chaque compagnie de `vaincu` qui garde un membre vivant vaincue à son lieu (`Compagnie.vaincue`), hors de lice
 *  (`enLice`), et chaque compagnie de `vainqueur` qui ne l'est plus : l'après d'une rencontre de lieu
 *  (`apresLaRencontreDeLieu`) et d'un bras de fer. Valeur maison du tour, plan § 3.13 étendu au lieu. MyEdO/game#6081 ;
 *  MyEdO/game#7191 */
function vaincreAuLieu(get: Get, set: Set, vainqueur: readonly IdDeCompagnie[], vaincu: readonly IdDeCompagnie[]): void {
  const vaincues = vaincu.filter((id) => aUnMembreVivant(get(), id));
  set((s: Jeu) => ({
    compagnies: s.compagnies.map(({ vaincue, ...c }) => (vaincues.includes(c.id) ? { ...c, vaincue: true } : vainqueur.includes(c.id) || !vaincue ? c : { ...c, vaincue })),
  }));
}

/** L'après de la rencontre en chemin `r` à l'issue `issue`, à sa minute `m` (`RencontreDuTour.minute`) : chaque trajet
 *  de ses compagnies reste à confronter depuis `m` (`aConfronterDepuis`) ; chaque trajet du camp vaincu d'une compagnie
 *  à membre vivant perd sa piste (`piste`), garde `depart`, `heures`, `H` et `tranchesJugees`, échange `depuis` et `vers`, et arrive à la
 *  minute où ses heures marchées (`heuresMarchees`) atteignent le double de celles marchées jusqu'à `m`
 *  (`minuteDeMarche`). Valeur maison du tour, plan § 3.13. */
function apresLaRencontreEnChemin(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }> & { route: IdDeRoute; minute: number }, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']): void {
  const s = get();
  const m = r.minute;
  const { trajets } = s.tourDeCampagne!;
  const vaincus = vainqueurEtVaincu(r, issue)?.[1] ?? [];
  const apres = compagniesDe(r).flatMap((id): [IdDeCompagnie, TrajetDuTour][] => {
    const tr = trajets[id];
    if (!tr) return [];
    if (!vaincus.includes(id) || !aUnMembreVivant(s, id)) return [[id, { ...tr, aConfronterDepuis: m }]];
    const w = heuresMarchees(m - tr.depart, tr.H);
    const { piste: _perdue, ...retour } = tr;
    return [[id, { ...retour, depuis: tr.vers, vers: tr.depuis, arrivee: tr.depart + minuteDeMarche(2 * w, tr.H), aConfronterDepuis: m }]];
  });
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, ...Object.fromEntries(apres) } }));
}

/** L'après d'une embuscade où la rencontre en chemin `r`, à l'issue `issue`, a fini : la bande y est la compagnie sans
 *  trajet. Vaincue, elle l'est à son lieu (`vaincreAuLieu`) ; victorieuse, elle prend la bourse de chaque compagnie vaincue
 *  (`detrousser`), et sa cargaison (`prendreLaCargaison`), sauf d'une compagnie tenue par un siège (`estTenueParUnSiege`). Valeur maison du tour. DSLF 099 l.13-21 ; MyEdO/game#7467 */
function apresLEmbuscade(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }> & { route: IdDeRoute }, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']): void {
  const camps = vainqueurEtVaincu(r, issue);
  if (!camps) return;
  const { trajets } = get().tourDeCampagne!;
  const [vainqueurs, vaincus] = camps.map((camp) => camp.filter((id) => !trajets[id]));
  if (vaincus.length) vaincreAuLieu(get, set, [], vaincus);
  const detroussees = camps[1].filter((id) => !estTenueParUnSiege(get(), id));
  for (const bande of vainqueurs) for (const proie of detroussees) {
    detrousser(get, set, bande, proie, r.route, 0);
    prendreLaCargaison(get, set, bande, proie);
  }
}

/** La restitution, à l'issue `issue` de la rencontre `r` : chaque objet que détient une compagnie du camp vaincu, morts
 *  compris (`griefsDuMonde`), et dont le grief désigne lésée la faction d'une compagnie du camp vainqueur, passe
 *  (`patchDuTransfert`, qui éteint le grief) au premier membre debout (`membresDebout`) de la première compagnie de cette
 *  faction qui en a un ; sans lui, rien. Lustria 85 l.51 ; MyEdO/game#6501 */
function restituer(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }>, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']): void {
  const camps = vainqueurEtVaincu(r, issue);
  if (!camps) return;
  const [vainqueur, vaincu] = camps;
  const s = get();
  const receveur = (faction: Id<'faction'>) => vainqueur.flatMap((id) => (compagnieParId(s, id)?.faction === faction ? membresDebout(s, id) : []))[0];
  const mouvements = griefsDuMonde(s).flatMap(({ objet, grief, porteur, compagnie }) => {
    const vers = compagnie !== undefined && vaincu.includes(compagnie) && grief.lese !== undefined ? receveur(grief.lese) : undefined;
    const de = vers && resolveCarrier(s, porteur);
    return de ? [{ de: porteur, vers: vers.id, lot: lotDeLObjet(de.kind === 'heros' ? de.hero.items ?? [] : de.possession.items, objet.uid) }] : [];
  });
  if (!mouvements.length) return;
  const { patch, faits } = patchDuTransfert(s, mouvements, catalogueDu(s), { libelle: t('bourse.source.restitution') });
  set(patch);
  get().ecrireAuJournal(faits);
}

/** La visite de la compagnie `id` se joue-t-elle hors scène (`resumerLaRencontre`) : celle du groupe quand l'IA la mène
 *  (`Compagnie.pilotage`), toute autre sans siège qui la tient (`rencontreAuxDesDuMonde`). PUR. MyEdO/game#5274 */
const visiteAuxDesDuMonde = (s: Jeu, id: IdDeCompagnie): boolean =>
  (id === s.compagnieDuGroupe ? !!compagnieParId(s, id)?.pilotage : rencontreAuxDesDuMonde(s, [id]));

/** Le lieu `lieu` porte-t-il un site que le réglage ouvre à la bataille (`ReglageDuTour.fouille`). PUR. MyEdO/game#5274 */
const seFouilleALaBataille = (s: Jeu, lieu: IdDeLieu): boolean =>
  !!s.reglageDuTour!.fouille && placeById(garanti(s.worldMap, lieu, 'carte du tour'), lieu)?.site !== undefined;

/** Les compagnies que l'issue `issue` de la rencontre `r` laisse fouiller sous le réglage `fouille` (`ReglageDuTour`), sur
 *  un lieu à site, le vainqueur d'abord : la première de chaque camp à membre debout (`aUnMembreDebout`) à cette issue ;
 *  `undefined` : elle n'ouvre aucun site. PUR. MyEdO/game#5215 */
function fouillesDeLIssue(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue']): IdDeCompagnie[] | undefined {
  if (!('lieu' in r) || !seFouilleALaBataille(s, r.lieu.lieu)) return undefined;
  return (vainqueurEtVaincu(r, issue) ?? r.camps).flatMap((camp) => camp.find((id) => aUnMembreDebout(s, id)) ?? []);
}

/** Ouvre les fouilles `fouilles` (`fouillesDeLIssue`) d'une rencontre au lieu `ou`, d'issue au rang `fait` : la visite
 *  passée du lieu effacée (`sitesVisites`), chacune a la sienne, tenue par un siège ou non, jouée d'office avant les affaires
 *  suivantes (`resumerLaRencontre`). MyEdO/game#5274 ; MyEdO/game#5215 ; MyEdO/game#7875 */
function ouvrirLaFouille(get: Get, set: Set, ou: RefDeLieu, fouilles: readonly IdDeCompagnie[], fait: number): void {
  const s = get();
  set({ sitesVisites: sansLeSite(ou.lieu, s.sitesVisites) });
  avecLeTour(set, (tour) => ({ ...tour, rencontres: [...fouilles.map((visite) => ({ visite, lieu: ou, minute: s.gameTime, fait })), ...tour.rencontres] }));
}

/** La visite `r` suit-elle une bataille de lieu, ou un croisement (`ouvrirLaFouille`) : son fait est l'une ou l'autre. PUR. */
const suitUneBataille = (s: Jeu, r: Extract<RencontreDuTour, { visite: unknown }>): boolean =>
  s.faitsDuTour.some(({ rang, fait }) => rang === r.fait && (fait.genre === 'issue' || fait.genre === 'croisement'));

/** La suite d'une affaire de lieu, les arrivées du tour faites et ses rencontres déjà révélées : confiée à la séquence qui
 *  attend (`confierLaSuite`), sinon l'affaire suivante (`resumerLaRencontre`), et sans elle les bras de fer puis la
 *  clôture (`cloreApresLesBrasDeFer`). MyEdO/game#5274 */
function reprendreApresLeLieu(get: Get, set: Set): void {
  if (sequenceEnAttente(get())) confierLaSuite(set, [{ verbe: 'reprendreApresLeLieu' }]);
  else if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
  else cloreApresLesBrasDeFer(get, set);
}

/** La règle qui résume une rencontre aux dés du monde (`resumerLaRencontre`), cause de son issue au journal.
 *  ADE II 08 l.120-124 ; MyEdO/game#7010 */
const REGLE_DE_L_ESCARMOUCHE = { kind: 'regle', id: 'escarmouche-hors-scene' } as const satisfies EffectSource;

/** L'issue d'une rencontre, lue au camp 0, de l'issue d'une bataille (`battleOutcome`). ADE II 08 l.124 */
const ISSUE_DE_LA_BATAILLE = { allie: 'victoire', ennemi: 'defaite', egalite: 'impasse' } as const satisfies Record<IssueDeLaBataille, Extract<RapportDeRencontre, { issue: unknown }>['issue']>;

/** Le monde d'avant une rencontre, que son issue lit (`avantLaRencontre`), ses morts en ensemble. */
type MondeDAvant = Omit<SuiteDeBataille, 'retour' | 'morts'> & { morts: ReadonlySet<string> };

/** Ce que l'issue de la rencontre `rencontre` lit du monde `s` d'avant elle : ses morts (`mortsDesCompagnies`), la valeur
 *  de chaque camp, ses membres (`valeurDeLaBande`) et ses hommes en nombre (`hommesEnNombre`), ses hommes debout
 *  (`hommesParCamp`), les ids de ses membres debout (`membresDebout`) et le chef de chacune de ses compagnies (`meneurParmi`). */
const avantLaRencontre = (s: Jeu & Partial<CatalogueDeLaPartie>, r: Extract<RencontreDuTour, { camps: unknown }>): MondeDAvant => ({
  morts: mortsDesCompagnies(s),
  debout: hommesParCamp(s, r),
  valeurs: r.camps.map((camp) => hommesEnNombre(s, camp, catalogueDu(s)).reduce((px, { homme, nombre }) => px + nombre * valeurDeLaBande([homme], catalogueDu(s)),
    valeurDeLaBande(camp.flatMap((id) => effectifDeLaCompagnie(s, id)), catalogueDu(s)))),
  idsDebout: r.camps.map((camp) => camp.flatMap((id) => membresDebout(s, id)).map((h) => h.id)),
  chefs: r.camps.map((camp) => camp.flatMap((id) => meneurParmi(membresDebout(s, id), compagnieParId(s, id)?.lieutenants)?.id ?? [])),
});

/** Le palier de victoire du réglage `r` que vaut à un camp de valeur `vainqueur` sa victoire sur un camp de valeur
 *  `vaincu` : le plus haut dont le `rapport` ne passe pas `vaincu` / `vainqueur`. Valeur maison du tour. MyEdO/game#7430 */
const palierDeVictoire = (r: ReglageDuTour, vainqueur: number, vaincu: number) =>
  r.victoire?.filter((p) => p.rapport * vainqueur <= vaincu).pop();

/** Paie à chaque compagnie des deux camps de `rencontre` ce que le combat lui vaut (`ReglageDuTour.combat`,
 *  `recompenserLaCompagnie`) : la survie, puis l'antagoniste de chaque chef adverse que l'un des siens, debout `avant`
 *  elle, y a mis hors de combat (`misHorsDeCombat`) ; `resumee` : sans combat joué, aucun antagoniste.
 *  CRB 076 l.129, l.132 ; MyEdO/game#5204 */
function payerLeCombat(get: Get, set: Set, { camps }: Extract<RencontreDuTour, { camps: unknown }>, avant: MondeDAvant, resumee: boolean): void {
  const { combat } = get().reglageDuTour!;
  if (!combat) return;
  const tombes = camps.map((_, i) => {
    const auteurs = avant.idsDebout[i].flatMap((id) => membreParId(get(), id) ?? []);
    return resumee ? 0 : avant.chefs[1 - i].reduce((n, chef) => n + nombreDeMisHorsDeCombat(auteurs, chef), 0);
  });
  camps.forEach((camp, i) => camp.forEach((id) => {
    recompenserLaCompagnie(get, set, id, combat.survie);
    for (let n = 0; n < tombes[i]; n++) recompenserLaCompagnie(get, set, id, combat.antagoniste);
  }));
}

/** La suite de l'issue `issue` de la première rencontre en attente `rencontre` de `get`, jouée (`rendreLaRencontre`) ou
 *  résumée (`resumerLaRencontre`, qui en donne la règle `cause`) : son fait `issue`, ses morts depuis `avant`
 *  (`journaliserLesMorts`), les PX du combat aux deux camps (`payerLeCombat`), ceux du camp vainqueur (`palierDeVictoire` aux valeurs d'`avant`, `recompenserLaCompagnie` ;
 *  aucun à une impasse), les hommes des lieux des deux camps aguerris, hors d'une fuite (`aguerrirLesSurvivants`), les mandats que ses vainqueurs remplissent (`remplirAuCombat`), sauf contre ceux qui ont fui (`enfuis`, et tout membre debout d'un camp en fuite), la restitution des objets réclamés (`restituer`), avant toute dissolution, la détrousse d'une embuscade (`apresLEmbuscade`), ce que
 *  leurs chefs en retiennent (`jugerLaRencontre`), les vaincus pris (`capturerLesVaincus`), la suite d'une
 *  rencontre en chemin (`apresLaRencontreEnChemin`), la rencontre retirée, la prise du lieu d'une rencontre de lieu et
 *  le repli de son vaincu (`apresLaRencontreDeLieu` ; aucune prise sur une route), les fouilles qu'elle ouvre à
 *  ses camps (`ouvrirLaFouille`), le choix de celles que seule l'alliance a mises du même camp vainqueur (`ouvrirLesCroisements`, MyEdO/game#7875), puis la suivante résumée si elle peut l'être (`resumerLaRencontre`), et quand aucune
 *  n'attend plus, la reprise du pas après une rencontre en chemin (`reprendreLeTour`), la clôture du tour après une
 *  rencontre de lieu (`cloreLeTour`). MyEdO/game#5221, MyEdO/game#7010, MyEdO/game#7430, MyEdO/game#5274 */
function suivreLIssue(get: Get, set: Set, rencontre: Extract<RencontreDuTour, { camps: unknown }>, issue: Extract<RapportDeRencontre, { issue: unknown }>['issue'], avant: MondeDAvant, enfuis: readonly string[], cause?: typeof REGLE_DE_L_ESCARMOUCHE): void {
  if ('lieu' in rencontre && rencontre.rixe) return finirLaRixe(get, set, rencontre, issue, avant.morts);
  const { numero } = get().tourDeCampagne!;
  const gagnant = issue === 'impasse' ? null : issue === 'victoire' ? 0 : 1;
  const vainqueurs = gagnant === null ? null : rencontre.camps[gagnant].map((c) => designeLaCompagnie(get(), c));
  const engages = rencontre.camps.flat().flatMap((id) => effectifDeLaCompagnie(get(), id)).filter((h) => h.gages).map((h) => ({ id: h.id, nom: nomDe(h) }));
  const fouilles = fouillesDeLIssue(get(), rencontre, issue);
  const fait = journaliser(get, { genre: 'issue', numero, ...designeOu(get(), rencontre), vainqueurs, origine: rencontre.fait, ...(engages.length ? { engages } : {}), ...(fouilles ? { fouilles: fouilles.map((id) => designeLaCompagnie(get(), id)) } : {}), ...(cause ? { cause: { entite: cause } } : {}) });
  journaliserLesMorts(get, avant.morts);
  payerLeCombat(get, set, rencontre, avant, cause !== undefined);
  compterLaBataille(get, set, avant.idsDebout.flat());
  if (gagnant !== null) {
    const palier = palierDeVictoire(get().reglageDuTour!, avant.valeurs[gagnant], avant.valeurs[1 - gagnant]);
    if (palier) for (const id of rencontre.camps[gagnant].filter((c) => !compagnieParId(get(), c)?.garde)) recompenserLaCompagnie(get, set, id, palier.px);
  }
  if (gagnant !== null && issue !== 'fuite') {
    rencontre.camps.forEach((camp, i) => {
      for (const { compagnie, hommes } of aguerrirLesSurvivants(get, set, camp, avant.debout[1 - i])) journaliser(get, { genre: 'aguerris', numero, compagnie: designeLaCompagnie(get(), compagnie), hommes });
    });
  }
  const camps = vainqueurEtVaincu(rencontre, issue);
  if (camps) {
    const debout = issue === 'fuite' ? camps[1].flatMap((id) => membresDebout(get(), id).map((h) => h.id)) : [];
    remplirAuCombat(get, set, camps[0], camps[1], new Set([...avant.morts, ...enfuis, ...debout]));
  }
  restituer(get, set, rencontre, issue);
  if (!('lieu' in rencontre)) apresLEmbuscade(get, set, rencontre, issue);
  if (camps) {
    jugerLaRencontre(get, set, camps);
    noterEntreLesCamps(get, set, camps[0], camps[0], 'combatCommun');
  }
  rencontre.camps.forEach((camp, i) => noterEntreLesCamps(get, set, camp, rencontre.camps[1 - i], 'hommesCombattus'));
  if (camps) capturerLesVaincus(get, set, camps[0], camps[1], new Set(enfuis));
  if (!('lieu' in rencontre)) apresLaRencontreEnChemin(get, set, rencontre, issue);
  avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
  if ('lieu' in rencontre) {
    apresLaRencontreDeLieu(get, set, rencontre, issue);
    if (fouilles) ouvrirLaFouille(get, set, rencontre.lieu, fouilles, fait);
  }
  if ('lieu' in rencontre && camps && get().reglageDuTour!.croisement && croisementAuLieu(get(), rencontre.lieu.lieu, camps[0])) return ouvrirLesCroisements(get, set, [rencontre.lieu.lieu], camps[0]);
  if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
  else ('lieu' in rencontre ? cloreApresLesBrasDeFer : reprendreLeTour)(get, set);
}

/** Ce que la solde (`lignesDeLaSolde`) et la faim (`lignesDeLaFaim`) ajoutent aux Tests de Puissance du camp `ids`. PUR. ADE II 08 l.56 */
const lignesDesTroupes = (s: Jeu, ids: readonly IdDeCompagnie[]): ModLine[] => [...lignesDeLaSolde(s, ids), ...lignesDeLaFaim(s, ids)];

/** Les Rounds de bataille d'un siège. ADE II 08 l.124 */
const ROUNDS_D_UN_SIEGE = 5;

/** Le camp de la rencontre `r` qui donne l'assaut à l'enceinte de son lieu (`MapPlace.assaut`, `campAssaillant`), 0 ou 1 ;
 *  `undefined` : ce n'est pas un siège. PUR. */
function campDuSiege(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): 0 | 1 | undefined {
  const assaillant = 'lieu' in r && !r.rase && placeById(s.worldMap!, r.lieu.lieu)?.assaut ? campAssaillant(s, r, r.lieu.lieu) : undefined;
  return assaillant && (assaillant === 'groupe' ? 0 : 1);
}

/** Le camp de la rencontre `r`, 0 ou 1, qui a un complice parmi les hommes du lieu, en face (`aUnComplice`) ; `undefined` : aucun, ou l'on se bat hors de la place. PUR. MyEdO/game#7710 */
function campAuComplice(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): 0 | 1 | undefined {
  if (!('lieu' in r) || r.rase || r.rixe) return undefined;
  return ([0, 1] as const).find((i) => aUnComplice(s, r.lieu.lieu, r.camps[i]) && r.camps[1 - i].some((id) => compagnieParId(s, id)?.garde));
}

/** Ce que coûte à la Puissance de la garde le désordre d'un complice, hors d'une enceinte : l'issue du Sabotage. PUR. ADE II 08 l.106 */
const desordreDuComplice = (cat: Catalogue): number =>
  garanti(entreeDe('activities', 'sabotage', cat)?.outcomes?.find((o) => 'palier' in o && o.palier === 'normal')?.battle?.find((b) => b.target === 'startMight')?.amount, 'sabotage', 'issue du Sabotage');

/** La Puissance de départ des deux camps de la rencontre `r` (`puissancesDeDepart`), le camp 0 en allié : la vue de leurs
 *  membres debout et de leurs hommes en nombre, et l'apport de leurs machines de guerre (`puissanceDesMachines`). À un
 *  siège (`campDuSiege`) que l'assaillant n'a pas de quoi forcer (`forceLEnceinteDe`), chaque défenseur compte
 *  `ASSAILLANTS_PAR_DEFENSEUR` fois ; à un siège, le défenseur a l'apport des travaux du lieu (`puissanceDesTravaux`). Un complice de l'assaillant (`campAuComplice`) lui ouvre l'enceinte, ou désorganise une garde sans enceinte (`desordreDuComplice`). PUR. ADE II 08 l.24-34, l.304 ; MyEdO/game#7672 */
function puissancesDeLaRencontre(s: Jeu & Partial<CatalogueDeLaPartie>, r: Extract<RencontreDuTour, { camps: unknown }>): ReturnType<typeof puissancesDeDepart> {
  const cat = catalogueDu(s);
  const siege = campDuSiege(s, r);
  const hommes = r.camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));
  const complice = campAuComplice(s, r);
  const tenue = siege !== undefined && siege !== complice && !forceLEnceinteDe(s, r.camps[siege], hommes[siege]);
  const vues = r.camps.map((camp, i) => {
    const siennes = [
      ...camp.flatMap((id) => membresDebout(s, id)).map((h) => buildActorView(h, cat)!),
      ...hommesEnNombre(s, camp, cat).flatMap(({ homme, nombre }) => Array<ActorView>(nombre).fill(buildActorView(homme, cat)!)),
    ];
    return tenue && i !== siege ? Array.from({ length: ASSAILLANTS_PAR_DEFENSEUR }, () => siennes).flat() : siennes;
  });
  const travaux = siege !== undefined && 'lieu' in r ? puissanceDesTravaux(s, r.lieu.lieu) : 0;
  const desordre = complice !== undefined && siege === undefined ? desordreDuComplice(cat) : 0;
  const [allie, ennemi] = r.camps.map((camp, i) => puissanceDesMachines(machinesDesCompagnies(s, camp), hommes[i], siege === i, cat) + (siege === i ? 0 : travaux) + (complice === 1 - i ? desordre : 0));
  return puissancesDeDepart(vues[0], vues[1], cat, { allie, ennemi });
}

/** Les Rounds de bataille de la rencontre `r` : ceux d'un siège (`campDuSiege`), un seul sinon. PUR. ADE II 08 l.124 */
const roundsDeLaRencontre = (s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): number => (campDuSiege(s, r) === undefined ? 1 : ROUNDS_D_UN_SIEGE);

/** Les hommes debout de chaque camp de la rencontre `r`. PUR. */
const hommesParCamp = (s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): number[] => r.camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));

/** Les pertes de chaque camp de la rencontre `rencontre`, dont la Puissance passe de `depart` à `finale` : la part perdue lui tue autant
 *  de ses hommes debout, arrondie au plus proche, et au plus un par homme debout de l'autre camp, la moitié au Round qui laisse sans Puissance les défenseurs d'un siège
 *  (`campDuSiege`), qui se rendent à qui fait des prisonniers (`preneurDuCamp`) : ses hommes en nombre
 *  (`perdreDesHommes`, fait `pertes`) et ses membres au prorata, ceux-ci du dernier au premier par le Destin
 *  (`fateSaveOrDie`, l'op `kill`), le Point de Destin dépensé d'office (`survivreParLeDestin`), Inconscient plutôt que mort celui que l'ennemi veut vivant (`epargneAuxPertes`),
 *  sauf ceux que tient un joueur (`tenuParUnHumain`). Rend ce que le Destin a appliqué, écrit
 *  au journal. Le camp `detruit` pour avoir tenu y laisse tous ses hommes. Une rixe ne tue personne. Le chef `abattu` à la bataille tombe d'abord, compté parmi les morts de son camp. Valeur maison. MyEdO/game#7672 */
function subirLesPertes(get: Get, set: Set, rencontre: Extract<RencontreDuTour, { camps: unknown }>, puissances: readonly { depart: number; finale: number; detruit?: boolean }[], abattu?: Combatant): Applique {
  const a: Applique = [];
  if ('lieu' in rencontre && rencontre.rixe) return a;
  const cat = catalogueDu(get());
  const debout = hommesParCamp(get(), rencontre);
  const siege = campDuSiege(get(), rencontre);
  const tombe = (h: Combatant, camp: number): boolean => {
    if (epargneAuxPertes(get(), h, rencontre.camps[1 - camp])) {
      a.push(...poserInconscientSiAbsent(h, null, cat));
      return true;
    }
    const vit = fateSaveOrDie(h, { genre: 'effet', source: REGLE_DE_L_ESCARMOUCHE }, null, false, a, cat);
    if (h.mortEnSuspens) survivreParLeDestin(h, null, false, a, cat);
    return !vit;
  };
  const chefTombe = abattu !== undefined && tombe(abattu, 1);
  rencontre.camps.forEach((camp, i) => {
    const membres = camp.flatMap((id) => membresDebout(get(), id));
    const { depart, finale, detruit } = puissances[i];
    const perdus = detruit ? debout[i] : depart ? Math.min(debout[1 - i], Math.round((debout[i] * (depart - finale)) / depart)) : 0;
    const seRendent = !detruit && finale === 0 && siege === 1 - i && camp.every((id) => connaitLesPrisonniers(get(), compagnieParId(get(), id)!)) && preneurDuCamp(get(), rencontre.camps[siege]) !== undefined;
    const tues = seRendent ? Math.floor(perdus / 2) : perdus;
    const autres = Math.max(0, tues - (i === 1 && chefTombe ? 1 : 0));
    const enFiches = debout[i] ? Math.min(membres.length, Math.round((autres * membres.length) / debout[i])) : 0;
    for (const { compagnie, hommes } of perdreDesHommes(get, set, camp, autres - enFiches)) {
      journaliser(get, { genre: 'pertes', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), compagnie), hommes });
    }
    for (const h of membres.slice(membres.length - enFiches).reverse()) if (!tenuParUnHumain(get(), h.id)) tombe(h, i);
  });
  set(touchActors(get()));
  if (a.length) get().ecrireAuJournal(a);
  return a;
}

/** Le groupe, tenu par un joueur, prend-il part à la rencontre `r` : sa compagnie est du camp 0, un de ses héros debout. PUR. */
const leGroupeYPrendPart = (s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): boolean =>
  r.camps[0].includes(s.compagnieDuGroupe) && !rencontreAuxDesDuMonde(s, [s.compagnieDuGroupe]) && membresDebout(s, s.compagnieDuGroupe).length > 0;

/** L'id de la rencontre d'une Scène de combat d'une bataille du tour, selon qui elle oppose au groupe (`activities.contre`). */
const RENCONTRE_CONTRE = { troupe: 'troupe-adverse', chef: 'chef-adverse' } as const;

/** Le chef du camp adverse de la rencontre `r` : le premier debout de ses membres qui commande un poste (`MembreDeLaReserve.chef`),
 *  sinon le premier debout né d'un profil du bestiaire ; `undefined` : aucun. PUR. ADE II 08 l.225 */
function chefAdverse(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): { heros: Combatant; profil: string } | undefined {
  const membres = r.camps[1].flatMap((id) => {
    const debout = new Set(membresDebout(s, id).map((h) => h.id));
    return (compagnieParId(s, id)?.reserve ?? []).flatMap(({ heros, chef }) => (heros.creatureId !== undefined && debout.has(heros.id) ? [{ heros, profil: heros.creatureId, chef }] : []));
  });
  return membres.find((m) => m.chef) ?? membres[0];
}

/** Le plateau des Scènes de combat de la rencontre `r` où le groupe joue sa bataille : celui de la rencontre
 *  (`plateauDeLaRencontre`), où des soldats en nombre du camp adverse, autant que le groupe a de héros debout, et son chef, s'il en a un (`chefAdverse`), tiennent la place
 *  de l'adversaire (`sceneAuxAdversaires`), chacun sa rencontre ; `undefined` : le groupe n'est dans aucune scène, le camp adverse n'a pas
 *  d'hommes en nombre, ou ce plateau pas de place pour eux. Valeur maison. ADE II 08 l.137-145, l.225 ; MyEdO/game#7672 */
function plateauDeLaBataille(s: Jeu & CatalogueDeLaPartie, r: Extract<RencontreDuTour, { camps: unknown }>, id: string): Scene | undefined {
  const { scene, rencontre } = plateauDeLaRencontre(s, r);
  const auteur = s.scene ? sceneAuteurDuRegistre(scene) : undefined;
  const place = auteur?.encounters.filter((e) => e.id === rencontre).map((e) => placeDeLAdversaire(auteur, e))[0];
  if (!auteur || !place) return undefined;
  let reste = membresDebout(s, s.compagnieDuGroupe).length;
  const adversaires = r.camps[1].flatMap((c) => troupesDe(compagnieParId(s, c)?.effectif)).flatMap((troupe) => {
    const nombre = Math.min(reste, troupe.nombre);
    reste -= nombre;
    return nombre ? [{ id: troupe.id, nombre }] : [];
  });
  if (!adversaires.length) return undefined;
  const chef = chefAdverse(s, r);
  return sceneAuxAdversaires({ ...auteur, id, triggers: [], dialogues: [], startMessage: undefined }, place, [
    { id: RENCONTRE_CONTRE.troupe, adversaires },
    ...(chef ? [{ id: RENCONTRE_CONTRE.chef, adversaires: [{ id: chef.profil, nombre: 1 }] }] : []),
  ], s.catalogue);
}

/** Ouvre la bataille où le groupe joue la première rencontre en attente, à la Puissance `puissances` de chaque camp : ses Rounds
 *  (`roundsDeLaRencontre`), ses Scènes, celles de combat contre la troupe adverse et son chef (`plateauDeLaBataille`), la solde et la faim de ses troupes (`lignesDesTroupes`), et sa
 *  suite, la clôture `suivreLaBataille`. ADE II 08 l.114-124 ; MyEdO/game#7672 */
function ouvrirLaBataille(get: Get, rencontre: Extract<RencontreDuTour, { camps: unknown }>, puissances: { allie: number; ennemi: number }): void {
  const s = get();
  const avant = avantLaRencontre(s, rencontre);
  const [nomDesAllies, nomDesEnnemis] = rencontre.camps.map((camp) => listeEt(camp.map((id) => designeLaCompagnie(s, id).nom)));
  const retour = s.scene?.id;
  const plateau = plateauDeLaBataille(s, rencontre, s.forgerUnId('scene'));
  if (plateau) s.entrerDansLaScene(plateau);
  s.amorcerLaBataille({
    nomDesAllies, nomDesEnnemis, puissanceAlliee: puissances.allie, puissanceEnnemie: puissances.ennemi, plannedRounds: roundsDeLaRencontre(s, rencontre),
    ...(plateau ? { sceneEncounters: Object.fromEntries(collectionDuCatalogue('activities', s.catalogue).flatMap(({ id, contre }) =>
      (contre && plateau.encounters.some((e) => e.id === RENCONTRE_CONTRE[contre]) ? [[id, { id: RENCONTRE_CONTRE[contre] }]] : []))) } : {}),
  }, { ...(plateau && retour !== undefined ? { retour } : {}), ...avant, morts: [...avant.morts] },
  { allie: lignesDesTroupes(s, rencontre.camps[0]), ennemi: lignesDesTroupes(s, rencontre.camps[1]) });
}

/** Ouvre le Round de bataille `round` de la première rencontre en attente, `puissances` celle de chaque camp : le Test
 *  spectaculaire de Puissance de chacun, sous la solde et la faim de ses troupes (`lignesDesTroupes`), par la porte des jets (`openSequence`), que
 *  l'applier de l'escarmouche conclut à l'étape du camp 1. Aux dés du monde (`rencontreAuxDesDuMonde`), chaque étape nomme une compagnie de son camp
 *  (`metaDesVoyageurs`) et se joue d'office. ADE II 08 l.56, l.120-124 ; MyEdO/game#5982 */
function ouvrirLeRound(get: Get, set: Set, rencontre: Extract<RencontreDuTour, { camps: unknown }>, round: number, puissances: readonly [number, number]): void {
  const s = get();
  const cat = catalogueDu(s);
  const stake = derivedStake(REGLE_DE_L_ESCARMOUCHE, cat);
  const auxDes = rencontreAuxDesDuMonde(s);
  const steps = ([0, 1] as const).map((camp) => {
    const compagnies = dataLabel(listeEt(rencontre.camps[camp].map((id) => designeLaCompagnie(s, id).nom)));
    return garanti(monoStep({
    id: `escarmouche-${rencontre.fait}-${round}-${camp}`, kind: 'escarmoucheDeRencontre',
    label: compagnies, rollLabel: libelleDuTeste({ puissance: true }, cat),
    difficulty: 'intermediaire', stake, monde: compagnies, ligne: { valeur: puissances[camp], surLaCible: lignesDesTroupes(s, rencontre.camps[camp]) }, teste: { puissance: true }, meta: { roundDeBataille: round, ...(auxDes && metaDesVoyageurs({ compagnie: rencontre.camps[camp][0] })) },
  }, cat), camp, 'Test de Puissance de l’escarmouche');
  });
  openSequence(get, set, { title: t('mbf.testSpectaculaire'), purpose: 'test', steps });
}

/** La première affaire de la file de `get`, aux dés du monde (`rencontreAuxDesDuMonde`) : une visite se joue hors scène
 *  (`visiteAuxDesDuMonde`, `visiterLeSite`), retirée, puis la reprise du pas (`reprendreLeTour`), qui confie sa suite à
 *  la séquence qu'elle ouvre ou résume la suivante (MyEdO/game#7015, MyEdO/game#7201), ou la suite d'une affaire de
 *  lieu (`reprendreApresLeLieu`) pour la fouille d'après bataille (`suitUneBataille`), que joue aussi la compagnie qu'un siège
 *  tient, et qui attend la fin d'une séquence (MyEdO/game#7875).
 *  Une rencontre, sous un réglage qui les résume
 *  (`ReglageDuTour.rencontres`), et sous tout réglage, un joueur la tenant ou non, quand un camp a des hommes en nombre
 *  (`Compagnie.effectif`), se résout sans combat : la Puissance de départ de ses deux camps (`puissancesDeLaRencontre`) ; l'issue
 *  déjà décidée, sans dé, à la plus haute (`suivreLIssue`) ; sinon la bataille que le groupe y joue s'il a de la Puissance (`leGroupeYPrendPart`,
 *  `ouvrirLaBataille`), ou, sans lui, son premier Round (`ouvrirLeRound`). Rien sinon.
 *  Le complice qu'un camp avait dans la place y sert (`servirLeComplice`).
 *  ADE II 08 l.120-124 ; MyEdO/game#7010 ; MyEdO/game#7672 */
function resumerLaRencontre(get: Get, set: Set): void {
  const s = get();
  const rencontre = s.tourDeCampagne!.rencontres[0];
  if (!rencontre) return;
  if ('visite' in rencontre) {
    const apresBataille = suitUneBataille(s, rencontre);
    if (!apresBataille && !visiteAuxDesDuMonde(s, rencontre.visite)) return;
    if (apresBataille && sequenceEnAttente(s)) return reprendreApresLeLieu(get, set);
    avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
    const avant = comptePorteursDeSuite(get());
    visiterLeSite(get, set, rencontre.visite);
    if (apresBataille) return cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'reprendreApresLeLieu' }]);
    return reprendreLeTour(get, set);
  }
  const enNombre = compagniesDe(rencontre).some((id) => nombreDHommes(compagnieParId(s, id)?.effectif) > 0);
  if (!enNombre && (s.reglageDuTour!.rencontres !== 'resumees' || !rencontreAuxDesDuMonde(s))) return;
  const { allie, ennemi, decided } = puissancesDeLaRencontre(s, rencontre);
  const complice = campAuComplice(s, rencontre);
  if (complice !== undefined && 'lieu' in rencontre) servirLeComplice(get, set, rencontre.lieu.lieu, rencontre.camps[complice], campDuSiege(s, rencontre) !== undefined);
  if (decided) return suivreLIssue(get, set, rencontre, ISSUE_DE_LA_BATAILLE[battleOutcome(allie, ennemi)], avantLaRencontre(s, rencontre), [], REGLE_DE_L_ESCARMOUCHE);
  if (allie > 0 && !('lieu' in rencontre && rencontre.rixe) && leGroupeYPrendPart(s, rencontre)) return ouvrirLaBataille(get, rencontre, { allie, ennemi });
  ouvrirLeRound(get, set, rencontre, 1, [allie, ennemi]);
}

/** Les compagnies du rapport `rapport`, telles qu'il les rend, de chaque bande d'un autre joueur que celui du groupe de `s` :
 *  la compagnie de sa bande (`bandesDesJoueurs`), et les siennes. PUR. MyEdO/game#6358 */
function bandesDuRapport(s: Jeu, rapport: RapportDeRencontre): { compagnie: IdDeCompagnie; siennes: Compagnie[] }[] {
  const engagees = 'compagnies' in rapport ? rapport.compagnies : s.compagnies.filter((c) => c.id === rapport.bande?.compagnieDuGroupe);
  return bandesDesJoueurs(s).filter((b) => b.compagnie !== s.compagnieDuGroupe).flatMap(({ participant, compagnie }) => {
    const ids = new Set(compagniesDuParticipant(s, participant).map((c) => c.id));
    const siennes = engagees.filter((c) => ids.has(c.id));
    return siennes.length ? [{ compagnie, siennes }] : [];
  });
}

/** Le journal du rapport `rapport`, joué depuis le monde `s`, que garde la bande de compagnie `compagnie`, qui a vu `personnesVues` : sans ce qu'un membre
 *  d'un autre joueur y prend ou perd, ni le nom de ceux qu'elle n'a jamais vus (`sansLesNoms`), l'introduction du scénario
 *  à son rôle. PUR. MyEdO/game#6358 */
function journalDeLaBande(s: Jeu, rapport: RapportDeRencontre, compagnie: IdDeCompagnie, personnesVues: Jeu['personnesVues']): EntreeDuJournal[] {
  if (!('compagnies' in rapport)) return rapport.journal;
  const participant = participantDeLaCompagnie(s, compagnie);
  const autres = bandesDesJoueurs(s).filter((b) => b.participant !== participant)
    .flatMap((b) => compagniesDuParticipant(s, b.participant)).flatMap((c) => effectifDeLaCompagnie(s, c.id));
  const vues = new Set(Object.values(personnesVues).flatMap((noms) => Object.keys(noms)));
  const inconnus = new Set(autres.filter((h) => !vues.has(h.id)).map((h) => h.id));
  const connus = rapport.compagnies.flatMap((c) => effectifDeLaCompagnie(s, c.id)).filter((h) => !inconnus.has(h.id));
  const aUnAutre = (e: EntreeDuJournal): boolean => {
    if (e.sorte !== 'fait' || !estUnBien(e.fait)) return false;
    const { cible } = e.fait;
    return autres.some((h) => h.id === cible);
  };
  const { rencontres: [rencontre] } = garanti(s.tourDeCampagne, compagnie, 'tour de l’affaire');
  const enFace = 'camps' in rencontre && rencontre.camps[1].some((id) => participantDeLaCompagnie(s, id) === participant);
  return pourLeLecteur(rapport.journal.filter((e) => !aUnAutre(e)), sansLesNoms(autres.filter((h) => inconnus.has(h.id)), connus, enFace && rapport.introductions ? [rapport.introductions] : []));
}

/** Le monde `s` aux compagnies et au groupe `rendus` de l'affaire du rapport `rapport`, où sa bande rend ce qu'elle porte
 *  (`avecLaBande`), et chaque bande d'un autre joueur (`bandesDuRapport`) garde à sa mémoire (`Compagnie.memoire`) le journal
 *  de l'affaire (`journalDeLaBande`), ce qu'elle y a vu, ses minuteries, et les drapeaux posés pendant l'affaire ;
 *  `joue`, les héros de l'affaire, `avant`, le monde à son retour. PUR. MyEdO/game#5325 ; MyEdO/game#6358 */
function rendreLaBandeDeLAffaire(s: Jeu, avant: Jeu, rendus: Pick<Jeu, 'party' | 'compagnies'>, rapport: RapportDeRencontre, joue: (heros: string) => boolean): PatchDeFlux {
  const { bande } = rapport;
  const bandes = bandesDuRapport(avant, rapport);
  const { minuteries: rendues, drapeaux } = 'issue' in rapport ? rapport : { minuteries: [], drapeaux: {} };
  const minuteries = minuteriesNeuves(s.scheduledEffects.map(({ participant: _sien, ...effet }) => effet), rendues);
  const journalDe = (id: IdDeCompagnie, vues: Jeu['personnesVues']): Partial<JournalTenu> =>
    (bandes.some((b) => b.compagnie === id) ? journalAvec(memoireDeLaCompagnie(s, id), journalDeLaBande(avant, rapport, id, vues), s) : {});
  const patch: PatchDeFlux = bande
    ? avecLaBande(s, rendus, { ...bande, ...journalDe(bande.compagnieDuGroupe, bande.personnesVues) }, (id) => id === bande.compagnieDuGroupe, joue) : rendus;
  const autres = bandes.filter((b) => b.compagnie !== bande?.compagnieDuGroupe);
  const avaient = drapeauxDeLaBande(s, bande?.compagnieDuGroupe ?? s.compagnieDuGroupe);
  const poses = Object.fromEntries(Object.entries(drapeaux).filter(([flag, valeur]) => valeur !== avaient[flag]));
  return {
    ...patch,
    flags: { ...(patch.flags ?? s.flags), ...marquesDuMonde(poses) },
    ...(minuteries.length ? { scheduledEffects: [...(patch.scheduledEffects ?? s.scheduledEffects), ...minuteries].sort(parParticipant) } : {}),
    compagnies: autres.reduce((compagnies, { compagnie, siennes }) => avecLaCompagnie(compagnies, compagnie, (c) => {
      const memoire = siennes.reduce((vecue, x) => memoireAvec(vecue, x.memoire), memoireDeLaCompagnie(s, compagnie));
      return { ...c, flags: { ...c.flags, ...poses }, memoire: { ...memoire, ...journalDe(compagnie, memoire.personnesVues) } };
    }), patch.compagnies ?? s.compagnies),
  };
}

/** Écrit au journal du monde, `avant` au retour de l'affaire, celui du rapport `rapport` (`journalDeLaBande`), quand le groupe est de l'affaire, ou aucune bande d'un joueur
 *  (`bandesDuRapport`). */
function ecrireLeJournalDuRapport(get: Get, avant: Jeu, rapport: RapportDeRencontre): void {
  const s = get();
  if (rapport.journal.length && (rapport.bande?.compagnieDuGroupe === s.compagnieDuGroupe || !bandesDuRapport(avant, rapport).length)) s.ecrireAuJournal(journalDeLaBande(avant, rapport, s.compagnieDuGroupe, s.personnesVues));
}

/** Retire du monde les membres `engages` des compagnies d'une affaire que son rapport `rapport` ne rend pas à elles : à la
 *  geôle ceux qu'il rend détenus (`mettreAuxFers`) ; les autres quittent le monde (`laisserPartirLeHeros`) comme ils ont quitté
 *  la partie dérivée, impayés, damnés ou à la retraite, sans ce que le rapport porte d'eux : leurs biens passés à un autre, leur
 *  sortie (`EtatDeSuccession.retires`). LDB 75 l.5 ; LDB 19 l.89 ; LDB 05 l.800 ; MyEdO/game#7658 */
function retirerLesAbsents(get: Get, set: Set, engages: readonly Combatant[], rapport: RapportDeRencontre): void {
  const rendus = [...rapport.party, ...('compagnies' in rapport ? rapport.compagnies.flatMap((c) => c.reserve.map((m) => m.heros)) : [])];
  const portes = new Set([...rapport.possessions, ...rendus.flatMap((h) => h.items ?? [])].map((x) => x.uid));
  for (const { detenu, termes } of rapport.detenus) mettreAuxFers(get, set, detenu, termes);
  const la = new Set([...rendus, ...gardes(rapport)].map((h) => h.id));
  const partis = engages.filter((h) => !la.has(h.id));
  if (!partis.length) return;
  set((s: Jeu) => ({ possessions: s.possessions.filter((p) => !portes.has(p.uid)) }));
  for (const { id } of partis) {
    set((s: Jeu) => ecrireActeur(s, id, (h) => ({ ...h, items: (h.items ?? []).filter((i) => !portes.has(i.uid)) })));
    laisserPartirLeHeros(get, set, id);
  }
  const sorties = Object.fromEntries(partis.flatMap((h) => [h.id, idDeRosterDuMembre(h)]).flatMap((id) => (id in rapport.retires ? [[id, rapport.retires[id]]] : [])));
  if (Object.keys(sorties).length) set((s: Jeu) => ({ succession: { ...s.succession, retires: { ...s.succession.retires, ...sorties } } }));
}

/** Les membres des compagnies `ids` ne sont plus Brisés : leur retour les tient cachés de tout ennemi. LDB 16 l.56-58 ; CRB 042 l.69 */
function reprendreCourage(get: Get, set: Set, ids: readonly IdDeCompagnie[]): void {
  const { catalogue } = get();
  const brises = ids.flatMap((id) => effectifDeLaCompagnie(get(), id)).filter((h) => !h.dead && hasCondition(h, COND.brise, catalogue)).map((h) => h.id);
  if (!brises.length) return;
  set((s: Jeu) => ecrireActeur(s, brises, (h) => {
    const remis = structuredClone(h);
    purgerLesEtats(remis, (x) => x.id === COND.brise, catalogue);
    return remis;
  }));
}

/** Rend au monde de `get` le rapport `rapport` de sa première affaire en attente, jouée dans sa partie dérivée, ceux qu'il ne
 *  rend pas à leur compagnie retirés (`retirerLesAbsents`). D'une
 *  visite (MyEdO/game#7015) : chaque héros de la réserve de sa compagnie remplacé par celui du rapport, à son logement
 *  et à son rang, les possessions de ses membres vivants remplacées, le compteur d'ids avancé au-delà des ids portés
 *  (`marquerLesIdsPortes`), son journal ajouté, ses morts (`journaliserLesMorts`), la fin de la visite au site du
 *  rapport (`finirLaVisite`), la visite retirée, puis la suivante résumée si elle peut l'être (`resumerLaRencontre`),
 *  et quand aucune n'attend plus, la reprise du pas (`reprendreLeTour`). D'une rencontre : la réserve de ses
 *  compagnies (jamais leur position ni leur faction), le groupe engagé (`party`) quand la compagnie du groupe en est,
 *  et les possessions de leurs membres (`membresDe`) remplacés, le compteur d'ids avancé, son journal ajouté, puis la
 *  suite de son issue (`suivreLIssue`). Rend le refus (`refusDeRendreLaRencontre`), sans rien écrire ; `null` : le
 *  rapport est rendu. MyEdO/game#5221 */
export function rendreLaRencontre(get: Get, set: Set, rendu: RapportDeRencontre): RaisonDuRefus | null {
  const rapport = auGroupeDuMonde(get(), rendu);
  const refus = refusDeRendreLaRencontre(get(), rapport);
  if (refus) return refus;
  const monde = get();
  const { rencontres: [rencontre] } = monde.tourDeCampagne!;
  for (const { ref, marques } of rapport.biens) ecrireLesMarques(get, set, ref, () => marques);
  if ('visite' in rencontre) {
    const { site } = garanti('site' in rapport ? rapport : undefined, rencontre.visite, 'rapport de la visite');
    const rendus = new Map(rapport.party.map((h) => [h.id, h]));
    const morts = mortsDesCompagnies(get());
    retirerLesAbsents(get, set, effectifDeLaCompagnie(get(), rencontre.visite), rapport);
    const joueurs = new Set([...rendus.keys(), ...gardes(rapport).map((h) => h.id)]);
    set((s: Jeu) => ({
      ...rendreLaBandeDeLAffaire(s, monde, { party: s.party, compagnies: avecLaReserve(s.compagnies, rencontre.visite, (reserve) => reserve.map((m) => ({ ...m, heros: rendus.get(m.heros.id) ?? m.heros }))) }, rapport, (id) => joueurs.has(id)),
      possessions: [...s.possessions.filter((p) => !joueurs.has(p.ownerId)), ...rapport.possessions],
    }));
    get().marquerLesIdsPortes(rapport);
    ecrireLeJournalDuRapport(get, monde, rapport);
    journaliserLesMorts(get, morts);
    finirLaVisite(set, rencontre.visite, site);
    avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
    if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
    else reprendreLeTour(get, set);
    return null;
  }
  const { issue, compagnies, enfuis } = garanti('issue' in rapport ? rapport : undefined, rencontre.fait, 'rapport de la rencontre');
  const ids = compagniesDe(rencontre);
  const rendues = new Map(compagnies.map((c) => [c.id, c]));
  const membres = new Set([...membresDe({ party: rapport.party, compagnies, compagnieDuGroupe: get().compagnieDuGroupe }, ids), ...gardes(rapport).map((h) => h.id)]);
  const avant = avantLaRencontre(get(), rencontre);
  retirerLesAbsents(get, set, ids.flatMap((id) => effectifDeLaCompagnie(monde, id)), rapport);
  set((s: Jeu) => ({
    ...rendreLaBandeDeLAffaire(s, monde, {
      party: ids.includes(s.compagnieDuGroupe) ? rapport.party : s.party,
      compagnies: s.compagnies.map((c) => {
        const { reserve = c.reserve, flags } = rendues.get(c.id) ?? {};
        return { ...c, reserve, ...(flags ? { flags: { ...c.flags, ...flags } } : {}) };
      }),
    }, rapport, (id) => membres.has(id)),
    possessions: [...s.possessions.filter((p) => !membres.has(p.ownerId)), ...rapport.possessions],
  }));
  get().marquerLesIdsPortes(rapport);
  ecrireLeJournalDuRapport(get, monde, rapport);
  reprendreCourage(get, set, ids);
  suivreLIssue(get, set, rencontre, issue, avant, enfuis);
  return null;
}

/** Le tour part : les candidats renvoyés, les bandes de l'IA rangées (`rangerLesBandes`), le camp de chacune établi où elle se tient si elle n'en a pas (`Compagnie.camp`), celles qui sont passées chez elles rentrées à lui, les ordres de l'IA donnés, chacun en route, jusqu'à sa première attente. */
function lancerLeTour(get: Get, set: Set): void {
  renvoyerLesCandidats(get, set);
  rangerLesBandes(get, set);
  set((s: Jeu) => bandesVuesNotees(s));
  set((s: Jeu) => (s.reglageDuTour?.depuisLeCamp ? { compagnies: s.compagnies.map(aSonCamp) } : {}));
  for (const c of get().compagnies) if (c.position && campDe(get(), c) !== undefined && campDe(get(), c) !== c.position.lieu) gagner(get, set, c.id, campDe(get(), c)!);
  parReprise(get, donnerLesOrdresDeLIA(get, set), () => parReprise(get, revelerEtPartir(get, set), () => reprendreLeTour(get, set)));
}

export function creerActionsDuTourDeCampagne(get: Get, set: Set) {
  return {
    poserLesCompagniesDeDepart: (humaines) => poserLesCompagniesDeDepart(get, set, humaines),
    ordonner: (compagnie, ordre) => {
      const refus = refusDOrdonner(get(), compagnie, ordre);
      if (refus) return void refuserGeste(get, set, refus);
      const marche = marcheOrdonnee(get(), compagnie, ordre);
      if (ordre.verbe === 'deplacer' && marche && marcheSurLeChamp(get(), compagnie, marche.route, ordre.vers.lieu)) return traverserLaVille(get, set, compagnie, ordre, marche);
      avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, [compagnie]: ordre } }));
    },
    passerChezSoi: (compagnie, lieu) => {
      const refus = refusDePasserChezSoi(get(), compagnie, lieu);
      if (refus) return void refuserGeste(get, set, refus);
      changerLaCompagnie(set, compagnie, aSonCamp);
      gagner(get, set, compagnie, lieu);
      if (compagnie === get().compagnieDuGroupe) get().ouvrirLeLieu();
    },
    envoyerUnEclaireur: (compagnie, lieu) => {
      const refus = refusDEnvoyerUnEclaireur(get(), compagnie, lieu);
      if (refus) return void refuserGeste(get, set, refus);
      partirEnEclaireur(get, set, compagnie, lieu);
    },
    resoudreLeTour: () => {
      const refus = refusDeResoudreLeTour(get());
      if (refus) return void refuserGeste(get, set, refus);
      const { mainRendue, ...tour } = get().tourDeCampagne!;
      if (mainRendue) {
        set({ tourDeCampagne: tour });
        return parReprise(get, revelerEtPartir(get, set, [get().compagnieDuGroupe]), () => reprendreLeTour(get, set));
      }
      set((s: Jeu) => ({ compagnies: s.compagnies.map(({ sortie: _sortie, ...c }) => c) }));
      cloturer(get, set, undefined, [{ verbe: 'reglerLesCaptifs' }, { verbe: 'lancerLeTour' }]);
    },
    traiterAvecUneFranche: (compagnie, franche, geste) => traiterAvecUneFranche(get, set, compagnie, franche, geste, absorber(get, set)),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['escarmoucheDeRencontre', 'brasDeFer', 'croisement', 'solde', 'traque', 'embuscade', 'pistage', 'opsDuTour', CACHETTE, PRENDRE, DEFIER] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test de Puissance d'un camp de la première rencontre en attente, résumée (`resumerLaRencontre`) : à l'étape du
     *  camp 1, avec sa paire, l'étape qui la précède, chaque camp perd 10 + le DR de l'autre, 5 au moins
     *  (`mightReduction`), de la Puissance de son Test (`base`), et ses hommes avec elle (`subirLesPertes`).
     *  Où les deux camps gardent de la Puissance et des hommes, le Round suivant
     *  (`ouvrirLeRound`), jusqu'au dernier (`roundsDeLaRencontre`) ; sinon la Puissance restante la plus haute l'emporte
     *  (`battleOutcome`), puis la suite de l'issue (`suivreLIssue`). ADE II 08 l.120, l.124 ; MyEdO/game#7010 ; MyEdO/game#7672 */
    escarmoucheDeRencontre: (get, set, step, _hero, ctx) => {
      const rencontre = get().tourDeCampagne!.rencontres[0];
      const round = garanti(step.meta?.roundDeBataille, step.id, 'Round de l’escarmouche');
      if ('visite' in rencontre || step.id !== `escarmouche-${rencontre.fait}-${round}-1`) return;
      const paire = ctx.steps[ctx.index - 1];
      const tests = [paire, step].map((etape) => ({
        base: garanti(etape.base, etape.id, 'Puissance du Test de l’escarmouche'),
        dr: garanti(etape.result, etape.id, 'Test de Puissance de l’escarmouche résolu').sl,
      }));
      const [allie, ennemi] = tests.map(({ base }, camp) => clampMight(base - mightReduction(tests[1 - camp].dr)));
      const avant = avantLaRencontre(get(), rencontre);
      const a = subirLesPertes(get, set, rencontre, [{ depart: tests[0].base, finale: allie }, { depart: tests[1].base, finale: ennemi }]);
      const applique = a.length ? { applique: a, dejaDites: true as const } : undefined;
      if (round < roundsDeLaRencontre(get(), rencontre) && allie > 0 && ennemi > 0 && hommesParCamp(get(), rencontre).every((n) => n > 0)) {
        journaliserLesMorts(get, avant.morts);
        ouvrirLeRound(get, set, rencontre, round + 1, [allie, ennemi]);
      } else suivreLIssue(get, set, rencontre, ISSUE_DE_LA_BATAILLE[battleOutcome(allie, ennemi)], avant, [], REGLE_DE_L_ESCARMOUCHE);
      return applique;
    },
    /** Le Test d'un camp d'un bras de fer (`cloreApresLesBrasDeFer`) : à l'étape du second camp, avec sa paire, l'étape
     *  du même lieu qui la précède, le Test opposé (`issueOpposee`), l'initiateur à l'attaque ; le camp perdant
     *  vaincu à son lieu et le vainqueur ne l'étant plus (`cederLaPlace`) ; puis le fait
     *  `bras-de-fer` au journal, et à DR égal, quand un joueur en est (`tenuParUnHumain`), nul ne cède : une rixe. LDB 12 l.160 ; CRB 024 l.83 ; MyEdO/game#7191 */
    brasDeFer: (get, set, step, _hero, ctx) => {
      const paire = ctx.steps[ctx.index - 1];
      if (paire?.kind !== 'brasDeFer' || paire.meta?.lieu !== step.meta?.lieu) return;
      const s = get();
      const { winner, a, d } = issueOpposee(paire, step, catalogueDu(s));
      const camps = [paire, step].map((etape) => garanti(etape.meta?.compagnies, etape.id, 'camp du bras de fer'));
      const designe = (camp: readonly IdDeCompagnie[]) => camp.map((id) => designeLaCompagnie(s, id));
      const rixe = a.sl === d.sl && camps.flat().some((id) => tenuParUnHumain(s, id));
      const gagnant = rixe || winner === 'egalite' ? null : winner === 'attaquant' ? 0 : 1;
      const vainqueur = gagnant === null ? null : camps[gagnant];
      if (gagnant !== null) {
        cederLaPlace(get, set, camps[gagnant], camps[1 - gagnant]);
      }
      journaliser(get, {
        genre: 'bras-de-fer', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, garanti(step.meta?.lieu, step.id, 'lieu du bras de fer')),
        camps: [designe(camps[0]), designe(camps[1])], dr: [a.sl, d.sl], vainqueurs: vainqueur && designe(vainqueur),
      });
      if (rixe) {
        poserLesRencontres(get, set, [{ lieu: { lieu: garanti(step.meta?.lieu, step.id, 'lieu de la rixe') }, rixe: true, camps: [[...camps[0]], [...camps[1]]] }]);
      }
      return undefined;
    },
    /** Le choix d'une bande à un croisement (`ouvrirLesCroisements`) : à la dernière étape de son lieu, tous connus, il se dénoue
     *  (`denouerLeCroisement`), une fois lue la réponse à chaque alliance proposée (`reponsesALAlliance`). MyEdO/game#7875 */
    croisement: (get, set, step, _hero, ctx) => {
      const lieu = garanti(step.meta?.lieu, step.id, 'lieu du croisement');
      const duLieu = (e: typeof step) => e.kind === 'croisement' && e.meta?.lieu === lieu;
      if (ctx.steps.slice(ctx.index + 1).some(duLieu)) return undefined;
      const choisis = new Map(ctx.steps.slice(0, ctx.index + 1).filter(duLieu).map((e) => [garanti(e.meta?.compagnies, e.id, 'bande du croisement')[0], choixDeLEtape(e)]));
      if (!litLaReponse(step)) {
        const x = garanti(croisementAuLieu(get(), lieu, step.meta?.allies), lieu, 'croisement du lieu');
        const reponses = reponsesALAlliance(get(), x, choixDuCroisement(get, set, x, choisis, step.meta?.allies !== undefined));
        if (reponses.length) return { insert: reponses };
      }
      denouerLeCroisement(get, set, lieu, choisis, step.meta?.allies);
      return undefined;
    },
    /** Le Test qui retient la troupe impayée d'une compagnie (`retenirLaTroupe`). ADE II 08 l.56 ; MyEdO/game#7672 */
    solde: (get, set, step) => retenirLaTroupe(get, set, step),
    /** Un acte d'une chasse du tour (`chasserLeTour`), son fuyard à un lieu voisin (`fuirAuLieuVoisin`). MyEdO/game#7467 */
    traque: (get, set, step, _hero, ctx) => jugerLaChasse(get, set, step, ctx, (id) => fuirAuLieuVoisin(get, set, id)),
    /** Un acte d'une embuscade du tour (`tomberDansLEmbuscade`), son combat une rencontre sur sa route. MyEdO/game#7467 */
    embuscade: (get, set, step, _hero, ctx) => jugerLEmbuscade(get, set, step, ctx, ({ bande, proie, route }) =>
      poserLesRencontres(get, set, [{ route, minute: get().gameTime, camps: garanti(campsDe(get(), [bande, proie].map((id) => garanti(compagnieParId(get(), id), id, 'compagnie de l’embuscade')), () => true), route, 'camps de l’embuscade') }])),
    /** Le Test d'une compagnie qui en piste une autre (`prendreLaPiste`). MyEdO/game#7875 */
    pistage: (get, set, step) => {
      const { compagnie, proie } = garanti(step.meta?.pistage, step.id, 'piste jugée');
      if (jugerLaPiste(get, compagnie, proie, estJete(step.result) ? jetDeLOpposition(step, step.result, catalogueDu(get())) : undefined)) suivreLaPiste(get, set, compagnie, proie);
    },
    /** Les ops d'un héros au tour (`jouerLesOpsDuTour`). MyEdO/game#7420 */
    opsDuTour: (get, set, step) => applyOpsDuTour(get, set, step),
    /** La levée de l'étape reprend à la cachette de rang tombé (`tirerLaCachette`). MyEdO/game#7467 ; #7589 */
    [CACHETTE]: (get, set, step) => {
      const [levee] = garanti(step.meta?.leveeCachee, step.id, 'levée à cacher');
      leverDesCompagnies(get, set, { ...levee, lieu: cachettes(get(), levee.entour)[garanti(step.de?.result, step.id, 'dé tombé').total - 1] });
    },
    [PRENDRE]: (get, set, step) => jugerLeCommandement(get, set, step, absorber(get, set)),
    [DEFIER]: (get, set, step, _hero, ctx) => jugerLeDefi(get, set, step, ctx.steps[ctx.index - 1], absorber(get, set)),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** Le départ du tour (`lancerLeTour`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y confie. MyEdO/game#5325 */
    lancerLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : lancerLeTour(get, set)),
    /** Les rixes du tour, puis sa clôture (`cloreApresLesRixes`) — verbe de CLÔTURE (#1508). MyEdO/game#7194 */
    cloreApresLesRixes: (get, set, { morts }) => cloreApresLesRixes(get, set, morts),
    /** La clôture du tour après ses bras de fer (`cloreApresLesBrasDeFer`) et sa justice (`jugerLeTour`) — verbe de
     *  CLÔTURE (#1508) : tant qu'une séquence attend, elle s'y confie. MyEdO/game#7191 ; MyEdO/game#7420 */
    cloreLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : cloreLeTour(get, set)),
    /** La solde des troupes du tour (`noyau/soldeDesTroupes.ts`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, elle
     *  s'y confie. MyEdO/game#7672 */
    solderLesTroupes: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : solderLesTroupes(get, set, get().tourDeCampagne!.debut)),
    /** Les rumeurs du tour : elles passent entre compagnies d'un même lieu (`passerLesRumeurs`), puis l'IA va aux nouvelles
     *  (`allerAuxNouvelles`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, elles s'y confient. MyEdO/game#7128 */
    prendreLesNouvelles: (get, set, fin) => {
      if (sequenceEnAttente(get())) return confierLaSuite(set, [fin]);
      if (!fin.compagnies) passerLesRumeurs(get, set);
      allerAuxNouvelles(get, set, fin.compagnies);
    },
    /** L'humeur des habitants des lieux au terme d'un tour (`noyau/humeurDesLieux.ts`) — verbe de CLÔTURE (#1508). MyEdO/game#7672 */
    compterLHumeur: (get, set) => compterLHumeur(get, set),
    /** Ce que l'humeur comptée fait au tour, les affaires des villes (`noyau/affairesDeVille.ts`), les réfugiés en marche (`noyau/refugies.ts`), les travaux que les factions ordonnent, les chefs qui servent encore ou s'en vont (`noyau/chefs.ts`), puis l'entente des factions (`noyau/ententes.ts`), leurs accords (`noyau/accords.ts`) et ce qu'elles proposent (`noyau/diplomatieDeLIA.ts`) — verbe de CLÔTURE (#1508). MyEdO/game#7672 */
    suivreLHumeur: (get, set) => {
      suivreLHumeur(get, set);
      const menacee = (garde: Compagnie, lieu: IdDeLieu) => forcesHostiles(get(), garde).compagnies.has(lieu);
      tenirLesConseils(get, set, get().tourDeCampagne!.debut, (lieu) => {
        const garde = gardeDuLieu(get(), lieu);
        return garde !== undefined && menacee(garde, lieu);
      });
      suivreLesRefugies(get, set);
      ordonnerLesTravaux(get, set, menacee);
      suivreLesChefs(get, set);
      suivreLesFranches(get, set);
      compterLesEntentes(get, set);
      suivreLesAccords(get, set);
      menerLaDiplomatie(get, set);
    },
    /** Des compagnies à lever, l'une après l'autre — verbe de CLÔTURE (#1508). MyEdO/game#7467 */
    leverDesCompagnies: (get, set, levee) => leverDesCompagnies(get, set, levee),
    /** Le tour suivant après les levées du tour — verbe de CLÔTURE (#1508). MyEdO/game#7467 */
    passerAuTourSuivant: (get, set) => passerAuTourSuivant(get, set),
    /** Les chasses du tour avant sa justice (`noyau/chasse.ts`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend,
     *  elles s'y confient. MyEdO/game#7467 */
    chasserLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : chasserLeTour(get, set, fin.chasseurs)),
    /** Le dénouement de la poursuite d'un recherché, son fuyard à un lieu voisin (`fuirAuLieuVoisin`) — verbe de CLÔTURE (#1508).
     *  MyEdO/game#511 */
    jugerLaTraque: (get, set, fin) => jugerLaTraque(get, set, fin, (id) => fuirAuLieuVoisin(get, set, id)),
    /** La justice du tour avant sa clôture (`noyau/justiceDuTour.ts`) — verbe de CLÔTURE (#1508) : tant qu'une séquence
     *  attend, elle s'y confie. MyEdO/game#7420 */
    jugerLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : jugerLeTour(get, set, fin.gestes)),
    /** La suite de la fouille du vainqueur, sa séquence jouée (`reprendreApresLeLieu`) — verbe de CLÔTURE (#1508). MyEdO/game#5274 */
    reprendreApresLeLieu: (get, set) => reprendreApresLeLieu(get, set),
    /** Ce que rapporte un lieu tenu, avant la justice du tour — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y
     *  confie (`unLieuAttend`). MyEdO/game#7431 */
    rapporterLeLieu: (get, set, fin) => (unLieuAttend(get()) ? confierLaSuite(set, [fin]) : rapporterLeLieu(get, set, fin.lieu)),
    /** Le rapport d'un lieu après ce qu'il vaut à sa bande — verbe de CLÔTURE (#1508). MyEdO/game#7431 */
    direLeRapport: (get, set, fin) => (unLieuAttend(get()) ? confierLaSuite(set, [fin]) : direLeRapport(get, set, fin)),
    /** Le pas du tour reprend APRÈS l'entretien de son temps — verbe de CLÔTURE (#1508). */
    reprendreLeTour: (get, set, { morts }) => reprendreLeTour(get, set, new Set(morts)),
    /** L'issue de la bataille où le groupe a joué la première rencontre en attente (`ouvrirLaBataille`) : le groupe
     *  rendu à sa scène, les pertes de chaque camp (`subirLesPertes`), puis la suite de son issue (`suivreLIssue`) — verbe de
     *  CLÔTURE (#1508). ADE II 08 l.124 ; MyEdO/game#7672 */
    suivreLaBataille: (get, set, { issue, puissances, generalAbattu, aTenu, retour, morts, valeurs, debout, idsDebout, chefs }) => {
      const rencontre = get().tourDeCampagne!.rencontres[0];
      if ('visite' in rencontre) return;
      if (retour !== undefined) get().quitterLaScene(retour);
      subirLesPertes(get, set, rencontre, [{ ...puissances.allie, detruit: aTenu }, puissances.ennemi], generalAbattu ? chefAdverse(get(), rencontre)?.heros : undefined);
      suivreLIssue(get, set, rencontre, ISSUE_DE_LA_BATAILLE[issue], { morts: new Set(morts), valeurs, debout, idsDebout, chefs }, []);
    },
    /** La fin d'un trajet du tour après la fin de sa dernière Étape — verbe de CLÔTURE (#1508) : tant qu'une séquence
     *  attend, elle s'y confie, comme `reprendreLeTour`. MyEdO/game#7127 */
    finirLeTrajet: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : finirLeTrajet(get, set, fin.compagnie)),
  },
} satisfies FragmentDeTables;
