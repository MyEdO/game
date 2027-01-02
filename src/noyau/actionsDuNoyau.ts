import type { UsageDuPrisme } from './prismeDePouvoir';
import type { RaisonDuRefus } from '../engine/journal';
import type { CharKey, Difficulty, Main, RangRapide } from '../engine/types';
import type { GenreDeDepot } from '../engine/activities';
import type { BattleActionMode } from '../data/schemas/defs/combat/actions';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';
import type { ShootingStanceKey, ValeurJson } from './etat';
import type { OptionDeDetermination } from './combat/determination';
import type { OptionsDuClic } from './targetingModes';
import type { IndiceAffiché } from './monde/clues';
import type { CreatorDraft } from './creation/brouillon';
import type { EntreeDeLEngagement, HerosEngage, RemplacantEngage } from './creation/engagement';
import type { OptionsDeCreationDeCompagnie, OptionsDeRecrutement } from './partyFlow';
import type { VerbesDeJet } from './rollFlowSpecs';
import type { IdParticipantDeCampagne } from './participantsDeCampagne';
import type { VerbeDeReglage } from './reglagesDuJet';
import type { VerbeDeChoix } from './choixDesFenetres';
import type * as tavernFlow from './tavernFlow';
import type { ModeDEvaluation } from './merchantFlow';
import type { MoyenDOuverture } from './monde/moyensDOuverture';
import type { Pt } from './monde/path';
import type { GesteDeplacant } from './aretes';
import type {
  IdDAffliction,
  IdDeCombattant,
  IdDeCombattantAPlacer,
  IdDeHeros,
  IdDeMembre,
  IdDePatient,
  IdDeCibleDeSort,
  IdDeHerosPlace,
  IdDAccord,
  IdDeCaptif,
  IdDeChef,
  IdDeCompagnie,
  IdDeFaction,
  IdDeProfil,
  IdDePorteur,
  IdDePossession,
  IdDObjet,
  IdDEntiteDeScene,
  IdDuClic,
  IdDePorte,
  IdDIndice,
  IdDObjectif,
  IdDAmbition,
  IdDEtapeDAmbition,
  IdDeSorteDAmbition,
  IdDIntention,
  IdDIntimidation,
  IdDuCoupDAvantage,
  IdDeRuse,
  IdDeLigneDeButin,
  IdDeCargaison,
  IdDePorteurDeCargaison,
  IdDOffreDeCargaison,
  IdDeDepot,
  IdDeSort,
  IdDeDomaine,
  IdDePanoplie,
  IdDeGarniture,
  IdDeCondition,
  IdDeRuneDormante,
  IdDeFaveur,
  IdDActivite,
  IdDApparence,
  IdDEmplacementDuCorps,
  IdDeTalent,
  IdDePetitProdige,
  IdDeTrait,
  IdDeCarriere,
  IdDeCreneau,
  IdDeCompetenceOuDeTalent,
  IdDActionDEntite,
  IdDEchoppeDuLieu,
  IdDHebergementDuLieu,
  IdDeServiceDuLieu,
  IdDOffreDuService,
  IdDeRoute,
  IdDeModeDeVoyage,
  IdDeRoleABord,
  IdDeStation,
  IdDePoste,
  IdDePosteAArmer,
  IdDeTraitNaval,
  IdDeVehicule,
  IdDeCompetence,
  IdDeCompetenceDeDefense,
  IdDAttaque,
  IdDeManoeuvre,
  IdDObjetRamassable,
  IdDeRangeeDeSite,
  IdDeTableDeSites,
  IdDeFouille,
  IdDePorteurDAvancement,
  IdDObjetDuCatalogue,
  IdDeNiveau,
  IdDeGesteOffert,
  IdDeMotivation,
  IdDeGenerateur,
  IdDUsage,
  IdDAffaireDeVille,
  IdDeDeliberation,
  IdDeSiege,
  IdDeVoix,
  IdDIssue,
  IdDeSortAApprendre,
  IdDArticle,
} from './designations';
import type { FenetreAValider, FenetreQuiSeFerme } from './modalArbiter';
import type { RefDesignee, TexteLibre } from '../data/schemas/grammaire/ref';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import type { ReglageDeLampe } from '../data/schemas/grammaire/valeurs/objets';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';

/** Ce qu'un verbe reçoit sans le désigner, parce que le geste le crée : le brouillon d'un héros et l'id que son roster
 *  lui donne (`HerosEngage`). Exempt de désignation seulement : l'hôte en lit chaque champ à sa forme (`lireALaForme`). */
export type HorsDesignation<T> = T;
/** L'Indice d'intérêts d'un placement en banque, choisi entre 1 et 10 (LDB 23 l.166). */
export type IndiceDePlacement = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
/** Un pas relatif au cap du meneur (`avancerDUnPas`). */
export type PasRelatif = 'avant' | 'arriere' | 'gauche' | 'droite';

/** Les gestes de la BARRE de l'actif (#3610) : chacun est le verbe qu'une offre du registre déclare (`ENTREES_PAR_RUN`,
 *  `actionRegistry.ts`), et nul autre geste ne le joue. Le refus de son geste le juge (`refusDuGeste`), dont l'offre
 *  est la projection : refusé, et dit, hors de l'entrée qui l'admet ; l'intention que cette offre arme s'arme chez l'émetteur. */
export interface VerbesDeLaBarre {
  /** Arme l'intention de l'offre `intentionId` (`ActionDef.intent`) : sa portée se peint, le clic du champ la commet. */
  armerLIntention: (intentionId: IdDIntention) => void;
  /** Arme le mode `mode` du combat (`battle.action`) : le clic-cible le commet. */
  armerLeMode: (mode: BattleActionMode) => void;
  /** Arme une ATTAQUE (id d'`AttackOption` : 'arme'/'morsure'/'tentacule'/'pietinement'…) pour le clic-ennemi
   *  — source UNIQUE de l'attaque armée. Toggle → 'arme'.
   *  Le clic-ennemi résout l'attaque armée via l'approche-puis-frappe (cliquerLeCombattant). */
  armerLAttaque: (attaqueId: IdDAttaque) => void;
  /** Résout sur-le-champ l'attaque IMMÉDIATE `attaqueId` (`attaqueImmediate`, `AttackOption.id`). LDB 85 l.170 */
  lancerLAttaqueDeZone: (attaqueId: IdDAttaque) => void;
  /** Action « Viser » (sans jet) : +20 (Accessible) au prochain tir tant que c'est la dernière action. */
  prendreLaVisee: () => void;
  /** Recharger l'arme `weaponUid` du Tour, portée par l'actif ou pièce que sert son équipage (`rechargeDuTour`), par
   *  `ouvrirLaRecharge`. LDB 62 l.333 ; CRB 086 l.296 ; MDG 58 l.27 */
  rechargerLArme: (weaponUid?: IdDObjet) => void;
  /** Met fin à l'entrave que tient l'arme `weaponUid` de l'actif : ses pions quittent chaque combattant, sans Action.
   *  LDB 62 l.256 ; CRB 086 l.238 */
  mettreFinALEntrave: (weaponUid: IdDObjet) => void;
  /** Sélectionne la munition à tirer (uid d'un item `kind 'ammo'`). */
  approvisionnerLArme: (uid: IdDObjet, weaponUid?: IdDObjet) => void;
  /** Perturbante (LDB 62 l.270-272) : bascule le mode « Repousser » (1 m/DR au lieu des Dégâts). */
  basculerLeModeDeTouche: (mode: ModeDeTouche) => void;
  /** Bascule une POSTURE DE TIR pré-armée du combattant actif (`battle.stances`, spec HUD §1a G5) :
   *  le choix se pose hors modale, le prochain `AttaqueDue` le reçoit déjà armé. */
  basculerLaPosture: (stance: ShootingStanceKey) => void;
  /** « Asperger d'eau » (MDG 82 l.19, #497) — Action DIRECTE (aucune modale) : cible explicite ou
   *  1ᵉʳ candidat éligible adjacent (patron `servirLePoste`). */
  aspergerDEau: (cibleId?: IdDeCombattant) => void;
  /** Tue sans jet l'Inconscient `cibleId` (`armeDuCoupDeGrace`), pour l'Action. LDB 18 l.36 ; AA 46 l.9 ; CRB 036 l.185 */
  achever: (cibleId: IdDeCombattant) => void;
  /** Secourir un allié au contact qui se noie (`secourirLeNoye`). CRB 032 l.49 */
  secourirUnNoye: (cibleId: IdDeCombattant) => void;
  /** « Sur la défensive » sur la Compétence `competence` (`competencesDeDefense`), sans elle celle de la meilleure défense.
   *  LDB 13 l.108-110 ; CRB 034 l.43-45 */
  prendreLaDefensive: (competence?: IdDeCompetenceDeDefense) => void;
  /** L'Action de plus que l'actif tient d'un passif (`actionDePlusOfferte`), son Action prise. ADE II 21 l.236 */
  prendreLActionDePlus: () => void;
  /** Une Action de plus, achetée à la réserve d'Avantage du camp, une fois par Tour (`refusDAcheterUneAction`). AA 84 l.37 */
  acheterUneAction: () => void;
  /** Désengagement (LDB 15 l.43-68) : menu Sacrifier l'Avantage / Esquiver / Fuir / Renoncer. */
  rompreLEngagement: () => void;
  /** Action « cumuler l'Avantage » (LDB 09 l.303-306) : Test de la Compétence `skillId` (Intuition/
   *  Savoir/Survie/Prière) via la modale de Test standard ; sur réussite +1 Avantage plafonné. Coûte l'Action. */
  gagnerLAvantage: (skillId: IdDeCompetence) => void;
  /** L'actif, libre de tout Engagement, sort de la rencontre par une issue du plateau (`refusDeQuitterLeCombat`), sa
   *  monture ou son cavalier avec lui. MyEdO/game#7448 */
  quitterLeCombat: () => void;
  /** Se relever d'À Terre (LDB 16 l.37) : consomme le Mouvement (pas l'Action) ; impossible à 0 PB (LDB 18 l.15). */
  seRelever: () => void;
  /** L'actif se met À Terre au bord du passage où il ne tient pas debout. LSS 38 l.15, l.25 */
  seMettreATerre: () => void;
  /** Finir son Mouvement en l'air, ou se poser. LDB 85 l.433 ; CRB 115 l.108 */
  basculerLeVol: () => void;
  /** Battement `foeId` (`startBattement`) ; absent, l'adversaire se choisit parmi les éligibles (`battementFoes`).
   *  LDB 10 l.103 ; AA 86 l.17 */
  faireUnBattement: (foeId?: IdDeCombattant) => void;
  /** La ruse `ruseId` d'un Talent contre `foeId` (`ouvrirLaRuse`) ; absent, l'adversaire se choisit parmi les éligibles
   *  (`adversairesDeLaRuse`). LDB 10 l.95, l.362, l.451 ; AA 86 l.51 ; CRB 021 l.199 */
  tenterUneRuse: (ruseId: IdDeRuse, foeId?: IdDeCombattant) => void;
  /** Désarmer `foeId` (`startDesarmer`) ; absent, l'adversaire se choisit parmi les éligibles (`adversairesADesarmer`).
   *  LDB 10 l.306 */
  tenterDeDesarmer: (foeId?: IdDeCombattant) => void;
  /** Joue le coup `coupId`, payé à la réserve d'Avantage du camp, contre `foeId` (`ouvrirLeCoup`) ; absent, l'adversaire se choisit
   *  parmi les éligibles (`adversairesDuCoup`). AA 84 l.33-34 */
  tenterUnCoup: (coupId: IdDuCoupDAvantage, foeId?: IdDeCombattant) => void;
  /** Entrée en Frénésie d'un héros (LDB 21 l.31) : ouvrir la modale, lancer le Test de FM, Chance/Résilience, appliquer. */
  entrerEnFrenesie: () => void;
  /** Capacité SUR SOI octroyée par un trait (Métamorphose humain↔hybride de l'Enfant d'Ulric) : résout la
   *  manœuvre `ciblage:'soi'` sur l'acteur et consomme l'Action (la 2ᵉ vient du `loseTurn` de ses effets). Celle qui mène un
   *  engin montre d'abord la route de `trace` (`battle.preview`), un pas par point ; le même tracé rejoué l'engage. EW 18 l.31-35 */
  manoeuvrerSurSoi: (maneuverId: IdDeManoeuvre, trace?: HorsDesignation<string>) => void;
  /** Combat monté (cadre : LDB 14 l.173-185) : enfourcher une monture libre adjacente / en descendre.
   *  Coût = MOUVEMENT sans jet ni Action — MAISON [entériné 2026-07-17] (« Met les en Maison pour le
   *  moment », #526 ; aucune clause de coût citable, LDB 14/15/09 + AA 65-74 fouillés en entier) ;
   *  Chevaucher sans Test : LDB 09 l.112. `mountId` = la monture DÉSIGNÉE (sa pastille sur le champ) ; absent = la
   *  plus proche. */
  monterEnSelle: (mountId?: IdDeCombattant) => void;
  /** Descend de sa monture, ou du véhicule sans ponts où l'on tient une station : on quitte alors l'équipage, la pièce
   *  servie et l'effet de la station. */
  mettrePiedATerre: () => void;
  /** Tente de retirer l'État `etat` (`rule` de l'entrée) à sa monture. AA 67 l.48 */
  calmerLaMonture: (etat: IdDeCondition) => void;
  /** Le cavalier actif fait attaquer sa monture. AA 67 l.13-15 */
  dirigerLaMonture: (cibleId: IdDeCombattant) => void;
  /** L'actif, à bord ou au contact du véhicule `vehiculeId`, y prend la station `station` (`stationsAPrendre`) ;
   *  en changer est le même geste. Refusée quand elle est pleine (`vehicles.json › stations[].count`). Même coût que
   *  `monterEnSelle` : le Mouvement, sans jet ni Action. */
  prendreLaStation: (vehiculeId: IdDeCombattant, station: IdDeStation) => void;
  /** « Servir cette pièce » (MDG 54-58) : le héros actif sert le poste servable `posteUid` (chef s'il est libre, renfort
   *  sinon) ; omis, le 1ᵉʳ servable. Action gratuite (LDB 13 l.106, #3595). KIND-AGNOSTIQUE. */
  servirLePoste: (posteUid?: IdDePoste) => void;
  /** « Quitter la pièce » (release) : libère le poste servi pour un autre — coûte l'Action. */
  quitterLePoste: () => void;
  /** « Pousser » un engin de siège CREWÉ à roues (ADE II 29 l.149, #156) : ouvre le mode de
   *  ciblage-CASE 'poussee' (le clic-sol suivant commet la translation de formation, `targetingModes.ts`).
   *  Chef d'un poste d'engin MOBILE, Action dispo, Équipe ≥ moitié requise (sinon no-op, comme un tir
   *  sous-effectif refusé). Mouvement SIMPLE, aucun jet ; plafonné à `rule('engin-de-siege-vitesse-de-poussee')`. */
  pousserLEngin: () => void;
  /** « Diriger l'équipe » (Commandant d'équipe, AA) : Test de Commandement (+0) pour aider une équipe d'Arme
   *  d'équipe à portée de voix — sur réussite, elle tire au score de Projectiles du commandant. Coûte l'Action. */
  aiderLEquipe: () => void;
  /** « Transmettre le Momentum » à l'allié `allieId` (`alliesAPorteeDeVoix`). CRB 037 l.29 */
  transmettreLeMomentum: (allieId: IdDeCombattant) => void;
  /** Retire l'État `etat` (`rule` de l'entrée) à l'allié `allieId` à portée de voix, plus un par DR après le premier. CRB 037 l.27 */
  encourager: (allieId: IdDeCombattant, etat: IdDeCondition) => void;
  /** Joue l'action d'intimidation `intimidationId` contre l'adversaire en vue `foeId` ; omis, ouvre le choix des cibles
   *  qu'elle offre. LDB 09 l.204 ; CRB 037 l.31-37 */
  tenterDIntimider: (intimidationId: IdDIntimidation, foeId?: IdDeCombattant) => void;
  /** L'actif perd le Momentum pour le donner à ses alliés du rang (`alliesDuRang`). CRB 021 l.228 */
  transmettreLeMomentumAuRang: () => void;
  /** Prête les PA du bouclier de l'actif à l'allié adjacent `allieId`, qui n'en tient pas (`alliesSansBouclier`). CRB 021 l.592 */
  transmettreLaProtection: (allieId: IdDeCombattant) => void;
  /** Manœuvre navale (MDG 59-70) : ouvre la modale du Test de Navigation pour le navire que sert `crewId`. */
  manoeuvrerLeNavire: (crewId: IdDeCombattant) => void;
  /** Le pilote actif fait prendre l'air à son aéronef, de son Mouvement (`changerDAltitude`). DPG 29 l.21, l.58 */
  decoller: () => void;
  /** Il le pose. DPG 29 l.21, l.58 */
  sePoser: () => void;
  /** L'actif ordonne à la coque qu'il mène de plonger d'un cran, en fin de Round (`ordonnerLaProfondeur`). DPG 30 l.107-115 */
  plonger: () => void;
  /** Il lui ordonne de remonter à la surface. DPG 30 l.107-115 */
  remonter: () => void;
  /** Il le fait monter de son Mouvement, sans Test (`altitudeDuMouvement`). DPG 28 l.19 */
  prendreDeLAltitude: () => void;
  /** Il le fait descendre. DPG 28 l.19 */
  perdreDeLAltitude: () => void;
  /** L'actif choisit un foyer de la coque qui le porte et de quoi l'éteindre, puis joue son Test (`etapeDExtinction`). EER 014 l.79, l.105 */
  eteindreLaCoque: () => void;
  /** Un servant du Tour (`pieceADesamorcer`) tente de désamorcer le coup coincé dans la pièce `posteUid`, à défaut la première : son Test, puis
   *  éjecter le coup ou arrêter sa minuterie. DPG 30 l.167 */
  desarmerLaPiece: (posteUid?: IdDePoste) => void;
  /** Chanson de marin (Talent, MDG 39 l.32-40) : ouvre la modale du chanteur (choix de chanson + Test de Chant). */
  chanterLaChanson: (shipId: IdDeCombattant) => void;
  /** Annule TOUT le déplacement décomposé du Tour (R6) tant qu'aucune Action n'a été prise :
   *  restaure positions/orientation depuis `battle.moveSnapshot`. No-op après l'Action. */
  annulerLeDeplacement: () => void;
  /** FIN DU TOUR (spec §1c-bis COIN) : finir avec l'Action intacte ARME la fin (`armerLaFinDuTour`, empreinte de
   *  l'économie du tour, répliquée), le geste suivant passe la main. */
  terminerLeTour: () => void;
}

/** Les actions de JEU (#2817 D5) : tout hôte les porte ; aucune action d'interface. */
export interface ActionsDuNoyau extends VerbesDeJet, VerbeDeReglage, VerbeDeChoix, VerbesDeLaBarre {
  /** Élit (ou oublie, `null`) le porteur `porteurId` du Sort à dissiper (`dispelCarrierId`). */
  designerLeSupport: (porteurId: IdDeCombattant | null) => void;
  /** Désarme le mode du combat (`battle.action`) et l'intention armée de l'émetteur : Échap, le re-clic d'une case armée,
   *  la sortie de la bordée. L'annulation est gratuite, rien n'étant engagé avant le clic-cible. */
  desarmerLeMode: () => void;
  /** Incante le sort `spellId` de `lanceurId` (LDB 46) : en combat, il arme le mode d'incantation, la cible se
   *  désignant au clic ; hors combat, sur `cibleDuSortId` (le lanceur par défaut), un sort non offensif, ou un
   *  Rituel, qui peut viser une bête du lanceur (ADE3 70 l.17). Un sort qu'il n'a pas mémorisé se lit au grimoire qu'il
   *  porte (LDB 47 l.21) ; `supportUid` : le parchemin du lanceur où il le lit (ADE II 21 l.418). */
  incanterLeSort: (lanceurId: IdDeCombattant, spellId: IdDeSort, cibleDuSortId?: IdDeCibleDeSort, supportUid?: IdDObjet) => void;
  /** Arme en combat, pour l'actif `lanceurId`, l'incantation du Sort `spellId` en Action gratuite, contre 1 Momentum
   *  (`refusDIncantationLibre`) ; la cible se désigne au clic. CRB 021 l.728 */
  incanterEnActionGratuite: (lanceurId: IdDeCombattant, spellId: IdDeSort) => void;
  /** Focalise le sort d'Arcane ou de Domaine `spellId` de `lanceurId` : ouvre la modale du Test étendu (LDB 46). */
  focaliserLeSort: (lanceurId: IdDeCombattant, spellId: IdDeSort) => void;
  /** Évacue la réserve de Focalisation de `lanceurId`, pour son Action, sans Test ni Incantation Imparfaite (VDM 10 l.141). */
  quitterLaFocalisation: (lanceurId: IdDeCombattant) => void;
  /** `porteurId` tente, en combat, de se remettre par un Test de `affliction`, un État qu'il porte (LDB 16 l.66, l.84), ou combat un État ou
   *  un Critique du véhicule `coqueId` dont il est l'équipage (MDG 67 l.27, MDG 68 l.24, MDG 70 l.25, l.41). `autrement` : par l'autre Test que l'État offre
   *  (`recover.autrement`, EDOC 043 l.47). */
  seRemettre: (porteurId: IdDeCombattant, affliction: IdDAffliction, coqueId?: IdDeCombattant | null, autrement?: boolean) => void;
  /** `porteurId` joue le geste `gesteId` qu'il joue à son gré (`gestesAuGreDe`), sur l'adversaire en vue `cibleId` quand
   *  le geste en vise un : en combat pour sa part du tour, comme hors combat (MSRC 10 l.113 ; VDM 63 l.149). */
  jouerLeGesteOffert: (porteurId: IdDeCombattant, gesteId: IdDeGesteOffert, cibleId?: IdDeCombattant) => void;
  /** Dissipe le Sort permanent `spellId` que porte `porteurId`, pour l'Action de `lanceurId` (LDB 46 l.161-165). */
  dissiperLeSort: (lanceurId: IdDeCombattant, spellId: IdDeSort, porteurId: IdDeCombattant) => void;
  /** Le porteur du consommable `uid` (`porteurDeLObjet`) l'utilise, sous sa préparation `preparation` ou celle par défaut,
   *  Action gratuite (LDB 13 l.106). MSRC 09 l.7-23 */
  utiliserLObjet: (uid: IdDObjet, usage?: IdDUsage) => void;
  /** Ramasse UN objet d'un décor à portée, sans l'équiper (`entityPickables`). En combat : le combattant actif, au prix de
   *  son Action (`ramassage` de `actions.json`), un objet posé au sol ou une feuille donneuse d'une action authorée (`key` =
   *  `<actionId>:eff:<index>`). Hors combat : un objet posé au sol seulement (un décor authoré se fouille,
   *  `jouerAction`), que le héros `heroId` reçoit, le meneur sans lui. */
  ramasserLObjet: (entityId: IdDEntiteDeScene, key: IdDObjetRamassable, heroId?: IdDeHeros) => void;
  /** Prend le set d'armes `loadoutId` de `combattantId`, Action gratuite (LDB 13 l.106), 1×/tour en combat. */
  prendreLaPanoplie: (combattantId: IdDeCombattant, loadoutId: IdDePanoplie) => void;
  /** Range `garniture` dans l'emplacement rapide `rang` de l'actif `combattantId`, ou le vide (`null`) ; une garniture déjà
   *  rangée échange sa case avec celle qu'elle prend. MyEdO/game#7778 */
  garnirLEmplacement: (combattantId: IdDeCombattant, rang: RangRapide, garniture: IdDeGarniture | null) => void;
  /** Dépense un Point de Détermination de `combattantId` pour l'une de ses options, l'État `etat` pour le
   *  retrait (LDB 17 l.59-61). */
  depenserLaDetermination: (combattantId: IdDeCombattant, option: OptionDeDetermination, etat?: IdDeCondition) => void;
  /** Ferme la fenêtre `fenetre`, que son registre déclare se fermer (`sortie`, `modalArbiter.ts`) ; refusé, et dit,
   *  hors de ce que sa déclaration ouvre (`refusDeLaSortie`). */
  fenetreFermer: (fenetre: FenetreQuiSeFerme) => void;
  /** Valide la fenêtre `fenetre`, que son registre déclare se valider (`validation`, `modalArbiter.ts`) : à quorum,
   *  marque prêt le siège qui décide (`decidingSeat`) et la valide au quorum ; refusé, et dit, hors de ce que sa
   *  déclaration ouvre (`refusDeLaValidation`). */
  fenetreValider: (fenetre: FenetreAValider) => void;
  /** Épingle (`epingle`) ou désépingle un indice du carnet (suivi joueur) ; refusé, et dit, si l'indice est encore
   *  caché (`indiceInconnu`). */
  epinglerLIndice: (indiceId: IdDIndice, epingle: boolean) => void;
  /** Suit (`epingle`) l'objectif `objectifId` de la partie à la place d'un autre, ou n'en suit plus ; refusé, et dit, hors de la pile
   *  (`rangeeInconnue`). MyEdO/game#7898 */
  epinglerLObjectif: (objectifId: IdDObjectif, epingle: boolean) => void;
  /** Donne à `membreId`, ou au groupe sans membre, l'Ambition `ambitionId` parmi celles de son emplacement
   *  (`emplacementsDAmbition`), sous sa sorte ou `sorteId`, à la place de celle qu'il porte, ou de `quittee` s'il en porte plusieurs ; refusé, et dit, en combat, d'une Ambition que
   *  l'emplacement n'offre pas, ou à la place d'une qui a avancé depuis la dernière séance ou qui est tenace. CRB 017 l.13, l.68 ; HEPG 17 l.11, l.46 ; MyEdO/game#7315 */
  fixerLAmbition: (ambitionId: IdDAmbition, membreId?: IdDeMembre, sorteId?: IdDeSorteDAmbition, quittee?: IdDAmbition) => void;
  /** Déclare accomplie l'étape `etapeId` d'une Ambition que porte `membreId`, ou le groupe sans membre ; admis aussi en
   *  combat, refusé, et dit, d'une étape qui n'est pas en cours ou qui ne se déclare pas (`declaree`). HEPG 18 l.11 */
  declarerLEtape: (etapeId: IdDEtapeDAmbition, membreId?: IdDeMembre) => void;
  /** Marque VUS par son siège les indices affichés au Carnet, tels qu'affichés (`marquerVus`, #2415). */
  marquerLesIndices: (affiches: readonly IndiceAffiché[]) => void;
  /** Coop : pose (`levee`) ou retire la demande de pause du prochain début de Round (fenêtre Chance), du siège qui
   *  joue le geste. */
  leverLaMain: (levee: boolean) => void;
  /** « Acquitter une Faveur » (LDB 23 l.145/147) : consomme une Activité d'interlude du héros. */
  solderLaFaveur: (heroId: IdDeHeros, favorId: IdDeFaveur) => void;
  /** Rompt une Faveur — Niveau de Carrière −1 (min 0) si la rumeur se répand (LDB 23 l.139). */
  rompreLaFaveur: (heroId: IdDeHeros, favorId: IdDeFaveur) => void;
  /** Regagne MAINTENANT les Points de Chance du groupe (LDB 17 l.47 « Longues Séances de Jeu » —
   *  règle optionnelle `chance-en-cours-de-session` en mode 'manual'). Réutilise l'Effet `restoreFortune`
   *  (logique partagée via `engine/fortune.restoreFortune`) — pas de duplication. */
  restaurerLaFortune: () => void;
  /** Ouvre le Test d'une Activité de bataille pré-combat (ADE II 28 l.23-50). */
  menerLActionDeBataille: (heroId: IdDeHeros, activityId: IdDActivite) => void;
  /** Opérations bancaires (LDB 23 l.162-168) : `indice` choisi pour un placement (`investir`), tiré au d10 s'il est absent
   *  (LDB 23 l.166) ; refusé et dit sur un autre dépôt. */
  deposerALaBanque: (heroId: IdDeHeros, kind: GenreDeDepot, amountBrass: number, indice?: IndiceDePlacement) => void;
  retirerDeLaBanque: (depotId: IdDeDepot) => void;
  commanderLObjet: (heroId: IdDeHeros, articleId: IdDArticle) => void;
  /** Composition d'équipe : ajoute le héros que le noyau bâtit de `heros` (`herosDeLEngagement`), avec sa Richesse de
   *  départ, dans un emplacement du siège qui décide (`decidingSeat`) / retire un héros (propriétaire seul). Engagé à
   *  gages (`options.aGages`), sa première semaine se paie d'avance par la compagnie qu'il rejoint, refusé sinon.
   *  LDB 75 l.5 */
  recruterLeHeros: (heros: HerosEngage, compagnie?: IdDeCompagnie, options?: OptionsDeRecrutement) => void;
  /** Ouvre la création en cours (`Jeu.creation`, #6048) sur le brouillon `depart`, sinon sur le prochain de la partie, au
   *  siège qui décide, à engager par `entree` (`intentionDEngagement`), ou hors du groupe ; refusée et dite quand une autre
   *  est en cours, que l'entrée ou l'édition de `depart` se refuse (`refusDOuvrirLaCreation`). Ses gestes sont ceux de sa fenêtre (`fenetreChoisir`, `fenetreValider`,
   *  `fenetreFermer`). */
  ouvrirLaCreation: (entree: EntreeDeLEngagement, depart?: HorsDesignation<CreatorDraft>) => void;
  /** Renvoie un héros du groupe ou de la réserve d'une compagnie (propriétaire seul). */
  renvoyerLeHeros: (herosPlaceId: IdDeHerosPlace) => void;
  /** Compagnies (#5251) : crée une compagnie, la première tenant le groupe, pilotée par un profil du jeu (#5214) ; engage au groupe un héros de la réserve
   *  de la compagnie du groupe ; passe un héros engagé à cette réserve ; passe un héros d'une réserve à celle d'une autre
   *  compagnie (#5303), à gages selon `options` (#5236). */
  creerLaCompagnie: (label: TexteLibre, profil?: IdDeProfil, o?: OptionsDeCreationDeCompagnie) => void;
  engagerLeHeros: (membreId: IdDeMembre) => void;
  /** Place un membre vivant de la compagnie du groupe dans la formation d'entrée, ou retire la consigne (#4990). */
  affecterAuRang: (membreId: IdDeMembre, rang: 'devant' | 'derriere' | null) => void;
  mettreEnReserve: (heroId: IdDeHeros) => void;
  changerDeCompagnie: (herosPlaceId: IdDeHerosPlace, compagnie: IdDeCompagnie, options?: OptionsDeRecrutement) => void;
  /** Lie un héros placé au patron dont il devient l'Homme de main, ou l'en délie (`null`) ; refusé et dit par
   *  `refusDAffecterAuPatron` (`noyau/partyFlow.ts`). LDB 75 l.11 */
  affecterAuPatron: (herosPlaceId: IdDeHerosPlace, patronId: IdDeHerosPlace | null) => void;
  /** Nomme un membre lieutenant de sa compagnie, ou l'en révoque ; refusé et dit par `refusDeNommer`, `refusDeRevoquer`
   *  (`noyau/lieutenantsFlow.ts`). MyEdO/game#7875 */
  designerLeLieutenant: (herosPlaceId: IdDeHerosPlace) => void;
  retirerLeLieutenant: (herosPlaceId: IdDeHerosPlace) => void;
  /** Place un combattant à son bord pendant la pause du premier Round d'une bataille à scénario ; refusé et dit par `refusDePlacer`
   *  (`noyau/deploiement.ts`). MyEdO/game#7875 */
  poserLeCombattant: (aPlacerId: IdDeCombattantAPlacer, vers: Pt) => void;
  /** Règle si un membre suit son plan d'office ou à la main (`noyau/progressionDOffice.ts`). MyEdO/game#7875 */
  fixerLaProgression: (herosPlaceId: IdDeHerosPlace, dOffice: boolean) => void;
  /** Loge un membre de la réserve de la compagnie du groupe au nœud `logement` de la carte de l'état, où le temps lui
   *  joue entretien, repas, veille et nuit ; sans logement, il est à la position de sa compagnie (#5302, #5474). */
  installerLeMembre: (membreId: IdDeMembre, logement?: RefDeLieu) => void;
  /** Remplace EN PLACE le héros `heroId` par celui que le noyau bâtit de `heros` (substitution atomique, possession
   *  transférée au siège qui possédait `heroId`) : un autre héros porte la bourse du remplacé ; le même, édité avant la
   *  partie seulement, porte celle de son brouillon. */
  remplacerLeHeros: (heroId: IdDeHeros, heros: RemplacantEngage) => void;
  /** Coop : attribue le héros `heroId` au siège `siege` (`attribuerLeHeros`) ; refusé, et dit, par
   *  `refusDAttribuerLeHeros` (`noyau/sieges.ts`). */
  affecterLeHerosAuSiege: (heroId: IdDeHeros, siege: number) => void;
  affecterLeParticipantAuSiege: (participantId: IdParticipantDeCampagne, siege: number) => void;
  /** Coop : attribue l'emplacement `emplacement` de l'écran d'équipe au siège `siege` (`attribuerLEmplacement`) ;
   *  refusé, et dit, par `refusDAttribuerLEmplacement` (`noyau/sieges.ts`). */
  affecterLEmplacementAuSiege: (emplacement: number, siege: number) => void;
  /** Pose le rôle MJ au siège `siege` (`null` : l'IA) (`poserLeSiegeMJ`) ; refusé, et dit, par `refusDuSiegeMJ`
   *  (`noyau/sieges.ts`). */
  affecterLeSiegeMJ: (siege: number | null) => void;
  /** Coop : attribue la compagnie `compagnie` au siège `siege`, ou la rend au siège du monde (`null`)
   *  (`attribuerLaCompagnie`) ; refusé, et dit, par `refusDAttribuerLaCompagnie` (`noyau/sieges.ts`). MyEdO/game#5221 */
  affecterLaCompagnieAuSiege: (compagnie: IdDeCompagnie, siege: number | null) => void;
  /** Pose l'état propre du projet (`EtatDeJeu.contenuDuProjet`) : les `donnees`, au format que le jeu déclare
   *  (`formatDuContenu`) ; refusé, et dit, dans un jeu sans contenu de projet (`noyau/contenuDuProjet.ts`). MyEdO/game#5300 */
  poserLeContenuDuProjet: (donnees: HorsDesignation<ValeurJson>) => void;
  /** Porte (`porte`) ou ôte un objet de son porteur ; rejoué, il ne change rien (`partyFlow.equiperLObjet`). */
  equiperLObjet: (uid: IdDObjet, porte: boolean) => void;
  /** Ouvre ou ferme la visière du casque `uid` de son porteur : en combat, au prix de l'Action de l'actif qui le porte
   *  (`visiere` de `actions.json`). ADE3 25 l.34 */
  basculerLaVisiere: (uid: IdDObjet) => void;
  /** Règle les obturateurs de la lampe `uid` de son porteur : ouverts, dirigés vers son cap, ou fermés. LDB 74 l.56 ; CRB 100 l.60 */
  reglerLaLampe: (uid: IdDObjet, reglage: ReglageDeLampe) => void;
  /** Réveille contre 1 point de Chance la rune capricieuse `rune` de l'objet `uid`, que `porteurId` porte ou sert, jusqu'à la fin du
   *  combat : à la pause de son premier Round, puis au Tour du porteur. DPG 33 l.60 */
  reveillerLaRune: (porteurId: IdDeCombattant, uid: IdDObjet, rune: IdDeRuneDormante) => void;
  /** Range (`containerUid`) ou sort (null) un objet de son porteur d'un contenant (LDB 64). */
  rangerLObjet: (uid: IdDObjet, containerUid: IdDObjet | null) => void;
  /** Verse dans le solvant `uid` d'un héros une dose de son poison `doseUid`, dont il devient l'antidote. ZI 47 l.113 */
  verserLaDose: (uid: IdDObjet, doseUid: IdDObjet) => void;
  /** Nourrit chaque matin (`nourrir`), ou non, l'objet `uid` d'un héros ; rejoué, il ne change rien. ADE II 21 l.172 */
  nourrirLObjet: (uid: IdDObjet, nourrir: boolean) => void;
  /** Libère ce que retient l'objet `uid` d'un héros : la Qualité quitte l'objet et sa table se tire. ADE II 21 l.177 */
  libererLOccupant: (uid: IdDObjet) => void;
  /** Écrit le Sort `spellId` sur le support vierge `uid` d'un héros : ouvre son Test étendu, dont la réussite en fait un
   *  écrit à achever par le lancement du Sort (`incanterLeSort`). VDM 74 l.19-27. Ou le copie dans son grimoire `uid`, le temps
   *  passant : sans Test pour un lanceur d'Arcane, `enHate` sur un Test qui l'abrège, au Test étendu pour un autre. VDM 76 l.30-31.
   *  Ou y rend lisible, au Test étendu du livre, un Sort encore fermé. VDM 76 l.92, l.94 */
  ecrireLeSort: (uid: IdDObjet, spellId: IdDeSort | null, enHate?: boolean) => void;
  /** Pose le prisme de pouvoir `uid` d'un héros au lieu, pour l'usage `voie` : ouvre son Test étendu. VDM 21 l.154-166 */
  poserLePrisme: (uid: IdDObjet, voie: UsageDuPrisme['voie']) => void;
  creerLaPanoplie: (membreId: IdDeMembre) => void;
  supprimerLaPanoplie: (membreId: IdDeMembre, loadoutId: IdDePanoplie) => void;
  garnirLaPanoplie: (membreId: IdDeMembre, loadoutId: IdDePanoplie, slot: Main, uid: IdDObjet | null) => void;
  /** Donne un objet de son porteur à `destinataireId` (transfert d'inventaire). Arrive NON équipé chez le
   *  destinataire ; recalcule les deux loadouts. Permet de confier une arme/armure au bon porteur. `unites` : d'un paquet, ce qui en part. */
  transmettreLObjet: (uid: IdDObjet, destinataireId: IdDePorteur, unites?: number) => void;
  /** Pose au sol, à la case du groupe, un objet d'un porteur du groupe et le contenu de son contenant (`objetsAuSol.ts`) ; `unites` : d'un
   *  paquet, hors combat, ce qui s'en pose. */
  poserLObjet: (uid: IdDObjet, unites?: number) => void;
  /** Passe le butin des membres trop chargés du groupe à ceux qui ont de la place (`repartitionDeLaCharge.ts`). LDB 61 l.5 */
  repartirLaCharge: () => void;
  /** Choisit un id du catalogue d’apparences admis par l’objet ; le défaut retire la clé (#2113). */
  poserLApparence: (uid: IdDObjet, apparence: IdDApparence) => void;
  /** Choisit l'emplacement où une arme se range hors des mains (`emplacementsDeLArme`) ; celui du catalogue retire la clé. #3441 */
  poserLeRangement: (uid: IdDObjet, emplacement: IdDEmplacementDuCorps) => void;
  /** Achète une Augmentation de Caractéristique (coût in/hors-carrière auto, recalc Blessures). */
  acheterLaCaracteristique: (acheteurId: IdDePorteurDAvancement, char: CharKey) => void;
  /** Achète une Augmentation de Compétence (identité skillId+spec) ; acquiert la Compétence de
   *  carrière non connue à 0 ; l'achat via un slot « (Au choix) » libre le désigne. */
  acheterLaCompetence: (acheteurId: IdDePorteurDAvancement, skill: RefDesignee<IdDeCompetence>) => void;
  /** Achète/augmente un Talent (identité talentId+spec ; refusé hors carrière LDB 07 l.93 / Maxi atteint). */
  acheterLeTalent: (acheteurId: IdDePorteurDAvancement, talent: RefDesignee<IdDeTalent>) => void;
  /** Achète un Trait qu'ouvre un Niveau atteint de la carrière. ADE3 71 l.5 */
  acheterLeTrait: (acheteurId: IdDePorteurDAvancement, trait: IdDeTrait) => void;
  /** Le propriétaire de la bête née en Personnage `possessionUid` lui donne `montant` de ses PX. ADE3 68 l.12 ; VDM 82 l.108 */
  donnerDesPx: (possessionUid: IdDePossession, montant: number) => void;
  /** Se défait d'une prise du Talent au prix qu'il déclare (`rachat`). CRB 021 l.171 */
  quitterLeTalent: (acheteurId: IdDePorteurDAvancement, talent: RefDesignee<IdDeTalent>) => void;
  /** Désigne GRATUITEMENT un emplacement « (Au choix) » de la carrière courante (LDB 09 l.40). */
  designerLeCreneau: (acheteurId: IdDePorteurDAvancement, slotKey: IdDeCreneau, option: RefDesignee<IdDeCompetenceOuDeTalent>) => void;
  /** Apprentissage/mémorisation d'un sort (LDB 46/10) — coût PX via engine/grimoire. */
  acheterLeSort: (acheteurId: IdDePorteurDAvancement, sort: IdDeSortAApprendre) => void;
  /** Apprend, sans PX, un petit prodige d'un Domaine que ses Sorts lui ouvrent. ADE3 79 l.13-15 */
  apprendreLeProdige: (acheteurId: IdDePorteurDAvancement, prodige: IdDePetitProdige) => void;
  /** Après perte de la main principale, rachète 1 DR en mêlée pour 100 PX. CRB 038 l.280 */
  entrainerLaMainSecondaire: (acheteurId: IdDePorteurDAvancement) => void;
  /** Achète un composant d'incantation lié à un Sort d'Arcane/Domaine connu. LDB 46 l.116 */
  acheterLaComposante: (membreId: IdDeMembre, spellId: IdDeSort) => void;
  /** Tire de ses poches un objet prévu, payé sur sa bourse, sous un Talent (`objetPrevu`). LDB 10 ; CRB 021 l.740 */
  prendreDansSesPoches: (membreId: IdDeMembre, trappingId: IdDArticle) => void;
  /** Le membre `membreId` suit son plan conseillé, PX et objets de l'étal de son lieu, jusqu'au premier refus
   *  (`delegationDuPlan.ts`). MyEdO/game#5601 */
  suivreLePlanDuHeros: (membreId: IdDeMembre) => void;
  /** Lie un composant d'incantation à lier à un Sort d'Arcane/Domaine connu, ou un objet de sorcier à un Domaine pratiqué.
   *  LDB 46 l.116 ; VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 */
  designerLObjet: (uid: IdDObjet, designe: IdDeSort | IdDeDomaine) => void;
  /** Écrit la Motivation ou la Destinée d'un héros hors combat (LDB 05) — persisté en save + roster. */
  ecrireLHistorique: (membreId: IdDeMembre, patch: { motivation?: IdDeMotivation; destinee?: TexteLibre }) => void;
  /** Tire la prédiction d'un héros à la table de son Talent. LDB 10 l.313 ; CRB 021 l.203 */
  tirerLaDestinee: (membreId: IdDeMembre) => void;
  /** Tire sur la fiche d'un héros un générateur à sortie « héros », avec le compagnon qu'il lie. GMB 36 l.154-156 */
  tirerSurLaFiche: (membreId: IdDeMembre, generateur: IdDeGenerateur, avec?: IdDeHeros) => void;
  /** CRB 021 l.203 */
  fixerLaDestinee: (membreId: IdDeMembre, texteAttendu: TexteLibre, accord: boolean) => void;
  /** Entraîne une prothèse portée par dépense de PX (Fausse jambe → réapprendre l'Esquive, 200 PX, LDB 73). */
  entrainerLaProthese: (uid: IdDObjet) => void;
  /** Change de Carrière/Niveau (validation LDB 07 l.137 / LDB 08 : complétion, +100 hors Classe) ; `alternatif` : l'entrée
   *  visée à ce Niveau, absent pour celle d'origine. #7492 */
  changerDeCarriere: (acheteurId: IdDePorteurDAvancement, newCareer: IdDeCarriere, newLevel: number, alternatif?: IdDeNiveau) => void;
  /** Change de Carrière à l'interlude par l'Activité facultative qui le porte, à son prix. LDB 23 l.106 */
  changerDeCarriereParActivite: (acheteurId: IdDePorteurDAvancement, newCareer: IdDeCarriere, newLevel: number) => void;
  /** Le clic de la case `pt`, sur ce que le geste y désigne (`entite`), le combat lu dans `battle`. En combat, un
   *  combattant désigné se joue par `cliquerLeCombattant` (le mode de ciblage, la visée armée d'un Tir rapide), une
   *  case libre par `cliquerLaCaseDuCombat` ; `opts` porte la confirmation et l'intention du clic (`OptionsDuClic`).
   *  En exploration, sur l'entité de scène désignée, ce qu'il joue est `intentionDuClicDExploration` (interagir, jouer
   *  l'offre, rejoindre, marcher, refuser, annuler) ; la marche se joue en une passe, pas à pas, sauts compris
   *  (`marcherLeChemin`), et s'arrête au premier pas qui ne se joue plus. */
  cliquerLaCase: (pt: Pt, entite?: IdDuClic, opts?: OptionsDuClic) => void;
  /** Ouvre ou ferme la porte d'un accès que le mobile du monde emprunte, ou les volets qu'il touche, d'une Action (`portesDuMobile`) : en combat toute porte,
   *  en exploration une porte fermée, ou toute porte du bâti d'une scène au déplacement libre ; tenue par un verrou,
   *  elle ne cède qu'au `moyen` offert (`moyensDeLaPorte`). Rend `true` si la porte a bougé ou si le moyen se joue. */
  actionnerLaPorte: (porte: IdDePorte, moyen?: MoyenDOuverture) => boolean;
  /** FRANCHIT l'arête de la case du mobile vers `vers` (case cardinale d'en face) par le `geste` que le joueur choisit
   *  parmi ceux qu'elle offre (`capacitesDuPas`, `aretes.ts`) : du haut d'une escalade, l'escalade ou la chute.
   *  Porteur = le mobile de `gesteDArete`, dont la case se lit dans l'état (exploration : le meneur, le groupe suit ;
   *  combat : l'actif que ce siège mène, héros ou ennemi mené par le siège MJ) ; tout refus est NOMMÉ (`refuserGeste`),
   *  dont un geste que l'arête n'offre pas depuis cette case.
   *  - `escalade` (`WallSeg.climb`, LDB 15 l.53-57) : `ladder` monte d'office (pas de Test) au coût du Mouvement à
   *    ½ vitesse ; `surface` déclenche un Test d'Escalade influençable (cascade RollShell) du mobile, dont l'échec
   *    fait chuter, et consomme l'Action en combat (LDB 13 l.86-88).
   *  - `chute` (LDB 15 l.82) : vers une case plus basse, croisée franchissable comprise, ouvre le choix pré-jet
   *    (Sauter / Tenter le Test `chute`).
   *  - `enjamber` (#700 ; LDB 15 l.55, allège `WallSeg.allege`) : enjamber une croisée de plain-pied ; exploration =
   *    le pas du groupe ; combat = Mouvement seul (1 case + l'allège à ½ vitesse), aucun Test, aucune Action. */
  franchirLArete: (vers: Pt, geste: GesteDeplacant) => void;
  /** POV : pivote le REGARD du meneur d'un cran de 45° (+1 = horaire/droite, -1 = anti-horaire/gauche) —
   *  aucun déplacement (donc pas de réorientation par `orienterSelonLeChemin`). */
  pivoterLeGroupe: (turn: 1 | -1) => void;
  /** Désigne `heroId` meneur commun du groupe hors combat (`meneurChoisi`, lu par `meneurDuMonde`), au siège du monde
   *  (`ownsGroupDecision`, #4530). Refus DIT en combat, d'un autre siège, d'un héros hors du groupe ou qui n'est pas debout. */
  designerLeMeneur: (heroId: IdDeHeros) => void;
  /** POV : un pas RELATIF au cap du meneur (avance/recul/pas latéral) — cap monde = regard tourné de
   *  0/2/4/6 crans (90° par cadran), case d'arrivée via `povStepDest`. Le regard est préservé pour tout
   *  pas ≠ avant (un pas latéral/arrière ne réoriente pas le meneur). */
  avancerDUnPas: (rel: PasRelatif) => void;
  /** JOUE une offre NOMMÉE d'une entité (`ActionOfferte.id`) — l'exécuteur UNIQUE des gestes
   *  d'exploration ; `interagirAvecLEntite` n'en est que le raccourci « joue l'unique offre ». */
  jouerAction: (entityId: IdDEntiteDeScene, actionId: IdDActionDEntite) => void;
  /** TENTE un Test de Compétence hors combat (LDB 12 l.7), sans conséquence, à la Difficulté que l'hôte décide
   *  (LDB 12 l.137) : le héros `heroId` le jette, le meilleur du groupe sans lui (Soutien compris, LDB 12 l.187-200),
   *  en toute cadence. Son issue est l'événement `TEST_JETE`. Refus DIT hors exploration, d'un héros hors du
   *  groupe ou qui ne peut pas le tenter (LDB 09 l.30), et quand personne ne le peut. */
  tenterLeTest: (skill: RefDesignee<IdDeCompetence>, difficulty: Difficulty, heroId?: IdDeHeros) => void;
  /** FOUILLER LA PIÈCE où se tient le groupe (`rooms.roomFocusAt`) — geste d'exploration du GROUPE :
   *  second déclencheur de la découverte des portes secrètes (`decouvertePorteSecrete.fouilleDeLaPiece`),
   *  coûte la maison `fouille-piece-minutes` une fois par geste (LDB 12 l.200). Refus DIT hors exploration,
   *  en dialogue, sans meneur debout, hors de toute pièce. */
  fouillerLaPiece: () => void;
  /** Entre sur un site : à sa rangée `rangee`, sinon à celle que tire le dé de sa table, plus `modificateur`, que la bataille du lieu impose (`ReglageDuTour.fouille`) ; un lieu à
   *  site impose sa rangée, sa table et sa piste, `table` et `surPiste` ne valent que hors de lui. Refusé et dit par
   *  `refusDeChangerDeSite`, `fouilleDuGroupe` et `refusDEntrerAuSite` (`noyau/sites.ts`). Lustria 84 l.9-11, l.44 */
  entrerAuSite: (rangee?: IdDeRangeeDeSite, modificateur?: number, surPiste?: boolean, table?: IdDeTableDeSites) => void;
  /** Le groupe quitte le site où il se tient (#5274) ; refusé et dit hors de tout site et par
   *  `refusDeChangerDeSite` (`noyau/sites.ts`). */
  quitterLeSite: () => void;
  /** Le héros `heros` mène la fouille `fouille` du site où se tient le groupe (Lustria 84 l.44-51) ; refusé et dit par
   *  `refusDeFouillerLeSite` (`noyau/sites.ts`). */
  fouillerLeSite: (heros: IdDeHeros, fouille: IdDeFouille) => void;
  /** Le groupe entier combat la garde ou les poursuivants de l'Activité `fouille` (`ActivityDef.adversaires`) ; la victoire la
   *  franchit comme son Test réussi. Refusé et dit par `refusDAffronterLaGarde` (`noyau/sites.ts`). Lustria 84 l.44-51,
   *  Lustria 85 l.27-51 ; MyEdO/game#7442 */
  affronterLaGarde: (fouille: IdDeFouille) => void;
  /** Marchand de LIEU (#369) — l'échoppe `echoppeId` du lieu où se tient la compagnie `compagnie`, par défaut celle du
   *  groupe (forgeron du hub de ville…) : même système marchand, keyé sur `placeServiceMerchantId` (`worldMap.ts`).
   *  MyEdO/game#5214 */
  ouvrirLaBoutique: (echoppeId: IdDEchoppeDuLieu, compagnie?: IdDeCompagnie) => void;
  /** Jeux de taverne (option `jeux-de-taverne`, NADJ 54) : ouvrir la modale / jouer une partie
   *  (choisir un jeu + un adversaire, résolution par le moteur générique). */
  ouvrirLesJeux: (entityId?: IdDEntiteDeScene) => void;
  jouerALaTaverne: (heroId: IdDeHeros, partie: tavernFlow.ReglageDePartie) => void;
  /** Évaluation (LDB 59 l.41) : Test d'Évaluation (Int) ; un succès révèle l'objet + estime son prix.
   *  `mode:'detection'` = Détection d'artefact (LDB 10 l.334) : Intuition au toucher, une tentative par détecteur.
   *  L'objet est porté (`IdDObjet`) ou une ligne d'un butin encore en fenêtre (`IdDeLigneDeButin`) ; chaque refus est
   *  dit (`refusDEvaluation`, `merchantFlow.ts`). */
  evaluerLObjet: (aEvaluer: IdDObjet | IdDeLigneDeButin, mode?: ModeDEvaluation) => void;
  /** Un héros du groupe répare lui-même l'arme ou l'armure `uid` d'un membre ou d'une possession de sa compagnie : en entier, à
   *  ses heures, ou par un Test étendu d'une heure par Round (`reparationParUnHeros`) ; `ajuster` : il ajuste au héros qui la
   *  porte l'armure qui lui va mal. LDB 62 l.133 ; LDB 63 l.64 ; ADE3 22 l.27 ; ADE3 24 l.11-24 ; CRB 031 l.17, l.21 */
  reparerParLeMetier: (uid: IdDObjet, ajuster?: boolean) => void;
  /** Un héros du groupe répare en une heure le mécanisme bloqué de la pièce `uid`, d'un Test de Métier. ADE3 27 l.28 */
  reparerLeMecanisme: (uid: IdDObjet) => void;
  /** La pièce `uid`, forcée, se brise et libère qui la porte. ADE3 27 l.28 */
  forcerLeMecanisme: (uid: IdDObjet) => void;

  /** INFIRMERIE (hors combat, noyau/medicFlow) : modale de soins persistante — patients (`fenetreChoisir('infirmerie', …)`),
   *  acte (`fenetreChoisir('infirmerie', 'acte', …)`), que `fenetreValider('infirmerie')` ouvre en étape ; le PNJ payant
   *  s'ouvre par l'effet `medicalAid`. */
  ouvrirLeMedecin: (patientId?: IdDePatient) => void;
  /** REPOS (noyau/restFlow) : modale de nuit — réglages PAR HÉROS (couchage + pitance, `fenetreChoisir('repos', …)`,
   *  orthogonaux : on peut manger à l'auberge et dormir dehors), puis bilan globalisé ; le lieu de la nuit est celui où
   *  se tient le groupe (`reposDuLieu`) : à un lieu de la carte, son établissement d'hébergement `hebergementId`. */
  ouvrirLeRepos: (hebergementId?: IdDHebergementDuLieu) => void;
  /** Le TEMPS PASSE hors combat de `minutes` minutes (noyau/horloge) : l'horloge avance, puis l'entretien de chaque
   *  jour franchi (`avancerLeTemps`). Refus DIT en combat, sous un tour de campagne (le temps y passe par
   *  `resoudreLeTour`), sous une fenêtre qui tient la main, et d'une durée qui n'est pas un nombre entier de minutes, au
   *  moins une (`refusDeLaisserPasserLeTemps`). */
  laisserPasserLeTemps: (minutes: number) => void;
  /** Donne à la compagnie `compagnie` son ordre du tour de campagne (noyau/tourDeCampagne) ; il se change jusqu'à la
   *  révélation. Une marche dans sa ville se fait sur-le-champ, sans prendre le tour (MyEdO/game#7024). Le siège qui la tient le donne (`siegeDeLaCompagnie`). Refus DIT (`refusDOrdonner`). MyEdO/game#5753 ;
   *  MyEdO/game#5221 */
  ordonner: (compagnie: IdDeCompagnie, ordre: import('./tourDeCampagne/etat').OrdreDeCampagne) => void;
  /** Passe sans prendre le tour la compagnie `compagnie` à son camp ou à un lieu qu'elle tient (`lieuxChezSoi`, `noyau/camps.ts`), refusé
   *  par `refusDePasserChezSoi`. MyEdO/game#7875 */
  passerChezSoi: (compagnie: IdDeCompagnie, lieu: IdDeLieu) => void;
  /** Le meilleur éclaireur de la compagnie `compagnie` part au lieu `lieu`, qu'elle ne voit pas, jusqu'à la fin du tour (`noyau/eclaireurs.ts`), refusé
   *  par `refusDEnvoyerUnEclaireur`. MyEdO/game#7875 */
  envoyerUnEclaireur: (compagnie: IdDeCompagnie, lieu: IdDeLieu) => void;
  /** Affecte des hommes d'un lieu que la compagnie `compagnie` tient en propre, d'un poste à un autre, à un autre lieu de la
   *  même ville, dans ses rangs ou de ses rangs, et de même entre ces postes et les travaux de défense du lieu, ou les rôles de l'équipage salarié de son navire (`Affectation`, noyau/garde). Refus DIT (`refusDAffecter`). MyEdO/game#7672 */
  affecterDesHommes: (compagnie: IdDeCompagnie, affectation: import('./garde').Affectation) => void;
  /** Ouvre au lieu que la compagnie `compagnie` tient en propre, et où elle se tient, le chantier de la construction `sorte`, payé de sa bourse (`noyau/chantierDuLieu.ts`). Refus DIT
   *  (`refusDeFaireBatir`). MyEdO/game#6075 */
  faireBatir: (compagnie: IdDeCompagnie, sorte: import('../data/schemas/grammaire/ref').Id<'serviceDeLieu'>) => void;
  /** Le héros `herosPlaceId` de la compagnie `compagnie` prend la place du chef mort du poste `poste`, au lieu où elle se tient ; il quitte
   *  celui qu'il commandait, et sa compagnie sans faction entre au service du poste (noyau/chefsDePoste). Refus DIT
   *  (`refusDePrendreLePoste`). MyEdO/game#7672 */
  prendreLePoste: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, poste: import('../engine/effectifs').PosteDuLieu) => void;
  /** Le héros `herosPlaceId` de la compagnie `compagnie` rend le poste qu'il commande, vacant. MyEdO/game#7672 */
  quitterLeCommandement: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace) => void;
  /** Le héros `herosPlaceId` de la compagnie `compagnie` tente de gagner la voix `voix` (un siège, ou le seigneur) à l'issue `issue` de la
   *  délibération `deliberation` du lieu où elle se tient, par un Test de Charme ou d'Intimidation (noyau/siegerEnVille). Refus DIT
   *  (`refusDePeser`). EERC 100 l.63 ; MyEdO/game#7769 */
  peserSurUneVoix: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, voix: IdDeVoix, issue: IdDIssue, facon: import('./siegerEnVille').FaconDePeser) => void;
  parlerAuConseil: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, issue: IdDIssue) => void;
  /** Le héros vote l'issue `issue` de la délibération `deliberation`, de son siège, ou en seigneur du lieu. Refus DIT (`refusDeVoter`). EERC 102 l.17 ;
   *  MyEdO/game#7769 */
  voterAuConseil: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, issue: IdDIssue) => void;
  /** Le héros se présente au siège `placeVisee` : l'élection s'ouvre. Refus DIT (`refusDeBriguer`). MSR 22 l.21 ; MyEdO/game#7769 */
  briguerUnSiege: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, placeVisee: IdDeSiege) => void;
  /** Le héros qui siège, ou le seigneur du lieu, propose au conseil l'affaire `affaire` du catalogue, et y défend l'issue `issue`. Refus DIT (`refusDeProposer`). EDO 74 l.9 ;
   *  MyEdO/game#7769 */
  proposerUneAffaire: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, affaire: IdDAffaireDeVille, issue: IdDIssue) => void;
  /** La compagnie `compagnie` décide du sort `sort` du captif de guerre `captif` qu'elle garde, ou que garde le lieu où elle se tient et qu'elle commande (noyau/sortDesCaptifs). Refus DIT
   *  (`refusDeDecider`). LDB 09 l.124 ; MyEdO/game#7707 */
  deciderDuCaptif: (compagnie: IdDeCompagnie, captif: IdDeCaptif, sort: import('./sortDesCaptifs').SortDUnCaptif) => void;
  /** Elle rend le captif `rendu` contre `recu`, un des siens que garde l'IA. Refus DIT (`refusDEchanger`). MyEdO/game#7707 */
  echangerDesCaptifs: (compagnie: IdDeCompagnie, rendu: IdDeCaptif, recu: IdDeCaptif) => void;
  /** Elle finit la captivité du captif `captif` par l'Activité `activite` de sa faction. Refus DIT (`refusDeFinir`). MyEdO/game#5215 */
  deciderDeLaCaptivite: (compagnie: IdDeCompagnie, captif: IdDeCaptif, activite: IdDActivite) => void;
  /** La compagnie `compagnie` vend `nombre` exemplaires de `objet` de son coffre (noyau/affairesDuCoffre). Refus DIT (`refusDeVendreDuCoffre`). MyEdO/game#5215 */
  vendreDuCoffre: (compagnie: IdDeCompagnie, objet: IdDObjetDuCatalogue, nombre: number) => void;
  /** Elle s'en sert par l'Activité `activite` de sa faction (`factions.usages`). Refus DIT (`refusDUtiliser`). MyEdO/game#5215 */
  utiliserLeCoffre: (compagnie: IdDeCompagnie, activite: IdDActivite) => void;
  /** Elle paie la rançon, ou l'amende, du sien `captif`. Refus DIT (`refusDeRacheter`). DSLF 090 l.9 ; MyEdO/game#7707 */
  racheterLeSien: (compagnie: IdDeCompagnie, captif: IdDeCaptif) => void;
  /** Le détenu `captif` de la compagnie `compagnie` tente l'évasion au tour de campagne. Refus DIT (`refusDeSEvader`). DSLF 095 ; MyEdO/game#7707 */
  tenterLEvasion: (compagnie: IdDeCompagnie, captif: IdDeCaptif) => void;
  /** La compagnie `compagnie` fait le geste `geste` envers le chef `chef`, un poste du lieu où elle se tient ou une compagnie qui s'y tient (noyau/chefs). Refus DIT
   *  (`refusDeTraiter`). AA 19 l.11 ; MyEdO/game#7711 */
  proposerUnAccord: (compagnie: IdDeCompagnie, faction: IdDeFaction, accord: IdDAccord, doit: boolean) => void;
  traiterAvecUneFaction: (compagnie: IdDeCompagnie, faction: IdDeFaction, geste: import('./accords').GesteEnversUneFaction) => void;
  traiterAvecLeChef: (compagnie: IdDeCompagnie, chef: IdDeChef, geste: import('./chefs').GesteEnversUnChef) => void;
  /** La compagnie `compagnie` engage la compagnie franche `franche`, ou, le groupe à son service, en prend la tête (noyau/compagniesFranches). Refus DIT (`refusEnversUneFranche`). AA 21 l.5 ; MyEdO/game#7860 */
  traiterAvecUneFranche: (compagnie: IdDeCompagnie, franche: IdDeCompagnie, geste: import('./compagniesFranches').GesteEnversUneFranche) => void;
  /** La compagnie `compagnie`, qui mène le siège de la place où elle campe, la somme de se rendre à `condition`. Refus DIT (`refusDeSommer`). EERC 102 l.45 ; MyEdO/game#7708 */
  sommerLaPlace: (compagnie: IdDeCompagnie, condition: import('../engine/siegeDUnePlace').ConditionDeReddition) => void;
  /** Elle rend à `condition` la place assiégée où elle est et dont elle commande la garnison. Refus DIT (`refusDeRendre`). EER 071 l.33 ; MyEdO/game#7708 */
  rendreLaPlace: (compagnie: IdDeCompagnie, condition: import('../engine/siegeDUnePlace').ConditionDeReddition) => void;
  /** Fixe la solde des hommes en nombre de la compagnie `compagnie`, à demi quand `demie` (noyau/soldeDesTroupes). Refus DIT
   *  (`refusDeFixerLaSolde`). ADE II 27 l.41-42 */
  fixerLaSolde: (compagnie: IdDeCompagnie, demie: boolean) => void;
  /** La compagnie `compagnie` indemnise les habitants mécontents du lieu où elle se tient et qu'elle commande, à ses frais (`indemniteDuLieu`,
   *  noyau/humeurDesLieux). Refus DIT (`refusDIndemniser`). EERC 108 l.13 */
  indemniserLesHabitants: (compagnie: IdDeCompagnie) => void;
  /** Révèle et résout le tour de campagne (noyau/tourDeCampagne) : ordres de l'IA, départs, temps du tour, arrivées,
   *  rencontres, clôture. Refus DIT (`refusDeResoudreLeTour`) ; l'offre : `gesteDeResoudreLeTour`. MyEdO/game#5753 */
  resoudreLeTour: () => void;
  /** Retire l'aperçu armé par un premier clic (`battle.preview`). */
  effacerLApercu: () => void;
  // (Psychologie de combat (LDB 21 l.9, l.25) : passes de Round openRoundStartPsych / openRoundEndCascade,
  //  résolues par les verbes de jet de la cascade, applier 'psychologieDeCombat'.)
  ouvrirLaCarte: () => void;
  /** Fait venir les gens du lieu au groupe dont plus personne ne tient debout (`secoursDu`). MyEdO/game#7967 */
  releverLeGroupe: () => void;
  /** Un autre héros prend la suite du groupe anéanti, en reprenant ce que sa compagnie tenait (`reprendre`) ou de rien (`refusDePrendreLaSuite`). MyEdO/game#7026 */
  prendreLaSuite: (heros: RemplacantEngage, reprendre: boolean) => void;
  /** Ouvre la fenêtre du départ par la route `route` en `modeDeVoyage`, jusqu'au lieu `vers` au-delà d'elle s'il est donné, à l'allure ou au rythme forcé de `conduite` (`Jeu.preparation`). MyEdO/game#5602 */
  ouvrirLesPreparatifs: (route: IdDeRoute, modeDeVoyage: IdDeModeDeVoyage, vers?: IdDeLieu, conduite?: import('./travelFlow').ConduiteDuDepart) => void;
  /** Montre la carte au cadre `cadre` (`Jeu.cadreDeLaCarte`) : le plan de la ville à plan (`Region.plan`) d'id `cadre`,
   *  `null` : la carte du monde ; tout autre id ne change rien. MyEdO/game#4277 */
  changerDeCadre: (cadre: IdDeRegion | null) => void;
  /** Rouvre l'écran du lieu où se tient le groupe (`lieuFlow`). */
  ouvrirLeLieu: () => void;
  /** PREND l'offre `offre` de l'établissement `etablissement` du lieu où se tient la compagnie `compagnie`, par défaut
   *  celle du groupe (`conclureLaPrise`). Refus DIT par `refusDePrendreLOffre` (`lieuFlow.ts`), le verdict du geste de
   *  l'écran du lieu et des achats d'interlude. #5477 */
  prendreLOffre: (etablissement: IdDeServiceDuLieu, offre: IdDOffreDuService, compagnie?: IdDeCompagnie) => void;
  /** « Marchander » le billet de `routeId` en `modeDeVoyage` depuis le lieu courant (`billetFlow`). */
  marchanderLeBillet: (routeId: IdDeRoute, modeDeVoyage: IdDeModeDeVoyage, compagnie?: IdDeCompagnie) => void;
  /** Démarre un voyage depuis le lieu courant le long d'une route (mode + classe + allure). */
  partirEnVoyage: (routeId: IdDeRoute, modeDeVoyage: IdDeModeDeVoyage, opts?: import('./travelFlow').OptionsDeDepart) => void;
  /** Reprend un voyage interrompu par une péripétie. */
  reprendreLeVoyage: () => void;
  /** Pose la CADENCE des ordres de la traversée en cours (couche `voyageCadence`), en valeur absolue :
   *  jour-par-jour ou commandée. */
  fixerLaCadence: (cadence: import('./voyageCadence').VoyageCadence) => void;
  /** EDOC 053 l.5. Épingle le RÔLE de marche PERSISTANT d'un héros (`travelRole`, poste d'Activité de voyage, et le `jumeau` mené de front, DSLF 116 l.13),
   *  ou le détache (`null` ⇒ rôle inféré). Réutilisé au départ de chaque trajet (0 ré-assignation/jour). */
  affecterAuRoleDeMarche: (heroId: IdDeHeros, role: { activityId: IdDActivite; freeSkill?: RefDesignee<IdDeCompetence>; gibier?: IdDObjetDuCatalogue; jumeau?: { activityId: IdDActivite; freeSkill?: RefDesignee<IdDeCompetence>; gibier?: IdDObjetDuCatalogue } } | null) => void;
  /** MDG 72 l.7. Épingle (`roleId`) ou détache (`null`) le rôle d'ÉQUIPAGE naval d'un marin (`shipRole`) —
   *  interface de gestion du navire. Patche `party` ET `battle.combatants` (l'équipage vit dans la bataille en mer). */
  affecterAuRoleABord: (crewId: IdDeCombattant, roleId: IdDeRoleABord | null) => void;
  /** Épingle (`station`) ou détache (`null`) la STATION à bord d'un marin ou d'une bête possédée (`station`, id de
   *  `stations.json`) — où il se TROUVE quand un Critique frappe une présence (`MDG 70 l.29`,
   *  `MSRC 29 l.35/l.39/l.51`). Aucun défaut : détaché, il n'est visé par aucune présence. Même patron
   *  qu'`affecterAuRoleABord`. */
  affecterALaStation: (tenantId: IdDeCombattant | IdDePorteur, station: IdDeStation | null) => void;
  /** Sélectionne la munition PERSISTANTE du poste `posteUid` (`ShipPoste.ammoUid`, MDG 57 l.45-59), sur le porteur
   *  qui le tient dans la bataille. `null` → retour au défaut (1re compatible). */
  approvisionnerLaPiece: (posteUid: IdDePoste, ammoUid: IdDObjet | null) => void;
  /** Renomme l'instance (`label`). */
  renommerLaPossession: (possessionUid: IdDePossession, label: TexteLibre) => void;
  /** Dépose la possession au lieu courant du groupe. */
  remiserLaPossession: (possessionUid: IdDePossession) => void;
  /** Reprend une possession déposée. */
  recupererLaPossession: (possessionUid: IdDePossession) => void;
  /** Embarque la possession sur un hôte (véhicule/navire). */
  embarquer: (possessionUid: IdDePossession, hostUid: IdDePossession) => void;
  /** Débarque une possession embarquée. */
  debarquer: (possessionUid: IdDePossession) => void;
  /** Monte la bête hors combat : elle devient la monture de son propriétaire (#4804). */
  monterLaBete: (possessionUid: IdDePossession) => void;
  /** Descend de la monture hors combat : elle reste sans cavalier (#4804). */
  quitterLaSelle: (possessionUid: IdDePossession) => void;
  /** Met la bête à l'attelage d'un véhicule possédé du groupe (#6875). */
  attelerLaBete: (possessionUid: IdDePossession, vehiculeUid: IdDePossession) => void;
  /** Retire la bête de l'attelage de son véhicule (#6875). */
  detelerLaBete: (possessionUid: IdDePossession) => void;
  /** Force la bête malgré ses séquelles : elle se monte, porte et suit l'allure du groupe, à leur prix. EDOC 043 l.24, l.32 */
  forcerLaBete: (possessionUid: IdDePossession) => void;
  /** Cesse de forcer la bête. EDOC 043 l.24, l.32 */
  menagerLaBete: (possessionUid: IdDePossession) => void;
  /** Abandon (§6, décision №4) — pose `destroyed`, confirmation côté appelant. */
  cederLaPossession: (possessionUid: IdDePossession) => void;
  /** Le groupe prend la mer sur le navire possédé ; le sien reste à quai, au registre des possessions. MyEdO/game#7899 */
  armerLeNavire: (possessionUid: IdDePossession) => void;
  /** Laisse le navire de campagne à quai, au registre des possessions. MyEdO/game#7899 */
  desarmerLeNavire: () => void;
  /** Monte à quai l'engin possédé au poste d'un navire du groupe ; la pièce qui y était devient l'engin de son propriétaire. DPG 27 l.96 */
  monterLaPiece: (possessionUid: IdDePossession, posteAArmer: IdDePosteAArmer) => void;
  /** Ouvre l'écran Port si le groupe est à un lieu portuaire de la carte avec un navire de campagne. */
  ouvrirLePort: () => void;
  /** MDG 80 l.39-43 */
  ouvrirEntretienDuNavire: () => void;
  /** La plongée du navire de campagne en mer, par pas de dix minutes (`plongee.plongerEnMer`). DPG 30 l.107-119 */
  plongerEnMer: () => void;
  /** Confie la coque du navire de campagne, ou du véhicule possédé `vehiculeUid`, au chantier du lieu. MDG 69 l.7 ; MSRC 30 l.7 ; EDOC 047 l.42-46 */
  reparerLeNavire: (vehiculeUid?: IdDePossession) => void;
  /** Le groupe répare lui-même la coque du navire de campagne, ou du véhicule possédé `vehiculeUid`, au chantier du lieu, par un Test de Métier. MDG 69 l.5-7 ; MSRC 30 l.5-7 ; EDOC 047 l.42-46 */
  reparerParLeGroupe: (vehiculeUid?: IdDePossession) => void;
  /** Le groupe répare son appareil avec les moyens du bord, ou les avaries du véhicule possédé `vehiculeUid`. EER 014 l.115 ; DPG 28 l.25 ; EDOC 044 l.72-105, EDOC 047 l.46 */
  reparerEnRoute: (vehiculeUid?: IdDePossession) => void;
  /** Carène en cale sèche (Salissures, MDG 62 l.40-49). */
  carenerLeNavire: () => void;
  /** Installe une Amélioration au navire de campagne, ou au véhicule possédé `vehicule`, par l'artisan ou (`parLeGroupe`) au Test étendu du groupe. MDG 56 l.3-170 ; EW 20 */
  installerLAmelioration: (traitId: IdDeTraitNaval, units?: number, modele?: IdDeVehicule, vehicule?: IdDePossession, parLeGroupe?: boolean) => void;
  /** Recrute `count` PNJ salariés au rôle `roleId` (escale-hub #228 — barème `crew-roles.json`, MDG 77 l.11-20). */
  recruterLEquipage: (roleId: IdDeRoleABord, count?: number) => void;
  /** Débarque `count` PNJ salariés du rôle `roleId` (#228). */
  renvoyerLEquipage: (roleId: IdDeRoleABord, count?: number) => void;
  /** Achète à quai `quantites` rations-jour par vivre de la cale, `tonneaux` tonneaux d'eau douce et
   *  `carburants` Enc de chaque marchandise que brûle le navire
   *  (`devisDAvitaillement`, MDG 76 l.5, l.14-18 ; MDG 79 l.180 ; EER 014 l.43). */
  avitaillerLeNavire: (quantites: import('../engine/provisions').QuantitesDeVivres, tonneaux: number, carburants?: import('../engine/provisions').QuantitesDeCarburant) => void;
  /** Ouvre l'écran Marché si le groupe est à un Lieu de commerce terrestre de la carte (`MapPlace.market`) ; ses
   *  achats, ventes et bradages sont ses choix (`fenetreChoisir('marcheDeTerre', …)`, comme au port, `cargaison.ts`). */
  ouvrirLeMarche: (compagnie?: IdDeCompagnie) => void;
  /** Cherche une cargaison de contrebande à la halle ouverte (Test de Ragot, Salzenmund 71 l.13), une fois par lieu et par
   *  jour ; le refus est dit (`refusDeChercherLaContrebande`, `landMarketFlow.ts`). */
  chercherLaContrebande: () => void;
  /** Transfère `enc` du lot `lotId` vers le porteur CO-LOCALISÉ `toId` (bête/véhicule/navire, #327). */
  deplacerLaCargaison: (lotId: IdDeCargaison, toId: IdDePorteurDeCargaison, enc: number) => void;
  /** Règle à `part` la part du héros `heros` dans le partage `depense` en vue : en sous de cuivre, au plus sa bourse, d'une dépense commune
   *  (`partsDeLaDepense`), en pour cent d'une vente (`partsDeLaVente`) ; un autre partage réglé s'oublie. MyEdO/game#3004 */
  reglerLaPart: (depense: import('./bourseFlow').MotifDePartage, heros: IdDeHeros, part: number) => void;
  /** Évalue la qualité secrète d'un lot de Vin proposé (Test d'Évaluation, MSRC 40 l.93) ; chaque refus est dit
   *  (`refusDEvaluerLeVin`, `landMarketFlow.ts`). */
  evaluerLeVin: (offreId: IdDOffreDeCargaison) => void;
}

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
