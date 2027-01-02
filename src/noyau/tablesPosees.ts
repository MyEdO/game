/**
 * LES TABLES POSÉES DU JEU (#2889) — ce que le socle lit, et le seul endroit où il le lit. Chaque
 * registre d'hier est une table statique, déclarée par le module qui en possède les entrées et
 * rassemblée par `tablesDuJeu` (`noyau/tablesDuJeu.ts`) ; le propriétaire de l'état la pose par
 * `brancherLeJeu` (`noyau/branchement.ts`). Le socle ne lit jamais un module de tables : un test du
 * socle pose une fixture par le même seam (`avecLesTables`, `noyau/noyau.testkit.ts`).
 *
 * Module FEUILLE : il n'importe que des types — les listes de clés des modules comprises, lues par
 * `typeof` —, si bien que tout lecteur du socle peut le lire sans cycle d'évaluation.
 */
import type { Get, Set } from './flowTypes';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { OpDeLOccupant } from '../engine/ops/contexte';
import type { EntreeDuJournal } from '../engine/journal';
import type { PossessionVivante } from '../engine/possession';
import type { AnnonceDEtape, CascadeTableFold, ExtendedTestOutcomeApplier, TableStepDef, TableStepFamily } from './tableDEtape';
import type { CascadeApplier } from './cascade';
import type { CombatHook } from './combatHooks';
import type { CombatEventKind } from './combatLog';
import type { HitModifier } from './combat/hitModifiers';
import type { CascadeStep } from './pendings/cascade';
import type { Cloture } from './pendings/cloture';
import type { RevealEntry } from './pendings/critique';
import type { Jeu } from './etat';
import type { ManeuverPostHitHook } from './effetsDeManoeuvre';
import type { PolitiqueDeGarde } from './etapesATable';
import type { SequenceDef, SequenceFamilies } from './sequenceContract';
import type { SequenceScore, SequenceTieBreak, SequenceTieSide, SequencePotEffectFn, SequenceThrowFn } from './sequenceCore';
import type { PerilInterruptHandler } from './authorPerils';
import type { CibleDEtal, EntreeDEtal } from './etalLotFlow';
import type * as nage from './nage';
import type * as sites from './sites';
import type * as naissances from './naissances';
import type * as delegationDuPlan from './delegationDuPlan';
import type * as engendrer from './engendrer';
import type * as intrigueFlow from './intrigueFlow';
import type * as ecritureDeParchemin from './ecritureDeParchemin';
import type * as prismeDePouvoir from './prismeDePouvoir';
import type * as gesteDArete from './gesteDArete';
import type * as compositionDuGroupe from './compositionDuGroupe';
import type * as usureDArmure from './usureDArmure';
import type * as authorPerils from './authorPerils';
import type * as prolongations from './combat/prolongations';
import type * as roundHooks from './combat/roundHooks';
import type * as initiativeDeCombat from './combat/initiativeDeCombat';
import type * as testsSubis from './combat/testsSubis';
import type * as turnHooks from './combat/turnHooks';
import type * as tourbillon from './combat/tourbillon';
import type * as tiragesDuLancement from './combat/tiragesDuLancement';
import type * as vortex from './combat/vortex';
import type * as agonie from './combat/agonie';
import type * as reponseAuCritique from './combat/reponseAuCritique';
import type * as cibleAcquise from './cibleAcquise';
import type * as effets from './effets/etapes';
import type * as etapesDuDuel from './combat/etapesDuDuel';
import type * as etapesDesSuites from './combat/etapesDesSuites';
import type * as critiqueDeNavire from './critiqueDeNavire';
import type * as problemeDeVehicule from './problemeDeVehicule';
import type * as ventVariable from './ventVariable';
import type * as corruptionDesRegions from './corruptionDesRegions';
import type * as jaugesALaPorte from './jaugesALaPorte';
import type * as maladiesALaPorte from './maladiesALaPorte';
import type * as noyade from './noyade';
import type * as testDeBarre from './testDeBarre';
import type * as medicFlow from './medicFlow';
import type * as etalLotFlow from './etalLotFlow';
import type * as combatManeuvers from './combatManeuvers';
import type * as influenceAuCombat from './influenceAuCombat';
import type * as coupsDAvantage from './combat/coupsDAvantage';
import type * as murmuresDuTir from './combat/murmuresDuTir';
import type * as testOppose from './combat/testOppose';
import type * as protection from './combat/protection';
import type * as clotureDeLaCascade from './combat/clotureDeLaCascade';
import type * as combatArea from './combatArea';
import type * as testsDeScene from './testsDeScene';
import type * as corruptionFlow from './corruptionFlow';
import type * as etapesATable from './etapesATable';
import type * as encounterPsychFlow from './encounterPsychFlow';
import type * as innFlow from './innFlow';
import type * as rumeursFlow from './rumeursFlow';
import type * as interlude from './interlude/tables';
import type * as instructionDeDestinee from './instructionDeDestinee';
import type * as landMarketFlow from './landMarketFlow';
import type * as lienDeLaBete from './lienDeLaBete';
import type * as lieuFlow from './lieuFlow';
import type * as inspectionDeLEtal from './inspectionDeLEtal';
import type * as massBattleFlow from './massBattleFlow';
import type * as paieDesAmbitions from './paieDesAmbitions';
import type * as portFlow from './portFlow';
import type * as pursuitFlow from './pursuitFlow';
import type * as poursuiteDuCombat from './poursuiteDuCombat';
import type * as rompreLeContact from './rompreLeContact';
import type * as etapesDeLaPoursuite from './etapesDeLaPoursuite';
import type * as poursuiteDuDesengage from './poursuiteDuDesengage';
import type * as poursuiteParObstacles from './poursuiteParObstacles';
import type * as ouvertureDuRepos from './ouvertureDuRepos';
import type * as airVoyageFlow from './airVoyageFlow';
import type * as enginsAmorces from './enginsAmorces';
import type * as pieceCoincee from './pieceCoincee';
import type * as plongee from './plongee';
import type * as rituelFlow from './rituelFlow';
import type * as riverVoyageFlow from './riverVoyageFlow';
import type * as reparationFlow from './reparationFlow';
import type * as evasionFlow from './evasionFlow';
import type * as verrous from './verrous';
import type * as seaActivities from './seaActivities';
import type * as entrainementDEquipage from './entrainementDEquipage';
import type * as voyageEnMer from './voyageEnMer/tables';
import type * as chantier from './voyageEnMer/chantier';
import type * as bordee from './combat/bordee';
import type * as manoeuvreDuNavire from './combat/manoeuvreDuNavire';
import type * as conduiteDeCoque from './conduiteDeCoque';
import type * as shipManeuver from './shipManeuver';
import type * as shipwreck from './shipwreck';
import type * as siegerEnVille from './siegerEnVille';
import type * as chefs from './chefs';
import type * as accords from './accords';
import type * as siegesDuTour from './siegesDuTour';
import type * as sortDesCaptifs from './sortDesCaptifs';
import type * as tourDeCampagne from './tourDeCampagne/actions';
import type * as tavernFlow from './tavernFlow';
import type * as trainDeVie from './trainDeVie';
import type * as conscience from './conscience';
import type * as defautsDeRune from './defautsDeRune';
import type * as amenagements from './amenagements';
import type * as surmenage from './surmenage';
import type * as personnel from './personnel';
import type * as gages from './gages';
import type * as gainDesRevenus from './gainDesRevenus';
import type * as rumeursDeCommerce from './rumeursDeCommerce';
import type * as travailDesCompagnies from './travailDesCompagnies';
import type * as deroute from './deroute';
import type * as ecrasement from './ecrasement';
import type * as incendieDeCoque from './incendieDeCoque';
import type * as reparationEnRoute from './reparationEnRoute';
import type * as reparationDesStructures from './reparationDesStructures';
import type * as infraction from './infraction';
import type * as integrite from './integrite';
import type * as machineEnRoute from './machineEnRoute';
import type * as avanceeDuTrajet from './avanceeDuTrajet';
import type * as etapesDuJour from './etapesDuJour';
import type * as meteoPrevue from './meteoPrevue';
import type * as campDuTrajet from './campDuTrajet';
import type * as journeeEnSelle from './journeeEnSelle';
import type * as travelPostes from './travelPostes';
import type * as planificationDuVoyage from './planificationDuVoyage';
import type * as rencontresDeVoyage from './rencontresDeVoyage';
import type * as chargeDeChoc from './combat/chargeDeChoc';
import type * as contactDuSort from './contactDuSort';
import type * as creationEnCours from './creation/creationEnCours';
import type { JetDeTest } from '../engine/tests';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { GestesDe } from './classesDesActions';

/** La fonction qui JOUE un verbe de clôture (#1508). */
export type ClotureApplier<K extends Cloture['verbe']> = (get: Get, set: Set, c: Extract<Cloture, { verbe: K }>) => void;

/** L'exécuteur EN COMBAT du flux d'incantation standard, pour l'Effet `castSpell` (#98). */
export type LanceurDeSort = (get: Get, set: Set, caster: Combatant, target: Combatant, spellId: string) => void;

/** Le lancer GARANTI de l'Effet `castSpell` `mode:'forcerLaReussite'` (#98) : rend ses lignes de journal. */
export type LanceurGaranti = (get: Get, set: Set, caster: Combatant, target: Combatant, spellId: string) => EntreeDuJournal[];

/** Joue une op de l'occupant des objets de `porteur` qui portent la Qualité `qualite`, à la minute `now` ; rend ses lignes de journal. ADE II 21 l.177 */
export type JoueurDeLOccupant = (get: Get, set: Set, porteur: Combatant, op: OpDeLOccupant, qualite: string, now: number) => EntreeDuJournal[];

/** Joue la Colère des dieux qu'appelle un Test de Prière de `c` : son dé naturel `de` (`null` : aucun dé), et sa Maladresse ; rend ses
 *  lignes de journal. LDB 40 l.36, l.46 */
export type JoueurDeLaColere = (get: Get, set: Set, c: Combatant, test: { de: number | null; maladresse: boolean; peche?: number }) => EntreeDuJournal[];

/** Joue ce que le lieu fait coûter à `c` au dé naturel `roll` de son Test `jet`, hors du lancement d'un Sort ; rend ses lignes de
 *  journal. EDO 21 l.25 */
export type JoueurDuDeAuLieu = (get: Get, set: Set, c: Combatant, test: { roll: number; reussi: boolean; jet: JetDeTest }) => EntreeDuJournal[];

/** Un départage d'égalité déclaré, et la valeur qu'il compare pour un camp quand il en lit une : `departage` la
 *  compare, l'hôte la dit. */
export interface Departage {
  departage: SequenceTieBreak;
  lu?: (cote: SequenceTieSide) => number;
}

/** Les clés de CODE d'une table fermée : l'union des listes `as const` que ses modules déclarent, chacun
 *  sa part de table TOTALE sur sa liste (`PartDeTable`). Un producteur de production est typé par elle ;
 *  le lecteur du socle reste ouvert (`TablesDuJeu`), ce qu'une fixture de test nomme y entre. */
export type GenreDEtape =
  | (typeof nage.GENRES_D_ETAPE)[number]
  | (typeof sites.GENRES_D_ETAPE)[number]
  | (typeof naissances.GENRES_D_ETAPE)[number]
  | (typeof delegationDuPlan.GENRES_D_ETAPE)[number]
  | (typeof engendrer.GENRES_D_ETAPE)[number]
  | (typeof intrigueFlow.GENRES_D_ETAPE)[number]
  | (typeof authorPerils.GENRES_D_ETAPE)[number]
  | (typeof prolongations.GENRES_D_ETAPE)[number]
  | (typeof roundHooks.GENRES_D_ETAPE)[number]
  | (typeof initiativeDeCombat.GENRES_D_ETAPE)[number]
  | (typeof testsSubis.GENRES_D_ETAPE)[number]
  | (typeof turnHooks.GENRES_D_ETAPE)[number]
  | (typeof agonie.GENRES_D_ETAPE)[number]
  | (typeof reponseAuCritique.GENRES_D_ETAPE)[number]
  | (typeof cibleAcquise.GENRES_D_ETAPE)[number]
  | (typeof tourbillon.GENRES_D_ETAPE)[number]
  | (typeof tiragesDuLancement.GENRES_D_ETAPE)[number]
  | (typeof vortex.GENRES_D_ETAPE)[number]
  | (typeof effets.GENRES_D_ETAPE)[number]
  | (typeof etapesDuDuel.GENRES_D_ETAPE)[number]
  | (typeof etapesDesSuites.GENRES_D_ETAPE)[number]
  | (typeof critiqueDeNavire.GENRES_D_ETAPE)[number]
  | (typeof problemeDeVehicule.GENRES_D_ETAPE)[number]
  | (typeof ventVariable.GENRES_D_ETAPE)[number]
  | (typeof jaugesALaPorte.GENRES_D_ETAPE)[number]
  | (typeof corruptionDesRegions.GENRES_D_ETAPE)[number]
  | (typeof maladiesALaPorte.GENRES_D_ETAPE)[number]
  | (typeof noyade.GENRES_D_ETAPE)[number]
  | (typeof testDeBarre.GENRES_D_ETAPE)[number]
  | (typeof medicFlow.GENRES_D_ETAPE)[number]
  | (typeof etalLotFlow.GENRES_D_ETAPE)[number]
  | (typeof combatManeuvers.GENRES_D_ETAPE)[number]
  | (typeof influenceAuCombat.GENRES_D_ETAPE)[number]
  | (typeof coupsDAvantage.GENRES_D_ETAPE)[number]
  | (typeof murmuresDuTir.GENRES_D_ETAPE)[number]
  | (typeof testOppose.GENRES_D_ETAPE)[number]
  | (typeof protection.GENRES_D_ETAPE)[number]
  | (typeof combatArea.GENRES_D_ETAPE)[number]
  | (typeof clotureDeLaCascade.GENRES_D_ETAPE)[number]
  | (typeof corruptionFlow.GENRES_D_ETAPE)[number]
  | (typeof compositionDuGroupe.GENRES_D_ETAPE)[number]
  | (typeof etapesATable.GENRES_D_ETAPE)[number]
  | (typeof encounterPsychFlow.GENRES_D_ETAPE)[number]
  | (typeof innFlow.GENRES_D_ETAPE)[number]
  | (typeof rumeursFlow.GENRES_D_ETAPE)[number]
  | (typeof interlude.GENRES_D_ETAPE)[number]
  | (typeof instructionDeDestinee.GENRES_D_ETAPE)[number]
  | (typeof paieDesAmbitions.GENRES_D_ETAPE)[number]
  | (typeof amenagements.GENRES_D_ETAPE)[number]
  | (typeof personnel.GENRES_D_ETAPE)[number]
  | (typeof landMarketFlow.GENRES_D_ETAPE)[number]
  | (typeof lienDeLaBete.GENRES_D_ETAPE)[number]
  | (typeof lieuFlow.GENRES_D_ETAPE)[number]
  | (typeof inspectionDeLEtal.GENRES_D_ETAPE)[number]
  | (typeof massBattleFlow.GENRES_D_ETAPE)[number]
  | (typeof portFlow.GENRES_D_ETAPE)[number]
  | (typeof pursuitFlow.GENRES_D_ETAPE)[number]
  | (typeof poursuiteDuCombat.GENRES_D_ETAPE)[number]
  | (typeof rompreLeContact.GENRES_D_ETAPE)[number]
  | (typeof etapesDeLaPoursuite.GENRES_D_ETAPE)[number]
  | (typeof poursuiteDuDesengage.GENRES_D_ETAPE)[number]
  | (typeof poursuiteParObstacles.GENRES_D_ETAPE)[number]
  | (typeof ouvertureDuRepos.GENRES_D_ETAPE)[number]
  | (typeof rituelFlow.GENRES_D_ETAPE)[number]
  | (typeof riverVoyageFlow.GENRES_D_ETAPE)[number]
  | (typeof airVoyageFlow.GENRES_D_ETAPE)[number]
  | (typeof pieceCoincee.GENRES_D_ETAPE)[number]
  | (typeof enginsAmorces.GENRES_D_ETAPE)[number]
  | (typeof plongee.GENRES_D_ETAPE)[number]
  | (typeof seaActivities.GENRES_D_ETAPE)[number]
  | (typeof entrainementDEquipage.GENRES_D_ETAPE)[number]
  | (typeof voyageEnMer.GENRES_D_ETAPE)[number]
  | (typeof bordee.GENRES_D_ETAPE)[number]
  | (typeof conduiteDeCoque.GENRES_D_ETAPE)[number]
  | (typeof manoeuvreDuNavire.GENRES_D_ETAPE)[number]
  | (typeof shipManeuver.GENRES_D_ETAPE)[number]
  | (typeof shipwreck.GENRES_D_ETAPE)[number]
  | (typeof siegerEnVille.GENRES_D_ETAPE)[number]
  | (typeof chefs.GENRES_D_ETAPE)[number]
  | (typeof accords.GENRES_D_ETAPE)[number]
  | (typeof siegesDuTour.GENRES_D_ETAPE)[number]
  | (typeof sortDesCaptifs.GENRES_D_ETAPE)[number]
  | (typeof tourDeCampagne.GENRES_D_ETAPE)[number]
  | (typeof tavernFlow.GENRES_D_ETAPE)[number]
  | (typeof trainDeVie.GENRES_D_ETAPE)[number]
  | (typeof conscience.GENRES_D_ETAPE)[number]
  | (typeof defautsDeRune.GENRES_D_ETAPE)[number]
  | (typeof surmenage.GENRES_D_ETAPE)[number]
  | (typeof gages.GENRES_D_ETAPE)[number]
  | (typeof gainDesRevenus.GENRES_D_ETAPE)[number]
  | (typeof rumeursDeCommerce.GENRES_D_ETAPE)[number]
  | (typeof travailDesCompagnies.GENRES_D_ETAPE)[number]
  | (typeof deroute.GENRES_D_ETAPE)[number]
  | (typeof infraction.GENRES_D_ETAPE)[number]
  | (typeof integrite.GENRES_D_ETAPE)[number]
  | (typeof ecrasement.GENRES_D_ETAPE)[number]
  | (typeof incendieDeCoque.GENRES_D_ETAPE)[number]
  | (typeof reparationEnRoute.GENRES_D_ETAPE)[number]
  | (typeof reparationDesStructures.GENRES_D_ETAPE)[number]
  | (typeof machineEnRoute.GENRES_D_ETAPE)[number]
  | (typeof avanceeDuTrajet.GENRES_D_ETAPE)[number]
  | (typeof journeeEnSelle.GENRES_D_ETAPE)[number]
  | (typeof travelPostes.GENRES_D_ETAPE)[number]
  | (typeof campDuTrajet.GENRES_D_ETAPE)[number]
  | (typeof etapesDuJour.GENRES_D_ETAPE)[number]
  | (typeof meteoPrevue.GENRES_D_ETAPE)[number]
  | (typeof planificationDuVoyage.GENRES_D_ETAPE)[number]
  | (typeof rencontresDeVoyage.GENRES_D_ETAPE)[number]
  | (typeof creationEnCours.GENRES_D_ETAPE)[number]
  | (typeof chargeDeChoc.GENRES_D_ETAPE)[number]
  | (typeof contactDuSort.GENRES_D_ETAPE)[number]
  | (typeof gesteDArete.GENRES_D_ETAPE)[number]
  | (typeof compositionDuGroupe.GENRES_D_ETAPE)[number]
  | (typeof testsDeScene.GENRES_D_ETAPE)[number]
  | (typeof usureDArmure.GENRES_D_ETAPE)[number];
/** Les genres d'étape SANS applier, que l'hôte ou le jet traite : l'union des `GENRES_HOTES` des
 *  modules, et les genres de révélation (`RevealEntry['kind']`, minteur `revealToStep`). */
export type GenreHote =
  | (typeof travelPostes.GENRES_HOTES)[number]
  | RevealEntry['kind'];

/** `A | B`, à condition que `A` et `B` soient DISJOINTES : un genre partagé rend `B` inassignable. */
type UnionDisjointe<A extends string, B extends string & ([A & B] extends [never] ? unknown : never)> = A | B;

/** Le genre d'une étape de cascade : à table (`GenreDEtape`), ou à l'hôte (`GenreHote`), jamais les deux. */
export type GenreDeCascade = UnionDisjointe<GenreDEtape, GenreHote>;
export type RegleDeSucces = (typeof voyageEnMer.REGLES_DE_SUCCES)[number];
export type IssueDeTestEtendu = (typeof seaActivities.ISSUES_DE_TEST_ETENDU)[number] | (typeof chantier.ISSUES_DE_TEST_ETENDU)[number] | (typeof reparationFlow.ISSUES_DE_TEST_ETENDU)[number] | (typeof ecritureDeParchemin.ISSUES_DE_TEST_ETENDU)[number] | (typeof prismeDePouvoir.ISSUES_DE_TEST_ETENDU)[number] | (typeof evasionFlow.ISSUES_DE_TEST_ETENDU)[number] | (typeof effets.ISSUES_DE_TEST_ETENDU)[number] | (typeof verrous.ISSUES_DE_TEST_ETENDU)[number] | (typeof rituelFlow.ISSUES_DE_TEST_ETENDU)[number];
export type InterruptionDePeril =
  | (typeof voyageEnMer.INTERRUPTIONS_DE_PERIL)[number]
  | (typeof avanceeDuTrajet.INTERRUPTIONS_DE_PERIL)[number];

/** La valeur d'une entrée de chaque table fermée. */
interface EntreesDesTables {
  appliers: CascadeApplier;
  annonces: AnnonceDEtape;
  plis: CascadeTableFold;
  critiques: (s: Jeu, step: CascadeStep, cat: Catalogue) => boolean;
  tempsForts: CombatEventKind;
  politiquesDeGarde: PolitiqueDeGarde;
  reglesDeSucces: (sl: number, cat: Catalogue) => boolean;
  issuesDeTestEtendu: ExtendedTestOutcomeApplier;
  tablesTirables: TableStepDef;
  scoresDeSequence: SequenceScore;
  departages: Departage;
  effetsDePot: SequencePotEffectFn;
  lancers: SequenceThrowFn;
  interruptionsDePeril: PerilInterruptHandler;
}

/** La part d'une table fermée qu'un module déclare : TOTALE sur sa liste de clés (une clé sans entrée,
 *  une entrée hors liste ne compilent pas). */
export type PartDeTable<T extends keyof EntreesDesTables, L extends readonly string[]> = { readonly [K in L[number]]: EntreesDesTables[T] };

/**
 * Les tables du jeu, telles que le socle les LIT. Trois sont TOTALES au type sur une union fermée :
 * `clotures` (verbes de `Cloture`), `sequences` (familles de `SequenceFamilies`) et `generateursDEtal`
 * (`CibleDEtal`). Quatorze sont FERMÉES à la déclaration : `appliers`, `annonces`, `plis`, `critiques`, `tempsForts`, `politiquesDeGarde`, `reglesDeSucces`,
 * `issuesDeTestEtendu`, `tablesTirables`, `scoresDeSequence`, `departages`, `effetsDePot`, `lancers` et
 * `interruptionsDePeril` — chaque module y déclare une part TOTALE sur sa liste de clés (`PartDeTable`),
 * et leurs producteurs de production sont typés par l'union des listes (`GenreDEtape`…) ; leur lecteur
 * reste indexé par chaîne, ce qu'une fixture nomme y entre (`avecLesTables`). Un genre d'étape SANS
 * applier se déclare à l'hôte (`GenreHote`) ; le genre d'une étape (`CascadeStep.kind`) est l'union
 * DISJOINTE des deux (`GenreDeCascade`). Une famille de tables
 * tirables dont les clés sont des ids de données reste un ACCESSEUR vivant (#1692), ouverte : la table
 * porte l'accesseur, jamais son évaluation.
 */
export interface TablesDuJeu {
  /** Conséquence d'une étape de cascade, par `kind`. */
  readonly appliers: Readonly<Record<string, CascadeApplier>>;
  /** Ce qu'une étape dira en se validant, prévu sans dé (`AnnonceDEtape`), par `kind`. */
  readonly annonces: Readonly<Record<string, AnnonceDEtape>>;
  /** Pli « après le dé » d'une étape à table, par `kind`. */
  readonly plis: Readonly<Record<string, CascadeTableFold>>;
  /** Le jet posé d'une étape est-il critique, par `kind`. */
  readonly critiques: Readonly<Record<string, EntreesDesTables['critiques']>>;
  /** L'évènement de combat que la conséquence d'une étape est au journal, par `kind` ; `information` sans entrée. */
  readonly tempsForts: Readonly<Record<string, CombatEventKind>>;
  /** Le jet qu'une garde « deux jets, en garder un » retient d'office, par `kind` de l'étape doublée. */
  readonly politiquesDeGarde: Readonly<Record<string, PolitiqueDeGarde>>;
  /** Prédicat de succès d'une étape batch sommée, par id de règle d'agrégat. */
  readonly reglesDeSucces: Readonly<Record<string, (sl: number, cat: Catalogue) => boolean>>;
  /** Issue de domaine d'un Test étendu, par `kind`. */
  readonly issuesDeTestEtendu: Readonly<Record<string, ExtendedTestOutcomeApplier>>;
  /** Tables tirables dont l'id est écrit au code. */
  readonly tablesTirables: Readonly<Record<string, TableStepDef>>;
  /** Familles de tables tirables dérivées d'un dataset, lues après les tables écrites au code. */
  readonly famillesTirables: readonly TableStepFamily[];
  /** Hooks de cycle de vie de combat, dans leur ordre de déclaration (trié par `order` à la lecture). */
  readonly crochetsDeCombat: readonly CombatHook[];
  /** Sauvegardes post-touche, dans leur ordre de déclaration (trié par `order` à la lecture). */
  readonly modificateursDeTouche: readonly HitModifier[];
  /** Les verbes de clôture, TOUS (#1508). */
  readonly clotures: { readonly [K in Cloture['verbe']]: ClotureApplier<K> };
  readonly lancerLeSort: LanceurDeSort;
  readonly lancerLeSortGaranti: LanceurGaranti;
  readonly jouerLOccupant: JoueurDeLOccupant;
  readonly jouerLaColereDuTest: JoueurDeLaColere;
  readonly jouerLeDeAuLieu: JoueurDuDeAuLieu;
  /** La projection hors rencontre d'une bête ou d'un serviteur possédé (`laBeteHorsRencontre`, `monde/spawn`), lue par `betesHorsRencontre`. #4804 */
  readonly projeterLaBeteHorsRencontre: (p: PossessionVivante, cat?: Catalogue, ecrite?: Combatant) => Combatant;
  /** Conséquence post-touche d'une manœuvre (LDB 85 l.213). */
  readonly apresToucheDeManoeuvre: ManeuverPostHitHook;
  /** Définitions de séquence, TOUTES (`SequenceFamilies`). */
  readonly sequences: { readonly [K in keyof SequenceFamilies]: SequenceDef<SequenceFamilies[K]> };
  readonly scoresDeSequence: Readonly<Record<string, SequenceScore>>;
  readonly departages: Readonly<Record<string, Departage>>;
  readonly effetsDePot: Readonly<Record<string, SequencePotEffectFn>>;
  readonly lancers: Readonly<Record<string, SequenceThrowFn>>;
  /** Protocole de reprise d'un péril d'auteur interrompant, par id. */
  readonly interruptionsDePeril: Readonly<Record<string, PerilInterruptHandler>>;
  readonly generateursDEtal: { readonly [K in CibleDEtal]: EntreeDEtal<K> };
  /** Chaque action manuscrite : sa classe coop, le siège qui la joue et ce qu'elle touche (`gestes` de son module). */
  readonly gestes: GestesDe<ActionsDuNoyau>;
}

/** La part des tables qu'un module déclare. */
export type FragmentDeTables = Partial<Omit<TablesDuJeu, 'clotures' | 'generateursDEtal' | 'sequences'>> & {
  readonly clotures?: Partial<TablesDuJeu['clotures']>;
  readonly sequences?: Partial<TablesDuJeu['sequences']>;
  readonly generateursDEtal?: Partial<TablesDuJeu['generateursDEtal']>;
};

let posees: TablesDuJeu | null = null;

/** Les tables posées par le propriétaire de l'état. Rien de posé : aucun jeu ne tourne, et le socle
 *  qui les lit le dit. */
export function tablesPosees(): TablesDuJeu {
  if (!posees) throw new Error('[noyau] tables du jeu non posées (`brancherLeJeu`)');
  return posees;
}

/** Pose les tables — réservé à `brancherLeJeu`, qui garantit le propriétaire unique. */
export function poserLesTables(tables: TablesDuJeu): void { posees = tables; }

/** Retire les tables — réservé à `debrancherLeJeu`. */
export function retirerLesTables(): void { posees = null; }

