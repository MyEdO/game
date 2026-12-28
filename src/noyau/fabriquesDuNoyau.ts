/**
 * Les actions du noyau (#2817 D5, D9) : la composition UNIQUE des fabriques `(get, set) => actions`, que
 * lisent chaque propriétaire de l'état, le store web (`src/state/store.ts`) comme la partie
 * (`partie.ts`). Une fabrique ajoutée ici sert les deux.
 */
import type { Camp, Equipe, Relation } from '../engine/relations';
import type { MsgKey } from '../i18n';
import type { Flow } from '../engine/flowCore';
import type { IssueDeLaBataille } from '../engine/massBattle';
import type { IssueDEmpoignade } from '../engine/grapple';
import type { PendingBase, RollFlowSpec } from './rollFlowFactory';
import type { Station } from './stations';
import type { ActionsDuNoyau, PasRelatif } from './actionsDuNoyau';
import type { JeuDuNoyau, MachinerieDuNoyau } from './machinerieDuNoyau';
import type { Get, SetDesClesReservees } from './flowTypes';
import { creerReglageDuJet, creerVerbesDeJet, type CloturesDuJet } from './rollFlowSpecs';
import type { CorpsDesReglages, VerbeDeReglage } from './reglagesDuJet';
import type { ActionDeJet, FlowKey, NomDeVerbeDeJet, RollVerb } from './flowVerbs';
import type { Majuscule } from './intentionsDeSiege';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { Effect, effectTargetSchema } from '../data/schemas/defs-scenes/effets';
import { choixDuCombat, cloturesDuCombat, createCombatSlice, reglagesDuCombat, sortiesDuCombat, validationsDuCombat } from './combatSlice';
import { creerSortieDeFenetre, type SortiesDeFenetre } from './sortieDeFenetre';
import { creerValidationDeFenetre, type ValidationsDeFenetre } from './validationDeFenetre';
import { creerChoixDeFenetre } from './choixDeFenetre';
import type { AxeDuChoix, ChoixDesFenetres, CorpsDesChoix } from './choixDesFenetres';
import { creerVerbesDeLaBarre } from './actionRegistry';
import type { BattleActionMode } from '../data/schemas/defs/actions';
import { creerActionsDOrientation } from './orientation';
import { creerActionsDeManoeuvre } from './shipManeuver';
import { sortiesDuChapitre, validationsDuChapitre } from './chapitreRecap';
import { choixDeCampagne, creerActionsDeCampagne, sortiesDeCampagne } from './campagne';
import { creerActionsDEntreeEnScene } from './entreeEnScene';
import { choixDInterlude, cloturesDInterlude, creerActionsDInterlude, validationsDInterlude } from './interludeFlow';
import {
  choixDeLaBataille,
  creerActionsDeBatailleDeMasse,
  massBattleResumeCombat,
  sortiesDeBatailleDeMasse,
  validationsDeBatailleDeMasse,
} from './massBattleFlow';
import { creerActionsDesFaveurs } from './favorFlow';
import { creerActionsDeLEcriture } from './ecritureDeParchemin';
import { creerActionsDuPrisme } from './prismeDePouvoir';
import { creerActionsDeLObjetPrevu } from './objetPrevu';
import { creerActionsDuGroupe } from './partyFlow';
import {
  choixDeLaCreation, creerActionsDeLaCreation, creerLaLevee, creerSuiteDesBrouillons, sortiesDeLaCreation, validationsDeLaCreation,
} from './creation/creationEnCours';
import { creerActionsDesPossessions } from './possessionsFlow';
import { creerActionsDeMarche } from './marcheDuGroupe';
import { creerActionsDeFranchissement } from './gesteDArete';
import { creerActionsDInteraction } from './interactionsDExploration';
import { choixDeConversation } from './conversation';
import {
  choixDuMarchand,
  creerActionsDuMarchand,
  sortiesDuMarchand,
  validationsDuMarchand,
  type ModeDEvaluation,
  type ModeDeMarche,
} from './merchantFlow';
import { creerActionsDuPlan } from './delegationDuPlan';
import { creerActionsDesLieutenants } from './lieutenantsFlow';
import { creerActionsDuDeploiement } from './deploiement';
import { creerActionsDeLaProgression } from './progressionDOffice';
import { creerActionsDeReparation } from './reparationFlow';
import { creerActionsDeLaCharge } from './repartitionDeLaCharge';
import { creerActionsDuMecanisme } from './usureDArmure';
import { creerActionsDeTaverne, sortiesDeLaTaverne, type TavernOpponent } from './tavernFlow';
import { creerActionsDesDes } from './battleRng';
import { choixDuButin, creerActionsDIssueDeCombat, sortiesDIssueDeCombat } from './issueDeCombat';
import { choixDuMedecin, cloturesDuMedecin, creerActionsDuMedecin, sortiesDuMedecin } from './medicFlow';
import { choixDuRepos, creerActionsDuRepos, sortiesDuRepos, validationsDuRepos } from './restFlow';
import { choixDeLEquipage, creerActionsDeLEquipage, sortiesDeLEquipage } from './shipCrew';
import { cloturesDesTestsDeScene, creerActionsDesTestsDeScene, reglagesDesTestsDeScene } from './testsDeScene';
import { cloturesDuLotDEtal } from './etalLotFlow';
import { creerActionsDuJournal } from './journal';
import { creerActionsDuReseau } from './reseau';
import { creerActionsDuContenuDuProjet } from './contenuDuProjet';
import { creerActionsDAvanceeDHorloge, creerActionsDHorloge } from './horloge';
import { creerActionsDuTourDeCampagne } from './tourDeCampagne';
import { creerActionsDeLaGarde } from './garde';
import { creerActionsDesChefsDePoste } from './chefsDePoste';
import { creerActionsDuConseil } from './siegerEnVille';
import { creerActionsDuSiege } from './siegesDuTour';
import { creerActionsDesCaptifs } from './sortDesCaptifs';
import { creerActionsDesChefs } from './chefs';
import { creerActionsDesAccords } from './accords';
import { creerActionsDeLaSolde } from './soldeDesTroupes';
import { creerActionsDeLHumeur } from './humeurDesLieux';
import { creerActionsDesSites } from './sites';
import { creerFabriqueDIds } from './idsDuMonde';
import { choixDesPreparatifs, creerActionsDesPreparatifs, sortiesDesPreparatifs, validationsDesPreparatifs } from './preparerLeDepart';
import { creerActionsDuVoyage, sortiesDuVoyage, validationsDuVoyage } from './travelFlow';
import { choixDuLieu, creerActionsDuLieu, sortiesDuLieu } from './lieuFlow';
import { creerActionsDesPostesDeVoyage } from './travelPostes';
import { creerActionsDuBillet } from './billetFlow';
import { creerActionsDuPort, sortiesDuPort } from './portFlow';
import { choixDuVoyageEnMer, creerActionsDuVoyageEnMer, type SeaVoyageState } from './seaVoyageFlow';
import { creerActionsDuMarcheTerrestre, sortiesDuMarcheTerrestre } from './landMarketFlow';
import { choixDesMarches } from './cargaison';
import { creerActionsDeLaPlongee } from './plongee';
import { choixDeLaSemaineEnMer, creerActionsDesActivitesEnMer, validationsDeLaSemaineEnMer } from './seaActivities';
import type { BattleState, NetState, ShootingStanceKey } from './etat';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs';
import type { AttackPlan, MovementResolution } from './combat/deplacement';
import type {
  CounterDeclaration,
  EnchainementDuCoup,
  IssueOpposee,
  PendingDisengage,
  ReactionDeBouclier,
  RevealEntry,
} from './pendings';
import type { ZoneEnPose } from './targetingHolder';
import type { VerdictApprentissage } from '../engine/grimoire';
import type { OrientationOutcome } from '../engine/seaNavigation';
import type { VainqueurOppose } from '../engine/tests';
import type { RecapTone } from '../engine/journal';
import type { VainqueurDeTaverne } from '../engine/tavernGame';
import type { SellRelation } from '../engine/seaVoyage';
import type { VoyageCadence } from './voyageCadence';
import type { CharMode } from './creation/procedure';
import type { ActeDuCorps } from '../engine/healing';
import type { bankWithdrawOutcome, EntrainementOption, GenreDeDepot } from '../engine/activities';
import type { CargoRaidOutcome } from '../engine/cargo';
import type { RiverPerilKind } from '../engine/riverNavigation';
import type { GenreDeFlottant } from './effetsDeLAppel';
import type { SpellAffinity } from '../engine/polariteDesOps';
import type { TargetingMode } from './targetingModes';
import type { Availability, Combatant, EffectSourceKind, ItemKind, Main, Weapon } from '../engine/types';
import type { GameOp } from '../engine/ops';
import type { TavernGame } from '../engine/tavernGame';
import type { psychResolution } from '../engine/psychology';
import type { GroupeDArme, ManeuverDef, SkillData, TraitData, TrappingTypeId } from '../data/index';
import type { PorteeDAssaut } from '../data/schemas/grammaire/valeurs';
import type { ChargeDAttaque } from './bus';
import type { TypeDAttaque } from './combat/hitModifiers';
import type { CleDeRegistre } from './modalArbiter';
import type { HostJet } from './slotsDeJet';
import type { ClueState } from './monde/clues';
import type { ActorAimKind, CombatEventKind } from './combatLog';
import type { EnemyAction } from './monde/ai';
import type { FenetreDAttaque } from './fenetreDAttaque';
import type { FenetreDeDefense } from './fenetreDeDefense';
import type { RoleDAnimation } from './animation';
import type { GenreDeCascade } from './tablesPosees';
import type { CourseEnPoints } from './poursuiteComplexe';
import type { CourseDObstacles } from './poursuiteParObstacles';
import type { PursuitPayload } from './pursuitFlow';
import type { EncounterDef } from './monde/scene';
import type { CibleDEffetDeScene } from './combatEffects';
import type { Carrier } from './monde/carrier';
import type { SeatOccupant } from './monde/seating';
import type { AdvantageCamp } from '../engine/advantagePool';
import type { EffectTargeting } from '../engine/flowCore';
import type { Tool } from './sceneEditLecture';
import type { ActionDArchitecture, OutilDeLEditeur } from './edition/session';
import type { ContexteDuPointeur } from './edition/pointeur';
import type { CibleDAugmentation } from '../engine/advancement';
import type { SequenceAbandon, SequenceBoard, SequenceCloseCtx, SequenceDef, SequenceRoundActors, SequenceState, SequenceVerdict } from './sequenceContract';
import type { sequenceCumulsDeLaManche } from './sequenceCore';

/** Les actions du lexique des verbes (#3371 §3.1) : un verbe manuscrit se nomme `<action>` ou `<action><Complément>`, ou
 *  à la forme pronominale (`seRelever`). Trié, une action par ligne. */
type ActionDuLexique =
  | 'acheter'
  | 'actionner'
  | 'affecter'
  | 'affronter'
  | 'aider'
  | 'annuler'
  | 'approvisionner'
  | 'armer'
  | 'asperger'
  | 'atteler'
  | 'avancer'
  | 'avitailler'
  | 'basculer'
  | 'briguer'
  | 'calmer'
  | 'carener'
  | 'ceder'
  | 'changer'
  | 'chanter'
  | 'chercher'
  | 'cliquer'
  | 'commander'
  | 'creer'
  | 'debarquer'
  | 'decider'
  | 'declarer'
  | 'decoller'
  | 'depenser'
  | 'deplacer'
  | 'deposer'
  | 'desarmer'
  | 'designer'
  | 'deteler'
  | 'diriger'
  | 'dissiper'
  | 'donner'
  | 'echanger'
  | 'ecrire'
  | 'effacer'
  | 'embarquer'
  | 'encourager'
  | 'engager'
  | 'entrainer'
  | 'entrer'
  | 'envoyer'
  | 'epingler'
  | 'equiper'
  | 'eteindre'
  | 'evaluer'
  | 'faire'
  | 'fixer'
  | 'focaliser'
  | 'forcer'
  | 'fouiller'
  | 'franchir'
  | 'gagner'
  | 'garnir'
  | 'incanter'
  | 'indemniser'
  | 'installer'
  | 'intimider'
  | 'jouer'
  | 'juger'
  | 'laisser'
  | 'lancer'
  | 'lever'
  | 'leves'
  | 'liberer'
  | 'manoeuvrer'
  | 'marchander'
  | 'marquer'
  | 'menager'
  | 'mener'
  | 'mettre'
  | 'monter'
  | 'nourrir'
  | 'ordonner'
  | 'ouvrir'
  | 'parler'
  | 'partir'
  | 'passer'
  | 'perdre'
  | 'peser'
  | 'pivoter'
  | 'plonger'
  | 'poser'
  | 'pousser'
  | 'prendre'
  | 'proposer'
  | 'quitter'
  | 'racheter'
  | 'ramasser'
  | 'ranger'
  | 'recharger'
  | 'recruter'
  | 'recueillir'
  | 'recuperer'
  | 'rejoindre'
  | 'relever'
  | 'remettre'
  | 'remiser'
  | 'remonter'
  | 'remplacer'
  | 'rendre'
  | 'renforcer'
  | 'renommer'
  | 'renvoyer'
  | 'reparer'
  | 'repartir'
  | 'reprendre'
  | 'resoudre'
  | 'restaurer'
  | 'retirer'
  | 'reveiller'
  | 'rompre'
  | 'servir'
  | 'solder'
  | 'sommer'
  | 'suivre'
  | 'supprimer'
  | 'tenter'
  | 'terminer'
  | 'tirer'
  | 'traiter'
  | 'transmettre'
  | 'utiliser'
  | 'verser'
  | 'voter';
/** Les actions des verbes de fenêtre, `fenetre<Action>` (`VerbeDeChoix`, `fenetreValider`, `fenetreFermer`). */
type ActionDeFenetre = 'choisir' | 'valider' | 'fermer';

/** Les noms du lexique : un verbe manuscrit, à la forme pronominale comprise, un verbe de jet ou de réglage de jet, un
 *  verbe de fenêtre. */
type NomDeVerbe = NomPronominal<ActionDuLexique>
  | Extract<NomDeVerbeDeJet | keyof VerbeDeReglage, `jet${Capitalize<ActionDeJet>}${string}`>
  | `fenetre${Capitalize<ActionDeFenetre>}`;

/** Les actions propres à la machinerie (#3605) : une écriture du noyau se nomme dans le lexique des verbes ou par l'une
 *  d'elles, chacune l'action d'un membre de `MachinerieDuNoyau`. Un verbe ne les prend pas. */
type ActionDeLaMachinerie = ActionDuLexique | 'accorder' | 'ajouter' | 'amorcer' | 'apprendre' | 'charger' | 'declencher'
  | 'denouer' | 'enfoncer' | 'ensemencer' | 'forger' | 'frapper' | 'interagir' | 'offrir' | 'orienter' | 'reposer' | 'reserver' | 'sauter'
  | 'virer';

/** Un nom formé sur les actions `A` : `<action>` ou `<action><Complément>`. */
type NomDAction<A extends string> = A | `${A}${Majuscule}${string}`;
/** Un nom formé sur les actions `A`, ou sa forme pronominale (`seRelever`), avec ou sans complément. */
type NomPronominal<A extends string> = NomDAction<A> | `se${Capitalize<NomDAction<A>>}`;
/** Les noms de la machinerie. */
type NomDeMachinerie = NomPronominal<ActionDeLaMachinerie>;

/** `true` si et seulement si chaque nom de `Noms` est de `Lexique` ; sinon, les noms en faute. */
type Verrou<Noms extends string, Lexique extends string> = [Exclude<Noms, Lexique>] extends [never] ? true : { horsLexique: Exclude<Noms, Lexique> };
/** `true` si et seulement si `Noms` est du lexique des verbes ; sinon, les noms en faute. */
export type VerrouDuLexique<Noms extends string> = Verrou<Noms, NomDeVerbe>;
/** `true` si et seulement si `Noms` est du lexique de la machinerie ; sinon, les noms en faute. */
export type VerrouDeLaMachinerie<Noms extends string> = Verrou<Noms, NomDeMachinerie>;
/** `true` si et seulement si chaque mot de `S` (`Mots`), hors les nombres, est du lexique ; sinon, les mots en faute : le
 *  verrou d'un domaine hors du noyau (les ids de raccourci et leurs rangs, `src/state/clavier/keybindings.ts`). */
export type VerrouDesMots<S extends string> = Verrou<Exclude<Mots<S>, `${number}`>, MotDuLexique>;
/** Les mots d'un id d'un domaine de verbe (littéral, axe), d'un id d'offre et d'un littéral de paramètre de verbe (lu par
 *  `partieLue`, scripts/docs/lib/verbesDeLaPartie.mjs) : les actions du lexique, et les mots que ses domaines nomment
 *  (#3614), et ceux des littéraux du noyau, du moteur, des ids de raccourci et des clés `codex.op.*` (#3924, #3928, #3938). Un
 *  mot par ligne, triés (#5041). */
type MotDuLexique = ActionDuLexique | ActionDeLaMachinerie | ActionDeFenetre | ActionDeJet | Mots<Availability>
  | '4e'
  | '5e'
  | 'a'
  | 'abandon'
  | 'abandonner'
  | 'abregee'
  | 'abri'
  | 'absence'
  | 'absent'
  | 'absente'
  | 'absents'
  | 'absorption'
  | 'accelerer'
  | 'accepter'
  | 'acces'
  | 'accomplir'
  | 'achat'
  | 'acheteur'
  | 'achevee'
  | 'acquerir'
  | 'acquis'
  | 'acquise'
  | 'acquitte'
  | 'acquittee'
  | 'acrobaties'
  | 'acte'
  | 'acteur'
  | 'action'
  | 'active'
  | 'activite'
  | 'activites'
  | 'adapte'
  | 'adherer'
  | 'adversaire'
  | 'adversaires'
  | 'adverse'
  | 'affaler'
  | 'aggrave'
  | 'aggravee'
  | 'agilite'
  | 'agir'
  | 'agonie'
  | 'agrandir'
  | 'aide'
  | 'ailleurs'
  | 'air'
  | 'aire'
  | 'ajoute'
  | 'ajoutes'
  | 'alea'
  | 'aleas'
  | 'aleatoire'
  | 'alentour'
  | 'align'
  | 'aliments'
  | 'allegeance'
  | 'allie'
  | 'allies'
  | 'allumer'
  | 'alors'
  | 'alterer'
  | 'alternative'
  | 'altitude'
  | 'ambition'
  | 'ame'
  | 'ameliorer'
  | 'amenagement'
  | 'amende'
  | 'amis'
  | 'amorti'
  | 'amputer'
  | 'aneantissement'
  | 'animal'
  | 'animaux'
  | 'animosite'
  | 'anneau'
  | 'annees'
  | 'annoncer'
  | 'annulation'
  | 'annuler'
  | 'apaise'
  | 'apercu'
  | 'appareil'
  | 'appel'
  | 'apport'
  | 'approche'
  | 'apres'
  | 'architecture'
  | 'arete'
  | 'argent'
  | 'arme'
  | 'armee'
  | 'armes'
  | 'armure'
  | 'arret'
  | 'arriere'
  | 'arrivee'
  | 'artefact'
  | 'article'
  | 'aspersion'
  | 'asphyxie'
  | 'assaillir'
  | 'assaut'
  | 'assise'
  | 'assistance'
  | 'associe'
  | 'assuree'
  | 'assures'
  | 'astrologie'
  | 'atelier'
  | 'atout'
  | 'attaquant'
  | 'attaque'
  | 'attaquer'
  | 'attaques'
  | 'atteints'
  | 'attente'
  | 'attelage'
  | 'attenuation'
  | 'attenue'
  | 'atterrissage'
  | 'attirer'
  | 'attitude'
  | 'attribut'
  | 'au'
  | 'auberge'
  | 'aucun'
  | 'aucune'
  | 'augmentation'
  | 'augmentations'
  | 'augmentee'
  | 'aura'
  | 'auteur'
  | 'auto'
  | 'autour'
  | 'autre'
  | 'aux'
  | 'avance'
  | 'avant'
  | 'avantage'
  | 'aventure'
  | 'averti'
  | 'avertit'
  | 'axe'
  | 'b'
  | 'baisser'
  | 'balayage'
  | 'bancaire'
  | 'bandage'
  | 'bande'
  | 'bannissement'
  | 'barrage'
  | 'barre'
  | 'barreur'
  | 'barriere'
  | 'bas'
  | 'base'
  | 'bataille'
  | 'bateau'
  | 'batiment'
  | 'battement'
  | 'batterie'
  | 'benediction'
  | 'beneficiaire'
  | 'bete'
  | 'bien'
  | 'bilan'
  | 'blesse'
  | 'blessure'
  | 'blessures'
  | 'bloque'
  | 'bloquer'
  | 'bois'
  | 'boisson'
  | 'boissons'
  | 'bonus'
  | 'bord'
  | 'bordee'
  | 'bornes'
  | 'bouclier'
  | 'bourse'
  | 'branches'
  | 'bras'
  | 'breche'
  | 'brise'
  | 'brisee'
  | 'briser'
  | 'bruit'
  | 'brut'
  | 'bruyant'
  | 'butin'
  | 'cacher'
  | 'cadre'
  | 'calcul'
  | 'calme'
  | 'calmer'
  | 'camera'
  | 'camp'
  | 'campagne'
  | 'campement'
  | 'camps'
  | 'canal'
  | 'canons'
  | 'cap'
  | 'capacite'
  | 'car'
  | 'caracteristique'
  | 'cargaison'
  | 'carriere'
  | 'carte'
  | 'cas'
  | 'cascade'
  | 'cases'
  | 'casse'
  | 'categorie'
  | 'categories'
  | 'cauchemar'
  | 'caudale'
  | 'cavalier'
  | 'cede'
  | 'certain'
  | 'cessible'
  | 'chacun'
  | 'chaine'
  | 'chaleur'
  | 'champs'
  | 'chance'
  | 'change'
  | 'chanson'
  | 'chantier'
  | 'chaos' | 'chapitre'
  | 'chaque'
  | 'charge'
  | 'charges'
  | 'charme'
  | 'charmer'
  | 'chasse'
  | 'chatie'
  | 'chavirage'
  | 'chef'
  | 'chemin'
  | 'chercher'
  | 'chirurgie'
  | 'choc'
  | 'choisi'
  | 'choisie'
  | 'choix'
  | 'chute'
  | 'cible'
  | 'cibles'
  | 'ciel'
  | 'classe'
  | 'classes'
  | 'cle'
  | 'clientele'
  | 'clore'
  | 'close'
  | 'cloture'
  | 'codex'
  | 'colere'
  | 'coller'
  | 'collision'
  | 'combat'
  | 'commandant'
  | 'commande'
  | 'commandements'
  | 'commandes'
  | 'commission'
  | 'commun'
  | 'compagnie'
  | 'compagnies'
  | 'competence'
  | 'competences'
  | 'complet'
  | 'complete'
  | 'complication'
  | 'composer'
  | 'compris'
  | 'compte'
  | 'comptee'
  | 'concernes'
  | 'concevoir'
  | 'conclusion'
  | 'condition'
  | 'conduire'
  | 'conduite'
  | 'confiee'
  | 'confirmer'
  | 'confisquer'
  | 'conjuree'
  | 'connecte'
  | 'connexion'
  | 'connu'
  | 'conscience'
  | 'conseil'
  | 'conserve'
  | 'constructeur'
  | 'consumer'
  | 'contact'
  | 'contagion'
  | 'contamine'
  | 'contenue'
  | 'contexte'
  | 'continent'
  | 'contour'
  | 'contractee'
  | 'contre'
  | 'contrebande'
  | 'contrecoup'
  | 'controle'
  | 'convalescence'
  | 'copier'
  | 'coque'
  | 'coques'
  | 'corde'
  | 'cornes'
  | 'corps'
  | 'correct'
  | 'corruption'
  | 'corruptrice'
  | 'couchage'
  | 'coucher'
  | 'coup'
  | 'coupable'
  | 'coups'
  | 'courant'
  | 'courbe'
  | 'cours'
  | 'course'
  | 'courte'
  | 'cout'
  | 'couvert'
  | 'cran'
  | 'crans'
  | 'crawl'
  | 'crb'
  | 'creancier'
  | 'creation'
  | 'creature'
  | 'crenelage'
  | 'critique'
  | 'critiques'
  | 'crochetage'
  | 'croisement'
  | 'croupie'
  | 'culte'
  | 'cumul'
  | 'cumules'
  | 'cumuls'
  | 'curseur'
  | 'd'
  | 'danger'
  | 'dans'
  | 'danseur'
  | 'de'
  | 'debaucher' | 'defier' | 'succeder' | 'capitaine'
  | 'deblocage'
  | 'debout'
  | 'debris'
  | 'debut'
  | 'decalage'
  | 'decaler'
  | 'declaration'
  | 'declenche'
  | 'declenchee'
  | 'declenches'
  | 'decollage'
  | 'decor'
  | 'defaite'
  | 'defaut'
  | 'defense'
  | 'defenseur'
  | 'defensive'
  | 'definition'
  | 'defricher'
  | 'degagement'
  | 'degats'
  | 'degrader'
  | 'dehors'
  | 'deja'
  | 'dela'
  | 'delestage'
  | 'delit'
  | 'demande'
  | 'demarquer'
  | 'demasquer'
  | 'demeure'
  | 'denoncer'
  | 'depart'
  | 'departage'
  | 'depecer'
  | 'depense'
  | 'deplacement'
  | 'depot'
  | 'depots'
  | 'depuis'
  | 'derive'
  | 'dernier'
  | 'deroute'
  | 'derriere'
  | 'des'
  | 'desamorcage'
  | 'desapprendre'
  | 'desarconner'
  | 'desarmement'
  | 'desavantage'
  | 'desengage'
  | 'desengagement'
  | 'desertion'
  | 'designation'
  | 'designe'
  | 'designee'
  | 'dessoulage'
  | 'destin'
  | 'destinataire'
  | 'destinee'
  | 'destructions'
  | 'detail'
  | 'detection'
  | 'determination'
  | 'detourne'
  | 'detruit'
  | 'dette'
  | 'deux'
  | 'devant'
  | 'deverrouiller'
  | 'deviation'
  | 'devie'
  | 'devient'
  | 'devoirs'
  | 'dexterite'
  | 'dialogue'
  | 'dieu'
  | 'dieux'
  | 'differe'
  | 'difficulte'
  | 'direction'
  | 'dirigee'
  | 'discipline'
  | 'discret'
  | 'dispersion'
  | 'disponibilite'
  | 'dissipation'
  | 'dissipe'
  | 'dissoudre'
  | 'distance'
  | 'distinctes'
  | 'distraire'
  | 'divin'
  | 'divinite'
  | 'divise'
  | 'diviseur'
  | 'document'
  | 'domaine'
  | 'domaines'
  | 'dome'
  | 'dotation'
  | 'double'
  | 'doubles'
  | 'dr'
  | 'dressage'
  | 'dresser'
  | 'droite'
  | 'du'
  | 'due'
  | 'dupliquer'
  | 'durable'
  | 'duree'
  | 'e'
  | 'eau'
  | 'ecart'
  | 'echap'
  | 'echeance'
  | 'echec'
  | 'echelle'
  | 'echelon'
  | 'echouage'
  | 'eclaireur'
  | 'ecluse'
  | 'ecouler'
  | 'ecran'
  | 'ecrasement'
  | 'ecrits'
  | 'editeur'
  | 'effacement'
  | 'effet'
  | 'effets'
  | 'egalite'
  | 'elan'
  | 'elevation'
  | 'eligible'
  | 'eloigne'
  | 'embuscade'
  | 'embusquer'
  | 'sortir'
  | 'camper'
  | 'reperer'
  | 'infiltrer'
  | 'empetrer'
  | 'emplacement'
  | 'employe'
  | 'empoignade'
  | 'empoigne'
  | 'empoigner'
  | 'empoisonneur'
  | 'emprise'
  | 'emprisonner'
  | 'emprunt'
  | 'en'
  | 'enc'
  | 'encaisse'
  | 'encombrement'
  | 'endommage'
  | 'endommagee'
  | 'energie'
  | 'engage'
  | 'engages'
  | 'enjamber'
  | 'ennemi'
  | 'ennemis'
  | 'enrolement'
  | 'ensanglantee'
  | 'entend'
  | 'entendue'
  | 'entier'
  | 'entiere'
  | 'entite'
  | 'entrainement'
  | 'entree'
  | 'entrelace'
  | 'entreprise'
  | 'entretien'
  | 'envers'
  | 'epargne'
  | 'eperonner'
  | 'epice'
  | 'epreuve'
  | 'epuise'
  | 'epuisement'
  | 'equipage'
  | 'equipe'
  | 'equipement'
  | 'errer'
  | 'escalade'
  | 'escale'
  | 'escalier'
  | 'escarmouche'
  | 'espace'
  | 'espece'
  | 'esprit'
  | 'esquive'
  | 'essai'
  | 'essayage'
  | 'et'
  | 'etablir'
  | 'etablissement'
  | 'etal'
  | 'etape'
  | 'etapes'
  | 'etat'
  | 'eteindre'
  | 'etendu'
  | 'etendue'
  | 'etouffe'
  | 'etrangler'
  | 'etre'
  | 'etreinte'
  | 'etrier'
  | 'evacuation'
  | 'evaluation'
  | 'evasion'
  | 'evenement'
  | 'evenements'
  | 'evitable'
  | 'evite'
  | 'eviter'
  | 'evolue'
  | 'evolution'
  | 'exact'
  | 'exclusif'
  | 'exclusion'
  | 'executant'
  | 'expedition'
  | 'expert'
  | 'exploitation'
  | 'exploration'
  | 'expose'
  | 'exposition'
  | 'expulse'
  | 'extenue'
  | 'extermination'
  | 'extinction'
  | 'f'
  | 'fabrication'
  | 'facade'
  | 'facteur'
  | 'faction'
  | 'facultatifs'
  | 'faiblesse'
  | 'faillite'
  | 'faim'
  | 'familier'
  | 'fatal'
  | 'fatigue'
  | 'faux'
  | 'faveur'
  | 'favorable'
  | 'feint'
  | 'feinte'
  | 'fer'
  | 'ferme'
  | 'fermee'
  | 'fermer'
  | 'fermes'
  | 'feu'
  | 'feuDuDecor'
  | 'fideles'
  | 'fief'
  | 'file'
  | 'fin'
  | 'financee'
  | 'financement'
  | 'financer'
  | 'fini'
  | 'fixe'
  | 'flagrant'
  | 'flanc'
  | 'fleches'
  | 'fleuve'
  | 'flux'
  | 'focalisation'
  | 'focus'
  | 'fois'
  | 'force'
  | 'forcee'
  | 'forcer'
  | 'forme'
  | 'fortune'
  | 'fouille'
  | 'foule'
  | 'fourniture'
  | 'fourrage'
  | 'foyer'
  | 'fracture'
  | 'franchit'
  | 'frappe'
  | 'frenesie'
  | 'froid'
  | 'fuir'
  | 'fuite'
  | 'fumee'
  | 'fuyards'
  | 'g'
  | 'gagne'
  | 'gain'
  | 'galop'
  | 'garantie'
  | 'garde'
  | 'gardes'
  | 'garnison'
  | 'gate'
  | 'gatees'
  | 'gates'
  | 'gauche'
  | 'generique'
  | 'geste'
  | 'gesteOffert'
  | 'gomme'
  | 'grace'
  | 'gratuit'
  | 'gratuite'
  | 'gratuites'
  | 'greement'
  | 'groupe'
  | 'groupes'
  | 'guerison'
  | 'guet'
  | 'gueule'
  | 'guidage'
  | 'half'
  | 'halle'
  | 'hasard'
  | 'haut'
  | 'hauteur'
  | 'hemorragie'
  | 'heros'
  | 'heures'
  | 'hommes'
  | 'hors'
  | 'hostile'
  | 'hostiles'
  | 'hote'
  | 'humeur'
  | 'hurlement'
  | 'hydrique'
  | 'identite'
  | 'ignore'
  | 'ignoree'
  | 'ignorees'
  | 'ignorer'
  | 'illicites'
  | 'illimite'
  | 'illusion'
  | 'illusoire'
  | 'immediate'
  | 'immobile'
  | 'immuniser'
  | 'immunite'
  | 'impact'
  | 'imparfaite'
  | 'imparfaits'
  | 'importe'
  | 'impose'
  | 'imposee'
  | 'imposer'
  | 'inapercu'
  | 'incantation'
  | 'incident'
  | 'incision'
  | 'inconscient'
  | 'indice'
  | 'ineluctable'
  | 'inextinguible'
  | 'infection'
  | 'infestation'
  | 'infirmerie'
  | 'influence'
  | 'information'
  | 'infraction'
  | 'ingredient'
  | 'initiative'
  | 'inspecter'
  | 'inspection'
  | 'inspiree'
  | 'instance'
  | 'intention'
  | 'interaction'
  | 'interdit'
  | 'interdite'
  | 'interdits'
  | 'interet'
  | 'interieur'
  | 'interlude'
  | 'intermede'
  | 'interrompue'
  | 'interruptible'
  | 'interruption'
  | 'intimidation'
  | 'intrigant'
  | 'intrigue'
  | 'introuvable'
  | 'inventee'
  | 'inverse'
  | 'inversion'
  | 'investir'
  | 'investisseurs'
  | 'invisible'
  | 'invite'
  | 'invocation'
  | 'iso'
  | 'isole'
  | 'issue'
  | 'ivre'
  | 'ivresse'
  | 'jambe'
  | 'jauge'
  | 'jauges'
  | 'jet'
  | 'jeter'
  | 'jeton'
  | 'jets'
  | 'jeu'
  | 'jeux'
  | 'joueur'
  | 'jour'
  | 'journal'
  | 'jours'
  | 'juger'
  | 'jumelle'
  | 'jungle'
  | 'jusqu'
  | 'jusqua'
  | 'justice'
  | 'l'
  | 'la'
  | 'lache'
  | 'laisse'
  | 'lame'
  | 'lancement'
  | 'lanceur'
  | 'langue'
  | 'largeur'
  | 'le'
  | 'lecture'
  | 'leger'
  | 'les'
  | 'leurre'
  | 'levee'
  | 'levier'
  | 'liberation'
  | 'liberer'
  | 'libre'
  | 'liee'
  | 'lien'
  | 'lier'
  | 'lieu'
  | 'lieux'
  | 'ligne'
  | 'limite'
  | 'local'
  | 'localisation'
  | 'localisee'
  | 'loi'
  | 'lointaine'
  | 'longue'
  | 'lot'
  | 'lots'
  | 'lourds'
  | 'lui'
  | 'lumiere'
  | 'lutte'
  | 'm'
  | 'magie'
  | 'magique'
  | 'magiques'
  | 'machine'
  | 'main'
  | 'mains'
  | 'maintenues'
  | 'maison'
  | 'maitre'
  | 'maj'
  | 'majeur'
  | 'majeure'
  | 'majore'
  | 'mal'
  | 'maladie'
  | 'maladies'
  | 'maladresse'
  | 'malgre'
  | 'malus'
  | 'manann'
  | 'manche'
  | 'manches'
  | 'mandat'
  | 'manoeuvre'
  | 'marchand'
  | 'marchandage'
  | 'marche'
  | 'marin'
  | 'martyr'
  | 'masse'
  | 'materiaux'
  | 'matiere'
  | 'max'
  | 'mecanisme'
  | 'mecenat'
  | 'mecene'
  | 'meconnu'
  | 'medicale'
  | 'meilleur'
  | 'melee'
  | 'membre'
  | 'meme'
  | 'menace'
  | 'menacer'
  | 'mensonge'
  | 'mentale'
  | 'menu'
  | 'mer'
  | 'mes'
  | 'metal'
  | 'meteo'
  | 'metier'
  | 'milice'
  | 'milieu'
  | 'min'
  | 'mineur'
  | 'mineure'
  | 'minutes'
  | 'mise'
  | 'mod'
  | 'mode'
  | 'modificateur'
  | 'moins'
  | 'moitie'
  | 'momentum'
  | 'monde'
  | 'montant'
  | 'monte'
  | 'monture'
  | 'moral'
  | 'morsure'
  | 'mort'
  | 'morte'
  | 'mortelle'
  | 'morts'
  | 'mot'
  | 'motif'
  | 'motivation'
  | 'mourir'
  | 'mouvement'
  | 'muee'
  | 'multiplie'
  | 'munition'
  | 'mur'
  | 'mutation'
  | 'naissance'
  | 'naitre'
  | 'narratif'
  | 'natation'
  | 'nature'
  | 'naturelle'
  | 'naufrage'
  | 'navigation'
  | 'navire'
  | 'negatif'
  | 'negatifs'
  | 'neglige'
  | 'neutralise'
  | 'negociation'
  | 'neutre'
  | 'niveau'
  | 'nocturne'
  | 'noir'
  | 'nom'
  | 'nombre'
  | 'nomme'
  | 'nommee'
  | 'nommes'
  | 'non'
  | 'none'
  | 'normal'
  | 'nourri'
  | 'nourrir'
  | 'noyade'
  | 'nue'
  | 'nuisible'
  | 'nul'
  | 'objet'
  | 'objets'
  | 'obliges'
  | 'obstacle'
  | 'obstacles'
  | 'occupant'
  | 'octroi'
  | 'offert'
  | 'offerte'
  | 'office'
  | 'offre'
  | 'oisifs'
  | 'op'
  | 'operations'
  | 'oppose'
  | 'opposee'
  | 'opposition'
  | 'ops'
  | 'option'
  | 'optionnel'
  | 'optionnelle'
  | 'options'
  | 'or'
  | 'ordinaire'
  | 'ordre'
  | 'orientation'
  | 'oter'
  | 'ou'
  | 'oublier'
  | 'oui'
  | 'ouvert'
  | 'ouverte'
  | 'ouverture'
  | 'ouvertures'
  | 'ouvrage'
  | 'ouvre'
  | 'p'
  | 'pa'
  | 'paie'
  | 'palier'
  | 'paliers'
  | 'panier'
  | 'panne'
  | 'panoplie'
  | 'panoramique'
  | 'par'
  | 'parade'
  | 'parametres'
  | 'parchemin'
  | 'parler'
  | 'parmi'
  | 'paroi'
  | 'parole'
  | 'part'
  | 'participants'
  | 'partout'
  | 'pas'
  | 'passage'
  | 'passages'
  | 'passer'
  | 'passif'
  | 'patient'
  | 'pause'
  | 'pave'
  | 'payer'
  | 'payeur'
  | 'peche'
  | 'penalites'
  | 'pendant'
  | 'pensees'
  | 'penitence'
  | 'penurie'
  | 'perce'
  | 'percee'
  | 'perception'
  | 'percer'
  | 'perd'
  | 'perdants'
  | 'perdre'
  | 'perdu'
  | 'perdue'
  | 'perdues'
  | 'perdus'
  | 'peril'
  | 'permanent'
  | 'permanente'
  | 'persistance'
  | 'persistante'
  | 'personne'
  | 'personnel'
  | 'personnelle'
  | 'perte'
  | 'peur'
  | 'phare'
  | 'phase'
  | 'phenomene'
  | 'phrase'
  | 'physique'
  | 'piece'
  | 'pieces'
  | 'pied'
  | 'piege'
  | 'pietinement'
  | 'pillage'
  | 'pillee'
  | 'pions'
  | 'pirates'
  | 'pire'
  | 'pires'
  | 'pistage'
  | 'pister'
  | 'pitance'
  | 'pivot'
  | 'placarde'
  | 'place'
  | 'plafond'
  | 'plaie'
  | 'plan'
  | 'plongee'
  | 'plancher'
  | 'planque'
  | 'plateau'
  | 'plein'
  | 'pleine'
  | 'plus'
  | 'plusieurs'
  | 'pnj'
  | 'point'
  | 'pointage'
  | 'polymorphie'
  | 'port'
  | 'portage'
  | 'porte'
  | 'portee'
  | 'portes'
  | 'porteur'
  | 'porteurs'
  | 'pose'
  | 'possession'
  | 'possible'
  | 'poste'
  | 'posture'
  | 'pot'
  | 'pour'
  | 'pourcentage'
  | 'pourrie'
  | 'poursuite'
  | 'poursuivant'
  | 'poursuivants'
  | 'poursuivre'
  | 'poussee'
  | 'pouvoir'
  | 'pratiquer'
  | 'prealable'
  | 'precedente'
  | 'precieux'
  | 'premier'
  | 'premiere'
  | 'preparatifs'
  | 'preparation'
  | 'presence'
  | 'presences'
  | 'present'
  | 'pret'
  | 'preter'
  | 'prevention'
  | 'prevue'
  | 'priere'
  | 'prieres'
  | 'pris'
  | 'prise'
  | 'prisme'
  | 'prison'
  | 'prisonniers'
  | 'privation'
  | 'prix'
  | 'probleme'
  | 'prochain'
  | 'prochaine'
  | 'proche'
  | 'production'
  | 'produit'
  | 'profanateurs'
  | 'profil'
  | 'progres'
  | 'progression'
  | 'projectile'
  | 'prolongation'
  | 'prolonge'
  | 'prolonger'
  | 'promettre'
  | 'promouvoir'
  | 'propulsion'
  | 'protecteur'
  | 'protection'
  | 'provisions'
  | 'provisoire'
  | 'prudent'
  | 'psy'
  | 'psychologie'
  | 'psychologique'
  | 'puis'
  | 'puissance'
  | 'px'
  | 'qualite'
  | 'qualites'
  | 'quantite'
  | 'que'
  | 'qui'
  | 'quota'
  | 'quotidien'
  | 'r'
  | 'rabais'
  | 'rabaissee'
  | 'rabaisser'
  | 'raccourci'
  | 'rachetee'
  | 'rafistolees'
  | 'ragot'
  | 'ralentir'
  | 'ralentit'
  | 'rallier'
  | 'ramassage'
  | 'rancon'
  | 'rang'
  | 'rangee'
  | 'rangees'
  | 'ranimer'
  | 'rapide'
  | 'rassemblement'
  | 'rate'
  | 'rates'
  | 'ration'
  | 'rations'
  | 'rattrapage'
  | 'rattrapee'
  | 'ravitaillement'
  | 'rayon'
  | 'reaction'
  | 'reapparition'
  | 'reassigne'
  | 'recentrer'
  | 'receptacle'
  | 'recevoir'
  | 'recharge'
  | 'rechargement'
  | 'recherche'
  | 'recit'
  | 'reclames'
  | 'recolte'
  | 'recommencer'
  | 'reconnexion'
  | 'recu'
  | 'recuperation'
  | 'redressement'
  | 'reduction'
  | 'reduit'
  | 'reduite'
  | 'reeducation'
  | 'refus'
  | 'refuser'
  | 'refute'
  | 'regagnes'
  | 'regain'
  | 'regard'
  | 'regardDepuis'
  | 'region'
  | 'regional'
  | 'regle'
  | 'reglement'
  | 'relache'
  | 'relance'
  | 'relation'
  | 'releve'
  | 'relevement'
  | 'relever'
  | 'rembourser'
  | 'remede'
  | 'remet'
  | 'remise'
  | 'remontee'
  | 'remplacant'
  | 'rencontre'
  | 'rendu'
  | 'rendues'
  | 'renier'
  | 'renommee'
  | 'renoncement'
  | 'renseigner'
  | 'renverse'
  | 'renvoi'
  | 'reparation'
  | 'repartie'
  | 'repartition'
  | 'repas'
  | 'reperage'
  | 'reperes'
  | 'repeter'
  | 'repli'
  | 'replique'
  | 'reponse'
  | 'report'
  | 'repos'
  | 'repousse'
  | 'repousser'
  | 'requis'
  | 'requise'
  | 'reserve'
  | 'resistance'
  | 'resoudre'
  | 'ressource'
  | 'reste'
  | 'restreints'
  | 'restriction'
  | 'resultat'
  | 'retablir'
  | 'retard'
  | 'retarder'
  | 'retenir'
  | 'retenu'
  | 'retenue'
  | 'retire'
  | 'retour'
  | 'retrait'
  | 'retraite'
  | 'retrouvee'
  | 'reussi'
  | 'reussie'
  | 'reussite'
  | 'reveil'
  | 'revele'
  | 'reveler'
  | 'revenus'
  | 'revue'
  | 'rien'
  | 'riposte'
  | 'risque'
  | 'rituel'
  | 'rival'
  | 'rivalite'
  | 'role'
  | 'ronde'
  | 'roulade'
  | 'round'
  | 'rounds'
  | 'route'
  | 'rouvre'
  | 'ruine'
  | 'rumeur'
  | 'rune'
  | 'rupture'
  | 'rythme'
  | 'sacrifier'
  | 'sain'
  | 'saine'
  | 'saisie'
  | 'saisis'
  | 'saisons'
  | 'salissures'
  | 'sangle'
  | 'sans'
  | 'saturation'
  | 'sauf'
  | 'saut'
  | 'sauvegarde'
  | 'scene'
  | 'scorbut'
  | 'score'
  | 'seance'
  | 'second'
  | 'secondaire'
  | 'seconde'
  | 'secours'
  | 'secret'
  | 'section'
  | 'selecteur'
  | 'selection'
  | 'selle'
  | 'sens'
  | 'sensible'
  | 'sentinelle'
  | 'sequelle'
  | 'sequence'
  | 'servants'
  | 'service'
  | 'serviteur'
  | 'ses'
  | 'seuil'
  | 'seul'
  | 'severite'
  | 'si'
  | 'siege'
  | 'siens'
  | 'signal'
  | 'signe'
  | 'simple'
  | 'sinistre'
  | 'sinon'
  | 'site'
  | 'social'
  | 'soi'
  | 'soif'
  | 'soignant'
  | 'soigneur'
  | 'soin'
  | 'soins'
  | 'sol'
  | 'solde'
  | 'solo'
  | 'sommation'
  | 'son'
  | 'sort'
  | 'sorte'
  | 'sortie'
  | 'sorts'
  | 'souffle'
  | 'soulever'
  | 'source'
  | 'sous'
  | 'soutenu'
  | 'specialisation'
  | 'spirituelle'
  | 'standing'
  | 'station'
  | 'statut'
  | 'sterile'
  | 'stock'
  | 'structure'
  | 'stupefiant'
  | 'substituee'
  | 'subi'
  | 'subie'
  | 'subies'
  | 'subir'
  | 'subit'
  | 'subjectif'
  | 'subornation'
  | 'suite'
  | 'suites'
  | 'suivant'
  | 'suivante'
  | 'supplement'
  | 'supplementaire'
  | 'supplementaires'
  | 'suppression'
  | 'sur'
  | 'sure'
  | 'surete'
  | 'surface'
  | 'surincantation'
  | 'surmenage'
  | 'surplus'
  | 'sursis'
  | 'survie'
  | 'survitesse'
  | 'survivante'
  | 'survivre'
  | 'survol'
  | 'suspendre'
  | 'suspendu'
  | 'suspendue'
  | 'suspendus'
  | 'suspension'
  | 'symptome'
  | 'symptomes'
  | 'systeme'
  | 'table'
  | 'tableau'
  | 'tables'
  | 'tache'
  | 'taille'
  | 'talent'
  | 'talents'
  | 'tant'
  | 'tapi'
  | 'tas'
  | 'taverne'
  | 'teleportation'
  | 'temoins'
  | 'tempete'
  | 'tempetes'
  | 'temporaire'
  | 'temps'
  | 'tenace'
  | 'tenant'
  | 'tenebres'
  | 'tenir'
  | 'tentacules'
  | 'tenue'
  | 'terme'
  | 'terrain'
  | 'terre'
  | 'terreur'
  | 'test'
  | 'testeur'
  | 'tests'
  | 'tete'
  | 'tir'
  | 'tirage'
  | 'tire'
  | 'tiree'
  | 'tireur'
  | 'tirs'
  | 'toit'
  | 'tonneau'
  | 'touche'
  | 'toujours'
  | 'tour'
  | 'tourbillon'
  | 'tours'
  | 'tous'
  | 'tout'
  | 'toute'
  | 'toutes'
  | 'trace'
  | 'trahir'
  | 'trahison'
  | 'train'
  | 'trait'
  | 'traits'
  | 'trajectoire'
  | 'trajet'
  | 'tranchee'
  | 'transformation'
  | 'transformer'
  | 'transmise'
  | 'traque'
  | 'traumatisme'
  | 'travail'
  | 'travailler'
  | 'travaux'
  | 'traversee'
  | 'traverser'
  | 'tribut'
  | 'troc'
  | 'troquer'
  | 'trot'
  | 'troupe'
  | 'trouve'
  | 'trouver'
  | 'tuteur'
  | 'type'
  | 'un'
  | 'unanime'
  | 'une'
  | 'unique'
  | 'unites'
  | 'usage'
  | 'usure'
  | 'utile'
  | 'utilise'
  | 'vainqueurs'
  | 'valeur'
  | 'validation'
  | 'vapeur'
  | 'vapeurs'
  | 'variable'
  | 'vdm'
  | 'vecue'
  | 'vehicule'
  | 'vendre'
  | 'vendu'
  | 'vent'
  | 'vente'
  | 'vents'
  | 'verrou'
  | 'vers'
  | 'victime'
  | 'victoire'
  | 'vider'
  | 'vie'
  | 'vif'
  | 'vin'
  | 'virage'
  | 'virement'
  | 'vise'
  | 'visee'
  | 'viser'
  | 'visibilite'
  | 'visiere'
  | 'vision'
  | 'vivres'
  | 'voie'
  | 'voile'
  | 'voit'
  | 'voix'
  | 'vol'
  | 'volee'
  | 'voler'
  | 'volontaire'
  | 'volontaires'
  | 'volonte'
  | 'vomi'
  | 'vortex'
  | 'vote'
  | 'voyage'
  | 'vue'
  | 'zero'
  | 'zone';
/** Une clé de libellé, ses segments joints par des tirets. */
export type Segments<S extends string> = S extends `${infer A}.${infer B}` ? `${A}-${Segments<B>}` : S;
/** Les clés de chaque membre de l'union `U`. */
type ClesDeLUnion<U> = U extends unknown ? keyof U & string : never;
/** Les mots de `S`, coupé à chaque tiret et avant chaque majuscule, en minuscules (`traitPsychologique` : `trait`,
 *  `psychologique`). */
type Mots<S extends string, Cur extends string = ''> = S extends `${infer C}${infer R}`
  ? C extends '-' ? (Cur extends '' ? never : Cur) | Mots<R, ''>
    : C extends Majuscule ? (Cur extends '' ? never : Cur) | Mots<R, Lowercase<C>>
      : Mots<R, `${Cur}${C}`>
  : Cur extends '' ? never : Cur;
/** VERROU : tout verbe du noyau se nomme dans le lexique des verbes, toute machinerie dans le sien ; chaque domaine de
 *  verbe vidé de ses mots étrangers, et chaque id d'offre (`actions.json`), ne prend que des mots du lexique (#3614). */
const verrousDuLexique: [
  VerrouDuLexique<keyof ActionsDuNoyau>,
  VerrouDeLaMachinerie<keyof MachinerieDuNoyau>,
  Verrou<Mots<PasRelatif>, MotDuLexique>,
  Verrou<Mots<ChoixDesFenetres['destin']['issue']>, MotDuLexique>,
  Verrou<Mots<TavernOpponent['kind']>, MotDuLexique>,
  Verrou<Mots<AxeDuChoix>, MotDuLexique>,
  Verrou<Mots<ModeDeMarche>, MotDuLexique>,
  Verrou<Mots<CharMode>, MotDuLexique>,
  Verrou<Mots<VoyageCadence>, MotDuLexique>,
  Verrou<Mots<ModeDEvaluation>, MotDuLexique>,
  Verrou<Mots<CounterDeclaration>, MotDuLexique>,
  Verrou<Mots<ActeDuCorps>, MotDuLexique>,
  Verrou<Mots<GenreDeDepot>, MotDuLexique>,
  Verrou<Mots<Main>, MotDuLexique>,
  Verrou<Mots<ReactionDeBouclier>, MotDuLexique>,
  Verrou<Mots<IssueDEmpoignade>, MotDuLexique>,
  Verrou<Mots<ShootingStanceKey>, MotDuLexique>,
  Verrou<Mots<ModeDeTouche>, MotDuLexique>,
  Verrou<Mots<BattleActionMode>, MotDuLexique>,
  Verrou<Mots<NonNullable<BattleState['over']>>, MotDuLexique>,
  Verrou<Mots<CleDeRegistre>, MotDuLexique>,
  Verrou<Mots<ClueState['statut']>, MotDuLexique>,
  Verrou<Mots<FlowKey>, MotDuLexique>,
  Verrou<Mots<RollVerb>, MotDuLexique>,
  Verrou<Mots<HostJet>, MotDuLexique>,
  Verrou<Mots<IdsParEspace['actions.json']>, MotDuLexique>,
  Verrou<Mots<ReturnType<typeof bankWithdrawOutcome>>, MotDuLexique>,
  Verrou<Mots<GenreDeFlottant>, MotDuLexique>,
  Verrou<Mots<CargoRaidOutcome>, MotDuLexique>,
  Verrou<Mots<RiverPerilKind>, MotDuLexique>,
  Verrou<Mots<TargetingMode['id']>, MotDuLexique>,
  Verrou<Mots<NetState['connection']>, MotDuLexique>,
  Verrou<Mots<NonNullable<Parameters<typeof massBattleResumeCombat>[3]>>, MotDuLexique>,
  Verrou<Mots<NonNullable<SeaVoyageState['paceToday']>>, MotDuLexique>,
  Verrou<Mots<CombatEventKind>, MotDuLexique>,
  Verrou<Mots<NonNullable<FenetreDAttaque['issue']>['genre']>, MotDuLexique>,
  Verrou<Mots<NonNullable<FenetreDeDefense['issue']>['genre']>, MotDuLexique>,
  Verrou<Mots<RoleDAnimation>, MotDuLexique>,
  Verrou<Mots<GenreDeCascade>, MotDuLexique>,
  Verrou<Mots<RevealEntry['kind']>, MotDuLexique>,
  Verrou<Mots<ActorAimKind>, MotDuLexique>,
  Verrou<Mots<EnemyAction['kind']>, MotDuLexique>,
  Verrou<Mots<NetState['mode'] | NetState['presence'][number]>, MotDuLexique>,
  Verrou<Mots<Extract<EnemyAction, { kind: 'empoignade' }>['resolution']>, MotDuLexique>,
  Verrou<Mots<Extract<EnemyAction, { kind: 'depenseDeRessource' }>['resource' | 'via']>, MotDuLexique>,
  Verrou<Mots<IssueOpposee>, MotDuLexique>,
  Verrou<Mots<ZoneEnPose['source']>, MotDuLexique>,
  Verrou<Mots<VerdictApprentissage>, MotDuLexique>,
  Verrou<Mots<OrientationOutcome>, MotDuLexique>,
  Verrou<Mots<SellRelation>, MotDuLexique>,
  Verrou<Mots<VainqueurOppose>, MotDuLexique>,
  Verrou<Mots<RecapTone>, MotDuLexique>,
  Verrou<Mots<MovementResolution['status'] | Extract<MovementResolution, { status: 'possible' }>['kind'] | Extract<MovementResolution, { status: 'bloque' }>['reason']>, MotDuLexique>,
  Verrou<Mots<AttackPlan['kind'] | NonNullable<BattleState['preview']>['kind']>, MotDuLexique>,
  Verrou<Mots<NonNullable<Extract<Effect, { type: 'castSpell' }>['mode']>>, MotDuLexique>,
  Verrou<Mots<Equipe | IssueDeLaBataille | Station['faction']>, MotDuLexique>,
  Verrou<Mots<Flow['kind'] | Exclude<ClesDeLUnion<Flow>, 'kind' | 'icon'>>, MotDuLexique>, // #3977
  Verrou<Mots<keyof NonNullable<RollFlowSpec<PendingBase>['caps']>>, MotDuLexique>,
  Verrou<Mots<Segments<Extract<MsgKey, `codex.op.${string}`>>>, MotDuLexique>,
  Verrou<Mots<VainqueurDeTaverne>, MotDuLexique>,
  Verrou<Mots<EffectSourceKind>, MotDuLexique>,
  Verrou<Mots<Extract<GameOp, { op: 'weaponRollMod' }>['phase']>, MotDuLexique>,
  Verrou<Mots<NonNullable<TavernGame['mode']> | NonNullable<ReturnType<typeof psychResolution>['mode']>>, MotDuLexique>,
  Verrou<Mots<ChargeDAttaque['defense']>, MotDuLexique>,
  Verrou<Mots<Weapon['type'] | TypeDAttaque | NonNullable<GroupeDArme['combat']>>, MotDuLexique>,
  Verrou<Mots<Exclude<ItemKind, 'armor' | 'ammo' | 'misc'> | Exclude<TrappingTypeId, 'ammunition' | 'armor' | 'trapping'> | Exclude<PorteeDAssaut, 'all'>>, MotDuLexique>, // #3977
  Verrou<Mots<Combatant['kind'] | Camp | Relation | SpellAffinity>, MotDuLexique>,
  Verrou<Mots<PursuitPayload['phase'] | CourseEnPoints['phase'] | CourseDObstacles['phase'] | NonNullable<EncounterDef['surprise']>>, MotDuLexique>,
  Verrou<Mots<CibleDEffetDeScene | (typeof effectTargetSchema)['options'][number] | Carrier['kind'] | EnchainementDuCoup['mode'] | SeatOccupant['kind']>, MotDuLexique>, // #3977
  Verrou<Mots<AdvantageCamp | NonNullable<NonNullable<TraitData['aura']>['affects']> | Extract<EffectTargeting, string> | Extract<EffectTargeting, { near: string }>['near']
    | Extract<EffectTargeting, { pick: string }>['pick'] | NonNullable<Extract<EffectTargeting, { pick: string }>['sizeAtMost']>>, MotDuLexique>, // #3977
  Verrou<Mots<NonNullable<ManeuverDef['modeDAvantage']> | ManeuverDef['ciblage']>, MotDuLexique>, // #3977
  Verrou<Mots<NonNullable<SkillData['combatSubstitute']>['role'] | NonNullable<SkillData['combatSubstitute']>['gate']>, MotDuLexique>, // #3977
  Verrou<Mots<PendingDisengage['phase']>, MotDuLexique>, // #3977
  Verrou<Mots<Tool['mode'] | OutilDeLEditeur['mode'] | ActionDArchitecture | NonNullable<ContexteDuPointeur['architecture']>['action']>, MotDuLexique>, // #3977
  Verrou<Mots<EntrainementOption['kind'] | CibleDAugmentation['kind']>, MotDuLexique>, // #3977
  Verrou<Mots<keyof SequenceState | Exclude<ClesDeLUnion<SequenceVerdict<unknown>>, 'log'> | SequenceVerdict<unknown>['suite'] | keyof SequenceRoundActors
    | Exclude<keyof SequenceCloseCtx<unknown>, 'get' | 'seq' | 'rng'> | keyof SequenceDef | Exclude<keyof SequenceBoard, 'title' | 'unit'> | Exclude<keyof SequenceAbandon, 'label' | 'title'>
    | keyof ReturnType<typeof sequenceCumulsDeLaManche>>, MotDuLexique>, // #3977
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
void verrousDuLexique;

/** Le corps de la clôture de chaque flux, que seul `jetValider(flux)` appelle : un flux sans clôture ne compile pas. */
function cloturesDuJet(get: Get, set: SetDesClesReservees): CloturesDuJet {
  return {
    ...cloturesDuCombat(get, set),
    ...cloturesDuLotDEtal(get, set),
    ...cloturesDInterlude(get, set),
    ...cloturesDuMedecin(get, set),
    ...cloturesDesTestsDeScene(get, set),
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
  const combat = createCombatSlice(get, set);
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
    ...creerActionsDeLaCreation(get, set),
    ...creerSuiteDesBrouillons(get, set),
    ...creerLaLevee(get, set),
    ...creerActionsDesPossessions(get, set),
    ...creerActionsDeMarche(get, set),
    ...creerActionsDeFranchissement(get, set),
    ...creerActionsDInteraction(get, set),
    ...creerActionsDuMarchand(get, set),
    ...creerActionsDeLObjetPrevu(get, set),
    ...creerActionsDuPlan(get, set),
    ...creerActionsDesLieutenants(get, set),
    ...creerActionsDuDeploiement(get, set),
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
    ...creerActionsDesChefsDePoste(get, set),
    ...creerActionsDuConseil(get, set),
    ...creerActionsDuSiege(get, set),
    ...creerActionsDesCaptifs(get, set),
    ...creerActionsDesChefs(get, set),
    ...creerActionsDesAccords(get, set),
    ...creerActionsDeLaSolde(get, set),
    ...creerActionsDeLHumeur(get, set),
    ...creerActionsDesSites(get, set),
    ...creerActionsDuVoyage(get, set),
    ...creerActionsDesPreparatifs(get, set),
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
