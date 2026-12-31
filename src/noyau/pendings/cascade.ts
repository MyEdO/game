import type { CampDeLaRencontre } from '../../engine/relations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { IconId } from '../../data/schemas/icons';
import type { Difficulty, LigneDeDR } from '../../engine/types';
import type { DiceSpec } from '../../engine/dice';
import type { SequencePotOutcome } from '../../engine/sequenceVocab';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RefusNonTentable } from '../../engine/raisonsDuRefus';
import type { EchecSansJet, JetPose, CibleMesuree } from '../../engine/tests';
import type { ModLine } from '../../engine/combat';
import type { IssuesDesCamps } from '../../engine/toucheResolue';
import type { SeuilDeSauvegarde } from '../../engine/traits/dispatch';
import type { RecapLine } from '../recapLine';
import type { FaitApplique } from '../../engine/faits';
import type { RollParticipant, MultiPending } from '../fluxDeJet/contrat';
import type { PlayerText } from '../../i18n/playerText';
import type { SupportDetail, TestDesigne } from '../../engine/skills';
import type { CascadeStepMeta, CascadeRollStep, CascadeStepBase } from './etape';
import type { Suite } from './cloture';

/** Le jet d'UNE étape de cascade (slot du flux multi SÉQUENTIEL `FLOWS.cascade`). */
export interface CascadeRoll extends JetPose {
  /** Test OPPOSÉ tranché sur une ÉGALITÉ PARFAITE (`LDB 12 l.160`) : arbitrage STATU QUO — la branche
   *  porteuse de la conséquence n'est pas prise, et ce n'est PAS un Test raté (aucun `onOwnTestFailed`).
   *  Posé par `opposedCascadeRoll` seul ; absent partout ailleurs. */
  statuQuo?: true;
  /** Les DR que l'outil du jeteur a mis dans `sl`, le Test étant raté (`CascadeStep.drSiRate`) : retirés avant que le DR
   *  ne change, ils se recomptent sur la nouvelle issue. LDB 60 l.22, l.58 */
  drSiRate?: number;
}
/** Sentinel d'owner d'une étape `worldOwner` (seam de jet #275 Décision 3 — désertion, Moral) : aucun
 *  `actorId` à router — `sieges.seatOwns` le reconnaît pour router au siège du monde
 *  (`worldSeat`). Vit ICI (neutre) pour que `modalArbiter.ts` et `sieges.ts` le lisent sans cycle. */
export const WORLD_STEP_OWNER = '__world-step__';

/** Le porteur sans fiche en jeu qui tient pour l'équipage le rôle `roleId` : l'un des inscrits du bord. MDG 72 l.34-36 */
export const inscritAuRole = (roleId: string, rang = 0): string => `${WORLD_STEP_OWNER}${roleId}${rang ? `/${rang}` : ''}`;

/** Le porteur `id` est-il au monde : sa sentinelle, ou un inscrit à son rôle (`inscritAuRole`) ? */
export const estAuMonde = (id: string | undefined): boolean => !!id?.startsWith(WORLD_STEP_OWNER);

/** Agrégation d'une étape À PARTICIPANTS (batch multi — Test d'équipage, seam de jet #275 Décision 4
 *  cran 1). Canonique ICI (neutre, comme `WORLD_STEP_OWNER` ci-dessus) : `rollSeam.ts` importe déjà
 *  `CascadeStep` depuis ce module — la définir là-bas et l'importer ICI créerait un cycle.
 *  `'none'` (#351) : jets INDÉPENDANTS — aucun `CascadeRoll` scalaire n'est calculé/posé sur `step.result`,
 *  chaque `part.result` porte SEULE sa conséquence (patron `etapePosteEnBande`, arbitrage
 *  user 2026-07-11 : « jets INDÉPENDANTS, un par héros posté »). Sans cette valeur, `summed-dr` (le défaut)
 *  se calcule quand même — un calcul MORT, jamais lu par l'applier ni affiché (aucun `step.outcome`).
 *  `'tous'` : le Test que chaque participant fait, réussi si chacun réussit (EDOC 054 l.48) ; `'compter'` : de même, au nombre de réussites (LSS 35 l.77) ; `'unSuffit'` : réussi si l'un
 *  d'eux réussit (Lustria 83 l.127). */
export type CascadeAggregate = 'best' | 'opposed' | 'summed-dr' | 'tous' | 'compter' | 'unSuffit' | 'none';

/**
 * SECONDE LECTURE d'un jet — Test COMBINÉ (`LDB 12 l.202-208`, verbatim l.206 : « Faire un seul Test,
 * en comparant donc un unique jet de pourcentage avec la valeur de ces deux Compétences »). Le jet est
 * celui de l'étape/de la rangée ; cette déclaration porte l'AUTRE valeur à laquelle le MÊME dé se
 * compare, et son nom. Aucun second tirage n'existe et le type l'interdit : il n'y a ici ni `roll` ni
 * `result` — l'issue est celle que le dé a mesurée (`secondReadOf`, `noyau/jetDeLEtape.ts`).
 *
 * GÉNÉRIQUE : toute étape/rangée dont un dé unique tranche deux valeurs (le Cerevis en hérite,
 * `NADJ 61 l.9`). La CIBLE est EFFECTIVE (Difficulté déjà appliquée, comme `target`) — la
 * Difficulté déclarée n'est là que pour se LIRE sur la ligne.
 */
export interface CascadeSecondRead extends Omit<CibleMesuree, 'forcee' | 'drDAvantage' | 'secondeLecture'> {
  /** Libellé de la seconde lecture — la Compétence/Caractéristique comparée, jamais la situation. */
  label: string;
  /** Ce que teste la seconde lecture : son jet le nomme (`jeterLEtape`, `TestJete`). */
  teste: TestDesigne;
  /** Valeur NUE de la seconde lecture (`skillBaseValue`, `LDB 09 l.17`) — même contrat que `base`. */
  base?: number;
  /** Difficulté du Test combiné, telle qu'elle se lit sur la ligne (elle est déjà dans `target`). */
  difficulty?: Difficulty;
}

/** Un CONTRIBUTEUR à une étape À PARTICIPANTS de cascade (batch multi). GÉNÉRIQUE, kind-agnostique : sa
 *  PRÉSENTATION (`label`/`base`/`mods`) et sa cible EFFECTIVE (`target`) sont RÉSOLUES à la CONSTRUCTION
 *  de l'étape par le flux propriétaire (le naval `buildVoyageCrewStep` dérive tout depuis `crewRoleValue`
 *  — le séquenceur et la modale n'y lisent QUE ces champs neutres, aucun concept de domaine). Le jet est
 *  un Test « déjà +0 » sur `target` (`evaluateTest`), lu par `drDuJetDeCascade`. `essential` = contribue DOUBLE à l'agrégat sommé (générique). */
export interface BatchParticipant extends RollParticipant {
  /** Niveau de Compétence NU du contributeur (`skillBaseValue`, `LDB 09 l.17`) — MÊME contrat que
   *  `CascadeStepBase.base` : la ligne d'une rangée batch se lit comme celle d'un jet mono. */
  base: number;
  /** Cible EFFECTIVE (difficulté déjà appliquée) — l'auto-roll générique évalue le d100 contre elle. */
  target: number;
  /** Détail additif de la rangée (affichage) : Soutien, États, passifs — toutes NOMMÉES. */
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  /** ÉCRÊTAGE réellement subi par `target` aux bornes de `TestPolicy` (`engine/tests.clampTarget`),
   *  mesuré à la construction — la rangée le NOMME (« plafond 99 ») au lieu de l'avouer « autres ». */
  clamped?: number;
  /** CE QUE TESTE ce contributeur, Compétence ou Caractéristique (résolu à la construction par le flux
   *  propriétaire — naval : `crewRoleValue().used`) : son jet le nomme (#4848), la ligne de jet NOMME la
   *  Compétence (Z5), le rôle tenu n'étant que la PROVENANCE. */
  teste: TestDesigne;
  /** Le nom de ce qui jette sans fiche (`CascadeStep.porteurDuMonde`) : l'équipage. */
  porteurDuMonde?: string;
  /** Difficulté du Test de la rangée : elle est dans `target`, la ligne la dit (`RollParticipant.difficulty`). */
  difficulty: Difficulty;
  /** Le Soutien que reçoit la rangée, déjà compris dans sa cible (`CascadeStep.support`). LDB 12 l.187-200 */
  support?: SupportDetail;
  /** RÔLE tenu (id stable de `crew-roles`) — PROVENANCE de la rangée, jamais son libellé de ligne. */
  roleId?: string;
  /** Contribue DOUBLE à l'agrégat sommé (rôle essentiel MDG 72 l.15 — « compte double », générique). */
  essential?: boolean;
  /** Le cumul est COMMUN aux rangées de la bande qui le déclarent (cartographie de groupe, EDOC 053 l.35) :
   *  leurs jets s'enchaînent dans l'ordre des rangées. Absent : le cumul est propre à la rangée (Peur). */
  extendedDrPartage?: boolean;
  /** Conséquence appliquée à CETTE rangée (dérivée des ops, #295 ; ligne STRUCTURÉE #349) — rendue
   *  comme note de la rangée (le portrait porte l'attribution), PERSISTE dans les rangées-témoins/bilan. */
  outcome?: RecapLine[];
  /** Les faits appliqués dont `outcome` est la lecture (#4574), posés avec lui. */
  faits?: FaitApplique[];
  /** Le dé de la rangée, ou l'issue CONSTANTE d'une ligne que son porteur ne peut pas tenter
   *  (`EchecSansJet`, posée par le monteur `rollStep` avec `refus`) : aucun dé, aucune influence. */
  result: CascadeRoll | EchecSansJet | null;
  /** Refus NOMMÉ d'une ligne non tentable (LDB 09 l.30) — présent ssi `result` est `EchecSansJet`. */
  refus?: RefusNonTentable;
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  /** Réussite forcée par Résilience (LDB 17 l.68). */
  forcee?: true;
  /** Paramètres CHIFFRÉS et SÉRIALISABLES de la conséquence de CETTE rangée (jamais de closure — coop),
   *  jumeau du `meta` d'étape (`CascadeStepMeta`) : une bande dont l'applier diverge PAR HÉROS
   *  (Psychologie : type, source, indice, DR déjà cumulé, difficulté allégée) porte ici ce qui lui est
   *  propre, l'étape gardant ce qui est COMMUN. Aucune BRANCHE ici (`onSuccess`/`onFail`/`opposed`
   *  restent à l'ÉTAPE : aucun lecteur PAR RANGÉE n'existe, un `Flow` versé ici serait silencieux).
   *  Aucun `stake` non plus : la CLÉ d'une bande EST l'entrée de règle mise en jeu (une fenêtre par
   *  règle), donc l'enjeu — et la fiche ⓘ — restent ceux de l'ÉTAPE (#1117). */
  meta?: CascadeStepMeta;
  /** DÉTERMINATION (LDB 17 l.59) dépensée SUR CETTE RANGÉE : l'applier de bande lit le flag DE LA RANGÉE
   *  pour ne pas lui appliquer la conséquence, les autres rangées de la bande gardant la leur. */
  immune?: boolean;
  /** SECONDE LECTURE du MÊME dé pour CETTE rangée (Test combiné, `LDB 12 l.202-208`) — cf.
   *  `CascadeSecondRead` : la rangée dit ses deux cibles, un seul jet les tranche. */
  second?: CascadeSecondRead;
  /** La voie retenue du Test à plusieurs voies de CETTE rangée, et celles que son porteur peut tenter (`CascadeStep.voies`). LDB 12 l.195 */
  voie?: CascadeStep['voie'];
  voies?: CascadeStep['voies'];
}

/**
 * LE DÉ D'UNE ÉTAPE DE CASCADE — la DÉCLARATION, sérialisable (coop) : quel
 * modificateur appliqué au naturel (`mod`), quel dé IMPOSÉ (`forcedRoll` — dé posé par
 * un siège, ou injection d'un résolveur moteur). `result` absent = dé non jeté (interaction `'de'`).
 *
 * FORME UNIQUE des deux LECTURES du dé : nue (le total EST la conséquence — hauteur de chute, unités
 * d'une amputation, dés de dégâts) et en TABLE (`CascadeTableDecl` ci-dessous, qui l'ÉTEND d'un
 * `tableId`). Le tirage est le même geste ; seule la lecture diffère.
 */
export interface CascadeDeTirage {
  mod?: number;
  /** Le dé tombé se divise par lui, arrondi au supérieur, avant `mod` (`deDivise`). ADE II 21 l.291 */
  diviseur?: number;
  forcedRoll?: number;
  /** UNITÉ du total, pour la rangée qui le montre (« m », « jours », « Blessures ») — AFFICHAGE pur :
   *  aucune logique ne la lit. Absente = le total se lit nu. */
  unite?: string;
  /** Seul le siège MJ voit ce que le dé a donné. MyEdO/game#7472 */
  auMJ?: true;
}

/** LE DÉ NU comme déclaration d'ÉTAPE : le tirage, plus SA lecture — ici la plus pauvre, aucune (le
 *  total EST la conséquence). `CascadeTableDecl` ci-dessous est l'autre lecture du MÊME tirage ; les
 *  deux ne divergent que par leur `result`, ce qui interdit une intersection naïve (le socle prend
 *  donc `CascadeDeTirage` en paramètre partout où il ROULE, jamais la déclaration complète). */
export interface CascadeDeDecl extends CascadeDeTirage {
  /** Les DÉS du tirage (`engine/dice.DiceSpec`) : un dé NU n'a aucune table où les prendre, sa
   *  déclaration les porte (`etapesSansTest.DieStepSpec.spec`). Une TABLE porte les siens
   *  (`cascade.TableStepDef.die`), seul porteur du dé d'une étape à table (#1667). */
  spec: DiceSpec;
  result?: CascadeDeResult | null;
  /** LECTURE EN SEUIL de ce tirage (#1508) — troisième lecture du MÊME dé, à côté de la nue (le total EST
   *  la conséquence) et de la table : le total est comparé à un INDICE. Déclaré SUR l'étape, comme
   *  `tableId` l'est pour une table, pour que la rangée MONTRE contre quoi le dé est tombé. */
  seuil?: SeuilDeSauvegarde;
  /** LECTURE DÉ PAR DÉ d'un lot (« lancez 1d100 pour chaque membre d'équipage », MDG 74 l.56-71) : chaque dé de `spec`
   *  se compare à ce nombre, et le total compte ceux qui ne le dépassent pas (`CascadeDeResult.rangs`). */
  chacunSous?: number;
}

/** Issue d'un dé NU (posée par `roulerDe`) : le dé NATUREL (celui qu'un siège pose, celui que la
 *  rangée montre) et le TOTAL qui fait la conséquence (`totalDuDe(spec, naturel) + mod`). */
export interface CascadeDeResult {
  roll: number;
  total: number;
  /** Les rangs, dans le lot, des dés sous le nombre de `CascadeDeDecl.chacunSous`. */
  rangs?: number[];
}

/** TIRAGE SUR TABLE d'une étape de cascade — le MÊME dé (`CascadeDeDecl`), LU en table : le total
 *  sert de dé EFFECTIF au lookup de `tableId` (lecteur `tableStepDef` de `noyau/tableDEtape.ts`).
 *  `result` absent = dé non jeté (interaction `'table'`). */
export type CascadeTableDecl = CascadeDeTirage & {
  tableId: string;
  /** La borne du dé effectif, au lieu de lever hors de la table : `'minimum'` le ramène à la PREMIÈRE ligne (Blessures
   *  critiques, LDB 18 l.17 : « avec un résultat minimum de 01 »), `'plage'` à la première ou à la dernière (le jet de
   *  météo d'étape décalé par la région, MyEdO/game#5490). Sans borne, un dé effectif hors de la table est un fail-fast. */
  clamp?: 'minimum' | 'plage';
  /** Les dizaines et les unités du dé NATUREL s'échangent avant le lookup. Lustria 83 l.80 */
  inverse?: true;
  result?: CascadeTableResult | null;
};

/** Issue d'un tirage sur table (posée par `rollTableStep`) : le dé NATUREL, le dé EFFECTIF qui a servi
 *  au lookup (`roll + mod`, le dé inversé sous `inverse`), l'id STABLE de la ligne trouvée (toute logique s'y attache — jamais le
 *  libellé) et les lignes de l'entrée, vides quand sa fiche de Codex porte sa prose (`ditDeLaRangee`). */
export interface CascadeTableResult {
  roll: number;
  die: number;
  id: string;
  lines: string[];
  /** L'issue du tour de pot (`TableStepDef.issueDuPot`), que l'hôte rédige. */
  issueDuPot?: SequencePotOutcome;
}

/** Déclaration de tirage DÉJÀ RÉSOLU — `result` requis (et non nul). Ce que RAPPORTE une surface qui
 *  montre un dé tombé (`revealToStep`), par opposition à la déclaration ouverte `CascadeTableDecl`
 *  qu'une étape à table fait JETER par sa fenêtre (`tableStep`). La distinction est au TYPE : une
 *  déclaration sans résultat passée à une surface de rapport rendrait `stepInteraction` `'table'` —
 *  un tirage à faire, ouvert par une porte qui n'en est pas une, et sans enjeu (#1262 V2 L6). */
export type CascadeTableDone = CascadeTableDecl & { result: CascadeTableResult };

/** Les deux LECTURES d'un dé d'étape (#1426) — cf. `LectureDuDe`. */
export type StepEvaluation = 'test' | 'seuil';

/** VERDICT d'un dé lu en `'seuil'` (#2389) : ce que dit la rangée selon que `dé ≤ cible` ou non. */
export interface SeuilVerdict { reussite: PlayerText; echec: PlayerText }

/**
 * UNE étape de cascade : elle LANCE (cible + libellé de ligne) ou elle ne lance pas (affichage, choix,
 * table, batch — ni l'un ni l'autre). Le lien est porté par le TYPE, pas par un repli d'affichage :
 * l'hôte n'a pas de « Jet » de secours à écrire quand un constructeur oublie le libellé —
 * l'oubli ne compile pas (#1078 LOT C1).
 */
export type CascadeStep = CascadeRollStep | (CascadeStepBase & { target?: undefined; rollLabel?: undefined; teste?: undefined });

/** SURFACE des dés d'une séquence résolue par un pilote sans fenêtre, DÉCLARÉE par ce pilote : `'tirages'`, chaque dé
 *  entre à l'entrée unique que la séquence écrit à sa clôture (#7589) ; `'pv'`, les rangées de ses bandes : le
 *  procès-verbal structuré d'une traversée (`TravelPlan.procesVerbal`, écrit au commit de la bande par
 *  `voyageCadence.noterAuProcesVerbal`) montre chaque dé, ligne par ligne — le journal ne les redit pas
 *  (#1291). Absente = le journal est la seule surface, il porte les dés. */
export type RowSurface = 'pv' | 'tirages';

/** Contexte de lancement d'un pilote immédiat PARQUÉ, rejoué tel quel à sa reprise : `sansContexte` = lancé
 *  sans `ctx` (un combat ouvert en plein vol arrête la boucle sans rien empiler) ; `rowSurface` = la
 *  surface de rangées qu'il avait déclarée, que chaque commit de bande de la suite honore ; `arret` = l'étape où il
 *  rend la main à la fenêtre : `'vraisChoix'`, chaque vrai choix d'un siège (`cascade.jouerLaJournee`, #3534) ;
 *  `'tenues'`, chaque étape qu'un siège humain tient (`rollSeam.openSequence`, #5042) ; `'horsOrdres'`, chaque étape
 *  qu'un siège humain tient et qu'aucun ordre ne commande (`meta.horsOrdres`) ; `'ordres'`, ce que commandent les ordres du
 *  trajet au moment de l'étape : `'horsOrdres'` commandée, `'vraisChoix'` jour par jour (`traverseeCommandee`, #4173). */
export type ReprisePilote = { sansContexte?: true; rowSurface?: RowSurface; arret?: 'vraisChoix' | 'tenues' | 'horsOrdres' | 'ordres' };

/** Une séquence que le pilote immédiat a parquée, et qu'il reprend (`reprendreLePilote`). */
export type SequenceDuPilote = PendingCascade & { piloteImmediat: ReprisePilote };

/**
 * CASCADE séquentielle influençable (régime choisi par l'utilisateur pour les jets de NUIT et de
 * VOYAGE — cf. docs/superpowers/specs/2026-06-14-multi-roll-modal-design.md, Étape 3) : on présente
 * UNE étape à la fois, chacune avec son cycle Chance/+1 DR/Pacte/Résilience, on valide, on enchaîne.
 * `participants` = les étapes de la séquence. `cursor` =
 * l'étape courante. À la validation d'une étape, sa conséquence est appliquée (`applierDe`) et
 * elle peut INSÉRER des étapes suivantes (dépendance : abri → nombre de jets d'Exposition). `purpose`
 * pilote la FINALISATION (reprise de voyage…). Même fabrique que le Test Étendu — seule la sémantique
 * d'étape (conséquence par `kind` au lieu d'un cumul de DR) change. */
export interface PendingCascade extends MultiPending<CascadeStep> {
  title: PlayerText;
  icon?: IconId;
  /** Index de l'étape courante dans `participants`. */
  cursor: number;
  /**
   * COMPTEUR MONOTONE de poussées de cette séquence (#1508) — la source de l'IDENTITÉ des étapes
   * appendues (`cascade.pushStep` le sert à la fabrique, `etapesSansTest.pushDie` en fait son id).
   *
   * Un compteur, jamais `participants.length` : la longueur RECULE (troncature `stopSequence`, préfixe
   * d'une séquence suspendue), et un id déjà porté par un survivant serait re-servi — deux étapes de
   * même id, et la suite d'un dé accrochée au mauvais porteur. Sérialisé avec la cascade : il traverse
   * la sauvegarde et le réseau, comme les ids qu'il produit.
   *
   * Il vit chez le PILOTE pendant qu'une séquence se joue (`cascade.PiloteDuCommit.seq`) et revient ici
   * à chaque écriture du slot : le goulot ne le relit pas du store, qu'un pilote peut n'avoir pas encore
   * écrit — c'est ce qui le garde monotone sur les trois pilotes.
   */
  seq: number;
  /** Finalisation : 'night' (bilan de repos ; sa halte reprend la route, borne `travelHalt`), 'travelDay' (jets du JOUR de
   *  voyage — fluvial/… : à la clôture, le store recalcule la progression du jour puis enchaîne halte/
   *  arrivée via le handler du domaine), 'test' (autonome), 'combat' (conséquences d'un jet de combat —
   *  fermeture simple, pas de reprise), 'sequence' (manche d'une SÉQUENCE — poursuite terrestre, jeu de
   *  taverne opposé… : à la clôture le store passe la manche au réducteur du socle, qui rouvre ou dénoue,
   *  cf. noyau/sequenceCore) ; 'seaScorbut'/
   *  'seaExhaustion' : les BANDES de l'entretien-survie maritime (Scorbut MDG 75 l.29, Épuisement
   *  MDG 61 l.70-72) — une rangée par héros appelé, surfacée dès qu'un siège humain tient l'un d'eux
   *  (`surfaceDesJets.surfaceDesEtapes`, #1479) ; à la clôture, le store enchaîne la phase suivante de la
   *  journée (`continueSeaDayAfterScorbut`/`continueSeaDayAfterExhaustion`) ;
   *  'seaActivities' (MDG 80 l.5) — `continueSeaActivitiesAfterCascade` enchaîne les Activités.
   *  En mer, la halte de nuit reprend après la dernière. Au port, la fenêtre se ferme.
   *  'riverExposure' (MSRC 54 : le dé d'Exposition hydrique de
   *  la descente fluviale et ses Tests, puis les Tests de Contraction, joués APRÈS le jour, avant la halte — la
   *  clôture enchaîne `continueRiverDayAfterExposure`, `perilsDuFleuve.ts`, pour DIFFÉRER la halte de nuit le
   *  temps de ces Tests, cf. #344) ; 'airHealth' : les Tests de santé d'un jour de vol, avant sa halte
   *  (`continueAirDayAfterHealth`, `airVoyageFlow.ts`). 'upkeep' (entretien quotidien d'une AVANCE D'HORLOGE hors repos/voyage
   *  — Faim/Soif/maladie/convalescence/dessoûlage différés ; clôture sans suite propre, `dispatchCascadeDone`
   *  n'a qu'à vérifier l'anéantissement). 'interlude' (#942 L7 : les d100 d'Événement « Entre deux
   *  aventures » restés à poser, un par héros, puis le dénouement de GROUPE des bourses en étape
   *  FINALE — la phase 'tirage' de `InterludeState` dure le temps de cette séquence ; clôture sans
   *  suite propre, le dénouement vit dans l'applier de sa dernière étape). 'affichage' (#942 L8 :
   *  séquence d'AFFICHAGE PUR — étapes sans jet ni choix, poussées hors combat par `pushReveal` quand
   *  aucune séquence n'est en vol ; clôture sans AUCUNE suite propre, `dispatchCascadeDone` n'a qu'à
   *  reprendre une éventuelle séquence parquée) ;
   *  'seaHealth' : Contraction avant le pas d'horloge en mer, puis entretien avant le pas rapide suivant
   *  (`continuerLeTempsEnMer`). */
  purpose: 'night' | 'travelDay' | 'test' | 'combat' | 'sequence' | 'seaScorbut' | 'seaExposure' | 'seaExhaustion' | 'seaHealth' | 'seaActivities' | 'riverExposure' | 'airHealth' | 'upkeep' | 'interlude' | 'affichage';
  /** HALTE de voyage : la finalisation REPREND la route (continueTravelAfterNight). */
  travelHalt?: boolean;
  /** Reprend le passage au combattant suivant à la clôture des Tests de fin de Tour. */
  turnBoundary?: boolean;
  /** La fin du Round `round` attend les dés ou les Tests qu'un crochet a ouverts, et reprend après lui (`apres`), les
   *  lignes des héros déjà dites gardées pour la révélation. CRB 042 l.53-55 */
  repriseDuRound?: { round: number; lignes: EntreeDuJournal[]; apres?: string };
  /** Phase d'Initiative d'une ouverture de combat : à sa clôture, l'ordre se calcule et l'ouverture reprend, la Surprise
   *  `surprise` comprise (`ouverture.reprendreLOuverture`). LDB 13 l.31 ; CRB 033 l.29 */
  ouvertureDuCombat?: { surprise?: { surpris: CampDeLaRencontre; embusque: CampDeLaRencontre } };
  /** Relance de l'Initiative au Round `round` : à sa clôture, l'ordre se calcule, ou suit son départage s'il est déjà posé
   *  (`ordonnee`), et le Round reprend (`combat/passageDuTour.reprendreLaRelance`). LDB 13 l.43 */
  relanceDInitiative?: { round: number; ordonnee?: true };
  /** Cascade de PEUR de FIN de Round (combat) : à sa fermeture, le store ré-appelle `resolveRoundBoundary`
   *  pour enchaîner sur la pause de début de Round (la Peur est marquée testée ce Round). */
  roundBoundary?: boolean;
  /** Cascade de FIN DE COMBAT (Tests de maladie et `influences-corruptrices` des héros survivants, LDB 18/19/20)
   *  ouverte AVANT l'écran de fin : à sa fermeture, le store enchaîne sur `finishCombatEnd` (writeback
   *  + écran de victoire/défaite) au lieu de reprendre l'IA, sur l'issue qu'elle porte. */
  combatEndBoundary?: IssuesDesCamps;
  /** Cascade de DÉFENSE à une MANŒUVRE de zone IA (Souffle/Vomi/Regard/Étreinte/Langue, LDB 85) : chaque
   *  héros ciblé y jette sa réaction INFLUENÇABLE. À la fermeture, le store REPREND le tour de la créature
   *  `attackerId` (attaques gratuites restantes puis avance) au lieu du `resumeSuspendedAI` générique. */
  maneuverResume?: { attackerId: string };
  /** Séquence PARQUÉE par le pilote IMMÉDIAT (`cascade.runCascadeImmediate`) sur un choix sans défaut,
   *  ou derrière ce que l'applier d'une étape a ouvert (séquence ou combat) : le choix validé, ou ce qui
   *  a été ouvert clos, la suite reprend par ce même pilote (`cascade.avanceUnPas`,
   *  `cascade.resumeSuspendedCascade`), jamais en fenêtre, avec le CONTEXTE de son lancement
   *  (`ReprisePilote`). */
  piloteImmediat?: ReprisePilote;
  /** ACCOSTAGE à finaliser À LA CLÔTURE (MDG 79 l.164) : une cascade dont la fermeture doit résoudre
   *  l'événement de port puis transitionner vers la scène du lieu — porté par la désertion à la relâche
   *  (choix `relacheATerre.accorder`), surfacée au siège MJ (`travelPlan` déjà nul à l'accostage, hors de la branche
   *  générique `purpose:'test' && travelPlan.sea`). La clôture (`dispatchCascadeDone`) enchaîne
   *  `finalizePortArrival` — `finalizePortArrivalTo` peut ouvrir SA propre cascade (le tirage de l'événement)
   *  sans garde de synchro puisque `pendingCascade` est DÉJÀ null post-`advanceCascade` (#387, patron #383).
   *  `evenementTire` : la cascade est CELLE du tirage de l'événement de port (`finalizePortArrivalTo`) — sa clôture fait seulement l'arrivée au lieu. */
  portArrival?: { toPlaceId: IdDeLieu; allow: boolean; evenementTire?: boolean; route?: string };
  /** Repos MULTI-JOURS authoré (#347, `noyau/restFlow.ts`) : nuits ENCORE à enchaîner après CETTE
   *  cascade + le contexte de repos (couchage/pitance par héros) nécessaire pour reconstruire la nuit
   *  suivante. La clôture ('night' purpose) enchaîne `continueRestNights` tant que `nightsLeft > 0` —
   *  CHAQUE nuit reste sa PROPRE cascade influençable (patron #253, jamais un jet pré-résolu) ; la nuit
   *  N+1 ne peut PAS être pré-construite avant que la nuit N soit validée (l'entretien du jour N+1 lit
   *  l'état MUTÉ par la nuit N — compteurs de faim/soif, jours de maladie…). */
  restNights?: { p: import('../chambresDuRepos').PendingRest; nightsLeft: number; auCoucher?: import('../contagion').ContagionSpec[] };
  /** SUITE confiée à la séquence quand aucune de ses étapes ne la fait attendre (#5904, `effets/suites.confierLaSuite`) :
   *  jouée à sa clôture (`dispatchCascadeDone`), slot libre, avant la reprise de la pile ; elle voyage avec ses bornes
   *  (`cascade.fusionnerLesBornes`). */
  apresSequence?: Suite;
}
