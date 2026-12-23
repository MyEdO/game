/**
 * Maladies et infections — Livre de base, « Maladies et infections » (20-Maladies et infections.md).
 * Le cycle reçoit ses valeurs de Test de l'appelant. Les conséquences `onFail` passent par
 * `restFlow` et `applyOps`. Le collecteur passif lit les symptômes dans `passifsDeMaladie`.
 *
 * Cycle de vie (l.10-24) : Contraction (Test raté) → Incubation → symptômes ACTIFS → Durée → résolution
 * (capacité `endTest` : Test de fin, sinon guérison naturelle). Incubation/durée RAW en jours, heures OU
 * minutes (`DiseaseTime`), décomptées en MINUTES écoulées (`tickDisease`) ; les Tests de cycle RAW
 * « par jour » (symptômes/gangrène) restent cadencés à la JOURNÉE pleine.
 *
 * SYMPTÔMES = DONNÉE (`symptoms.json`, éditable au Codex), pas un enum. La mécanique vit sur le symptôme
 * en 3 canaux (comme un trait/qualité) — ce module ne fait que les LIRE :
 *  - `passive`/`passiveBySeverity` (GameOp) : pénalités continues (fièvre −10, convulsions −10/−20) ET
 *    États PORTÉS (op `condition` — Fièvre (Grave) → Inconscient l.170, Malaise → Exténué l.188)
 *    → collectées par `diseasePassiveOps` → `passiveMods` (kind 'maladie') ;
 *    les `condition` y sont MATÉRIALISÉES sur le porteur par `syncDerivedConditions` (engine/conditions).
 *  - `onTick` : cycle quotidien — soit une ÉPREUVE (`test`, le nœud `test` du Flow : jet + conséquence
 *    de la branche `echec`), DIFFÉRÉE en cascade influençable (`maladie-test-quotidien`) ; soit une conséquence
 *    CERTAINE (`ops`), appliquée sans jet.
 *  - `capabilities` (drapeaux irréductibles lus par la machinerie de CYCLE ci-dessous) : `blocksHealing`
 *    (Blessé), `contagious` (Toux),
 *    `nausea` (combat), `endTest` (Persistant).
 */
import type { Id } from '../data/schemas/grammaire/ref';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import { findTableEntry } from './tables';
import {
  Combatant,
  Difficulty,
  UpkeepDeferTest,
  HitLocation,
  effectRef,
  type DiseaseExposure,
  type EffectSource,
  type LigneDeSource,
  type ModLine,
  type ModificateursDuTest,
  type TestIds,
  type ActiveEffect,
  type TransmetteurDeMaladie,
} from './types';
import type { Duration } from './duration';
import { RNG, roll, rollDice, formatDice } from './dice';
import { MINUTES_PER_DAY, dureeEnJours, minutesParSemaine } from './clock';
import { evalCondition, flattenFlow, isEffectOp, spellOps, type Condition, type FlowTestNode } from './flowCore';
import type { IssueDeTest } from './issueDeTest';
import { localisationDeLaZone } from './localisations';
import { buildActorView } from './actorView';
import { entreeDeFait, sourceDuLot, type Applique, type IssueDeMaladie, type OpAppliquee } from './faits';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { getTestPolicy } from './testPolicy';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { GameOp, RaisonSansObjet } from './ops';
import type { PsychTrait } from './psychology';
import { traitOctroye } from './psych/opsPsy';
import { t, type MsgKey } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { causeDuDecesDe, fateSaveOrDie } from './fortune';
import { loseWounds, poserLEtat } from './conditions';
import { campOf } from './relations';
import { groupMatch } from './groups';
import { suspendSource, effetsAgissants } from './suspension';
import {
  activeSymptoms,
  diseasePassiveOps,
  maladieDeclaree,
  severiteDuSymptome,
  severiteEffective,
  srcSymptome,
  symptomSuppressed,
  type OrigineDeSymptome,
  type SymptomeActif,
} from './passifsDeMaladie';
import type { DiseaseSymptom, DiseaseTime, DureeDeMaladie } from '../data/schemas/defs/maladies';
import type { SymptomCapabilities } from '../data/schemas/defs/symptoms';
import { estOpDuCycleCertain, type OpDuCycleCertain } from './opsDuCycleCertain';
import type { SujetContextualise } from './skills';
import { infectionsDePlaie, plaiesOuvertesActives } from './plaiesOuvertes';
import { nomDe } from './nom';
import type { EntreeDuJournal, SourceDuFait } from './journal';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';

export {
  activeSymptoms,
  attenuationEchelons,
  diseasePassiveOps,
  maladieDeclaree,
  severiteEffective,
  symptomSuppressed,
} from './passifsDeMaladie';

const diseaseLabel = (id: string, cat: Catalogue): PlayerText => refLabel('maladies', { id }, undefined, cat);
const symptomLabel = (id: string, cat: Catalogue): PlayerText => refLabel('symptoms', { id }, undefined, cat);

/** Unité d'un temps de maladie (incubation/durée). La base de calcul/stockage reste la MINUTE (`clock.ts`). */
const UNITES_DE_DUREE = {
  weeks: { label: 'dz.unitWeeks' },
  days: { minutes: MINUTES_PER_DAY, label: 'dz.unitDays' },
  hours: { minutes: 60, label: 'dz.unitHours' },
  minutes: { minutes: 1, label: 'dz.unitMinutes' },
} as const satisfies Record<DiseaseTime['unit'], { minutes?: number; label: MsgKey }>;

/** Tire un `DiseaseTime` → MINUTES (jet × facteur d'unité). PUR (RNG injecté). */
export function rollDiseaseTime(time: DiseaseTime, rng: RNG, cat: Catalogue = catalogueDuProcessus()): number {
  return dureeEnMinutes(time, rollDice(time.dice, rng), cat);
}

function dureeEnMinutes(time: DiseaseTime, resultat: number, cat: Catalogue): number {
  const minutes = time.unit === 'weeks' ? minutesParSemaine(cat) : UNITES_DE_DUREE[time.unit].minutes;
  return resultat * minutes;
}
/** Écriture d'affichage : « 1d10 heures », « 3d10+10 jours », « 2 heures » (valeur fixe), « jusqu’au traitement ». */
export function formatDiseaseTime(time: DureeDeMaladie): string {
  if (time === 'jusquAuTraitement') return t('dz.jusquAuTraitement');
  const label = t(UNITES_DE_DUREE[time.unit].label);
  const fixed = time.dice.n === 0 || time.dice.sides === 0; // pas de dé → valeur fixe (le seul `plus`)
  return `${fixed ? String(time.dice.plus ?? 0) : formatDice(time.dice)} ${label}`;
}

/** Instance de maladie portée par un personnage. */
export interface Disease {
  /** id de la maladie (`maladies.json`) — ≠ libellé (résolu à l'affichage via `diseaseLabel`). #598 */
  id: string;
  /** `deLaLocalisation` : posé quand la Localisation tombe (`localiserLaMaladie`), levé avec elle. LDB 20 l.176
   *  `incise` : le symptôme a cessé sous l'incision, jusqu'à l'échec de son Test quotidien. CRB 039 l.153 */
  symptoms: (DiseaseSymptom & { deLaLocalisation?: true; incise?: true })[];
  /** `sequelle` : guérie, elle garde ses seuls symptômes `jusquALaPerte`, sans Durée. LDB 20 l.176 */
  phase: 'incubation' | 'active' | 'sequelle';
  /** La créature qui l'a transmise (`DiseaseExposure.transmetteur`). MSRC 04 l.227 */
  transmetteur?: TransmetteurDeMaladie;
  /** MINUTES restantes dans la phase courante (incubation, puis durée active). Base = la minute
   *  (`clock.ts`) → une incubation/durée sous-journalière (heures/minutes) est décomptée fidèlement. */
  minutesLeft: number;
  /** Durée active EN MINUTES (mémorisée pendant l'incubation pour la basculer une fois l'incubation finie). */
  durationMinutes: number;
  /** Difficulté du Test de fin de Durée (`difficulteDePersistance`). */
  persistDifficulty?: Difficulty;
  /** Échecs cumulés du Test de `perteLocalisee`. LDB 20 l.176 ; CRB 039 l.181 */
  echecsDePerte?: number;
  /** Bénédiction de Convalescence reçue (LDB 41 : « une fois par maladie et par personne » — le champ
   *  vit sur l'instance de Disease, qui appartient à un seul Combatant). */
  convalescenceBlessed?: boolean;
  /** Cascade de nuit : le Test « persistant » de fin de durée est DIFFÉRÉ (étape influençable) ; la
   *  maladie reste en attente de résolution jusqu'à la validation de l'étape (`applyDiseasePersist`). */
  endTestPending?: boolean;
  /** Rang de la dernière phase de `suite` (`maladies.json`) atteinte, absent pendant la première. Lustria 79 l.17-19 */
  etape?: number;
  /** Jours pleins écoulés en PHASE ACTIVE — cadence les cycles `onTick.afterDays`/`once` (Vers de carie
   *  J+7, Vers du Reik éclatement au 7ᵉ jour, MSRC 16). Incrémenté à chaque journée pleine active. */
  activeDaysElapsed?: number;
  /** Minutes actives du jour en cours pour les porteurs sans fiche. EDOC 08 l.122 */
  minutesActivesDuJour?: number;
  /** MINUTES totales écoulées depuis la CONTRACTION (toutes phases) — base de la rampe « −5 par période
   *  complète de 30 jours d'infection » des passifs d'infection (Vers du Reik, MSRC 16 l.138). */
  infectedMinutes?: number;
  /** Localisation de la maladie, tirée à la porte ou imposée par l'instance (`localiserLaMaladie`). MSRC 16 l.140 ;
   *  LDB 20 l.176 ; Lustria 79 l.105 */
  localisation?: HitLocation;
}

/** Régime de bord d'un porteur. MDG 14 l.230-232 */
export interface RegimeDeBord {
  /** Minutes de vivre frais mangé, à décompter de la Durée d'une maladie à `dureeAuFrais` au fil de l'horloge
   *  (`noterLeRepas` les acquiert, `avancerLesMaladies` les consomme). MDG 14 l.232 */
  minutesAuFrais?: number;
  /** Jours sans vivre frais, à terre comme en mer, remis à 0 par un vivre frais mangé (`noterLeRepas`). */
  joursSansVivreFrais: number;
  /** Jours de soupe de chou fermenté mangée depuis le dernier vivre frais ou le dernier Test de scorbut. */
  joursDeSoupe: number;
}

/** Ce que le cycle d'une maladie lit et écrit de son porteur. Précédent : `PorteurDeGroupes` (`groups.ts`). */
export type MaladiesDuPorteur = Pick<Combatant, 'diseases' | 'maladiesSurvecues' | 'protectionsDeMaladie' | 'finsDeSymptome' | 'regimeDeBord'>;

/** Le porteur d'une maladie, nommé par `nomDe` (#4017) : un combattant, ou l'équipage collectif à son id de monde. */
export type PorteurDeMaladies = MaladiesDuPorteur & Pick<Combatant, 'id' | 'label' | 'kind'>;

const indexDesMaladies = memoParIdentite((cat: Catalogue): Record<string, EntreeDuDataset<'maladies'>> => Object.fromEntries(
  collectionDuCatalogue('maladies', cat).map((m) => [m.id, m]),
));

/** Une maladie dont la Durée ne s'écoule pas : elle dure jusqu'à son traitement. MSR 08 l.74 ; LDB 20 l.13 */
export const sansEcheance = (id: string, cat: Catalogue = catalogueDuProcessus()): boolean =>
  entreeDe('maladies', id, cat)?.duration === 'jusquAuTraitement';

export function diseaseDefs(cat: Catalogue = catalogueDuProcessus()): Record<string, EntreeDuDataset<'maladies'>> {
  return indexDesMaladies(cat);
}

const RESISTANCE_DE_CONTRACTION = { skill: { id: 'resistance' }, characteristic: 'endurance' } as const;

/** LDB 20 l.25, l.41, l.51, l.64, l.90 ; LDB 16 l.105 */
export function sujetDeContraction(disease: string, cat: Catalogue = catalogueDuProcessus()): SujetContextualise {
  return { ...(entreeDe('maladies', disease, cat)?.testDeContraction ?? RESISTANCE_DE_CONTRACTION), disease };
}

/** Un Test contre une maladie : ce qu'il teste et sa Difficulté. */
export interface EpreuveDeMaladie { sujet: SujetContextualise; difficulty: Difficulty }

/** L'épreuve que la maladie `id` tire au dé (`epreuveTiree`) ; aucune si elle n'en déclare pas. Lustria 79 l.111-126 */
function epreuveTiree(id: string, rng: RNG, cat: Catalogue): EpreuveDeMaladie | undefined {
  const tirage = entreeDe('maladies', id, cat)?.epreuveTiree;
  if (!tirage) return undefined;
  const { test: { skill, difficulty } } = findTableEntry(tirage.entries, rollDice(tirage.die, rng));
  return { sujet: { skill, disease: id }, difficulty };
}

/** La Difficulté de Contraction que déclare la maladie `id`. LDB 20 l.25 */
export const difficulteDeContraction = (id: string, cat: Catalogue): Difficulty =>
  garanti(entreeDe('maladies', id, cat)?.contractDifficulty, id, 'Difficulté de contraction');

/** Le Test de Contraction de la maladie `id` : tiré au dé, sinon déclaré. LDB 20 l.25 ; Lustria 79 l.111-126 */
export const epreuveDeContraction = (id: string, rng: RNG, cat: Catalogue): EpreuveDeMaladie =>
  epreuveTiree(id, rng, cat) ?? { sujet: sujetDeContraction(id, cat), difficulty: difficulteDeContraction(id, cat) };

/** La difficulté du Test de fin de Durée de la maladie `id` : celle que portent ses symptômes `symptoms` (capacité
 *  `endTest`), sinon celle qu'elle déclare (`endTestDifficulty`). LDB 20 l.200 ; MDG 14 l.220 */
const difficulteDePersistance = (id: string, symptoms: readonly DiseaseSymptom[], cat: Catalogue): Difficulty | undefined =>
  symptoms.find((s) => symptomHasCapability(s.symptomId, 'endTest', cat))?.difficulty ?? entreeDe('maladies', id, cat)?.endTestDifficulty;

/** LDB 20 l.10-14, l.27 */
export function contractDisease(
  id: string,
  rng: RNG,
  opts: { incubation?: number; duration?: number; porteur?: PorteurDeMaladies } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Disease | null {
  const def = entreeDe('maladies', id, cat);
  if (!def) return null;
  const incub = Math.max(0, opts?.incubation != null ? opts.incubation * MINUTES_PER_DAY : rollDiseaseTime(def.incubation, rng, cat));
  const dur = opts?.duration != null ? opts.duration * MINUTES_PER_DAY
    : def.duration === 'jusquAuTraitement' ? 0 : rollDiseaseTime(def.duration, rng, cat);
  return maladieAuxTempsConnus(def, incub, dur, cat, opts?.porteur);
}

/** `porteur` : les symptômes dont la Condition `epargne` lui répond ne se posent pas. LSS 61 l.109 */
function maladieAuxTempsConnus(def: EntreeDuDataset<'maladies'>, incub: number, dur: number, cat: Catalogue, porteur: PorteurDeMaladies | undefined): Disease {
  const symptoms = def.symptoms.flatMap(({ epargne, ...s }) => (epargne && porteur && repond(porteur, epargne, cat) ? [] : [s]));
  const persist = difficulteDePersistance(def.id, symptoms, cat);
  return {
    id: def.id,
    symptoms,
    phase: incub > 0 ? 'incubation' : 'active',
    minutesLeft: incub > 0 ? incub : dur,
    durationMinutes: dur,
    persistDifficulty: persist,
  };
}

/** SPÉCIALISATION du poseur unique (`suspendSource`) pour l'op `suppressSymptom` — Racine de terre,
 *  LDB 72 l.28. */
export function suspendSymptom(c: Combatant, symptomId: string, duration: Duration, label: string, effectId?: string): void {
  suspendSource(c, srcSymptome(symptomId), duration, label, effectId);
}
/** `par`, s'il est connu, est-il du Groupe et porte-t-il le Trait que `transmise` nomme ? MSRC 04 l.227 */
const transmisePar = (transmise: NonNullable<NonNullable<ActiveEffect['diseaseTestMod']>['transmise']>, par: TransmetteurDeMaladie | undefined, cat: Catalogue): boolean =>
  !!par && (!transmise.groupe || groupMatch(transmise.groupe.id, par.groupes, cat)) && (!transmise.trait || par.traits.includes(transmise.trait.id));

/** Ce qui modifie un Test contre la maladie `diseaseName` : bonus d'effet, Infection, résidu, et l'Avantage du survivant
 *  qui ne la porte pas (Test de Contraction) ; `transmetteur`, la créature qui la transmet, sinon celle que garde la
 *  maladie portée. MSRC 04 l.227 ; LDB 72 l.28 ; MSRC 16 l.138 ; CRB 039 l.29 ; CRB 024 l.50-54 */
export function diseaseTestModLines(
  c: Combatant, diseaseName: string, cat: Catalogue = catalogueDuProcessus(),
  transmetteur: TransmetteurDeMaladie | undefined = c.diseases?.find((d) => d.id === diseaseName)?.transmetteur,
): ModificateursDuTest {
  const lignes: ModLine[] = [];
  for (const e of effetsAgissants(c)) {
    const m = e.diseaseTestMod;
    if (!m || (m.diseases && !m.diseases.includes(diseaseName)) || (m.transmise && !transmisePar(m.transmise, transmetteur, cat)) || !m.amount) continue;
    // Renvoi Codex : l'entité SOURCE de l'effet quand elle est propagée, sinon la MALADIE que ce
    // modificateur vise — jamais une chip nue.
    lignes.push({ label: e.label, famille: 'jet', value: m.amount, ref: effectRef(e) ?? { category: 'maladies', id: diseaseName } });
  }
  const PERIOD = 30 * MINUTES_PER_DAY; // MSRC 16 l.138
  for (const dz of c.diseases ?? []) {
    const periods = Math.floor((dz.infectedMinutes ?? 0) / PERIOD);
    if (periods <= 0) continue;
    for (const op of entreeDe('maladies', dz.id, cat)?.infectionPassive ?? []) {
      if (op.op === 'diseaseTestMod' && (!op.diseases || op.diseases.some((id) => id === diseaseName)) && op.amount) {
        lignes.push({ label: diseaseLabel(dz.id, cat), famille: 'jet', value: op.amount * periods, ref: { category: 'maladies', id: dz.id } });
      }
    }
  }
  // Résidu POST-fin qui décroît de 1/jour (Vers du Reik « réduite de 1 point par jour après la mort du
  // ver », MSRC 16 l.138) : magnitude ≥ 0 stockée sur le porteur, retranchée aux Tests (pénalité négative).
  if (c.residualDiseaseTestMod) lignes.push({ label: t('dz.residualMod'), famille: 'jet', value: -c.residualDiseaseTestMod, ref: { category: 'maladies', id: diseaseName } });
  const survivant = survivantAvecAvantage(c, diseaseName, cat) && !(c.diseases ?? []).some((d) => d.id === diseaseName);
  const sources: LigneDeSource[] = survivant
    ? [{ label: diseaseLabel(diseaseName, cat), famille: 'jet', sens: 'avantage', cause: `maladies/${diseaseName}`, ref: { category: 'maladies', id: diseaseName } }]
    : [];
  return { mods: lignes, modsDR: [], sources };
}
/** Somme des modificateurs de valeur de `diseaseTestModLines`. */
export function activeDiseaseTestMod(c: Combatant, diseaseName: string, cat: Catalogue = catalogueDuProcessus()): number {
  return diseaseTestModLines(c, diseaseName, cat).mods.reduce((s, m) => s + m.value, 0);
}
/** MSRC 16 l.138 */
function snapshotInfectionResidual(c: Combatant, dz: Disease, cat: Catalogue): void {
  const periods = Math.floor((dz.infectedMinutes ?? 0) / (30 * MINUTES_PER_DAY));
  if (periods <= 0) return;
  let mag = 0;
  for (const op of entreeDe('maladies', dz.id, cat)?.infectionPassive ?? []) if (op.op === 'diseaseTestMod') mag += Math.abs(op.amount) * periods;
  if (mag > 0) c.residualDiseaseTestMod = (c.residualDiseaseTestMod ?? 0) + mag;
}
/** Traits PSYCHOLOGIQUES conférés par les symptômes ACTIFS — op `grantPsychTrait` du MÊME canal `passive`
 *  que les pénalités continues (Rage meurtrière → Haine (toutes les choses vivantes) + Frénésie,
 *  Middenheim p.131). DÉRIVÉS, pas attachés : présents tant que la maladie est active (filtre de
 *  `diseasePassiveOps`), retirés d'office à la guérison — comme tout passif, ce module ne fait que LIRE le
 *  symptôme (jamais de mutation de `c.psychTraits` ni d'`applyOps`, donc aucun bookkeeping attache/détache).
 *  Fusionnés aux Traits STOCKÉS par `effectivePsychTraits` (psychology), seul POINT DE LECTURE. */
export function diseasePsychTraits(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PsychTrait[] {
  const out: PsychTrait[] = [];
  for (const { op } of diseasePassiveOps(c, cat)) {
    if (op.op === 'grantPsychTrait') out.push(traitOctroye(op));
  }
  return out;
}
/**
 * Cycle quotidien d'une instance de symptôme, en DEUX formes exclusives : une ÉPREUVE (Difficulté ET
 * ids de ce qui est testé — l'un ne va pas sans l'autre, le schéma le refuse) ou une conséquence
 * CERTAINE (ni jet, ni ids). Le type porte l'exclusivité : un site ne peut pas différer un jet sans
 * dire ce qu'il teste (#1657 B3-3).
 */
export type CycleQuotidien =
  | { difficulty: Difficulty; test: TestIds; onFail: GameOp[]; afterDays?: number; once?: boolean }
  | { difficulty?: undefined; test?: undefined; onFail: OpDuCycleCertain[]; afterDays?: number; once?: boolean };

/** LDB 20 l.145, l.159, l.212-215 ; MSRC 16 l.90, l.142 */
export function symptomOnTick(
  inst: DiseaseSymptom,
  cat: Catalogue = catalogueDuProcessus(),
): CycleQuotidien | undefined {
  const tick = structuredClone(entreeDe('symptoms', inst.symptomId, cat)?.onTick); // #2097
  if (!tick) return undefined;
  const cadence = {
    ...(tick.afterDays !== undefined ? { afterDays: dureeEnJours(tick.afterDays, cat) } : {}),
    ...(tick.once !== undefined ? { once: tick.once } : {}),
  };
  if (!tick.test) return { onFail: enOpsCertaines(tick.ops ?? [], inst.symptomId), ...cadence };
  const bySeverity = inst.severity && tick.difficultyBySeverity?.[inst.severity];
  const difficulty = bySeverity || tick.test.test.difficulty;
  return { difficulty, test: idsDuNoeud(tick.test), onFail: opsDeLEchec(tick.test), ...cadence };
}

/** Ce que testent les deux jets du cycle que la DONNÉE ne porte pas en nœud (la machinerie stateful les
 *  fabrique) : la Gangrène (`LDB 20 l.176`) et la fin de Durée d'une infection persistante
 *  (`LDB 20 l.200`) — tous deux « Test de Résistance ». */
const TEST_RESISTANCE: TestIds = Object.freeze({ skill: { id: 'resistance' } }); // #2097

/** Ce que le nœud NOMME comme testé — la forme que le producteur DIT à la porte (`UpkeepDeferTest.test`),
 *  qui en tire la valeur (`testValue`). MSRC 16 l.90 : le ver de carie teste l'Endurance NUE,
 *  LDB 20 l.145/l.212 : Blessé et Toxine testent la Compétence Résistance. */
export const idsDuNoeud = (node: FlowTestNode): TestIds => idsDuSujet(node.test);

function idsDuSujet({ skill, characteristic }: SujetDuJet): TestIds {
  if (skill) return { skill, ...(characteristic ? { characteristic } : {}) };
  if (characteristic) return { characteristic };
  // Inatteignable en donnée : le schéma REFUSE un nœud sans ids (`flowTestSchema`, refine #1657 B3-3).
  // Le dire ici plutôt que rendre `{}` : un nœud forgé en mémoire ne se joue pas sur une valeur de 0.
  throw new Error('Test sans compétence ni caractéristique');
}

/** Ops de la branche `echec` d'un nœud `test` de maladie — le canal différé `maladie-test-quotidien` n'applique QUE
 *  l'échec (`noyau/restFlow.ts`), la branche `reussite` est du bruit authoré vide (contrat vérifié). */
function opsDeLEchec(node: FlowTestNode): GameOp[] {
  return spellOps(node.echec, 'target');
}
/** `ops`, toutes de conséquence certaine (`OpDuCycleCertain`) : une autre op est refusée, jamais ignorée. `ou` nomme l'entrée
 *  qui les porte. */
const enOpsCertaines = (ops: readonly GameOp[], ou: string): OpDuCycleCertain[] =>
  ops.map((op) => garanti(estOpDuCycleCertain(op) ? op : undefined, ou, 'op de conséquence certaine'));
/** Ops d'un cycle de `maladieId` dont l'`aggravateSymptom` sans maladie vise la maladie du cycle, et non la première qui
 *  porte le symptôme (`aggravateDiseaseSymptom`). #7047 */
const dansLaMaladie = <O extends GameOp>(ops: readonly O[], maladieId: string): O[] =>
  ops.map((op) => (op.op === 'aggravateSymptom' ? Object.assign({}, op, { disease: op.disease ?? { id: maladieId as Id<'maladie'> } }) : op));
/** Les ops d'un cycle de l'instance d'origine `origine` : celles de sa maladie (`dansLaMaladie`), sinon telles quelles. */
const opsDeLOrigine = <O extends GameOp>(ops: readonly O[], origine: OrigineDeSymptome): O[] =>
  ('maladie' in origine ? dansLaMaladie(ops, origine.maladie.id) : [...ops]);
/** L'entité qui inflige ce que le cycle d'une instance d'origine `origine` applique : sa maladie, sinon la source de l'effet
 *  qui l'octroie. */
function entiteDeLOrigine(origine: OrigineDeSymptome): EffectSource | undefined {
  return 'maladie' in origine ? { kind: 'maladie', id: origine.maladie.id } : origine.effet.source;
}
/** La source du fait de ce que le cycle d'une instance d'origine `origine` applique. */
const sourceDeLOrigine = (origine: OrigineDeSymptome): SourceDuFait =>
  ('maladie' in origine ? { entite: { kind: 'maladie', id: origine.maladie.id } } : sourceDuLot({ source: origine.effet.source, label: origine.effet.label }));
/** La conséquence certaine `onFail` du cycle de l'instance d'origine `origine`, appliquée sans jet ni `applyOps` (en-tête du
 *  module). MSRC 16 l.101, l.142 ; LDB 20 l.159 ; `OpDuCycleCertain` (engine/opsDuCycleCertain) */
function applyOnFailInline(
  c: Combatant, origine: OrigineDeSymptome, onFail: readonly OpDuCycleCertain[], contractOnce: (name: string) => boolean, sortie: Applique, cat: Catalogue,
): void {
  const source = sourceDeLOrigine(origine);
  for (const op of opsDeLOrigine(onFail, origine)) {
    switch (op.op) {
      case 'aggravateSymptom':
        if (aggravateDiseaseSymptom(c, op, source, sortie) === 'deja' && op.otherwise?.length) applyOnFailInline(c, origine, op.otherwise, contractOnce, sortie, cat);
        break;
      case 'grantSymptom': sortie.push(...grantDiseaseSymptom(c, op, source)); break;
      case 'contractDisease': contractOnce(op.disease.id); break;
      case 'kill': fateSaveOrDie(c, causeDuDecesDe(source.entite), null, false, sortie, cat); break;
      case 'wounds': loseWounds(c, op.amount, null, sortie, 'sans', cat); break;
      // LDB 16 l.115, l.7
      case 'condition': sortie.push(...poserLEtat(c, op.id.id, op.value ?? 1, cat, { auteur: null, source })); break;
    }
  }
}

/** Issue d'un changement d'échelon de sévérité : `bouge` (l'échelon vient de bouger), `deja` (le symptôme est porté à
 *  l'échelon visé, seul à ouvrir l'échelon suivant), `absent` (la maladie ou le symptôme n'est pas porté). EDOC 08 l.104-108 ;
 *  LDB 20 l.159 */
export type IssueAggravation = 'bouge' | 'deja' | 'absent';

/** Le fait du symptôme posé par l'op `op` sur `c`, dont la source est `source`. */
const entreeDeSymptome = (c: Combatant, op: OpAppliquee, source: SourceDuFait | undefined): EntreeDuJournal =>
  entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op, valeur: 1 }, source);

/** L'instance que vise l'op `o` : celle de sa maladie `disease`, sinon la première instance active de `c` qui porte le
 *  symptôme. */
function instanceVisee(c: Combatant, o: Extract<GameOp, { op: 'aggravateSymptom' }>): SymptomeActif | undefined {
  if (!o.disease) return activeSymptoms(c).find((s) => s.inst.symptomId === o.symptom.id);
  const maladie = (c.diseases ?? []).find((d) => d.id === o.disease!.id);
  const inst = maladie?.symptoms.find((s) => s.symptomId === o.symptom.id);
  return maladie && inst && { inst, origine: { maladie } };
}

/** EDOC 08 l.104 ; CRB 039 l.147 */
export function aggravateDiseaseSymptom(
  c: Combatant, o: Extract<GameOp, { op: 'aggravateSymptom' }>, source: SourceDuFait | undefined, a: Applique,
): IssueAggravation {
  const visee = instanceVisee(c, o);
  if (!visee) return 'absent';
  if (visee.inst.severity === o.severity) return 'deja';
  const aggravee = { ...visee.inst, severity: o.severity };
  const { origine } = visee;
  if ('effet' in origine) origine.effet.grantedSymptom = aggravee;
  else origine.maladie.symptoms = origine.maladie.symptoms.map((s) => (s === visee.inst ? aggravee : s));
  const { otherwise: _echelonSuivant, ...op } = 'maladie' in origine ? { ...o, disease: { id: origine.maladie.id as Id<'maladie'> } } : o;
  a.push(entreeDeSymptome(c, op, source));
  return 'bouge';
}

/** LDB 20 l.159 */
export function attenuateDiseaseSymptom(c: Combatant, diseaseId: string, symptomId: string, duration: Duration, label: string): IssueAggravation {
  const dz = (c.diseases ?? []).find((d) => d.id === diseaseId);
  const inst = dz?.symptoms.find((s) => s.symptomId === symptomId);
  if (!dz || !inst) return 'absent';
  if (!severiteEffective(c, diseaseId, inst)) return 'deja';
  c.activeEffects = [
    ...(c.activeEffects ?? []).filter((e) => !(e.attenuatedSymptom?.disease === diseaseId && e.attenuatedSymptom?.symptomId === symptomId)),
    { label, bonus: 0, duration, attenuatedSymptom: { disease: diseaseId, symptomId } },
  ];
  return 'bouge';
}

/** EDOC 08 l.106-108 ; CRB 039 l.153 */
export function grantDiseaseSymptom(
  c: Combatant, o: Extract<GameOp, { op: 'grantSymptom' }> & { disease: NonNullable<Extract<GameOp, { op: 'grantSymptom' }>['disease']> }, source: SourceDuFait | undefined,
): Applique {
  const dz = (c.diseases ?? []).find((d) => d.id === o.disease.id);
  if (!dz || dz.symptoms.some((s) => s.symptomId === o.symptom.id && !s.incise)) return [];
  dz.symptoms = [...dz.symptoms.filter((s) => s.symptomId !== o.symptom.id), { symptomId: o.symptom.id, ...(o.severity ? { severity: o.severity } : {}) }];
  const { durationMinutes: _sansDureePropre, durationHours: _ni, ...pose } = o;
  return [entreeDeSymptome(c, pose, source)];
}

/** Un symptôme (par id) porte-t-il la capacité `cap` (lue sur sa donnée) ? */
function symptomHasCapability(symptomId: string, cap: keyof SymptomCapabilities, cat: Catalogue): boolean {
  return !!entreeDe('symptoms', symptomId, cat)?.capabilities?.[cap];
}
/** Une maladie porte-t-elle un symptôme à la capacité `cap` ? */
export function diseaseHasCapability(dz: Disease, cap: keyof SymptomCapabilities, cat: Catalogue = catalogueDuProcessus()): boolean {
  return dz.symptoms.some((s) => symptomHasCapability(s.symptomId, cap, cat));
}
/** Le combattant a-t-il une maladie ACTIVE portant la capacité `cap` ? (Nausée, Contagion…) */
export function hasActiveCapability(c: Combatant, cap: keyof SymptomCapabilities, cat: Catalogue = catalogueDuProcessus()): boolean {
  return symptomeALaCapacite(c, cap, cat) !== undefined;
}

/** Le symptôme actif de `c` qui porte la capacité `cap`, en entité source ; aucun sans lui. */
export function symptomeALaCapacite(c: Combatant, cap: keyof SymptomCapabilities, cat: Catalogue = catalogueDuProcessus()): EffectSource | undefined {
  const s = activeSymptoms(c).find((x) => symptomHasCapability(x.inst.symptomId, cap, cat));
  return s && { kind: 'symptome', id: s.inst.symptomId };
}

/** Pourquoi un Test de Contraction de `diseaseName` ne tomberait pas pour `c` : il la porte déjà, il en est immunisé, ou
 *  il ne répond pas à la Condition `neToucheQue` de la maladie ou répond à `epargne`, que le porteur sans fiche (équipage collectif) ne remplit
 *  jamais ; `null` s'il tombe. Sépare la DÉCISION du jet (pour différer en cascade) de sa résolution. LDB 20 l.127 ;
 *  Lustria 79 l.101, l.111, l.134 */
export function contractionSansObjet(c: PorteurDeMaladies, diseaseName: string, cat: Catalogue): Extract<RaisonSansObjet, { op: 'contractDisease' }> | null {
  const sans = (cause: 'porteur' | 'immunise' | 'horsDeSaCible') => ({ op: 'contractDisease' as const, maladie: diseaseName, cause });
  if ((c.diseases ?? []).some((d) => d.id === diseaseName && d.phase !== 'sequelle')) return sans('porteur');
  const suite = entreeDe('maladies', diseaseName, cat)?.apresGuerison;
  if (survecue(c, diseaseName) && (suite === 'immunite' || suite === 'accoutumance')) return sans('immunise');
  const { neToucheQue, epargne } = entreeDe('maladies', diseaseName, cat) ?? {};
  if (!neToucheQue && !epargne) return null;
  return (neToucheQue && !repond(c, neToucheQue, cat)) || (epargne && repond(c, epargne, cat)) ? sans('horsDeSaCible') : null;
}

/** `c` répond-il à la Condition `condition` d'une maladie ? Un porteur sans fiche, jamais. */
function repond(c: PorteurDeMaladies, condition: Condition, cat: Catalogue): boolean {
  const porteur = 'characteristics' in c ? buildActorView(c as Combatant, cat) : undefined;
  return evalCondition(condition, { flags: {}, gameTime: 0, target: porteur, caster: porteur }, cat);
}

/** Un Test de Contraction de `diseaseName` tomberait-il pour `c` (`contractionSansObjet`) ? */
export const contractionDue = (c: PorteurDeMaladies, diseaseName: string, cat: Catalogue): boolean =>
  contractionSansObjet(c, diseaseName, cat) === null;

/** Pourquoi une EXPOSITION à `diseaseName` le jour `jour` ne demanderait pas de Test à `c` : l'état du porteur
 *  (`contractionSansObjet`), ou une protection de ce jour (`protegerDeLaMaladie`). CRB 039 l.29, l.201 ; LDB 09 l.265 */
export function expositionSansObjet(c: PorteurDeMaladies, diseaseName: string, jour: number, cat: Catalogue): Extract<RaisonSansObjet, { op: 'contractDisease' }> | null {
  const etat = contractionSansObjet(c, diseaseName, cat);
  if (etat) return etat;
  return (c.protectionsDeMaladie ?? []).some((p) => p.maladie === diseaseName && p.jour === jour)
    ? { op: 'contractDisease', maladie: diseaseName, cause: 'protege' }
    : null;
}

/** Une exposition à `diseaseName` le jour `jour` demanderait-elle un Test à `c` (`expositionSansObjet`) ? */
export const expositionDue = (c: PorteurDeMaladies, diseaseName: string, jour: number, cat: Catalogue): boolean =>
  expositionSansObjet(c, diseaseName, jour, cat) === null;

/** Protège `p` de chacune des `maladies` le jour `jour`. Mute `p`. CRB 039 l.29, l.201 ; LDB 09 l.265 */
export function protegerDeLaMaladie(p: PorteurDeMaladies, maladies: readonly string[], jour: number): void {
  const neuves = maladies.filter((maladie) => !(p.protectionsDeMaladie ?? []).some((x) => x.maladie === maladie && x.jour === jour));
  if (neuves.length) p.protectionsDeMaladie = [...(p.protectionsDeMaladie ?? []), ...neuves.map((maladie) => ({ maladie, jour }))];
}

const survecue = (p: PorteurDeMaladies, id: string): boolean => (p.maladiesSurvecues ?? []).includes(id);

/** `p` a-t-il survécu à `id`, qui laisse au survivant un Test par jour avec Avantage ? CRB 039 l.29 */
const survivantAvecAvantage = (p: PorteurDeMaladies, id: string, cat: Catalogue): boolean =>
  survecue(p, id) && entreeDe('maladies', id, cat)?.apresGuerison === 'testQuotidienAvecAvantage';

/** L'entrée de l'issue `issue` de la maladie `id` de `p` ; `source`, ce qui l'applique. LDB 20 l.10-14 */
const entreeDeMaladie = (p: PorteurDeMaladies, id: string, issue: IssueDeMaladie, source?: SourceDuFait): EntreeDuJournal =>
  entreeDeFait(p, { genre: 'maladie', cible: p.id, camp: campOf(p), id, ...issue }, source);

/** L'entrée de la Durée de la maladie `id` de `p` allongée (+) ou raccourcie (−) de `jours`. */
export const entreeDeDureeDeMaladie = (p: PorteurDeMaladies, id: string, jours: number): EntreeDuJournal =>
  entreeDeFait(p, { genre: 'dureeDeMaladie', cible: p.id, camp: campOf(p), id, valeur: jours });

/** LA contraction de la maladie `id` par `p`, seule pose d'une maladie neuve : refusée à un porteur ou à un immunisé
 *  (`contractionDue`), à l'incubation tirée, ou instantanée (`incubation` 0) ; `transmetteur`, la créature qui l'a transmise. LDB 20 l.10-14, l.27, l.127-129 */
function contracter(p: PorteurDeMaladies, id: string, rng: RNG, incubation: 0 | undefined, cat: Catalogue, transmetteur?: TransmetteurDeMaladie): Applique {
  if (!contractionDue(p, id, cat)) return [];
  const dz = contractDisease(id, rng, { porteur: p, ...(incubation === 0 ? { incubation } : {}) }, cat);
  return dz ? poserLaMaladie(p, transmetteur ? { ...dz, transmetteur } : dz) : [];
}

function poserLaMaladie(p: PorteurDeMaladies, dz: Disease): Applique {
  p.diseases = [...(p.diseases ?? []), dz];
  return [entreeDeMaladie(p, dz.id, { issue: 'contractee', valeur: 1 })];
}

/** L'issue d'un Test de Contraction de `diseaseName` jeté le jour `jour` : la réussite d'un survivant le protège du
 *  reste du jour, ou accoutume `c`. LDB 20 l.10-14 ; EDO 11 l.230 ; MSRC 16 l.49-63 ; CRB 039 l.29 ; Lustria 79 l.126 */
export function applyContraction(
  c: PorteurDeMaladies,
  diseaseName: string,
  success: boolean,
  rng: RNG,
  jour: number,
  opts: { instant?: boolean; transmetteur?: TransmetteurDeMaladie } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Applique {
  if (!success) return contracter(c, diseaseName, rng, opts?.instant ? 0 : undefined, cat, opts?.transmetteur);
  if (survivantAvecAvantage(c, diseaseName, cat)) protegerDeLaMaladie(c, [diseaseName], jour);
  accoutumer(c, diseaseName, cat);
  return [];
}

/** LDB 20 l.145, l.176 */
export function diseaseBlesseCount(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const origines = activeSymptoms(c).filter((s) => symptomHasCapability(s.inst.symptomId, 'blocksHealing', cat)).map((s) => ('maladie' in s.origine ? s.origine.maladie : s.origine.effet));
  return new Set(origines).size;
}

/** LDB 20 l.206 ; MDG 14 l.208 */
export function contagiousDiseases(c: PorteurDeMaladies, cat: Catalogue = catalogueDuProcessus()): Disease[] {
  return (c.diseases ?? []).filter((d) => maladieDeclaree(d) && diseaseHasCapability(d, 'contagious', cat));
}

/** Les `expositions` après l'op `exposeDisease` `o` : entrée neuve, ou fusion avec celle de la même maladie
 *  qui garde la plus dure (cran le plus bas, `instant` si l'une l'impose) et ce que les deux sources ont en commun ;
 *  `transmetteur`, la créature qui expose. PUR. LDB 20 l.25/51 ; EDO App.2 l.228-230 ; MSRC 04 l.227 */
export function exposerALaMaladie(expositions: readonly DiseaseExposure[] | undefined, o: Extract<GameOp, { op: 'exposeDisease' }>, transmetteur?: TransmetteurDeMaladie): DiseaseExposure[] {
  const maladie = o.disease.id;
  const entry: DiseaseExposure = { disease: maladie, ...(o.difficultyShift ? { difficultyShift: o.difficultyShift } : {}), ...(o.incubation === 'instant' ? { instant: true } : {}), ...(transmetteur ? { transmetteur } : {}) };
  const prev = (expositions ?? []).find((e) => e.disease === maladie);
  if (!prev) return [...(expositions ?? []), entry];
  const shift = Math.min(prev.difficultyShift ?? 0, entry.difficultyShift ?? 0);
  const [a, b] = [prev.transmetteur, entry.transmetteur];
  const commun = a && b && { groupes: a.groupes.filter((g) => b.groupes.includes(g)), traits: a.traits.filter((x) => b.traits.includes(x)) };
  return (expositions ?? []).map((e) => e !== prev ? e : {
    disease: e.disease,
    ...(shift !== 0 ? { difficultyShift: shift } : {}),
    ...(e.instant || entry.instant ? { instant: true } : {}),
    ...(commun ? { transmetteur: commun } : {}),
  });
}

/** Exposition de `c` à la maladie `name` : contraction (`contracter`) à l'incubation `instantanee` (défaut) ou `raw`
 *  (tirée), ou, déjà porteur, ré-exposition à la prolongation authorée `reExposition.prolonge` ; `contraction: false`
 *  n'ouvre que la ré-exposition. Mute `c.diseases`. EDOC 08 l.92, l.122 */
export function contractDiseaseOnce(
  c: PorteurDeMaladies,
  name: string,
  rng: RNG,
  opts: { incubation?: 'instantanee' | 'raw'; contraction?: boolean } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Applique {
  if ((c.diseases ?? []).some((d) => d.id === name && d.phase !== 'sequelle')) {
    const re = entreeDe('maladies', name, cat)?.reExposition;
    if (!re) return [];
    const days = rollDiseaseTime(re.prolonge, rng, cat) / MINUTES_PER_DAY;
    return prolongDisease(c, name, days) ? [entreeDeDureeDeMaladie(c, name, days)] : [];
  }
  if (opts?.contraction === false) return [];
  return contracter(c, name, rng, opts?.incubation === 'raw' ? undefined : 0, cat);
}

/** LDB 20 l.12-14 ; EDOC 09 l.21 */
export function declareDisease(c: PorteurDeMaladies, dz: Disease): EntreeDuJournal[] {
  if (dz.phase !== 'incubation') return [];
  dz.phase = 'active';
  dz.minutesLeft = dz.durationMinutes;
  return [entreeDeMaladie(c, dz.id, { issue: 'declaree', valeur: 1 })];
}

/** Prolonge la DURÉE d'une maladie EN COURS de `days` jours. La durée active porte l'allonge ; si la
 *  maladie est encore en incubation, seul le capital de durée grossit (le décompte d'incubation, lui,
 *  reste celui qui a été tiré). Renvoie `false` si la maladie n'est pas portée. */
export function prolongDisease(c: PorteurDeMaladies, name: string, days: number): boolean {
  const dz = (c.diseases ?? []).find((d) => d.id === name);
  if (!dz || days <= 0) return false;
  const extra = days * MINUTES_PER_DAY;
  dz.durationMinutes += extra;
  if (maladieDeclaree(dz)) dz.minutesLeft += extra;
  return true;
}

/** Le symptôme de `dz` qui déclare une `perteLocalisee`, et ce champ. LDB 20 l.176 ; CRB 039 l.179-181 */
function perteDe(dz: Disease, cat: Catalogue) {
  for (const inst of dz.symptoms) {
    const perte = entreeDe('symptoms', inst.symptomId, cat)?.perteLocalisee;
    if (perte) return { inst, perte };
  }
  return undefined;
}

/** Les ops d'un Flow sans Test, joué à la Localisation `location`, sous l'issue `issue` du Test qui le joue. */
const opsALaLocalisation = (flow: Parameters<typeof flattenFlow>[0], location: HitLocation, cat: Catalogue, issue?: IssueDeTest): GameOp[] =>
  flattenFlow(flow, { flags: {}, gameTime: 0, location, issue }, cat).flatMap((e) => (isEffectOp(e) ? e.ops : []));

/** Une Localisation est-elle due à `dz`, sans que son instance l'impose : un symptôme la lit (`visiblePassive`,
 *  `perteLocalisee`). MSRC 16 l.140 ; LDB 20 l.176 */
function localisationDue(dz: Disease, cat: Catalogue): boolean {
  return maladieDeclaree(dz) && !dz.localisation && dz.symptoms.some((s) => {
    const def = entreeDe('symptoms', s.symptomId, cat);
    return !s.localisation && (!!def?.visiblePassive?.length || !!def?.perteLocalisee);
  });
}

/** Pose la Localisation `loc` de la maladie `maladieId` de `c` ; sa `perteLocalisee` y pose ses symptômes, ou tombe s'il n'y a
 *  rien à perdre. Rend les ops `aLaLocalisation`, à jouer à `loc`. Mute `c`. MSRC 16 l.140 ; LDB 20 l.176 ; CRB 039 l.179 */
export function localiserLaMaladie(c: PorteurDeMaladies, maladieId: string, loc: HitLocation, cat: Catalogue): GameOp[] {
  const dz = (c.diseases ?? []).find((d) => d.id === maladieId && maladieDeclaree(d) && !d.localisation);
  if (!dz) return [];
  dz.localisation = loc;
  const de = perteDe(dz, cat);
  if (!de) return [];
  if (!opsALaLocalisation(de.perte.aLaPerte, loc, cat).length) dz.symptoms = dz.symptoms.filter((s) => s !== de.inst);
  else dz.symptoms = [...dz.symptoms, ...(de.perte.symptomesDeLaLocalisation ?? []).map((s) => ({ symptomId: s.symptomId, deLaLocalisation: true as const }))];
  return de.perte.aLaLocalisation ? opsALaLocalisation(de.perte.aLaLocalisation, loc, cat) : [];
}

/** L'issue `issue` du Test de `perteLocalisee` de la maladie `diseaseName` de `c`, `be` son Bonus d'Endurance : au-delà
 *  de `be` échecs, `perte` rend les ops `aLaPerte`, à jouer à sa Localisation. Mute `c`. LDB 20 l.176 ; CRB 039 l.181 */
export function compterLaPerteLocalisee(
  c: Combatant, diseaseName: string, issue: IssueDeTest, be: number, cat: Catalogue,
): { applique: EntreeDuJournal[]; perte?: { ops: GameOp[]; localisation: HitLocation } } {
  const dz = (c.diseases ?? []).find((d) => d.id === diseaseName && d.phase === 'active' && d.localisation);
  const de = dz && perteDe(dz, cat);
  if (issue.reussi || !dz?.localisation || !de) return { applique: [] };
  const echecs = (dz.echecsDePerte ?? 0) + 1;
  dz.echecsDePerte = echecs;
  const localisation = dz.localisation;
  const perdue = echecs > be;
  const applique = [entreeDeMaladie(c, dz.id, { issue: 'perteLocalisee', valeur: 1, echecs, localisation, ...(perdue ? { perdue: true } : {}) })];
  return perdue ? { applique, perte: { ops: opsALaLocalisation(de.perte.aLaPerte, localisation, cat, issue), localisation } } : { applique };
}

/** Une perte de la Localisation `loc` de `c` lève la `perteLocalisee` qui la vise, avec ses symptômes ; une séquelle à `loc`
 *  est retirée. Mute `c`. LDB 20 l.176 */
export function leverLesPertesLocalisees(c: PorteurDeMaladies, loc: HitLocation, cat: Catalogue): void {
  c.diseases = (c.diseases ?? []).flatMap((dz) => {
    if (dz.localisation !== loc) return [dz];
    if (dz.phase === 'sequelle') return [];
    const de = perteDe(dz, cat);
    if (de) dz.symptoms = dz.symptoms.filter((s) => s !== de.inst && !s.deLaLocalisation);
    return [dz];
  });
}

/** La survie de `p` à la maladie `id`, qui lui vaut `suite`, ce que la maladie déclare (`apresGuerison`). Mute `p`. */
function marquerLaSurvie(p: PorteurDeMaladies, id: string, suite: NonNullable<EntreeDuDataset<'maladies'>['apresGuerison']>[], cat: Catalogue): void {
  const declaree = entreeDe('maladies', id, cat)?.apresGuerison;
  if (declaree && suite.includes(declaree) && !survecue(p, id)) p.maladiesSurvecues = [...(p.maladiesSurvecues ?? []), id];
}

/** Un Test réussi de `p` contre la maladie `id`, de Contraction ou de fin de Durée, l'y accoutume. Mute `p`.
 *  MDG 14 l.220 ; Lustria 79 l.126 */
const accoutumer = (p: PorteurDeMaladies, id: string, cat: Catalogue): void => marquerLaSurvie(p, id, ['accoutumance'], cat);

/** La guérison de `dz` par `p`, la survie qu'elle marque et les fins des symptômes déclarés qu'elle doit à un porteur à
 *  fiche comprises ; `source`, ce qui la cause. Mute `p`. LDB 20 l.13, l.127-129, l.163 ; CRB 039 l.197 */
export function guerison(p: PorteurDeMaladies, dz: Disease, cat: Catalogue, source?: SourceDuFait): EntreeDuJournal {
  marquerLaSurvie(p, dz.id, ['immunite', 'testQuotidienAvecAvantage'], cat);
  const fins = 'characteristics' in p && maladieDeclaree(dz) ? dz.symptoms.filter((s) => entreeDe('symptoms', s.symptomId, cat)?.aLaFin) : [];
  if (fins.length) p.finsDeSymptome = [...(p.finsDeSymptome ?? []), ...fins.map((s) => ({ source: { kind: 'maladie' as const, id: dz.id }, symptome: s.symptomId }))];
  // LDB 20 l.176
  const restent = new Set<string>((perteDe(dz, cat)?.perte.symptomesDeLaLocalisation ?? []).filter((s) => s.jusquALaPerte).map((s) => s.symptomId));
  const sequelle = dz.symptoms.filter((s) => s.deLaLocalisation && restent.has(s.symptomId));
  if (sequelle.length) {
    dz.phase = 'sequelle';
    dz.symptoms = sequelle;
  }
  return entreeDeMaladie(p, dz.id, { issue: 'guerie', valeur: -1 }, source);
}

/** La maladie déclarée de `c` qu'un Test de Guérison guérit (`traitement`). CRB 039 l.67 ; CRB 020 l.141 */
export const maladieATraiter = (c: Combatant, cat: Catalogue): Disease | undefined =>
  (c.diseases ?? []).find((d) => d.phase === 'active' && entreeDe('maladies', d.id, cat)?.traitement);

/** L'issue du Test de Guérison jeté contre `maladieATraiter` : réussi, `c` en guérit. Mute `c`. CRB 039 l.67 */
export function traiterLaMaladie(c: Combatant, reussi: boolean, cat: Catalogue): Applique {
  const dz = maladieATraiter(c, cat);
  if (!dz) return [];
  if (!reussi) return [entreeDeMaladie(c, dz.id, { issue: 'resiste', valeur: 1 })];
  const guerie = guerison(c, dz, cat);
  if (dz.phase !== 'sequelle') c.diseases = (c.diseases ?? []).filter((d) => d !== dz);
  return [guerie];
}

/** Le premier symptôme actif de `c`, porté par une maladie, qui se laisse inciser. CRB 039 l.153 */
export function symptomeAInciser(c: Combatant, cat: Catalogue) {
  for (const s of activeSymptoms(c)) {
    const incision = entreeDe('symptoms', s.inst.symptomId, cat)?.incision;
    if (incision && 'maladie' in s.origine) return { inst: s.inst, maladie: s.origine.maladie, incision };
  }
  return undefined;
}

/** L'issue du Test de Guérison jeté pour inciser `symptomeAInciser` : réussi, le symptôme cesse ; raté, `c` contracte la
 *  maladie qu'il nomme. Mute `c`. CRB 039 l.153 */
export function inciserLeSymptome(c: Combatant, reussi: boolean, rng: RNG, cat: Catalogue): Applique {
  const vise = symptomeAInciser(c, cat);
  if (!vise) return [];
  if (!reussi) return contractDiseaseOnce(c, vise.incision.contracteSiRate.id, rng, undefined, cat);
  vise.maladie.symptoms = vise.maladie.symptoms.map((s) => (s === vise.inst ? { ...s, incise: true as const } : s));
  return [entreeDeMaladie(c, vise.maladie.id, { issue: 'incisee', valeur: -1, symptome: vise.inst.symptomId })];
}

/** La maladie `id` déclare-t-elle elle-même son Test de fin de Durée ? MDG 14 l.220 ; Lustria 79 l.126 */
const declareSaFin = (id: string, cat: Catalogue): boolean => {
  const def = entreeDe('maladies', id, cat);
  return !!(def?.endTestDifficulty ?? def?.epreuveTiree);
};

/** Échec au Test de fin que déclare la maladie : une Durée de plus, chaque Durée déjà écoulée devant le sien. MDG 14 l.220.
 *  Échec au Test de Persistant : LDB 20 l.200, paliers du cœur, CRB 024 l.97-108 */
export function applyDiseasePersist(
  c: Combatant, diseaseName: string, success: boolean, sl: number, rng: RNG, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  const dz = (c.diseases ?? []).find((d) => d.id === diseaseName && d.endTestPending);
  if (!dz) return [];
  dz.endTestPending = undefined;
  const log: EntreeDuJournal[] = [];
  const remove = () => { c.diseases = (c.diseases ?? []).filter((d) => d !== dz); };
  const cure = () => {
    log.push(guerison(c, dz, cat));
    if (dz.phase !== 'sequelle') remove();
  };
  const seuils = getTestPolicy(cat).paliers;
  if (success) {
    accoutumer(c, dz.id, cat);
    cure();
  } else if (declareSaFin(dz.id, cat)) {
    dz.minutesLeft += dz.durationMinutes;
    if (dz.minutesLeft <= 0) dz.endTestPending = true;
  } else if (sl <= -seuils.stupefiant) {
    remove();
    log.push(entreeDeMaladie(c, dz.id, { issue: 'aggravee', valeur: 1, vers: 'infection-du-sang' }));
    log.push(...contractDiseaseOnce(c, 'infection-du-sang', rng, undefined, cat));
  } else if (sl <= -seuils.normal) {
    remove();
    log.push(entreeDeMaladie(c, dz.id, { issue: 'aggravee', valeur: 1, vers: 'blessure-purulente' }));
    log.push(...contractDiseaseOnce(c, 'blessure-purulente', rng, undefined, cat));
  } else {
    const extra = roll(1, 10, rng);
    dz.minutesLeft = extra * MINUTES_PER_DAY;
    log.push(entreeDeDureeDeMaladie(c, dz.id, extra));
  }
  return log;
}

/** Ce que le cycle d'une FICHE ajoute au pas de temps (`avancerLesMaladies`) ; un porteur sans fiche n'en a pas. */
export interface CycleDeFiche {
  /** EDOC 09 l.21 */
  peutDeclarer?(maladieId: string): boolean;
  /** Journée pleine de phase active, après l'incrément de `activeDaysElapsed` : Tests de cycle de la fiche.
   *  `contractOnce` contracte une maladie à la fin du pas (incubation instantanée, LDB 20 l.27). */
  journeeActive(dz: Disease, contractOnce: (name: string) => boolean, log: EntreeDuJournal[]): void;
  /** Fin de Durée : `true` = la maladie reste portée (Test de fin différé) ; sinon elle guérit. */
  finDeDuree(dz: Disease): boolean;
}

/** Consomme au régime de `p` les minutes de vivre frais que couvre un pas de `pas` minutes ; RENVOIE les minutes de
 *  Durée au frais du pas, jamais plus que le pas. MDG 14 l.232 */
function decompterLeFrais(p: PorteurDeMaladies, pas: number): number {
  const r = p.regimeDeBord;
  const auFrais = Math.min(pas, r?.minutesAuFrais ?? 0);
  if (!r || auFrais === 0) return 0;
  const { minutesAuFrais: _consommees, ...reste } = r;
  p.regimeDeBord = r.minutesAuFrais! > auFrais ? { ...reste, minutesAuFrais: r.minutesAuFrais! - auFrais } : reste;
  return auFrais;
}

/**
 * PAS DE TEMPS d'une maladie, sans fiche : incubation → `declareDisease` → décompte de la Durée →
 * guérie, et la mue (EDOC 08 l.122). Source unique de la progression : `tickDisease` l'appelle pour un PJ
 * avec son `CycleDeFiche`, un porteur sans fiche sans lui. Mute `p.diseases`, renvoie le journal.
 *
 * Le délai est découpé en PAS : autant de JOURNÉES PLEINES (`MINUTES_PER_DAY`) que possible, puis un
 * reliquat sous-journalier ; le cycle de fiche ne tombe que sur une journée pleine (LDB 20, Tests « par
 * jour »). Une maladie à `dureeAuFrais` ne décompte de sa Durée que les minutes de vivre frais que le pas consomme
 * au régime de bord (`decompterLeFrais`), MDG 14 l.232.
 */
export function avancerLesMaladies(
  p: PorteurDeMaladies,
  minutes: number,
  rng: RNG,
  fiche: CycleDeFiche | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  if (minutes <= 0 || !p.diseases?.length) return [];
  const log: EntreeDuJournal[] = [];
  // Les maladies contractées en cours de pas (mue, Blessure Purulente…) n'évoluent qu'aux pas suivants.
  const contracted: Disease[] = [];
  const contractOnce = (name: string) => {
    if (!contractionDue(p, name, cat) || contracted.some((d) => d.id === name)) return false;
    const dz = contractDisease(name, rng, { incubation: 0, porteur: p }, cat); // LDB 20 l.27, l.127-129
    if (dz) {
      contracted.push(dz);
      log.push(entreeDeMaladie(p, name, { issue: 'contractee', valeur: 1 }));
    }
    return true;
  };

  const fullDays = Math.floor(minutes / MINUTES_PER_DAY);
  const remainder = minutes - fullDays * MINUTES_PER_DAY;
  const steps: number[] = [];
  for (let i = 0; i < fullDays; i++) steps.push(MINUTES_PER_DAY);
  if (remainder > 0) steps.push(remainder);

  for (const stepMin of steps) {
    const auFrais = decompterLeFrais(p, stepMin);
    const survivors: Disease[] = [];
    for (const dz of p.diseases) {
      dz.infectedMinutes = (dz.infectedMinutes ?? 0) + stepMin; // MSRC 16 l.138
      if (dz.phase === 'incubation') {
        dz.minutesLeft = Math.max(0, dz.minutesLeft - stepMin);
        if (dz.minutesLeft === 0 && fiche?.peutDeclarer?.(dz.id) !== false) log.push(...declareDisease(p, dz));
        survivors.push(dz);
        continue;
      }
      const minutesActives = stepMin + (fiche ? 0 : dz.minutesActivesDuJour ?? 0);
      if (!fiche) {
        const reliquat = minutesActives % MINUTES_PER_DAY;
        if (reliquat) dz.minutesActivesDuJour = reliquat;
        else delete dz.minutesActivesDuJour;
      }
      if (minutesActives >= MINUTES_PER_DAY) {
        dz.activeDaysElapsed = (dz.activeDaysElapsed ?? 0) + 1; // MSRC 16 l.90, l.142
        fiche?.journeeActive(dz, contractOnce, log);
        // EDOC 08 l.122
        const mut = dz.phase === 'active' ? entreeDe('maladies', dz.id, cat)?.mutation : undefined;
        if (mut && dz.activeDaysElapsed > mut.afterDays) {
          log.push(entreeDeMaladie(p, dz.id, { issue: 'muee', valeur: 1, vers: mut.into }));
          contractOnce(mut.into);
          continue;
        }
      }
      const ecoule = dz.phase === 'sequelle' || sansEcheance(dz.id, cat) ? 0 : entreeDe('maladies', dz.id, cat)?.dureeAuFrais ? auFrais : stepMin;
      if (ecoule === 0) {
        survivors.push(dz);
        continue;
      }
      dz.minutesLeft -= ecoule;
      if (dz.minutesLeft > 0) {
        survivors.push(dz);
        continue;
      }
      // Lustria 79 l.17-19
      const phase = entreeDe('maladies', dz.id, cat)?.suite?.[dz.etape ?? 0];
      if (phase) {
        dz.etape = (dz.etape ?? 0) + 1;
        dz.symptoms = phase.symptoms.map((symptomId) => ({ symptomId }));
        dz.durationMinutes = rollDiseaseTime(phase.duree, rng, cat);
        dz.minutesLeft += dz.durationMinutes;
        dz.persistDifficulty = difficulteDePersistance(dz.id, dz.symptoms, cat);
        survivors.push(dz);
        continue;
      }
      // MSRC 16 l.90-101
      if (diseaseHasCapability(dz, 'persistentActive', cat)) {
        dz.minutesLeft = dz.durationMinutes;
        survivors.push(dz);
        continue;
      }
      if (fiche?.finDeDuree(dz)) {
        survivors.push(dz);
        continue;
      }
      log.push(guerison(p, dz, cat));
      if (dz.phase === 'sequelle') survivors.push(dz);
    }
    p.diseases = survivors;
  }
  p.diseases = [...p.diseases, ...contracted];
  return log;
}

/**
 * Décompte de `minutes` de maladie écoulées pour `c` (l'entretien quotidien feed `MINUTES_PER_DAY` par
 * journée calendaire ; les tests peuvent passer un délai sous-journalier). Mute `c.diseases`, renvoie le
 * journal. `bonusDEndurance` = Bonus d'Endurance (seuil de `perteLocalisee`, LDB 20 l.176), passé par l'appelant (cycle
 * évité). AUCUNE valeur de Test n'entre ici : le nœud NOMME ce qu'il teste, la porte le calcule.
 *
 * La progression (pas, incubation, Durée, mue) est `avancerLesMaladies` ; ce qui exige une fiche vit ici :
 *  - active, sur une JOURNÉE PLEINE : à la première, la Localisation imposée par l'instance, sinon son tirage différé
 *    (`localisation-de-maladie`) ; symptômes à `onTick` (Blessé, Toxine) → Test de cycle quotidien,
 *    `dailyTest` de la maladie, `perteLocalisee` localisée → Test journalier ;
 *  - fin de Durée : capacité `endTest`/`persistDifficulty` (l.162) → Test de fin, sinon guérison avec
 *    résidu d'infection ;
 *  - décroissance du résidu post-infection.
 *
 * `defer` (#1657 B3-3) : TOUT Test du cycle (`onTick` de symptôme, `dailyTest` de maladie, `perteLocalisee`,
 * fin de Durée) et le tirage de Localisation sont COLLECTÉS — le moteur n'en roule AUCUN. Il DIT ce qui est testé (`test`, ids lus au
 * nœud) et ses modificateurs NOMMÉS (`mods`) ; la porte calcule la valeur (`testValue`), ouvre la
 * fenêtre et applique. L'état avance ici (incubation/durée), la maladie en fin de durée reste
 * `endTestPending` jusqu'à la validation de son étape. La conséquence d'un `onTick` (GameOp `onFail`)
 * est appliquée par l'applier `maladie-test-quotidien` côté state (restFlow) ; perte/persistant par
 * `compterLaPerteLocalisee`/`applyDiseasePersist`.
 */
export function tickDisease(
  c: Combatant, minutes: number, rng: RNG, defer: UpkeepDeferTest, bonusDEndurance = 0,
  peutDeclarer: CycleDeFiche['peutDeclarer'] = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  if (minutes <= 0) return [];
  // MSRC 16 l.138
  const fullDaysAll = Math.floor(minutes / MINUTES_PER_DAY);
  if (c.residualDiseaseTestMod && fullDaysAll > 0) c.residualDiseaseTestMod = Math.max(0, c.residualDiseaseTestMod - fullDaysAll) || undefined;
  return avancerLesMaladies(c, minutes, rng, {
    peutDeclarer,
    journeeActive(dz, contractOnce, log) {
      const mods = diseaseTestModLines(c, dz.id, cat);
      const activeDay = dz.activeDaysElapsed ?? 0;
      // MSRC 16 l.140 ; LDB 20 l.176 ; Lustria 79 l.105
      const imposee = dz.symptoms.find((s) => s.localisation)?.localisation;
      if (activeDay === 1 && imposee) applyOnFailInline(c, { maladie: dz }, enOpsCertaines(localiserLaMaladie(c, dz.id, localisationDeLaZone(imposee), cat), dz.id), contractOnce, log, cat);
      else if (activeDay === 1 && localisationDue(dz, cat)) {
        defer({ kind: 'localisation-de-maladie', label: diseaseLabel(dz.id, cat), tirage: { forme: c.bodyShape ?? 'humanoide' }, meta: { diseaseName: dz.id } });
      }
      for (const s of activeSymptoms(c)) if ('maladie' in s.origine && s.origine.maladie === dz) cycleDuSymptome(c, s, contractOnce, log, defer, cat);
      // CRB 039 l.153
      for (const { symptomId, incise } of dz.symptoms) {
        const test = incise && structuredClone(entreeDe('symptoms', symptomId, cat)?.incision?.test); // #2097
        if (!test || symptomSuppressed(c, symptomId)) continue;
        defer({
          kind: 'maladie-test-quotidien',
          label: t('step.sujetPrecision', { sujet: symptomLabel(symptomId, cat), precision: diseaseLabel(dz.id, cat) }),
          test: { skill: test.skill },
          difficulty: test.difficulty,
          ...mods,
          meta: { source: { kind: 'maladie', id: dz.id }, symptomId, opsEchec: [{ op: 'grantSymptom', symptom: { id: symptomId as Id<'symptome'> }, disease: { id: dz.id as Id<'maladie'> } }] },
        });
      }
      // LDB 20 l.176 ; CRB 039 l.181
      const de = perteDe(dz, cat);
      if (de && dz.localisation && !symptomSuppressed(c, de.inst.symptomId)) {
        defer({
          kind: 'maladie-perte-localisee',
          label: t('step.sujetPrecision', { sujet: symptomLabel(de.inst.symptomId, cat), precision: diseaseLabel(dz.id, cat) }),
          test: idsDuNoeud(de.perte.test),
          difficulty: de.perte.test.test.difficulty,
          ...mods,
          meta: { diseaseName: dz.id, symptomId: de.inst.symptomId, be: bonusDEndurance, localisation: dz.localisation },
        });
      }
      // EDOC 08 l.104-108 ; #674
      const daily = dz.phase === 'active' ? structuredClone(entreeDe('maladies', dz.id, cat)?.dailyTest) : undefined; // #2097
      if (daily && !symptomSuppressed(c, daily.symptomId)) {
        const difficulty = daily.test.test.difficulty;
        const onFail = opsDeLEchec(daily.test);
        defer({
          kind: 'maladie-test-quotidien',
          label: t('step.sujetPrecision', { sujet: symptomLabel(daily.symptomId, cat), precision: diseaseLabel(dz.id, cat) }),
          test: idsDuNoeud(daily.test),
          difficulty,
          ...mods,
          meta: { source: { kind: 'maladie', id: dz.id }, symptomId: daily.symptomId, opsEchec: dansLaMaladie(onFail, dz.id) },
        });
      }
    },
    finDeDuree(dz) {
      if (dz.endTestPending) return true;
      if (dz.persistDifficulty || declareSaFin(dz.id, cat)) {
        differerLeTestDeFin(c, dz, rng, defer, cat);
        return true;
      }
      snapshotInfectionResidual(c, dz, cat); // MSRC 16 l.138
      return false;
    },
  }, cat);
}

/** Le cycle quotidien de l'instance active `s` de `c` : sa conséquence certaine appliquée dans `log`, ou son Test différé
 *  à `defer`, dont l'échec s'applique au nom de l'origine de `s`. LDB 20 l.145, l.212-215 ; MSRC 16 l.90, l.142 ;
 *  CRB 039 l.195 */
export function cycleDuSymptome(
  c: Combatant, s: SymptomeActif, contractOnce: (name: string) => boolean, log: EntreeDuJournal[], defer: UpkeepDeferTest, cat: Catalogue,
): void {
  const tick = symptomOnTick({ ...s.inst, severity: severiteDuSymptome(c, s) }, cat);
  if (!tick) return;
  const { origine } = s;
  if ('maladie' in origine) {
    const activeDay = origine.maladie.activeDaysElapsed ?? 0;
    if (tick.afterDays != null && activeDay < tick.afterDays) return;
    if (tick.once && activeDay !== tick.afterDays) return;
  }
  if (tick.difficulty == null) {
    const sortie: Applique = [];
    applyOnFailInline(c, origine, tick.onFail, contractOnce, sortie, cat);
    log.push(...sortie);
    return;
  }
  const entite = entiteDeLOrigine(origine);
  defer({
    kind: 'maladie-test-quotidien',
    label: t('step.sujetPrecision', {
      sujet: symptomLabel(s.inst.symptomId, cat),
      precision: 'maladie' in origine ? diseaseLabel(origine.maladie.id, cat) : dataLabel(origine.effet.label),
    }),
    test: tick.test,
    difficulty: tick.difficulty,
    ...('maladie' in origine ? diseaseTestModLines(c, origine.maladie.id, cat) : {}),
    meta: { ...(entite ? { source: entite } : {}), symptomId: s.inst.symptomId, opsEchec: opsDeLOrigine(tick.onFail, origine) },
  });
}

/** Le Test de fin de Durée de `dz`, que `c` doit : celui que déclare la maladie (MDG 14 l.220), tiré au dé si elle le tire
 *  (Lustria 79 l.126), sinon celui de son symptôme Persistant (LDB 20 l.200). `dz` l'attend jusqu'à son issue (`applyDiseasePersist`). */
export function differerLeTestDeFin(c: Combatant, dz: Disease, rng: RNG, defer: UpkeepDeferTest, cat: Catalogue): void {
  const mods = diseaseTestModLines(c, dz.id, cat);
  const declare = declareSaFin(dz.id, cat);
  const tiree = epreuveTiree(dz.id, rng, cat);
  dz.endTestPending = true;
  defer({
    kind: tiree ? 'maladie-epreuve-tiree' : declare ? 'maladie-fin-de-duree' : 'maladie-persistance',
    label: t('dz.endStep', { disease: diseaseLabel(dz.id, cat) }),
    test: tiree ? idsDuSujet(tiree.sujet) : TEST_RESISTANCE,
    difficulty: tiree?.difficulty ?? garanti(dz.persistDifficulty, dz.id, 'difficulté du Test de fin de Durée'),
    ...mods,
    meta: declare ? { diseaseName: dz.id } : { diseaseName: dz.id, symptomId: 'persistant' },
  });
}

/** CRB 039 l.173-175. La plaie porte sa propre Infection. Celle d'une maladie cesse
 *  avec la maladie et ne se soigne pas en pansant la plaie. */
export function infectionsActives(c: Combatant, cat: Catalogue): number {
  if (!plaiesOuvertesActives(cat)) return 0;
  let nombre = infectionsDePlaie(c);
  for (const s of activeSymptoms(c)) if (symptomHasCapability(s.inst.symptomId, 'infectionDePlaie', cat)) nombre++;
  return nombre;
}

/** CRB 038 l.31. L'exposition est consommée à la mise en file. La validation
 *  ne doit surtout pas effacer une nouvelle perte intervenue après minuit. */
export function issueDeLaPlaie(c: Combatant, reussite: boolean): Applique {
  if (reussite || c.dead) return [];
  c.infectionsDePlaie = infectionsDePlaie(c) + 1;
  return [{ sorte: 'plaie', issue: 'infectee', nom: nomDe(c) }];
}

/** CRB 039 l.63-69+173. Une Blessure Purulente déjà contractée compte aussi en incubation. */
export function aggravationDeLInfection(c: Combatant, cat: Catalogue): string | undefined {
  for (const maladie of c.diseases ?? []) {
    const aggravation = entreeDe('maladies', maladie.id, cat)?.aggravationInfection;
    if (aggravation) return aggravation.id;
  }
}

/** CRB 039 l.173-175. Après échec, ni doublon ni immunité ne demandent de dé. */
const BLESSURE_PURULENTE = 'blessure-purulente';

function maladieDeLInfection(c: Combatant, cat: Catalogue) {
  if (c.dead || !infectionsActives(c, cat)) return;
  const aggravation = aggravationDeLInfection(c, cat);
  const id = aggravation ?? BLESSURE_PURULENTE;
  if (!contractionDue(c, id, cat)) return;
  const def = entreeDe('maladies', id, cat);
  if (def) return { def, resorbeUneInfection: aggravation == null };
}

export function tirageDeDureeDeLInfection(c: Combatant, cat: Catalogue) {
  const def = maladieDeLInfection(c, cat)?.def;
  if (!def || def.duration === 'jusquAuTraitement') return;
  const { dice, unit } = def.duration;
  if (dice.n && dice.sides) return { id: def.id, label: diseaseLabel(def.id, cat), spec: dice, unite: t(UNITES_DE_DUREE[unit].label) };
}

/** Contraction immédiate après échec. Seule la formation effective d'une Blessure
 *  Purulente résorbe une Infection de plaie. Une Infection de maladie persiste. */
export function issueDeLInfection(c: Combatant, cat: Catalogue, de?: { id: string; total: number }): Applique {
  const maladie = maladieDeLInfection(c, cat);
  if (!maladie || (de && maladie.def.id !== de.id)) return [];
  const { def, resorbeUneInfection } = maladie;
  let duree = 0;
  if (def.duration !== 'jusquAuTraitement') {
    const { dice } = def.duration;
    if (dice.n && dice.sides && !de) return [];
    duree = dureeEnMinutes(def.duration, de?.total ?? dice.plus ?? 0, cat);
  }
  const sortie = poserLaMaladie(c, maladieAuxTempsConnus(def, 0, duree, cat, c));
  if (resorbeUneInfection && c.infectionsDePlaie) c.infectionsDePlaie--;
  return sortie;
}
