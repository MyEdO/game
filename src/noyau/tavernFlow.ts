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
import { sansLesGardes, entrepris } from './gardesDuTest';
import { accueilDuGroupe } from './accueil';
import { libelleDeDifficulte, type Combatant, type Difficulty } from '../engine/types';
import { nomDe } from '../engine/nom';
import type { Get, Set } from './flowTypes';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { findTavernGameById, specialsApplicables, difficulteDeBase, type CampDeTaverne, type TavernGame, type TavernGameResult } from '../engine/tavernGame';
import { peutTenter, refusNePeutTenter, testValue } from '../engine/skills';
import { journaliser } from './combatLog';
import { direLElan, ELAN_NUL, elanLu, perdreLElan, type Elan } from '../engine/elan';
import { touchActors } from './combatOrParty';
import { toBrass, formatMoney } from '../engine/money';
import { refuseSi } from './verrousDeFiche';
import { refuserGeste } from './refusVisible';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu } from './etat';
import type { IdDEntiteDeScene, IdDeHeros, IdDeJeuDeTaverne, IdDeProfilStandard } from './designations';
import { bourseOf } from '../engine/bourse';
import { bandStep } from './bandes';
import { choiceStep, quantityStep, libelleDuTeste, sourceDeLaGraine } from './rollSeam';
import { rollStep } from './jetMonte';
import { surfaceDuChoix, surfaceRow } from './surfaceDesJets';
import { effectiveTarget } from './libellesDeJet';
import { secondeLecture } from './testCombine';
import { type BuiltCascadeStep } from './stepBrand';
import type { CascadeSecondRead, CascadeStep } from './pendings/cascade';
import type { BatchParticipant } from './pendings/cascade';
import { pushStep } from './cascade';
import {
  startSequence,
  departageLu,
  sequenceCumulsDeLaManche,
  sequenceVolleyRounds,
  activeSequence,
  setSequenceChargeUtile,
  sequenceTableRow,
  gardesDuTour,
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
import { actorIn } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { ficheDuPnjDeScene, pnjAuProfil, sceneNpc } from './monde/sceneNpc';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { objetDuNarratif, presetDuNarratif, type ResolveurDePreset } from './monde/resolveursDuNarratif';
import type { Scene } from './monde/scene';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { idDansLaSequence } from './rollSeam';
import type { PlayerText } from '../i18n/playerText';
import { stepDetail } from './libellesDeJet';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDeJalon, type JalonDeFlux, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import {
  avantageSurLaCible,
  CAMP_OPPONENT,
  CAMP_PLAYER,
  CAMPS_DE_TAVERNE,
  campsSansFiche,
  corpsACorpsRates,
  difficulteDuSiege,
  equipiers,
  figurantRow,
  finalizeTavernGame,
  HABITUE,
  idAdverse,
  issueDeLaManche,
  jetsDesCamps,
  optionOf,
  seJoueEnOpposition,
  sourcesDuCamp,
  tavernActor,
  type TavernPayload,
  type TavernSeat,
  tavernSides,
  tavernTestSpec,
  testDeSequence,
} from './taverne/partie';
import {
  TAVERN_AIM_KIND,
  TAVERN_CHOICE_KIND,
  TAVERN_COIN_KIND,
  TAVERN_DANCER_KIND,
  TAVERN_DRINK_KIND,
  TAVERN_ERASE_KIND,
  TAVERN_FOLD_KIND,
  TAVERN_GAIN_KIND,
  TAVERN_POT_KIND,
  TAVERN_REROLL_KIND,
  TAVERN_ROUND_KIND,
  TAVERN_SIDE_KIND,
  TAVERN_TARGET_KIND,
  TAVERN_THROW_KIND,
  TAVERN_DIE_KIND,
  TAVERN_KEEP_KIND,
  TAVERN_FORMULA_KIND,
  TAVERN_KNOCK_KIND,
  TAVERN_KNOCK_DR_KIND,
  RELANCE_DU_POT,
  GARDER_SES_DR,
  VIS_A_VIS,
} from './taverne/genres';
import {
  combinedBoit,
  combinedClose,
  combinedEraseRound,
  combinedPenaltyRound,
  nombreDeToursCombines,
  tavernNetBrass,
  ficheDuCamp,
} from './taverne/combine';
import {
  equipeBande,
  lirePinte,
  partieEnCours,
  tavernTeamClose,
  tavernTeamRound,
  torchonBoit,
  torchonClose,
  torchonRate,
  torchonRound,
} from './taverne/equipe';
import {
  egaliteRemisee,
  enjeuDeLaPartie,
  offrirLaRemise,
  potClose,
  potRound,
  potSettle,
  potTotalOf,
  relancerLAdverse,
  relancerLesAdverses,
  tablesDePot,
  offrirLaGarde,
  direLeTotal,
  lanceurDeLEtape,
  etapesDuLancer,
} from './taverne/pot';
import {
  volleyClose,
  volleyPolitique,
  volleyPolitiqueLibre,
  volleyRound,
  volleyTurnOf,
  lancersAEcarter,
  politiqueDEcartage,
} from './taverne/volee';
import { sideRound, sidesClose } from './taverne/camps';
import type * as tavernFlow from './tavernFlow';
import type { GestesDe } from './classesDesActions';
import { buildActorView } from '../engine/actorView';
import { isOutOfAction } from '../engine/poseDesEtats';
import { evalCondition } from '../engine/conditionsDuFlux';
import { depenserLaChance } from './corruptionFlow';
import { bourseDeLAdversaire, type BourseAdverse } from './bourseDeLAdversaire';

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

/** NADJ 54 l.9-11 */
export function tavernGameValue(hero: Combatant, game: TavernGame, cat: Catalogue = catalogueDuProcessus()): number {
  return testValue(hero, tavernTestSpec(game), undefined, cat);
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

/** Une partie est-elle en cours ? De la première manche au dénouement, sa séquence court, quelle que soit la famille de
 *  son étape : l'écran masque alors le réglage de la table. #370 */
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
/** Issue d'un ABANDON du challenger (`SequenceDef.abandon`) : une défaite, qui se dit comme telle. */
const TAVERN_ABANDON = 'abandon';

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
function potSeats(challenger: Combatant, opponentHero: Combatant | undefined, opponentName: PlayerText, joueurs: number, bourse: number | undefined): TavernSeat[] {
  const seats: TavernSeat[] = [{ id: challenger.id, label: nomDe(challenger), hero: true }];
  if (opponentHero) seats.push({ id: opponentHero.id, label: nomDe(opponentHero), hero: true });
  else seats.push({ id: VIS_A_VIS, label: opponentName, hero: false, ...(bourse === undefined ? {} : { bourse }) });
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

/** La bourse du vis-à-vis `opp` de fiche `fiche` (`bourseDeLAdversaire`), qui tient la mise que propose la salle ou le PNJ. */
function bourseDuVisAVis(s: Jeu, opp: TavernOpponent, fiche: Combatant, cat: Catalogue): BourseAdverse | undefined {
  const offerte = opp.nature === 'pnj' ? s.scene?.entities.find((e) => e.id === opp.id)?.tavernGame?.stakeBrass : undefined;
  return bourseDeLAdversaire(s, fiche, opp.nature === 'profil' ? opp.id : undefined, offerte ?? s.tavernGames?.jeu?.stakeBrass ?? 0, cat);
}

/** Partie prête à jouer : ses acteurs résolus, la bourse du vis-à-vis qui n'est pas un héros, et sa mise plafonnée à la bourse de chacun. */
interface PartiePrete {
  game: TavernGame; challenger: Combatant; opponentActor: Combatant; allie: Combatant | undefined; stakeBrass: number; bourseAdverse: BourseAdverse | undefined;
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
  const bourseAdverse = opp.nature === 'heros' || game.team ? undefined : bourseDuVisAVis(s, opp, opponentActor, cat);
  const voulue = Math.max(0, Math.floor(opts.stakeBrass ?? 0));
  const aSec = miseurs.find((h) => toBrass(bourseOf(h)) <= 0) ?? (bourseAdverse && bourseAdverse.sous <= 0 ? opponentActor : undefined);
  const stakeBrass = Math.min(voulue, ...miseurs.map((h) => toBrass(bourseOf(h))), bourseAdverse?.sous ?? voulue);
  if (stakeBrass < miseMinimale(game) || (voulue > 0 && aSec === opponentActor && bourseAdverse)) return { refus: { motif: 'potSansMise', qui: nomDe(aSec ?? challenger) } };
  return { game, challenger, opponentActor, allie, stakeBrass, bourseAdverse };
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
  const { game, challenger, opponentActor, allie, stakeBrass, bourseAdverse } = p;
  const opp = opts.opponent;
  const opponentValue = tavernGameValue(opponentActor, game, cat);
  const opponentName = nomDe(opponentActor);
  // L'habitué n'a aucun banc (`tavernActor`) : ses lectures passent par `opponentValue`.
  const opponentId = opp.nature === 'profil' ? undefined : opponentActor.id;

  const seats = miseMinimale(game) ? potSeats(challenger, opp.nature === 'heros' ? opponentActor : undefined, opponentName, game.pot ? opts.tablePlayers ?? 2 : 2, bourseAdverse?.sous) : [];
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
      ...(opponentId ? { opponentId } : {}), stakeBrass, ...(bourseAdverse ? { bourseAdverse } : {}),
      ...((game.combined || game.roundOps?.attrition || game.roundOps?.echec) && opp.nature === 'profil' ? { ficheAdverseDeLaPartie: opponentActor } : {}),
      ...(allie ? { allyValue: tavernGameValue(allie, game, cat) } : {}),
      ...(Object.keys(specials).length ? { specials } : {}),
      ...(seats.length ? { seats } : {}),
      ...(game.pot ? { manche: 1, pot: 0, target: null } : {}),
    },
  });
}

/**
 * DÉCLARATION de la SECONDE LECTURE d'un jeu à Test COMBINÉ (`NADJ 61 l.9`) — ce que la RANGÉE dit d'elle-même : la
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
    if (c) journaliser(get, set, direLElan(c, perdreLElan(c, 'tout', 'finDeRencontre', get().catalogue)), 'detail', { actorId: c.id });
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
  /** Ce que peut miser chaque vis-à-vis que tient une bourse, en sous de cuivre, par id. */
  const plafonds = new Map(([...offres.map((o) => ({ nature: 'pnj' as const, id: o.id })), ...profils.map((p) => ({ nature: 'profil' as const, id: p.id }))]).flatMap((opp) => {
    const fiche = opp.nature === 'pnj' ? ficheDuPnjDeScene(s, opp.id, accueilDuGroupe(s)) : pnjAuProfil(opp.id, HABITUE, cat);
    const sous = fiche && bourseDuVisAVis(s, opp, fiche, cat)?.sous;
    return sous === undefined ? [] : [[opp.id, sous] as const];
  }));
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
      const options = adversaires.map(({ nom, valeur }) => ({ nom, valeur, plafond: Math.min(bourse, plafonds.get(valeur.id) ?? bourse), refus: refusDeJouer(s, h.id, {
        gameId: game.id, opponent: valeur, stakeBrass: mise, ...(game.team ? { allyProfil: profils[0]?.id } : {}),
      }, cat) }));
      return { id: h.id, nom: nomDe(h), score: tavernGameValue(h, game, cat), bourse, argent: formatMoney(bourseOf(h)), mise, options };
    });
    return { id: game.id, nom: game.label, test: testSkillLabel(tavernTestSpec(game), cat) ?? game.label, joueurs, miseMin, effectifReglable: !!game.pot, allies: game.team ? profils : [] };
  }).sort((a, b) => Number(b.id === invite?.gameId) - Number(a.id === invite?.gameId));
  return { tables, bilan: salle.result ? entreeDeJalon(salle.result) : null };

}

/** Les actions que `creerActionsDeTaverne` joue. */
export interface ActionsDeTaverne {
  /** Jeux de taverne (option `jeux-de-taverne`, NADJ 54) : ouvrir la modale / jouer une partie
   *  (choisir un jeu + un adversaire, résolution par le moteur générique). */
  ouvrirLesJeux: (entityId?: IdDEntiteDeScene) => void;
  jouerALaTaverne: (heroId: IdDeHeros, partie: tavernFlow.ReglageDePartie) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLesJeux: { classe: 'monde', sujets: [] },
  jouerALaTaverne: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDeTaverne>;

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
    (cat) => tablesDePot(cat),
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
