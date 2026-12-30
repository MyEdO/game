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
import type { Weather } from '../engine/travelStages';
import { difficulteEnversLesFideles } from '../engine/magic';
import { nomDe, nomOuAbsence } from '../engine/nom';
import type { IconId } from '../data/schemas/icons';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { Combatant, CharKey, Difficulty, ContexteDeTest, LigneDeDR, LigneDeSource } from '../engine/types';
import { modulationDeLaFiche } from '../engine/apportsDeLaFiche';
import type { PairedSense } from '../engine/ops/contexte';
import type { SeuilDeSauvegarde } from '../engine/traits/dispatch';
import type {
  CascadeStep,
  BatchParticipant,
  CascadeAggregate,
  CascadeSecondRead,
  PendingCascade,
  CascadeTableDecl,
  CascadeTableResult,
  SeuilVerdict,
  CascadeDeResult,
} from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { IncantationDue } from './pendings/incantation';
import type { RevealEntry, PendingDeviation, PendingCritSeverity } from './pendings/critique';
import type { PendingBladeTrap, PendingMiscastStep, PendingMutationStep, PendingDeuxJets } from './pendings/incident';
import type { PendingWardSave, PendingAbsorption, PendingCasseDArme } from './pendings/suiteDuCoup';
import type { OpposedFreeze } from './pendings/gels';
import type { CandidatDuTest, JetDuGroupe, LigneDuCran } from './pendings/test';
import type { BuiltCascadeStep } from './stepBrand';
import type { PlayerText } from '../i18n/playerText';
import { designeDuSujet, designeGaranti, rollLine, type RollLineCombat, type RollLineDecl, type RollLineParts, type RollLineSpec } from './ligneDeJet';
import type { RecapLine } from './recapLine';
import type { FaitApplique } from '../engine/faits';
import type { IssueDuGroupe, ModLine } from '../engine/combat';
import {
  startCascade,
  runCascadeImmediate,
  attendUnVraiChoix,
  rangeeJetee,
  stepOpposedFreeze,
  pushStep,
  tableStepPosee,
  tableStepResolved,
  clampStepAmount,
  porteursDeLEtape,
  compteurDeSequence,
  tirageDeTable,
  roulerDe,
} from './cascade';
import { tablesPosees, type FragmentDeTables, type GenreDEtape, type GenreDeCascade, type PartDeTable } from './tablesPosees';
import { campDuJet, type EntreeDuJournal, type RaisonDuRefus, type RefusNonTentable } from '../engine/journal';
import {
  contexteDuJet,
  type ContexteDuJet,
  type CadreDuTest,
  type VainqueurOppose,
  cibleBrute,
  evaluateTest,
  isDoubleRoll,
  type JetPose,
  type TestResult,
  sansCibleMesuree,
  jeterLeD100,
  jeterLeTest,
  relancer,
  type JetDeTest,
  type Jeteur,
} from '../engine/tests';
import { defautInterne } from '../lib/defautInterne';
import { garanti } from '../lib/garanti';
import type { IdDeVoie } from './designations';
import {
  cleDuTeste,
  cranDuSoutien,
  peutTenter,
  refusNePeutTenter,
  employesQuiAssistent,
  soutienDe,
  soutienDuMeneurEtendu,
  type OptionsDuGroupe,
  type SujetContextualise,
  type SupportDetail,
  type TestDesigne,
  type VoieDuTest,
  contexteDuSujet,
} from '../engine/skills';
import { candidatsDuGroupe } from '../engine/testDeGroupe';
import { maxBy } from '../engine/pick';
import { refDeRegle } from '../engine/reglesChiffrees';
import { memeSource } from '../engine/suspension';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { payeurDeLEtape, payeurHumain } from './relanceImposee';
import { piloteTientLeMonde } from './netOwnership';
import { tenuParUnHumain, seatOwns, conduitParLeSiegeDuMonde } from './sieges';
import { tirageVisible } from './netOwnership';
import { porteurParId } from './monde/combatants';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { cadenceAuto, cadenceAutoCombat } from '../engine/cadence';
import { resoluSousOrdres } from './voyageCadence';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { t } from '../i18n';
import {
  clampTarget,
  cibleDe,
  cibleDuTest,
  cibleMesuree,
  ligneSansJet,
  probabiliteDeReussite,
  refusSansJet,
  reverseRoll,
  type CeQueTeste,
  type CibleMesuree,
  type EchecSansJet,
} from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { cibleDuTesteur } from '../engine/conditions';
import type { DiceSpec, FacesDeNaissance } from '../engine/dice';
import {
  hashSeed,
  makeRNG,
  plageNaturelle,
  roll,
  type FluxDeDes,
  type SourceDeDes,
  rollDice,
} from '../engine/dice';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import { battleRng } from './battleRng';
import { PSY, sansPeurLabel } from '../engine/psychology';
import type { MenaceId } from '../engine/menace';
import { conditionsTenues } from './soldeDuJet';

/** Agrégation d'un jet multi (porte/contresort/équipage) — SEULE variation de la famille multi.
 *  Canonique dans `pendings/cascade.ts` (`CascadeAggregate`, ré-exportée ici pour compat des call-sites du
 *  seam) : `CascadeStep.participants` (Décision 4 cran 1) porte la MÊME union. */
export type RollAggregate = CascadeAggregate;

/** DESCRIPTION déclarative d'un jet. Le call-site remplit ceci et RIEN d'autre. */
export interface RollRequest {
  /** Le côté qui teste : un acteur DÉJÀ désigné (héros/PNJ) ou des participants (batch). Le Test du groupe se
   *  déclare par `openPartyTest` ; le siège MONDE par `monoStep` (porteur `monde`) ou `worldStep`. */
  side:
    | { actorId: string }
    | { participants: BatchParticipant[] };
  /** Le NOM DE L'ACTION SEUL (« Forcer le rythme », « Prière », « Désertion »…) — CHAMP STRUCTURÉ
   *  DISTINCT de `test` (#352 : un libellé texte-libre dans `test` se confondrait avec la
   *  compétence). Rendu UNIQUEMENT en position de TITRE (`rollTitle`) — jamais recomposé avec
   *  le nom de l'acteur/la compétence/la difficulté au call-site. */
  actionLabel: string;
  /** Le TEST déclaré — SEULE source des ids compétence/carac (réf structurée, passe telle quelle à
   *  `testValue`). AUCUN champ de texte ici : le libellé de compétence affiché est TOUJOURS DÉRIVÉ de
   *  `skill`/`spec`/`characteristic` par `testSkillLabel` (`data`) — insurchargeable,
   *  un call-site n'injecte aucun texte en position de compétence. */
  test: SujetDuJet & { sense?: PairedSense; menace?: MenaceId; contexte?: ContexteDeTest };
  difficulty: Difficulty;
  /** Requis pour un côté `participants` ; défaut `summed-dr` (Test d'équipage, MDG 14). */
  aggregate?: RollAggregate;
  /** ENJEU du jet (#1117) — RÉFÉRENCE de donnée produite par une porte d'enjeu (`combatStakeRef`,
   *  `nightStakeRef`, `voyageStakeRef`…), jamais un texte : la porte du seam la POSE telle quelle sur
   *  l'étape qu'elle construit (mono comme batch). C'est ici que le flux appelant dit ce qu'il met en
   *  jeu — `buildMonoStep` est générique et n'a aucun moyen de le deviner. */
  stake: StakeRef;
}

/** Trois surfaces (Décision 3) : Modale influençable / Visible-lançable MJ / Inline-PV. */
type Surface = 'M' | 'V' | 'I';
type StakeRef = NonNullable<CascadeStep['stake']>;

/** Cible EFFECTIVE MESURÉE d'un Test skill/characteristic (écrêtage RÉELLEMENT subi, modificateurs de DR) — même arithmétique que
 *  `rollTest`, par la primitive PARTAGÉE `clampTarget` (`engine/tests.ts`, plus de `clamp` recopié
 *  ici). L'écrêtage est RENDU, pas jeté : une base SOUTENUE peut franchir le plafond, et l'écart
 *  doit se NOMMER sur la ligne (« plafond 99 ») au lieu d'être avoué « autres » (#1117).
 *  `baseOverride` couvre une valeur que l'appelant a DÉJÀ résolue sans acteur à qui la demander (valeur
 *  de table d'un adversaire abstrait, `tavernFlow.combinedSecondRead`) : un acteur désigné calcule
 *  TOUJOURS `testValue` ICI. */
export function effectiveTarget(actor: Combatant | undefined, test: RollRequest['test'], difficulty: Difficulty, baseOverride: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Omit<CibleMesuree, 'forcee' | 'drDAvantage'> {
  const policy = getTestPolicy(cat);
  return clampTarget(actor ? cibleDuTesteur(actor, test, difficulty, cat, { valeur: baseOverride }) : cibleDuTest(baseOverride ?? 0, difficulty, 0, policy), policy, cat);
}

/**
 * LE LIBELLÉ DU CÔTÉ ATTAQUANT d'un Test opposé à jet FIGÉ (`meta.opposed`) — SOURCE UNIQUE des trois
 * surfaces qui le nomment : la rangée témoin et l'en-tête A→B de la fenêtre, et la
 * ligne de JOURNAL (jet inline de combat, manche de séquence). Un ordre, une vérité :
 *  1. le libellé AUTHORÉ, quand la donnée en porte un qu'aucune structure n'exprime (« Force/
 *     Athlétisme », une alternative — `FlowTest.opposed.attackerLabel` ; le nom d'une manœuvre) ;
 *  2. sinon la STRUCTURE figée du Test (`opposed.test`), passée au catalogue (`testSkillLabel`).
 * Dériver d'abord écraserait l'authoré à chaque fois : un `FlowTest.opposed` nomme TOUJOURS sa
 * Caractéristique (`attacker` est requis).
 */
export function opposedAttackerLabel(opp: { test?: RollRequest['test'] | CeQueTeste; attackerLabel?: string } | undefined, cat: Catalogue = catalogueDuProcessus()): PlayerText | undefined {
  return opp?.attackerLabel != null ? dataLabel(opp.attackerLabel) : opp?.test && !('puissance' in opp.test) ? testSkillLabel(opp.test, cat) : undefined;
}

type EntreeDOpposition = Extract<EntreeDuJournal, { sorte: 'opposition' }>;

/** L'entrée d'un Test OPPOSÉ à jet FIGÉ, que l'hôte rédige : l'attaquant figé, nommé comme la fenêtre le nomme
 *  (`opposedAttackerLabel`), contre le jet du `defenseur`, son DR accordé compris (`bonusSL`). LDB 12 l.160 ; LDB 62 l.280 */
export function entreeDOppositionFigee(
  opp: Pick<OpposedFreeze, 'aT' | 'attackerName' | 'test' | 'attackerLabel' | 'bonusSL' | 'auMJ'>,
  defenseur: Omit<EntreeDOpposition['defenseur'], 'drAccorde'>, vainqueur: VainqueurOppose, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal {
  return {
    sorte: 'opposition',
    attaquant: campDuJet(opp.attackerName, { libelle: garanti(opposedAttackerLabel(opp, cat), opp.attackerName, 'libellé du jet figé') }, opp.aT),
    defenseur: { ...defenseur, ...(opp.bonusSL ? { drAccorde: opp.bonusSL } : {}) },
    vainqueur, ...(opp.auMJ ? { auMJ: opp.auMJ } : {}),
  };
}

/** Cible Codex du NOM d'un jet (la Compétence ou la Caractéristique lancée) — identité STABLE, jamais un
 *  libellé de recherche. */
export interface RollLabelRef {
  category: string;
  id: string;
  label: string;
}

/** COMPOSE l'affichage détaillé d'une étape mono depuis les ids déclarés — SOURCE UNIQUE (mandat
 *  coordinateur) : plus un call-site n'assemble `${actor.name} — ${action} (${skill})` à la main.
 *  `action` = `req.actionLabel` (nom seul) ; le détail (compétence/carac) est omis si le Test ne porte
 *  ni compétence ni caractéristique. Position : `step.label` (sous-titre d'étape) — JAMAIS le titre de
 *  cascade (`rollTitle`, plus court, pas de duplication).
 *  La DIFFICULTÉ n'est PAS ici (#1072) : elle vit sur la LIGNE du jet (`CascadeStep.difficulty` →
 *  `RollLine`). L'écrire aussi dans ce sous-titre serait le double rendu de classe #352.
 *
 *  MINTEUR (c) de `PlayerText` (#1318 V8a₀) — la FABRIQUE DE FORME du seam : elle est déjà l'unique
 *  composeur de ce sous-titre, elle en devient donc l'unique origine typée. */
export function composeRollLabel(actor: Combatant | undefined, action: string, test: RollRequest['test'], cat: Catalogue = catalogueDuProcessus()): PlayerText {
  const detail = testSkillLabel(test, cat);
  // eslint-disable-next-line murs/marques -- #1318 : minteur de `PlayerText` — composer le libellé de jet est le corps de `composeRollLabel`.
  return `${actor ? `${nomDe(actor)} — ` : ''}${action}${detail ? ` (${detail})` : ''}` as PlayerText;
}

/*
 * FABRIQUES DE FORME du libellé d'étape (#1318 V8a₁) — minteur (c), la famille de `composeRollLabel`.
 * Chacune rend un GABARIT du catalogue (`step.*`, `i18n/messages/fr/`) : une étape N+1 d'une forme
 * déjà connue est UN appel, ZÉRO clé neuve. Les parties variables sont elles-mêmes des `PlayerText` —
 * un littéral FR ne s'y glisse pas, et une 2ᵉ langue réordonne le gabarit sans toucher aux call-sites.
 */

/** « {sujet} — {detail} » : le sujet d'une étape et la précision qui le qualifie. */
export function stepDetail(sujet: PlayerText, detail: PlayerText): PlayerText {
  return t('step.sujetDetail', { sujet, detail });
}

/** « {sujet} ({precision}) » : le sujet d'une étape et sa parenthèse (localisation, source, variante). */
export function stepPrecision(sujet: PlayerText, precision: PlayerText): PlayerText {
  return t('step.sujetPrecision', { sujet, precision });
}

/** « Manche {n} — {quoi} » : une étape d'un sous-système à manches numérotées (poursuite, jeu). */
export function stepManche(n: number | string, quoi: PlayerText): PlayerText {
  return t('step.manche', { n, quoi });
}

/** « {n}/{m} » : un RANG dans un total (phase courante, lancer d'une volée). Purement numérique — le
 *  gabarit ne porte AUCUN mot, il porte le séparateur, qui est ce qu'une 2ᵉ langue déplace. C'est la
 *  raison d'être d'une fabrique ici plutôt que d'un gabarit au flux : sans elle, chaque site qui
 *  compte « n sur m » écrirait sa propre barre oblique hors du catalogue. */
export function stepFraction(n: number | string, m: number | string): PlayerText {
  return t('step.fraction', { n, m });
}

/** « Prolonger {quoi} [?] » : reconduire un effet en cours — la variante interrogative est la DÉCISION,
 *  l'affirmative le Test qui la suit. */
export function stepProlonger(quoi: PlayerText, question = false): PlayerText {
  return t(question ? 'step.prolongerQ' : 'step.prolonger', { quoi });
}

/** « Terreur/Peur {indice} » : l'entrée de psychologie affrontée, nommée par son type et son Indice. */
export function stepPsych(kind: string, indice: number | string): PlayerText {
  return t('step.psychIndice', { kind: t(kind === PSY.terreur ? 'step.terreur' : 'step.peur'), indice });
}

/** « {compétence} · Sans Peur » : la RANGÉE dont le Test est allégé par Sans Peur (Ennemi). LDB 10 l.1051 */
export function stepSansPeur(skill: PlayerText, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  return t('step.sansPeur', { skill, talent: sansPeurLabel(cat) });
}

/**
 * TITRE d'un jet — SOURCE UNIQUE (#295 Lot 0, Décision 1a ; réduit au fix de classe #352). C'est
 * `req.actionLabel` SEUL — jamais recomposé avec acteur/compétence/difficulté : ce détail vit DÉJÀ
 * dans `step.label` (`buildMonoStep`, via `composeRollLabel`), rendu en SOUS-TITRE par la fenêtre.
 * Un titre composé comme `step.label` produirait un DOUBLE RENDU exact (#352 — bug rapporté : la même
 * ligne « Héros — Action (Compétence Difficulté) » deux fois dans la modale).
 */
export function rollTitle(get: Get, req: RollRequest): string {
  void get;
  return req.actionLabel;
}

/**
 * LA SURFACE D'UN JET, DÉRIVÉE DE SES PORTEURS (#1479) — il n'existe plus de CLASSE de jet : « on n'a
 * pas 36 types de jets différents dans l'application ; à partir du moment où je dois faire un jet, il
 * doit apparaître » (utilisateur, 2026-08-24). Trois queues, dans cet ordre, toutes adossées aux
 * prédicats EXISTANTS :
 *  1. cadence déférée à un automate (`cadenceAuto`, GLOBALE) → I — posée par l'appelant qui la subit
 *     (`surfaceDesPorteurs` ; une SÉQUENCE ne la subit pas, cf. `surfaceDesEtapes`) ;
 *  2. politique d'ORDRES d'une traversée (`resoluSousOrdres` sur CHAQUE `kind` poussé — commandée =
 *     « sans fenêtre », attendu validé en recette #1426) → I ;
 *  3. sinon la TENUE des porteurs (`surfaceOf`, donc `sieges.tenuParUnHumain`) : aucun porteur
 *     tenu par un humain → I (le socle résout d'office, le bilan le montre) ; sinon la fenêtre s'ouvre
 *     — V quand le siège MJ tient ET CONDUIT tous les porteurs surfacés (monde, ennemi de bac-à-sable :
 *     il la voit et la lance), M sinon (le porteur a son propre joueur, ici ou à un autre siège).
 * Aucune branche par TYPE de porteur ni par situation : un héros, un ennemi, le monde, un Test subi
 * face à une maladie passent par CE calcul.
 */
function surfaceDesTenus(s: Jeu, tenus: readonly (string | undefined)[], kinds: readonly GenreDeCascade[], partage = false): Surface {
  // Politique d'ORDRES d'une traversée : COMMANDÉE, les `kind` qu'elle couvre se résolvent d'office
  // (attendu validé en recette #1426 « Traversée commandée sans fenêtre »). Une séquence MIXTE garde
  // sa fenêtre — un seul jet hors des ordres suffit à la rouvrir.
  if (kinds.length > 0 && kinds.every((k) => resoluSousOrdres(s, k))) return 'I';
  // MOMENT PARTAGÉ (cf. `surfaceDesEtapes`) : la possession DÉCLARÉE est « tous les sièges » — la
  // fenêtre est à la table entière, donc jamais celle du seul MJ.
  if (partage) return 'M';
  if (!tenus.length) return 'I';
  const gmSeat = s.net.gmSeat ?? null;
  // V : le siège MJ tient TOUS les porteurs surfacés ET les CONDUIT (monde, ennemi de bac-à-sable —
  // `sieges.conduitParLeSiegeDuMonde`, la route de possession, pas le TYPE lu au call-site) : il
  // voit et lance. Un héros est ATTRIBUÉ à un siège par `net.ownership` : il garde SA fenêtre (M) même
  // quand ce siège est aussi le siège MJ (hôte-MJ solo, `gmSeat === ownership[héros]`) — c'est son
  // joueur qui la roule.
  if (gmSeat != null && tenus.every((id) => seatOwns(s, gmSeat, id) && conduitParLeSiegeDuMonde(s, id))) return 'V';
  // SURFACE, pas affordance locale (#1262) : le héros d'un AUTRE siège garde sa fenêtre — c'est SON
  // joueur qui la roulera. `pilotedByHuman`/`humanControlled` répondent « qui a la main ICI » et
  // volaient donc le jet de l'invité, résolu en silence chez l'hôte.
  return 'M';
}

export function surfaceDesPorteurs(get: Get, porteurs: readonly (string | undefined)[], kinds: readonly GenreDeCascade[], surface: (id: string | undefined) => boolean = (id) => surfaceOf(get, id)): Surface {
  if (cadenceAuto()) return 'I';
  return surfaceDesTenus(get(), porteurs.filter(surface), kinds);
}

/** La surface d'une étape ouverte SEULE (`ouvrirLEtape`) : ses porteurs (`porteursDeLEtape`) passés
 *  au calcul unique ci-dessus. */
export function surfaceDeLEtape(get: Get, step: CascadeStep): Surface {
  return surfaceDesPorteurs(get, porteursDeLEtape(step), [step.kind], (id) => surfaceDeLEtapeA(get, step, id));
}

/**
 * LA SURFACE D'UNE SÉQUENCE DÉJÀ MINTÉE (#1479) — MÊME calcul, porteurs et `kind` lus sur les étapes
 * elles-mêmes (`porteursDeLEtape`, rangées de bande comprises) : un émetteur POUSSE ce qu'il met en
 * jeu, il ne tranche plus.
 *
 * SEULE différence avec la surface d'une requête, et elle est la divergence 2 ASSUMÉE de la famille de
 * bandes (cf. `openBand`) : la cadence déférée (`cadenceAuto`) n'y entre pas — une séquence de
 * nuit/voyage garde sa fenêtre, que le pilote d'auto-cadence DÉROULE en montrant son bilan
 * (`combatAuto.willAutoResolve`), au lieu de l'effacer. La TENUE, elle, est le même prédicat
 * (`sieges.tenuParUnHumain`).
 */
export function surfaceDesEtapes(get: Get, steps: readonly CascadeStep[]): Surface {
  const s = get();
  const tenus = steps.flatMap((st) => (deDuMondeDOffice(s, st) ? [] : porteursDeLEtape(st).filter((id) => tenuParUnHumain(s, id) || relanceOfferte(s, st, id))));
  // MOMENT PARTAGÉ : une étape qui DÉCLARE `groupOwner` SANS rangées (l'incantation d'un ennemi,
  // `combat/incantation.etapeDIncantation`) est possédée par TOUS les sièges (`modalArbiter` → `'*'`) : elle est
  // tenue par construction, quel que soit son porteur. Une BANDE, elle, répond par ses rangées.
  const partage = steps.some((st) => st.groupOwner && !st.participants);
  return surfaceDesTenus(s, tenus, steps.map((st) => st.kind), partage);
}

/**
 * LA DÉFINITION DE SURFACE (#1262) — un jet se surface (fenêtre/rangée à jouer) quand un siège humain
 * TIENT son porteur (`sieges.tenuParUnHumain`, SEAT-AGNOSTIQUE) ET que la cadence n'est pas déférée
 * à un automate (`cadenceAuto`, cadence GLOBALE : il n'existe pas de cadence par siège — #1264).
 *
 * SOURCE UNIQUE pour le MONO (`surfaceDeLEtape`) comme pour les RANGÉES
 * (`surfaceRow`) et pour les TIRAGES d'étape (`cascade.tirageSansSiege`). Ce qu'elle N'EST PAS : un
 * prédicat d'affordance LOCALE (`pilotedByHuman`, `humanControlled`) — ceux-là disent « qui a la main
 * devant CET écran », et bâtir le surfaçage dessus fait rouler en silence, chez l'hôte, le jet du
 * héros d'un invité.
 *
 * ELLE EST KEYÉE PAR LE PORTEUR (#1426), jamais par son TYPE — un héros (en combat comme hors
 * combat), un ennemi, le MONDE passent par le MÊME appel, et la RÉSOLUTION du porteur comme celle du
 * siège qui le tient appartiennent au module de tenue (`sieges.tenuParUnHumain`, qui y
 * route la sentinelle du monde). Cette fonction n'ajoute donc QUE la cadence et le pilote : la fenêtre s'ouvre si
 * un siège humain tient le porteur, que la cadence n'est pas déférée à un automate, et que le PILOTE IA ne joue pas
 * le geste du monde pour lui (`piloteTientLeMonde`, MyEdO/game#7625). L'option de
 * confort « Dés fixés » n'entre PAS dans la surface : elle ne gate que la POSE du dé
 * (`netOwnership.canFixDie`), jamais le fait de VOIR le jet.
 *
 * `isOutOfAction` n'entre PAS ici : « le sujet peut-il encore jouer » est un critère MÉTIER, tranché
 * au site ; les sites divergent (#1265).
 *
 * Elle vaut pour un JET ; un CHOIX lit `surfaceDuChoix`.
 */
export function surfaceOf(get: Get<Jeu>, porteurId: string | undefined): boolean {
  return !cadenceAuto() && surfaceDuChoix(get, porteurId);
}

/** Le choix offert à `porteurId` attend-il son joueur : la tenue et le pilote du monde de `surfaceOf`, sous la seule cadence
 *  Auto (`cadenceAutoCombat`). MyEdO/game#7854 */
export function surfaceDuChoix(get: Get<Jeu>, porteurId: string | undefined): boolean {
  if (cadenceAutoCombat() || piloteTientLeMonde(porteurId)) return false;
  return tenuParUnHumain(get(), porteurId);
}

/** Un JET de `porteurId` se surface aussi quand un siège humain peut le faire relancer (`payeurHumain`) : il s'ouvre à sa fenêtre.
 *  LDB 48 l.197 */
export const surfaceDuJet = (get: Get<Jeu>, porteurId: string | undefined): boolean => surfaceOf(get, porteurId) || !!payeurHumain(get(), porteurId);

/** Le jeu `s` jette-t-il sans fenêtre les dés qui ne sont à aucun personnage (`ReglageDuTour.desDuMondeDOffice`), sans meneur pour les
 *  jeter ? MyEdO/game#7875 */
const jetteLesDesDuMonde = (s: Pick<Jeu, 'reglageDuTour' | 'net'>): boolean => !!s.reglageDuTour?.desDuMondeDOffice && s.net.gmSeat == null;

/** Le dé de l'étape `step`, tombé ou non, n'est-il à aucun personnage dans un jeu qui le jette sans fenêtre (`jetteLesDesDuMonde`) ? MyEdO/game#7875 */
export const deDuMondeDOffice = (s: Pick<Jeu, 'reglageDuTour' | 'net'>, step: CascadeStep): boolean =>
  !step.actorId && !!(step.table ?? step.de ?? (step.target != null)) && jetteLesDesDuMonde(s);

/** La table ou le dé nu de l'étape `step`, tombé ou non, se tire-t-il à l'arrivée de la séquence d'une bataille, son porteur tenu ou non ? Un Test
 *  reste à qui le passe. MyEdO/game#7875 */
export const deNuDOffice = (s: Pick<Jeu, 'reglageDuTour' | 'net' | 'battle'>, step: CascadeStep): boolean =>
  !!s.battle && !!(step.table ?? step.de) && jetteLesDesDuMonde(s);

/** Les dés du monde se montrent-ils à qui le tient (`surfaceOf`) ? MyEdO/game#7875 */
export const surfaceDuMonde = (get: Get<Jeu>): boolean => !jetteLesDesDuMonde(get()) && surfaceOf(get, WORLD_STEP_OWNER);

/** L'étape `step` se surface-t-elle : son jet (`surfaceDuJet`, une relance déjà payée comprise), sinon son porteur
 *  (`surfaceOf`), ou, à la main de son joueur (`CascadeStep.aLaMain`), comme un choix (`surfaceDuChoix`). */
export const surfaceDeLEtapeA = (get: Get<Jeu>, step: CascadeStep, porteurId: string | undefined): boolean =>
  !deDuMondeDOffice(get(), step) && ((step.aLaMain ? surfaceDuChoix : surfaceOf)(get, porteurId) || (!cadenceAuto() && relanceOfferte(get(), step, porteurId)));

/** Un siège humain peut-il faire relancer le jet de `step`, ou de sa rangée `porteurId`, ou l'a-t-il déjà payé ? */
const relanceOfferte = (s: Jeu, step: CascadeStep, porteurId: string | undefined): boolean =>
  (step.target != null || !!step.meta?.incantation || !!step.participants || !!step.meta?.defense || !!step.meta?.coup) && (!!payeurHumain(s, porteurId) || !!payeurDeLEtape(s, step));

/**
 * CONSTRUCTEUR de rangée surfacée ou TÉMOIN (#1262) — patron possédé par le socle (calque
 * `coureurs.rangeeDeCourse`) : une rangée qu'aucun siège ne tient NAÎT roulée (`interactive:false` +
 * son `result`), sinon elle naît à jouer (`interactive:true`, `result` encore nul). Un témoin né sans
 * résultat suspendrait sa bande (`stepReady` n'attend jamais un témoin, mais l'agrégat le compte).
 *
 * Une rangée qui porte DÉJÀ un résultat (bande restaurée d'une sauvegarde) le garde : pas de second
 * dé, pas de seconde voie de témoin. `meta` : celle de la bande qui l'accueille (`BandSpec.meta`), dont le témoin
 * d'une bande opposée se roule contre le jet figé (`stepOpposedFreeze`) ; `aLaMain` : la bande garde sa fenêtre en cadence rapide.
 */
export function surfaceRow(get: Get, porteurId: string | undefined, row: BatchParticipant, { meta, aLaMain }: Pick<BandSpec, 'meta' | 'aLaMain'> = {}): BatchParticipant {
  if (surfaceDuJet(get, porteurId) || (aLaMain && surfaceDuChoix(get, porteurId))) return { ...row, interactive: true, result: row.result ?? null };
  return { ...row, interactive: false, result: row.result ?? rangeeJetee(row, stepOpposedFreeze({ meta }), get().catalogue) };
}


/** Qui a déclaré une bande annulable (`CascadeStep.annulable`). */
export type BandeAnnulable = NonNullable<CascadeStep['annulable']> & { par: string };

/** DÉCLARATION d'une bande : ce que l'appelant sait de la SITUATION (l'entrée de règle mise en jeu).
 *  La POSSESSION (`groupOwner`) n'y est pas — c'est `bandStep` qui la pose. */
export interface BandSpec extends Pick<CascadeStep, 'aLaMain' | 'candidats' | 'decideur'> {
  /** Une bande annulable nomme qui l'a déclarée (`CascadeStep.annulable`). */
  annulable?: BandeAnnulable;
  /** Id de l'étape. Dédoublé en `#n` par `bandStepId` quand la même clé revient dans une séquence. */
  id: string;
  kind: GenreDeCascade;
  /** Intitulé de la SITUATION. Absent : l'étape n'en porte pas, et la fenêtre qui l'accueille prend
   *  son repli (`cascade.ts` : « Conséquences »). Une chaîne VIDE, elle, s'affiche vide. */
  label?: PlayerText;
  icon?: IconId;
  /** Défaut `'none'` : les rangées d'une bande sont des jets INDÉPENDANTS (#351). */
  aggregate?: RollAggregate;
  stake: StakeRef;
  menace?: MenaceId;
  /** CHARGES d'applier — l'entrée de règle affrontée (type, source, cible, Indice) dont chaque rangée
   *  joue le Test : « Psychologie de combat » (`combat/`) et « Psychologie de rencontre »
   *  (`encounterPsychFlow`). Recopiées telles quelles — une charge n'est pas une forme : elle ne rend
   *  rien et ne change pas l'interaction de la bande, elle est ce que l'applier LIT pour chaque rangée
   *  résolue. */
  psychologieDeCombat?: CascadeStep['psychologieDeCombat'];
  psychologieDeRencontre?: CascadeStep['psychologieDeRencontre'];
  /** Contexte du Test des rangées (`CascadeStepCore.contexte`), porté par chacune qui n'en dit pas un autre. */
  contexte?: ContexteDeTest;
  /** Le DR exigé du Test des rangées (`CascadeStepCore.requireSL`). */
  requireSL?: number;
  meta?: CascadeStepMeta;
}

/**
 * CONSTRUCTEUR DE BANDE (#1262) — UNE fenêtre, une RANGÉE par porteur, et la POSSESSION posée ICI.
 *
 * L'arbitre (`modalArbiter`, entrée `cascade`) prend l'owner de l'étape : `'*'` si `groupOwner`, sinon
 * son `actorId`, sinon `undefined` — et `undefined` rend la fenêtre au SIÈGE DU MONDE SEUL
 * (`sieges.siegeDe`). Une bande doit donc TOUJOURS dire à qui elle appartient :
 *  - plus d'UN porteur (seul cas où plus d'un siège peut être concerné) → `groupOwner` ;
 *  - un SEUL porteur → `actorId` = ce porteur (une bande d'un seul porteur EST son porteur) ; sans
 *    lui, le siège qui possède ce porteur ne voit jamais la fenêtre où se tient sa rangée.
 * L'influence reste routée rangée par rangée (`netOwnership.seatInfluences`) : un siège ne dépense
 * jamais les ressources d'autrui, même sous owner `'*'`.
 *
 * `groupOwner` ne se DÉCLARE que sur un moment PARTAGÉ, une incantation (`incantationStep`) ou un dé (`dieStep`) ; partout ailleurs il
 * se DÉDUIT des rangées, ici.
 *
 * `undefined` sans rangée : il n'y a pas de fenêtre à ouvrir sur zéro jet.
 */
export function bandStep(spec: BandSpec, rows: readonly BatchParticipant[]): BuiltCascadeStep | undefined {
  if (!rows.length) return undefined;
  const porteurs = new Set(rows.map((r) => r.id));
  return {
    id: spec.id,
    kind: spec.kind,
    ...(spec.label !== undefined ? { label: spec.label } : {}),
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(porteurs.size > 1 ? { groupOwner: true } : { actorId: rows[0].id }),
    aggregate: spec.aggregate ?? 'none',
    participants: rows.map((r) => temoinSiSansJet(spec.contexte && !r.contexte ? { ...r, contexte: spec.contexte } : r)),
    stake: spec.stake,
    ...(spec.menace ? { menace: spec.menace } : {}),
    ...(spec.psychologieDeCombat ? { psychologieDeCombat: spec.psychologieDeCombat } : {}),
    ...(spec.psychologieDeRencontre ? { psychologieDeRencontre: spec.psychologieDeRencontre } : {}),
    ...(spec.contexte ? { contexte: spec.contexte } : {}),
    ...(spec.requireSL ? { requireSL: spec.requireSL } : {}),
    ...(spec.annulable ? { annulable: spec.annulable } : {}),
    ...(spec.aLaMain ? { aLaMain: spec.aLaMain } : {}),
    ...(spec.candidats ? { candidats: spec.candidats } : {}),
    ...(spec.decideur ? { decideur: spec.decideur } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `bandStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** Une rangée née RÉSOLUE sans dé (ligne non tentable, `ligneSansJet`) est un TÉMOIN : ni Lancer ni
 *  influence. Source UNIQUE de « non tentable ⇒ témoin » (bandes du seam, Test d'équipage de combat). */
export function temoinSiSansJet<R extends { result?: object | null; refus?: unknown; interactive?: boolean }>(r: R): R {
  return refusSansJet(r) != null ? { ...r, interactive: false } : r;
}

/**
 * DÉDOUBLEMENT de CLÉ de bande (#1262) — pli commun des fabriques (calque `nightBands`) : deux jets de
 * MÊME clé pour le MÊME porteur (deux Convalescences échéant le même jour) ne peuvent pas cohabiter
 * dans une bande, les surfaces de rangée keyant par id NU — ils ouvrent une bande de PLUS.
 * Rend la clé libre pour ce porteur (`clé`, `clé#2`, `clé#3`…) ; `bandes` est la Map en cours de
 * construction, keyée par cette même clé.
 *
 * PORTÉE : la clé de REGROUPEMENT, pas l'`id` de l'étape produite. Ce qu'une fabrique fait du rang de
 * dédoublement lui appartient — et si elle le remplace par un autre discriminant (`nightBands` pose le
 * JOUR quand il existe), deux bandes distinctes peuvent ressortir sous le MÊME id.
 *
 * DETTE OUVERTE, mesurable : l'unicité des ids dans une séquence n'est tenue par AUCUN type ni aucune
 * garde générale — la classe #1277 n'est fermée que pour la clé de regroupement des bandes de NUIT
 * (`nightBands.ts`, deux espaces de noms séparés, mesuré par `night-bands.hors-store.test.ts`). Toute autre
 * fabrique qui dérive un id de cette clé reste libre de produire une collision.
 */
export function bandStepId<T extends { readonly rows: readonly BatchParticipant[] }>(
  bandes: ReadonlyMap<string, T>,
  cle: string,
  porteurId: string,
): string {
  let key = cle;
  let n = 1;
  while (bandes.get(key)?.rows.some((r) => r.id === porteurId)) key = `${cle}#${++n}`;
  return key;
}

/**
 * `meta` COMMUN à N rangées d'une bande (#1262) — second pli des fabriques, jumeau de `bandStepId` :
 * l'entrée de RÈGLE mise en jeu (ce que TOUTES les rangées partagent) remonte sur la bande, ce qui
 * DIVERGE d'un porteur à l'autre reste sur la rangée. `undefined` quand rien n'est commun.
 *
 * Comparaison par forme sérialisée : le `meta` d'une étape est JSON-sûr par contrat (`CascadeStepMeta`
 * — un pending est snapshoté), donc deux valeurs de même JSON sont la même charge.
 */
export function bandCommonMeta(metas: readonly (CascadeStepMeta | undefined)[]): CascadeStepMeta | undefined {
  const first = metas[0];
  if (!first) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(first)) {
    const j = JSON.stringify(v);
    if (metas.every((m) => m && JSON.stringify(m[k]) === j)) out[k] = v;
  }
  return Object.keys(out).length ? (out as CascadeStepMeta) : undefined;
}

/** Champs du jet MONO qui DESCENDENT sur la rangée quand une bande regroupe des étapes déjà montées —
 *  le reste (icône, enjeu, libellé de situation) appartient à la bande : c'est l'entrée de règle qui
 *  les porte. Les champs de JEU DÉJÀ POSÉ (influences, issue) descendent aussi : vides sur une étape
 *  fraîchement construite, peuplés sur une étape venue d'une sauvegarde. */
const ROW_DEPUIS_ETAPE = [
  'base', 'target', 'mods', 'modsDR', 'clamped', 'difficulty', 'menace', 'teste',
  'contexte', 'psych', 'domaine', 'chaosMagic', 'cadreDuTest', 'extendedDrTarget', 'rerolled', 'relanceTenue', 'forcee', 'fixed', 'outcome',
] as const;

/** RANGÉE dérivée d'une étape MONO — le jet descend, la situation reste à la bande. Le `meta` ENTIER
 *  voyage sur la rangée : ce qui diverge d'un porteur à l'autre n'est lisible que là. SOURCE UNIQUE
 *  des fabriques qui bandifient des étapes (nuit, fin de combat, poursuite). */
export function bandRowOfStep(step: CascadeStep): BatchParticipant {
  const row: Record<string, unknown> = { id: step.actorId, interactive: true, result: step.result ?? null, label: step.rollLabel };
  for (const f of ROW_DEPUIS_ETAPE) if (step[f] !== undefined) row[f] = step[f];
  if (step.target != null) Object.assign(row, cibleMesuree(step));
  if (step.meta) row.meta = step.meta;
  return row as unknown as BatchParticipant;
}

/** Le Test PROPRE d'une rangée jetée : le verdict du d100 (`evaluateTest`, LDB 12 l.25-28), jamais
 *  l'issue d'opposition déjà portée par la rangée (`CascadeRoll.success`). */
export function asTest(r: Pick<JetPose, 'roll' | 'sl'> & CibleMesuree, base?: number): TestResult {
  return { roll: r.roll, ...cibleMesuree(r), ...(base != null ? { base } : {}), success: evaluateTest(r.roll, cibleBrute(r)).success, sl: r.sl, isDouble: isDoubleRoll(r.roll) };
}

/** DÉCLARATION d'une FABRIQUE DE BANDES (#1262) — ce qu'une famille sait de son regroupement. */
export interface BandFactoryDecl<I> {
  /** Item HORS périmètre : l'étape à rendre TELLE QUELLE, à sa place (identité préservée — une
   *  migration de sauvegarde compare les références pour savoir si rien n'a bougé). `null` = l'item
   *  entre en bande. Absent : tous les items entrent (la fabrique ne reçoit que du dû). */
  passe?: (item: I) => BuiltCascadeStep | null;
  /** CLÉ de regroupement — l'ENTRÉE DE RÈGLE mise en jeu : deux items de même clé font UNE fenêtre. */
  cle: (item: I) => string;
  /** RANGÉE de cet item (son porteur = `row.id`, qui sert aussi au dédoublement de clé). */
  rangee: (item: I) => BatchParticipant;
  /** SITUATION de la bande, DÉCLARÉE par le premier item de sa clé. `rang` = rang de dédoublement de
   *  la clé (`bandStepId` : 1, 2, 3…), `index` = ordinal de la bande dans la sortie. */
  situation: (item: I, rangs: { rang: number; index: number }) => BandSpec;
  /** `meta` de la bande dérivé de TOUS ses items (typiquement `bandCommonMeta`). Absent : la situation
   *  porte le sien. */
  meta?: (items: readonly I[]) => CascadeStepMeta | undefined;
}

/**
 * FABRIQUE DE BANDES (#1262) — le pli que CINQ familles réécrivaient (nuit, fin de combat, poursuite,
 * Psychologie de rencontre, Psychologie de combat) : la Map keyée par entrée de règle, le
 * DÉDOUBLEMENT de clé (`bandStepId` : deux jets de même clé pour le même porteur ouvrent une bande de
 * PLUS — deux rangées de même id seraient injoignables, les surfaces keyant par id nu), l'ORDRE de
 * PREMIÈRE émission (place réservée), et la SORTIE par le mint (`bandStep`, qui pose la POSSESSION).
 *
 * Chaque famille DÉCLARE seulement ce qui lui est propre (clé, rangée, situation, `meta` commun) :
 * la possession et l'invariant d'unicité de rangée ne sont plus refaits à la main, donc plus
 * oubliables — c'est ce qui manquait à la Psychologie de rencontre et aux manches de poursuite
 * restaurées (fenêtres HÔTE SEUL, classe #1268).
 */
export function makeBandFactory<I>(decl: BandFactoryDecl<I>): (items: readonly I[]) => BuiltCascadeStep[] {
  return (items: readonly I[]): BuiltCascadeStep[] => {
    const out: (BuiltCascadeStep | undefined)[] = [];
    const bandes = new Map<string, { spec: BandSpec; rows: BatchParticipant[]; items: I[]; at: number }>();
    for (const item of items) {
      const intacte = decl.passe?.(item) ?? null;
      if (intacte) { out.push(intacte); continue; }
      const row = decl.rangee(item);
      const cle = decl.cle(item);
      const key = bandStepId(bandes, cle, row.id);
      const tenue = bandes.get(key);
      if (tenue) { tenue.rows.push(row); tenue.items.push(item); continue; }
      const rang = key === cle ? 1 : Number(key.slice(cle.length + 1));
      bandes.set(key, { spec: decl.situation(item, { rang, index: bandes.size }), rows: [row], items: [item], at: out.length });
      out.push(undefined); // place RÉSERVÉE : la bande la prend une fois toutes ses rangées connues
    }
    for (const { spec, rows, items: siens, at } of bandes.values()) {
      const meta = decl.meta?.(siens);
      out[at] = bandStep(meta ? { ...spec, meta } : spec, rows);
    }
    return out.filter((s): s is BuiltCascadeStep => !!s);
  };
}

/** Ajoute une étape SI son mint l'a acceptée (#1262) — une déclaration REFUSÉE (`refusePorte` a déjà
 *  crié) ne laisse pas de trou dans la journée, et l'idiome ne se réécrit pas d'un flux à l'autre. */
export function pousseSi(out: BuiltCascadeStep[], st: BuiltCascadeStep | undefined): void {
  if (st) out.push(st);
}


/** Ligne de jet ÉTALÉE en champs d'étape — la forme que rend `rollStep`, et la seule par laquelle une
 *  ligne déjà montée entre dans un mint (`MonoSpec.montee`). Type STRUCTUREL : il dit la FORME, pas la
 *  provenance — ce qu'elle vaut est tenu par le cliquet, cf. le JSDoc de `MonoSpec`. */
export type LigneMontee = { base: number; mods?: ModLine[]; modsDR?: LigneDeDR[]; refus?: RefusNonTentable; result?: EchecSansJet; contexte?: ContexteDeTest; psych?: string } & Pick<ContexteDuJet, 'vsGroups' | 'autrePartie'> & Partial<Pick<RollLineParts, 'difficulty' | 'difficultyCombined' | 'difficultyParts'>> & Omit<CibleMesuree, 'forcee' | 'drDAvantage'>;
/** La Difficulté d'une ligne montée en mode plafonné, telle que ses circonstances la composent. LDB 14 l.91-96 */
const difficulteComposee = ({ difficulty, difficultyCombined, difficultyParts }: Pick<RollLineParts, 'difficulty' | 'difficultyCombined' | 'difficultyParts'>) =>
  ({ difficulty, ...(difficultyCombined != null ? { difficultyCombined } : {}), ...(difficultyParts ? { difficultyParts } : {}) });

/** Qui fait face au Test `sujet` : ses Groupes et son id. */
const enFaceDuSujet = (sujet: RollLineSpec['test'], cat: Catalogue): Pick<ContexteDuJet, 'vsGroups' | 'autrePartie'> => {
  const { vsGroups, autrePartie } = contexteDuSujet(sujet ?? {}, cat);
  return { ...(vsGroups ? { vsGroups } : {}), ...(autrePartie ? { autrePartie } : {}) };
};

/** Étale une ligne montée en CHAMPS d'étape (`CascadeStep`/`BatchParticipant`) : `mods` et `clamped`
 *  ne sont posés que s'ils existent — un monteur local ne réécrit jamais cet étalement à la main.
 *  Le mode plafonné étale aussi la Difficulté que les circonstances composent. LDB 14 l.91-96 */
export function rollStep(spec: RollLineSpec, cat: Catalogue = catalogueDuProcessus()): LigneMontee {
  const line = rollLine(spec, cat);
  return {
    base: line.base,
    ...(line.mods.length ? { mods: line.mods } : {}),
    ...(line.modsDR ? { modsDR: line.modsDR } : {}),
    ...cibleMesuree(line),
    ...(spec.plafond ? difficulteComposee(line) : {}),
    ...(spec.refus != null ? ligneSansJet(spec.refus) : {}),
    ...(spec.test?.contexte ? { contexte: spec.test.contexte } : {}),
    ...(spec.test?.psych ? { psych: spec.test.psych } : {}),
    ...enFaceDuSujet(spec.test, cat),
  };
}

/** Le groupe qui jette un Test : ses `membres`, qui l'aide (`OptionsDuGroupe`), et les lignes que la valeur de chaque
 *  membre fond (`dansLaValeur`). #6561 */
export interface GroupeDuTest extends Omit<OptionsDuGroupe, 'extraMod' | 'sense' | 'contexte' | 'menace' | 'whenHolds' | 'sources'> {
  membres: readonly Combatant[];
  dansLaValeur?: (actor: Combatant) => ModLine[];
  /** Test étendu : au `5e`, les aidants jettent chacun leur Test au lieu de soutenir (`soutienDuMeneurEtendu`). */
  etendu?: true;
  /** Le Test coûte à chaque participant : le jet proposé est l'acteur seul, les aidants s'ajoutent par le réglage
   *  `participants`. LDB 46 l.160, l.162 ; LDB 12 l.187 */
  sansAidantPropose?: true;
}

/** Le « groupe » du Test que l'acteur `actor` jette seul, sans Soutien, sur la voie que son joueur retient. LDB 12 l.195 */
export const groupeDUnSeul = (actor: Combatant): GroupeDuTest & { sansSoutien: true } => ({ membres: [actor], impose: actor, sansSoutien: true });

/** Ce que la ligne de chaque candidat déclare : sa Difficulté, la même pour tous ou la sienne, le sens sollicité, les
 *  modificateurs du Test et le monde où ils se jugent, son contexte, sa menace, ceux posés sur la cible, ses sources d'Avantage et de Désavantage, le pont et le temps (`RollLineSpec`). */
export interface LigneDuGroupe {
  difficulty: Difficulty | ((actor: Combatant) => Difficulty);
  sources?: (actor: Combatant) => readonly LigneDeSource[];
  surLeDR?: (actor: Combatant) => readonly LigneDeDR[];
  sense?: PairedSense;
  modificateurs?: SujetContextualise['modificateurs'];
  contexte?: ContexteDeTest;
  menace?: MenaceId;
  monde?: SujetContextualise['monde'];
  vsGroups?: SujetContextualise['vsGroups'];
  vsCulte?: SujetContextualise['vsCulte'];
  vsStatus?: SujetContextualise['vsStatus'];
  etat?: SujetContextualise['etat'];
  domaine?: SujetContextualise['domaine'];
  autrePartie?: SujetContextualise['autrePartie'];
  adversaire?: Combatant;
  surLaCible?: ModLine[];
  pont?: string;
  temps?: (actor: Combatant) => Weather | undefined;
  whenHolds?: RollLineSpec['whenHolds'];
  /** Le canal de combat du Test d'un jeteur SEUL : sa valeur suit le canal, qu'aucun Soutien ne fond. */
  combat?: Extract<RollLineCombat, { kind: 'test' }>;
}

/** LA PORTE du Test de groupe (#6561) : les membres qui peuvent jeter `test`, chacun avec sa ligne montée et son
 *  Soutien, et le proposé (`acteur`, sa fiche) ; `null` si personne ne peut tenter. Toute désignation du jeteur d'un
 *  Test du groupe en part. Un Test à plusieurs voies se jette sur une seule : les candidats de chaque voie qu'au moins
 *  un membre peut tenter (`voies`, par `cleDuTeste`), celles que l'imposé peut tenter s'il en est, et la voie retenue
 *  (`voie`), la plus sûre pour son proposé (`probabiliteDeReussite`, chaque voie à sa Difficulté), puis celle de plus
 *  forte chance, dont sont le proposé et les candidats ; l'imposé qui n'en peut tenter
 *  aucune subit le Test sur la seule voie retenue.
 *  LDB 12 l.187-200 ; LDB 12 l.195 ; EDOC 08 l.27 */
export function candidatsDuTest(
  groupe: GroupeDuTest, voies: SujetDuJet | readonly VoieDuTest[] | ((actor: Combatant) => SujetDuJet | readonly VoieDuTest[]), ligne: LigneDuGroupe,
  cat: Catalogue = catalogueDuProcessus(),
): { propose: JetDuGroupe; acteur: Combatant; candidats: CandidatDuTest[]; voie?: IdDeVoie; voies?: CascadeStep['voies'] } | null {
  if (Array.isArray(voies) && voies.length > 1) {
    const { impose } = groupe;
    const tentables = impose ? (voies as readonly VoieDuTest[]).filter((v) => peutTenter(impose, { ...v.test, contexte: ligne.contexte }, cat)) : voies;
    const parVoie = new Map<IdDeVoie, NonNullable<ReturnType<typeof candidatsDuTest>>>();
    // LDB 12 l.195
    for (const v of tentables.length ? tentables : voies) {
      const jeu = candidatsDuTest(groupe, [v], ligne, cat);
      const cle = jeu && cleDuTeste(garanti(jeu.propose.teste, 'voie', 'sujet de la voie du Test'));
      if (jeu && cle !== null && !parVoie.has(cle)) parVoie.set(cle, jeu);
    }
    const chanceDuPropose = (jeu: NonNullable<ReturnType<typeof candidatsDuTest>>): number =>
      garanti(jeu.candidats.find((c) => c.id === jeu.acteur.id), jeu.acteur.id, 'proposé du Test').chance;
    const reussiteDuPropose = ({ propose, acteur }: NonNullable<ReturnType<typeof candidatsDuTest>>): number => {
      const cible = cibleDe(propose);
      const jet = { teste: garanti(propose.teste, 'voie', 'sujet de la voie du Test'), ...contexteDuSujet(ligne, cat) };
      const modulation = modulationDeLaFiche(acteur, jet, cible, cat, { whenHolds: ligne.whenHolds });
      return modulation ? probabiliteDeReussite(cible, undefined, cat, modulation) : 0;
    };
    const parChance = [...parVoie].sort(([, a], [, b]) => chanceDuPropose(b) - chanceDuPropose(a));
    const retenue = maxBy(parChance, ([, jeu]) => reussiteDuPropose(jeu))?.item;
    if (!retenue) return null;
    const [voie, jeu] = retenue;
    const voiesDuJeu = Object.fromEntries([...parVoie].map(([cle, j]) => [cle, { candidats: j.candidats, equipe: [j.propose.id, ...(j.propose.support?.ids ?? [])] }]));
    return parVoie.size > 1 && tentables.length ? { ...jeu, voie, voies: voiesDuJeu } : jeu;
  }
  const { membres, dansLaValeur, etendu, sansAidantPropose, ...options } = groupe;
  const lignes = (c: Combatant): ModLine[] => dansLaValeur?.(c) ?? [];
  const resultat = candidatsDuGroupe(membres, voies, {
    ...options, sense: ligne.sense, contexte: ligne.contexte, menace: ligne.menace, whenHolds: ligne.whenHolds, sources: ligne.sources, ...(dansLaValeur ? { extraMod: (c: Combatant) => lignes(c).reduce((n, l) => n + l.value, 0) } : {}),
  }, cat);
  if (!resultat) return null;
  const monter = ({ actor, voie, valeur, chance, eligibles, support }: (typeof resultat.candidats)[number]): CandidatDuTest => {
    const declaree = voie.difficulty ?? ligne.difficulty;
    // LDB 40 l.83, l.85
    const difficulty = difficulteEnversLesFideles(actor, ligne, cat)?.difficulty ?? (typeof declaree === 'function' ? declaree(actor) : declaree);
    const sources = [...(ligne.sources?.(actor) ?? []), ...(voie.sources ?? [])];
    const surLeDRDe = (c: Combatant) => [...(ligne.surLeDR?.(c) ?? []), ...(voie.surLeDR?.(c) ?? [])];
    const surLeDR = surLeDRDe(actor);
    const fondues = lignes(actor);
    const { test } = voie;
    const sujet = { skill: test.skill, characteristic: test.characteristic, sense: ligne.sense, modificateurs: ligne.modificateurs, contexte: ligne.contexte, menace: ligne.menace, vsGroups: ligne.vsGroups, vsCulte: ligne.vsCulte, vsStatus: ligne.vsStatus, etat: ligne.etat, domaine: ligne.domaine, autrePartie: ligne.autrePartie, adversaire: ligne.adversaire, monde: ligne.monde };
    const surLaCible = [...(ligne.surLaCible ?? []), ...(voie.surLaCible ?? [])];
    const teste = designeDuSujet(test);
    const auCran = (s: SupportDetail | undefined): LigneDuCran => {
      const soutien = s && etendu ? soutienDuMeneurEtendu(s) : s;
      const value = valeur + (s?.bonus ?? 0);
      const montee = rollStep({
        actor,
        test: sujet,
        difficulty,
        ...(ligne.combat ? { combat: ligne.combat } : {
          valeur: value,
          ...(voie.valeur !== undefined ? { valeurEtrangere: true } : {}),
          ...(soutien ? { soutien } : {}),
          ...(fondues.length ? { dansLaValeur: fondues } : {}),
        }),
        ...(surLaCible.length ? { surLaCible } : {}),
        ...(sources.length ? { sources } : {}),
        ...(surLeDR.length ? { surLeDR } : {}),
        ...(ligne.pont !== undefined ? { pont: ligne.pont } : {}),
        temps: ligne.temps?.(actor),
        whenHolds: ligne.whenHolds,
      }, cat);
      return { value, base: montee.base, ...(montee.mods ? { mods: montee.mods } : {}), ...(montee.modsDR ? { modsDR: montee.modsDR } : {}), ...cibleMesuree(montee), ...(soutien && (soutien.count > 0 || soutien.avantage) ? { support: soutien } : {}) };
    };
    // LDB 12 l.189
    const retenables = eligibles.filter((a) => a.valeur <= valeur).map((a) => a.id);
    const crans: LigneDuCran[] = [];
    // MDG 12 l.464
    for (let k = 0; k <= Math.min(retenables.length, options.aidantsMax ?? Infinity); k++) {
      const s = support && soutienDe(actor, test, retenables.slice(0, k), cat);
      // LDB 12 l.198
      if (s && s.ids.length < k) break;
      crans[s ? cranDuSoutien(s) : 0] ??= auCran(s);
    }
    // CRB 076 l.115
    const employes = employesQuiAssistent(actor, test);
    const aidants = support && etendu && !soutienDuMeneurEtendu(support) ? retenables.filter((id) => !employes.includes(id)).map((id) => {
      const aidant = garanti([...(groupe.soutiens?.(actor, test) ?? membres)].find((c) => c.id === id), id, 'aidant du Test étendu');
      const siennes = ligne.sources?.(aidant) ?? [];
      const sesDR = surLeDRDe(aidant);
      return { id, difficulty, ...rollStep({
        actor: aidant, test: sujet, difficulty, whenHolds: ligne.whenHolds, ...(siennes.length ? { sources: siennes } : {}),
        ...(surLaCible.length ? { surLaCible } : {}), ...(sesDR.length ? { surLeDR: sesDR } : {}),
      }, cat) };
    }) : [];
    return {
      id: actor.id, chance, valeur, difficulty, ...(teste ? { teste } : {}), eligibles, lignes: crans, ...(aidants.length ? { aidants } : {}),
      ...(options.aidantsMax !== undefined ? { aidantsMax: options.aidantsMax } : {}),
    };
  };
  const candidats = resultat.candidats.map(monter);
  const acteur = resultat.propose.actor;
  const proposeLeJet = composerLeJet(candidats, [acteur.id, ...(sansAidantPropose ? [] : resultat.propose.support?.ids ?? [])], (id) => (id === acteur.id ? acteur : undefined));
  if ('refus' in proposeLeJet) throw new Error(`Test de groupe : l'équipe du proposé ${acteur.id} se refuse (${JSON.stringify(proposeLeJet.refus)})`);
  return { propose: proposeLeJet, acteur, candidats };
}

/** Le jet que composent les `participants` d'un Test de groupe parmi ses `candidats` : le jeteur est le participant de
 *  plus forte chance (le premier dans l'ordre du groupe à égalité), ses aidants les autres, et la ligne celle du cran
 *  de leur Soutien, que la porte a montée sur le Test du jeteur, réécrit sur eux ; ou le refus qui dit pourquoi ces
 *  participants ne composent pas le jet. `porteur` nomme un participant. LDB 12 l.189, l.195-198 ; CRB 024 l.144-146 ; CRB 076 l.115 */
export function composerLeJet(
  candidats: readonly CandidatDuTest[], participants: readonly string[], porteur: (id: string) => Combatant | undefined,
): JetDuGroupe | { refus: RaisonDuRefus } {
  const nom = (id: string) => nomOuAbsence(porteur(id), 'heros', id);
  const retenus = new Set(participants);
  if (!retenus.size) return { refus: { motif: 'sansParticipant' } };
  const jeteur = maxBy(candidats.filter((c) => retenus.has(c.id)), (c) => c.chance)?.item;
  if (!jeteur) return { refus: { motif: 'sansJeteur' } };
  const autre = [...retenus].find((id) => id !== jeteur.id && !jeteur.eligibles.some((a) => a.id === id));
  if (autre !== undefined) return { refus: { motif: 'pasAidant', qui: nom(autre), jeteur: nom(jeteur.id) } };
  const aidants = jeteur.eligibles.filter((a) => retenus.has(a.id));
  // LDB 12 l.189
  const plusFort = aidants.find((a) => a.valeur > jeteur.valeur);
  if (plusFort) return { refus: { motif: 'aidantPlusFort', qui: nom(plusFort.id), jeteur: nom(jeteur.id) } };
  const { lignes, eligibles: _eligibles, chance: _chance, valeur: _valeur, aidants: etendus, aidantsMax, ...fiche } = jeteur;
  const ids = aidants.map((a) => a.id);
  // MDG 12 l.464
  if (aidantsMax !== undefined && ids.length > aidantsMax) return { refus: { motif: 'tropDAidants', jeteur: nom(jeteur.id), n: aidantsMax } };
  // CRB 024 l.144 ; CRB 076 l.115
  const aideParAvantage = !!etendus || !!lignes[1]?.support?.avantage;
  const ligneDuCran = lignes[aideParAvantage ? Math.min(ids.length, 1) : ids.length];
  // LDB 12 l.198
  if (!ligneDuCran) return { refus: { motif: 'tropDAidants', jeteur: nom(jeteur.id), n: lignes.length - 1 } };
  const { support: soutienDuCran, ...auCran } = ligneDuCran;
  const mods = auCran.mods?.map((m) => (memeSource(m.ref, refDeRegle('soutien')) ? { ...m, by: ids.map((id) => ({ id })) } : m));
  // CRB 076 l.115
  const avec = etendus && ids.length ? { aidants: etendus.filter((a) => retenus.has(a.id)) } : soutienDuCran ? { support: { ...soutienDuCran, count: ids.length, ids } } : {};
  return { ...fiche, ...auCran, ...(mods ? { mods } : {}), ...avec };
}

/** Les participants d'un jet de groupe posé (l'étape, le Test ou le Test étendu qui le porte) : son jeteur, puis ses
 *  aidants, ceux qui jettent avec lui au Test étendu ou ceux de son Soutien. LDB 12 l.187-200 ; CRB 076 l.115 */
export const participantsDuJet = (porteur: { actorId?: string; support?: SupportDetail; aidants?: readonly { id: string }[] }): string[] =>
  porteur.actorId === undefined ? [] : [porteur.actorId, ...(porteur.aidants?.map((a) => a.id) ?? porteur.support?.ids ?? [])];

/** Plus d'un membre peut-il participer à ce Test de groupe : plusieurs candidats, ou un candidat qu'un aidant peut
 *  soutenir ? Les participants ne se règlent que là. LDB 12 l.189 ; #6561 */
export const plusieursParticipants = (candidats: readonly CandidatDuTest[]): boolean => candidats.length > 1 || candidats.some((c) => c.lignes.length > 1);

/** Les candidats du Test de groupe de l'étape `etape` : ceux de sa voie retenue quand elle porte des `voies`, sinon ceux
 *  qu'elle porte. LDB 12 l.195 ; #6561 */
export const candidatsDeLEtape = (etape: Pick<CascadeStep, 'candidats' | 'voie' | 'voies'> | undefined): CandidatDuTest[] | undefined =>
  (etape?.voies && etape.voie !== undefined ? etape.voies[etape.voie].candidats : etape?.candidats);

/** Les rangées de l'étape courante que leur porteur peut encore mettre sur une autre voie : plusieurs voies, dé non tombé.
 *  LDB 12 l.195 */
export const rangeesAVoies = ({ pendingCascade: pc }: Pick<Jeu, 'pendingCascade'>): (BatchParticipant & Required<Pick<BatchParticipant, 'voie' | 'voies'>>)[] =>
  (pc?.participants[pc.cursor]?.participants ?? []).filter((r): r is ReturnType<typeof rangeesAVoies>[number] => !!r.interactive && !r.result && !!r.voies && r.voie !== undefined);

/** Ce que l'étape d'un Test de groupe porte de son jeu (`candidatsDuTest`) : sa voie retenue et les candidats de chaque
 *  voie, sinon ses candidats là où plus d'un membre peut y participer (`plusieursParticipants`). LDB 12 l.195 ; #6561 */
const champsDuJeuDeGroupe = (jeu: Pick<CascadeStep, 'candidats' | 'voie' | 'voies'>): Pick<CascadeStep, 'candidats' | 'voie' | 'voies'> => {
  if (jeu.voies && jeu.voie !== undefined) return { voie: jeu.voie, voies: jeu.voies };
  return jeu.candidats && plusieursParticipants(jeu.candidats) ? { candidats: jeu.candidats } : {};
};

declare const SANS_SIEGE: unique symbol;
/** Des membres qu'aucun humain ne tient, tels que `campSansSiege` les trie. #6651 */
export type CampSansSiege = readonly Combatant[] & { readonly [SANS_SIEGE]: true };

/** Ceux des `membres` qu'aucun humain ne tient (`tenuParUnHumain`). #6651 */
export const campSansSiege = (s: Parameters<typeof tenuParUnHumain>[0], membres: readonly Combatant[]): CampSansSiege =>
  // eslint-disable-next-line murs/marques -- #6651 : l'unique cast de ce module pour `CampSansSiege` — trier les membres sans siège EST le corps de métier de `campSansSiege`.
  membres.filter((c) => !tenuParUnHumain(s, c.id)) as readonly Combatant[] as CampSansSiege;

/** Le Soutien de qui n'en reçoit aucun. */
const SANS_SOUTIEN: SupportDetail = { count: 0, bonus: 0, ids: [] };

/** Le proposé du Test de groupe que jetterait l'un des `membres` : son id, sa voie, sa valeur soutenue et son Soutien,
 *  pour qui affiche, estime ou porte la décision d'ouvrir le Test ; `null` si personne ne peut tenter. Le jeteur se
 *  désigne sur l'étape (`GroupeDuTest`). LDB 12 l.189 ; #6651 */
export function testeurPrevu<V extends VoieDuTest = VoieDuTest>(
  groupe: { membres: readonly Combatant[] } & OptionsDuGroupe, voies: SujetDuJet | readonly V[] | ((actor: Combatant) => SujetDuJet | readonly V[]),
  cat: Catalogue = catalogueDuProcessus(),
): { id: string; voie: V; value: number; support: SupportDetail } | null {
  const { membres, ...options } = groupe;
  const c = candidatsDuGroupe(membres, voies, options, cat)?.propose;
  return c ? { id: c.actor.id, voie: c.voie, value: c.soutenue, support: c.support ?? SANS_SOUTIEN } : null;
}

/** Celui d'un camp qu'aucun humain ne tient qui jette le Test du groupe ; `undefined` si personne ne peut tenter.
 *  LDB 12 l.189 ; #6651 */
export function testeurDOffice(groupe: { membres: CampSansSiege } & OptionsDuGroupe, voies: Parameters<typeof testeurPrevu>[1], cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const prevu = testeurPrevu(groupe, voies, cat);
  return groupe.membres.find((c) => c.id === prevu?.id);
}

/** Les champs de la ligne d'un Test que la désignation remplace (`ligneReportee`, sa Difficulté, son Soutien, son outil) : chaque
 *  clé de `CibleMesuree`, ni plus ni moins, sans quoi la liste ne compile pas. */
const CHAMPS_DE_LA_LIGNE: readonly string[] = Object.keys({
  base: true, mods: true, modsDR: true, difficulty: true, support: true, aidants: true, itemUid: true, drSiRate: true,
  target: true, clamped: true, drComptes: true, drDAvantage: true, drDeSequelle: true, drDeReussite: true, echecImpose: true, deNaturel: true, deEcarte: true, soldeDAvantage: true, combat: true, sources: true, plafondDR: true, forcee: true, secondeLecture: true, sansDe: true,
} satisfies Record<keyof CibleMesuree | 'base' | 'mods' | 'modsDR' | 'difficulty' | 'support' | 'aidants' | 'itemUid' | 'drSiRate', true>);

/** La ligne montée du jet `c` : base, lignes et cible mesurée, ses champs absents omis. */
export const ligneReportee = (c: Pick<LigneMontee, 'base' | 'mods' | 'modsDR'> & Parameters<typeof cibleMesuree>[0]): LigneMontee => ({ base: c.base, ...(c.mods ? { mods: c.mods } : {}), ...(c.modsDR ? { modsDR: c.modsDR } : {}), ...cibleMesuree(c) });

/** Le Soutien du jet `c` : ses aidants qui jettent avec lui (Test étendu au `5e`, CRB 076 l.115), sinon son Soutien fondu. */
const soutienDuCandidat = (c: JetDuGroupe) => (c.aidants ? { aidants: c.aidants } : c.support ? { support: c.support } : {});

/** L'outil du jet `c`, et ce qu'il ajoute à son Test raté. LDB 60 l.22, l.50, l.58 */
const outilDuCandidat = (c: JetDuGroupe) => ({ ...(c.itemUid !== undefined ? { itemUid: c.itemUid } : {}), ...(c.drSiRate ? { drSiRate: c.drSiRate } : {}) });

/** `porteur` sans les champs de sa ligne. */
const sansLaLigne = (porteur: object) => Object.fromEntries(Object.entries(sansCibleMesuree(porteur)).filter(([k]) => !CHAMPS_DE_LA_LIGNE.includes(k)));

/** `porteur` (l'étape ou le pending qui porte le Test) avec la ligne du jet `c` à la place de la sienne. */
export function avecLaLigneDe<T extends object>(porteur: T, c: JetDuGroupe): T {
  return { ...sansLaLigne(porteur), ...ligneReportee(c), ...soutienDuCandidat(c), ...outilDuCandidat(c), difficulty: c.difficulty } as T;
}

/** Les rangées d'un Round du Test étendu que compose le jet `jet`, au cumul `cumul` : son meneur, puis chacun de ses aidants.
 *  CRB 076 l.115 */
export function rangeesDuTestEtendu(jet: JetDuGroupe, cumul: Required<Pick<BatchParticipant, 'extendedDrTarget' | 'extendedDrDone'>>): Omit<BatchParticipant, 'interactive'>[] {
  const commun = { teste: garanti(jet.teste, jet.id, 'sujet du Test étendu'), result: null, extendedDrPartage: true, ...cumul };
  return [
    { id: jet.id, difficulty: jet.difficulty, ...ligneReportee(jet), ...(jet.support ? { support: jet.support } : {}), ...commun },
    ...(jet.aidants ?? []).map((a) => ({ ...a, ...commun })),
  ];
}

/** Les champs d'une rangée de Test étendu que son Round suivant reprend, son dé et ses influences rendus. */
const CHAMPS_DU_ROUND = ['id', 'teste', 'difficulty', 'base', 'mods', 'modsDR', 'support', 'contexte', 'psych', 'extendedDrTarget', 'extendedDrPartage'] as const;

/** La rangée `r` au Round suivant de son Test étendu, au cumul `cumul`. LDB 12 l.174 */
export const rangeeDuRoundSuivant = (r: BatchParticipant, cumul: number): Omit<BatchParticipant, 'interactive'> => ({
  ...(Object.fromEntries(CHAMPS_DU_ROUND.flatMap((k) => (r[k] === undefined ? [] : [[k, r[k]]]))) as Pick<BatchParticipant, (typeof CHAMPS_DU_ROUND)[number]>),
  ...cibleMesuree({ ...r, forcee: undefined, sansDe: undefined }), extendedDrDone: cumul, result: null,
});

/** La bande `etape` d'un Test étendu, redite avec les rangées `rows`. */
export const bandeDuTestEtendu = ({ id, kind, label, stake, contexte, annulable, aLaMain, candidats, meta }: CascadeStep, rows: Omit<BatchParticipant, 'interactive'>[]): BandRowsSpec & { meta?: CascadeStepMeta } =>
  ({ id, kind, label, stake: garanti(stake, id, 'enjeu de la bande'), contexte, ...(annulable?.par === undefined ? {} : { annulable: { ...annulable, par: annulable.par } }), aLaMain, candidats, meta, rows });

/** La bande `etape` d'un Test étendu que jette `jet` ; la rangée dont la ligne ne change pas garde son dé de témoin.
 *  LDB 12 l.187-200 ; CRB 076 l.115 */
export function avecLesRangeesDe(get: Get, etape: CascadeStep, jet: JetDuGroupe): CascadeStep {
  const { participants = [] } = etape;
  const { extendedDrTarget = 0, extendedDrDone = 0 } = garanti(participants[0], etape.id, 'meneur du Test étendu');
  const rows = rangeesDuTestEtendu(jet, { extendedDrTarget, extendedDrDone }).map((r) => ({ ...r, result: participants.find((p) => p.id === r.id && p.target === r.target)?.result ?? null }));
  return garanti(buildBand(get, bandeDuTestEtendu(etape, rows)), etape.id, 'bande du Test étendu');
}

/** Refus de la porte pour un jet qui ne nomme pas ce qu'il teste (#4848) : aucun jet ouvert. */
function refusSansSujet(ou: string): undefined {
  refusePorte(`${ou} : le Test ne nomme ni Compétence ni Caractéristique — son jet ne dirait pas ce qu'il teste. Aucun jet ouvert.`);
  return undefined;
}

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
 *  `cascade.aggregateBatchStep` à la VALIDATION — ce constructeur ne lance AUCUN dé lui-même : chaque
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
  return step && ouvrirLEtape(get, set, step, rollTitle(get, req));
}

/** LA QUEUE UNIQUE d'une étape ouverte SEULE : sa surface se dérive des porteurs de l'ÉTAPE
 *  (`porteursDeLEtape`) — I : pilote immédiat, dont le retour est rendu tel quel (contrat de
 *  `runCascadeImmediate`), arrêté au vrai choix qu'un applier offre à un siège (`cascade.attendUnVraiChoix`), sauf de
 *  l'étape tenue que les ordres d'une traversée commandent ; M/V : la fenêtre, `undefined`. Cette surface porte
 *  la cadence ; celle d'un choix (`openChoice`) passe par `openSequence`, qui ne la subit pas. */
export function ouvrirLEtape(get: Get, set: Set, step: CascadeStep, title: string): CascadeStep[] | undefined {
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
  spec: { skill: RefDesignee; characteristic?: CharKey; sansSoutien?: boolean; sense?: PairedSense; menace?: MenaceId; contexte?: ContexteDeTest; membres?: readonly Combatant[]; actionLabel: string; difficulty: LigneDuGroupe['difficulty']; stake: StakeRef },
  kind: GenreDEtape,
  meta?: CascadeStepMeta,
): void {
  const { skill, characteristic, sansSoutien, sense, menace, contexte, actionLabel, difficulty, stake } = spec;
  const cat = catalogueDu(get());
  const step = monoStep({
    id: idDansLaSequence(get, kind, 'test'), kind, label: composeRollLabel(undefined, actionLabel, { skill, characteristic }, cat), difficulty, stake,
    ...(menace ? { menace } : {}), ...(contexte ? { contexte } : {}), ...(meta ? { meta } : {}),
    groupe: { membres: spec.membres ?? get().party, ...(sansSoutien ? { sansSoutien } : {}) }, test: { skill, characteristic }, ligne: { sense, whenHolds: conditionsTenues(get()) },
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
  spec: { actionLabel: string; cible: number; verdict: SeuilVerdict; stake?: StakeRef },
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

/* ─────────────────────────────────────────────────────────────────────────────────────────────────
 * LA FAMILLE D'OUVERTURES (#1262) — une porte TYPÉE PAR FORME de jet, qui ÉTEND les trois ouvertures
 * ci-dessus (`openRoll`/`openPartyTest`/`openWorldTest`) :
 *   - MONO   : `openRoll` (+ ses deux formes stéréotypées) — un jet, un porteur ;
 *   - BANDE  : `openBand` — une situation (une entrée de règle), N porteurs, UNE fenêtre ;
 *   - CHOIX  : `openChoice` — une décision, zéro dé.
 * `groupOwner` et `actorId` ne sont JAMAIS des champs de déclaration : le socle les pose (`bandStep`) ;
 * `interactive` vit seulement au niveau RANGÉE, où `surfaceRow` le pose. Les étapes rendues portent la
 * marque `BuiltCascadeStep`.
 *
 * DEUX DIVERGENCES ASSUMÉES avec les trois ouvertures MONO :
 *  1. SIGNATURE — les trois portent `kind` et `meta` en paramètres POSITIONNELS (`(get, set, req,
 *     kind, meta?)`) ; la famille les met DANS la déclaration (`(get, set, spec)`). C'est le sens même
 *     de la porte : une seule chose à remplir, et un champ de plus s'ajoute au type sans toucher aux
 *     appelants — là où un 6ᵉ positionnel les réécrirait tous.
 *  2. SURFACE I — la CADENCE déférée route `openRoll` vers l'inline (aucune fenêtre) mais laisse à
 *     `openBand`/`openSequence` la leur : une bande est UNE entrée de règle mise en jeu face à N
 *     porteurs, et son bilan par rangée se lit — le pilote d'auto-cadence la DÉROULE (`combatAuto`)
 *     au lieu de l'effacer. La TENUE, elle, tranche pareil des deux côtés (#1479) : une bande
 *     qu'AUCUN siège humain ne tient se résout d'office. Le choix est ici, pas dans l'oubli d'un `if`.
 * ───────────────────────────────────────────────────────────────────────────────────────────────── */

/** Politique de garde de la porte, calque de `rollLine` : en DEV la violation THROW
 *  (elle se voit au premier passage), en PROD elle se journalise — l'appelant de la garde décide
 *  alors de la DÉGRADATION (fenêtre ouverte diminuée, rangée écartée), jamais du silence.
 *
 *  EXPORTÉ pour les fabriques qui montent PAR les mints sans être des mints (`nightBands` : elle
 *  regroupe des déclarations et appelle `bandStep`) et les dés sans fenêtre (`testSansFenetre.ts`) — elles refusent par le MÊME canal, jamais par un
 *  `console.warn` local qui ne casserait rien en DEV. */
export function refusePorte(msg: string): void {
  defautInterne(`[seam] ${msg}`);
}

/** Déclaration de LIGNE d'un porteur de bande : celle du monteur canonique, l'ACTEUR et la DIFFICULTÉ
 *  exceptés (fournis autour). L'omission est DISTRIBUTIVE : chaque régime de valeur de `RollLineDecl`
 *  garde son exclusivité (un `soutien` sans `valeur` reste inexprimable). */
export type BandLigne = RollLineDecl extends infer U ? (U extends unknown ? Omit<U, 'actor'> : never) : never;

/** Ligne qui NOMME ce qu'elle teste (`test`) : le jet dit sa Compétence ou sa Caractéristique (#4848). */
export type LigneNommee = BandLigne & { test: SujetDuJet };

/** UN porteur d'une bande : qui teste, et la LIGNE de son jet — deux régimes EXCLUSIFS, calqués sur
 *  `MonoSpec` :
 *  - `actor` : le porteur à fiche — la rangée prend son id, et sa SURFACE se déduit de lui (`surfaceRow`) ;
 *  - `monde` : un porteur SANS fiche (l'équipage collectif, `shipCrew.porteursABord`) qui teste à une
 *    valeur POSÉE (`LigneMonde`) — la rangée prend l'id `WORLD_STEP_OWNER`, que le socle résout déjà
 *    (`sieges.tenuParUnHumain`, `netOwnership.seatInfluences`, `cascade.porteurDe`). */
export type BandPorteur = BandPorteurBase & (
  /** Ligne du jet — le porteur NOMME ce qu'il teste (`test`) ou pose sa valeur (`valeur`). Omise sur
   *  une rangée à jet, la porte REFUSE : elle jouerait sur une valeur de 0 (#1657 B3-3). */
  | { actor: Combatant; monde?: never; voies?: never; ligne?: BandLigne }
  | { monde: PorteurDuMonde; actor?: never; voies?: never; ligne: LigneMonde }
  | PorteurAVoies
);

/** Le porteur d'une rangée qui jette sur la voie de son Test que son joueur retient (réglage `voie` de `cascadeEnBande`), la
 *  plus sûre présélectionnée ; `groupe` : qui l'aide, personne par défaut. LDB 12 l.195 ; EDOC 08 l.27 */
export interface PorteurAVoies {
  actor: Combatant;
  monde?: never;
  voies: readonly VoieDuTest[];
  ligne?: Omit<LigneDuGroupe, 'difficulty'>;
  groupe?: Omit<GroupeDuTest, 'membres' | 'impose'>;
}

interface BandPorteurBase {
  /** Difficulté de CETTE rangée, quand elle diverge de celle de la bande (allègement porté par un
   *  Talent du seul porteur). Absente : celle de la bande. */
  difficulty?: Difficulty;
  /** Libellé de rangée. Absent : la Compétence DÉRIVÉE du catalogue (`testSkillLabel`). */
  label?: string;
  /** Tag de DONNÉE `menace` — la rangée offre l'auto-succès du talent Résistance (Menace), LDB 10. */
  menace?: MenaceId;
  /** Contribue DOUBLE à l'agrégat sommé (MDG 14 l.19). */
  essential?: boolean;
  /** Le cadre du Test de CETTE rangée (`RollParticipant.cadreDuTest`). */
  cadreDuTest?: CadreDuTest;
  /** Le Test de CETTE rangée défend son porteur (`RollParticipant.enDefense`). */
  enDefense?: true;
  /** Paramètres sérialisables de la conséquence PROPRE à cette rangée (jumeau du `meta` d'étape). */
  meta?: CascadeStepMeta;
}

/** La ligne d'une rangée à voies : le jet que la porte compose sur la voie proposée, et les voies que son porteur peut
 *  retenir ; celui qui n'en peut tenter aucune naît refusé. LDB 09 l.30 ; LDB 12 l.195 */
function ligneAVoies({ actor, voies, ligne = {}, groupe = { sansSoutien: true } }: PorteurAVoies, difficulty: Difficulty, cat: Catalogue) {
  const [premiere] = voies;
  if (!voies.some(({ test }) => peutTenter(actor, { ...test, contexte: ligne.contexte }, cat))) {
    const propre = typeof premiere.difficulty === 'function' ? premiere.difficulty(actor) : premiere.difficulty ?? difficulty;
    const teste = designeGaranti(premiere.test, actor.id);
    return {
      teste, difficulty: propre, ...contexteDuSujet(ligne, cat),
      ...rollStep({ actor, test: { ...premiere.test, contexte: ligne.contexte }, difficulty: propre, refus: refusNePeutTenter(actor, teste) }, cat),
    };
  }
  const jeu = garanti(candidatsDuTest({ ...groupe, membres: [actor], impose: actor }, voies, { ...ligne, difficulty }, cat), actor.id, 'jet de la rangée');
  const { propose } = jeu;
  return {
    teste: garanti(propose.teste, actor.id, 'sujet de la rangée'), difficulty: propose.difficulty, ...contexteDuSujet(ligne, cat),
    ...ligneReportee(propose), ...(propose.support ? { support: propose.support } : {}), ...(jeu.voies ? { voie: jeu.voie, voies: jeu.voies } : {}),
  };
}

/** La rangée `rangee` sur la voie `voie` de son Test : le jet que la porte y compose remplace sa ligne, ce que son porteur a
 *  pris avant son dé lui reste ; `null` : elle n'offre pas cette voie. LDB 12 l.195 */
export function rangeeSurLaVoie(rangee: BatchParticipant, voie: IdDeVoie, porteur: (id: string) => Combatant | undefined): BatchParticipant | null {
  const lue = rangee.voies?.[voie];
  const jet = lue && composerLeJet(lue.candidats, lue.equipe, porteur);
  if (!jet || 'refus' in jet) return null;
  return avecLaLigneDe({ ...rangee, voie, teste: garanti(jet.teste, rangee.id, 'sujet de la voie') }, jet);
}

/** Monte la rangée d'un porteur — ligne par le monteur canonique (`rollStep`), Compétence dérivée du
 *  catalogue. `interactive` est posé par `surfaceRow`, jamais ici. */
export function rangeeDuPorteur(p: BandPorteur, difficulty: Difficulty, cat: Catalogue): BatchParticipant | undefined {
  const diff = p.difficulty ?? difficulty;
  const propre = {
    ...(p.essential ? { essential: true } : {}),
    ...(p.cadreDuTest ? { cadreDuTest: p.cadreDuTest } : {}),
    ...(p.enDefense ? { enDefense: p.enDefense } : {}),
    ...(p.meta ? { meta: p.meta } : {}),
  };
  if (p.voies) {
    return {
      id: p.actor.id, result: null, interactive: true, ...ligneAVoies(p, diff, cat),
      ...(p.label ? { label: p.label } : {}), ...(p.menace ? { menace: p.menace } : {}), ...propre,
    };
  }
  const test = p.ligne?.test;
  const teste = designeDuSujet(test);
  const id = p.monde === undefined ? p.actor.id : WORLD_STEP_OWNER;
  if (!teste) return refusSansSujet(`rangée « ${id} »`);
  const label = p.label ?? testSkillLabel(test ?? {}, cat);
  const menace = p.menace ?? (test && 'menace' in test ? test.menace : undefined);
  return {
    id,
    result: null,
    interactive: true,
    difficulty: diff,
    ...rollStep({ ...(p.ligne ?? {}), test: { ...test, menace }, actor: p.actor, difficulty: diff } as RollLineSpec, cat),
    ...(p.monde === undefined ? {} : { porteurDuMonde: p.monde }),
    ...(label ? { label } : {}),
    ...(menace ? { menace } : {}),
    teste,
    ...propre,
  };
}

/** DÉCLARATION d'une bande : la situation (`BandSpec`) et ses rangées — DÉCLARÉES par porteur (la
 *  porte les monte) ou DÉJÀ montées par un producteur qui possède l'arithmétique de sa ligne
 *  (opposition figée, agrégat naval). `interactive` est absent des deux entrées : c'est la porte qui
 *  l'établit. Sans titre ni finalisation : une bande APPENDUE (`pushBand`) rejoint la fenêtre en
 *  place, seule une bande OUVRANTE (`BandOpenSpec`) en nomme une. */
export type BandRowsSpec = BandSpec & (
  | { porteurs: readonly BandPorteur[]; difficulty: Difficulty; rows?: never }
  | { rows: readonly Omit<BatchParticipant, 'interactive'>[]; porteurs?: never; difficulty?: never }
);

/** La même déclaration, plus la fenêtre qu'elle ouvre (titre + finalisation). */
export type BandOpenSpec = BandRowsSpec & { title: string; purpose: PendingCascade['purpose'] };

/**
 * ÉTAT d'une rangée DÉJÀ montée. L'entrée `rows` sert des rangées NEUVES (dé non tombé) ou
 * FIGÉES par leur producteur (témoin roulé à la construction, `coureurs.rangeeDeCourse`) — JAMAIS une
 * rangée MI-JOUÉE : une reprise (`resumeSuspendedCascade`, restauration de sauvegarde) réinstalle son
 * `pendingCascade` en direct, elle ne repasse pas par la porte. C'est cette borne qui rend la règle
 * « `result` ⇒ close » exacte : ailleurs dans le cycle, un dé tombé reste influençable pour son
 * porteur (Chance/Pacte s'appliquent APRÈS le `result`, `rollFlowSpecs.cascadeBatch`) et la rangée y
 * garde `interactive:true`. Le jour où un appelant voudrait ROUVRIR une bande en vol, ce n'est pas
 * cette règle qu'il faut assouplir : c'est une entrée à part.
 *
 * Rangée ORPHELINE (un `id` qu'aucun combattant ne porte, sans `porteurDuMonde`) : refusée. Surfacée, elle nommerait un
 * propriétaire fantôme ; en témoin, elle roulerait un dé pour personne.
 */
function rowSurfacee(get: Get, r: Omit<BatchParticipant, 'interactive'>, cle: string, bande: Pick<BandSpec, 'meta' | 'aLaMain'>): BatchParticipant | undefined {
  if (!porteurParId(get(), r.id) && r.porteurDuMonde === undefined) {
    refusePorte(`bande « ${cle} » : rangée « ${r.id} » sans combattant — ni jet, ni propriétaire à lui donner. Rangée écartée.`);
    return undefined;
  }
  if (r.result) return { ...r, interactive: false };
  return surfaceRow(get, r.id, { ...r, interactive: true }, bande);
}

/**
 * CONSTRUCTEUR DE BANDE COMPLET (#1262) — la porte monte chaque rangée, la SURFACE (rangée à jouer
 * chez le siège qui tient son porteur, TÉMOIN né roulé sinon, contre le jet figé de `spec.meta`) puis pose la POSSESSION de l'étape
 * (`bandStep`). Partagé par l'ouverture (`openBand`) et l'append (`pushBand`) : la surface et la
 * possession d'une bande ne dépendent pas de la fenêtre qui l'accueille.
 *
 * Zéro rangée : `undefined` — rien n'est mis en jeu.
 */
export function buildBand(get: Get, spec: BandRowsSpec): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const rows = spec.porteurs
    ? spec.porteurs.flatMap((p) => { const row = rangeeDuPorteur(p, spec.difficulty, cat); return row ? [surfaceRow(get, row.id, row, spec)] : []; })
    : (spec.rows ?? []).flatMap((r) => rowSurfacee(get, r, spec.id, spec) ?? []);
  return bandStep(spec, rows);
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
  /** CHARGE de l'applier `imparfaiteAIgnorer` : l'Imparfaite qui se tire si elle est subie. ADE II 04 l.450 */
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
export function openChoice(get: Get, set: Set, spec: ChoiceSpec & { title: string; purpose: PendingCascade['purpose'] }): void {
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
interface MonoBase extends Pick<CascadeStep, 'annulable' | 'decideur' | 'aLaMain' | 'enDefense' | 'autrePartie' | 'vsGroups' | 'vsStatus' | 'etat'> {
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
   *  l'exige (`withDerivedStake`, `combat/triggeredTest.ts`). */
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
    /** `teste` : la Puissance d'une armée, qu'aucun sujet de donnée ne nomme, à sa valeur POSÉE (ADE II 08 l.120). */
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

/** Le nom d'un porteur MONDE, que rien d'autre ne porte faute de fiche : un navire, une armée, l'équipage (`CascadeStep.porteurDuMonde`). */
type PorteurDuMonde = string;

/** LIGNE d'un porteur MONDE (`MonoSpec.monde`) : la valeur est POSÉE, il n'existe aucun acteur dont la
 *  dériver ; elle nomme son `test` (#4848). Sans acteur, la décomposition est exacte par construction (`engine/skills.ts`
 *  `testValueSplit`) : ni `valeurEtrangere` à déclarer, ni Soutien à fondre. */
type LigneMonde = Omit<Extract<BandLigne, { valeur: number }>, 'valeurEtrangere' | 'soutien'> & { test: SujetDuJet };

/**
 * CONSTRUCTEUR d'étape MONO (#1262) — un porteur, un jet, UNE fenêtre : la possession est posée ICI
 * (`actorId` du jeteur, ou `worldOwner` pour le porteur MONDE — le Test d'un navire, MDG 12 l.60),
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
  const parts = spec.montee
    ?? rollStep({ ...(spec.ligne ?? {}), test: { ...sujet, ...contexteDuJet({ ...spec, contexte, menace }) }, actor, difficulty: spec.difficulty } as RollLineSpec, cat);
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
    ...contexteDuJet({ ...spec, contexte, menace }),
    ...(sujet && 'competenceAdverse' in sujet ? { competenceAdverse: sujet.competenceAdverse, vsStatus: sujet.vsStatus } : {}),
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

/** Le libellé de la ligne de jet d'un Test : ce qu'il teste, Compétence, Caractéristique ou Puissance (ADE II 08 l.120). */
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

/** DÉCLARATION d'une étape à TABLE : quel tirage, pour qui. La DÉCLARATION du tirage (`table`) est
 *  celle des tables posées (`tableStepDef`, `cascade.ts`) — modificateur, plancher, dé imposé compris. */
export interface TableSpec {
  id: string;
  kind: GenreDeCascade;
  label: PlayerText;
  icon?: IconId;
  /** PORTEUR du tirage : l'arbitre route la fenêtre à son siège (un d100 subi a son sujet). Absent
   *  UNIQUEMENT sur une table de MONDE (`worldOwner`), où aucun personnage n'est concerné. */
  actorId?: string;
  /** Tirage de MONDE (#1426) — Météo d'étape, événement de bord, cargaison disponible : la table
   *  n'appartient à AUCUN personnage. L'arbitre route sa fenêtre au sentinel `WORLD_STEP_OWNER`
   *  (siège MJ s'il existe, hôte sinon), exactement comme un `worldStep`. EXCLUSIF avec `actorId` :
   *  une table a un sujet, ou elle est au monde — jamais les deux, jamais aucun des deux. */
  worldOwner?: boolean;
  table: CascadeTableDecl;
  /** ENJEU du tirage (#1117) ; il redescend à la ligne jouée (`stakeAtTableRow`, `cascade.ts`). */
  stake: StakeRef;
  /** VOIES offertes APRÈS le dé (#1426) — une étape porte une table ET un choix quand la décision se
   *  prend DEVANT le tirage qui la motive : la sévérité d'une Blessure critique se tire dans la
   *  fenêtre où le porteur choisit Dévier ou Subir. `stepInteraction` est une chaîne de PRIORITÉ :
   *  l'étape se présente en `'table'` tant que le dé n'est pas tombé, puis en `'choix'`. UNE fenêtre,
   *  jamais deux corps successifs. Même murage du texte joueur que `ChoiceSpec.options`. */
  options?: readonly { key: string; label: PlayerText; detail?: string }[];
  /** Clé retenue d'office par une résolution IMMÉDIATE — l'une des `options`. */
  defaultChoice?: string;
  /** CHARGE de l'applier « déviation » (`combat/`) quand elle est connue AU MINT (aucune table à
   *  tirer : variante Aux Armes, chemins auto-contenus). Avec une table, c'est le PLI post-dé
   *  (table `plis`) qui la pose — le Critique n'existe qu'après le tirage. */
  deviation?: PendingDeviation;
  /** CHARGE de l'applier « sévérité du Critique » (`combat/`) : de quel coup le d100 posé décide.
   *  Recopiée telle quelle — une charge n'est pas une forme : elle ne rend rien et ne change pas
   *  l'interaction de l'étape, elle est ce que l'applier LIT quand le dé est posé. */
  critSeverity?: PendingCritSeverity;
  /** CHARGE de l'applier « Imparfaite/Colère » (`combat/`) : sévérité, domaine, relance en cours. */
  incantationImparfaite?: PendingMiscastStep;
  /** CHARGE des appliers de MUTATION (`corruptionFlow`) : le porteur, l'alignement de la source, la
   *  nature déjà tirée et la table en cours — ce que l'applier LIT pour chaîner le tirage suivant. */
  mutation?: PendingMutationStep;
  /** CHARGE d'une étape de la grappe de dés d'une CASSE D'ARME (#1508 T3b-4) : la table des Incidents
   *  par Salve (`AA 10 l.270-277`) est une étape de cette grappe — même charge que ses dés en seuil. */
  casse?: PendingCasseDArme;
  meta?: CascadeStepMeta;
}

function possessionDeLEtapeATable({ actorId, worldOwner }: TableSpec): Pick<CascadeStep, 'actorId' | 'worldOwner'> {
  return worldOwner ? { worldOwner: true } : { actorId };
}

/**
 * CONSTRUCTEUR d'étape à TABLE À POSER (#1262) — le dé n'est PAS tombé : l'étape est l'interaction
 * `'table'` (`stepInteraction`), et c'est la fenêtre qui le jette (ou le pose, option « Dés fixés »).
 *
 * DEUX entrées séparées, jamais un drapeau : une table à poser et une table résolue n'ont ni les
 * mêmes champs (`result`, enjeu redescendu à la ligne jouée) ni le même cycle. Un booléen les
 * confondrait, et « résolue » sans résultat serait exprimable.
 */
export function tableStep(spec: TableSpec): BuiltCascadeStep | undefined {
  if (spec.table.result != null) {
    refusePorte(`table « ${spec.id} » (${spec.kind}) : un résultat est DÉJÀ posé sur une table à POSER `
      + '— le dé serait re-jeté par la fenêtre. Aucun tirage ouvert.');
    return undefined;
  }
  const defaut = spec.defaultChoice != null && (spec.options ?? []).some((o) => o.key === spec.defaultChoice) ? spec.defaultChoice : undefined;
  if (spec.defaultChoice != null && defaut == null) {
    refusePorte(`table « ${spec.id} » (${spec.kind}) : `
      + `\`defaultChoice\` « ${spec.defaultChoice} » hors de ses options — écarté ; une résolution immédiate s'arrête sur ce choix.`);
  }
  if (spec.options && !spec.options.length) {
    refusePorte(`table « ${spec.id} » (${spec.kind}) : \`options\` VIDE — la fenêtre serait une impasse après le dé. Aucun tirage ouvert.`);
    return undefined;
  }
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...possessionDeLEtapeATable(spec),
    table: spec.table,
    stake: spec.stake,
    ...(spec.options ? { options: spec.options.map((o) => ({ ...o })) } : {}),
    ...(defaut != null ? { defaultChoice: defaut } : {}),
    ...(spec.deviation ? { deviation: spec.deviation } : {}),
    ...(spec.critSeverity ? { critSeverity: spec.critSeverity } : {}),
    ...(spec.incantationImparfaite ? { incantationImparfaite: spec.incantationImparfaite } : {}),
    ...(spec.mutation ? { mutation: spec.mutation } : {}),
    ...(spec.casse ? { casse: spec.casse } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `tableStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** L'étape à table `spec` dont le dé est tombé d'avance : `result`, qu'elle rapporte. ISS 12 l.33-35 */
export function tableStepDone(spec: TableSpec, result: CascadeTableResult, cat: Catalogue): BuiltCascadeStep | undefined {
  const step = tableStep(spec);
  // eslint-disable-next-line murs/marques -- #1262 : porte `tableStepDone` du seam — l'étape posée par `tableStepPosee` sort mintée par cette porte.
  return step && tableStepPosee(step, spec.table, result, cat) as BuiltCascadeStep;
}

/** Le genre de l'étape de GARDE « deux jets, en garder un » (`gardeDeDeuxJets`). MSRC 17 l.307 */
export const DEUX_JETS = 'deuxJets';

/** Les deux jets d'une garde à table, tirés au montage par la porte. */
export type DeuxJets = readonly [CascadeTableResult, CascadeTableResult];

/** Les deux jets d'une garde à dé nu, tirés au montage par la porte. CRB 021 l.141 */
export type DeuxDes = readonly [CascadeDeResult, CascadeDeResult];

/** POLITIQUE de garde : le jet que la résolution immédiate retient d'office (`defaultChoice`), par `kind` de l'étape
 *  doublée (table `politiquesDeGarde`) ; sans entrée, `plusHaut`. */
export type PolitiqueDeGarde = (get: Get, etape: TableSpec, jets: DeuxJets) => 0 | 1;

/** La garde que la règle impose, lue sur les seuls dés naturels des deux jets. */
export type GardeImposee = (get: Get, etape: unknown, jets: readonly [{ roll: number }, { roll: number }]) => 0 | 1;

/** La politique par défaut : le dé naturel le plus haut, le premier à égalité. */
export function plusHaut(_get: Get, _etape: unknown, [a, b]: readonly [{ roll: number }, { roll: number }]): 0 | 1 {
  return b.roll > a.roll ? 1 : 0;
}

/** Le dé naturel le plus bas, le premier à égalité. CRB 086 l.304 */
export function plusBas(_get: Get, _etape: unknown, [a, b]: readonly [{ roll: number }, { roll: number }]): 0 | 1 {
  return b.roll < a.roll ? 1 : 0;
}

/**
 * CONSTRUCTEUR de l'étape de GARDE (#6002) : l'étape à table ou à dé nu `etape` est DOUBLÉE. Ses deux jets sont tirés AU
 * MONTAGE par le résolveur unique (`rollTableStep` ou `roulerDe`, RNG des dés de la cascade `battleRng`, celui des pilotes de
 * `cascade.ts`), puis offerts en `choix` à `choisit` ; la politique du `kind` doublé pose le `defaultChoice` (à dé nu :
 * `plusHaut`). `inverse` : le second jet d'une table est le premier, chiffres inversés. `impose` : la garde que la règle impose au lieu du choix, l'étape née tranchée à son jet (`chosen`). L'applicateur
 * (`TABLES.appliers`) insère l'étape doublée déjà tirée au jet gardé. Un `forcedRoll` déjà présent au montage : pas de
 * garde, l'étape doublée telle quelle. MSRC 17 l.307 ; CRB 021 l.141 ; CRB 086 l.304 ; ADE II 04 l.248
 */
export function gardeDeDeuxJets(get: Get, etape: TableSpec | DieStepSpec, choisit: string, { impose, inverse = false }: { impose?: GardeImposee; inverse?: boolean } = {}): BuiltCascadeStep | undefined {
  if ('spec' in etape) {
    const pose = dieStep(etape);
    if (!pose?.de || etape.forcedRoll != null) return pose;
    const de = pose.de;
    const rng = battleRng();
    const jets: DeuxDes = [roulerDe(de, de.spec, rng), roulerDe(de, de.spec, rng)];
    return etapeDeGarde(etape, choisit, jets.map((j) => t('step.jetDeGarde', { roll: j.roll, ligne: String(j.total) })), (impose ?? plusHaut)(get, etape, jets), { etape, jets }, !!impose);
  }
  if (etape.table.forcedRoll != null) return tableStep(etape);
  const premier = tirageDeTable(etape.table, get);
  const jets: DeuxJets = [premier, tirageDeTable(inverse ? { ...etape.table, forcedRoll: reverseRoll(premier.roll) } : etape.table, get)];
  const garde = (impose ?? tablesPosees().politiquesDeGarde[etape.kind] ?? plusHaut)(get, etape, jets);
  const options = jets.map((j) => t('step.jetDeGarde', { roll: j.roll, ligne: j.lines[0] ?? j.id }));
  return etapeDeGarde(etape, choisit, options, garde, { etape, jets }, !!impose);
}

/** L'étape de CHOIX d'une garde : les deux jets en options, `garde` par défaut, ou née tranchée quand la règle
 *  l'impose (`imposee`), la charge pour l'applicateur. */
function etapeDeGarde(
  etape: TableSpec | DieStepSpec, choisit: string, options: readonly PlayerText[], garde: 0 | 1, deuxJets: PendingDeuxJets, imposee: boolean,
): BuiltCascadeStep | undefined {
  const choix = choiceStep({
    id: `${etape.id}-${DEUX_JETS}`,
    kind: DEUX_JETS,
    label: stepDetail(etape.label, t('step.deuxJets')),
    ...(etape.icon ? { icon: etape.icon } : {}),
    actorId: choisit,
    options: options.map((label, i) => ({ key: String(i), label })),
    defaultChoice: String(garde),
    deuxJets,
    ...(etape.meta?.differeLaSuite ? { meta: { differeLaSuite: true } } : {}),
  });
  // eslint-disable-next-line murs/marques -- #6968 : porte de garde du seam — la garde imposée naît tranchée (patron `monoStep` `issues`).
  return imposee && choix ? ({ ...choix, chosen: String(garde) } as BuiltCascadeStep) : choix;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DEUX_JETS] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Trace les deux jets, le gardé et l'écarté, puis insère l'étape doublée DÉJÀ tirée au jet gardé, posée par le site
     *  unique de pose (`tableStepResolved`, pli post-dé compris), avec la suite qu'elle fait attendre (`differeLaSuite`). MSRC 17 l.307 */
    [DEUX_JETS]: (get, _set, step, porteur) => {
      const charge = step.deuxJets;
      const gardeAt = Number(step.chosen);
      if (!charge?.jets[gardeAt]) return;
      const nom = porteur ? nomDe(porteur) : null;
      const applique = charge.jets.map((j, i): EntreeDuJournal => ({
        sorte: 'de', nom, libelle: stepDetail(charge.etape.label, t(i === gardeAt ? 'step.jetGarde' : 'step.jetEcarte')), roll: j.roll, total: 'die' in j ? j.die : j.total,
      }));
      let suivante: BuiltCascadeStep | undefined;
      if (gardeADe(charge)) suivante = deGarde(charge.etape, charge.jets[gardeAt]);
      else {
        const pose = tableStep(charge.etape);
        // eslint-disable-next-line murs/marques -- #6968 : porte de garde du seam — l'étape mintée par `tableStep` reçoit le jet gardé tiré par la porte.
        suivante = pose && (tableStepResolved(pose, charge.etape.table, charge.jets[gardeAt], get) as BuiltCascadeStep);
      }
      if (!suivante) return { applique };
      const suite = step.meta?.apresSuite;
      if (!suivante.meta?.differeLaSuite || !suite) return { applique, insert: [suivante] };
      // eslint-disable-next-line murs/marques -- #1508 : porte de garde du seam — l'étape doublée reçoit la suite qu'elle fait attendre.
      return { applique, insert: [{ ...suivante, meta: { ...suivante.meta, apresSuite: suite } } as BuiltCascadeStep], suite: [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;

/** La garde `charge` double-t-elle une étape à dé nu. */
const gardeADe = (charge: PendingDeuxJets): charge is Extract<PendingDeuxJets, { jets: DeuxDes }> => 'spec' in charge.etape;

/** L'étape à dé nu `etape` DÉJÀ tirée au jet gardé `garde` : la déclaration de `dieStep`, son résultat posé. CRB 021 l.141 */
function deGarde(etape: DieStepSpec, garde: CascadeDeResult): BuiltCascadeStep | undefined {
  const pose = dieStep(etape);
  // eslint-disable-next-line murs/marques -- #6968 : porte de garde du seam — l'étape mintée par `dieStep` reçoit le jet gardé tiré par la porte.
  return pose?.de ? ({ ...pose, de: { ...pose.de, result: garde } } as BuiltCascadeStep) : undefined;
}

/** Ce qui est vrai de TOUTE étape d'AFFICHAGE : une conséquence DÉJÀ arrivée, donnée à LIRE. Zéro dé,
 *  zéro décision — l'étape est l'interaction `'affichage'` (`stepInteraction`), acquittée par « Continuer ». */
interface DisplayBase extends Pick<CascadeStep, 'annulable' | 'decideur' | 'aLaMain' | 'lot'> {
  id: string;
  kind: GenreDeCascade;
  label: PlayerText;
  icon?: IconId;
  /** Ce qui vient d'arriver, en lignes déjà écrites (`RecapLine[]`), rendues par le renderer partagé. */
  outcome?: RecapLine[];
  /** Les faits appliqués dont `outcome` est la lecture (#4574). */
  faits?: FaitApplique[];
  /** CHARGE de l'applier « reprise de fuite » (`combat/`) : qui fuit, devant qui, et combien de
   *  rangs de Brisé attendent la fin du coup gratuit (LDB 15 l.68). */
  fuite?: NonNullable<CascadeStep['fuite']>;
  meta?: CascadeStepMeta;
  /** L'étape attend ce qu'un réglage engage (`CascadeStep.aEngager`). */
  aEngager?: true;
}

/**
 * DÉCLARATION d'une étape d'AFFICHAGE — deux possessions EXCLUSIVES, et le compilateur tient l'exclusion :
 *  - `actorId` : le CONCERNÉ (l'arbitre route la fenêtre à son siège — la conséquence est la SIENNE) ;
 *  - `worldOwner` : aucun personnage n'est concerné (la vérification d'un péril de la route, le d100
 *    du monde) — même sentinel que `worldStep` et `monoStep` (porteur `monde`) : l'arbitre
 *    route au siège du monde (`WORLD_STEP_OWNER`, `sieges.seatOwns`). Sans cette
 *    entrée, une étape sans concerné devait mentir en nommant un porteur, ou rester hors de la porte.
 */
export type DisplaySpec = DisplayBase & (
  | { actorId: string; worldOwner?: never }
  | { worldOwner: true; actorId?: never }
);

/**
 * CONSTRUCTEUR d'étape d'AFFICHAGE (#1262) — la forme la plus pauvre de la porte, et c'est le point :
 * `reveal`, `table`, `options`, `target` n'y sont PAS déclarables. Une conséquence sans dé rendue par
 * `revealToStep` prendrait la forme d'une RÉVÉLATION — rangée `TableRollLine` et dé à l'appui — et
 * annoncerait un tirage qui n'a pas eu lieu (une lame arrachée des mains, une fuite qui reprend) ; en
 * plus, ce mint DÉRIVE `id` et `kind` de la `RevealEntry`, ce que les appliers déclarés par `kind`
 * ne survivraient pas.
 *
 * Rien à refuser ici : une étape d'affichage est prête (`stepReady`) dès que rien ne lui reste à engager
 * (`aEngager`).
 */
export function displayStep(spec: DisplaySpec): BuiltCascadeStep {
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.worldOwner ? { worldOwner: true } : { actorId: spec.actorId }),
    ...(spec.outcome ? { outcome: spec.outcome } : {}),
    ...(spec.faits ? { faits: spec.faits } : {}),
    ...(spec.fuite ? { fuite: spec.fuite } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
    ...(spec.annulable ? { annulable: spec.annulable } : {}),
    ...(spec.decideur ? { decideur: spec.decideur } : {}),
    ...(spec.aLaMain ? { aLaMain: spec.aLaMain } : {}),
    ...(spec.aEngager ? { aEngager: true } : {}),
    ...(spec.lot ? { lot: spec.lot } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `displayStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** CONSTRUCTEUR d'étape de COUTURE : du monde, rien à lire, tirer ni choisir ; son applier insère la suite de la séquence,
 *  et une étape qu'il ouvre peut prendre la main avant la suivante. MyEdO/game#7557 */
export function coutureStep(spec: Pick<DisplayBase, 'id' | 'kind' | 'label' | 'icon' | 'meta'>): BuiltCascadeStep {
  return { ...displayStep({ ...spec, worldOwner: true }), couture: true };
}

/** DÉCLARATION d'un dé à SEUIL en ÉTAPE (#1426) — le nombre visé, ce qui se joue, son possesseur. */
interface WorldStepBase {
  id: string;
  kind: GenreDEtape;
  label: PlayerText;
  icon?: IconId;
  /** Le NOMBRE VISÉ du pourcentage (`dé ≤ cible`). Aucune Difficulté ne s'y applique : ce n'est pas un Test. */
  cible: number;
  /** Ce que la rangée DIT selon l'issue (#2389) — exigé par `LectureDuDe`. */
  verdict: SeuilVerdict;
  /** Intitulé rendu en position de « compétence » sur la rangée. Défaut : le libellé de la situation. */
  rollLabel?: string;
  stake?: StakeRef;
  meta?: CascadeStepMeta;
  sceneDeLEtape?: CascadeStep['sceneDeLEtape'];
}

/** Possession EXCLUSIVE, patron de `DisplaySpec` : `actorId` le CONCERNÉ, routé et tranché d'office comme toute étape de
 *  porteur (`cascade.poserLeCurseur`) ; `worldOwner` aucun personnage concerné (`WORLD_STEP_OWNER`). */
export type WorldStepSpec = WorldStepBase & (
  | { actorId: string; worldOwner?: never }
  | { worldOwner: true; actorId?: never }
);

/**
 * CONSTRUCTEUR d'un dé de MONDE (#1426) — la JUMELLE DÉCLARATIVE d'`openWorldTest` : même étape, même
 * évaluation `'seuil'`, la possession déclarée par la spec (`WorldStepSpec`) ; `openWorldTest`
 * l'OUVRE seule, `worldStep` la rend à un flux qui compose SA séquence (périls d'auteur d'une route,
 * Exposition hydrique d'une étape). Sans elle, un flux qui veut N dés de monde dans une même cascade
 * n'avait que le littéral monté à la main — la porte le refuse par le type (`BuiltCascadeStep`).
 *
 * Aucune Difficulté n'entre ici : un pourcentage d'auteur n'en a pas, et `evaluation:'seuil'` interdit
 * qu'on lui en fabrique une (ni bande, ni DR, ni écrêtage — cf. `CascadeStep.evaluation`).
 */
export function worldStep(spec: WorldStepSpec): BuiltCascadeStep {
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.worldOwner ? { worldOwner: true } : { actorId: spec.actorId }),
    rollLabel: spec.rollLabel ?? spec.label,
    base: spec.cible,
    target: spec.cible,
    evaluation: 'seuil',
    verdict: spec.verdict,
    result: null,
    ...(spec.stake ? { stake: spec.stake } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
    ...(spec.sceneDeLEtape ? { sceneDeLEtape: spec.sceneDeLEtape } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `worldStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/**
 * DÉCLARATION d'un DÉ NU en ÉTAPE (#1508) — quels dés, ce qu'ils décident, pour qui. Le PENDANT du
 * `tableStep` pour les tirages dont le TOTAL est la conséquence (hauteur d'une chute, unités d'une
 * amputation, magnitude d'un effet, distance d'une dispersion) : ni table à lire, ni cible à battre.
 */
export interface DieStepSpec {
  id: string;
  kind: GenreDeCascade;
  label: PlayerText;
  icon?: IconId;
  /** Les DÉS — REQUIS : un dé nu n'a aucune table où les prendre, et sans dés il serait une étape
   *  prête d'office, validée sans qu'aucun dé ne tombe. */
  spec: DiceSpec;
  /** PORTEUR du dé : l'arbitre route la fenêtre à son siège. Absent UNIQUEMENT sur un dé de MONDE
   *  (`worldOwner`), où aucun personnage n'est concerné — même exclusion que `TableSpec`. */
  actorId?: string;
  worldOwner?: boolean;
  /** Un moment PARTAGÉ : le dé d'un porteur qu'aucun siège ne tient, montré à tous (owner `'*'`). */
  groupOwner?: true;
  mod?: number;
  /** Dé IMPOSÉ par le producteur (injection d'un résolveur moteur) — le tirage n'en est pas moins
   *  posé par la porte : l'étape naît NON RÉSOLUE, la fenêtre la joue. */
  forcedRoll?: number;
  /** Unité du total, pour la rangée qui le montre (« m », « jours »). */
  unite?: string;
  /** LECTURE EN SEUIL du tirage (#1508, `seuilAtteint`) : l'Indice contre lequel le total se lit.
   *  Déclaré à l'étape — c'est lui que la rangée MONTRE (« 1d10 : 8 ≥ Protection (6+) »). */
  seuil?: SeuilDeSauvegarde;
  /** LECTURE DÉ PAR DÉ d'un lot (`CascadeDeDecl.chacunSous`). MDG 14 l.187-202 */
  chacunSous?: number;
  /** Tirage que seul le siège MJ lit (`CascadeDeTirage.auMJ`). MyEdO/game#7472 */
  auMJ?: true;
  /** CHARGE de l'étape de sauvegarde (#1508) : les seuils restants + la suite du coup suspendu, que
   *  l'applier ré-entre : la donnée vit SUR l'étape. */
  wardSave?: PendingWardSave;
  /** CHARGE de l'étape d'absorption : l'objet qui retranche le dé, et la suite du coup suspendu. ADE II 04 l.481 */
  absorption?: PendingAbsorption;
  /** CHARGE d'une étape de la grappe de dés d'une CASSE D'ARME (#1508 T3b-4) : les dés déjà tombés +
   *  le point d'application qui les consommera (`applyOups`/`applyBladeTrap`). */
  casse?: PendingCasseDArme;
  stake?: StakeRef;
  meta?: CascadeStepMeta;
}

/**
 * CONSTRUCTEUR d'étape à DÉ NU (#1508) — CALQUE de `tableStep` : le dé n'est PAS tombé, l'étape est
 * l'interaction `'de'` (`cascade.stepInteraction`), et c'est la fenêtre qui le jette (ou le pose,
 * option « Dés fixés », gate `netOwnership.canFixDie`).
 *
 * LES DÉS sont le garde-fou, comme la cible l'est pour un mono : une déclaration à `n`/`sides` non
 * positifs ne tire rien, et l'étape serait « prête » d'office — la porte la REFUSE (DEV : throw ;
 * PROD : journalisée, aucun tirage ouvert) plutôt que d'ouvrir une fenêtre sans dé.
 */
export function dieStep(spec: DieStepSpec): BuiltCascadeStep | undefined {
  if (!(spec.spec.n > 0) || !(spec.spec.sides > 0)) {
    refusePorte(`dé « ${spec.id} » (${spec.kind}) : dés non tirables (${spec.spec.n}d${spec.spec.sides}) `
      + '— l\'étape serait un pur affichage, validé sans qu\'aucun dé ne tombe. Aucun tirage ouvert.');
    return undefined;
  }
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.worldOwner ? { worldOwner: true } : { actorId: spec.actorId }),
    ...(spec.groupOwner ? { groupOwner: true } : {}),
    de: {
      spec: { ...spec.spec }, // #2097
      ...(spec.mod != null ? { mod: spec.mod } : {}),
      ...(spec.forcedRoll != null ? { forcedRoll: spec.forcedRoll } : {}),
      ...(spec.unite ? { unite: spec.unite } : {}),
      ...(spec.seuil ? { seuil: spec.seuil } : {}),
      ...(spec.chacunSous !== undefined ? { chacunSous: spec.chacunSous } : {}),
      ...(spec.auMJ ? { auMJ: spec.auMJ } : {}),
    },
    ...(spec.wardSave ? { wardSave: spec.wardSave } : {}),
    ...(spec.absorption ? { absorption: spec.absorption } : {}),
    ...(spec.casse ? { casse: spec.casse } : {}),
    ...(spec.stake ? { stake: spec.stake } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `dieStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** Le total du dé du monde `spec` tombé en silence, sans étape ; `undefined` quand le siège MJ doit le voir (`tirageVisible`). MyEdO/game#7472 */
export const deEnSilence = (get: Get, spec: DiceSpec): number | undefined => (tirageVisible(get()) ? undefined : rollDice(spec, battleRng()));

/**
 * APPEND d'une étape à DÉ NU dans la séquence en cours (#1508) — patron de `pushReveal` : une
 * conséquence à dé s'AJOUTE à la cascade qui la produit (doctrine du slot, `cascade.pushStep`), jamais
 * dans une fenêtre neuve.
 *
 * Le COMPTEUR MONOTONE de la séquence (`PendingCascade.seq`) est versé dans l'id : c'est lui qui rend
 * l'étape UNIQUE, et c'est donc cet id qui sert d'identité à une grappe de dés
 * (`noyau/effets/ops.groupeDe`). Un compteur, jamais la longueur du tableau : celle-ci recule à
 * chaque troncature, et re-servirait l'id d'une étape survivante.
 */
export function pushDie(set: Set, spec: DieStepSpec, purpose: PendingCascade['purpose'] | ((s: Jeu) => PendingCascade['purpose'])): void {
  pushStep(set, (index) => dieStep({ ...spec, id: `${spec.id}-${index}` }), purpose);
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

/** DÉCLARATION d'une étape d'incantation : le lancement qu'elle joue (`CascadeStepMeta.incantation`), son lanceur, les candidats de son
 *  Test de groupe (`candidatsDuTest`, #6561) ; `groupOwner`, le Sort d'un ennemi, un moment partagé (owner `'*'`). */
export interface IncantationSpec extends Pick<DisplayBase, 'id' | 'label' | 'icon'>, Pick<CascadeStep, 'candidats'> {
  actorId: string;
  incantation: IncantationDue;
  groupOwner?: true;
}

/** CONSTRUCTEUR d'étape d'incantation : son jet vit sous sa charge (`etapeDIncantation.ts`), jamais dans l'étape. */
export function incantationStep(spec: IncantationSpec): BuiltCascadeStep {
  return {
    ...displayStep({ id: spec.id, kind: 'incantation', label: spec.label, icon: spec.icon, actorId: spec.actorId, meta: { incantation: spec.incantation } }),
    ...(spec.groupOwner ? { groupOwner: true } : {}),
    ...champsDuJeuDeGroupe(spec),
  };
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
 * L'entretien (`purpose: 'upkeep'`) d'un jeu qui le joue d'office (`ReglageDuTour.entretienDOffice`) se résout sur place, quel que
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
  title: string;
  icon?: IconId;
  purpose: PendingCascade['purpose'];
  steps: readonly BuiltCascadeStep[];
  borne?: 'turnBoundary' | 'roundBoundary' | { combatEndBoundary: IssueDuGroupe }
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
  const dOffice = sequence.purpose === 'upkeep' && !!get().reglageDuTour?.entretienDOffice;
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
