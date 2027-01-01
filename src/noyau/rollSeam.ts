/**
 * SEAM DE JET UNIQUE (#275) — LA porte déclarative de tout dé du jeu : le call-site DÉCRIT, la porte
 * décide du surfaçage. Extension de la fabrique existante (`makeRollFlow`/`FLOWS`,
 * `rollFlowFactory.ts`) + `cascade.ts` (séquenceur) — RIEN de parallèle.
 *
 * `openRoll` DÉCRIT un jet (`RollRequest`) et une CONTINUATION enregistrée par `kind`
 * (`applierDe`, `cascade.ts`) ; la porte DÉRIVE la surface des PORTEURS RÉELS du jet
 * (#1479) via les prédicats EXISTANTS (`surfaceOf`/`cadenceAuto`/`resoluSousOrdres`) :
 *   M = modale influençable (`startCascade`, propriétaire = l'acteur humain) ;
 *   V = étape visible-lançable MJ (`startCascade`, propriétaire = le siège `gmSeat` — un `actorId`
 *       d'ennemi EN BATAILLE via `seatOwns` (`sieges.ts`), une étape MONDE sans acteur via
 *       le marqueur `CascadeStep.worldOwner` + le sentinel `WORLD_STEP_OWNER` (`pendings/cascade.ts`), Ronde 1) ;
 *   I = inline-PV (`runCascadeImmediate`, aucune influence, conséquence appliquée d'office).
 * Consommé (mesure du 2026-08-04) par SIX flux : `innFlow`, `landMarketFlow`, `merchantFlow`,
 * `portFlow`, `voyageEnMer/`, `tavernFlow` ; les autres flux montent leurs étapes par les mints de ce module. Aucun
 * dé ne se tire hors de la porte (`murs/porte-du-jet`, `oxlint.config.mjs`) ; chemins : `docs/registre-jets.md`.
 */
import type { IconId } from '../data/schemas/icons';
import type { Get, Set } from './flowTypes';
import type { Combatant, CharKey, Difficulty, ContexteDeTest, ModLine } from '../engine/types';
import type { PairedSense } from '../engine/ops/contexte';
import type { CascadeStep, CascadeSecondRead, PendingCascade, SeuilVerdict } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { RevealEntry, PendingDeviation } from './pendings/critique';
import type { PendingBladeTrap, PendingMiscastStep, PendingDeuxJets } from './pendings/incident';
import type { CandidatDuTest, JetDuGroupe } from './pendings/test';
import type { BuiltCascadeStep } from './stepBrand';
import type { PlayerText } from '../i18n/playerText';
import { designeDuSujet, rollLine, type RollLineSpec } from './ligneDeJet';
import type { RecapLine } from './recapLine';
import type { IssuesDesCamps } from '../engine/toucheResolue';
import { startCascade, pushStep, porteursDeLEtape } from './cascade';
import { runCascadeImmediate, attendUnVraiChoix } from './piloteDeCascade';
import { clampStepAmount } from './jetDeLEtape';
import { compteurDeSequence } from './sequenceOuverte';
import { type GenreDEtape } from './tablesPosees';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import {
  contexteDuJet,
  type CadreDuTest,
  type JetPose,
  type TestResult,
  jeterLeD100,
  jeterLeTest,
  relancer,
  type JetDeTest,
  type Jeteur,
} from '../engine/tests';
import { garanti } from '../lib/garanti';
import { type TestDesigne, type VoieDuTest, contexteDuSujet } from '../engine/skills';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { porteurParId } from './monde/combatants';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { traverseeCommandee } from './voyageCadence';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { t } from '../i18n';
import { cibleDe, cibleMesuree, type CeQueTeste } from '../engine/tests';
import type { DiceSpec, FacesDeNaissance } from '../engine/dice';
import { hashSeed, makeRNG, plageNaturelle, roll, type FluxDeDes, type SourceDeDes } from '../engine/dice';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import { battleRng } from './battleRng';
import type { MenaceId } from '../engine/menace';
import { conditionsTenues } from './soldeDuJet';
import {
  type BandLigne,
  type LigneMonde,
  type LigneMontee,
  type LigneNommee,
  type PorteurDuMonde,
  refusePorte,
  refusSansSujet,
  type RollRequest,
  rollStep,
  type StakeRef,
} from './jetMonte';
import { composeRollLabel } from './libellesDeJet';
import { surfaceDeLEtape, surfaceDesEtapes, surfaceOf } from './surfaceDesJets';
import { candidatsDuTest, champsDuJeuDeGroupe, type GroupeDuTest, type LigneDuGroupe, ligneReportee, outilDuCandidat, soutienDuCandidat } from './jetDeGroupe';
import { type DisplaySpec, displayStep, worldStep } from './etapesSansTest';
import { type BandOpenSpec, type BandRowsSpec, buildBand } from './bandes';
import { type TableSpec, tableStep } from './etapesATable';

/** Résout un test skill/characteristic SIMPLE (mono, côté `actorId`) en `CascadeStep`
 *  prêt pour `startCascade`/`runCascadeImmediate` — calque `openSkillTest` (`effets/testDuFlux.ts`)
 *  réduit au cas générique (pas de candidats/mod social : hors périmètre du seam Ronde 0). */
function buildMonoStep(get: Get, req: RollRequest, kind: GenreDEtape, meta?: CascadeStepMeta): CascadeStep | undefined {
  const { catalogue: cat } = get();
  const actorId = 'actorId' in req.side ? req.side.actorId : undefined;
  const actor = actorId ? porteurParId(get(), actorId) : undefined;
  const teste = designeDuSujet(req.test);
  if (!teste) return refusSansSujet(`mono « ${kind} »`);
  const line = rollLine({ actor, test: req.test, difficulty: req.difficulty, whenHolds: conditionsTenues(get()) }, cat);
  return {
    id: kind,
    kind,
    actorId,
    label: composeRollLabel(actor, req.actionLabel, req.test, cat),
    // Difficulté en donnée de LIGNE (#1072) : la modale la rend en texte + valeur sur la rangée ; sa
    // valeur est déjà comprise dans `target` (`rollLine`).
    difficulty: req.difficulty,
    // Compétence DÉRIVÉE du catalogue (`testSkillLabel`) — jamais `req.actionLabel` sauf repli.
    rollLabel: testSkillLabel(req.test, cat) ?? req.actionLabel,
    teste,
    base: line.base,
    ...(line.mods.length ? { mods: line.mods } : {}),
    ...cibleMesuree(line),
    result: null,
    menace: req.test.menace,
    ...(req.test.contexte ? { contexte: req.test.contexte } : {}),
    stake: req.stake,
    meta,
  };
}

/** Résout le côté `batch` en étape À PARTICIPANTS (seam de jet #275 Décision 4 cran 1/2, FERME l'écart
 *  2 de la Ronde 0) : UNE rangée par contributeur (`CascadeStep.participants`), non résolue — le jet de
 *  chaque contributeur vit dans la modale (flux `cascadeEnBande`) ou, en surface I, dans
 *  `cascade.rollBatchParticipants` (`runCascadeImmediate`). L'AGRÉGAT (`step.aggregate` + `step.meta`
 *  NEUTRE : `aggregateFlatDR`/`aggregateCapTo`/`aggregateOpposeSl`) est calculé GÉNÉRIQUEMENT par
 *  `agregatDeBande.aggregateBatchStep` à la VALIDATION — ce constructeur ne lance AUCUN dé lui-même : chaque
 *  contributeur reste influençable individuellement avant l'agrégat (écart 2 de la Ronde 0). */
function buildBatchStep(get: Get, req: RollRequest, kind: GenreDEtape, meta?: CascadeStepMeta): CascadeStep {
  const participants = 'participants' in req.side ? req.side.participants : [];
  void get;
  // POSSESSION dérivée des rangées, MÊME règle que `bandStep` (#1262 V2 L4) : plusieurs porteurs →
  // `groupOwner` (owner `'*'`, chaque siège tient SA rangée), un seul → SON `actorId`. Sans elle,
  // l'arbitre rend la fenêtre au siège du monde — le siège du contributeur ne voit jamais son jet.
  const porteurs = new Set(participants.map((p) => p.id));
  return {
    id: kind,
    kind,
    label: dataLabel(req.actionLabel),
    ...(porteurs.size > 1 ? { groupOwner: true } : participants.length ? { actorId: participants[0].id } : {}),
    participants,
    aggregate: req.aggregate ?? 'summed-dr',
    stake: req.stake,
    meta,
  };
}

/**
 * LA PORTE UNIQUE (Décision 1). Dérive la surface des PORTEURS de la requête (#1479), construit
 * l'étape puis :
 *  - M/V (surfacé) : `startCascade` — la CONTINUATION est l'applier `kind` (lu à l'« Appliquer »,
 *    déjà câblé par `commitStep`/`applierDe`) ;
 *  - I (inline) : `runCascadeImmediate` — MÊME applier, appelé d'office (mirror `runSkillTest`).
 * `meta` = paramètres SÉRIALISABLES de la conséquence (jamais de closure — coop, `CascadeStepMeta`).
 * Rend le retour de `ouvrirLEtape` : l'étape résolue sur place, ou `undefined` (fenêtre ouverte, pilote
 * interrompu, aucun candidat) — l'appelant qui ENCHAÎNE lit CE retour, jamais le slot.
 */
export function openRoll(get: Get, set: Set, req: RollRequest, kind: GenreDEtape, meta?: CascadeStepMeta): CascadeStep[] | undefined {
  // BANDE ou MONO : le NOMBRE de porteurs déclarés, jamais une classe (#1479) — le mono EST la bande à
  // N=1, et une requête qui déclare ses contributeurs monte ses rangées.
  const step = 'participants' in req.side ? buildBatchStep(get, req, kind, meta) : buildMonoStep(get, req, kind, meta);
  return step && ouvrirLEtape(get, set, step, req.actionLabel);
}

/** LA QUEUE UNIQUE d'une étape ouverte SEULE : sa surface se dérive des porteurs de l'ÉTAPE
 *  (`porteursDeLEtape`) — I : pilote immédiat, dont le retour est rendu tel quel (contrat de
 *  `runCascadeImmediate`), arrêté au vrai choix qu'un applier offre à un siège (`cascade.attendUnVraiChoix`), sauf de
 *  l'étape tenue que les ordres d'une traversée commandent ; M/V : la fenêtre, `undefined`. Cette surface porte
 *  la cadence ; celle d'un choix (`openChoice`) passe par `openSequence`, qui ne la subit pas. */
export function ouvrirLEtape(get: Get, set: Set, step: CascadeStep, title: PlayerText): CascadeStep[] | undefined {
  if (!step.aLaMain && surfaceDeLEtape(get, step) === 'I') {
    const commandee = porteursDeLEtape(step).some((id) => surfaceOf(get, id));
    return runCascadeImmediate(get, set, [step], commandee ? undefined : { title, purpose: 'test', arret: 'vraisChoix' });
  }
  startCascade(get, set, { title, purpose: 'test', steps: [step] });
  return undefined;
}

/** Le Test du GROUPE (#6561) : le proposé de `candidatsDuTest` jette, les joueurs retiennent d'autres participants
 *  (réglage `participants`). `sansSoutien` : LDB 12 l.197. `membres` : ceux de la compagnie qui le passe, le groupe par défaut. */
export function openPartyTest(
  get: Get, set: Set,
  spec: { skill: RefDesignee; characteristic?: CharKey; sansSoutien?: boolean; sense?: PairedSense; menace?: MenaceId; contexte?: ContexteDeTest; membres?: readonly Combatant[]; actionLabel: PlayerText; difficulty: LigneDuGroupe['difficulty']; stake: StakeRef; surLaCible?: ModLine[] },
  kind: GenreDEtape,
  meta?: CascadeStepMeta,
): void {
  const { skill, characteristic, sansSoutien, sense, menace, contexte, actionLabel, difficulty, stake, surLaCible } = spec;
  const cat = catalogueDu(get());
  const step = monoStep({
    id: idDansLaSequence(get, kind, 'test'), kind, label: composeRollLabel(undefined, actionLabel, { skill, characteristic }, cat), difficulty, stake,
    ...(menace ? { menace } : {}), ...(contexte ? { contexte } : {}), ...(meta ? { meta } : {}),
    groupe: { membres: spec.membres ?? get().party, ...(sansSoutien ? { sansSoutien } : {}) }, test: { skill, characteristic }, ligne: { sense, surLaCible, whenHolds: conditionsTenues(get()) },
  }, cat);
  if (step) ouvrirLEtape(get, set, step, actionLabel);
}

/**
 * FORME STÉRÉOTYPÉE 2/2 (#352 extension) : dé du siège MONDE — recherche d'acheteur, chance d'un péril
 * d'auteur : aucune compétence, un NOMBRE VISÉ posé par l'appelant. L'étape est celle de
 * `worldStep` (possession `worldOwner`, même lecture `'seuil'`, même verdict exigé) ; sa SURFACE
 * est celle de son porteur, dérivé de l'étape (`ouvrirLEtape`). SOURCE UNIQUE, cf.
 * `openPartyTest`.
 *
 * Aucune Difficulté (#2389) : un vrai Test de monde se déclare par `monoStep`, porteur `monde`.
 */
export function openWorldTest(
  get: Get, set: Set,
  spec: { actionLabel: PlayerText; cible: number; verdict: SeuilVerdict; stake?: StakeRef },
  kind: GenreDEtape,
  meta?: CascadeStepMeta,
): CascadeStep[] | undefined {
  const step = worldStep({
    id: kind, kind, worldOwner: true,
    label: composeRollLabel(undefined, spec.actionLabel, {}, catalogueDu(get())),
    rollLabel: spec.actionLabel,
    cible: spec.cible,
    verdict: spec.verdict,
    ...(spec.stake ? { stake: spec.stake } : {}),
    ...(meta ? { meta } : {}),
  });
  return ouvrirLEtape(get, set, step, spec.actionLabel);
}

/**
 * PORTE DE BANDE (#1262) — une entrée de règle mise en jeu face à N porteurs, UNE fenêtre
 * (`buildBand` + `startCascade`).
 *
 * Zéro rangée : aucune fenêtre (rien n'est mis en jeu).
 */
export function openBand(get: Get, set: Set, spec: BandOpenSpec): CascadeStep[] | undefined {
  const step = buildBand(get, spec);
  if (!step) return undefined;
  return openSequence(get, set, {
    title: spec.title,
    purpose: spec.purpose,
    ...(spec.icon ? { icon: spec.icon } : {}),
    steps: [step],
  });
}

/** DÉCLARATION d'une étape de CHOIX : une décision, zéro dé (renoncement, Destin, cible de monture,
 *  déviation d'un Critique). */
export interface ChoiceSpec {
  id: string;
  kind: GenreDEtape;
  label: PlayerText;
  icon?: IconId;
  /** PORTEUR de la décision, REQUIS : l'arbitre (`modalArbiter`) route la fenêtre à son siège. Sans
   *  lui l'owner serait `undefined` — fenêtre au siège du monde (`siegeDe`), qui trancherait la voie d'autrui. Une
   *  étape de choix n'a donc QUE cette possession (cf. `groupOwner` ci-dessous). */
  actorId: string;
  /** POSSESSION DE GROUPE REFUSÉE AU TYPE (#1262 V4) : sous owner `'*'`, le choix se posant au niveau de
   *  l'ÉTAPE (`setCascadeChoice`), n'importe quel siège trancherait la voie d'autrui. Ce
   *  `never` ferme aussi la voie d'un objet ÉLARGI passé par variable ou épandage. */
  groupOwner?: never;
  /** Les VOIES offertes. `label` est du TEXTE JOUEUR marqué (#1318 V8a₁) : un bouton de choix est lu
   *  par le joueur au même titre que le titre de l'étape — le murage vaut donc aussi pour lui. `refus` =
   *  la cause qui FERME cette voie, recopiée sur l'étape (`CascadeStep.options`) ; `exige` = le Test que la voie coûte. */
  options: readonly { key: string; label: PlayerText; detail?: string; exige?: string; refus?: RaisonDuRefus }[];
  /** Clé retenue d'office par une résolution IMMÉDIATE (`runCascadeImmediate`) — l'une des `options`. */
  defaultChoice?: string;
  /** Enjeu annoncé avant le choix, lorsque les options modifient un test à venir. */
  stake?: StakeRef;
  /** Fiche de règle encadrant le choix. */
  stakeRule?: { category: string; id: string };
  /** HYBRIDE choix + RÉVÉLATION (#1262 B5) : la décision se prend DEVANT la charge riche qui la motive
   *  (le Critique pré-tiré d'une déviation). Recopiée telle quelle sur l'étape — l'hôte la rend
   *  sous les options. Le rendu d'une révélation n'est pas une seconde étape à enchaîner. */
  reveal?: RevealEntry;
  /** Lignes de conséquence DÉJÀ écrites qui exposent l'enjeu du choix (Piège-lame : ce que chaque voie
   *  coûte). Structurées (`RecapLine[]`), rendues par le renderer partagé. */
  outcome?: RecapLine[];
  /** CHARGE de l'applier « déviation » (`combat/`) : le Critique pré-tiré et le contexte d'attaque
   *  dont la voie choisie décide. Recopiée telle quelle — une charge n'est pas une forme : elle ne
   *  rend rien et ne change pas l'interaction de l'étape, elle est ce que l'applier LIT au commit. */
  deviation?: PendingDeviation;
  /** CHARGE de l'applier « piège-lame » (`combat/`) : le contexte du Test opposé de Force. */
  piegeLame?: PendingBladeTrap;
  /** CHARGE de l'applier de garde (`gardeDeDeuxJets`) : l'étape doublée et ses deux jets. */
  deuxJets?: PendingDeuxJets;
  /** CHARGE de l'applier `imparfaiteAIgnorer` : l'Imparfaite qui se tire si elle est subie. ADE II 21 l.448 */
  incantationImparfaite?: PendingMiscastStep;
  meta?: CascadeStepMeta;
  /** L'étape s'annule sans choix (`annulerLEtapeCourante`), ses étapes de `remplacement` posées derrière elle. */
  annulable?: CascadeStep['annulable'];
  /** L'étape reste due quand on quitte le combat (`CascadeStep.survitAuCombat`). */
  survitAuCombat?: true;
  /** L'étape se joue quand rien d'autre n'attend dans sa séquence (`CascadeStep.attendLaFin`). */
  attendLaFin?: true;
}

/**
 * CONSTRUCTEUR d'étape de CHOIX (#1262) — pose la possession du PORTEUR, et rien d'autre : pas de
 * `groupOwner`, pas de `test: {}` de convenance (un choix ne lance aucun dé).
 *
 * DEV : une déclaration fautive THROW. PROD : elle se journalise et la décision se DÉGRADE au lieu de
 * disparaître — un porteur manquant ne tient aucun siège, la décision se résout sur place à son
 * `defaultChoice` (`openChoice`), un `defaultChoice` étranger aux options est écarté (la résolution immédiate
 * s'y arrête). `undefined` dans le SEUL cas où il n'y a aucune décision à préserver : zéro option —
 * la fenêtre serait alors une impasse (`stepReady` attend un `chosen` qu'aucun bouton ne pose).
 */
export function choiceStep(spec: ChoiceSpec): BuiltCascadeStep | undefined {
  if (!spec.options.length) {
    refusePorte(`choix « ${spec.id} » (${spec.kind}) sans option — la fenêtre serait une impasse. Aucun choix ouvert.`);
    return undefined;
  }
  if (!spec.actorId) {
    refusePorte(`choix « ${spec.id} » (${spec.kind}) sans PORTEUR — aucun siège ne le tient, il se résout à son défaut.`);
  }
  const defaut = spec.defaultChoice != null && spec.options.some((o) => o.key === spec.defaultChoice) ? spec.defaultChoice : undefined;
  if (spec.defaultChoice != null && defaut == null) {
    refusePorte(`choix « ${spec.id} » (${spec.kind}) : `
      + `\`defaultChoice\` « ${spec.defaultChoice} » hors de ses options — écarté ; une résolution immédiate s'arrête sur ce choix.`);
  }
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.actorId ? { actorId: spec.actorId } : {}),
    options: spec.options.map((o) => structuredClone(o)), // #2097
    ...(defaut != null ? { defaultChoice: defaut } : {}),
    ...(spec.stake ? { stake: spec.stake } : {}),
    ...(spec.stakeRule ? { stakeRule: spec.stakeRule } : {}),
    ...(spec.reveal ? { reveal: spec.reveal } : {}),
    ...(spec.outcome ? { outcome: spec.outcome } : {}),
    ...(spec.deviation ? { deviation: spec.deviation } : {}),
    ...(spec.piegeLame ? { piegeLame: spec.piegeLame } : {}),
    ...(spec.deuxJets ? { deuxJets: spec.deuxJets } : {}),
    ...(spec.incantationImparfaite ? { incantationImparfaite: spec.incantationImparfaite } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
    ...(spec.annulable ? { annulable: spec.annulable } : {}),
    ...(spec.survitAuCombat ? { survitAuCombat: true } : {}),
    ...(spec.attendLaFin ? { attendLaFin: true } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `choiceStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** PORTE DE CHOIX (#1262) — `choiceStep` ouvert par `openSequence`, dont la surface se dérive de son porteur, hors
 *  cadence : la fenêtre au siège qui le tient, sinon la décision sur place à son `defaultChoice`. MyEdO/game#7060 */
export function openChoice(get: Get, set: Set, spec: ChoiceSpec & { title: PlayerText; purpose: PendingCascade['purpose'] }): void {
  const step = choiceStep(spec);
  if (!step) return;
  openSequence(get, set, {
    title: spec.title,
    purpose: spec.purpose,
    ...(spec.icon ? { icon: spec.icon } : {}),
    steps: [step],
  });
}

/** DÉCLARATION d'une étape de QUANTITÉ : une SAISIE NUMÉRIQUE bornée, zéro dé — le joueur pose un
 *  nombre dans la plage que l'étape déclare. Même possession qu'un choix (le porteur, requis), pour
 *  la même raison : le nombre se pose au niveau de l'ÉTAPE. */
export interface QuantitySpec {
  id: string;
  kind: GenreDEtape;
  label: PlayerText;
  icon?: IconId;
  /** PORTEUR de la saisie, REQUIS : l'arbitre (`modalArbiter`) route la fenêtre à son siège. */
  actorId: string;
  /** POSSESSION DE GROUPE REFUSÉE AU TYPE — calque de `ChoiceSpec.groupOwner` : sous owner `'*'`,
   *  n'importe quel siège poserait le nombre d'autrui. */
  groupOwner?: never;
  min: number;
  max: number;
  /** Pas du compteur (défaut 1). */
  step?: number;
  /** Ce qui se compte, au pluriel (« points ») — AFFICHAGE. */
  unit?: string;
  /** Valeur d'OUVERTURE (ramenée à la plage) — celle que garde une résolution IMMÉDIATE, et celle
   *  que le compteur montre d'emblée. Absente : `min`. */
  value?: number;
  /** Fiche de RÈGLE qui encadre la saisie (une étape sans jet n'a pas d'enjeu à dériver). */
  stakeRule?: { category: string; id: string };
  outcome?: RecapLine[];
  meta?: CascadeStepMeta;
}

/**
 * CONSTRUCTEUR d'étape de QUANTITÉ (#1279 Sf) — 6ᵉ interaction de la coquille : une plage, un
 * compteur, un nombre posé. La valeur d'ouverture est CALÉE par le site unique de la borne
 * (`clampStepAmount`, `cascade.ts`) : l'étape naît donc PRÊTE (`stepReady`), comme une étape
 * d'affichage — un compteur n'a pas d'état vide, et la résolution immédiate n'a aucun défaut
 * parallèle à consulter.
 *
 * `undefined` (DEV : throw) sur une plage VIDE (`max < min`) : la fenêtre n'aurait aucun nombre à
 * offrir — l'impasse de `choiceStep` sans option.
 */
export function quantityStep(spec: QuantitySpec): BuiltCascadeStep | undefined {
  if (!(spec.max >= spec.min)) {
    refusePorte(`quantité « ${spec.id} » (${spec.kind}) : plage vide [${spec.min}, ${spec.max}] — aucun nombre à poser. Aucune saisie ouverte.`);
    return undefined;
  }
  if (!spec.actorId) {
    refusePorte(`quantité « ${spec.id} » (${spec.kind}) sans PORTEUR — la fenêtre échoit au siège du monde, qui saisit pour autrui.`);
  }
  const quantity = {
    min: spec.min, max: spec.max,
    ...(spec.step != null ? { step: spec.step } : {}),
    ...(spec.unit ? { unit: spec.unit } : {}),
  };
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.actorId ? { actorId: spec.actorId } : {}),
    quantity,
    amount: clampStepAmount(quantity, spec.value ?? spec.min),
    ...(spec.stakeRule ? { stakeRule: spec.stakeRule } : {}),
    ...(spec.outcome ? { outcome: spec.outcome } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `quantityStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** Ce qui est vrai de TOUTE étape mono : un porteur, un jet, sa situation. `actorId`/`base`/`mods`/
 *  `target` ne sont PAS des champs de déclaration — le mint les pose. */
interface MonoBase extends Pick<CascadeStep, 'annulable' | 'decideur' | 'aLaMain' | 'enDefense' | 'arme' | 'autrePartie' | 'vsGroups' | 'vsStatus' | 'etat'> {
  id: string;
  kind: GenreDEtape;
  label: PlayerText;
  icon?: IconId;
  difficulty: Difficulty;
  /** Libellé de la COMPÉTENCE lancée. Absent : dérivé du catalogue (`testSkillLabel`), à défaut `label`. */
  rollLabel?: string;
  /** Tag de DONNÉE `menace` (auto-succès du talent Résistance (Menace), LDB 10). */
  menace?: MenaceId;
  /** Contexte du Test (`CascadeStepCore.contexte`). */
  contexte?: ContexteDeTest;
  /** Le Domaine du Sort lancé ou focalisé (`CascadeStepCore.domaine`). */
  domaine?: string;
  /** Ce Sort est d'un Domaine du Chaos (`CascadeStepCore.chaosMagic`). */
  chaosMagic?: true;
  /** Le DR exigé du Test (`CascadeStepCore.requireSL`). */
  requireSL?: number;
  /** Le cadre du Test (`RollParticipant.cadreDuTest`). */
  cadreDuTest?: CadreDuTest;
  /** Valeur cible d'un Test étendu (`RollParticipant.extendedDrTarget`). */
  extendedDrTarget?: number;
  /** DR déjà cumulé d'un Test étendu (`RollParticipant.extendedDrDone`). */
  extendedDrDone?: number;
  /** ENJEU du jet (#1117). Un `FlowTest` de donnée qui n'en écrit pas dérive le sien de l'entité qui
   *  l'exige (`withDerivedStake`, `combat/jetDuTestDeclenche.ts`). */
  stake: StakeRef;
  meta?: CascadeStepMeta;
  /** SECONDE LECTURE du MÊME dé (Test combiné, `LDB 12 l.202-208`) : la seconde valeur que ce jet
   *  tranche, et son nom. Aucun second tirage — l'issue est celle que le dé a mesurée (`cascade.secondReadOf`). */
  second?: CascadeSecondRead;
  /** HYBRIDE jet + RÉVÉLATION (#1262 B5) : la charge riche qui met le jet en situation. */
  reveal?: RevealEntry;
  /** Lignes de conséquence DÉJÀ écrites qui exposent l'enjeu du jet. */
  outcome?: RecapLine[];
  /** Les issues du jet tombé, que l'étape porte en `options` : la première, son défaut (`defaultChoice`), retenue
   *  d'avance (`chosen`), que le réglage `cascade.issue` remplace par l'autre. */
  issues?: readonly [defaut: NonNullable<CascadeStep['options']>[number], autre: NonNullable<CascadeStep['options']>[number]];
}

/**
 * DÉCLARATION d'une étape MONO — deux régimes EXCLUSIFS, et le compilateur tient l'exclusion :
 *  - `ligne` : la déclaration du jet (même forme qu'une rangée de bande), MONTÉE par le mint. Régime
 *    normal : elle nomme son `test`, ou pose une valeur d'une autre formule et dit alors son `teste` ;
 *  - `montee` : ligne DÉJÀ étalée, fournie par le producteur. Régime des jets dont le MONTAGE et
 *    l'ASSEMBLAGE ne tombent pas au même moment : les Tests d'entretien différés (`entretien/tests.ts` monte la
 *    ligne pendant l'entretien, `restFlow.deferredUpkeepSteps` assemble l'étape après) — remonter la
 *    ligne à l'assemblage la calculerait sur un héros que l'entretien a entre-temps changé (États,
 *    Blessures), donc sur une AUTRE cible. Ce que `bandStep` admet déjà pour ses rangées.
 *
 * Une ligne montée sort de `rollStep` ou de `ligneReportee`, jamais d'un littéral (`murs/jet-declare`).
 */
export type MonoSpec = (MonoBase & (
  | ({ actor: Combatant; monde?: never } & (
    | { ligne: LigneNommee; montee?: never; teste?: never }
    /** `teste` : ce que teste une ligne à valeur POSÉE qui ne nomme pas son `test` (#4848). */
    | { ligne: BandLigne & { test?: undefined }; montee?: never; teste: TestDesigne }
    /** `teste` : ce que teste la ligne montée, qui ne le porte pas (#4848). */
    | { montee: LigneMontee; ligne?: never; teste: TestDesigne }
  ))
  | ({ monde: PorteurDuMonde; actor?: never; montee?: never } & (
    | { ligne: LigneMonde; teste?: never }
    /** `teste` : la Puissance d'une armée, qu'aucun sujet de donnée ne nomme, à sa valeur POSÉE (ADE II 29 l.11). */
    | { ligne: Omit<LigneMonde, 'test'>; teste: { puissance: true } }
  ))
))
  /** Test de GROUPE (#6561) : le porteur est le proposé de `candidatsDuTest`, et l'étape porte les candidats parmi
   *  lesquels les joueurs retiennent les participants (réglage `participants`), chacun à sa Difficulté quand elle dépend de lui. */
  | (Omit<MonoBase, 'difficulty' | 'rollLabel'> & {
    difficulty: LigneDuGroupe['difficulty'];
    /** Le Test, ou les Tests au choix, les mêmes pour tous ou ceux de chaque candidat : chaque candidat prend sa voie, et
     *  la ligne de jet nomme la sienne. */
    test: SujetDuJet | readonly VoieDuTest[] | ((actor: Combatant) => SujetDuJet | readonly VoieDuTest[]);
    groupe: GroupeDuTest; ligne?: Omit<LigneDuGroupe, 'difficulty'>; rollLabel?: never; actor?: never; monde?: never; montee?: never; teste?: never;
  });

/**
 * CONSTRUCTEUR d'étape MONO (#1262) — un porteur, un jet, UNE fenêtre : la possession est posée ICI
 * (`actorId` du jeteur, ou `worldOwner` pour le porteur MONDE — le Test d'un navire, MDG 54 l.59),
 * la ligne par le monteur canonique (`rollStep`).
 *
 * La CIBLE est le garde-fou : une étape sans `target` est classée `'affichage'` par `stepInteraction`
 * (`cascade.ts`) — elle serait donc « prête » d'office, validée sans qu'aucun dé ne tombe. Un jet
 * fantôme, pas une étape muette. `undefined` (DEV : throw) plutôt que cette fenêtre-là.
 *
 * L'ENJEU est le second : le TYPE oblige à le déclarer (`MonoSpec.stake`), la porte REFUSE sa valeur
 * muette (DEV : throw ; PROD : journalisée, la fenêtre s'ouvre sans phrase plutôt que de perdre le
 * jet — la dégradation est visible, jamais silencieuse).
 */
export function monoStep(spec: MonoSpec, cat: Catalogue = catalogueDuProcessus()): BuiltCascadeStep | undefined {
  if ('groupe' in spec) return etapeDuGroupe(spec, cat);
  const actor = spec.monde === undefined ? spec.actor : undefined;
  const sujet = spec.ligne && 'test' in spec.ligne ? spec.ligne.test : undefined;
  const teste = spec.teste ?? designeDuSujet(sujet);
  if (!teste) return refusSansSujet(`mono « ${spec.id} » (${spec.kind})`);
  const menace = spec.menace ?? (sujet && 'menace' in sujet ? sujet.menace : undefined);
  const contexte = spec.contexte ?? (sujet && 'contexte' in sujet ? sujet.contexte : undefined) ?? (spec.meta?.opposed ? 'oppose' : undefined);
  const duJet = { ...(sujet ? contexteDuJet(sujet) : {}), ...contexteDuJet({ ...spec, contexte, menace }) };
  const parts = spec.montee
    ?? rollStep({ ...(spec.ligne ?? {}), test: { ...sujet, ...duJet }, actor, difficulty: spec.difficulty } as RollLineSpec, cat);
  if (!Number.isFinite(parts.target)) {
    refusePorte(`mono « ${spec.id} » (${spec.kind}) : cible non calculable pour « ${actor?.label ?? WORLD_STEP_OWNER} » `
      + '— l\'étape serait un pur affichage, validé sans qu\'aucun dé ne tombe. Aucun jet ouvert.');
    return undefined;
  }
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(actor ? { actorId: actor.id } : { worldOwner: true, porteurDuMonde: spec.monde }),
    difficulty: spec.difficulty,
    rollLabel: spec.rollLabel ?? testSkillLabel(sujet ?? {}, cat) ?? spec.label,
    teste,
    ...parts,
    result: parts.result ?? null,
    ...duJet,
    ...(spec.requireSL ? { requireSL: spec.requireSL } : {}),
    ...(spec.cadreDuTest ? { cadreDuTest: spec.cadreDuTest } : {}),
    ...(spec.extendedDrTarget != null ? { extendedDrTarget: spec.extendedDrTarget } : {}),
    ...(spec.extendedDrDone != null ? { extendedDrDone: spec.extendedDrDone } : {}),
    stake: spec.stake,
    ...(spec.second ? { second: spec.second } : {}),
    ...(spec.reveal ? { reveal: spec.reveal } : {}),
    ...(spec.outcome ? { outcome: spec.outcome } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
    ...(spec.issues ? { options: spec.issues.map((o) => ({ ...o })), defaultChoice: spec.issues[0].key, chosen: spec.issues[0].key } : {}),
    ...(spec.annulable ? { annulable: spec.annulable } : {}),
    ...(spec.decideur ? { decideur: spec.decideur } : {}),
    ...(spec.aLaMain ? { aLaMain: spec.aLaMain } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `monoStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** Le libellé de la ligne de jet d'un Test : ce qu'il teste, Compétence, Caractéristique ou Puissance (ADE II 29 l.11). */
export const libelleDuTeste = (teste: CeQueTeste, cat: Catalogue): string =>
  'puissance' in teste ? t('ecran.bataille.puissance') : garanti(testSkillLabel(teste, cat), teste.skill?.id ?? teste.characteristic, 'libellé du Test');

/** L'étape d'un Test de groupe : le proposé jette, par la porte mono (`monoStep`), et les candidats suivent l'étape.
 *  `undefined` : personne ne peut tenter. */
function etapeDuGroupe(spec: Extract<MonoSpec, { groupe: GroupeDuTest }>, cat: Catalogue): BuiltCascadeStep | undefined {
  const { groupe, test, ligne, ...reste } = spec;
  const base = { ...reste, ...contexteDuSujet({ ...reste, adversaire: ligne?.adversaire }, cat) };
  const jeu = candidatsDuTest(groupe, test, { ...ligne, ...contexteDuJet(base), difficulty: spec.difficulty }, cat);
  return jeu ? etapeDuJeuDeGroupe(base, jeu, cat) : undefined;
}

/** L'étape du Test de groupe `jeu`, déjà préparé par la porte (`candidatsDuTest`) : `etapeDuGroupe`, et le Test de scène,
 *  dont l'ouvreur habille chaque candidat de son outil. */
export function etapeDuJeuDeGroupe(
  base: Omit<MonoBase, 'difficulty' | 'rollLabel'>, jeu: { propose: JetDuGroupe; acteur: Combatant; candidats: CandidatDuTest[] } & Pick<CascadeStep, 'voie' | 'voies'>, cat: Catalogue,
): BuiltCascadeStep | undefined {
  const { propose, acteur } = jeu;
  const { teste } = propose;
  if (!teste) return refusSansSujet(`mono « ${base.id} » (${base.kind})`);
  const etape = monoStep({ ...base, rollLabel: libelleDuTeste(teste, cat), difficulty: propose.difficulty, actor: acteur, montee: ligneReportee(propose), teste }, cat);
  return etape && { ...etape, ...soutienDuCandidat(propose), ...outilDuCandidat(propose), ...champsDuJeuDeGroupe(jeu) };
}

/**
 * ID UNIQUE DANS LA SÉQUENCE D'ACCUEIL (#1852) — `openSequence` APPEND quand une séquence du MÊME
 * `purpose` est ouverte (doctrine du slot) : un id CONSTANT y serait servi deux fois (deux défenses
 * d'un même tour, deux Tests de scène, deux attaques d'une chaîne), la première étape deviendrait
 * in-adressable, et la garde d'unicité (`cascade.assertIdsUniques`) refuserait l'append.
 *
 * Le rang vient de la DÉRIVATION UNIQUE du compteur (`cascade.compteurDeSequence`, celle-là même que
 * `pushStep` applique à l'append) : fenêtre d'insertion comprise — une étape mintée PENDANT l'application
 * d'une étape prenait sinon un rang périmé, donc un id déjà pris. `purpose` omis = la séquence en
 * place, quelle qu'elle soit (sous-jeux à séquence unique : poursuite, taverne, voyage).
 */
export function idDansLaSequence(get: Get, base: string, purpose?: PendingCascade['purpose']): string {
  return `${base}-${compteurDeSequence(get(), purpose)}`;
}

/**
 * OUVERTURE d'une SÉQUENCE d'étapes MINTÉES (#1262) — `startCascade` typé par la marque : un littéral
 * monté à la main n'entre pas ici. `startCascade` reste public et non typé : c'est la FRONTIÈRE, celle
 * par où une séquence restaurée d'une sauvegarde revient dans le slot.
 *
 * LA SURFACE EST DU SOCLE (#1479) : l'émetteur POUSSE ce qu'il met en jeu, il ne tranche plus — une
 * séquence qu'AUCUN siège humain ne tient (héros conduits par l'IA, porteurs inconnus) ou que les
 * ORDRES d'une traversée commandent de résoudre d'office se résout sur place (`runCascadeImmediate`,
 * conclusions appliquées et tracées), sinon elle ouvre sa fenêtre. RENVOIE les étapes RÉSOLUES dans le
 * premier cas, `undefined` quand la fenêtre s'est ouverte — l'appelant y lit ses lignes (recap de
 * journée) et sait s'il doit rendre la main à la fenêtre. `undefined` AUSSI quand la résolution a été
 * INTERROMPUE (combat ouvert en vol, choix sans défaut, groupe anéanti — contrat de
 * `runCascadeImmediate`) : un préfixe n'est pas une séquence résolue.
 *
 * L'entretien (`purpose: 'upkeep'`) d'un jeu qui le joue d'office (`ReglageDuTour.entretienDOffice`) ou d'une traversée sous ordres (`traverseeCommandee`) se résout sur place, quel que
 * soit le siège qui tient ses porteurs ; seul un choix sans défaut y rend la main. Un dé qui n'est à aucun personnage n'ouvre pas de fenêtre (`deDuMondeDOffice`). MyEdO/game#7875
 *
 * Une borne de fin de Tour, de Round ou de combat exige un slot pour son dénouement. Seule une séquence
 * sans borne peut se résoudre sur place. Les bornes de repos passent par `openRestNight` → `startCascade`.
 *
 * La cadence DÉFÉRÉE (`cadenceAuto`) n'entre PAS ici : elle est portée par le pilote d'auto-cadence
 * (`combatAuto`, qui déroule la fenêtre et en MONTRE le bilan pour les séquences de nuit/voyage) —
 * c'est la divergence 2 assumée de la famille de bandes ci-dessus, pas un oubli.
 */
export function openSequence(get: Get, set: Set, opts: {
  title: PlayerText;
  icon?: IconId;
  purpose: PendingCascade['purpose'];
  steps: readonly BuiltCascadeStep[];
  borne?: 'turnBoundary' | 'roundBoundary' | { combatEndBoundary: IssuesDesCamps }
    | { ouvertureDuCombat: NonNullable<PendingCascade['ouvertureDuCombat']> };
  repriseDuRound?: never;
  ouvertureDuCombat?: never;
  travelHalt?: never;
  restNights?: never;
  turnBoundary?: never;
  roundBoundary?: never;
  combatEndBoundary?: never;
}): CascadeStep[] | undefined {
  const { borne, ...sequence } = opts;
  const steps = [...sequence.steps];
  if (!steps.length) return undefined;
  const dOffice = sequence.purpose === 'upkeep' && (!!get().reglageDuTour?.entretienDOffice || traverseeCommandee(get()));
  if (borne === undefined && (dOffice || surfaceDesEtapes(get, steps) === 'I')) {
    return runCascadeImmediate(get, set, steps, { title: sequence.title, purpose: sequence.purpose, arret: dOffice ? 'horsOrdres' : 'tenues' });
  }
  startCascade(get, set, { ...sequence, steps, ...(typeof borne === 'string' ? { [borne]: true } : borne) });
  return undefined;
}

/**
 * Joue une séquence d'étapes : elle s'ouvre (`openSequence`, sa `borne` comprise) dès qu'une étape attend un vrai choix
 * (`attendUnVraiChoix`, un dé que le siège peut poser compris), sinon ses dés tombent et s'appliquent sur place, dits au journal, et la
 * suite de l'appelant ne porte pas la borne. Rend `true` si elle s'est ouverte. L'appelant lit à ses porteurs de suite
 * (`comptePorteursDeSuite`) si une étape jouée sur place lui a pris la main. #1474
 */
export function jouerLaSequence(get: Get, set: Set, sequence: Pick<Parameters<typeof openSequence>[2], 'title' | 'icon' | 'purpose' | 'steps' | 'borne'>): boolean {
  const { steps, title, purpose } = sequence;
  const ouverte = steps.some((e) => attendUnVraiChoix(get, e));
  if (ouverte) openSequence(get, set, sequence);
  else if (steps.length) runCascadeImmediate(get, set, [...steps], { title, purpose, arret: 'vraisChoix' });
  return ouverte;
}

/* ─────────────────────────────────────────────────────────────────────────────────────────────────
 * LES PORTES D'APPEND (#1262) — même famille, autre fenêtre : l'étape REJOINT la séquence de combat
 * en place (`pushStep(…, 'combat')`, doctrine du slot) au lieu d'en nommer une. L'appelant ne fournit
 * donc NI titre NI `purpose` : il n'ouvre rien.
 *
 * Chaque porte accepte sa déclaration OU une FABRIQUE `(index) => déclaration` : l'index d'append
 * n'est connu que dans le `set` atomique de `pushStep`, et c'est lui qui distingue deux étapes de
 * MÊME clé dans une séquence (deux Imparfaites, deux bandes de la même source). Une déclaration
 * REFUSÉE par son mint n'appende rien (la fabrique de `pushStep` rend `undefined`).
 * ───────────────────────────────────────────────────────────────────────────────────────────────── */

/** Déclaration DIRECTE ou FABRIQUE indexée. */
type Declaree<S> = S | ((index: number) => S);

const declare = <S,>(d: Declaree<S>, index: number): S => (typeof d === 'function' ? (d as (i: number) => S)(index) : d);

/** APPEND d'une bande à la séquence de combat. */
export function pushBand(get: Get, set: Set, spec: Declaree<BandRowsSpec>): void {
  pushStep(set, (index) => buildBand(get, declare(spec, index)), 'combat');
}

/** APPEND d'un choix à la séquence de combat. */
export function pushChoice(set: Set, spec: Declaree<ChoiceSpec>): void {
  pushStep(set, (index) => choiceStep(declare(spec, index)), 'combat');
}

/** APPEND d'un jet mono à la séquence de combat. */
export function pushMono(set: Set, spec: Declaree<MonoSpec>, cat: Catalogue = catalogueDuProcessus()): void {
  pushStep(set, (index) => monoStep(declare(spec, index), cat), 'combat');
}

/** APPEND d'un tirage À POSER à la séquence de combat. */
export function pushTable(set: Set, spec: Declaree<TableSpec>): void {
  pushStep(set, (index) => tableStep(declare(spec, index)), 'combat');
}

/** APPEND d'un AFFICHAGE à la séquence de combat. */
export function pushDisplay(set: Set, spec: Declaree<DisplaySpec>): void {
  pushStep(set, (index) => displayStep(declare(spec, index)), 'combat');
}

/** Un jet demandé à une source de dés : sa clé (`cleDeDe`, son rang dans son flux et le flux), son flux, son dé entier, ce
 *  qu'il décide, et la face naturelle que la graine lui donne. #7589 */
export interface JetDeSource extends Pick<DemandeDe, 'cle' | 'spec' | 'libelle'> {
  flux: string;
  graine: number;
}

/** Une source de dés demandée sans dé (`sourceSansDe`). */
export class DeSansPorte extends Error {
  constructor(readonly flux: string, readonly quoi: string) {
    super(`[seam] dé demandé sans porte : ${quoi} (flux « ${flux} ») (#7589)`);
    this.name = 'DeSansPorte';
  }
}

/** Frappe la source dont `jeter` rend la face de chaque jet. Le flux d'une clé se sème sur elle (`hashSeed`), et chaque jet
 *  l'avance, sa face posée ou non ; un dé d'un seul résultat ne se demande pas. */
function frapperUneSource(jeter: (jet: JetDeSource) => number): SourceDeDes {
  const source = (cleDuFlux: string): FluxDeDes => {
    const rng = makeRNG(hashSeed(cleDuFlux));
    let rang = 0;
    const flux = (spec: DiceSpec, libelle: PlayerText): number => {
      const jet: JetDeSource = { cle: cleDeDe(rang++, cleDuFlux), flux: cleDuFlux, spec, libelle, graine: roll(spec.n, spec.sides, rng) };
      const { min, max } = plageNaturelle(spec);
      return min === max ? min : jeter(jet);
    };
    const parmi = <T>(liste: readonly T[], libelle: PlayerText): T | undefined => (liste.length ? liste[flux({ n: 1, sides: liste.length }, libelle) - 1] : undefined);
    return Object.assign(flux, { parmi });
  };
  // eslint-disable-next-line murs/marques -- #7589 : l'unique cast de la marque, frapper une source de dés EST le corps de métier de la porte (cf. JSDoc de `SourceDeDes`).
  return source as SourceDeDes;
}

/** La source aux faces de la graine, les mêmes à chaque lecture : la fiche d'une entité de scène, la face d'avance d'un dé
 *  de naissance, l'aperçu d'un plan ou d'un brouillon avant ses dés. */
export const sourceDeLaGraine: SourceDeDes = frapperUneSource((jet) => jet.graine);

/** La source aux faces tombées `faces`, le total naturel de chaque jet par sa clé, la graine pour les autres et pour une
 *  face que son dé ne rend pas ; `jets` : les jets qu'elle a demandés, chacun une fois, à son dernier dé, dans l'ordre ;
 *  `tombe` : sa face est de `faces`. */
export function sourceAuxFaces(faces: ReadonlyMap<string, number>): { des: SourceDeDes; jets: () => (JetDeSource & { tombe: boolean })[] } {
  const demandes = new Map<string, JetDeSource & { tombe: boolean }>();
  const des = frapperUneSource((jet) => {
    const face = faces.get(jet.cle);
    const { min, max } = plageNaturelle(jet.spec);
    const tombe = face !== undefined && Number.isInteger(face) && face >= min && face <= max;
    demandes.set(jet.cle, { ...jet, tombe });
    return tombe ? face : jet.graine;
  });
  return { des, jets: () => [...demandes.values()] };
}

/** Les faces moyennes des dés que `naitre` demande à la source qu'il reçoit : la fiche d'un PNJ avant ses dés, sans sa chance. MyEdO/game#7875 */
export function facesMoyennes(naitre: (des: SourceDeDes) => void): FacesDeNaissance {
  const { des, jets } = sourceAuxFaces(new Map());
  naitre(des);
  return Object.fromEntries(jets().map(({ cle, spec: { n, sides } }) => [cle, Math.round((n * (sides + 1)) / 2)]));
}

/** La source `des` où l'individu d'id `id` garde les dés de l'identité `identite` : chaque clé qui nomme l'un se lit sous
 *  l'autre. MyEdO/game#7945 */
export const sourceSousIdentite = (des: SourceDeDes, id: string, identite: string): SourceDeDes =>
  // eslint-disable-next-line murs/marques -- MyEdO/game#7945 : la porte renomme les flux de sa propre source, sans en frapper une autre (cf. JSDoc de `SourceDeDes`).
  ((cle: string) => des(cle.split(id).join(identite))) as SourceDeDes;

/** La source sans dé : lève `DeSansPorte` au premier dé demandé. */
export const sourceSansDe: SourceDeDes = frapperUneSource((jet) => { throw new DeSansPorte(jet.flux, jet.libelle); });

/** Le d100 du jeteur, dans sa fenêtre. */
export const jeterAuDe = (cat: Catalogue): Jeteur => (jet, cible) => jeterLeD100(jet, cible, battleRng(), cat);

/** Le jet posé `t` rejeté pour `jet`, sur la même cible. LDB 12 l.40 */
export const rejeter = (jet: JetDeTest, t: JetPose & Pick<TestResult, 'base'>, cat: Catalogue): TestResult =>
  relancer(() => jeterLeTest(jet, cibleDe(t), battleRng(), t.base, undefined, cat));
