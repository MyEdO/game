/**
 * Jeux de taverne (Nuits agitées & dures journées, ch.16) — FLUX de jeu branché sur le SOCLE DE
 * SÉQUENCE (`noyau/sequenceCore`, #1279) : UN état de séquence, UNE fabrique de manche, UN réducteur
 * de clôture. Il n'y a plus de « mode qui s'enchaîne à part » — le Test opposé simple (variante
 * rapide, NADJ 54 l.9-11) et le Test opposé ÉTENDU (Bras de fer, NADJ 57 l.7) sont la MÊME séquence, dont la
 * donnée règle la cible de cumul, le plafond de DR, le départage, le Bonus de Caractéristique et les
 * effets de manche.
 *
 * UNE MANCHE EST UNE BANDE, une RANGÉE PAR CAMP (patron `pursuitFlow`) : chaque siège joue SON jet, avec ses
 * influences (#1279 S1) ; celui d'un PNJ (de scène, ou habitué au profil standard) tombe seul.
 *
 * LES DEUX RÉGIMES DU CHAPITRE (l.9-11) ne se jouent PAS ici : le catalogue les sert à la source
 * (`engine/tavernGame.findTavernGameById`, règle optionnelle `jeux-de-taverne-rapides`). Sous le régime
 * rapide, un jeu arrive sans forme de tour, sans pot, sans camps ni Test combiné — toutes les
 * familles ci-dessous restent donc au repos d'elles-mêmes, et la manche opposée ordinaire (sans cible
 * de cumul : elle dénoue à la première clôture) est ce qui se joue. Aucun `si` de régime dans ce
 * fichier, aucun jeu nommé au code.
 *
 * Réservé aux tables qui activent l'option `jeux-de-taverne`.
 */
import { accueilDuGroupe } from './accueil';
import { libelleDeDifficulte, type Combatant, type Difficulty, type LigneDeSource } from '../engine/types';
import { refDeRegle } from '../engine/reglesChiffrees';
import { nomDe, nomOuAbsence } from '../engine/nom';
import type { FlowTest, JetFixe } from '../engine/flowCore';
import type { Get, Set } from './flowTypes';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import {
  findTavernGameById, resolveTavernRound, roundSL,
  specialsApplicables, difficulteDuJoueur, difficulteDeBase,
  TAVERN_TEST_DIFFICULTY, type CampDeTaverne, type TavernGame, type TavernGameResult, type TavernSpecial,
} from '../engine/tavernGame';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import {
  resolveOpposed,
  isDoubleRoll,
  evaluateTest,
  estJete,
  type TestResult,
  cibleBrute,
  type JetPose,
  type CeQueTeste,
  type EchecSansJet,
} from '../engine/tests';
import { isDrunk } from '../engine/drunkenness';
import { buildActorView } from '../engine/actorView';
import { evalCondition } from '../engine/flowCore';
import { hasCondition, isOutOfAction } from '../engine/conditions';
import { avantageDeCampSansFiche } from '../engine/ops/formules';
import { remettreLeDon } from './effets/butin';
import { jouerDesOps } from './effets/ops';
import { issueDeTest } from '../engine/issueDeTest';
import { chanceInterdite, peutTenter, refusNePeutTenter, testValue, type TestDesigne } from '../engine/skills';
import { niveauDuTalent } from '../engine/talentsPossedes';
import { acteursEnJeu } from './monde/combatants';
import { chanceDisponible } from './reserveCommune';
import { depenserLaChance } from './corruptionFlow';
import { designeGaranti } from './ligneDeJet';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import {
  ELAN_NUL, elanApresPerte, elanDe, elanLu, perdreLElan, plafondDElan, regleDElanJoue, testDeCorpsACorpsRate, type Elan, type IssueDOppose,
} from '../engine/elan';
import { groupAdvantage } from '../engine/advantagePool';
import { touchActors } from './combatOrParty';
import { estUnVerre, fireBoisson } from './triggeredEffects';
import { toBrass, fromBrass, formatMoney } from '../engine/money';
import { creditBourse, faitsDuMouvement, payWithAllocation, soloPayer } from './bourseFlow';
import { refuseSi } from './verrousDeFiche';
import { refuserGeste } from './refusVisible';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu } from './etat';
import type { IdDEntiteDeScene, IdDeHeros, IdDeJeuDeTaverne, IdDeProfilStandard } from './designations';
import { bourseOf } from '../engine/bourse';
import {
  monoStep,
  bandStep,
  choiceStep,
  quantityStep,
  rollStep,
  composeRollLabel,
  surfaceDuChoix,
  surfaceDuJet,
  surfaceOf,
  surfaceRow,
  effectiveTarget,
  libelleDuTeste,
  tableStep,
  dieStep,
  displayStep,
  sourceDeLaGraine,
  asTest,
} from './rollSeam';
import { secondeLecture } from './testCombine';
import { entrepris, etapeDeGarde, gardesDe, sansLesGardes } from './gardesDuTest';
import { type BuiltCascadeStep } from './stepBrand';
import type { CascadeSecondRead, CascadeStep, CascadeTableDecl } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { advantageModLine, weaponSkillId, type ModLine } from '../engine/combat';
import type { BatchParticipant } from './pendings/cascade';
import { deNuJete, rangeeJetee, pushStep, tirageDeTable, traceDeLaRangee, type TableStepDef } from './cascade';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { memoParIdentite } from '../lib/memoParIdentite';
import {
  startSequence,
  resolveSequenceTie,
  departageLu,
  sequenceCumulsDeLaManche,
  sequenceDrBonus,
  sequencePhaseOf,
  sequenceScoreOf,
  sequenceTableRow,
  gardesDuTour,
  resolveSequencePotTurn,
  resolveSequenceThrow,
  sequenceThrowGain,
  sequenceThrowRow,
  sequenceVolleyRounds,
  activeSequence,
  setSequenceChargeUtile,
  setSequenceCumuls,
} from './sequenceCore';
import {
  SEQUENCE_PURPOSE,
  SEQUENCE_BORNE,
  type SequenceCloseCtx,
  type SequenceParams,
  type SequenceRound,
  type SequenceState,
  type SequenceVerdict,
} from './sequenceContract';
import {
  type SequencePotTurn,
  type SequenceThrowTurn,
  type SequenceThrowOutcome,
  type SequenceVolleyRules,
  type SequenceVolleyRow,
  type SequenceSide,
  type SequenceCombinedRules,
  type SequenceThrowerPenalty,
} from '../engine/sequenceVocab';
import { actorIn } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { acteurOuPnjDeScene, ficheDuPnjDeScene, pnjAuProfil, sceneNpc } from './monde/sceneNpc';
import { garderLesFichesDesPnj } from './combatPlacement';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { objetDuNarratif, presetDuNarratif, type ResolveurDePreset } from './monde/resolveursDuNarratif';
import type { Scene } from './monde/scene';
import { t, pluriel } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { capaciteSurLaCompetence } from '../engine/combatFeatures/dispatch';
import { stepDetail, idDansLaSequence } from './rollSeam';
import type { PlayerText, SansMarqueNonAffichable } from '../i18n/playerText';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import {
  campDuJet,
  entreeDeCompte,
  entreeDeGeste,
  entreeDeJalon,
  type Designe,
  type EntreeDuJournal,
  type JalonDeFlux,
  type RaisonDuRefus,
} from '../engine/journal';

/**
 * Adversaire d'une partie — TROIS formes, chacune JOUE une fiche (`tavernGameValue`) :
 *  · `heros` : un compagnon du groupe ;
 *  · `pnj` : un PNJ de la SCÈNE (`ficheDuPnjDeScene`) — `NADJ 14 l.82`, `EDO 09 l.121` ;
 *  · `profil` : un habitué sans entité de scène, au profil standard choisi (`pnjAuProfil`, `LDB 77 l.7`).
 */
export type TavernOpponent =
  | { nature: 'heros'; id: IdDeHeros }
  | { nature: 'pnj'; id: IdDEntiteDeScene }
  | { nature: 'profil'; id: IdDeProfilStandard };

/** État de la modale de jeux de taverne (ouverte quand non-null ; `result` = la clôture de la dernière partie, le jalon
 *  que le journal écrit). */
export interface TavernGamesState {
  result: Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }> | null;
  /** PNJ PROPOSEUR (`SceneEntity.tavernGame`) quand c'est LUI qui ouvre la table : la modale s'ouvre
   *  alors sur SON offre, qui se joue contre lui. Absent : ouverture GÉNÉRIQUE (l'affordance du lieu), où
   *  le joueur choisit tout. */
  npcId?: string;
  /** Le seul jeu de la salle, à sa mise de départ (Effet `openTavernGames`) ; absent : tous. */
  jeu?: Extract<Effect, { type: 'openTavernGames' }>['jeu'];
}

/** Id de la fiche d'un habitué au profil standard (`pnjAuProfil`) : il n'a aucune entité de scène. */
export const HABITUE = 'habitue';

/** Valeur des COÉQUIPIERS figurants d'un jeu d'équipe, posée à l'ouverture depuis `allyProfil`. */
function valeurDesCoequipiers(p: TavernPayload): number {
  if (p.allyValue === undefined) throw new Error(`[taverne] jeu d'équipe « ${p.gameId} » ouvert sans profil de coéquipier (#1882)`);
  return p.allyValue;
}

/** NADJ 54 l.9-11 */
export function tavernGameValue(hero: Combatant, game: TavernGame, cat: Catalogue = catalogueDuProcessus()): number {
  if (game.skill || game.characteristic) return testValue(hero, game, undefined, cat);
  return testValue(hero, { skill: { id: 'pari' } }, undefined, cat);
}

/** L'ACTEUR d'un id de partie, quel que soit son banc : héros (combat ou groupe) ou PNJ de la scène.
 *  SOURCE UNIQUE — sans elle, un site lirait `party` seul et le PNJ à fiche redeviendrait anonyme. */
function tavernActor(get: Get<Jeu>, id: string | undefined): Combatant | undefined {
  if (!id) return undefined;
  return acteurOuPnjDeScene(get(), id, accueilDuGroupe(get()));
}

/**
 * LES PNJ DE LA SCÈNE QUI PROPOSENT UNE PARTIE (`SceneEntity.tavernGame`) — ce que la CARTE décide,
 * lu par la modale pour offrir le troisième mode d'adversaire. Rend l'entité ET sa fiche dérivée :
 * le libellé affiché est celui que rend la projection (`sceneNpc`), jamais un id brut. Un personnage SANS
 * fiche n'a aucune valeur à opposer : il n'est pas proposé (sa faute est dite par `validateScene`, #1882).
 */
export function tavernNpcOffers(
  scene: Scene | null | undefined, presetDe: ResolveurDePreset, resolveTrapping?: TrappingResolver,
  cat: Catalogue = catalogueDuProcessus(),
): { id: string; label: string; gameId: string; stakeBrass?: number }[] {
  return (scene?.entities ?? [])
    .filter((e) => e.kind === 'personnage' && e.tavernGame)
    .flatMap((e) => {
      const fiche = sceneNpc(scene, e.id, presetDe, sourceDeLaGraine, resolveTrapping, cat);
      return fiche ? [{
        id: e.id,
        label: nomDe(fiche),
        gameId: e.tavernGame!.id,
        ...(e.tavernGame!.stakeBrass != null ? { stakeBrass: e.tavernGame!.stakeBrass } : {}),
      }] : [];
    });
}

/** Sujet d'un Test → `TavernOption` (Test de la DONNÉE). PURE. */
function enOption(t: SujetDuJet): TavernOption {
  return {
    test: {
      ...(t.skill ? { skill: t.skill } : {}),
      ...(t.characteristic ? { characteristic: t.characteristic } : {}),
    },
  };
}

/** Sujet du Test d'une séquence de la DONNÉE : sa Compétence, sinon sa Caractéristique. PURE. */
function testDeSequence(test: Pick<FlowTest, 'skill' | 'characteristic'>): TestDesigne {
  return designeGaranti(test, 'séquence de taverne');
}

/** Déclaration du Test (Compétence ou Caractéristique) d'un jeu — MÊME repli que `tavernGameValue` (Pari si rien
 *  d'indiqué), réutilisée par les mints (`req.test`, qui calculent eux-mêmes la valeur par acteur). */
function tavernTestSpec(game: TavernGame): TestDesigne {
  if (game.skill) return { skill: structuredClone(game.skill) }; // #2097
  if (game.characteristic) return { characteristic: game.characteristic };
  return { skill: { id: 'pari' } };
}

/** Refus d'ouvrir la table : option `jeux-de-taverne` éteinte. Verdict UNIQUE du geste, de l'Effet qui l'ouvre et de
 *  l'écran ; `null` s'il ouvre. */
export function refusDOuvrirLaTaverne(cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return regle('jeux-de-taverne', cat) ? null : { motif: 'regleEteinte', regle: { id: 'jeux-de-taverne' } };
}

/** OUVRE la table. `entityId` = le PNJ qui PROPOSE la partie (son dialogue vient de l'ouvrir) : la
 *  modale s'ouvre sur SON offre. GÉNÉRIQUE — tout PNJ à `tavernGame` en hérite, aucun n'est nommé. `jeu` : le seul jeu
 *  offert (`TavernGamesState.jeu`). */
export function ouvrirLesJeux(get: Get, set: Set, entityId?: string, jeu?: TavernGamesState['jeu']): void {
  if (refuseSi(get, set, () => refusDOuvrirLaTaverne(get().catalogue))) return;
  set({ tavernGames: { result: null, ...(entityId ? { npcId: entityId } : {}), ...(jeu ? { jeu: structuredClone(jeu) } : {}) } }); // #2097
}

/** Id de la définition de séquence des jeux de taverne (donnée : écrit dans les saves). */
export const TAVERN_SEQUENCE = 'tavern';

declare module './sequenceContract' {
  interface SequenceFamilies {
    [TAVERN_SEQUENCE]: TavernPayload;
  }
}

/** Kind de l'étape-jet d'une manche (bande OU mono) — UNIQUE depuis #1279 S1. */
export const TAVERN_ROUND_KIND = 'taverneRound';

/**
 * UNE PARTIE EST-ELLE EN COURS ? — lecture de l'UI, qui masque le formulaire de réglage tant que la
 * partie n'est pas dénouée (#370 point 4).
 *
 * Le signal est la SÉQUENCE elle-même, jamais le `kind` d'une étape : les onze jeux du chapitre
 * surfacent onze familles d'étapes (choix d'option, annonce de camp, effacement de marques, lancer de
 * volée, tour de pot, Résistance à l'alcool…), et un prédicat qui n'en connaissait qu'UNE laissait le
 * bouton « Jouer » vivant sur les cinq sixièmes du catalogue (mesuré : 4 jeux sondés sur 6).
 * `state.sequence` est vrai de la première manche au dénouement, quelle que soit l'étape surfacée —
 * c'est le seul signal qui ne se périme pas quand une famille de manche s'ajoute.
 */
export function tavernPartieEnCours(s: { sequence: { definition: string } | null }): boolean {
  return s.sequence?.definition === TAVERN_SEQUENCE;
}

/** La séquence `s` relue d'une sauvegarde : l'élan des camps sans fiche d'une partie de taverne passe par la porte. */
export function sequenceRelue<S extends { definition: string; chargeUtile: unknown } | null>(s: S): S {
  if (s?.definition !== TAVERN_SEQUENCE) return s;
  const charge = s.chargeUtile as TavernPayload;
  if (!charge.advantage) return s;
  const advantage = { joueur: elanLu(charge.advantage.joueur), adversaire: elanLu(charge.advantage.adversaire) };
  return { ...s, chargeUtile: { ...charge, advantage } };
}

/** CHARGE UTILE d'une partie jouée par le socle — la table, l'adversaire, la mise. */
export interface TavernPayload {
  gameId: string;
  challengerId: string;
  opponentValue: number;
  opponentName: PlayerText;
  opponentId?: string;
  stakeBrass: number;
  /** Scores de la manche close et, à DR égal, ce que le départage a lu de chaque camp (lus par le dénouement d'une
   *  partie à manche unique). */
  last?: { dr: Record<CampDeTaverne, number>; departage?: { mien: number; sien: number } };
  /** JEU D'ÉQUIPE : les rangées de chaque camp (héros ET figurants), par id de rangée. */
  teams?: Record<CampDeTaverne, string[]>;
  /** JEU D'ÉQUIPE : option de Test retenue par chaque héros pour la manche EN COURS (clé d'option). */
  choices?: Record<string, number>;
  /** JEU D'ÉQUIPE : valeur de Test des COÉQUIPIERS figurants du groupe (`allyProfil`), distincte de
   *  celle du camp d'en face (`opponentValue`). Absente hors jeu d'équipe. */
  allyValue?: number;
  /** L'AVANTAGE des camps dont aucune fiche ne suit la séquence (figurants d'équipe, NADJ 65 l.9 ; habitué ou
   *  PNJ de scène, NADJ 57 l.7) — les héros portent le leur sur leur fiche (ops de manche). */
  advantage?: Record<CampDeTaverne, Elan>;
  /** TORCHON : l'ORDRE de passage des lanceurs (un tour = un lanceur, NADJ 64 l.7), figé à l'ouverture. */
  throwers?: { id: string; label: SansMarqueNonAffichable; camp: CampDeTaverne; value?: number }[];
  /** MISE : les joueurs assis à la table, dans l'ORDRE du tour (Al-zahr NADJ 55 l.7). */
  seats?: TavernSeat[];
  /** MISE : joueurs SORTIS de la manche en cours (éliminés ou ayant abandonné) — ils ne roulent plus. */
  out?: string[];
  /** MISE : le pot en jeu (sous de cuivre). */
  pot?: number;
  /** MISE : ce que CHAQUE joueur a mis dans le pot COURANT (sous) — ce qui lui revient si la partie
   *  s'interrompt avant qu'un vainqueur ne le rafle. Somme = `pot`, par construction, à un jeu de pot ; hors de lui,
   *  posé à la première égalité remisée (`miseEngagee`). */
  mises?: Record<string, number>;
  /** MISE : le nombre CIBLE en cours ; `null`/absent = la manche est à ouvrir (mises + cible). */
  target?: number | null;
  /** MISE : rang de la manche (1-based) et index du joueur DONT C'EST LE TOUR. */
  manche?: number;
  seat?: number;
  /** MISE : solde de chaque joueur depuis le début de la partie (sous, signé) ; ceux des héros passent à leur bourse au
   *  dénouement. */
  net?: Record<string, number>;
  /** MISE : manches remportées par joueur. */
  gains?: Record<string, number>;
  /** VOLÉE : le passage en cours — qui lance, son rang de lancer, sa réserve, sa ligne, la manche. */
  volley?: TavernVolleyState;
  /** CAMPS ASYMÉTRIQUES : l'id du camp que mène le CHALLENGER (Alvatafl NADJ 56 l.7) ; absent = le camp
   *  reste à annoncer. */
  side?: string;
  /** TEST COMBINÉ : marques, échecs de seconde lecture, effacements, rang du tour (Cerevis NADJ 61 l.9). */
  combined?: TavernCombinedState;
  /** Fiche de l'habitué sans entité de scène (`pnjAuProfil`), tenue tant que la partie peut l'éprouver (Test combiné, attrition, échec) ; un PNJ de scène garde la
   *  sienne au registre (`garderLesFichesDesPnj`). */
  ficheAdverseDeLaPartie?: Combatant;
  /** Les jets adverses relancés de la manche `manche`, par camp de leur jeteur (`relancerLAdverse`). CRB 021 l.97 */
  relances?: { manche: number; jets: Partial<Record<CampDeTaverne, TestResult>> };
  /** SPÉCIAUX de chaque siège à fiche, par id de fiche, figés à l'ouverture (`specialsApplicables`,
   *  NADJ 60 l.19). Un siège absent n'en a aucun. */
  specials?: Record<string, TavernSpecial[]>;
  /** La partie se joue AUX POINTS (`SequenceVolleyRules.auxPoints`) ; absent, la formule reste à choisir. NADJ 59 l.7 */
  auxPoints?: boolean;
}

/** Id de la fiche du vis-à-vis : son id de banc, ou celui que `pnjAuProfil` donne à l'habitué. */
function idAdverse(p: TavernPayload): string {
  return p.opponentId ?? HABITUE;
}

/** La Difficulté d'un Test du jeu POUR CE SIÈGE — ses seuls Spéciaux (NADJ 60 l.19). */
function difficulteDuSiege(p: TavernPayload, base: Difficulty, siege: string): Difficulty {
  return difficulteDuJoueur(base, p.specials?.[siege] ?? []);
}

/** Clés de camp de l'accumulateur du socle — le challenger et son vis-à-vis. */
const CAMP_PLAYER = 'joueur' satisfies CampDeTaverne;
const CAMP_OPPONENT = 'adversaire' satisfies CampDeTaverne;
const CAMPS_DE_TAVERNE = [CAMP_PLAYER, CAMP_OPPONENT] as const;
/** Issue d'un ABANDON du challenger (`SequenceDef.abandon`) : une défaite, qui se dit comme telle. */
const TAVERN_ABANDON = 'abandon';

/** Kind de l'étape de CHOIX d'option de Test (Middenball NADJ 65 l.9) — une par héros surfacé. */
const TAVERN_CHOICE_KIND = 'taverneOption';

/** Kind de l'étape où le porteur d'un double relance ou garde le jet adverse. CRB 021 l.97 */
const TAVERN_REROLL_KIND = 'taverneRelanceAdverse';

/** NADJ 61 l.9 et NADJ 64 l.7 */
const TAVERN_DRINK_KIND = 'taverneBoisson';

/**
 * PARAMÈTRES DE SÉQUENCE d'un jeu — TOUS lus de son entrée de données : aucune valeur de règle n'est
 * écrite ici, aucun `si` par id de jeu. Un jeu N+1 à mécanismes connus n'est qu'une entrée de plus.
 */
export function tavernParams(jeu: TavernGame, joueurs = 0): SequenceParams {
  const game = structuredClone(jeu); // #2097
  // BORNE : les familles dont la manche n'est QU'UN lancer (pot, volée) déclarent l'unité de la leur
  // — la borne effective en découle, et reste sous le plafond absolu du contrat.
  const pot = game.pot;
  const manches = joueurs * (pot?.manchesPerPlayer ?? 1);
  const bornePot = pot?.roundsPerManche && manches > 0 ? manches * pot.roundsPerManche : 0;
  // Une volée se joue à DEUX passages (le challenger et son vis-à-vis) — l'effectif de la table est
  // celui du jeu de pot, pas le sien.
  const borneVolee = game.volley ? sequenceVolleyRounds(game.volley, 2) : 0;
  // Un tour combiné peut ouvrir un choix d'effacement et le Test du tour, chacun suivi d'une échéance par camp.
  const borneCombinee = game.combined ? nombreDeToursCombines(game.combined) * 2 * (1 + CAMPS_DE_TAVERNE.length) : 0;
  const borne = bornePot || borneVolee || borneCombinee;
  return {
    ...(borne > 0 ? { maxRounds: borne } : {}),
    ...(game.drCible != null ? { target: game.drCible } : {}),
    ...(game.drCap != null ? { drCap: game.drCap } : {}),
    ...(game.tieBreak ? { tieBreak: game.tieBreak } : {}),
    ...(game.drBonus ? { drBonus: game.drBonus } : {}),
    ...(game.roundOps ? { rounds: game.roundOps, source: { kind: 'jeuDeTaverne' as const, id: game.id } } : {}),
    ...(game.avantage ? { avantage: true } : {}),
    ...(game.phases ? { phases: game.phases } : {}),
    ...(game.scoreThreshold != null ? { scoreThreshold: game.scoreThreshold } : {}),
    ...(game.table ? { table: game.table } : {}),
    ...(game.campScore ? { score: { [CAMP_PLAYER]: game.campScore, [CAMP_OPPONENT]: game.campScore } } : {}),
    ...(game.pot ? { pot: game.pot } : {}),
    ...(game.volley ? { volley: game.volley } : {}),
    ...(game.sides ? { sides: game.sides } : {}),
    ...(game.combined ? { combined: game.combined } : {}),
    ...(game.throwerPenalty ? { throwerPenalty: game.throwerPenalty } : {}),
  };
}

/**
 * LES JOUEURS assis à une table de jeu de MISE (Al-zahr NADJ 55 l.7), dans l'ordre du tour : le challenger,
 * son vis-à-vis (compagnon OU habitué de la salle), puis les habitués qui complètent la table. Le
 * NOMBRE de joueurs est une grandeur de TABLE (la source décrit un cercle sans en fixer l'effectif) :
 * il est fourni par l'appelant, éditable à la modale, jamais figé au code.
 */
function potSeats(challenger: Combatant, opponentHero: Combatant | undefined, opponentName: PlayerText, joueurs: number): TavernSeat[] {
  const seats: TavernSeat[] = [{ id: challenger.id, label: nomDe(challenger), hero: true }];
  if (opponentHero) seats.push({ id: opponentHero.id, label: nomDe(opponentHero), hero: true });
  else seats.push({ id: 'habitue-1', label: opponentName, hero: false });
  for (let i = seats.length; i < Math.max(2, joueurs); i++) {
    seats.push({ id: `habitue-${i}`, label: t('tavern.potHabitue', { rang: i }), hero: false });
  }
  return seats;
}

/** La plus petite mise d'une partie : un sou au jeu dont la mise fait la règle (le pot, l'égalité qui se remise), sinon
 *  aucune. NADJ 55 l.7, NADJ 68 l.7 ; TAV 24 l.7 */
const miseMinimale = (game: TavernGame): number => (game.pot || game.tieBreak === 'remise' ? 1 : 0);

/** Réglage d'une partie : le jeu, le vis-à-vis du challenger, la mise unitaire (sous de cuivre),
 *  le coéquipier d'un jeu d'équipe, l'effectif d'une table de pot. */
export interface ReglageDePartie {
  gameId: IdDeJeuDeTaverne; opponent: TavernOpponent; stakeBrass?: number; allyProfil?: IdDeProfilStandard; tablePlayers?: number;
}

/** Partie prête à jouer : ses acteurs résolus et sa mise plafonnée à la bourse des héros qui la jouent. */
interface PartiePrete {
  game: TavernGame; challenger: Combatant; opponentActor: Combatant; allie: Combatant | undefined; stakeBrass: number;
}

/** Pourquoi le vis-à-vis de nature `nature` n'est pas offert pour `gameId` au challenger : un jeu d'ÉQUIPE
 *  oppose la salle au groupe entier, aucun compagnon d'en face, aucun PNJ de la scène qui joue ; `null` s'il
 *  l'est. Lu par `preparerLaPartie` et par le choix d'adversaire de la modale. Un PNJ `designe` (le geste)
 *  se juge à sa présence dans la scène (`adversaireAbsent`), pas aux offres de la salle. */
export function refusDAdversaire(s: Jeu, gameId: string, challengerId: string, nature: TavernOpponent['nature'], designe?: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (nature === 'profil') return null;
  if (findTavernGameById(gameId, cat)?.team) return { motif: 'equipeContreLaSalle' };
  if (nature === 'heros') return s.party.some((h) => !h.dead && h.id !== challengerId) ? null : { motif: 'aucunCompagnon' };
  if (designe !== undefined) return null;
  return tavernNpcOffers(s.scene, presetDuNarratif(s.campaignNarratif), objetDuNarratif(s.campaignNarratif, cat), cat).length ? null : { motif: 'personneDansLaSalle' };
}

/**
 * Résout le réglage de la partie que le héros `heroId` défie, ou dit pourquoi elle ne s'ouvre pas : séquence déjà active, jeu inconnu ou que la salle n'offre pas (`TavernGamesState.jeu`), challenger absent, coéquipier d'un jeu
 * d'équipe, genre de vis-à-vis non offert (`refusDAdversaire`), vis-à-vis absent, profil de coéquipier inconnu, mise absente d'un jeu qui en exige une. SOURCE
 * UNIQUE de `refusDeJouer` et de `jouerALaTaverne`.
 */
function preparerLaPartie(s: Jeu, heroId: string, opts: ReglageDePartie, cat: Catalogue): PartiePrete | { refus: RaisonDuRefus } {
  // RÉ-ENTRÉE REFUSÉE : `startSequence` ÉCRASE `state.sequence` — une partie en cours disparaîtrait
  // sans verdict, sa mise engagée perdue.
  if (s.sequence) return { refus: { motif: 'partieDejaEnCours' } };
  const game = findTavernGameById(opts.gameId, cat);
  if (!game) return { refus: { motif: 'jeuInconnu', id: opts.gameId } };
  const seul = s.tavernGames?.jeu;
  if (seul && seul.id !== game.id) return { refus: { motif: 'offreAbsente', action: dataLabel(game.label) } };
  const challenger = s.party.find((h) => h.id === heroId);
  if (!challenger) return { refus: { motif: 'challengerAbsent', jeu: { id: game.id } } };
  if (!peutTenter(challenger, undefined, cat)) return { refus: refusNePeutTenter(challenger, { action: dataLabel(game.label) }) };
  const opp = opts.opponent;
  const refusDuVisAVis = refusDAdversaire(s, game.id, challenger.id, opp.nature, opp.id, cat);
  if (refusDuVisAVis) return { refus: refusDuVisAVis };
  const opponentActor = opp.nature === 'heros' ? s.party.find((h) => h.id === opp.id && h.id !== challenger.id)
    : opp.nature === 'pnj' ? ficheDuPnjDeScene(s, opp.id, accueilDuGroupe(s))
      : pnjAuProfil(opp.id, HABITUE, cat);
  if (!!game.team !== (opts.allyProfil !== undefined)) {
    return { refus: { motif: game.team ? 'equipeSansCoequipier' : 'coequipierHorsEquipe', jeu: { id: game.id } } };
  }
  const allie = opts.allyProfil === undefined ? undefined : pnjAuProfil(opts.allyProfil, HABITUE, cat);
  if (!opponentActor) return { refus: { motif: 'adversaireAbsent', jeu: { id: game.id } } };
  if (!peutTenter(opponentActor, undefined, cat)) return { refus: refusNePeutTenter(opponentActor, { action: dataLabel(game.label) }) };
  if (opts.allyProfil !== undefined && !allie) return { refus: { motif: 'coequipierSansProfil', jeu: { id: game.id }, profil: { id: opts.allyProfil } } };
  // TAV 24 l.7 ; « on ne mise que ce qu'on a » (arbitrage en tête du bloc AL-ZAHR).
  const miseurs = [challenger, ...(opp.nature === 'heros' ? [opponentActor] : [])];
  const stakeBrass = Math.min(Math.max(0, Math.floor(opts.stakeBrass ?? 0)), ...miseurs.map((h) => toBrass(bourseOf(h))));
  if (stakeBrass < miseMinimale(game)) {
    return { refus: { motif: 'potSansMise', qui: nomDe(miseurs.find((h) => toBrass(bourseOf(h)) <= 0) ?? challenger) } };
  }
  return { game, challenger, opponentActor, allie, stakeBrass };
}

/** Pourquoi la partie réglée par `opts`, que défie `heroId`, ne s'ouvre pas, ou `null` — verdict UNIQUE de `jouerALaTaverne`
 *  et de la modale (`preparerLaPartie`). */
export function refusDeJouer(s: Jeu, heroId: string, opts: ReglageDePartie, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const p = preparerLaPartie(s, heroId, opts, cat);
  return 'refus' in p ? p.refus : null;
}

/**
 * Joue une partie : instancie le socle de séquence, qui ouvre la 1ʳᵉ manche. `stakeBrass` est la
 * MISE UNITAIRE, plafonnée à la bourse des héros qui jouent (`preparerLaPartie`) ; refusée, la partie
 * le DIT (`refusDeJouer`).
 */
export function jouerALaTaverne(get: Get, set: Set, heroId: string, opts: ReglageDePartie): void {
  const s = get();
  const cat = s.catalogue;
  const p = preparerLaPartie(s, heroId, opts, cat);
  if ('refus' in p) { refuserGeste(get, set, p.refus); return; }
  const { game, challenger, opponentActor, allie, stakeBrass } = p;
  const opp = opts.opponent;
  const opponentValue = tavernGameValue(opponentActor, game, cat);
  const opponentName = nomDe(opponentActor);
  // L'habitué n'a aucun banc (`tavernActor`) : ses lectures passent par `opponentValue`.
  const opponentId = opp.nature === 'profil' ? undefined : opponentActor.id;

  const seats = miseMinimale(game) ? potSeats(challenger, opp.nature === 'heros' ? opponentActor : undefined, opponentName, game.pot ? opts.tablePlayers ?? 2 : 2) : [];
  // LES SIÈGES À FICHE : le challenger, son vis-à-vis, et les héros d'un jeu d'équipe.
  const specials = Object.fromEntries(
    [challenger, opponentActor, ...(game.team ? equipiers(get) : [])]
      .map((a) => [a.id, structuredClone(specialsApplicables(game, a, cat))] as const) // #2097
      .filter(([, liste]) => liste.length > 0),
  );

  startSequence<TavernPayload>(get, set, {
    definition: TAVERN_SEQUENCE,
    parametres: tavernParams(game, seats.length),
    chargeUtile: {
      gameId: game.id, challengerId: challenger.id, opponentValue, opponentName,
      ...(opponentId ? { opponentId } : {}), stakeBrass,
      ...((game.combined || game.roundOps?.attrition || game.roundOps?.echec) && opp.nature === 'profil' ? { ficheAdverseDeLaPartie: opponentActor } : {}),
      ...(allie ? { allyValue: tavernGameValue(allie, game, cat) } : {}),
      ...(Object.keys(specials).length ? { specials } : {}),
      ...(seats.length ? { seats } : {}),
      ...(game.pot ? { manche: 1, pot: 0, target: null } : {}),
    },
  });
}

/**
 * DÉCLARATION de la SECONDE LECTURE d'un jeu à Test COMBINÉ (`NADJ 61 l.9` : « un Test combiné
 * d'**Initiative** et de **Pari Accessible (+20)** ») — ce que la RANGÉE dit d'elle-même : la
 * Compétence/Caractéristique que le MÊME dé tranche aussi, sa valeur et sa cible. C'est la SEULE
 * source de la seconde ligne affichée ; le compte des échecs, lui, reste au réducteur de clôture
 * (`combinedClose`), qui lit la même lecture (`TestResult.secondeLecture`). Absente quand le jeu ne
 * déclare aucun Test combiné.
 */
function combinedSecondRead(game: TavernGame, acteur: Combatant | undefined, difficulty: Difficulty, nue: number, cat: Catalogue): CascadeSecondRead | undefined {
  const regles = game.combined;
  if (!regles) return undefined;
  const test = testDeSequence(regles.second);
  return acteur ? secondeLecture({ actor: acteur, teste: test, difficulty }, cat) : {
    label: libelleDuTeste(test, cat), teste: test, base: nue, ...effectiveTarget(undefined, test, difficulty, nue, cat), difficulty,
  };
}

/** Une manche de `game` est-elle un Test opposé d'un camp contre l'autre ? NADJ 54 l.11 */
const seJoueEnOpposition = (game: TavernGame): boolean => !game.roundShape && !game.combined;

/** RANGÉE d'un camp HÉROS dans une bande de manche — patron `coureurs.rangeeDeCourse` : ligne montée
 *  par le monteur canonique (`rollStep`), surfaçage SEAT-AGNOSTIQUE (`surfaceRow`) pour que le héros
 *  d'un AUTRE siège garde son jet À JOUER. Le porteur qu'aucun siège ne tient (ou toute rangée en
 *  cadence Auto/Rapide) naît TÉMOIN, son jet déjà roulé. */
function tavernRow(get: Get, p: TavernPayload, h: Combatant, game: TavernGame, choix?: number): BatchParticipant {
  const cat = get().catalogue;
  // L'OPTION retenue porte le Test ET sa Difficulté (Alvatafl NADJ 56 l.7, Cerevis NADJ 61 l.9 : « Pari Accessible
  // (+20) ») ; sans option déclarée, le repli est celui du jeu rapide (Intermédiaire, NADJ 54 l.11).
  const opt = optionOf(game, choix);
  const test = testDeSequence(opt.test);
  const difficulty = difficulteDuSiege(p, difficulteDeBase(game, choix), h.id);
  const second = combinedSecondRead(game, h, difficulty, 0, cat);
  const porteur = porteurDAvantage(get, p, h, h.id === p.challengerId ? CAMP_PLAYER : CAMP_OPPONENT);
  const surLaCible = avantageSurLaCible(opt, porteur, cat);
  const enJeu = game.cartes ? { contexte: 'jeuDeCartes' as const } : game.esprit ? { contexte: 'jeuDEsprit' as const } : seJoueEnOpposition(game) ? { contexte: 'oppose' as const } : {};
  return surfaceRow(get, h.id, {
    id: h.id,
    label: testSkillLabel(test, cat) ?? game.label,
    teste: test,
    difficulty,
    result: null,
    interactive: true,
    ...rollStep({ actor: h, test: { ...test, ...enJeu }, difficulty, ...(surLaCible.length ? { surLaCible } : {}), ...sourcesDuCamp(opt, porteur, cat) }, cat),
    ...enJeu,
    ...(second ? { second } : {}),
  });
}

// Jeux d'équipe (Middenball) — NADJ 65 l.7-9 ; #1279

/** UNE OPTION de Test d'une manche (celle que l'entrée déclare, ou le repli du jeu). */
type TavernOption = { test: Pick<FlowTest, 'skill' | 'characteristic' | 'difficulty'>; combatTest?: boolean };

/** Le porteur `p` est-il un combattant, plutôt que l'élan d'un camp ? */
const estCombattant = (p: Combatant | Elan): p is Combatant => typeof p === 'object';

/**
 * L'AVANTAGE d'un camp, en ligne NOMMÉE sur la cible (`LDB 14 l.213`, NADJ 57 l.7, NADJ 65 l.9). Deux
 * garde-fous, tous deux DÉCLARÉS :
 *  · l'option dit si son Test est un Test de Combat (`combatTest`) — Bagarre oui, Athlétisme non ;
 *  · la ligne est celle du moteur (`advantageModLine`), jamais un `×10` réécrit ici.
 * Le porteur est un Combatant (héros) OU l'élan d'un camp (figurant, qui n'en a pas).
 */
function avantageSurLaCible(opt: TavernOption, porteur: Combatant | Elan, cat: Catalogue): ModLine[] {
  if (!opt.combatTest) return [];
  const ligne = advantageModLine(estCombattant(porteur) ? porteur : { advantage: porteur }, cat);
  return ligne ? [ligne] : [];
}

/** Le Momentum d'un camp sans fiche à un Test de Corps à corps : une source d'Avantage que porte la cible, le porteur
 *  à fiche comptant le sien à la porte des jets (`avantageDuTest`). CRB 037 l.13 */
const momentumDuCamp = (opt: TavernOption, porteur: Combatant | Elan, cat: Catalogue): LigneDeSource | null =>
  (!estCombattant(porteur) && estAuCorpsACorps(opt) && regleDElanJoue('momentumAuCorpsACorps', cat) && elanDe({ advantage: porteur }) > 0
    ? { label: t('ecran.jet.elanDuCamp'), famille: 'jet', ref: refDeRegle('avantage'), sens: 'avantage', cause: 'regles/avantage' }
    : null);

/** Les sources de la cible d'un Test de `porteur` (`momentumDuCamp`), à étaler dans la ligne du jet. */
const sourcesDuCamp = (opt: TavernOption, porteur: Combatant | Elan, cat: Catalogue): { sources?: readonly LigneDeSource[] } => {
  const momentum = momentumDuCamp(opt, porteur, cat);
  return momentum ? { sources: [momentum] } : {};
};

/** RANGÉE d'un FIGURANT : témoin AUTO (aucun siège ne le tient), son jet déjà roulé — patron des
 *  rangées témoins de la bande (`coureurs.rangeeDeCourse`). Aucun Combatant : sa valeur est celle que
 *  la table lui donne, montée par le monteur CANONIQUE en valeur ÉTRANGÈRE (ce n'est pas un Niveau de
 *  Compétence de fiche) — la Difficulté de l'option et l'Avantage DE SON CAMP entrent dans la cible
 *  comme pour un héros (l'Avantage est gagné par l'ÉQUIPE, l.119, pas par ses seuls héros). */
function figurantRow(get: Get, id: string, label: string, valeur: number, opt: TavernOption, avantage: Elan): BatchParticipant {
  const cat = get().catalogue;
  const surLaCible = avantageSurLaCible(opt, avantage, cat);
  // LDB 12 l.166
  const difficulty = opt.test.difficulty ?? TAVERN_TEST_DIFFICULTY;
  return surfaceRow(get, undefined, {
    id, label, difficulty, result: null, interactive: false,
    teste: testDeSequence(opt.test),
    ...rollStep({ valeur, valeurEtrangere: true, difficulty, ...(surLaCible.length ? { surLaCible } : {}), ...sourcesDuCamp(opt, avantage, cat) }, cat),
  });
}

/** L'option de Test retenue pour un héros : son CHOIX s'il en a fait un, sinon la PREMIÈRE option que
 *  l'entrée déclare — c'est ce que jouent les porteurs qu'aucun siège ne tient, et les figurants. */
function optionOf(game: TavernGame, choix: number | undefined): TavernOption {
  const options = game.options ?? [];
  return options[choix ?? 0] ?? { ...enOption(tavernTestSpec(game)), ...(game.avantage ? { combatTest: true } : {}) };
}

/** Le PORTEUR de l'Avantage d'un siège : sa fiche quand la séquence la suit (`actorIn`), sinon le
 *  point que son camp porte (`TavernPayload.advantage`) — un PNJ de scène (`ficheDuPnjDeScene`) ou un habitué
 *  n'a pas de fiche suivie. */
function porteurDAvantage(get: Get, p: TavernPayload, h: Combatant | undefined, camp: CampDeTaverne): Combatant | Elan {
  return h && actorIn(get(), h.id) ? h : (p.advantage?.[camp] ?? ELAN_NUL);
}

/**
 * FABRIQUE du tour de CHOIX d'option d'une manche ORDINAIRE (Alvatafl NADJ 56 l.7) : une étape par porteur
 * TENU par un siège ; personne ne lance avant que chacun n'ait dit ce qu'il tente (« déclaration
 * avant jets »). Aucun siège : la politique déclarée s'applique (la PREMIÈRE option, patron
 * `optionOf`) et aucune fenêtre ne s'ouvre.
 */
function tavernOptionRound(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const porteurs = [p.challengerId, ...(p.opponentId ? [p.opponentId] : [])]
    .map((id) => actorIn(get(), id))
    .filter((h): h is Combatant => !!h && surfaceDuChoix(get, h.id));
  if (!porteurs.length) return undefined;
  const steps = porteurs.map((h) => choiceStep({
    id: `${TAVERN_CHOICE_KIND}-${seq.manche}-${h.id}`,
    kind: TAVERN_CHOICE_KIND,
    label: t('tavern.optionChoix', { who: nomDe(h) }),
    icon: 'navigation/des',
    actorId: h.id,
    options: (game.options ?? []).map((o, i) => ({
      key: String(i),
      label: testSkillLabel(testDeSequence(o.test), get().catalogue) ?? dataLabel(game.label),
      detail: libelleDeDifficulte(difficulteDuSiege(p, o.test.difficulty, h.id), coeurDeLaPartie(get().catalogue)),
    })),
    defaultChoice: '0',
  })).filter((s): s is BuiltCascadeStep => !!s);
  if (!steps.length) return undefined;
  return { title: stepDetail(dataLabel(game.label), t('tavern.optionTitre')), icon: 'navigation/des', steps };
}

/** La charge SANS le choix d'option retenu : le tour suivant le REDEMANDE (« à chaque tour, faites
 *  un Test d'Intelligence OU de Savoir », NADJ 56 l.7) — une option ne se choisit pas une fois pour toutes. */
function sansChoix(p: TavernPayload): TavernPayload {
  const copie: TavernPayload = { ...p };
  delete copie.choices;
  return copie;
}

/** Héros du groupe qui jouent la partie (vivants, dans la rencontre). */
function equipiers(get: Get): Combatant[] {
  return get().party.filter((h) => !h.dead && !h.outOfRencontre);
}

/** RANGÉE d'un héros d'équipe, sur l'option qu'il a RETENUE (Test et Difficulté de cette option) —
 *  son Avantage propre entre dans la cible quand ce Test est un Test de Combat. */
function equipierRow(get: Get, p: TavernPayload, h: Combatant, game: TavernGame, choix: number | undefined): BatchParticipant {
  const cat = get().catalogue;
  const opt = optionOf(game, choix);
  const test = testDeSequence(opt.test);
  const surLaCible = avantageSurLaCible(opt, h, cat);
  const difficulty = difficulteDuSiege(p, difficulteDeBase(game, choix), h.id);
  return surfaceRow(get, h.id, {
    id: h.id,
    label: testSkillLabel(test, cat) ?? game.label,
    teste: test,
    difficulty,
    result: null,
    interactive: true,
    ...rollStep({ actor: h, test, difficulty, ...(surLaCible.length ? { surLaCible } : {}) }, cat),
  });
}

/** LA BANDE d'un tour d'équipe : les héros (rangées à jouer), puis les figurants des DEUX camps
 *  (témoins auto) — l'effectif de chaque camp est complété à `team.size` (NADJ 65 l.9). Les camps sont
 *  mémorisés PAR ID DE RANGÉE dans la charge utile : la clôture somme sur eux. */
function equipeBande(get: Get, seq: SequenceState<TavernPayload>): { band: BuiltCascadeStep; teams: Record<CampDeTaverne, string[]> } | undefined {
  const cat = get().catalogue;
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, cat);
  if (game?.roundShape !== 'team' || !game.team) return undefined;
  const heros = equipiers(get);
  if (!heros.length) return undefined;
  const rows: BatchParticipant[] = heros.map((h) => equipierRow(get, p, h, game, p.choices?.[h.id]));
  const optionDuFigurant = optionOf(game, 0);
  const optFigurant = { ...optionDuFigurant, test: { ...optionDuFigurant.test, difficulty: difficulteDeBase(game, 0) } };
  const mien = [...heros.map((h) => h.id)];
  const sien: string[] = [];
  // Les coéquipiers du groupe ont LEUR valeur (`allyValue`), distincte de celle du camp d'en face :
  // sans elle, vos figurants joueraient sur la valeur de l'ADVERSAIRE.
  for (let i = heros.length; i < game.team.size; i++) {
    const id = `figurant-p-${seq.manche}-${i}`;
    rows.push(figurantRow(get, id, t('tavern.equipier', { rang: i + 1 }), valeurDesCoequipiers(p), optFigurant, p.advantage?.joueur ?? ELAN_NUL));
    mien.push(id);
  }
  for (let i = 0; i < game.team.size; i++) {
    const id = `figurant-o-${seq.manche}-${i}`;
    rows.push(figurantRow(get, id, `${p.opponentName} ${i + 1}`, p.opponentValue, optFigurant, p.advantage?.adversaire ?? ELAN_NUL));
    sien.push(id);
  }
  const ph = sequencePhaseOf(seq.parametres, seq.manche);
  const band = bandStep({
    id: idDansLaSequence(get, TAVERN_ROUND_KIND), // id = ADRESSE ; la MANCHE voyage sur `meta.round` (#1852)
    kind: TAVERN_ROUND_KIND,
    icon: 'navigation/des',
    label: stepDetail(dataLabel(game.label), t('step.tavernMiTemps', { n: ph.roundInPhase, phase: ph.phase })),
    stake: enjeuDeLaPartie(game, p, cat),
    meta: { gameId: game.id, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round: seq.manche },
  }, rows);
  return band ? { band, teams: { joueur: mien, adversaire: sien } } : undefined;
}

/* ── LE TORCHON TREMPÉ (NADJ 64 l.5-7) ──────────────────────────────────────────────────────
 * « Il fait intervenir deux équipes de 12 personnes, placées en deux cercles de 11 joueurs qui dansent
 * main dans la main autour d'un membre de l'équipe adverse » (NADJ 64 l.5) — d'où `team.size` 12 et
 * `dancers` 11, tous deux en donnée. « lorsque vous balancez le torchon, faites un Test opposé
 * Projectiles (Lancer) / Esquive d'un joueur choisi aléatoirement parmi les 11 danseurs » (NADJ 64 l.7).
 *
 * UN TOUR = UN LANCEUR, et « le jeu se termine lorsque tous les joueurs ont lancé la serviette »
 * (NADJ 64 l.7) : la borne de la séquence EST l'effectif des deux camps. L'ORDRE de passage n'est pas dit
 * par la source ; il est ici l'ordre des camps en alternance — et c'est sans conséquence mesurable :
 * chaque lancer est indépendant (cible tirée au sort, points additifs, un lancer par personne), donc
 * aucune décision de jeu n'en dépend. Seuls les lancers des HÉROS ouvrent une fenêtre ; les lancers de
 * figurants se résolvent sans en montrer aucune. */

/** L'ORDRE de passage, figé à l'ouverture : les héros et les figurants de votre camp, puis ceux d'en
 *  face, en ALTERNANCE (NADJ 64 l.5 : deux équipes qui se font face). */
function torchonThrowers(get: Get, p: TavernPayload, game: TavernGame): TavernPayload['throwers'] {
  const taille = game.team?.size ?? 1;
  const heros = equipiers(get);
  const mien: NonNullable<TavernPayload['throwers']> = heros.map((h) => ({ id: h.id, label: nomDe(h), camp: 'joueur' as const }));
  for (let i = heros.length; i < taille; i++) {
    mien.push({ id: `figurant-p-${i}`, label: t('tavern.equipier', { rang: i + 1 }), camp: 'joueur', value: valeurDesCoequipiers(p) });
  }
  const sien: NonNullable<TavernPayload['throwers']> = [];
  for (let i = 0; i < taille; i++) {
    sien.push({ id: `figurant-o-${i}`, label: `${p.opponentName} ${i + 1}`, camp: 'adversaire', value: p.opponentValue });
  }
  const ordre: NonNullable<TavernPayload['throwers']> = [];
  for (let i = 0; i < taille; i++) {
    if (mien[i]) ordre.push(mien[i]);
    if (sien[i]) ordre.push(sien[i]);
  }
  return ordre;
}

/** FABRIQUE d'un tour de Torchon : le dé du DANSEUR visé dans le cercle d'en face (NADJ 64 l.7), puis le
 *  lanceur du rang et ce danseur dans la MÊME bande, le danseur en témoin (son Esquive est roulée côté
 *  monde). La comparaison est faite à la clôture, comme toute bande. */
function torchonRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const cat = get().catalogue;
  const game = findTavernGameById(seq.chargeUtile.gameId, cat);
  if (game?.roundShape !== 'thrower' || !game.dancers) return undefined;
  const throwers = seq.chargeUtile.throwers?.length ? seq.chargeUtile.throwers : torchonThrowers(get, seq.chargeUtile, game);
  const lanceur = throwers?.[seq.manche - 1];
  if (!lanceur) return undefined;
  const p: TavernPayload = { ...seq.chargeUtile, throwers };
  const test = tavernTestSpec(game);
  const heros = lanceur.camp === 'joueur' ? get().party.find((h) => h.id === lanceur.id) : undefined;
  const difficulty = difficulteDuSiege(p, difficulteDeBase(game), lanceur.id);
  const lanceurRow: BatchParticipant = heros
    ? {
      id: lanceur.id, label: testSkillLabel(test, cat) ?? game.label, teste: test,
      difficulty, result: null, interactive: true,
      ...rollStep({ actor: heros, test, difficulty }, cat),
    }
    : figurantRow(get, lanceur.id, lanceur.label, lanceur.value ?? p.opponentValue, { test: { ...test, difficulty } }, ELAN_NUL);
  // Un héros qu'aucun siège ne tient reste monté sur SA fiche : seule sa rangée devient témoin. Il ne passe jamais par la
  // porte des figurants, dont la fiche ne suit pas la séquence.
  const rows: BatchParticipant[] = [surfaceRow(get, heros?.id, lanceurRow)];
  // LE DANSEUR du cercle d'en face esquive en témoin, à la valeur du camp. NADJ 64 l.7
  const camp = lanceur.camp === 'joueur' ? p.opponentName : t('tavern.campMien');
  const valeur = lanceur.camp === 'joueur' ? p.opponentValue : valeurDesCoequipiers(p);
  rows.push(figurantRow(get, `danseur-${seq.manche}`, t('tavern.danseur', { camp }), valeur, { test: { skill: { id: 'esquive' } } }, ELAN_NUL));
  const band = bandStep({
    id: idDansLaSequence(get, TAVERN_ROUND_KIND), // id = ADRESSE ; la MANCHE voyage sur `meta.round` (#1852)
    kind: TAVERN_ROUND_KIND,
    icon: 'navigation/des',
    label: stepDetail(dataLabel(game.label), t('step.tavernTorchon', { lanceur: lanceur.label })),
    stake: enjeuDeLaPartie(game, p, cat),
    meta: { gameId: game.id, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round: seq.manche },
  }, rows);
  const vise = dieStep({
    id: `${TAVERN_DANCER_KIND}-${seq.manche}`, kind: TAVERN_DANCER_KIND, icon: 'navigation/des',
    label: t('tavern.danseurVise', { lanceur: lanceur.label, camp }), spec: { n: 1, sides: game.dancers },
    ...(heros ? { actorId: heros.id } : { worldOwner: true }),
  });
  if (!band || !vise) return undefined;
  return {
    title: t('tavern.volleyLancer', { jeu: game.label, n: seq.manche, total: throwers!.length }),
    icon: 'navigation/des',
    steps: [vise, band],
    immediate: !rows.some((r) => r.interactive),
    chargeUtile: p,
  };
}

/** NADJ 64 l.7 */
interface PinteDuLanceur { camp: CampDeTaverne; who: string }

/** Lit les données du lanceur posées par `torchonRate`. */
function lirePinte(meta: CascadeStepMeta | undefined): PinteDuLanceur {
  const camp = meta?.camp;
  if (camp === undefined || meta?.who === undefined)
    throw new Error('[taverneBoisson] étape sans lanceur alors que `torchonRate` le pose (#1906)');
  return { camp, who: meta.who };
}

/** NADJ 61 l.9 et NADJ 64 l.7 */
function sanctionDeTaverneStep(
  seq: SequenceState<TavernPayload>,
  game: TavernGame,
  acteur: Combatant,
  regles: { test: JetFixe; label?: string },
  meta: PinteDuLanceur | undefined,
  cat: Catalogue,
): BuiltCascadeStep | undefined {
  const p = seq.chargeUtile;
  const test = testDeSequence(regles.test);
  return monoStep({
    id: `${TAVERN_DRINK_KIND}-${seq.manche}`,
    kind: TAVERN_DRINK_KIND,
    icon: 'navigation/des',
    label: composeRollLabel(acteur, regles.label ?? game.label, test, cat),
    actor: acteur,
    difficulty: regles.test.difficulty ?? TAVERN_TEST_DIFFICULTY,
    ligne: { test },
    stake: enjeuDeLaPartie(game, p, cat),
    ...(meta ? { meta: { camp: meta.camp, who: meta.who } } : {}),
  }, cat);
}

/** Le verre que la sanction `regles` fait boire à `buveur`, avant son Test. DPG 21 l.127 */
const verreDeLaSanction = (get: Get, buveur: Combatant, regles: Pick<SequenceThrowerPenalty, 'ops' | 'opsSurReussite'>): EntreeDuJournal[] =>
  (estUnVerre(regles.ops) || estUnVerre(regles.opsSurReussite) ? fireBoisson(get, buveur) : []);

/** Les ops `ops` du Test jeté `jet` qu'a passé `acteur` au jeu `gameId`, à l'heure de la partie. */
function effetsDeLaSanction(
  get: Get, set: Set, gameId: string, acteur: Combatant | undefined, ops: SequenceThrowerPenalty['ops'], jet: JetPose | EchecSansJet,
): EntreeDuJournal[] {
  if (!acteur || !ops?.length) return [];
  return jouerDesOps(get, set, acteur, ops, { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, issue: issueDeTest(jet, { requis: 0 }, get().catalogue), source: { kind: 'jeuDeTaverne', id: gameId } });
}

/**
 * LE RATÉ d'un lancer — la SANCTION est DÉCLARÉE (famille 10, `SequenceParams.throwerPenalty`) :
 * le Test imposé, sa Difficulté, ce que l'échec applique au lanceur et ce qu'il coûte à son camp
 * viennent tous de l'entrée du jeu. Torchon l.111 : « vous devez descendre une pinte de bière et
 * faire un Test de **Résistance à l'alcool Intermédiaire (+0)** ». Un HÉROS tenu par un siège reçoit
 * son étape, APPENDÉE à la fenêtre du lancer (patron du choix d'option) ; tout autre lanceur
 * (figurant, héros sans siège) le passe d'office, sans fenêtre. Aucune sanction déclarée : le raté ne
 * coûte rien. Rendu : la trace du dé sans siège, puis le compte de la sanction.
 */
function torchonRate(get: Get, set: Set, rows: readonly BatchParticipant[]): EntreeDuJournal[] {
  const cat = get().catalogue;
  const seq = activeSequence<TavernPayload>(get);
  const p = seq?.chargeUtile;
  const game = p ? findTavernGameById(p.gameId, cat) : undefined;
  const regles = seq?.parametres.throwerPenalty;
  if (!seq || !p || !game || !regles || game.roundShape !== 'thrower') return [];
  const test = testDeSequence(regles.test);
  const difficulty = regles.test.difficulty ?? TAVERN_TEST_DIFFICULTY;
  const lanceur = p.throwers?.[seq.manche - 1];
  const jet = rows.find((r) => r.id === lanceur?.id);
  const danseur = rows.find((r) => r.id.startsWith('danseur-'));
  if (!lanceur || !jet || !danseur || !estJete(jet.result) || !estJete(danseur.result)) return [];
  if (resolveOpposed(asTest(jet.result, jet.base), asTest(danseur.result, danseur.base)).attackerWins) return [];
  const heros = actorIn(get(), lanceur.id);
  const id = `${TAVERN_DRINK_KIND}-${seq.manche}`;
  const verre = heros ? verreDeLaSanction(get, heros, regles) : [];
  const etape = heros && surfaceDuJet(get, heros.id)
    ? sanctionDeTaverneStep(seq, game, heros, regles, { camp: lanceur.camp, who: lanceur.label }, cat)
    : undefined;
  if (etape) {
    pushStep(set, etape, SEQUENCE_PURPOSE);
    return verre;
  }
  // Aucun siège : le Test se joue d'office, monté par le MÊME monteur que partout — sur la FICHE du
  // héros quand il y en a une (chemin acteur, patron `equipierRow`), en valeur de table pour un
  // figurant, dont la fiche ne suit pas la séquence (valeur dérivée à l'ouverture). Jamais un jet forgé à la main.
  const pinte: BatchParticipant = heros
    ? {
      id, label: testSkillLabel(test, cat) ?? lanceur.label, teste: test,
      difficulty, result: null, interactive: false,
      ...rollStep({ actor: heros, test, difficulty }, cat),
    }
    : figurantRow(get, id, lanceur.label, lanceur.value ?? p.opponentValue, { test: { ...regles.test, difficulty } }, ELAN_NUL);
  const jete = pinte.result ?? rangeeJetee(pinte);
  const trace = traceDeLaRangee(get, { ...pinte, id: lanceur.id, result: jete }, dataLabel(regles.label ?? game.label));
  return [...verre, ...(trace ? [trace] : []), ...torchonBoit(get, set, lanceur.id, lanceur.camp, lanceur.label, jete)];
}

/** CE QUE FAIT le Test de la sanction : réussi, ses `opsSurReussite` au lanceur ; raté, ses `ops` au lanceur et ses
 *  `points` à son camp — retirés de l'ACCUMULATEUR du socle EN COURS DE MANCHE (`setSequenceCumuls`), la clôture les
 *  relit là. Le récit est le compte `sanction`, que l'hôte rédige depuis le jeu. */
function torchonBoit(get: Get, set: Set, lanceurId: string, camp: CampDeTaverne, label: string, jet: JetPose | EchecSansJet): EntreeDuJournal[] {
  const seq = activeSequence<TavernPayload>(get);
  const regles = seq?.parametres.throwerPenalty;
  if (!seq || !regles) return [];
  const acteur = actorIn(get(), lanceurId);
  if (jet.success) return effetsDeLaSanction(get, set, seq.chargeUtile.gameId, acteur, regles.opsSurReussite, jet);
  const perte = regles.points ?? 0;
  const lignes: EntreeDuJournal[] = perte
    ? [entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'sanction', jeu: { category: 'tavernGames', id: seq.chargeUtile.gameId }, lanceur: { id: lanceurId, nom: label } })]
    : [];
  lignes.push(...effetsDeLaSanction(get, set, seq.chargeUtile.gameId, acteur, regles.ops, jet));
  if (perte) setSequenceCumuls(get, set, { ...seq.cumuls, [camp]: (seq.cumuls[camp] ?? 0) - perte });
  return lignes;
}

/** FABRIQUE d'un TOUR d'équipe : les CHOIX d'option des héros surfacés (la bande suivra, appendée par
 *  le dernier choix) ; sans aucun siège humain, la bande se monte d'office sur la politique déclarée
 *  et se résout sans fenêtre. */
function tavernTeamRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, get().catalogue);
  if (!game?.team) return undefined;
  const ph = sequencePhaseOf(seq.parametres, seq.manche);
  const titre = t('tavern.miTempsTitre', { jeu: game.label, phase: ph.phase, n: ph.roundInPhase, total: ph.rounds });
  const aChoisir = (game.options?.length ?? 0) > 1
    ? equipiers(get).filter((h) => surfaceDuChoix(get, h.id))
    : [];
  if (!aChoisir.length) {
    const monte = equipeBande(get, { ...seq, chargeUtile: { ...p, choices: {} } });
    if (!monte) return undefined;
    return { title: titre, icon: 'navigation/des', steps: [monte.band], immediate: true, chargeUtile: { ...p, teams: monte.teams, choices: {} } };
  }
  const steps = aChoisir.map((h) => choiceStep({
    id: `${TAVERN_CHOICE_KIND}-${seq.manche}-${h.id}`,
    kind: TAVERN_CHOICE_KIND,
    label: t('step.tavernCommentJouer'),
    icon: 'navigation/des',
    actorId: h.id,
    options: (game.options ?? []).map((o, i) => ({
      key: String(i),
      label: testSkillLabel(testDeSequence(o.test), get().catalogue) ?? dataLabel(game.label),
      detail: libelleDeDifficulte(difficulteDuSiege(p, o.test.difficulty, h.id), coeurDeLaPartie(get().catalogue)),
    })),
    defaultChoice: '0',
  })).filter((s): s is BuiltCascadeStep => !!s);
  if (!steps.length) return undefined;
  return { title: titre, icon: 'navigation/des', steps, chargeUtile: { ...p, choices: {} } };
}

/** La partie et son challenger, validés par `jouerALaTaverne` à l'ouverture : leur absence en cours de
 *  séquence est un défaut, jamais un retour muet (#1906). */
function partieEnCours(get: Get, p: TavernPayload, site: string): { game: TavernGame; challenger: Combatant } {
  return {
    game: garanti(findTavernGameById(p.gameId, get().catalogue), p.gameId, `${site} — jeu`),
    challenger: garanti(actorIn(get(), p.challengerId), p.challengerId, `${site} — challenger`),
  };
}

/**
 * FABRIQUE DE MANCHE (socle) : une BANDE, une rangée par camp. Chaque siège joue SON jet, celui de l'adversaire de la
 * salle tombe seul (`figurantRow`) ; `immediate` quand aucun siège humain n'en tient une rangée (cadence Auto/Rapide,
 * héros conduit par l'IA).
 */
function tavernRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const cat = get().catalogue;
  const p = seq.chargeUtile;
  const { game, challenger } = partieEnCours(get, p, 'manche de taverne');
  if (game.roundShape === 'thrower') return torchonRound(get, seq);
  if (game.roundShape === 'team') return tavernTeamRound(get, seq);
  if (game.roundShape === 'pot') return potRound(get, seq);
  if (game.roundShape === 'volley') return volleyRound(get, seq);
  // CAMPS ASYMÉTRIQUES : le camp mené s'annonce AVANT la première manche (sa conversion en dépend).
  if (game.sides?.length && p.side == null) return sideRound(get, seq, game);
  if (game.combined) {
    if (p.combined?.echeances?.length) return combinedPenaltyRound(get, seq, game);
    if (!p.combined?.efface) {
      const efface = combinedEraseRound(get, seq, game);
      if (efface) return efface;
    }
  }
  // OPTIONS de Test d'une manche ORDINAIRE (Alvatafl l.25 : « un Test d'**Intelligence** ou de
  // **Savoir (Art de la Guerre)** ») — MÊME capacité déclarée que le jeu d'équipe, autre forme de
  // manche : la décision précède le jet, dont elle règle le Test ET la Difficulté.
  if ((game.options?.length ?? 0) > 1 && p.choices == null) {
    const choix = tavernOptionRound(get, seq, game);
    if (choix) return choix;
  }
  // L’adversaire INCARNÉ de la manche — compagnon OU PNJ de scène : la même couture, sinon un
  // adversaire à fiche perdrait sa rangée. Celui de la salle joue l'option du challenger, à SA Difficulté (NADJ 60 l.19).
  const incarne = p.ficheAdverseDeLaPartie ?? tavernActor(get, p.opponentId);
  const choix = p.choices?.[challenger.id];
  const adverse = (): BatchParticipant => {
    // La partie ne connaît pas l'habitué par son id : sa rangée dit son nom, comme celle d'un figurant.
    if (incarne) return { ...tavernRow(get, p, incarne, game, p.choices?.[incarne.id]), ...(p.ficheAdverseDeLaPartie ? { label: p.opponentName } : {}) };
    const { test, combatTest } = optionOf(game, choix);
    const difficulty = difficulteDuSiege(p, difficulteDeBase(game, choix), idAdverse(p));
    return figurantRow(get, idAdverse(p), p.opponentName, p.opponentValue, { test: { ...test, difficulty }, combatTest }, p.advantage?.[CAMP_OPPONENT] ?? ELAN_NUL);
  };
  // LDB 12 l.174
  const etendu = (camp: string) => (seq.parametres.target != null ? { extendedDrTarget: seq.parametres.target, extendedDrDone: seq.cumuls[camp] ?? 0 } : {});
  const rows = [{ ...tavernRow(get, p, challenger, game, choix), ...etendu(CAMP_PLAYER) }, { ...adverse(), ...etendu(CAMP_OPPONENT) }];
  const band = bandStep({
    id: idDansLaSequence(get, TAVERN_ROUND_KIND), // id = ADRESSE ; la MANCHE voyage sur `meta.round` (#1852)
    kind: TAVERN_ROUND_KIND,
    icon: 'navigation/des',
    label: stepDetail(dataLabel(game.label), t('step.tavernManche', { n: seq.manche })),
    stake: enjeuDeLaPartie(game, p, cat),
    meta: { gameId: game.id, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round: seq.manche },
  }, rows);
  return band && {
    title: stepDetail(dataLabel(game.label), t('tavern.contre', { who: nomDe(challenger), adversaire: p.opponentName })),
    icon: 'navigation/des', steps: [band],
    immediate: rows.every((r) => r.interactive === false),
  };
}

/** Les DEUX jets d'une manche close, une rangée par camp, un jet relancé (`TavernPayload.relances`) à la place du premier,
 *  sauf où une garde l'a fait manquer : SOURCE UNIQUE de lecture du réducteur. VDM 75 l.211 */
function jetsDesCamps(get: Get<Jeu>, p: TavernPayload, step: CascadeStep): {
  joueur: TestResult; adversaire: TestResult; acteurDuJoueur?: Combatant; acteurDeLAdversaire?: Combatant;
} | undefined {
  const relances = p.relances?.manche === step.meta?.round ? p.relances?.jets : undefined;
  const mien = step.participants?.find((r) => r.id === p.challengerId);
  const sien = step.participants?.find((r) => r.id === idAdverse(p));
  if (!mien || !sien || !estJete(mien.result) || !estJete(sien.result)) return undefined;
  return {
    joueur: (mien.decidee?.issue !== 'echec' && relances?.joueur) || asTest(mien.result, mien.base), adversaire: (sien.decidee?.issue !== 'echec' && relances?.adversaire) || asTest(sien.result, sien.base),
    acteurDuJoueur: tavernActor(get, p.challengerId),
    acteurDeLAdversaire: p.ficheAdverseDeLaPartie ?? tavernActor(get, p.opponentId),
  };
}

function tavernSides(ctx: SequenceCloseCtx<TavernPayload>) {
  const step = ctx.mancheClose.participants.find((s) => s.kind === TAVERN_ROUND_KIND);
  return step && jetsDesCamps(ctx.get, ctx.seq.chargeUtile, step);
}

function issueDeLaManche(game: TavernGame, seq: SequenceState<TavernPayload>, sides: NonNullable<ReturnType<typeof jetsDesCamps>>) {
  const bonusPlayer = sequenceDrBonus(seq.parametres, sides.acteurDuJoueur);
  const bonusOpponent = sequenceDrBonus(seq.parametres, sides.acteurDeLAdversaire, seq.chargeUtile.opponentValue);
  const { winner, dr } = resolveTavernRound(game, sides.joueur, sides.adversaire, { joueur: bonusPlayer, adversaire: bonusOpponent });
  const drNet = Math.abs(dr.joueur - dr.adversaire);
  if (winner !== 'egalite') return { gagnant: winner, dr, drNet, departage: null, seRemise: false };
  const joueur = { roll: sides.joueur.roll, sl: dr.joueur };
  const adversaire = { roll: sides.adversaire.roll, sl: dr.adversaire };
  const tie = resolveSequenceTie(seq.parametres.tieBreak, joueur, adversaire);
  const gagnant: TavernGameResult['winner'] = tie === 'a' ? 'joueur' : tie === 'b' ? 'adversaire' : 'egalite';
  return { gagnant, dr, drNet, departage: { joueur, adversaire }, seRemise: tie === 'remise' };
}

/** Lecture d'une manche ordinaire, sur les mêmes jets et départages que le réducteur de clôture. */
export function mancheOpposeeDeTaverneEnVue(s: Jeu, etape: CascadeStep, cat: Catalogue = catalogueDuProcessus()) {
  if (etape.kind !== TAVERN_ROUND_KIND || !tavernPartieEnCours(s)) return null;
  const get = () => s;
  const seq = activeSequence<TavernPayload>(get);
  if (!seq) return null;
  const p = seq.chargeUtile;
  const jeu = findTavernGameById(p.gameId, cat);
  if (!jeu || !seJoueEnOpposition(jeu) || jeu.sides?.length) return null;
  const jugee = sansLesGardes({ steps: s.pendingCascade?.participants ?? [], index: -1 }, cat).steps.find((x) => x.id === etape.id) ?? etape;
  const jets = jetsDesCamps(get, p, jugee);
  const issue = jets ? issueDeLaManche(jeu, seq, jets) : null;
  return { joueurId: p.challengerId, adversaireId: idAdverse(p), issue };
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un lancer de TORCHON (`NADJ 64 l.7` — la règle vit à l'Atlas et dans
 * la `desc` de l'entrée, ici ce qu'en fait le code) :
 *  · Test OPPOSÉ lanceur / danseur, barème de points par la TABLE déclarée en donnée, lue par le socle
 *    (`sequenceTableRow`, famille 2) sur le DR NET de l'opposition ;
 *  · lancer manqué : la SANCTION DÉCLARÉE (famille 10, `throwerPenalty`) — étape APPENDÉE à la même
 *    fenêtre pour un héros, résolue d'office sinon ; ce qu'elle coûte est compté par son applier ;
 *  · dernier lanceur : BALAYAGE final sur les lanceurs de CHAQUE camp, au prix DÉCLARÉ
 *    (`throwerPenalty.sobrietyPoints`) par lanceur qui n'a pas roulé sur le Tableau Ivre.
 * Les points d'un camp sont l'ACCUMULATEUR du socle (`seq.cumuls`) — aucun compteur jumeau.
 */
function torchonClose(ctx: SequenceCloseCtx<TavernPayload>): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const band = mancheClose.participants.find((s) => s.kind === TAVERN_ROUND_KIND);
  const lanceur = p.throwers?.[seq.manche - 1];
  if (!band?.participants || !lanceur) return { suite: 'fin', issue: 'egalite' };
  const jet = band.participants.find((r) => r.id === lanceur.id);
  const danseur = band.participants.find((r) => r.id.startsWith('danseur-'));
  const cumuls = { ...seq.cumuls };
  const log: EntreeDuJournal[] = [];
  if (jet && danseur && estJete(jet.result) && estJete(danseur.result)) {
    const opp = resolveOpposed(asTest(jet.result, jet.base), asTest(danseur.result, danseur.base));
    if (opp.attackerWins) {
      const ligne = sequenceTableRow(seq.parametres, opp.netSL);
      const touche = garanti(ligne, opp.netSL, 'ligne de touche');
      const gain = touche.points;
      cumuls[lanceur.camp] = (cumuls[lanceur.camp] ?? 0) + gain;
      log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'touche', lanceur: { id: lanceur.id, nom: lanceur.label }, rangee: dataLabel(touche.label), points: gain, dr: opp.netSL }));
    }
  }
  // La perte du pot non vidé (NADJ 64 l.7) est comptée par l'applier de la sanction, qui la pose dans
  // l'accumulateur : elle est donc DÉJÀ dans `seq.cumuls` quand la clôture le relit.
  const dernier = seq.manche >= (p.throwers?.length ?? 0);
  const marque = (): TavernPayload => ({ ...p, last: { dr: { joueur: cumuls[CAMP_PLAYER] ?? 0, adversaire: cumuls[CAMP_OPPONENT] ?? 0 } } });
  if (!dernier) return { suite: 'poursuivre', cumuls, chargeUtile: marque(), log };

  // BALAYAGE FINAL (`NADJ 64 l.7`) : le critère porte sur le jet du Tableau d'Ivresse, sans borne
  // de partie — c'est donc l'ÉTAT du personnage qui répond (`isDrunk`, `engine/drunkenness` : un
  // résultat du Tableau a été tiré), y compris pour un lanceur arrivé ivre à la taverne. Un figurant
  // n'a pas de fiche dans la séquence : il n'a jamais bu, il compte — pour les DEUX camps (symétrie). Le PRIX du
  // lanceur trop sobre est DÉCLARÉ ; sans déclaration, aucun balayage.
  const prix = seq.parametres.throwerPenalty?.sobrietyPoints ?? 0;
  if (prix) {
    const sobres = { [CAMP_PLAYER]: 0, [CAMP_OPPONENT]: 0 };
    for (const lanceurDuBalayage of p.throwers ?? []) {
      const fiche = actorIn(get(), lanceurDuBalayage.id);
      if (!fiche || !isDrunk(fiche)) sobres[lanceurDuBalayage.camp] += 1;
    }
    cumuls[CAMP_PLAYER] = (cumuls[CAMP_PLAYER] ?? 0) - sobres[CAMP_PLAYER] * prix;
    cumuls[CAMP_OPPONENT] = (cumuls[CAMP_OPPONENT] ?? 0) - sobres[CAMP_OPPONENT] * prix;
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'balayage', jeu: { category: 'tavernGames', id: p.gameId }, sobres }));
  }
  const mien = cumuls[CAMP_PLAYER] ?? 0;
  const sien = cumuls[CAMP_OPPONENT] ?? 0;
  const issue: TavernGameResult['winner'] = mien > sien ? 'joueur' : sien > mien ? 'adversaire' : 'egalite';
  return { suite: 'fin', issue, cumuls, chargeUtile: marque(), log };
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un TOUR D'ÉQUIPE (Middenball NADJ 65 l.9, verbatim) : « On additionne le
 * nombre de DR obtenus pour chaque équipe. L'équipe qui obtient le total le plus élevé gagne +1
 * Avantage pour le tour suivant […], et marquera un but si son total est de +25 ou plus. Une partie
 * dure deux mi-temps de trois tours chacune. »
 *  · la SOMME par camp est la formule DÉCLARÉE en donnée (`campScore: 'sum'`, famille 3 du socle) ;
 *  · le +1 Avantage est l'op de manche DÉCLARÉE, appliquée par le socle aux héros du camp vainqueur ;
 *  · le BUT est le seuil DÉCLARÉ (`scoreThreshold`), et il n'est marqué que par le camp qui l'emporte ;
 *  · la partie s'achève à la DERNIÈRE manche des phases déclarées, sur le compte des buts.
 * Les figurants n'ont aucun Combatant : leur camp porte son Avantage (`campsSansFiche`).
 */
function tavernTeamClose(ctx: SequenceCloseCtx<TavernPayload>, game: TavernGame): SequenceVerdict<TavernPayload> {
  const { seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const band = mancheClose.participants.find((s) => s.kind === TAVERN_ROUND_KIND);
  const teams = p.teams;
  if (!band?.participants || !teams) return { suite: 'fin', issue: 'egalite' };
  const drOf = (ids: readonly string[]): number[] => ids
    .map((id) => band.participants!.find((r) => r.id === id))
    .filter((r): r is BatchParticipant => !!r)
    .map((r) => (r.result?.sl ?? 0) + sequenceDrBonus(seq.parametres, actorIn(ctx.get(), r.id), r.base));
  const total = {
    [CAMP_PLAYER]: sequenceScoreOf(seq.parametres.score?.[CAMP_PLAYER], drOf(teams.joueur)),
    [CAMP_OPPONENT]: sequenceScoreOf(seq.parametres.score?.[CAMP_OPPONENT], drOf(teams.adversaire)),
  };
  const tp = total[CAMP_PLAYER];
  const to = total[CAMP_OPPONENT];
  const gagnant: TavernGameResult['winner'] = tp > to ? 'joueur' : to > tp ? 'adversaire' : 'egalite';
  const seuil = seq.parametres.scoreThreshold;
  const but = seuil != null && gagnant !== 'egalite' && Math.max(tp, to) >= seuil;
  // L'accumulateur du socle (`seq.cumuls`) compte un but par tour gagné au seuil ; sans seuil, le total de l'équipe. EDO 43 l.159
  const buts = {
    ...seq.cumuls,
    [CAMP_PLAYER]: (seq.cumuls[CAMP_PLAYER] ?? 0) + (seuil == null ? tp : but && gagnant === 'joueur' ? 1 : 0),
    [CAMP_OPPONENT]: (seq.cumuls[CAMP_OPPONENT] ?? 0) + (seuil == null ? to : but && gagnant === 'adversaire' ? 1 : 0),
  };
  const ph = sequencePhaseOf(seq.parametres, seq.manche);
  const heros = new Set(equipiers(ctx.get).map((h) => h.id));
  const herosDuCamp = teams.joueur.filter((id) => heros.has(id));
  const porteurs = {
    vainqueurs: gagnant === 'joueur' ? herosDuCamp : [],
    perdants: gagnant === 'adversaire' ? herosDuCamp : [],
    tous: herosDuCamp,
    corpsACorpsRates: corpsACorpsRates(mancheClose, gagnant, p),
  };
  const tour = { flux: 'jeuDeTaverne', quoi: 'tour', jeu: { category: 'tavernGames', id: game.id }, tour: seq.manche, dr: { joueur: tp, adversaire: to } } as const;
  const log = [entreeDeCompte(!but ? tour
    : gagnant === 'joueur' ? { ...tour, but: 'joueur' }
      : { ...tour, but: 'adversaire', adversaire: { id: idAdverse(p), nom: p.opponentName } })];
  const chargeUtile: TavernPayload = { ...campsSansFiche(ctx, gagnant, porteurs.corpsACorpsRates), last: { dr: { joueur: tp, adversaire: to } } };
  if (!ph.last) return { suite: 'poursuivre', cumuls: buts, chargeUtile, log, porteurs };
  const bp = buts[CAMP_PLAYER] ?? 0;
  const bo = buts[CAMP_OPPONENT] ?? 0;
  const issue: TavernGameResult['winner'] = bp > bo ? 'joueur' : bo > bp ? 'adversaire' : 'egalite';
  return { suite: 'fin', issue, cumuls: buts, chargeUtile, log, porteurs };
}

/* ── L'AL-ZAHR : MISE, POT, ABANDON, ÉLIMINATION (`NADJ 55 l.5-7`) ────────────────────────────
 * Un tour = UN joueur qui lance les dés DÉCLARÉS devant le pot ; la plage où tombe le total déclare
 * son effet (famille 5 du socle, `resolveSequencePotTurn`). Ici vivent les joueurs, l'ordre, les
 * manches et l'ARGENT : chaque mouvement est porté par la charge utile, et versé aux bourses au
 * dénouement — le pot n'est jamais un chiffre sans contrepartie.
 *
 * NADJ 55 l.5-7 ; potSolvable.
 *
 * ARGENT DES HABITUÉS : leur mise entre au pot sans sortir d'aucune bourse, et ce qu'ils raflent ne
 * revient à personne. C'est un CHOIX (la salle n'a pas de bourse modélisée) : le groupe peut donc
 * encaisser de l'argent qui n'existait pas avant la partie, et en perdre qui ne va nulle part. La
 * symétrie serait une bourse de PNJ — elle n'existe pas, et l'inventer serait du contenu maison.
 *
 * `NADJ 54 l.11` — le régime RAPIDE (Test opposé de Pari, dont la source nomme l'Al-zahr en
 * exemple) est la règle optionnelle `jeux-de-taverne-rapides` : active, le catalogue ne rend plus de
 * pot (`findTavernGameById`), et la table entière ci-dessous reste au repos.
 */

/** Étape du LANCER d'un tour (table à poser pour un héros tenu par un siège, affichage sinon). */
const TAVERN_POT_KIND = 'tavernePotTour';
/** Étape d'UN dé du tour, quand un Spécial en ajoute. NADJ 55 l.9 */
const TAVERN_DIE_KIND = 'tavernePotDe';
/** Étape de ce que le joueur garde de son lancer, ou de sa relance. NADJ 55 l.9 */
const TAVERN_KEEP_KIND = 'tavernePotGarde';
/** Étape du choix « remettre ou abandonner ». */
const TAVERN_FOLD_KIND = 'tavernePotCoucher';
/** L'option de `TAVERN_KEEP_KIND` qui dépense la Chance. */
const RELANCE_DU_POT = 'relance';
/** Étape du choix du NOMBRE CIBLE, en ouverture de manche. */
const TAVERN_TARGET_KIND = 'tavernePotCible';

/** UN JOUEUR assis à la table. `hero` = un Combatant du groupe : sa bourse joue, il peut tenir un
 *  siège. Les autres sont les habitués de la salle, dont la table fixe le nombre. */
export interface TavernSeat {
  id: string;
  label: PlayerText;
  hero: boolean;
}

/** Id de la table des plages d'un jeu de MISE — une par entrée qui en déclare : le catalogue est
 *  PARCOURU, aucun jeu n'est nommé au code. */
function potTableId(gameId: string): string {
  return `tavern-pot:${gameId}`;
}

/** Les tables de MISE du catalogue — FAMILLE dérivée de `tavernGames` (#1692) : un jeu ajouté au
 *  Codex a SA table et un jeu retiré n'en a plus, à la première lecture des tables qui suit
 *  l'édition, pour TOUS ses lecteurs — pas seulement pour le site qui ouvre le lancer. */
const tablesDePot = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  for (const jeu of collectionDuCatalogue('tavernGames', cat)) {
    const regles = jeu.pot;
    if (!regles) continue;
    tables.set(potTableId(jeu.id), {
      label: jeu.label,
      die: deDeLaTableTiree(regles),
      rows: regles.rows.map((r) => ({ min: r.min, max: r.max, id: r.potEffectId, label: r.label })),
      lines: (total) => [findTableEntry([...regles.rows], total).label],
      // La cible est celle du TOUR, lue à la RÉSOLUTION via le contexte du tirage, jamais figée à la déclaration.
      issueDuPot: (total, ctx) => {
        const seq = activeSequence<TavernPayload>(ctx.get);
        if (!seq || seq.chargeUtile.gameId !== jeu.id) return undefined;
        return resolveSequencePotTurn(seq.parametres, potTurnOf(seq.chargeUtile, total, seq.chargeUtile.target ?? regles.targetRange?.min ?? 0)).outcome;
      },
    });
  }
  return tables;
});

/** La DÉCLARATION de tirage d'un tour : sa table, qui porte le dé de la donnée (#1667). */
function potDecl(game: TavernGame): CascadeTableDecl {
  return { tableId: potTableId(game.id) };
}

/** Ce qui RESTE à un joueur : sa bourse, corrigée des mouvements déjà engagés dans la partie (les
 *  bourses ne bougent qu'au dénouement). Un habitué joue la sienne, hors partie. */
function potSolvable(get: Get, net: Record<string, number>, seat: TavernSeat, montant: number): boolean {
  if (!seat.hero) return true;
  const hero = actorIn(get(), seat.id);
  return !!hero && toBrass(bourseOf(hero)) + (net[seat.id] ?? 0) >= montant;
}

/** Le joueur remet-il `du` au pot ? `choix` = le pli committé par un siège ; absent, la remise se paie tant que la bourse
 *  suit (politique des joueurs qu'aucun siège ne tient). */
const potRemet = (get: Get, net: Record<string, number>, joueur: TavernSeat, du: number, choix: string | undefined): boolean =>
  potSolvable(get, net, joueur, du) && (choix == null || choix === 'remise');

/** Appende à la fenêtre l'étape « remettre ou abandonner » du joueur qu'un siège tient et dont la bourse suit. */
function offrirLePli(get: Get, set: Set, manche: number, net: Record<string, number>, joueur: TavernSeat, du: number): void {
  const hero = joueur.hero ? actorIn(get(), joueur.id) : undefined;
  if (!hero || !surfaceDuChoix(get, hero.id) || !potSolvable(get, net, joueur, du)) return;
  const etape = choiceStep({
    id: `${TAVERN_FOLD_KIND}-${manche}-${hero.id}`,
    kind: TAVERN_FOLD_KIND,
    label: t('tavern.potChoix', { who: joueur.label }),
    icon: 'navigation/des',
    actorId: hero.id,
    options: [
      { key: 'remise', label: t('tavern.potChoixRemise', { montant: formatMoney(fromBrass(du)) }) },
      { key: 'abandon', label: t('tavern.potChoixAbandon') },
    ],
    defaultChoice: 'remise',
  });
  if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
}

/** À l'égalité qui se remise de la manche `step`, offre son pli à chaque joueur (`offrirLePli`). NADJ 68 l.7 */
function offrirLaRemise(get: Get, set: Set, step: CascadeStep): void {
  const seq = activeSequence<TavernPayload>(get);
  const p = seq?.chargeUtile;
  if (!seq || !p?.seats) return;
  const game = findTavernGameById(p.gameId, get().catalogue);
  const jets = jetsDesCamps(get, p, step);
  if (!game || !jets || !issueDeLaManche(game, seq, jets).seRemise) return;
  for (const s of p.seats) offrirLePli(get, set, seq.manche, { [s.id]: -miseEngagee(p) }, s, p.stakeBrass);
}

/** Le Test que jette `porteurId` à la manche `step`, sur sa rangée. */
const testeDeLaManche = (step: CascadeStep, porteurId: string): CeQueTeste | undefined =>
  step.participants?.find((r) => r.id === porteurId)?.teste;

/** Relance le jet du vis-à-vis de `porteurId` dans la manche `step`, et le dit au nom du Talent qui le permet. Vrai quand ses
 *  gardes, qu'un jet manqué n'avait pas appelées, attendent. CRB 021 l.97 ; VDM 75 l.211 */
function relancerLAdverse(get: Get, set: Set, step: CascadeStep, porteurId: string): boolean {
  const cat = get().catalogue;
  const p = garanti(activeSequence<TavernPayload>(get), step.id, 'partie en cours').chargeUtile;
  const porteur = garanti(tavernActor(get, porteurId), porteurId, 'porteur de la relance');
  const camp = porteurId === p.challengerId ? CAMP_OPPONENT : CAMP_PLAYER;
  const rangee = garanti(step.participants?.find((r) => r.id !== porteurId), step.id, 'rangée adverse');
  const adversaire = tavernActor(get, rangee.id);
  const result = rangeeJetee(rangee, undefined, cat);
  const jet = asTest(result, rangee.base);
  const talent = garanti(capaciteSurLaCompetence(porteur, 'relanceAdverseSurDouble', testeDeLaManche(step, porteurId)?.skill, cat), porteurId, 'Talent de la relance');
  const manche = garanti(step.meta?.round, step.id, 'manche');
  setSequenceChargeUtile(get, set, { ...p, relances: { manche, jets: { ...(p.relances?.manche === manche ? p.relances.jets : {}), [camp]: jet } } });
  const libelle = t('tavern.relanceAdverse', { talent: refLabel('talents', { id: talent.id }, undefined, cat) });
  get().ecrireAuJournal({ sorte: 'jet', camp: campDuJet(adversaire ? nomDe(adversaire) : p.opponentName, { teste: rangee.teste, difficulte: rangee.difficulty, precision: { libelle } }, jet), reussi: jet.success });
  if (estJete(rangee.result) && rangee.result.success) return false;
  const relancee = { ...rangee, result };
  const { gardes: _passees, ...meta } = step.meta ?? {};
  const gardes = gardesDe(get, { ...step, meta, participants: [relancee] });
  if (!gardes.length) return false;
  pushStep(set, etapeDeGarde(get, { etape: { ...step, participants: step.participants?.map((r) => (r === rangee ? relancee : r)) }, gardes }), SEQUENCE_PURPOSE);
  return true;
}

/** Donne à chaque porteur de `relanceAdverseSurDouble` dont le jet de la manche `step` est un double la relance du jet
 *  adverse, `apres` et ceux d'avant lui servis : un choix pour celui qu'un siège tient, sinon la relance quand il ne
 *  l'emporte pas. Vrai quand un choix, ou la garde d'un jet relancé, attend. CRB 021 l.97 ; VDM 75 l.211 */
function relancerLesAdverses(get: Get, set: Set, step: CascadeStep, apres?: string): boolean {
  const cat = get().catalogue;
  const seq = activeSequence<TavernPayload>(get);
  const game = seq && findTavernGameById(seq.chargeUtile.gameId, cat);
  if (!seq || !game || !seJoueEnOpposition(game)) return false;
  const camps = [seq.chargeUtile.challengerId, seq.chargeUtile.opponentId];
  for (const id of camps.slice(apres === undefined ? 0 : camps.indexOf(apres) + 1)) {
    const porteur = tavernActor(get, id);
    if (!porteur || !capaciteSurLaCompetence(porteur, 'relanceAdverseSurDouble', testeDeLaManche(step, porteur.id)?.skill, cat)) continue;
    const { chargeUtile } = garanti(activeSequence<TavernPayload>(get), step.id, 'partie en cours');
    const jets = jetsDesCamps(get, chargeUtile, step);
    const camp = porteur.id === chargeUtile.challengerId ? CAMP_PLAYER : CAMP_OPPONENT;
    if (!jets?.[camp].isDouble || step.participants?.some((r) => r.id !== porteur.id && r.decidee?.issue === 'echec')) continue;
    const gagne = issueDeLaManche(game, seq, jets).gagnant === camp;
    const etape = surfaceDuChoix(get, porteur.id) ? choiceStep({
      id: `${TAVERN_REROLL_KIND}-${step.id}-${porteur.id}`,
      kind: TAVERN_REROLL_KIND,
      label: t('tavern.relanceChoix', { who: nomDe(porteur) }),
      icon: 'navigation/des',
      actorId: porteur.id,
      options: [{ key: 'relancer', label: t('tavern.relanceOui') }, { key: 'garder', label: t('tavern.relanceNon') }],
      defaultChoice: gagne ? 'garder' : 'relancer',
      meta: { etape: step.id },
    }) : undefined;
    if (etape) {
      pushStep(set, etape, SEQUENCE_PURPOSE);
      return true;
    }
    if (!gagne && relancerLAdverse(get, set, step, porteur.id)) return true;
  }
  return false;
}

/** Mouvement d'argent d'un joueur (signé, sous). */
const potMouvement = (net: Record<string, number>, seat: TavernSeat, delta: number): Record<string, number> => ({ ...net, [seat.id]: (net[seat.id] ?? 0) + delta });

/** Le prochain joueur ENCORE EN JEU, dans l'ordre du tour (« dans le sens des aiguilles d'une
 *  montre », l.17) — un joueur sorti ne relance jamais. */
export function potProchain(seats: readonly TavernSeat[], depuis: number, out: readonly string[]): number {
  for (let i = 1; i <= seats.length; i++) {
    const k = (depuis + i) % seats.length;
    if (!out.includes(seats[k].id)) return k;
  }
  return depuis;
}

/** Ce que chaque camp d'une partie sans pot a engagé (sous) : sa mise, et celles des égalités remisées. */
const miseEngagee = (p: TavernPayload): number => p.mises?.[p.challengerId] ?? p.stakeBrass;

/** L'ENJEU d'une étape de la partie : la mise unitaire d'un jeu de pot, ou ce que chaque camp a engagé. */
function enjeuDeLaPartie(game: TavernGame, p: TavernPayload, cat: Catalogue) {
  const mise = game.pot ? p.stakeBrass : miseEngagee(p);
  return combatStakeRef('taverne-partie', {
    values: { jeu: game.label, adversaire: p.opponentName, mise: mise > 0 ? formatMoney(fromBrass(mise)) : t('tavern.sansMise') },
  }, cat);
}

/** La cible qu'annonce un joueur qu'aucun siège ne tient : le total le plus probable des dés du jeu, ramené dans la plage
 *  déclarée ; sans plage, aucun nombre n'est annoncé. NADJ 55 l.7 */
function potCibleDeLaSalle({ die: { n, sides }, targetRange }: NonNullable<TavernGame['pot']>): number {
  return targetRange ? Math.min(targetRange.max, Math.max(targetRange.min, Math.floor((n * (sides + 1)) / 2))) : 0;
}

/** Le TOTAL des dés d'un tour, quel que soit son montage : table posée par le joueur, ou lancer
 *  résolu côté monde et rapporté par l'étape d'affichage. */
function potTotalOf(step: BuiltCascadeStep | CascadeStep): number | null {
  const pose = step.table?.result?.roll;
  if (pose != null) return pose;
  return step.meta?.potRoll ?? null;
}

/** Les dés que lance `joueur` à son tour : ceux du jeu, et ceux que ses Spéciaux ajoutent par niveau de leur Talent. NADJ 55 l.9 */
function desDuTour(get: Get, game: TavernGame, joueur: TavernSeat): number {
  const cat = get().catalogue;
  const acteur = tavernActor(get, joueur.id);
  return specialsApplicables(game, acteur, cat).reduce((n, s) => n + (s.effet === 'des' ? s.parNiveau * niveauDuTalent(acteur!, s.hasTalent, cat) : 0), game.pot!.die.n);
}

/** Le total que joue le joueur qu'aucun siège ne tient : celui qui remporte la manche, sinon le plus grand. */
function meilleurTotal(params: SequenceParams, p: TavernPayload, cible: number, totaux: readonly number[]): number {
  return totaux.find((n) => resolveSequencePotTurn(params, potTurnOf(p, n, cible)).outcome.wins) ?? Math.max(...totaux);
}

/** Les étapes du lancer que `hero` pose à son tour : la table du jeu, ou un dé après l'autre quand un Spécial en ajoute ;
 *  `relance`, le lancer qu'un Point de Chance reprend. NADJ 55 l.7-9 */
function etapesDuLancer(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame, joueur: TavernSeat, cible: number, relance: boolean): BuiltCascadeStep[] {
  const p = seq.chargeUtile;
  const n = desDuTour(get, game, joueur);
  const { die } = game.pot!;
  const suffixe = relance ? '-relance' : '';
  const commun = {
    icon: 'navigation/des', actorId: joueur.id, stake: enjeuDeLaPartie(game, p, get().catalogue),
    meta: { gameId: game.id, seat: p.seat ?? 0, cible, ...(relance ? { relanceDuPot: true } : {}) },
  } as const;
  if (n === die.n) {
    const etape = tableStep({ ...commun, id: `${TAVERN_POT_KIND}-${seq.manche}${suffixe}`, kind: TAVERN_POT_KIND, label: t('tavern.potTour', { who: joueur.label, cible }), table: potDecl(game) });
    return etape ? [etape] : [];
  }
  return Array.from({ length: n }, (_, i) => dieStep({
    ...commun, id: `${TAVERN_DIE_KIND}-${seq.manche}${suffixe}-${i + 1}`, kind: TAVERN_DIE_KIND,
    label: t('tavern.potDe', { who: joueur.label, n: i + 1, total: n, cible }), spec: { n: 1, sides: die.sides },
  })).filter((e) => e !== undefined);
}

const lanceurDeLEtape = (get: Get, step: CascadeStep): Combatant => garanti(actorIn(get(), garanti(step.actorId, step.id, 'lanceur')), step.id, 'fiche du lanceur');

/** Offre à `hero` ce qu'il garde de son lancer `step`, et sa relance contre un Point de Chance ; faux quand il n'a rien à
 *  choisir : la table du jeu, sans relance ou manche remportée. NADJ 55 l.9 */
function offrirLaGarde(get: Get, set: Set, seq: SequenceState<TavernPayload>, game: TavernGame, step: CascadeStep, gardes: readonly { des?: number[]; total: number }[]): boolean {
  const s = get();
  const p = seq.chargeUtile;
  const hero = step.actorId ? actorIn(s, step.actorId) : undefined;
  if (!hero || (step.table && !surfaceDuChoix(get, hero.id))) return false;
  const cible = Number(step.meta?.cible ?? 0);
  const garde = meilleurTotal(seq.parametres, p, cible, gardes.map((g) => g.total));
  const relance = game.pot?.relanceParChance && !step.meta?.relanceDuPot && !resolveSequencePotTurn(seq.parametres, potTurnOf(p, garde, cible)).outcome.wins
    && !chanceInterdite(hero, undefined, s.catalogue) && chanceDisponible(hero, acteursEnJeu(s)) > 0;
  if (step.table && !relance) return false;
  const etape = choiceStep({
    id: `${TAVERN_KEEP_KIND}-${step.id}`, kind: TAVERN_KEEP_KIND, icon: 'navigation/des', actorId: hero.id,
    label: t('tavern.potGarde', { who: nomDe(hero), cible }),
    options: [
      ...gardes.map(({ des, total }) => ({ key: String(total), label: des ? t('tavern.potGardeDes', { des: des.join(' + '), total }) : t('tavern.potGardeTotal', { total }) })),
      ...(relance ? [{ key: RELANCE_DU_POT, label: t('tavern.potRelance') }] : []),
    ],
    defaultChoice: String(garde),
    meta: step.meta,
  });
  if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
  return !!etape;
}

/** Dit le total que joue le lanceur du tour, et lui offre son pli quand sa plage le demande (`offrirLePli`). Le lancer
 *  dit ce qu'il produit, pas seulement la plage où il tombe ; il tait la rafle et la reprise, que dit la clôture
 *  (`potJoueTour`). NADJ 55 l.7 */
function direLeTotal(get: Get, set: Set, seq: SequenceState<TavernPayload>, step: CascadeStep, total: number): EntreeDuJournal[] {
  const p = seq.chargeUtile;
  const siege = step.meta?.seat ?? p.seat ?? 0;
  const lanceur = garanti(p.seats?.[siege], siege, 'siège du pot');
  const { row, outcome } = resolveSequencePotTurn(seq.parametres, potTurnOf(p, total, Number(step.meta?.cible ?? p.target ?? 0)));
  if (outcome.choose) offrirLePli(get, set, seq.manche, p.net ?? {}, lanceur, outcome.owes ?? p.stakeBrass);
  const { wins, takes, ...issue } = outcome;
  const compte = { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: { id: lanceur.id, nom: lanceur.label }, total } as const;
  return [entreeDeCompte(wins || takes ? compte : { ...compte, issue, plage: dataLabel(garanti(row, total, 'plage du pot').label) })];
}

/** Le tour tel que le voit un effet de pot (famille 5) : total, cible, mise, pot — le paramètre
 *  `mises` de la plage est versé par le socle, qui seul sait quelle plage a été trouvée. */
function potTurnOf(p: TavernPayload, total: number, cible: number): Omit<SequencePotTurn, 'mises'> {
  return { roll: total, target: cible, ante: p.stakeBrass, pot: p.pot ?? 0 };
}

/** ISSUE de la partie du point de vue du challenger : ce que sa bourse a gagné ou perdu. */
function potIssue(p: TavernPayload): TavernGameResult['winner'] {
  const mien = p.net?.[p.challengerId] ?? 0;
  return mien > 0 ? 'joueur' : mien < 0 ? 'adversaire' : 'egalite';
}

/** MANCHE d'arrêt : « Une partie complète dure généralement autant de manches qu'il y a de joueurs »
 *  (NADJ 55 l.7) — le nombre par joueur est DÉCLARÉ par l'entrée. */
function potManches(game: TavernGame, p: TavernPayload): number {
  return (p.seats?.length ?? 0) * (game.pot?.manchesPerPlayer ?? 1);
}

/** Manche IMPOSSIBLE à ouvrir (moins de deux joueurs peuvent miser) : la partie s'arrête sur une
 *  étape d'affichage, et la clôture la dénoue. */
function potFin(p: TavernPayload): SequenceRound<TavernPayload> {
  return {
    title: t('tavern.potTable'),
    icon: 'navigation/des',
    steps: [displayStep({
      id: `${TAVERN_POT_KIND}-fin-${p.manche ?? 1}`,
      kind: TAVERN_POT_KIND,
      label: t('tavern.potPlusDeJoueurs'),
      icon: 'navigation/des',
      worldOwner: true,
    })],
    immediate: true,
  };
}

/**
 * OUVERTURE D'UNE MANCHE (NADJ 55 l.7) : le QUORUM (qui peut miser), puis la fenêtre d'entre-deux-
 * manches où le premier joueur ENCORE EN JEU annonce la cible — choix s'il tient un siège, annonce
 * sinon. Rien n'est prélevé ici : la mise et la cible passent à la CLÔTURE de cette manche
 * (`potClose`) : une manche quittée à sa fenêtre ne coûte rien.
 */
function potOuvreManche(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const regles = game.pot!;
  const seats = p.seats ?? [];
  const manche = p.manche ?? 1;
  const ante = p.stakeBrass;
  const out = seats.filter((s) => !potSolvable(get, p.net ?? {}, s, ante)).map((s) => s.id);
  const enJeu = seats.filter((s) => !out.includes(s.id));
  get().ecrireAuJournal(seats.filter((s) => out.includes(s.id)).map((s) => entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'sansMise', joueur: { id: s.id, nom: s.label } })));
  if (enJeu.length < 2) {
    get().ecrireAuJournal(entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'plusDeMiseur' }));
    return potFin({ ...p, out, pot: 0, mises: {} });
  }
  // Le premier joueur d'une manche est celui du rang (chacun ouvre la sienne, NADJ 55 l.7) ; s'il n'est pas
  // en jeu, le suivant dans l'ordre du tour ouvre à sa place.
  const depart = (manche - 1) % seats.length;
  const premier = out.includes(seats[depart].id) ? potProchain(seats, depart, out) : depart;
  const joueur = seats[premier];
  const base: TavernPayload = { ...p, out, pot: 0, mises: {}, manche, seat: premier };
  const hero = joueur.hero ? actorIn(get(), joueur.id) : undefined;
  const title = t('tavern.potMancheTitre', { jeu: game.label, n: manche });
  // La CIBLE n'existe que si la séquence en déclare la plage : sans elle, aucun nombre n'est annoncé.
  const plage = regles.targetRange;
  if (plage && hero && surfaceDuChoix(get, hero.id)) {
    const cibles: number[] = [];
    for (let n = plage.min; n <= plage.max; n++) cibles.push(n);
    const etape = choiceStep({
      id: `${TAVERN_TARGET_KIND}-${seq.manche}`,
      kind: TAVERN_TARGET_KIND,
      label: t('tavern.potCibleChoix', { who: joueur.label }),
      icon: 'navigation/des',
      actorId: hero.id,
      options: cibles.map((n) => ({ key: String(n), label: dataLabel(String(n)) })),
      defaultChoice: String(plage.min),
    });
    if (etape) return { title, icon: 'navigation/des', steps: [etape], chargeUtile: base };
  }
  const etape = displayStep({
    id: `${TAVERN_TARGET_KIND}-${seq.manche}`,
    kind: TAVERN_TARGET_KIND,
    label: t('tavern.potOuverture', { n: manche, mise: formatMoney(fromBrass(ante)), who: joueur.label }),
    icon: 'navigation/des',
    actorId: p.challengerId,
  });
  return { title, icon: 'navigation/des', steps: [etape], chargeUtile: base };
}

/**
 * UN TOUR : « À votre tour, lancez 2d10 et totalisez le résultat affiché sur les deux dés » (NADJ 55 l.7).
 * Le joueur tenu par un siège POSE son tirage (étape à table, dés déclarés) ; tout autre joueur voit
 * ses dés roulés côté monde et rapportés par une étape d'affichage, sans fenêtre.
 */
function potTour(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const joueur = p.seats?.[p.seat ?? 0];
  if (!joueur) return undefined;
  const cible = p.target ?? game.pot!.targetRange?.min ?? 0;
  const title = t('tavern.potTour', { who: joueur.label, cible });
  const hero = joueur.hero ? actorIn(get(), joueur.id) : undefined;
  if (hero && surfaceOf(get, hero.id)) {
    const steps = etapesDuLancer(get, seq, game, joueur, cible, false);
    if (steps.length) return { title, icon: 'navigation/des', steps };
  }
  const n = desDuTour(get, game, joueur);
  const { die } = game.pot!;
  const potRoll = n === die.n ? tirageDeTable(potDecl(game), get).roll
    : meilleurTotal(seq.parametres, p, cible, gardesDuTour(Array.from({ length: n }, () => deNuJete({ spec: { n: 1, sides: die.sides } }).total), die.n).map((g) => g.total));
  const etape = displayStep({
    id: `${TAVERN_POT_KIND}-${seq.manche}`,
    kind: TAVERN_POT_KIND,
    label: title,
    icon: 'navigation/des',
    ...(hero ? { actorId: hero.id } : { worldOwner: true as const }),
    meta: { gameId: game.id, seat: p.seat ?? 0, cible, potRoll },
  });
  return { title, icon: 'navigation/des', steps: [etape], immediate: true };
}

/** FABRIQUE DE MANCHE d'un jeu de MISE : ouverture de manche (mises + nombre cible) tant qu'aucune
 *  cible n'est posée, tour du joueur courant ensuite. */
function potRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const game = findTavernGameById(seq.chargeUtile.gameId, get().catalogue);
  if (!game?.pot || !seq.chargeUtile.seats?.length) return undefined;
  return seq.chargeUtile.target == null ? potOuvreManche(get, seq, game) : potTour(get, seq, game);
}

/** La MANCHE en vol : pot, mouvements engagés, mises du pot courant, joueurs sortis, cible, et son
 *  gagnant une fois tranchée. */
interface MancheEnVol {
  pot: number;
  net: Record<string, number>;
  mises: Record<string, number>;
  out: string[];
  cible: number;
  gagnant?: TavernSeat;
}

/** La manche en vol telle que la charge utile la porte. */
function potMancheEnVol(p: TavernPayload, cibleParDefaut: number): MancheEnVol {
  return {
    pot: p.pot ?? 0, net: { ...(p.net ?? {}) }, mises: { ...(p.mises ?? {}) }, out: [...(p.out ?? [])],
    cible: p.target ?? cibleParDefaut,
  };
}

/** FIN DE MANCHE (`NADJ 55 l.7`) : le gagnant, ou le seul joueur encore en jeu, empoche le pot ; un pot
 *  vide sans gagnant clôt la manche. */
function potFinDeManche(seats: readonly TavernSeat[], m: MancheEnVol, log: EntreeDuJournal[]): MancheEnVol {
  const enJeu = seats.filter((s) => !m.out.includes(s.id));
  const gagnant = m.gagnant ?? (enJeu.length === 1 ? enJeu[0] : undefined);
  if (gagnant && m.pot > 0) {
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'rafle', joueur: { id: gagnant.id, nom: gagnant.label }, montant: m.pot }));
    return { ...m, gagnant, net: potMouvement(m.net, gagnant, m.pot), pot: 0 };
  }
  if (!gagnant && m.pot <= 0) log.push(entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'potVide' }));
  return { ...m, gagnant };
}

/** UN TOUR joué (`NADJ 55 l.7`) : l'effet de pot DÉCLARÉ par la plage du total, puis la fin de manche.
 *  `choix` = le pli committé par un siège (`potRemet`). */
function potJoueTour(
  get: Get, params: SequenceParams, p: TavernPayload, seats: readonly TavernSeat[], m: MancheEnVol,
  joueur: TavernSeat, total: number, choix: string | undefined, log: EntreeDuJournal[],
): MancheEnVol {
  let { pot, net, cible } = m;
  const mises = { ...m.mises };
  const out = [...m.out];
  const { outcome } = resolveSequencePotTurn(params, potTurnOf({ ...p, pot }, total, cible));
  const gagnant: TavernSeat | undefined = outcome.wins ? joueur : undefined;
  if (outcome.takes) {
    pot -= outcome.takes;
    mises[joueur.id] = (mises[joueur.id] ?? 0) - outcome.takes;
    net = potMouvement(net, joueur, outcome.takes);
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'reprise', joueur: { id: joueur.id, nom: joueur.label }, montant: outcome.takes }));
  }
  if (outcome.target != null) cible = outcome.target;
  if (outcome.out) out.push(joueur.id);
  if (outcome.choose) {
    // Ce que coûte le maintien dans la manche est PARAMÉTRÉ par la plage (`owes`), jamais supposé.
    const du = outcome.owes ?? p.stakeBrass;
    if (potRemet(get, net, joueur, du, choix)) {
      pot += du;
      mises[joueur.id] = (mises[joueur.id] ?? 0) + du;
      net = potMouvement(net, joueur, -du);
      log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'remise', joueur: { id: joueur.id, nom: joueur.label }, montant: du }));
    } else {
      out.push(joueur.id);
      log.push(entreeDeGeste({ id: joueur.id, nom: joueur.label }, { verbe: 'abandonnerLaManche' }));
    }
  }
  return potFinDeManche(seats, { pot, net, mises, out, cible, ...(gagnant ? { gagnant } : {}) }, log);
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un jeu de MISE : lit le tour clos, applique l'effet de
 * pot DÉCLARÉ par sa plage, puis tient la manche — « La manche continue jusqu'à ce que le pot soit
 * vide, ou jusqu'à ce qu'il n'y ait plus qu'un seul joueur en jeu, qui empoche alors toutes les
 * mises restant dans le pot. » (`NADJ 55 l.7`). La partie s'achève au nombre de manches déclaré.
 */
function potClose(ctx: SequenceCloseCtx<TavernPayload>): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, get().catalogue);
  const regles = game?.pot;
  const seats = p.seats;
  if (!game || !regles || !seats?.length) return { suite: 'fin', issue: 'egalite' };

  // MISE puis CIBLE (NADJ 55 l.7) : chaque joueur encore en jeu mise, et `mises` compte ce que
  // chacun a mis au pot courant.
  const cibleStep = mancheClose.participants.find((s) => s.kind === TAVERN_TARGET_KIND);
  if (cibleStep) {
    const ante = p.stakeBrass;
    const mises: Record<string, number> = {};
    let net = { ...(p.net ?? {}) };
    let pot = 0;
    for (const s of seats.filter((x) => !(p.out ?? []).includes(x.id))) {
      pot += ante;
      mises[s.id] = ante;
      net = potMouvement(net, s, -ante);
    }
    const cible = cibleStep.chosen != null ? Number(cibleStep.chosen) : potCibleDeLaSalle(regles);
    const joueur = garanti(seats[p.seat ?? 0], p.seat ?? 0, 'siège du pot');
    return {
      suite: 'poursuivre',
      chargeUtile: { ...p, net, pot, mises, target: cible },
      log: [
        entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'mise', manche: p.manche ?? 1, mise: ante, pot }),
        entreeDeGeste({ id: joueur.id, nom: joueur.label }, { verbe: 'annoncerLeNombre', nombre: cible }),
      ],
    };
  }

  const derniere = (kind: string): CascadeStep | undefined => mancheClose.participants.filter((s) => s.kind === kind).pop();
  const garde = derniere(TAVERN_KEEP_KIND);
  const tour = derniere(TAVERN_POT_KIND);
  const total = garde?.chosen && garde.chosen !== RELANCE_DU_POT ? Number(garde.chosen) : tour ? potTotalOf(tour) : null;
  const joueur = seats[p.seat ?? 0];
  if (total == null || !joueur) return { suite: 'fin', issue: potIssue(p) };

  const log: EntreeDuJournal[] = [];
  const choix = mancheClose.participants.find((s) => s.kind === TAVERN_FOLD_KIND)?.chosen;
  const { pot, net, mises, out, cible, gagnant } = potJoueTour(get, seq.parametres, p, seats, potMancheEnVol(p, regles.targetRange?.min ?? 0), joueur, total, choix, log);
  const gains = gagnant
    ? { ...(p.gains ?? {}), [gagnant.id]: (p.gains?.[gagnant.id] ?? 0) + 1 }
    : (p.gains ?? {});
  if (!gagnant && pot > 0) {
    const suivant = potProchain(seats, p.seat ?? 0, out);
    return { suite: 'poursuivre', chargeUtile: { ...p, pot, net, mises, out, target: cible, seat: suivant }, log };
  }
  const manche = (p.manche ?? 1) + 1;
  const suite: TavernPayload = { ...p, pot: 0, net, mises: {}, out: [], gains, target: null, manche, seat: 0 };
  if (manche > potManches(game, p)) return { suite: 'fin', issue: potIssue(suite), chargeUtile: suite, log };
  return { suite: 'poursuivre', chargeUtile: suite, log };
}

/** Ce qui termine une partie de MISE : son issue jouée, l'abandon du challenger (entre deux manches,
 *  pot vide), ou l'interruption anti-boucle du socle (`SEQUENCE_BORNE`). */
type FinDePot = 'issue' | 'abandon' | 'interruption';

/** INTERRUPTION : la manche en vol est ANNULÉE — chaque joueur, sorti ou non, reprend ce que `mises`
 *  compte pour lui (signé : une reprise dans le pot s'y déduit), et la somme rendue est le pot. */
function potRendLesMises(get: Get, p: TavernPayload): Record<string, number> {
  let rendu = { ...(p.net ?? {}) };
  for (const seat of p.seats ?? []) rendu = potMouvement(rendu, seat, p.mises?.[seat.id] ?? 0);
  if ((p.pot ?? 0) > 0) get().ecrireAuJournal(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'rendu', montant: p.pot ?? 0 }));
  return rendu;
}

/**
 * DÉNOUEMENT d'un jeu de MISE : les mouvements de la partie passent aux bourses — un gain crédite,
 * une perte débite, et rien ne bouge pour qui n'a ni gagné ni perdu. Le pot EN VOL n'existe qu'à
 * l'INTERRUPTION (`potRendLesMises`) ; le solde du challenger décide alors de l'issue affichée : une
 * bourse qui a bougé ne se raconte jamais « Égalité ».
 */
function potSettle(
  get: Get, set: Set, game: TavernGame, challenger: Combatant, p: TavernPayload,
  outcome: string, fin: FinDePot,
): void {
  const rendu = fin === 'interruption' ? potRendLesMises(get, p) : { ...(p.net ?? {}) };
  const solde = { ...p, net: rendu };
  const winner: TavernGameResult['winner'] = outcome === 'joueur' || outcome === 'adversaire'
    ? outcome
    : potIssue(solde);
  const abandon = fin === 'abandon';
  const manches = Math.max(abandon ? 0 : 1, (p.manche ?? 1) - 1);
  finalizeTavernGame(get, set, game, p, challenger, { winner, dr: { joueur: p.gains?.[p.challengerId] ?? 0, adversaire: 0 }, rounds: manches },
    {
      partie: { forme: 'pot', mise: p.stakeBrass, soldes: (p.seats ?? []).map((s) => ({ joueur: { id: s.id, nom: s.label }, montant: rendu[s.id] ?? 0 })) },
      abandon, verse: Object.fromEntries((p.seats ?? []).flatMap((s) => (s.hero && rendu[s.id] ? [[s.id, rendu[s.id]]] : []))),
    });
}

/** L'ÉGALITÉ QUI SE REMISE : chaque joueur remet sa mise ou abandonne (`potRemet`), puis la manche se rejoue. Un abandon
 *  donne la partie à l'autre ; deux, et chacun garde sa mise. NADJ 68 l.7 */
function egaliteRemisee(ctx: SequenceCloseCtx<TavernPayload>, p: TavernPayload): SequenceVerdict<TavernPayload> {
  const seats = p.seats ?? [];
  const sortis = seats.filter((s) => !potRemet(ctx.get, { [s.id]: -miseEngagee(p) }, s, p.stakeBrass,
    ctx.mancheClose.participants.find((e) => e.kind === TAVERN_FOLD_KIND && e.actorId === s.id)?.chosen));
  if (sortis.length) {
    const issue: TavernGameResult['winner'] = sortis.length > 1 ? 'egalite' : sortis[0].id === p.challengerId ? 'adversaire' : 'joueur';
    return { suite: 'fin', issue, chargeUtile: p, log: sortis.map((s) => entreeDeGeste({ id: s.id, nom: s.label }, { verbe: 'abandonnerLaManche' })) };
  }
  const engagee = miseEngagee(p) + p.stakeBrass;
  return {
    suite: 'poursuivre',
    chargeUtile: { ...p, mises: Object.fromEntries(seats.map((s) => [s.id, engagee])) },
    log: seats.map((s) => entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'remise', joueur: { id: s.id, nom: s.label }, montant: p.stakeBrass })),
  };
}

/**
 * RÉDUCTEUR DE CLÔTURE (socle) — LE SEUL juge d'une manche, quel que soit son montage :
 *  1. DR de manche de chaque camp = DR du jet (plafonné `drCap`) + Bonus de Caractéristique DÉCLARÉ
 *     (Bras de fer NADJ 57 l.7 : « à chaque tour, ajoutez votre Bonus de Force au nombre de DR ») ;
 *  2. vainqueur de la manche par `resolveTavernRound`, égalité DÉPARTAGÉE par le paramètre déclaré
 *     (Dominos NADJ 63 l.7) ;
 *  3. sans cible de cumul : la partie s'achève sur cette manche (variante rapide, NADJ 54 l.11), sauf l'égalité
 *     qui se remise (`egaliteRemisee`) ;
 *  4. avec cible : CUMUL par le socle (`sequenceCumulsDeLaManche` → `extendedTestStep`, LDB 12 l.174 — le DR
 *     du Round s'ajoute AVEC SON SIGNE, seul le TOTAL est planché à 0) jusqu'à `target`.
 * Ne mute rien : les effets de manche déclarés (famille 4) sont DÉCLENCHÉS par le socle sur les
 * porteurs que le verdict nomme.
 */
function tavernClose(ctx: SequenceCloseCtx<TavernPayload>): SequenceVerdict<TavernPayload> {
  const { seq } = ctx;
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, ctx.get().catalogue);
  if (game?.roundShape === 'thrower') return torchonClose(ctx);
  if (game?.roundShape === 'team') return tavernTeamClose(ctx, game);
  if (game?.roundShape === 'pot') return potClose(ctx);
  if (game?.roundShape === 'volley') return volleyClose(ctx);
  // CHOIX d'option d'une manche ORDINAIRE : la décision se pose, le jet suivra (l.26).
  const choix = ctx.mancheClose.participants.filter((s) => s.kind === TAVERN_CHOICE_KIND);
  if (game && choix.length && game.roundShape !== 'team') {
    const retenu = Object.fromEntries(choix.map((s) => [s.actorId ?? '', Number(s.chosen ?? 0)]));
    return { suite: 'poursuivre', chargeUtile: { ...p, choices: { ...(p.choices ?? {}), ...retenu } } };
  }
  if (game?.sides?.length) return sidesClose(ctx, game);
  if (game?.combined) return combinedClose(ctx, game);
  const sides = tavernSides(ctx);
  if (!game || !sides) return { suite: 'fin', issue: 'egalite' };

  const { gagnant: manche, dr, departage, seRemise } = issueDeLaManche(game, seq, sides);
  const lu = departage ? departageLu(seq.parametres.tieBreak, departage.joueur, departage.adversaire) : undefined;

  // PORTEURS des effets de manche (famille 4) : le vainqueur et le perdant de la manche (NADJ 57 l.7,
  // LDB 14 l.217), et tous les participants pour l'attrition d'intervalle (l.34). Aucun perdant sur égalité.
  const tous = [p.challengerId, ...(p.opponentId ?? p.ficheAdverseDeLaPartie ? [idAdverse(p)] : [])];
  const gagnantId = manche === 'joueur' ? p.challengerId : manche === 'adversaire' ? p.opponentId : undefined;
  const perdantId = manche === 'joueur' ? p.opponentId : manche === 'adversaire' ? p.challengerId : undefined;
  const seuil = seq.parametres.rounds?.echec?.dr;
  const jugesAuSeuil = seuil === undefined ? [] : [[p.challengerId, sides.joueur], [idAdverse(p), sides.adversaire]] as const;
  const porteurs = { enEchec: jugesAuSeuil.flatMap(([id, jet]) => (id && !jet.success && jet.sl <= seuil! ? [id] : [])), ...(gagnantId ? { vainqueurs: [gagnantId] } : {}), ...(perdantId ? { perdants: [perdantId] } : {}), tous, corpsACorpsRates: corpsACorpsRates(ctx.mancheClose, manche, p) };
  const suite = campsSansFiche(ctx, manche, porteurs.corpsACorpsRates);

  if (seq.parametres.target == null) {
    const jugee: TavernPayload = { ...suite, last: { dr, ...(lu ? { departage: lu } : {}) } };
    return { ...(seRemise ? egaliteRemisee(ctx, jugee) : { suite: 'fin', issue: manche, chargeUtile: jugee }), porteurs };
  }

  const avance = (camp: CampDeTaverne): number => (!seq.parametres.table ? dr[camp] : sides[camp].success ? sequenceTableRow(seq.parametres, dr[camp])?.points ?? 0 : 0);
  const { cumuls, atteints, perdants } = sequenceCumulsDeLaManche(seq, {
    [CAMP_PLAYER]: { success: sides.joueur.success, sl: avance(CAMP_PLAYER), isDouble: sides.joueur.isDouble },
    [CAMP_OPPONENT]: { success: sides.adversaire.success, sl: avance(CAMP_OPPONENT), isDouble: sides.adversaire.isDouble },
  });
  if (perdants.length) {
    const issue: TavernGameResult['winner'] = perdants.length > 1 ? 'egalite' : perdants[0] === CAMP_PLAYER ? 'adversaire' : 'joueur';
    return { suite: 'fin', issue, cumuls, chargeUtile: { ...suite, last: { dr } }, porteurs };
  }
  if (!atteints.length) return { suite: 'poursuivre', cumuls, chargeUtile: { ...suite, last: { dr } }, porteurs };
  const cp = cumuls[CAMP_PLAYER] ?? 0;
  const co = cumuls[CAMP_OPPONENT] ?? 0;
  const issue: TavernGameResult['winner'] = cp > co ? 'joueur' : co > cp ? 'adversaire' : 'egalite';
  return { suite: 'fin', issue, cumuls, chargeUtile: { ...suite, last: { dr } }, porteurs };
}

/** Le Test de l'option `opt` est-il un Test de Corps à corps. CRB 037 l.17 */
const estAuCorpsACorps = (opt: TavernOption): boolean => opt.test.skill?.id === weaponSkillId('melee');

/** Le camp du porteur `id` de la partie `p`. */
const campDuPorteur = (p: TavernPayload, id: string): CampDeTaverne =>
  ((p.teams ? p.teams.adversaire.includes(id) : id === p.opponentId) ? CAMP_OPPONENT : CAMP_PLAYER);

/** L'issue de la manche `manche` pour le camp `camp`. */
const issueDuCamp = (manche: TavernGameResult['winner'], camp: CampDeTaverne): IssueDOppose =>
  (manche === 'egalite' ? 'egalite' : manche === camp ? 'gagne' : 'perdu');

/** Les porteurs de la manche close `m` de la partie `p` dont le Test de Corps à corps est raté
 *  (`testDeCorpsACorpsRate`), sous l'issue `manche`. CRB 037 l.17 */
function corpsACorpsRates(m: SequenceCloseCtx<TavernPayload>['mancheClose'], manche: TavernGameResult['winner'], p: TavernPayload): string[] {
  const rate = (id: string | undefined, teste: CeQueTeste | undefined, jet: { success: boolean } | null | undefined): string[] =>
    (id && teste && 'skill' in teste && teste.skill?.id === weaponSkillId('melee')
      && testDeCorpsACorpsRate(!!jet?.success, issueDuCamp(manche, campDuPorteur(p, id))) ? [id] : []);
  return m.participants
    .filter((s) => s.kind === TAVERN_ROUND_KIND)
    .flatMap((s) => (s.participants
      ? s.participants.flatMap((r) => rate(r.id, r.teste, r.result))
      : rate(s.actorId, 'teste' in s ? s.teste : undefined, s.result)));
}

/** L'Avantage des CAMPS SANS FICHE (`TavernPayload.advantage` : habitué, figurants), par les MÊMES règles que le
 *  socle applique aux héros (`rounds.winner`, pertes de manche de `sequenceRoundOps`), sous le même gating ; un camp
 *  joue l'option de ses figurants (`optionOf`). #2333 ; LDB 14 l.217 ; CRB 037 l.17 */
function campsSansFiche(ctx: SequenceCloseCtx<TavernPayload>, manche: TavernGameResult['winner'], rates: readonly string[]): TavernPayload {
  const { seq } = ctx;
  const p = seq.chargeUtile;
  if (!seq.parametres.avantage) return p;
  const cat = ctx.get().catalogue;
  const game = findTavernGameById(p.gameId, cat);
  const auCorpsACorps = !!game && estAuCorpsACorps(optionOf(game, game.roundShape === 'team' ? undefined : p.choices?.[p.challengerId]));
  const sides = tavernSides(ctx);
  const rate = (camp: CampDeTaverne): boolean => auCorpsACorps && (sides
    ? testDeCorpsACorpsRate(sides[camp].success, issueDuCamp(manche, camp))
    : rates.some((id) => campDuPorteur(p, id) === camp));
  const lire = (camp: CampDeTaverne, fiche: Combatant | undefined): Elan => {
    const avant = p.advantage?.[camp] ?? ELAN_NUL;
    if (manche !== camp && groupAdvantage()) return avant;
    const apres = manche === camp
      ? avantageDeCampSansFiche(avant, seq.parametres.rounds?.winner ?? [], plafondDElan(fiche, cat), fiche, cat)
      : manche === 'egalite' ? elanApresPerte(avant, 1, 'finDeRound', fiche, cat) : elanApresPerte(avant, 'tout', 'opposeDeMeleePerdu', fiche, cat);
    return rate(camp) ? elanApresPerte(apres, 'tout', 'meleeRate', fiche, cat) : apres;
  };
  return { ...p, advantage: { [CAMP_PLAYER]: lire(CAMP_PLAYER, undefined), [CAMP_OPPONENT]: lire(CAMP_OPPONENT, tavernActor(ctx.get, p.opponentId)) } };
}

/** L'issue de la manche dont les effets mettent à terre un duelliste, ou les deux, hors d'action ou effondré
 *  (`SequenceRoundOps.effondrement`) : qui est à terre perd. EDO 43 l.156 ; NADJ 57 l.7 ; MyEdO/game#2876 */
function issueDesEffondres(get: Get, seq: SequenceState<TavernPayload>): { issue: string; log: EntreeDuJournal[] } | undefined {
  const { rounds } = seq.parametres;
  if (!rounds || seq.chargeUtile.teams) return undefined;
  const { catalogue: cat, flags, gameTime } = get();
  const tombes = CAMPS_DE_TAVERNE.flatMap((camp) => {
    const fiche = ficheDuCamp(get, seq.chargeUtile, camp);
    const vue = buildActorView(fiche, cat);
    const aTerre = !!fiche && (isOutOfAction(fiche, cat) || (!!rounds.effondrement && evalCondition(rounds.effondrement, { flags, gameTime, target: vue, caster: vue }, cat)));
    return aTerre ? [{ camp, id: fiche.id, nom: nomDe(fiche) }] : [];
  });
  if (!tombes.length) return undefined;
  return {
    issue: tombes.length > 1 ? 'egalite' : tombes[0].camp === CAMP_PLAYER ? CAMP_OPPONENT : CAMP_PLAYER,
    log: tombes.map(({ id, nom }) => entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'effondrement', joueur: { id, nom } })),
  };
}

/** Remet à zéro l'Avantage des sièges à fiche au dénouement (fin ou abandon). LDB 14 l.217, NADJ 57 l.7. */
function avantagesRemisAZero(get: Get, set: Set, p: TavernPayload, game: TavernGame): void {
  const ids = [p.challengerId, ...(p.opponentId ? [p.opponentId] : []), ...(game.team ? equipiers(get).map((h) => h.id) : [])];
  for (const id of ids) {
    const c = actorIn(get(), id);
    if (c) perdreLElan(c, 'tout', 'finDeRencontre', get().catalogue);
  }
  set(touchActors(get()));
}

/** DÉNOUEMENT (socle) : mise, modale de résultat, journal. */
function tavernSettle(get: Get, set: Set, seq: SequenceState<TavernPayload>, outcome: string): void {
  const p = seq.chargeUtile;
  const { game, challenger } = partieEnCours(get, p, 'dénouement de taverne');
  avantagesRemisAZero(get, set, p, game);
  const abandon = outcome === TAVERN_ABANDON;
  const issue = abandon ? CAMP_OPPONENT : outcome;
  const winner: TavernGameResult['winner'] = issue === 'joueur' || issue === 'adversaire' ? issue : 'egalite';
  // Manches JOUÉES : `seq.manche` est la dernière jouée (`SequenceDef.denouer`) ; un abandon peut n'en
  // compter aucune.
  const plancher = abandon ? 0 : 1;
  const rounds = Math.max(plancher, seq.manche);
  // JEU DE MISE : ce qui se solde, ce sont les BOURSES (NADJ 55 l.7) — chaque joueur repart avec ce que ses
  // manches lui ont laissé, jamais avec un écart de DR.
  if (game.roundShape === 'pot') {
    potSettle(get, set, game, challenger, p, issue, abandon ? 'abandon' : outcome === SEQUENCE_BORNE ? 'interruption' : 'issue');
    return;
  }
  const verse = tavernNetBrass(get, p, winner);
  // TORCHON (NADJ 64 l.7) : ce qui se compte, ce sont les POINTS d'équipe — jamais des DR ni des buts.
  if (game.roundShape === 'thrower') {
    const mien = seq.cumuls[CAMP_PLAYER] ?? 0;
    const sien = seq.cumuls[CAMP_OPPONENT] ?? 0;
    finalizeTavernGame(get, set, game, p, challenger, { winner, dr: { joueur: mien, adversaire: sien }, rounds }, { partie: { forme: 'torchon' }, abandon, verse });
    return;
  }
  // JEU D'ÉQUIPE : ce qui se dit à la fin, ce sont les BUTS (NADJ 65 l.9) — la somme de DR n'était que le
  // moyen de les marquer. Le score affiché est donc le compte de buts de chaque camp.
  if (game.roundShape === 'team') {
    const mien = seq.cumuls[CAMP_PLAYER] ?? 0;
    const sien = seq.cumuls[CAMP_OPPONENT] ?? 0;
    finalizeTavernGame(get, set, game, p, challenger, { winner, dr: { joueur: mien, adversaire: sien }, rounds }, { partie: { forme: 'equipe' }, abandon, verse });
    return;
  }
  // VOLÉE : ce qui se compte, ce sont les points acquis par les lancers (NADJ 58 l.9, NADJ 59 l.7, NADJ 60 l.7, NADJ 62 l.7).
  // CAMPS ASYMÉTRIQUES : ce sont les PIÈCES prises à l'autre camp (NADJ 56 l.7-10).
  const drJoueur = p.last?.dr.joueur ?? 0;
  const drAdversaire = p.last?.dr.adversaire ?? 0;
  if (game.combined) {
    const mien = seq.cumuls[CAMP_PLAYER] ?? 0;
    const sien = seq.cumuls[CAMP_OPPONENT] ?? 0;
    const tours = Math.max(plancher, (p.combined?.tour ?? 1) - 1);
    finalizeTavernGame(get, set, game, p, challenger, { winner, dr: { joueur: mien, adversaire: sien }, rounds: tours }, { partie: { forme: 'camps' }, abandon, verse });
    return;
  }
  if (game.roundShape === 'volley' || game.sides?.length) {
    // MANCHES ANNONCÉES = celles du passage de lancers, jamais les
    // tours internes de séquence : un lancer n'est pas une manche, et deux unités de narration pour
    // une seule partie, c'est une de trop.
    const manches = Math.max(plancher, (p.volley?.manche ?? 1) - (game.roundShape === 'volley' ? 1 : 0));
    const tours = game.sides?.length ? Math.max(plancher, rounds - 1) : manches;
    finalizeTavernGame(get, set, game, p, challenger, { winner, dr: { joueur: drJoueur, adversaire: drAdversaire }, rounds: tours },
      { partie: game.sides?.length ? { forme: 'camps' } : { forme: 'volee', ...(p.auxPoints ? { auxPoints: true as const } : {}) }, abandon, verse });
    return;
  }
  const departage = p.last?.departage;
  // TEST ÉTENDU : le total est le cumul de la séquence (LDB 12 l.174).
  const etendu = seq.parametres.target != null;
  const mien = etendu ? seq.cumuls[CAMP_PLAYER] ?? 0 : drJoueur;
  const sien = etendu ? seq.cumuls[CAMP_OPPONENT] ?? 0 : drAdversaire;
  finalizeTavernGame(get, set, game, p, challenger, { winner, dr: { joueur: mien, adversaire: sien }, rounds },
    { partie: etendu ? { forme: 'etendu' } : { forme: 'oppose', ...(departage ? { departage } : {}) }, abandon, verse });
}

/* ── LA VOLÉE : un PASSAGE de lancers en nombre fixe (famille 7 du socle) ────────────────────────
 * `NADJ 58 l.9` (trois coups, les quilles ÉCRÊTÉES à ce qu'il en reste), `NADJ 60 l.7` (cinq lancers, la
 * cible CHOISIE avant chacun), `NADJ 62 l.7` (trois fléchettes, un total EXACT), `NADJ 59 l.7` (trois boules, la
 * meilleure compte). Un tour de séquence = UN lancer d'UN lanceur : c'est la seule granularité qui
 * tienne, parce que la Difficulté du lancer suivant dépend de ce que celui-ci a produit (NADJ 58 l.9) et
 * qu'un dépassement coupe le passage en cours de route (NADJ 62 l.7).
 *
 * CE QUI VIT ICI : les deux lanceurs, l'ordre, les passages. CE QUI VIT AU
 * SOCLE : ce que RAPPORTE un lancer (effets DÉCLARÉS, `resolveSequenceThrow`), ce qu'un gain
 * DEVIENT face à une cible exacte (`sequenceThrowGain`), la ligne que désigne la réserve
 * (`sequenceThrowRow`), et la formule de score d'un camp (famille 3, `sequenceScoreOf`).
 *
 * NADJ 58 l.9.
 */

/** Kind de l'étape du LANCER d'une volée. */
const TAVERN_THROW_KIND = 'taverneLancer';
/** Kind de l'étape de CHOIX de la ligne visée (`pick: 'choix'`). */
const TAVERN_AIM_KIND = 'taverneLancerVisee';
/** Kind de l'étape de CHOIX du gain, quand l'effet du lancer en offre plusieurs. */
const TAVERN_GAIN_KIND = 'taverneLancerGain';
/** Kind de l'étape de CHOIX du camp mené par le challenger (famille 8). */
const TAVERN_SIDE_KIND = 'taverneCamp';
/** Kind de l'étape du dé qui désigne le danseur visé. */
const TAVERN_DANCER_KIND = 'taverneDanseur';
/** Kind de l'étape de CHOIX de la formule de la partie (`auxPoints`). NADJ 59 l.7 */
const TAVERN_FORMULA_KIND = 'taverneFormule';
/** Kind de l'étape de CHOIX du lancer adverse à écarter (`ecartage`). NADJ 59 l.7 */
const TAVERN_KNOCK_KIND = 'taverneEcartage';
/** Kind de l'étape de QUANTITÉ des DR dépensés à écarter. NADJ 59 l.7 */
const TAVERN_KNOCK_DR_KIND = 'taverneEcartageDR';
/** L'option de `TAVERN_KNOCK_KIND` qui garde ses DR. */
const GARDER_SES_DR = 'garder';
/** Kind de l'étape de la pièce de monnaie qui désigne le premier lanceur. */
const TAVERN_COIN_KIND = 'tavernePiece';

/** LE PASSAGE EN COURS d'une volée — qui lance, à quel rang, avec quelle réserve et quelle ligne. */
export interface TavernVolleyState {
  /** Rang du lanceur courant dans `throwers`. */
  seat: number;
  /** Rang du lancer dans le passage (1-based). */
  jet: number;
  /** Rang du passage complet (1-based). */
  manche: number;
  /** Réserve restante DU LANCEUR courant (écrêtage) — remise à neuf à chaque passage. */
  reserve?: number;
  /** Ligne VISÉE du lancer en cours (`pick: 'choix'`) ; absente = elle reste à désigner. */
  row?: number;
  /** Gains de chaque lancer du passage, PAR CAMP — la formule de camp les réduit à la clôture. */
  gains: Record<string, number[]>;
}

/** LES DEUX LANCEURS, dans l'ordre du passage : le challenger puis son vis-à-vis, que la pièce de monnaie inverse à 2
 *  quand la donnée tire l'ordre au sort (`pieceDuPremier`). NADJ 62 l.7 */
function volleyThrowers(get: Get, p: TavernPayload, piece?: number): NonNullable<TavernPayload['throwers']> {
  const mien = { id: p.challengerId, label: nomOuAbsence(actorIn(get(), p.challengerId), 'combattant', p.challengerId), camp: 'joueur' as const };
  const sien = {
    id: idAdverse(p), label: p.opponentName, camp: 'adversaire' as const,
    ...(p.opponentId ? {} : { value: p.opponentValue }),
  };
  return piece === 2 ? [sien, mien] : [mien, sien];
}

/** OUVERTURE d'une volée à l'ordre tiré au sort : la pièce de monnaie, à la porte des jets. NADJ 62 l.7 */
function pieceDuPremier(get: Get, seq: SequenceState<TavernPayload>, titre: PlayerText): SequenceRound<TavernPayload> {
  const p = seq.chargeUtile;
  const challenger = garanti(actorIn(get(), p.challengerId), p.challengerId, 'challenger de la volée');
  const [mien, sien] = volleyThrowers(get, p);
  const etape = garanti(dieStep({
    id: `${TAVERN_COIN_KIND}-${seq.manche}`, kind: TAVERN_COIN_KIND, icon: 'navigation/des', actorId: challenger.id,
    label: t('tavern.pieceDuPremier', { mien: mien.label, sien: sien.label }), spec: { n: 1, sides: 2 },
  }), p.challengerId, 'pièce de monnaie');
  return { title: titre, icon: 'navigation/des', steps: [etape], immediate: !surfaceOf(get, challenger.id) };
}

/** La LIGNE d'un lancer : celle que le lanceur a VISÉE, ou celle que DÉSIGNE la réserve restante. */
function volleyRow(v: SequenceVolleyRules, st: TavernVolleyState): { row?: SequenceVolleyRow; rowIndex?: number } {
  if (v.pick === 'choix') {
    const i = st.row ?? 0;
    const row = v.rows?.[i];
    return row ? { row, rowIndex: i } : {};
  }
  return v.pick === 'reserve' ? sequenceThrowRow(v, st.reserve ?? 0) : {};
}

/** Le score du passage `gains` pour `camp` : la formule DÉCLARÉE (famille 3) de ses lancers, ou, aux points, ceux de ses
 *  lancers qui passent le meilleur lancer adverse. NADJ 59 l.7 */
function scoreDuPassage(params: SequenceParams, p: TavernPayload, gains: TavernVolleyState['gains'], camp: string): number {
  const miens = gains[camp] ?? [];
  if (!p.auxPoints) return sequenceScoreOf(params.score?.[camp], miens);
  const aBattre = Math.max(0, ...(gains[campAdverse(camp)] ?? []));
  return miens.filter((dr) => dr > aBattre).length;
}

const campAdverse = (camp: string): CampDeTaverne => (camp === CAMP_PLAYER ? CAMP_OPPONENT : CAMP_PLAYER);

/** Un écartage : les DR que le lancer dépense contre le lancer adverse à `lancer` DR. */
interface Ecartage { lancer: number; depense: number }

/** Les lancers adverses que `gain` DR peuvent écarter, un par valeur, du plus haut au plus bas. NADJ 59 l.7 */
const lancersAEcarter = (v: SequenceVolleyRules, gains: TavernVolleyState['gains'], camp: string, gain: number): number[] =>
  (v.ecartage ? [...new Set(gains[campAdverse(camp)] ?? [])].filter((dr) => dr > 0 && dr <= gain).sort((a, b) => b - a) : []);

/** Les gains du passage après le lancer de `camp` à `gain` DR, `ecart` dépensé sur le lancer adverse. NADJ 59 l.7 */
function gainsApres(gains: TavernVolleyState['gains'], camp: string, gain: number, ecart: Ecartage | undefined): TavernVolleyState['gains'] {
  const adverse = [...(gains[campAdverse(camp)] ?? [])];
  if (ecart) adverse[adverse.indexOf(ecart.lancer)] -= ecart.depense;
  return { ...gains, [campAdverse(camp)]: adverse, [camp]: [...(gains[camp] ?? []), gain - (ecart?.depense ?? 0)] };
}

/** POLITIQUE de l'écartage : le moins de DR qui creuse le plus l'écart de score du passage, `undefined` quand rien ne le creuse. */
function politiqueDEcartage(params: SequenceParams, p: TavernPayload, gains: TavernVolleyState['gains'], camp: string, gain: number, lancers: readonly number[]): Ecartage | undefined {
  const marge = (e?: Ecartage) => {
    const apres = gainsApres(gains, camp, gain, e);
    return scoreDuPassage(params, p, apres, camp) - scoreDuPassage(params, p, apres, campAdverse(camp));
  };
  const essais = lancers.flatMap((lancer) => Array.from({ length: lancer }, (_, i) => ({ lancer, depense: i + 1 })));
  return essais.reduce<Ecartage | undefined>((mieux, e) => (marge(e) > marge(mieux) || (mieux && marge(e) === marge(mieux) && e.depense < mieux.depense) ? e : mieux), undefined);
}

/** SCORE VIVANT d'un camp : ce que ses passages CLOS lui ont acquis (l'ACCUMULATEUR du socle), plus
 *  celui du passage EN COURS (`scoreDuPassage`). La MÊME grandeur décide le
 *  dépassement de la cible exacte et le vainqueur — il n'y a pas deux comptes. */
function volleyScore(seq: SequenceState<TavernPayload>, camp: string): number {
  const p = seq.chargeUtile;
  return (seq.cumuls[camp] ?? 0) + scoreDuPassage(seq.parametres, p, p.volley?.gains ?? {}, camp);
}

/** POLITIQUE du gain pour un lanceur qu'aucun siège ne tient (habitué de la salle, cadence auto) : le
 *  plus GRAND gain qui ne dépasse pas la cible exacte, le plus PETIT à défaut. Le RAW laisse le choix
 *  au lanceur ; un jeu sans MJ ne s'en remet à personne, il déclare sa politique. */
function volleyPolitique(v: SequenceVolleyRules, turn: SequenceThrowTurn, choix: readonly number[]): number {
  const ordre = [...choix].sort((a, b) => b - a);
  const cible = v.exact;
  if (cible == null) return ordre[0] ?? 0;
  return ordre.find((n) => turn.points + n <= cible) ?? ordre[ordre.length - 1] ?? 0;
}

/** MÊME POLITIQUE sur une PLAGE libre (`NADJ 62 l.7`) : le plus grand nombre de la plage qui ne
 *  dépasse pas la cible exacte, son minimum à défaut. Sert au lanceur qu'aucun siège ne tient ET de
 *  valeur d'OUVERTURE du compteur pour celui qui saisit — la fenêtre s'ouvre donc sur le coup que le
 *  jeu jouerait, jamais sur une borne arbitraire. */
function volleyPolitiqueLibre(v: SequenceVolleyRules, turn: SequenceThrowTurn, plage: { min: number; max: number }): number {
  const cible = v.exact;
  if (cible == null) return plage.max;
  return Math.min(plage.max, Math.max(plage.min, cible - turn.points));
}

/** CE QUE PRODUIT le lancer clos — lu par l'APPLIER (qui propose le choix de gain) et par la CLÔTURE
 *  (qui l'applique) : une seule vérité, jamais deux calculs jumeaux. */
function volleyTurnOf(get: Get, seq: SequenceState<TavernPayload>, step: CascadeStep | BuiltCascadeStep):
{ camp: string; turn: SequenceThrowTurn; outcome: SequenceThrowOutcome } | undefined {
  const p = seq.chargeUtile;
  const v = seq.parametres.volley;
  const st = p.volley;
  const jet = step.participants?.[0];
  if (!v || !st || !jet || !estJete(jet.result)) return undefined;
  const camp = step.meta?.camp === CAMP_OPPONENT ? CAMP_OPPONENT : CAMP_PLAYER;
  const acteur = actorIn(get(), jet.id);
  const tr: TestResult = {
    roll: jet.result.roll, target: jet.result.target, sl: jet.result.sl,
    success: evaluateTest(jet.result.roll, cibleBrute(jet.result)).success, isDouble: isDoubleRoll(jet.result.roll),
    ...(jet.base != null ? { base: jet.base } : {}),
  };
  const turn: SequenceThrowTurn = {
    // Un échec décidé n'a pas de dé : aucun chiffre à lire. NADJ 62 l.7
    roll: jet.decidee?.issue === 'echec' ? 0 : tr.roll,
    // Le DR du lancer, plafond de manche et Bonus de Caractéristique compris (NADJ 58 l.9 : « ajoutez votre
    // Bonus de Capacité de Tir au nombre de DR obtenus ») — l'effet ne voit que ce total.
    sl: roundSL(tr, seq.parametres.drCap) + sequenceDrBonus(seq.parametres, acteur, p.opponentValue),
    success: tr.success,
    critique: tr.success && tr.isDouble,
    maladresse: !tr.success && tr.isDouble,
    ...(st.reserve != null ? { reserve: st.reserve } : {}),
    points: volleyScore(seq, camp),
    ...volleyRow(v, st),
    rows: v.rows ?? [],
    ecartDesUnites: p.specials?.[jet.id]?.find((s) => s.effet === 'unites')?.ecart,
  };
  return { camp, turn, outcome: resolveSequenceThrow(v, turn) };
}

/** FABRIQUE d'un tour de VOLÉE : la ligne à viser tant qu'elle n'est pas désignée, le lancer ensuite. */
function volleyRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const cat = get().catalogue;
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, cat);
  const v = game?.volley;
  if (!game || !v) return undefined;
  if (v.ordre === 'tirage' && !p.throwers?.length) return pieceDuPremier(get, seq, dataLabel(game.label));
  if (v.auxPoints && p.auxPoints === undefined && surfaceDuChoix(get, p.challengerId)) {
    const etape = choiceStep({
      id: `${TAVERN_FORMULA_KIND}-${seq.manche}`, kind: TAVERN_FORMULA_KIND, icon: 'navigation/des', actorId: p.challengerId,
      label: t('tavern.formuleChoix', { who: nomOuAbsence(actorIn(get(), p.challengerId), 'combattant', p.challengerId) }),
      options: [{ key: 'simple', label: t('tavern.formuleSimple') }, { key: 'points', label: t('tavern.formuleAuxPoints', { manches: v.auxPoints.manches }) }],
      defaultChoice: 'simple',
    });
    if (etape) return { title: dataLabel(game.label), icon: 'navigation/des', steps: [etape] };
  }
  const throwers = p.throwers?.length ? p.throwers : volleyThrowers(get, p);
  const st: TavernVolleyState = p.volley
    ?? { seat: 0, jet: 1, manche: 1, gains: {}, ...(v.reserve != null ? { reserve: v.reserve } : {}) };
  const lanceur = throwers[st.seat];
  if (!lanceur) return undefined;
  const base: TavernPayload = { ...p, throwers, volley: st };
  const heros = actorIn(get(), lanceur.id);
  const titre = t('tavern.volleyTour', { who: lanceur.label, n: st.jet, total: v.throws });
  const stake = enjeuDeLaPartie(game, p, cat);

  // 1) LA LIGNE VISÉE : « avant de lancer un anneau, choisissez une cible » (NADJ 60 l.7) — la décision
  //    précède le jet, dont elle règle la Difficulté ET les points.
  if (v.pick === 'choix' && st.row == null) {
    const lignes = v.rows ?? [];
    if (!lignes.length) return undefined;
    const id = `${TAVERN_AIM_KIND}-${seq.manche}`;
    if (heros && surfaceDuChoix(get, heros.id)) {
      const etape = choiceStep({
        id, kind: TAVERN_AIM_KIND, icon: 'navigation/des',
        label: t('tavern.volleyViseChoix', { who: lanceur.label }),
        actorId: heros.id,
        // Le `detail` d'une option ne descend qu'en attribut `title` (`OptionChooser`) : muet au
        // doigt comme au lecteur d'écran. Ce qui DÉCIDE du choix — les points et la Difficulté —
        // entre donc dans le LIBELLÉ visible.
        options: lignes.map((r, i) => ({
          key: String(i),
          label: t('tavern.volleyViseOption', {
            cible: r.label, points: r.points ?? 0,
            difficulte: libelleDeDifficulte(difficulteDuSiege(base, r.difficulty ?? difficulteDeBase(game), lanceur.id), coeurDeLaPartie(get().catalogue)),
          }),
        })),
        defaultChoice: '0',
      });
      if (etape) return { title: titre, icon: 'navigation/des', steps: [etape], chargeUtile: base };
    }
    // POLITIQUE des lanceurs qu'aucun siège ne tient : la PREMIÈRE ligne déclarée (patron `optionOf`).
    const etape = displayStep({
      id, kind: TAVERN_AIM_KIND, icon: 'navigation/des',
      label: t('tavern.volleyVise', { who: lanceur.label, cible: lignes[0].label }),
      ...(heros ? { actorId: heros.id } : { worldOwner: true as const }),
      meta: { row: 0 },
    });
    return { title: titre, icon: 'navigation/des', steps: [etape], immediate: true, chargeUtile: base };
  }

  // 2) LE LANCER — monté par les monteurs CANONIQUES : sur la FICHE d'un héros, en valeur de table
  //    pour un habitué de la salle, dont la fiche (`pnjAuProfil`) ne suit pas la séquence : sa valeur en est dérivée à l'ouverture (`opponentValue`).
  const ligne = volleyRow(v, st);
  const difficulty = difficulteDuSiege(base, ligne.row?.difficulty ?? difficulteDeBase(game), lanceur.id);
  const test = tavernTestSpec(game);
  const rowJet: BatchParticipant = heros
    ? {
      id: lanceur.id, label: testSkillLabel(test, cat) ?? game.label, teste: test,
      difficulty, result: null, interactive: true,
      ...rollStep({ actor: heros, test, difficulty }, cat),
    }
    : figurantRow(get, lanceur.id, lanceur.label, lanceur.value ?? p.opponentValue, { test: { ...enOption(test).test, difficulty } }, ELAN_NUL);
  const rows: BatchParticipant[] = [surfaceRow(get, heros?.id, rowJet)];
  const band = bandStep({
    id: `${TAVERN_THROW_KIND}-${seq.manche}`,
    kind: TAVERN_THROW_KIND,
    icon: 'navigation/des',
    label: ligne.row
      ? t('tavern.volleyLancerVise', { jeu: game.label, cible: ligne.row.label })
      : t('tavern.volleyLancer', { jeu: game.label, n: st.jet, total: v.throws }),
    stake,
    meta: { gameId: game.id, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round: seq.manche, camp: lanceur.camp },
  }, rows);
  if (!band) return undefined;
  return { title: titre, icon: 'navigation/des', steps: [band], immediate: !rows.some((r) => r.interactive), chargeUtile: base };
}

/** ISSUE d'une volée : le camp au plus haut score ; à ÉGALITÉ, le départage DÉCLARÉ tranche (famille
 *  1bis du socle, `resolveSequenceTie`) — jamais une égalité recodée ici. Boules déclare `nul`
 *  (« en cas d'égalité, la partie se solde par un match nul », NADJ 59 l.7) ; un jeu de lancers N+1 qui
 *  déclarerait un autre départage serait donc SERVI, pas ignoré. Une volée n'oppose pas deux jets
 *  mais deux SCORES : ce sont eux qui sont soumis au départage. */
function volleyIssue(params: SequenceParams, mien: number, sien: number): TavernGameResult['winner'] {
  if (mien > sien) return 'joueur';
  if (sien > mien) return 'adversaire';
  const departage = resolveSequenceTie(params.tieBreak, { roll: 0, sl: mien }, { roll: 0, sl: sien });
  return departage === 'a' ? 'joueur' : departage === 'b' ? 'adversaire' : 'egalite';
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un tour de VOLÉE : lit le lancer clos, applique l'effet DÉCLARÉ de sa forme,
 * puis fait avancer le passage — lancer suivant, lanceur suivant, manche suivante. La partie s'achève
 * sur la cible EXACTE atteinte (NADJ 62 l.7) ou au bout des passages déclarés (NADJ 59 l.7, NADJ 60 l.7).
 */
function volleyClose(ctx: SequenceCloseCtx<TavernPayload>): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const v = seq.parametres.volley;
  const piece = mancheClose.participants.find((s) => s.kind === TAVERN_COIN_KIND)?.de?.result;
  if (piece) return { suite: 'poursuivre', chargeUtile: { ...p, throwers: volleyThrowers(get, p, piece.total) }, log: [] };
  const formule = mancheClose.participants.find((s) => s.kind === TAVERN_FORMULA_KIND);
  if (formule) return { suite: 'poursuivre', chargeUtile: { ...p, auxPoints: formule.chosen === 'points' }, log: [] };
  const st = p.volley;
  if (!v || !st) return { suite: 'fin', issue: 'egalite' };
  const lanceur = garanti(p.throwers?.[st.seat], st.seat, 'lanceur de volée');

  // 1) LA LIGNE VISÉE se pose ; le lancer suivra (sa Difficulté en dépend).
  const vise = mancheClose.participants.find((s) => s.kind === TAVERN_AIM_KIND);
  if (vise) {
    const i = Number(vise.chosen ?? vise.meta?.row ?? 0);
    const ligne = v.rows?.[i];
    return {
      suite: 'poursuivre',
      chargeUtile: { ...p, volley: { ...st, row: i } },
      log: ligne ? [entreeDeGeste({ id: lanceur.id, nom: lanceur.label }, { verbe: 'viserLaRangee', rangee: dataLabel(ligne.label) })] : [],
    };
  }

  const band = mancheClose.participants.find((s) => s.kind === TAVERN_THROW_KIND);
  const lu = band ? volleyTurnOf(get, seq, band) : undefined;
  if (!lu) return { suite: 'fin', issue: volleyIssue(seq.parametres, volleyScore(seq, CAMP_PLAYER), volleyScore(seq, CAMP_OPPONENT)) };

  // 2) LE GAIN : celui que le lanceur a tranché quand le RAW le lui laisse — une valeur ÉLUE parmi
  //    celles que le dé offre (`chosen`) ou un nombre SAISI dans la plage libre (`amount`) — celui de
  //    sa politique sinon ; puis ce que ce gain DEVIENT face à la cible exacte (socle, famille 7).
  const decision = mancheClose.participants.find((s) => s.kind === TAVERN_GAIN_KIND);
  const libre = lu.outcome.libre;
  const brut = libre
    ? (decision?.amount != null ? decision.amount : volleyPolitiqueLibre(v, lu.turn, libre))
    : lu.outcome.choix?.length
      ? (decision?.chosen != null ? Number(decision.chosen) : volleyPolitique(v, lu.turn, lu.outcome.choix))
      : (lu.outcome.gain ?? 0);
  const fin = sequenceThrowGain(v, lu.turn, brut);
  const gain = fin.gain ?? 0;
  const lanceurDesigne = { id: lanceur.id, nom: lanceur.label };
  const log = [entreeDeCompte(fin.ends
    ? { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: lanceurDesigne, depasse: v.exact ?? 0 }
    : { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: lanceurDesigne, gain })];

  const vises = lancersAEcarter(v, st.gains, lu.camp, gain);
  const boule = mancheClose.participants.find((s) => s.kind === TAVERN_KNOCK_KIND)?.chosen;
  const ecart = boule === undefined || boule === null ? politiqueDEcartage(seq.parametres, p, st.gains, lu.camp, gain, vises)
    : boule === GARDER_SES_DR ? undefined
      : { lancer: Number(boule), depense: mancheClose.participants.find((s) => s.kind === TAVERN_KNOCK_DR_KIND)?.amount ?? 1 };
  if (ecart) log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'ecartage', lanceur: lanceurDesigne, ...ecart }));
  const gains = v.ecartage ? gainsApres(st.gains, lu.camp, gain, ecart) : { ...st.gains, [lu.camp]: [...(st.gains[lu.camp] ?? []), gain] };
  const reserve = st.reserve != null ? Math.max(0, st.reserve - gain) : undefined;
  // FIN DU PASSAGE : ses lancers sont épuisés, le dépassement l'a coupé (NADJ 62 l.7 : « votre tour est
  // terminé »), ou il ne reste plus rien à prendre.
  const finPassage = !!fin.ends || st.jet >= v.throws || (reserve != null && reserve <= 0);
  let apres: TavernVolleyState = finPassage
    ? { seat: st.seat + 1, jet: 1, manche: st.manche, gains, ...(v.reserve != null ? { reserve: v.reserve } : {}) }
    : { seat: st.seat, jet: st.jet + 1, manche: st.manche, gains, ...(reserve != null ? { reserve } : {}) };

  let cumuls = { ...seq.cumuls };
  if (apres.seat >= (p.throwers?.length ?? 2)) {
    // MANCHE CLOSE : la formule de la partie (`scoreDuPassage`) réduit les gains du passage en score
    // acquis — somme pour qui compte ses points, meilleur lancer pour qui ne garde que sa boule.
    cumuls = {
      ...cumuls,
      [CAMP_PLAYER]: (cumuls[CAMP_PLAYER] ?? 0) + scoreDuPassage(seq.parametres, p, apres.gains, CAMP_PLAYER),
      [CAMP_OPPONENT]: (cumuls[CAMP_OPPONENT] ?? 0) + scoreDuPassage(seq.parametres, p, apres.gains, CAMP_OPPONENT),
    };
    apres = { seat: 0, jet: 1, manche: st.manche + 1, gains: {}, ...(v.reserve != null ? { reserve: v.reserve } : {}) };
  }

  const suite: TavernPayload = { ...p, volley: apres };
  const etat = { ...seq, cumuls, chargeUtile: suite } as SequenceState<TavernPayload>;
  const mien = volleyScore(etat, CAMP_PLAYER);
  const sien = volleyScore(etat, CAMP_OPPONENT);
  const chargeUtile: TavernPayload = { ...suite, last: { dr: { joueur: mien, adversaire: sien } } };
  // CIBLE EXACTE (NADJ 62 l.7) : le camp qui la touche conclut — un seul lancer tombe à la fois.
  if (v.exact != null && (mien === v.exact || sien === v.exact)) {
    return { suite: 'fin', issue: mien === v.exact ? 'joueur' : 'adversaire', cumuls, chargeUtile, log };
  }
  const manches = p.auxPoints ? v.auxPoints?.manches : v.manches;
  if (manches != null && apres.manche > manches) {
    return { suite: 'fin', issue: volleyIssue(seq.parametres, mien, sien), cumuls, chargeUtile, log };
  }
  return { suite: 'poursuivre', cumuls, chargeUtile, log };
}

/* ── LES CAMPS ASYMÉTRIQUES (Alvatafl, `NADJ 56 l.7-10`) ───────────────────────────────────────
 * « Le total obtenu par le joueur elfe indique combien de pièces naines sont prises ce tour. Le total
 * obtenu par le joueur nain est divisé par quatre (arrondi au supérieur) pour indiquer combien de
 * pièces elfes sont prises ce tour. […] Sinon, le premier camp à prendre plus de la moitié des pièces
 * de son adversaire l'emporte. Si les deux équipes atteignent la condition gagnante dans le même
 * tour, la partie se solde par un match nul. »
 *
 * LE CAMP MENÉ n'est dit par aucune ligne de la source : il est CHOISI par le challenger (credo « pas
 * de MJ » — jamais un défaut silencieux), le premier déclaré quand aucun siège ne le tient.
 * LE MOMENT de la condition de Critique (« le nombre de pièces elfes que vous avez prises ») se lit
 * sur les prises du camp CE TOUR COMPRIS : c'est le tour du Critique qui les compte.
 */

/** OUVERTURE d'une partie à camps asymétriques : le challenger annonce le camp qu'il mène. */
function sideRound(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const sides = game.sides ?? [];
  const challenger = actorIn(get(), seq.chargeUtile.challengerId);
  if (!challenger || !sides.length) return undefined;
  const id = `${TAVERN_SIDE_KIND}-${seq.manche}`;
  const titre = t('tavern.sideTitre', { jeu: game.label });
  if (surfaceDuChoix(get, challenger.id)) {
    const etape = choiceStep({
      id, kind: TAVERN_SIDE_KIND, icon: 'navigation/des',
      label: t('tavern.sideChoix', { who: nomDe(challenger) }),
      actorId: challenger.id,
      options: sides.map((s) => ({ key: s.id, label: dataLabel(s.label), detail: t('tavern.sidePieces', { pieces: s.pieces }) })),
      defaultChoice: sides[0].id,
    });
    if (etape) return { title: titre, icon: 'navigation/des', steps: [etape] };
  }
  const etape = displayStep({
    id, kind: TAVERN_SIDE_KIND, icon: 'navigation/des',
    label: t('tavern.side', { who: nomDe(challenger), camp: sides[0].label }),
    actorId: challenger.id,
    meta: { side: sides[0].id },
  });
  return { title: titre, icon: 'navigation/des', steps: [etape], immediate: true };
}

/** Le camp MENÉ par le challenger, et celui d'en face. */
function sidesOf(game: TavernGame, p: TavernPayload): { mien: SequenceSide; sien: SequenceSide } | undefined {
  const sides = game.sides ?? [];
  if (sides.length < 2) return undefined;
  const mien = sides.find((s) => s.id === p.side) ?? sides[0];
  const sien = sides.find((s) => s.id !== mien.id)!;
  return { mien, sien };
}

/** RÉDUCTEUR DE CLÔTURE d'une manche à camps asymétriques (`NADJ 56 l.7-10`). */
function sidesClose(ctx: SequenceCloseCtx<TavernPayload>, game: TavernGame): SequenceVerdict<TavernPayload> {
  const { seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const camps = sidesOf(game, p);
  if (!camps) return { suite: 'fin', issue: 'egalite' };
  const choix = mancheClose.participants.find((s) => s.kind === TAVERN_SIDE_KIND);
  if (choix) {
    const id = String(choix.chosen ?? choix.meta?.side ?? camps.mien.id);
    const elu = (game.sides ?? []).find((s) => s.id === id) ?? camps.mien;
    const challenger = garanti(actorIn(ctx.get(), p.challengerId), p.challengerId, 'choix de camp');
    return {
      suite: 'poursuivre',
      chargeUtile: { ...p, side: elu.id },
      log: [entreeDeGeste({ id: challenger.id, nom: nomDe(challenger) }, { verbe: 'menerLeCamp', camp: { id: elu.id, nom: elu.label } })],
    };
  }
  const jets = tavernSides(ctx);
  if (!jets) return { suite: 'fin', issue: 'egalite' };
  const { mien, sien } = camps;
  const total = (tr: TestResult, acteur: Combatant | undefined, nue?: number): number =>
    roundSL(tr, seq.parametres.drCap) + sequenceDrBonus(seq.parametres, acteur, nue);
  const prise = (t2: number, side: SequenceSide): number => Math.max(0, Math.ceil(t2 / Math.max(1, side.div)));
  const cumuls = {
    [CAMP_PLAYER]: (seq.cumuls[CAMP_PLAYER] ?? 0) + prise(total(jets.joueur, jets.acteurDuJoueur), mien),
    [CAMP_OPPONENT]: (seq.cumuls[CAMP_OPPONENT] ?? 0) + prise(total(jets.adversaire, jets.acteurDeLAdversaire, p.opponentValue), sien),
  };
  // VICTOIRE AU CRITIQUE, sous la condition DÉCLARÉE du camp : le dé des unités, multiplié par ce que
  // le camp porte, ne dépasse pas ce qu'il a pris.
  const auCritique = (tr: TestResult, side: SequenceSide, pris: number): boolean =>
    tr.success && isDoubleRoll(tr.roll) && (tr.roll % 10) * Math.max(1, side.facteur) <= pris;
  const critMien = auCritique(jets.joueur, mien, cumuls[CAMP_PLAYER]);
  const critSien = auCritique(jets.adversaire, sien, cumuls[CAMP_OPPONENT]);
  // « plus de la moitié des pièces de son adversaire » : STRICTEMENT plus.
  const gagneMien = critMien || cumuls[CAMP_PLAYER] > sien.pieces / 2;
  const gagneSien = critSien || cumuls[CAMP_OPPONENT] > mien.pieces / 2;
  const chargeUtile: TavernPayload = { ...p, last: { dr: { joueur: cumuls[CAMP_PLAYER], adversaire: cumuls[CAMP_OPPONENT] } } };
  const log: EntreeDuJournal[] = [entreeDeCompte({
    flux: 'jeuDeTaverne', quoi: 'prises', jeu: { category: 'tavernGames', id: game.id },
    prises: {
      [CAMP_PLAYER]: { cote: { id: mien.id, nom: mien.label }, prises: cumuls[CAMP_PLAYER], ...(critMien ? { critique: true } : {}) },
      [CAMP_OPPONENT]: { cote: { id: sien.id, nom: sien.label }, prises: cumuls[CAMP_OPPONENT], ...(critSien ? { critique: true } : {}) },
    },
  })];
  if (!gagneMien && !gagneSien) return { suite: 'poursuivre', cumuls, chargeUtile, log };
  return {
    suite: 'fin',
    issue: gagneMien && gagneSien ? 'egalite' : gagneMien ? 'joueur' : 'adversaire',
    cumuls: cumuls, chargeUtile, log,
  };
}

/* ── LE TEST COMBINÉ À CONSÉQUENCES DISTINCTES (Cerevis, `NADJ 61 l.9`) ────────────────────────
 * « à chaque tour de Cerevis, chaque joueur effectue un Test combiné d'**Initiative** et de **Pari
 * Accessible (+20)**. Le joueur qui a obtenu le moins de DR à son Test de **Pari** perd le tour, et
 * doit marquer une chouette. En cas d'échec du Test d'Initiative, le joueur utilise accidentellement
 * le nom correct d'une des cartes et doit prendre une grosse gorgée. Pour chaque 3 Tests d'Initiative
 * auxquels vous échouez et pour chaque 2 chouettes que vous effacez, faites un Test de **Résistance à
 * l'alcool Intermédiaire (+0)**. »
 *
 * UN SEUL DÉ, DEUX LECTURES (`LDB 12 l.202-208`) : le jet du tour est celui de la première lecture
 * (le Test que la manche joue déjà) ; la seconde se juge sur LE MÊME dé quand il tombe
 * (`jeterLeCombine`) — aucun second tirage n'existe.
 *
 * CE QUE LA FENÊTRE MONTRE : SES DEUX cibles. La rangée porte sa seconde lecture (`second`,
 * `noyau/pendings/`) — annoncée AVANT le dé, tranchée avec lui (`cascade.secondReadOf`, la lecture même
 * de la clôture) et rendue sous la ligne du jet. C'est une zone du
 * contrat d'affichage, pas un montage de taverne : tout jet à deux lectures en hérite.
 *
 * EFFACER UNE CHOUETTE est un GESTE DU JOUEUR : « chaque chouette est effacé lorsque le joueur boit
 * une demi-chope de bière » (l.88) — la source dit le prix, pas le moment. Le moment revient donc au
 * joueur (règle 7), par une fenêtre de choix en ouverture de tour.
 *
 * NADJ 61 l.7-9.
 */

/** Kind de l'étape de CHOIX « effacer une marque » (NADJ 61 l.7). */
const TAVERN_ERASE_KIND = 'taverneEffacement';

/** LE COMPTE d'un camp dans un jeu à Test combiné : ses échecs de seconde lecture et ses effacements.
 *  Les MARQUES, elles, sont l'ACCUMULATEUR PAR CAMP du socle (`SequenceState.cumuls`). */
export interface TavernCombinedState {
  echecs: Record<CampDeTaverne, number>;
  effacements: Record<CampDeTaverne, number>;
  tour: number;
  /** La question de l'effacement est POSÉE pour ce tour (elle ne se repose pas au même tour). */
  efface?: boolean;
  /** Camps qui doivent encore jouer leur Test avant la suite du tour ou de la partie. */
  echeances?: CampDeTaverne[];
}

/** Compte NEUF (aucun camp n'a rien marqué). */
function combinedInit(): TavernCombinedState {
  return { echecs: { joueur: 0, adversaire: 0 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1 };
}

/** La fiche du camp `camp` : le challenger, ou son vis-à-vis, que porte la partie quand la salle le donne. */
function ficheDuCamp(get: Get, p: TavernPayload, camp: CampDeTaverne): Combatant | undefined {
  return camp === CAMP_PLAYER
    ? tavernActor(get, p.challengerId)
    : p.ficheAdverseDeLaPartie ?? tavernActor(get, p.opponentId);
}

function regleDEcheance(seq: SequenceState<TavernPayload>, game: TavernGame) {
  const regles = seq.parametres.combined;
  if (!regles) return undefined;
  const test = regles.test ?? (regles.ops?.length || regles.opsSurReussite?.length ? game.combined?.test : undefined);
  return test ? { test, ops: regles.ops, opsSurReussite: regles.opsSurReussite } : undefined;
}

/** NADJ 61 l.9 */
function combinedPenaltyRound(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const camp = p.combined?.echeances?.[0];
  const regles = regleDEcheance(seq, game);
  const acteur = camp && ficheDuCamp(get, p, camp);
  if (!acteur || !regles) return undefined;
  if (actorIn(get(), acteur.id)) for (const l of verreDeLaSanction(get, acteur, regles)) get().ecrireAuJournal(l);
  const step = sanctionDeTaverneStep(seq, game, acteur, regles, undefined, get().catalogue);
  return step && {
    title: step.label ?? dataLabel(game.label), icon: 'navigation/des', steps: [step], immediate: !surfaceDuJet(get, acteur.id),
  };
}

function combinedBoit(get: Get, set: Set, seq: SequenceState<TavernPayload>, step: CascadeStep): EntreeDuJournal[] {
  const p = seq.chargeUtile;
  const camp = p.combined?.echeances?.[0];
  const game = findTavernGameById(p.gameId, get().catalogue);
  if (!camp || !game || !step.result) return [];
  const regles = regleDEcheance(seq, game);
  const ops = step.result.success ? regles?.opsSurReussite : regles?.ops;
  const acteur = ficheDuCamp(get, p, camp);
  if (!ops?.length || !acteur || acteur.id !== step.actorId) return [];

  const acteurDuBanc = actorIn(get(), acteur.id);
  const buveur = acteurDuBanc ?? structuredClone(acteur);
  const lignes = effetsDeLaSanction(get, set, game.id, buveur, ops, step.result);
  if (p.ficheAdverseDeLaPartie) setSequenceChargeUtile(get, set, { ...p, ficheAdverseDeLaPartie: buveur });
  else if (!acteurDuBanc) garderLesFichesDesPnj(get, set, [buveur]);
  return lignes;
}

/** ÉCHÉANCE d'un compteur : l'intervalle DÉCLARÉ est-il atteint à ce compte ? (NADJ 61 l.9 : « pour chaque 3
 *  Tests […] auxquels vous échouez »). Intervalle absent ou nul : chaque unité échoit. */
function combinedEcheance(compte: number, intervalle: number | undefined): boolean {
  const pas = Math.max(1, intervalle ?? 1);
  return compte > 0 && compte % pas === 0;
}

/** NADJ 61 l.7 */
function combinedEraseRound(get: Get, seq: SequenceState<TavernPayload>, game: TavernGame): SequenceRound<TavernPayload> | undefined {
  const etat = seq.chargeUtile.combined ?? combinedInit();
  const steps = CAMPS_DE_TAVERNE.flatMap((camp) => {
    const acteur = ficheDuCamp(get, seq.chargeUtile, camp);
    const marques = seq.cumuls[camp] ?? 0;
    if (!acteur || marques <= 0 || !surfaceDuChoix(get, acteur.id)) return [];
    const etape = choiceStep({
      id: `${TAVERN_ERASE_KIND}-${seq.manche}-${camp}`,
      kind: TAVERN_ERASE_KIND,
      label: t('tavern.cerevisEffaceChoix', { who: nomDe(acteur), marques, s: pluriel(marques) }),
      icon: 'navigation/des',
      actorId: acteur.id,
      options: [
        { key: 'efface', label: t('tavern.cerevisEfface') },
        { key: 'garde', label: t('tavern.cerevisGarde') },
      ],
      defaultChoice: 'garde',
    });
    return etape ? [etape] : [];
  });
  return steps.length ? { title: t('tavern.cerevisTour', { jeu: game.label, n: etat.tour }), icon: 'navigation/des', steps } : undefined;
}

function nombreDeToursCombines(regles: SequenceCombinedRules): number {
  return Math.max(1, Math.ceil(regles.tours ?? 1));
}

function combinedVerdict(
  get: Get,
  p: TavernPayload,
  regles: SequenceCombinedRules,
  etat: TavernCombinedState,
  cumuls: Record<string, number>,
  log: EntreeDuJournal[],
): SequenceVerdict<TavernPayload> {
  const chargeUtile = { ...p, combined: etat };
  if (etat.echeances?.length) return { suite: 'poursuivre', cumuls, chargeUtile, log };

  const arret = regles.stopCondition;
  const sousLaTable = arret
    ? CAMPS_DE_TAVERNE.map((camp) => ficheDuCamp(get, p, camp)).find((c) => c && hasCondition(c, arret, get().catalogue))
    : undefined;
  if (!sousLaTable && etat.tour <= nombreDeToursCombines(regles)) return { suite: 'poursuivre', cumuls, chargeUtile, log };
  if (sousLaTable) log.push(entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'sousLaTable', joueur: { id: sousLaTable.id, nom: nomDe(sousLaTable) } }));
  const mien = cumuls[CAMP_PLAYER] ?? 0;
  const sien = cumuls[CAMP_OPPONENT] ?? 0;
  const issue = mien < sien ? CAMP_PLAYER : sien < mien ? CAMP_OPPONENT : 'egalite';
  return { suite: 'fin', issue, cumuls, chargeUtile, log };
}

/** NADJ 61 l.7-9 */
function combinedClose(ctx: SequenceCloseCtx<TavernPayload>, game: TavernGame): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const regles = seq.parametres.combined;
  if (!regles) return { suite: 'fin', issue: 'egalite' };
  const etat = p.combined ?? combinedInit();
  if (etat.echeances?.length) {
    return combinedVerdict(get, p, regles, { ...etat, echeances: etat.echeances.slice(1) }, seq.cumuls, []);
  }

  const log: EntreeDuJournal[] = [];
  const marques = { ...seq.cumuls };
  const echeances: CampDeTaverne[] = [];
  const sanction = regleDEcheance(seq, game);
  const noterEcheance = (camp: CampDeTaverne, nombre: number, intervalle: number | undefined): void => {
    if (!sanction || !combinedEcheance(nombre, intervalle)) return;
    echeances.push(camp);
  };

  const effacementsJoues = mancheClose.participants.filter((s) => s.kind === TAVERN_ERASE_KIND);
  if (effacementsJoues.length) {
    const effacements = { ...etat.effacements };
    for (const camp of CAMPS_DE_TAVERNE) {
      const acteur = ficheDuCamp(get, p, camp);
      if (!acteur || !effacementsJoues.some((s) => s.actorId === acteur.id && s.chosen === 'efface')) continue;
      marques[camp] = Math.max(0, (marques[camp] ?? 0) - 1);
      effacements[camp] += 1;
      log.push(entreeDeGeste({ id: acteur.id, nom: nomDe(acteur) }, { verbe: 'effacerUneChouette' }));
      noterEcheance(camp, effacements[camp], regles.effacementsParEcheance);
    }
    return combinedVerdict(get, p, regles, { ...etat, effacements, efface: true, echeances }, marques, log);
  }

  const sides = tavernSides(ctx);
  if (!sides) return { suite: 'fin', issue: 'egalite' };
  const echecs = { ...etat.echecs };
  const drMien = sides.joueur.sl;
  const drSien = sides.adversaire.sl;
  const perdant = !regles.markLoser || drMien === drSien ? undefined : drMien < drSien ? CAMP_PLAYER : CAMP_OPPONENT;
  if (perdant) {
    marques[perdant] = (marques[perdant] ?? 0) + 1;
    const joueur = perdant === CAMP_PLAYER ? { id: p.challengerId, nom: nomDe(garanti(sides.acteurDuJoueur, p.challengerId, 'cérévis')) } : { id: idAdverse(p), nom: p.opponentName };
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'chouette', joueur, dr: perdant === CAMP_PLAYER ? drMien : drSien }));
  }

  for (const camp of CAMPS_DE_TAVERNE) {
    const jet = sides[camp];
    const acteur = camp === CAMP_PLAYER ? sides.acteurDuJoueur : sides.acteurDeLAdversaire;
    if (garanti(jet.secondeLecture, game.id, 'seconde lecture du jet').success) continue;
    echecs[camp] += 1;
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'gorgee', joueur: acteur ? { id: acteur.id, nom: nomDe(acteur) } : { id: idAdverse(p), nom: p.opponentName } }));
    if (acteur) noterEcheance(camp, echecs[camp], regles.echecsParEcheance);
  }

  const suite = { echecs, effacements: etat.effacements, tour: etat.tour + 1, echeances };
  const apres = { ...sansChoix(p), last: { dr: { joueur: marques[CAMP_PLAYER] ?? 0, adversaire: marques[CAMP_OPPONENT] ?? 0 } } };
  return combinedVerdict(get, apres, regles, suite, marques, log);
}

/** MOUVEMENT des bourses d'une partie sans pot, par héros : le perdant (l'abandon compris) paie ce qu'il a engagé au
 *  gagnant ; à l'égalité ou à l'interruption, rien ne bouge. La salle et le PNJ n'ont pas de bourse (en tête du bloc
 *  AL-ZAHR). TAV 24 l.7 */
function tavernNetBrass(get: Get, p: TavernPayload, winner: TavernGameResult['winner']): Record<string, number> {
  if (winner === 'egalite') return {};
  const gain = winner === 'joueur' ? miseEngagee(p) : -miseEngagee(p);
  const heros = p.opponentId && actorIn(get(), p.opponentId) ? p.opponentId : undefined;
  return { [p.challengerId]: gain, ...(heros ? { [heros]: -gain } : {}) };
}

/**
 * Dénoue la partie : écrit sa clôture au journal, que la modale montre, puis verse à chaque bourse son mouvement
 * (`verse`, sous de cuivre signés, par héros) et en écrit le fait : un gain crédite ; une perte débite la bourse qui en a
 * les moyens, et ne dit rien sinon. Un jeu de POT verse un mouvement par joueur, sur toute la partie ; les autres, ceux
 * que le vainqueur décide (`tavernNetBrass`). Un héros vainqueur reçoit le lot de la salle (`TavernGamesState.jeu`), une fois. EDO 43 l.153
 */
function finalizeTavernGame(
  get: Get, set: Set, game: TavernGame, p: TavernPayload, challenger: Combatant, resultat: TavernGameResult,
  fin: { partie: Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }>['partie']; abandon: boolean; verse: Readonly<Record<string, number>> },
): void {
  const joueur: Designe = { id: challenger.id, nom: nomDe(challenger) };
  const adversaire: Designe = { id: idAdverse(p), nom: p.opponentName };
  const result: Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }> = {
    flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id: game.id }, joueur, adversaire, resultat,
    ...(fin.abandon ? { abandon: true } : {}), partie: fin.partie,
  };
  const { lot, ...jeu } = get().tavernGames?.jeu ?? { id: game.id }, gagne = lot && resultat.winner === 'joueur';
  set({ tavernGames: { ...get().tavernGames, ...(gagne ? { jeu } : {}), result } });
  get().ecrireAuJournal(entreeDeJalon(result));
  const source = { libelle: dataLabel(game.label) };
  if (gagne) remettreLeDon(get, set, { type: 'giveTrapping', objet: lot }, challenger.id, source.libelle);
  for (const [heroId, montant] of Object.entries(fin.verse)) {
    if (montant > 0) creditBourse(get, set, heroId, fromBrass(montant));
    else if (montant >= 0 || !payWithAllocation(get, set, { debits: soloPayer(heroId, fromBrass(-montant)), motif: 'jeuDeTaverne' })) continue;
    get().ecrireAuJournal(faitsDuMouvement(get(), { [heroId]: fromBrass(Math.abs(montant)) }, montant > 0 ? 1 : -1, source));
  }
}

/** Les tables du catalogue, ou la seule que la salle offre (`TavernGamesState.jeu`), les offres de la salle et le réglage jouable de chaque héros.
 * La table proposée par le PNJ qui a ouvert la fenêtre passe en tête, et se joue contre lui. */
export function taverneEnVue(s: Jeu, cat: Catalogue = catalogueDuProcessus()) {
  const salle = s.tavernGames;
  if (!salle || tavernPartieEnCours(s)) return null;
  const offres = tavernNpcOffers(s.scene, presetDuNarratif(s.campaignNarratif), objetDuNarratif(s.campaignNarratif, cat), cat)
    .sort((a, b) => Number(b.id === salle.npcId) - Number(a.id === salle.npcId));
  const invite = offres.find((o) => o.id === salle.npcId);
  const profils = profilsStandardDe(collectionDuCatalogue('species', cat)).flatMap((id) => {
    const fiche = pnjAuProfil(id, HABITUE, cat);
    return fiche ? [{ id, nom: nomDe(fiche) }] : [];
  });
  const heros = s.party.filter((h) => !h.dead && !h.outOfRencontre);
  const tables = collectionDuCatalogue('tavernGames', cat).filter(({ id }) => !salle.jeu || id === salle.jeu.id).flatMap(({ id }) => findTavernGameById(id, cat) ?? []).map((game) => {
    const miseMin = miseMinimale(game);
    const propositions = offres.filter((o) => o.gameId === game.id && !game.team);
    const joueurs = heros.map((h) => {
      const adversaires: { nom: string; valeur: TavernOpponent }[] = invite && invite.gameId === game.id && !game.team ? [{ nom: invite.label, valeur: { nature: 'pnj', id: invite.id } }] : [
        ...propositions.map((o) => ({ nom: o.label, valeur: { nature: 'pnj' as const, id: o.id } })),
        ...profils.map((p) => ({ nom: p.nom, valeur: { nature: 'profil' as const, id: p.id } })),
        ...heros.filter((a) => !game.team && a !== h).map((a) => ({ nom: nomDe(a), valeur: { nature: 'heros' as const, id: a.id } })),
      ];
      const bourse = toBrass(bourseOf(h));
      const mise = Math.min(Math.max(miseMin, bourse), Math.max(miseMin, propositions[0]?.stakeBrass ?? salle.jeu?.stakeBrass ?? 0));
      const options = adversaires.map(({ nom, valeur }) => ({ nom, valeur, refus: refusDeJouer(s, h.id, {
        gameId: game.id, opponent: valeur, stakeBrass: mise, ...(game.team ? { allyProfil: profils[0]?.id } : {}),
      }, cat) }));
      return { id: h.id, nom: nomDe(h), score: tavernGameValue(h, game, cat), bourse, argent: formatMoney(bourseOf(h)), mise, options };
    });
    return { id: game.id, nom: game.label, test: testSkillLabel(tavernTestSpec(game), cat) ?? game.label, joueurs, miseMin, effectifReglable: !!game.pot, allies: game.team ? profils : [] };
  }).sort((a, b) => Number(b.id === invite?.gameId) - Number(a.id === invite?.gameId));
  return { tables, bilan: salle.result ? entreeDeJalon(salle.result) : null };

}

export function creerActionsDeTaverne(get: Get, set: Set) {
  return {
    ouvrirLesJeux: (entityId?: string) => ouvrirLesJeux(get, set, entityId),
    jouerALaTaverne: (heroId, partie) => jouerALaTaverne(get, set, heroId, partie),
  } satisfies FabriqueDuNoyau;
}

export function sortiesDeLaTaverne(_get: Get, set: Set) {
  return { jeuxDeTaverne: () => set({ tavernGames: null }) } satisfies Partial<SortiesDeFenetre>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  TAVERN_ROUND_KIND, TAVERN_CHOICE_KIND, TAVERN_DRINK_KIND, TAVERN_POT_KIND, TAVERN_TARGET_KIND,
  TAVERN_FOLD_KIND, TAVERN_THROW_KIND, TAVERN_AIM_KIND, TAVERN_GAIN_KIND, TAVERN_SIDE_KIND, TAVERN_DANCER_KIND, TAVERN_COIN_KIND,
  TAVERN_ERASE_KIND, TAVERN_REROLL_KIND, TAVERN_DIE_KIND, TAVERN_KEEP_KIND, TAVERN_FORMULA_KIND, TAVERN_KNOCK_KIND, TAVERN_KNOCK_DR_KIND,
] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Applier de la manche : l'issue est GLOBALE, la clôture la décide (réducteur du socle) ; chaque dé est dit par
     *  sa rangée. Il ne dit que le torchon raté d'une bande, et offre la remise d'une égalité (`offrirLaRemise`), après la
     *  dernière relance adverse servie, dont la garde le rappelle. */
    [TAVERN_ROUND_KIND]: entrepris((get, set, step) => {
      const p = activeSequence<TavernPayload>(get)?.chargeUtile;
      const relances = p?.relances?.manche === step.meta?.round ? p?.relances?.jets : undefined;
      const servi = relances?.joueur ? p?.opponentId : relances?.adversaire && p?.challengerId;
      if (!relancerLesAdverses(get, set, step, servi)) offrirLaRemise(get, set, step);
      return step.participants ? { applique: torchonRate(get, set, step.participants) } : {};
    }),
    /** APPLIER du CHOIX d'option : le dernier choix committé APPEND la bande du tour à la MÊME fenêtre —
     *  les rangées ne peuvent être montées qu'une fois toutes les options connues (la Difficulté et la
     *  Compétence de chaque rangée en dépendent). « Déclaration AVANT jets » : personne ne lance avant que
     *  chacun n'ait dit ce qu'il tente. */
    [TAVERN_CHOICE_KIND]: (get, set, step) => {
      const seq = activeSequence<TavernPayload>(get);
      const encours = get().pendingCascade;
      if (!seq || !encours) return {};
      const choix = encours.participants.filter((s) => s.kind === TAVERN_CHOICE_KIND);
      const reste = choix.some((s) => s.chosen == null && s.id !== step.id);
      const retenu = Object.fromEntries(choix.map((s) => [s.actorId ?? '', Number(s.chosen ?? 0)]));
      const apres: TavernPayload = { ...seq.chargeUtile, choices: { ...retenu, ...(step.actorId ? { [step.actorId]: Number(step.chosen ?? 0) } : {}) } };
      setSequenceChargeUtile(get, set, apres);
      if (reste) return {};
      const monte = equipeBande(get, { ...seq, chargeUtile: apres });
      if (monte) {
        setSequenceChargeUtile(get, set, { ...apres, teams: monte.teams });
        pushStep(set, monte.band, SEQUENCE_PURPOSE);
      }
      return {};
    },
    [TAVERN_REROLL_KIND]: (get, set, step, _hero, ctx) => {
      const manche = garanti(sansLesGardes(ctx, get().catalogue).steps.find((x) => x.id === step.meta?.etape), step.id, 'manche relancée');
      const porteur = garanti(step.actorId, step.id, 'porteur de la relance');
      if (step.chosen === 'relancer' && relancerLAdverse(get, set, manche, porteur)) return {};
      if (!relancerLesAdverses(get, set, manche, porteur)) offrirLaRemise(get, set, manche);
      return {};
    },
    [TAVERN_DRINK_KIND]: (get, set, step) => {
      if (!step.result || !step.actorId) return {};
      const seq = activeSequence<TavernPayload>(get);
      if (seq?.chargeUtile.combined?.echeances?.length) return { applique: combinedBoit(get, set, seq, step) };
      const { camp, who } = lirePinte(step.meta);
      return { applique: torchonBoit(get, set, step.actorId, camp, who, step.result) };
    },
    /** APPLIERS du lancer : ce qui se garde ou se relance d'abord (`offrirLaGarde`), puis le total joué (`direLeTotal`). La
     *  décision, elle, est appliquée par la clôture. NADJ 55 l.7-9 */
    [TAVERN_POT_KIND]: (get, set, step) => {
      const seq = activeSequence<TavernPayload>(get);
      const game = seq && findTavernGameById(seq.chargeUtile.gameId, get().catalogue);
      const total = potTotalOf(step);
      if (!seq || !game?.pot || total == null) return {};
      if (step.table && offrirLaGarde(get, set, seq, game, step, [{ total }])) return {};
      return { applique: direLeTotal(get, set, seq, step, total) };
    },
    [TAVERN_DIE_KIND]: (get, set, step) => {
      const seq = activeSequence<TavernPayload>(get);
      const game = seq && findTavernGameById(seq.chargeUtile.gameId, get().catalogue);
      if (!seq || !game?.pot) return {};
      const lancer = (get().pendingCascade?.participants ?? []).filter((x) => x.kind === TAVERN_DIE_KIND && x.meta?.relanceDuPot === step.meta?.relanceDuPot).map((x) => (x.id === step.id ? step : x));
      const faces = lancer.flatMap((x) => x.de?.result?.roll ?? []);
      if (faces.length === lancer.length) offrirLaGarde(get, set, seq, game, step, gardesDuTour(faces, game.pot.die.n));
      return {};
    },
    [TAVERN_KEEP_KIND]: (get, set, step) => {
      const seq = garanti(activeSequence<TavernPayload>(get), step.id, 'partie en cours');
      if (step.chosen !== RELANCE_DU_POT) return { applique: direLeTotal(get, set, seq, step, Number(step.chosen)) };
      const p = seq.chargeUtile;
      const hero = lanceurDeLEtape(get, step);
      const game = garanti(findTavernGameById(p.gameId, get().catalogue), p.gameId, 'jeu de la partie');
      depenserLaChance(hero, get, set, (depense) => { depense(); set(touchActors(get())); });
      for (const etape of etapesDuLancer(get, seq, game, garanti(p.seats?.[p.seat ?? 0], step.id, 'siège du pot'), Number(step.meta?.cible ?? 0), true)) pushStep(set, etape, SEQUENCE_PURPOSE);
      return {};
    },
    /** APPLIERS des deux CHOIX d'un jeu de mise : ils n'appliquent rien — le choix committé est LU par
     *  la clôture, seul juge de la manche (patron du réducteur unique). */
    [TAVERN_TARGET_KIND]: () => ({}),
    [TAVERN_FOLD_KIND]: () => ({}),
    /** APPLIER du lancer : la ligne de récit de ce qui est tombé, et — quand le RAW laisse le gain au
     *  lanceur — l'étape de décision appendée à la MÊME fenêtre (patron du choix d'option d'équipe). Deux
     *  formes, parce que le RAW en donne deux : un CHOIX entre des valeurs nommées (« 2, 6, 20 ou 60 »,
     *  NADJ 62 l.7) et une SAISIE dans une plage (« autant de points que vous le souhaitez, entre 1 et 100 »,
     *  NADJ 62 l.7 — interaction `'quantite'` de la coquille). La décision, elle, est appliquée par la clôture,
     *  seul juge du tour. */
    [TAVERN_THROW_KIND]: entrepris((get, set, step) => {
      const seq = activeSequence<TavernPayload>(get);
      if (!seq) return {};
      const lu = volleyTurnOf(get, seq, step);
      const jet = step.participants?.[0];
      if (!lu || !jet) return {};
      const heros = actorIn(get(), jet.id);
      const qui = heros ? nomDe(heros) : jet.label ?? jet.id;
      const tranche = heros && surfaceDuChoix(get, heros.id);
      const id = `${TAVERN_GAIN_KIND}-${seq.manche}`;
      const libre = lu.outcome.libre;
      if (libre && tranche) {
        const etape = quantityStep({
          id, kind: TAVERN_GAIN_KIND, icon: 'navigation/des',
          label: t('tavern.volleyGainChoix', { who: qui }),
          actorId: heros!.id,
          min: libre.min, max: libre.max, unit: t('tavern.volleyUnitePoints'),
          value: volleyPolitiqueLibre(seq.parametres.volley!, lu.turn, libre),
        });
        if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
      } else if (lu.outcome.choix?.length && tranche) {
        const etape = choiceStep({
          id, kind: TAVERN_GAIN_KIND, icon: 'navigation/des',
          label: t('tavern.volleyGainChoix', { who: qui }),
          actorId: heros!.id,
          options: lu.outcome.choix.map((n) => ({ key: String(n), label: t('tavern.volleyPoints', { n }) })),
          defaultChoice: String(volleyPolitique(seq.parametres.volley!, lu.turn, lu.outcome.choix)),
        });
        if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
      }
      const dr = lu.outcome.gain ?? 0;
      const gains = seq.chargeUtile.volley?.gains ?? {};
      const vises = lancersAEcarter(seq.parametres.volley!, gains, lu.camp, dr);
      if (!vises.length || !tranche) return {};
      const conseil = politiqueDEcartage(seq.parametres, seq.chargeUtile, gains, lu.camp, dr, vises);
      const etape = choiceStep({
        id: `${TAVERN_KNOCK_KIND}-${seq.manche}`, kind: TAVERN_KNOCK_KIND, icon: 'navigation/des', actorId: heros!.id,
        label: t('tavern.ecartageChoix', { who: qui, gain: dr }),
        options: [{ key: GARDER_SES_DR, label: t('tavern.ecartageLaisser') }, ...vises.map((n) => ({ key: String(n), label: t('tavern.ecartageBoule', { dr: n }) }))],
        defaultChoice: conseil ? String(conseil.lancer) : GARDER_SES_DR,
        ...(conseil ? { meta: { depense: conseil.depense } } : {}),
      });
      if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
      return {};
    }),
    /** APPLIER du lancer adverse à écarter : la saisie des DR dépensés, quand il y en a plus d'un à dépenser. NADJ 59 l.7 */
    [TAVERN_KNOCK_KIND]: (get, set, step) => {
      const max = Number(step.chosen);
      if (step.chosen === GARDER_SES_DR || max < 2) return {};
      const heros = lanceurDeLEtape(get, step);
      const etape = quantityStep({
        id: `${TAVERN_KNOCK_DR_KIND}-${step.id}`, kind: TAVERN_KNOCK_DR_KIND, icon: 'navigation/des', actorId: heros.id,
        label: t('tavern.ecartageDepense', { who: nomDe(heros) }), min: 1, max, unit: t('jet.uniteDR'),
        value: step.chosen === step.defaultChoice ? step.meta?.depense ?? max : max,
      });
      if (etape) pushStep(set, etape, SEQUENCE_PURPOSE);
      return {};
    },
    /** APPLIERS des CHOIX d'une volée (ligne visée, gain) et du camp mené : ils n'appliquent rien — le
     *  choix committé est LU par la clôture, seul juge (patron du réducteur unique). */
    [TAVERN_AIM_KIND]: () => ({}),
    [TAVERN_GAIN_KIND]: () => ({}),
    [TAVERN_SIDE_KIND]: () => ({}),
    [TAVERN_DANCER_KIND]: () => ({}),
    [TAVERN_COIN_KIND]: () => ({}),
    [TAVERN_ERASE_KIND]: () => ({}),
    [TAVERN_FORMULA_KIND]: () => ({}),
    [TAVERN_KNOCK_DR_KIND]: () => ({}),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [
    tablesDePot,
  ],
  sequences: {
    [TAVERN_SEQUENCE]: {
      manche: tavernRound, clore: tavernClose, issueDesEffets: issueDesEffondres, denouer: tavernSettle,
      abandon: (seq, manche) => {
        const p = seq.chargeUtile;
        const abandon = { label: t('tavern.abandon'), title: t('tavern.abandonTitre'), issue: TAVERN_ABANDON };
        // NADJ 55 l.7
        if (p.pot !== undefined && p.target != null) return { ...abandon, refus: { motif: 'abandonEntreDeuxManches' } };
        if (p.combined?.echeances?.length || (seq.parametres.combined && manche.entamee)) {
          return { ...abandon, refus: { motif: 'abandonEntreDeuxTests' } };
        }
        if (manche.participants.some((s) => s.kind === TAVERN_ERASE_KIND && s.committed && s.chosen === 'efface')) {
          return { ...abandon, refus: { motif: 'abandonChoixEnCours' } };
        }
        return abandon;
      },
    },
  },
} satisfies FragmentDeTables;
