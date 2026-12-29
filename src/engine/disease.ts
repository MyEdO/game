/**
 * Maladies et infections — Livre de base, « Maladies et infections » (20-Maladies et infections.md).
 * Le cycle reçoit ses valeurs de Test de l'appelant. Les conséquences `onFail` passent par
 * `restFlow` et `applyOps`. Le collecteur passif lit les symptômes dans `passifsDeMaladie`.
 *
 * Cycle de vie (l.10-24) : Contraction (Test raté) → Incubation → symptômes ACTIFS → Durée → résolution
 * (`persistance` d'un symptôme : Test de fin, sinon guérison naturelle). Incubation/durée RAW en jours, heures OU
 * minutes (`DiseaseTime`), décomptées en MINUTES écoulées (`vivreLesMaladies`) ; les Tests de cycle RAW
 * « par jour » (symptômes/gangrène) se jouent à chaque minuit (`journeeDesMaladies`).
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
 *    `nausea` (combat).
 */
import type { Id } from '../data/schemas/grammaire/ref';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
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
import { formatDice, type DiceSpec } from './dice';
import { MINUTES_PER_DAY, dayIndex, dureeEnJours, minutesParSemaine } from './clock';
import { avecLeContexteDEtat, evalCondition, flattenFlow, isEffectOp, spellOps, type Condition, type FlowTestNode } from './flowCore';
import type { IssueDeTest } from './issueDeTest';
import { localisationDeLaZone } from './localisations';
import { buildActorView } from './actorView';
import { entreeDeFait, sourceDuLot, type Applique, type IssueDeMaladie, type OpAppliquee } from './faits';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import type { RaisonSansObjet } from './ops/sansObjet';
import type { PsychTrait } from './psychology';
import { traitOctroye } from './psych/opsPsy';
import { t, type MsgKey } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { causeDuDecesDe, fateSaveOrDie } from './fortune';
import type { RegainDeCaracteristique } from '../data/schemas/grammaire/valeurs/des';
import { valeurDeLaReserve } from './talentEffects';
import { caracDeProfil, solderLesPertes } from './characteristics';
import { perteSansCritique, poserLEtat } from './conditions';
import { opsDuPorteur } from './trauma';
import { campOf } from './relations';
import { groupMatch } from './groups';
import { suspendSource, effetsAgissants } from './suspension';
import { traitCapability } from './traits/dispatch';
import {
  activeSymptoms,
  diseasePassiveOps,
  maladieDeclaree,
  plusGrave,
  retarderParLeDestin,
  severiteDuSymptome,
  severiteEffective,
  srcSymptome,
  symptomSuppressed,
  type OrigineDeSymptome,
  type SymptomeActif,
} from './passifsDeMaladie';
import type { DiseaseSymptom, DiseaseTime, DureeDeMaladie } from '../data/schemas/defs/sante/maladies';
import type { SymptomCapabilities } from '../data/schemas/defs/sante/symptoms';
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
} as const satisfies Record<DiseaseTime['unite'], { minutes?: number; label: MsgKey }>;

/** Le temps `time` en MINUTES, son dé tombé à `total`. */
function tempsEnMinutes(time: DiseaseTime, total: number, cat: Catalogue): number {
  return total * (time.unite === 'weeks' ? minutesParSemaine(cat) : UNITES_DE_DUREE[time.unite].minutes);
}
/** Un temps se tire-t-il au dé (sinon sa valeur est son seul `plus`) ? */
const seTire = ({ dice }: DiseaseTime): boolean => dice.n > 0 && dice.sides > 0;
/** Écriture d'affichage : « 1d10 heures », « 3d10+10 jours », « 2 heures » (valeur fixe), « jusqu’au traitement ». */
export function formatDiseaseTime(time: DureeDeMaladie): string {
  if (time === 'jusquAuTraitement') return t('dz.jusquAuTraitement');
  const label = t(UNITES_DE_DUREE[time.unite].label);
  return `${seTire(time) ? formatDice(time.dice) : String(time.dice.plus ?? 0)} ${label}`;
}

/** Un temps que la porte doit encore tirer : l'incubation ou la Durée de la maladie, ou ce qui l'allonge. LDB 20 l.10-14,
 *  l.200 ; EDOC 08 l.92 */
export interface TempsDu { sur: 'incubation' | 'duree' | 'allonge'; temps: DiseaseTime }

/** Le Point de Destin que le porteur peut dépenser avant de contracter la maladie (`repondreParLeDestin`). LRCC 65 l.84 */
export interface DestinDu { sur: 'destin' }

/** Ouvre à la porte ce que la maladie `maladieId` de `p` attend : le dé d'un temps, que `poserLeTemps` reçoit, ou le choix du
 *  Destin, que `repondreParLeDestin` reçoit. */
export type OuvreurDeTemps = (p: PorteurDeMaladies, maladieId: string, du: TempsDu | DestinDu) => void;

/** Le dé du temps `du` de la maladie `maladieId`, tel que la porte le montre. */
export function deDuTemps(maladieId: string, du: TempsDu, cat: Catalogue): { libelle: PlayerText; spec: DiceSpec; unite: string } {
  const disease = diseaseLabel(maladieId, cat);
  const libelle = { incubation: t('dz.deDIncubation', { disease }), duree: t('dz.deDeDuree', { disease }), allonge: t('dz.deDAllonge', { disease }) }[du.sur];
  return { libelle, spec: du.temps.dice, unite: t(UNITES_DE_DUREE[du.temps.unite].label) };
}

/** Diffère à `defer` l'offre du Point de Destin contre la maladie `maladieId`, contractée ou à éviter. LRCC 65 l.84 */
const offrirLeDestin = (defer: UpkeepDeferTest, maladieId: string, contractee: boolean, cat: Catalogue, minute?: number): void =>
  defer({ kind: 'destin-de-maladie', label: t(contractee ? 'dz.destinRetarder' : 'dz.destinEviter', { disease: diseaseLabel(maladieId, cat) }), meta: { diseaseName: maladieId } }, minute);

/** L'ouvreur de l'entretien : chaque temps, et l'offre du Destin, rejoint les Tests que `defer` diffère. */
export const tempsALEntretien = (defer: UpkeepDeferTest, cat: Catalogue): OuvreurDeTemps => (_p, maladieId, du) => {
  if (du.sur === 'destin') return offrirLeDestin(defer, maladieId, false, cat);
  const { libelle, ...de } = deDuTemps(maladieId, du, cat);
  defer({ kind: 'temps-de-maladie', label: libelle, de, meta: { diseaseName: maladieId, tempsDe: du.sur } });
};

/** Un pas daté d'une maladie, en minutes d'horloge : le temps de `depuis` à `jusqua`, dont `auFrais` minutes mangées au frais ;
 *  ou le cycle du jour, à `minuit`, et le soin de ce jour. */
type TempsVecu = { depuis: number; jusqua: number; auFrais: number };
type CycleDuJour = { minuit: number; soigne?: true };
type PasDeMaladie = TempsVecu | CycleDuJour;

/** Instance de maladie portée par un personnage. */
export interface Disease {
  /** id de la maladie (`maladies.json`) — ≠ libellé (résolu à l'affichage via `diseaseLabel`). #598 */
  id: string;
  /** `deLaLocalisation` : posé quand la Localisation tombe (`localiserLaMaladie`), levé avec elle. LDB 20 l.176
   *  `incise` : le symptôme a cessé sous l'incision, jusqu'à l'échec de son Test quotidien. CRB 039 l.153 */
  symptoms: (DiseaseSymptom & { deLaLocalisation?: true; incise?: true })[];
  /** `sequelle` : guérie, elle garde ses seuls symptômes `jusquALaPerte`, sans Durée. LDB 20 l.176 */
  phase: 'incubation' | 'active' | 'sequelle';
  /** Contractée par magie. LDB 43 l.18 */
  magique?: true;
  /** La créature qui l'a transmise (`DiseaseExposure.transmetteur`). MSRC 04 l.227 */
  transmetteur?: TransmetteurDeMaladie;
  /** MINUTES restantes dans la phase courante (incubation, puis durée active). Base = la minute
   *  (`clock.ts`) → une incubation/durée sous-journalière (heures/minutes) est décomptée fidèlement. */
  minutesLeft: number;
  /** Durée active EN MINUTES (mémorisée pendant l'incubation pour la basculer une fois l'incubation finie). */
  durationMinutes: number;
  /** Ce qui la clôt à la place de la Durée de sa fiche et du Test qui la suit : son seul `traitement`, ou l'`echeance` du temps
   *  que lui a donné sa contraction. MSR 08 l.74 ; LDB 20 l.13 ; VDM 12 l.916 */
  fin?: 'traitement' | 'echeance';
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
  /** Combien de fois elle a déjà duré au-delà de sa Durée (`prolongations`, `maladies.json`). FOH 48 l.17, l.33 */
  prolongee?: number;
  /** Ce qu'un remède pris lui évite (op `remedeDeMaladie`) : durer au-delà de sa Durée, ou les suites de ses
   *  prolongations. FOH 48 l.29 */
  remedes?: Extract<GameOp, { op: 'remedeDeMaladie' }>['evite'][];
  /** Rang de la dernière phase de `suite` (`maladies.json`) atteinte, absent pendant la première. Lustria 79 l.17-19 */
  etape?: number;
  /** Jours pleins écoulés en PHASE ACTIVE — cadence les cycles `onTick.afterDays`/`once` (Vers de carie
   *  J+7, Vers du Reik éclatement au 7ᵉ jour, MSRC 16). Incrémenté à chaque journée pleine active. */
  activeDaysElapsed?: number;
  /** Minute d'horloge jusqu'où elle a vécu, absente tant qu'aucun pas d'horloge ne l'a suivie ; un pas en `attente` ne l'avance
   *  pas. LDB 20 l.10-14 */
  vecueJusqua?: number;
  /** MINUTES totales écoulées depuis la CONTRACTION (toutes phases) — base de la rampe « −5 par période
   *  complète de 30 jours d'infection » des passifs d'infection (Vers du Reik, MSRC 16 l.132). */
  infectedMinutes?: number;
  /** Localisation de la maladie, tirée à la porte ou imposée par l'instance (`localiserLaMaladie`). MSRC 16 l.134 ;
   *  LDB 20 l.176 ; Lustria 79 l.105 */
  localisation?: HitLocation;
  /** Le tirage de sa Localisation est déjà remis à la porte. LDB 20 l.176 */
  localisationDemandee?: true;
  /** Ce que la porte doit encore tirer ou offrir, dans l'ordre : tant qu'il en reste, la maladie ne vit pas ses pas de
   *  temps, qui l'attendent (`attente`). */
  tempsDus?: (TempsDu | DestinDu)[];
  /** Les pas écoulés pendant qu'un temps ou le Test de fin de Durée est dû, dans l'ordre, vécus une fois le dû levé
   *  (`rejouerLAttente`). */
  attente?: PasDeMaladie[];
}

/** Régime de bord d'un porteur. MDG 14 l.230-232 */
export interface RegimeDeBord {
  /** Minutes de vivre frais mangé, à décompter de la Durée d'une maladie à `dureeAuFrais` au fil de l'horloge
   *  (`noterLeRepas` les acquiert, `vivreLesMaladies` les consomme). MDG 14 l.232 */
  minutesAuFrais?: number;
  /** Jours sans vivre frais, à terre comme en mer, remis à 0 par un vivre frais mangé (`noterLeRepas`). */
  joursSansVivreFrais: number;
  /** Le vivre qui lasse (`lassitude`) mangé seul ces derniers jours, et depuis combien de jours de suite (`noterLeRepas`). SYL 16 l.72 */
  vivreSeul?: { vivre: Id<'trapping'>; jours: number };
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

/** Une maladie portée dont la Durée ne s'écoule pas : elle dure jusqu'à son traitement. MSR 08 l.74 ; LDB 20 l.13 */
export const sansEcheance = (dz: Disease): boolean => dz.fin === 'traitement';

/** La maladie `id` ne finit-elle qu'avec son porteur ? LRCC 65 l.72, l.84 */
export const dureJusquALaMort = (id: string, cat: Catalogue = catalogueDuProcessus()): boolean => !!entreeDe('maladies', id, cat)?.jusquALaMort;

/** `p` a-t-il un Point de Destin à dépenser contre la maladie `id` ? LRCC 65 l.84 */
const aUnDestinContre = (p: PorteurDeMaladies, id: string, cat: Catalogue): boolean =>
  !!entreeDe('maladies', id, cat)?.destin && p.kind === 'heros' && 'fate' in p && valeurDeLaReserve(p as Combatant, 'fate') > 0;

export function diseaseDefs(cat: Catalogue = catalogueDuProcessus()): Record<string, EntreeDuDataset<'maladies'>> {
  return indexDesMaladies(cat);
}

const RESISTANCE_DE_CONTRACTION = { skill: { id: 'resistance' }, characteristic: 'endurance' } as const;

/** LDB 20 l.25, l.41, l.51, l.64, l.90 ; LDB 16 l.105 */
export function sujetDeContraction(disease: string, cat: Catalogue = catalogueDuProcessus()): SujetContextualise {
  return { ...(entreeDe('maladies', disease, cat)?.testDeContraction ?? RESISTANCE_DE_CONTRACTION), disease, contexte: 'contraction' };
}

/** Un Test contre une maladie : ce qu'il teste et sa Difficulté. */
export interface EpreuveDeMaladie { sujet: SujetContextualise; difficulty: Difficulty }

/** La maladie `id` tire-t-elle son épreuve au dé (`epreuveTiree`) ? Lustria 79 l.111-126 */
export const tireSonEpreuve = (id: string, cat: Catalogue): boolean => !!entreeDe('maladies', id, cat)?.epreuveTiree;

/** L'épreuve que tire la maladie `id` au dé tombé à `total`. Lustria 79 l.111-126 */
export function epreuveAuDe(id: string, total: number, cat: Catalogue): EpreuveDeMaladie {
  const { entries } = garanti(entreeDe('maladies', id, cat)?.epreuveTiree, id, 'épreuve tirée');
  const { test: { skill, difficulty } } = findTableEntry(entries, total);
  return { sujet: { skill, disease: id, contexte: 'contraction' }, difficulty };
}

/** Ce que la maladie `id` est chez `porteur` : la première rangée de `selonLePorteur` à laquelle il répond, sinon ce que
 *  déclare la maladie. FOH 48 l.7, l.15 */
function maladieChez(id: string, porteur: PorteurDeMaladies | undefined, cat: Catalogue): Pick<EntreeDuDataset<'maladies'>, 'contractDifficulty' | 'symptoms'> | undefined {
  const def = entreeDe('maladies', id, cat);
  return (porteur && def?.selonLePorteur?.find((r) => repond(porteur, r.porteur, cat))) ?? def;
}

/** La Difficulté de Contraction de la maladie `id` pour `porteur`. LDB 20 l.25 ; FOH 48 l.7 */
export const difficulteDeContraction = (id: string, porteur: PorteurDeMaladies, cat: Catalogue): Difficulty =>
  garanti(maladieChez(id, porteur, cat)?.contractDifficulty, id, 'Difficulté de contraction');

/** Le Test de Contraction de la maladie `id`, qui ne le tire pas au dé (`tireSonEpreuve`), pour `porteur`. LDB 20 l.25 */
export const epreuveDeContraction = (id: string, porteur: PorteurDeMaladies, cat: Catalogue): EpreuveDeMaladie =>
  ({ sujet: sujetDeContraction(id, cat), difficulty: difficulteDeContraction(id, porteur, cat) });

/** Le symptôme de `symptoms` qui déclare une `persistance`, et ce champ. LDB 20 l.200 */
function persistanceDe(symptoms: readonly DiseaseSymptom[], cat: Catalogue) {
  for (const inst of symptoms) {
    const persistance = entreeDe('symptoms', inst.symptom, cat)?.persistance;
    if (persistance) return { inst, persistance };
  }
  return undefined;
}

/** La difficulté du Test de fin de Durée de la maladie `id` : celle que porte son symptôme à `persistance` parmi `symptoms`,
 *  sinon celle qu'elle déclare (`endTestDifficulty`). LDB 20 l.200 ; MDG 14 l.220 */
const difficulteDePersistance = (id: string, symptoms: readonly DiseaseSymptom[], cat: Catalogue): Difficulty | undefined =>
  persistanceDe(symptoms, cat)?.inst.difficulty ?? entreeDe('maladies', id, cat)?.endTestDifficulty;

/** Ce que l'op `contractDisease` dit de la maladie qu'elle donne : son incubation et sa Durée, absentes celles de la
 *  maladie, et si elle la contracte. LDB 20 l.27, l.200 ; EDOC 08 l.92 */
type Contraction = Pick<Extract<GameOp, { op: 'contractDisease' }>, 'incubation' | 'duration' | 'contraction'>;
type TempsDeLaContraction = Pick<Contraction, 'incubation' | 'duration'>;

/** Les symptômes que la maladie `id` donne à `porteur`, hors ceux dont la Condition `epargne` lui répond. LSS 61 l.109 ;
 *  FOH 48 l.15 */
const symptomesChez = (id: string, porteur: PorteurDeMaladies | undefined, cat: Catalogue): DiseaseSymptom[] =>
  (maladieChez(id, porteur, cat)?.symptoms ?? []).flatMap(({ epargne, ...s }) => (epargne && porteur && repond(porteur, epargne, cat) ? [] : [s]));

/** La maladie `id` neuve, à l'incubation et à la Durée données, sinon celles de sa donnée, dues si elles se tirent
 *  (`tempsDus`) ; ses symptômes sont ceux de `porteur` (`symptomesChez`). LDB 20 l.10-14, l.27 */
export function contractDisease(
  id: string,
  opts: TempsDeLaContraction & { porteur?: PorteurDeMaladies } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Disease | null {
  const def = entreeDe('maladies', id, cat);
  if (!def) return null;
  const { porteur, incubation = def.incubation, duration = def.duration } = opts ?? {};
  const symptoms = symptomesChez(id, porteur, cat);
  const dz: Disease = {
    id: def.id, symptoms, phase: 'incubation', minutesLeft: 0, durationMinutes: 0,
    persistDifficulty: difficulteDePersistance(def.id, symptoms, cat),
  };
  if (incubation !== 'instant') inscrireLeTemps(dz, { sur: 'incubation', temps: incubation }, cat);
  if (!dz.tempsDus && dz.minutesLeft <= 0) dz.phase = 'active';
  if (duration === 'jusquAuTraitement') dz.fin = 'traitement';
  else inscrireLeTemps(dz, { sur: 'duree', temps: duration }, cat);
  return dz;
}

/** La maladie `id` que `p` contracte aux temps `temps` (`contractDisease`) : une Durée que donne la contraction la clôt à son
 *  échéance, sans Test ni suite, sauf si elle dure jusqu'à la mort ; `p` peut d'abord l'éviter par le Destin (`DestinDu`).
 *  VDM 12 l.916 ; LRCC 65 l.72, l.84 */
function maladieContractee(p: PorteurDeMaladies, id: string, temps: TempsDeLaContraction, cat: Catalogue): Disease | null {
  const duration = dureJusquALaMort(id, cat) ? undefined : temps.duration;
  const dz = contractDisease(id, { porteur: p, incubation: temps.incubation, duration }, cat);
  if (dz && duration) {
    dz.fin = 'echeance';
    delete dz.persistDifficulty;
  }
  if (dz && aUnDestinContre(p, id, cat)) dz.tempsDus = [{ sur: 'destin' }, ...(dz.tempsDus ?? [])];
  return dz;
}

/** L'entrée de la contraction de `dz` par `p`, tue tant que le Destin peut l'éviter. LRCC 65 l.84 */
const entreeDeLaContraction = (p: PorteurDeMaladies, dz: Disease): EntreeDuJournal[] =>
  (dz.tempsDus?.[0]?.sur === 'destin' ? [] : [entreeDeMaladie(p, dz.id, { issue: 'contractee', valeur: 1 })]);

/** La maladie `id` que `p` porte en incubation, et qu'une contraction aux temps `temps` dit instantanée, se déclare. Mute `p`.
 *  LDB 20 l.27, l.200 */
function declarerSurLeChamp(p: PorteurDeMaladies, id: string, { incubation }: TempsDeLaContraction): EntreeDuJournal[] {
  const dz = incubation === 'instant' ? p.diseases?.find((d) => d.id === id) : undefined;
  return dz ? declareDisease(p, dz) : [];
}

/** Inscrit le temps `du` à `dz` : dû à la porte s'il se tire, compté sur-le-champ sinon ; rend les minutes comptées. */
function inscrireLeTemps(dz: Disease, du: TempsDu, cat: Catalogue): number {
  if (!seTire(du.temps)) return compterLeTemps(dz, du, du.temps.dice.plus ?? 0, cat);
  dz.tempsDus = [...(dz.tempsDus ?? []), structuredClone(du)];
  return 0;
}

/** Compte à `dz` le temps `du` tombé à `total` ; rend ses minutes. L'incubation repousse la déclaration ; une Durée ou une
 *  allonge s'ajoute à la Durée, et à ce qui en reste une fois la maladie déclarée. LDB 20 l.10-14, l.200 */
function compterLeTemps(dz: Disease, du: TempsDu, total: number, cat: Catalogue): number {
  const minutes = tempsEnMinutes(du.temps, total, cat);
  if (du.sur === 'incubation') dz.minutesLeft += minutes;
  else {
    dz.durationMinutes += minutes;
    if (maladieDeclaree(dz)) dz.minutesLeft += minutes;
  }
  return minutes;
}

/** `dz` attend-elle un temps que la porte tire ou l'issue de son Test de fin de Durée ? LDB 20 l.10-14, l.200 */
const enSuspens = (dz: Disease): boolean => !!dz.tempsDus?.length || !!dz.endTestPending;

/** La minute jusqu'où `dz` a vécu, ses pas en attente compris. */
export const suivieJusqua = (dz: Disease): number | undefined => {
  const dernier = dz.attente?.[dz.attente.length - 1];
  if (!dernier) return dz.vecueJusqua;
  return 'minuit' in dernier ? dernier.minuit : dernier.jusqua;
};

/** L'incubation de `dz` attend-elle encore son dé ? LDB 20 l.10 */
export const incubationDue = (dz: Disease): boolean => dz.phase === 'incubation' && !!dz.tempsDus?.some((du) => du.sur === 'incubation');

/** Ouvre le premier temps que `dz` attend de la porte ; aucun s'il n'en doit pas. */
const ouvrirLeTempsDu = (p: PorteurDeMaladies, dz: Disease, ouvrir: OuvreurDeTemps): void => {
  if (dz.tempsDus?.length) ouvrir(p, dz.id, dz.tempsDus[0]);
};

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
 *  maladie portée. MSRC 04 l.227 ; LDB 72 l.28 ; MSRC 16 l.132 ; CRB 039 l.29 ; CRB 024 l.50-54 */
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
  const PERIOD = 30 * MINUTES_PER_DAY; // MSRC 16 l.132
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
  // ver », MSRC 16 l.132) : magnitude ≥ 0 stockée sur le porteur, retranchée aux Tests (pénalité négative).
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
/** MSRC 16 l.132 */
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

/** LDB 20 l.145, l.159, l.212-215 ; MSRC 16 l.84, l.136 */
export function symptomOnTick(
  inst: DiseaseSymptom,
  cat: Catalogue = catalogueDuProcessus(),
): CycleQuotidien | undefined {
  const tick = structuredClone(entreeDe('symptoms', inst.symptom, cat)?.onTick); // #2097
  if (!tick) return undefined;
  const cadence = {
    ...(tick.afterDays !== undefined ? { afterDays: dureeEnJours(tick.afterDays, cat) } : {}),
    ...(tick.once !== undefined ? { once: tick.once } : {}),
  };
  if (!tick.test) return { onFail: enOpsCertaines(tick.ops ?? [], inst.symptom), ...cadence };
  const bySeverity = inst.gravite && tick.difficultyBySeverity?.[inst.gravite];
  const difficulty = bySeverity || tick.test.test.difficulty;
  return { difficulty, test: idsDuNoeud(tick.test, cat), onFail: opsDeLEchec(tick.test), ...cadence };
}

/** Ce que testent les deux jets du cycle que la DONNÉE ne porte pas en nœud (la machinerie stateful les
 *  fabrique) : la Gangrène (`LDB 20 l.176`) et la fin de Durée d'une infection persistante
 *  (`LDB 20 l.200`) — tous deux « Test de Résistance ». */
export const TEST_RESISTANCE: TestIds = Object.freeze({ skill: { id: 'resistance' } }); // #2097

/** Ce que le nœud NOMME comme testé — la forme que le producteur DIT à la porte (`UpkeepDeferTest.test`),
 *  qui en tire la valeur (`testValue`). MSRC 16 l.84 : le ver de carie teste l'Endurance NUE,
 *  LDB 20 l.145/l.212 : Blessé et Toxine testent la Compétence Résistance. */
export function idsDuNoeud(node: FlowTestNode, cat: Catalogue): TestIds {
  const { contexte } = avecLeContexteDEtat(node, cat).test;
  return { ...idsDuSujet(node.test), ...(contexte ? { contexte } : {}) };
}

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
/** Les ops d'un symptôme de `maladieId` : l'`aggravateSymptom` et le `contractDisease` sans maladie visent la sienne, et non
 *  la première qui porte le symptôme (`aggravateDiseaseSymptom`). #7047 ; LDB 20 l.200 */
export const dansLaMaladie = <O extends GameOp>(ops: readonly O[], maladieId: string): O[] =>
  ops.map((op) => (op.op === 'aggravateSymptom' || op.op === 'contractDisease' ? Object.assign({}, op, { disease: op.disease ?? { id: maladieId as Id<'maladie'> } }) : op));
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
/** Contracte la maladie `id`, aux temps `temps`, au fil d'un cycle. */
type ContracterAuCycle = (id: string, temps: TempsDeLaContraction) => void;

/** La conséquence certaine `onFail` du cycle de l'instance d'origine `origine`, appliquée sans jet ni `applyOps` (en-tête du
 *  module). MSRC 16 l.95, l.136 ; LDB 20 l.159 ; `OpDuCycleCertain` (engine/opsDuCycleCertain) */
function applyOnFailInline(
  c: Combatant, origine: OrigineDeSymptome, onFail: readonly OpDuCycleCertain[], contractOnce: ContracterAuCycle, sortie: Applique, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): void {
  const source = sourceDeLOrigine(origine);
  for (const op of opsDeLOrigine(onFail, origine)) {
    if (c.dead) return;
    switch (op.op) {
      case 'aggravateSymptom':
        if (aggravateDiseaseSymptom(c, op, source, sortie) === 'deja' && op.sinon?.length) applyOnFailInline(c, origine, op.sinon, contractOnce, sortie, cat, perdre);
        break;
      case 'grantSymptom': sortie.push(...grantDiseaseSymptom(c, op, source)); break;
      case 'contractDisease': contractOnce(op.disease.id, op); break;
      case 'kill': fateSaveOrDie(c, causeDuDecesDe(source.entite), null, false, sortie, cat); break;
      case 'wounds': perdre(c, { blessures: op.amount, lieu: 'corps', auteur: null, mitigation: 'sans', source }, sortie); break;
      case 'charDamage': sortie.push(...perdreDeLaCaracteristique(c, op, source, cat)); break;
      // LDB 16 l.115, l.7
      case 'condition': sortie.push(...poserLEtat(c, op.id.id, op.value ?? 1, cat, { auteur: null, source })); break;
    }
  }
}

/** Issue d'un changement d'échelon de sévérité : `bouge` (l'échelon vient de bouger), `deja` (le symptôme est porté à
 *  l'échelon visé, seul à ouvrir l'échelon suivant), `absent` (la maladie ou le symptôme n'est pas porté). EDOC 08 l.104-108 ;
 *  LDB 20 l.159 */
export type IssueAggravation = 'bouge' | 'deja' | 'absent';

/** La perte permanente de Caractéristique `op`, jamais sous 0 au profil (`caracDeProfil`). MSRC 16 l.88-97 */
export function perdreDeLaCaracteristique(
  c: Combatant, op: Omit<Extract<GameOp, { op: 'charDamage' }>, 'amount'> & { amount: number }, source: SourceDuFait | undefined, cat: Catalogue,
): Applique {
  const amount = Math.min(op.amount, Math.max(0, caracDeProfil(c, op.characteristic, cat)));
  if (amount <= 0) return [];
  c.characteristics[op.characteristic] -= amount;
  if (op.regain) c.caracteristiquesPerdues = [...(c.caracteristiquesPerdues ?? []), { characteristic: op.characteristic, reste: amount, regain: op.regain }];
  return [entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { ...op, amount }, valeur: 1 }, source)];
}

/** Chaque perte de `c` qui se regagne en rend `combien`, sans dépasser ce qu'il en reste. Mute `c`. LRCC 23 l.303 */
export function regagnerLesCaracteristiques(c: Combatant, combien: (regain: RegainDeCaracteristique, rang: number) => number): Applique {
  const sortie: Applique = [];
  const gains = (c.caracteristiquesPerdues ?? []).map((perte, rang) => ({ ...perte, gain: Math.min(perte.reste, Math.max(0, combien(perte.regain, rang))) }));
  for (const { characteristic, gain } of gains) {
    if (gain <= 0) continue;
    c.characteristics[characteristic] += gain;
    solderLesPertes(c, characteristic, gain);
    sortie.push(entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'charMod', characteristic, mod: gain }, valeur: 1 }));
  }
  return sortie;
}

/** Le fait du symptôme posé par l'op `op` sur `c`, dont la source est `source`. */
const entreeDeSymptome = (c: Combatant, op: OpAppliquee, source: SourceDuFait | undefined): EntreeDuJournal =>
  entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op, valeur: 1 }, source);

/** L'instance que vise l'op `o` : celle de sa maladie `disease`, sinon la première instance active de `c` qui porte le
 *  symptôme. */
function instanceVisee(c: Combatant, o: Extract<GameOp, { op: 'aggravateSymptom' }>): SymptomeActif | undefined {
  if (!o.disease) return activeSymptoms(c).find((s) => s.inst.symptom === o.symptom.id);
  const maladie = (c.diseases ?? []).find((d) => d.id === o.disease!.id);
  const inst = maladie?.symptoms.find((s) => s.symptom === o.symptom.id);
  return maladie && inst && { inst, origine: { maladie } };
}

/** EDOC 08 l.104 ; CRB 039 l.147 */
export function aggravateDiseaseSymptom(
  c: Combatant, o: Extract<GameOp, { op: 'aggravateSymptom' }>, source: SourceDuFait | undefined, a: Applique,
): IssueAggravation {
  const visee = instanceVisee(c, o);
  if (!visee) return 'absent';
  if (visee.inst.gravite === o.gravite) return 'deja';
  const aggravee = { ...visee.inst, gravite: o.gravite };
  const { origine } = visee;
  if ('effet' in origine) origine.effet.grantedSymptom = aggravee;
  else origine.maladie.symptoms = origine.maladie.symptoms.map((s) => (s === visee.inst ? aggravee : s));
  const { sinon: _echelonSuivant, ...op } = 'maladie' in origine ? { ...o, disease: { id: origine.maladie.id as Id<'maladie'> } } : o;
  a.push(entreeDeSymptome(c, op, source));
  return 'bouge';
}

/** LDB 20 l.159 */
export function attenuateDiseaseSymptom(c: Combatant, diseaseId: string, symptomId: string, duration: Duration, label: string): IssueAggravation {
  const dz = (c.diseases ?? []).find((d) => d.id === diseaseId);
  const inst = dz?.symptoms.find((s) => s.symptom === symptomId);
  if (!dz || !inst) return 'absent';
  if (!severiteEffective(c, diseaseId, inst)) return 'deja';
  c.activeEffects = [
    ...(c.activeEffects ?? []).filter((e) => !(e.attenuatedSymptom?.disease === diseaseId && e.attenuatedSymptom?.symptom === symptomId)),
    { label, bonus: 0, duration, attenuatedSymptom: { disease: diseaseId, symptom: symptomId } },
  ];
  return 'bouge';
}

/** Le symptôme `symptomId` de `c`, suspendu `rounds` Rounds, revient d'un degré par Round : chaque degré de sa gravité lui
 *  laisse un Round d'atténuation de plus. FOH 48 l.23 */
export function revenirParPalier(c: Combatant, symptomId: string, rounds: number, label: string): void {
  for (const dz of (c.diseases ?? []).filter(maladieDeclaree)) {
    const inst = dz.symptoms.find((s) => s.symptom === symptomId);
    if (!inst) continue;
    c.activeEffects = (c.activeEffects ?? []).filter((e) => !(e.duration.scale === 'rounds' && e.attenuatedSymptom?.disease === dz.id && e.attenuatedSymptom.symptom === symptomId));
    const gravite = severiteEffective(c, dz.id, inst);
    const paliers = gravite === 'grave' ? 2 : gravite === 'moderee' ? 1 : 0;
    for (let n = 1; n <= paliers; n++) {
      c.activeEffects = [...(c.activeEffects ?? []), { label, bonus: 0, duration: { scale: 'rounds', left: rounds + n }, attenuatedSymptom: { disease: dz.id, symptom: symptomId } }];
    }
  }
}

/** EDOC 08 l.106-108 ; CRB 039 l.153 */
export function grantDiseaseSymptom(
  c: Combatant, o: Extract<GameOp, { op: 'grantSymptom' }> & { disease: NonNullable<Extract<GameOp, { op: 'grantSymptom' }>['disease']> }, source: SourceDuFait | undefined,
): Applique {
  const dz = (c.diseases ?? []).find((d) => d.id === o.disease.id);
  if (!dz || dz.symptoms.some((s) => s.symptom === o.symptom.id && !s.incise && !s.deLaLocalisation)) return [];
  dz.symptoms = [...dz.symptoms.filter((s) => s.symptom !== o.symptom.id), { symptom: o.symptom.id, ...(o.gravite ? { gravite: o.gravite } : {}) }];
  const { durationMinutes: _sansDureePropre, durationHours: _ni, ...pose } = o;
  return [entreeDeSymptome(c, structuredClone(pose), source)]; // #2097
}

/** Un symptôme (par id) porte-t-il la capacité `cap` (lue sur sa donnée) ? */
function symptomHasCapability(symptomId: string, cap: keyof SymptomCapabilities, cat: Catalogue): boolean {
  return !!entreeDe('symptoms', symptomId, cat)?.capabilities?.[cap];
}
/** Une maladie porte-t-elle un symptôme à la capacité `cap` ? */
export function diseaseHasCapability(dz: Disease, cap: keyof SymptomCapabilities, cat: Catalogue = catalogueDuProcessus()): boolean {
  return dz.symptoms.some((s) => symptomHasCapability(s.symptom, cap, cat));
}
/** Les minutes de vie commune qui valent un Test de Contraction à qui côtoie le porteur de `dz` : l'heure d'un symptôme
 *  contagieux, la règle `maladie-contact-heures` d'une maladie qui passe par contact ; `undefined` : elle ne se transmet pas
 *  ainsi entre porteurs, telle celle qui se teste en fin de jour (`exposeSesProches`). LDB 20 l.206 ; MSR 08 l.72 ;
 *  EDO 11 l.113 ; LRCC 65 l.59 */
export function cadenceDeContagion(dz: Disease, cat: Catalogue): number | undefined {
  if (sExposeAuJour(dz.id, cat)) return undefined;
  if (diseaseHasCapability(dz, 'contagious', cat)) return 60;
  return entreeDe('maladies', dz.id, cat)?.contagionParContact ? regle('maladie-contact-heures', cat) * 60 : undefined;
}
/** L'exposition à la maladie `id` se teste-t-elle une fois, à la fin de chaque jour ? LRCC 65 l.59 */
export const sExposeAuJour = (id: string, cat: Catalogue): boolean => !!entreeDe('maladies', id, cat)?.expositionQuotidienne;

/** L'exposition que `dz` vaut à qui partage la vie de son porteur, dès ses symptômes requis ; aucune sinon. LRCC 65 l.63 */
export function exposeSesProches(dz: Disease, cat: Catalogue): Extract<GameOp, { op: 'exposeDisease' }> | undefined {
  const malade = entreeDe('maladies', dz.id, cat)?.expositionQuotidienne?.find((s) => s.symptomes !== undefined);
  if (malade?.symptomes === undefined || !maladieDeclaree(dz) || dz.symptoms.length < malade.symptomes) return undefined;
  return { op: 'exposeDisease', disease: { id: dz.id as Id<'maladie'> }, difficultyShift: malade.difficultyShift };
}

/** L'op `exposeDisease` `o` telle que l'expose `source`, que la maladie peut nommer (`expositionQuotidienne`).
 *  LRCC 65 l.61-66 */
export function exposeeParSaSource(o: Extract<GameOp, { op: 'exposeDisease' }>, source: Combatant | undefined, cat: Catalogue): Extract<GameOp, { op: 'exposeDisease' }> {
  const rangee = entreeDe('maladies', o.disease.id, cat)?.expositionQuotidienne?.find((r) => r.creatures?.some((id) => id === source?.creatureId));
  return rangee ? { ...o, difficultyShift: (o.difficultyShift ?? 0) + rangee.difficultyShift } : o;
}

/** Le combattant a-t-il une maladie ACTIVE portant la capacité `cap` ? (Nausée, Contagion…) */
export function hasActiveCapability(c: Combatant, cap: keyof SymptomCapabilities, cat: Catalogue = catalogueDuProcessus()): boolean {
  return symptomeALaCapacite(c, cap, cat) !== undefined;
}

/** Le symptôme actif de `c` qui porte la capacité `cap`, en entité source ; aucun sans lui. */
export function symptomeALaCapacite(c: Combatant, cap: keyof SymptomCapabilities, cat: Catalogue = catalogueDuProcessus()): EffectSource | undefined {
  const s = activeSymptoms(c).find((x) => symptomHasCapability(x.inst.symptom, cap, cat));
  return s && { kind: 'symptome', id: s.inst.symptom };
}

/** Pourquoi un Test de Contraction de `diseaseName` ne tomberait pas pour `c` : il la porte déjà, il en est immunisé, ou
 *  il ne répond pas à la Condition `neToucheQue` de la maladie ou répond à `epargne`, que le porteur sans fiche (équipage collectif) ne remplit
 *  jamais ; `null` s'il tombe. `magique` : la source l'est, ou elle est déjà jugée ; toute autre laisse indemne un porteur
 *  d'`etatsDeSourceMagique` (VDM 13 l.518). Sépare la DÉCISION du jet (pour différer en cascade) de sa résolution. LDB 20 l.127 ;
 *  Lustria 79 l.101, l.111, l.134 */
export function contractionSansObjet(c: PorteurDeMaladies, diseaseName: string, cat: Catalogue, magique = false): Extract<RaisonSansObjet, { op: 'contractDisease' }> | null {
  const sans = (cause: 'porteur' | 'immunise' | 'horsDeSaCible') => ({ op: 'contractDisease' as const, maladie: diseaseName, cause });
  if ((c.diseases ?? []).some((d) => d.id === diseaseName && d.phase !== 'sequelle')) return sans('porteur');
  if (!magique && 'traits' in c && traitCapability((c as Combatant).traits, 'etatsDeSourceMagique', cat)) return sans('immunise');
  const suite = entreeDe('maladies', diseaseName, cat)?.apresGuerison;
  if (survecue(c, diseaseName) && (suite === 'immunite' || suite === 'accoutumance')) return sans('immunise');
  if ('characteristics' in c && opsDuPorteur(c as Combatant, 'issueDuTest', cat).some(({ plancher, diseases }) => plancher !== undefined && diseases?.some((id) => id === diseaseName))) return sans('immunise'); // CRB 070 l.475
  if (!('characteristics' in c) && dureJusquALaMort(diseaseName, cat)) return sans('horsDeSaCible'); // #3040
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
export const contractionDue = (c: PorteurDeMaladies, diseaseName: string, cat: Catalogue, magique = false): boolean =>
  contractionSansObjet(c, diseaseName, cat, magique) === null;

/** Pourquoi une EXPOSITION à `diseaseName` le jour `jour` ne demanderait pas de Test à `c` : l'état du porteur
 *  (`contractionSansObjet`), ou une protection de ce jour (`protegerDeLaMaladie`). Un porteur d'`etatsDeSourceMagique` ne
 *  retient d'exposition que magique (op `exposeDisease`) : `retenue` le dit de celle que son Test a déjà ôtée de sa liste. CRB 039 l.29, l.201 ; LDB 09 l.265 ; VDM 13 l.518 */
export function expositionSansObjet(c: PorteurDeMaladies, diseaseName: string, jour: number, cat: Catalogue, retenue = false): Extract<RaisonSansObjet, { op: 'contractDisease' }> | null {
  const enListe = 'diseaseExposure' in c && !!(c as Combatant).diseaseExposure?.some((e) => e.disease === diseaseName);
  const etat = contractionSansObjet(c, diseaseName, cat, retenue || enListe);
  if (etat) return etat;
  return (c.protectionsDeMaladie ?? []).some((p) => p.maladie === diseaseName && p.jour === jour)
    ? { op: 'contractDisease', maladie: diseaseName, cause: 'protege' }
    : null;
}

/** Une exposition à `diseaseName` le jour `jour` demanderait-elle un Test à `c` (`expositionSansObjet`) ? */
export const expositionDue = (c: PorteurDeMaladies, diseaseName: string, jour: number, cat: Catalogue, retenue = false): boolean =>
  expositionSansObjet(c, diseaseName, jour, cat, retenue) === null;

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
 *  (`contractionDue`), aux temps `temps`, sinon ceux de sa donnée ; `transmetteur`, la créature qui l'a transmise.
 *  LDB 20 l.10-14, l.27, l.127-129 ; MSRC 04 l.227 */
function contracter(p: PorteurDeMaladies, id: string, ouvrir: OuvreurDeTemps, temps: TempsDeLaContraction, cat: Catalogue, transmetteur?: TransmetteurDeMaladie): Applique {
  if (!contractionDue(p, id, cat, true)) return [];
  const dz = maladieContractee(p, id, temps, cat);
  if (!dz) return [];
  if (transmetteur) dz.transmetteur = transmetteur;
  p.diseases = [...(p.diseases ?? []), dz];
  ouvrirLeTempsDu(p, dz, ouvrir);
  return entreeDeLaContraction(p, dz);
}

/** L'issue d'un Test de Contraction de `diseaseName` jeté le jour `jour` : la réussite d'un survivant le protège du
 *  reste du jour, ou accoutume `c`. LDB 20 l.10-14 ; EDO 11 l.230 ; MSRC 16 l.49-57 ; CRB 039 l.29 ; Lustria 79 l.126 */
export function applyContraction(
  c: PorteurDeMaladies,
  diseaseName: string,
  success: boolean,
  ouvrir: OuvreurDeTemps,
  jour: number,
  opts: { instant?: boolean; transmetteur?: TransmetteurDeMaladie } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Applique {
  if (!success) return contracter(c, diseaseName, ouvrir, opts?.instant ? { incubation: 'instant' } : {}, cat, opts?.transmetteur);
  if (survivantAvecAvantage(c, diseaseName, cat)) protegerDeLaMaladie(c, [diseaseName], jour);
  accoutumer(c, diseaseName, cat);
  return [];
}

/** LDB 20 l.145, l.176 */
export function diseaseBlesseCount(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const origines = activeSymptoms(c).filter((s) => symptomHasCapability(s.inst.symptom, 'blocksHealing', cat)).map((s) => ('maladie' in s.origine ? s.origine.maladie : s.origine.effet));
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

/** Les `expositions` à éprouver sur-le-champ (`dues`), et celles que la fin du jour éprouve (`duJour`), absentes s'il n'y en a
 *  pas. LRCC 65 l.59 */
export function trierLesExpositions(expositions: readonly DiseaseExposure[] | undefined, cat: Catalogue): { dues: DiseaseExposure[]; duJour?: DiseaseExposure[] } {
  const duJour = (expositions ?? []).filter((e) => sExposeAuJour(e.disease, cat));
  return { dues: (expositions ?? []).filter((e) => !duJour.includes(e)), ...(duJour.length ? { duJour } : {}) };
}

/** Contraction par `c` de la maladie `name` (`contracter`) ou, déjà porteur, ré-exposition, que prolonge
 *  `reExposition.prolonge` et qui la déclare si elle est instantanée (`declarerSurLeChamp`) ; `contraction: false` ne contracte rien et prolonge la maladie portée de `duration`, sinon
 *  de `reExposition.prolonge`. Mute `c.diseases`. EDOC 08 l.92, l.122 ; LDB 20 l.200 */
export function contractDiseaseOnce(
  c: PorteurDeMaladies,
  name: string,
  ouvrir: OuvreurDeTemps,
  contraction: Contraction | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Applique {
  const portee = (c.diseases ?? []).find((d) => d.id === name && d.phase !== 'sequelle');
  if (portee) {
    const temps = (contraction?.contraction === false ? contraction.duration : undefined) ?? entreeDe('maladies', name, cat)?.reExposition?.prolonge;
    return [...declarerSurLeChamp(c, name, contraction ?? {}), ...(temps ? allonger(c, portee, temps, ouvrir, cat) : [])];
  }
  if (contraction?.contraction === false) return [];
  return contracter(c, name, ouvrir, contraction ?? {}, cat);
}

/** Allonge la Durée de `dz` du temps `temps` : dû à la porte s'il se tire, compté et dit sinon. EDOC 08 l.92 ; LDB 20 l.200 */
function allonger(p: PorteurDeMaladies, dz: Disease, temps: DiseaseTime, ouvrir: OuvreurDeTemps, cat: Catalogue): Applique {
  const attendDeja = !!dz.tempsDus?.length;
  const minutes = inscrireLeTemps(dz, { sur: 'allonge', temps }, cat);
  if (!attendDeja) ouvrirLeTempsDu(p, dz, ouvrir);
  return minutes > 0 ? [entreeDeDureeDeMaladie(p, dz.id, minutes / MINUTES_PER_DAY)] : [];
}

/** Déclare `dz`, dont l'incubation cesse, tirée ou non. LDB 20 l.12-14 ; EDOC 09 l.21 */
export function declareDisease(c: PorteurDeMaladies, dz: Disease): EntreeDuJournal[] {
  if (dz.phase !== 'incubation') return [];
  dz.phase = 'active';
  dz.minutesLeft = dz.durationMinutes;
  const restent = dz.tempsDus?.filter((du) => du.sur !== 'incubation');
  if (restent?.length) dz.tempsDus = restent;
  else delete dz.tempsDus;
  dz.vecueJusqua = suivieJusqua(dz);
  delete dz.attente;
  return [entreeDeMaladie(c, dz.id, { issue: 'declaree', valeur: 1 })];
}

/** Le symptôme de `dz` qui déclare une `perteLocalisee`, et ce champ. LDB 20 l.176 ; CRB 039 l.179-181 */
function perteDe(dz: Disease, cat: Catalogue) {
  for (const inst of dz.symptoms) {
    const perte = entreeDe('symptoms', inst.symptom, cat)?.perteLocalisee;
    if (perte) return { inst, perte };
  }
  return undefined;
}

/** Les ops d'un Flow sans Test, joué à la Localisation et sous l'issue du Test de `ctx`. */
const opsSansTest = (flow: Parameters<typeof flattenFlow>[0], ctx: { location?: HitLocation; issue?: IssueDeTest }, cat: Catalogue): GameOp[] =>
  flattenFlow(flow, { flags: {}, gameTime: 0, ...ctx }, cat).flatMap((e) => (isEffectOp(e) ? e.ops : []));

/** Une Localisation est-elle due à `dz`, sans que son instance l'impose : un symptôme la lit (`visiblePassive`,
 *  `perteLocalisee`). MSRC 16 l.134 ; LDB 20 l.176 */
function localisationDue(dz: Disease, cat: Catalogue): boolean {
  return maladieDeclaree(dz) && !dz.localisation && dz.symptoms.some((s) => {
    const def = entreeDe('symptoms', s.symptom, cat);
    return !s.localisation && (!!def?.visiblePassive?.length || !!def?.perteLocalisee);
  });
}

/** Pose la Localisation `loc` de la maladie `maladieId` de `c` ; sa `perteLocalisee` y pose ses symptômes, ou tombe s'il n'y a
 *  rien à perdre. Rend les ops `aLaLocalisation`, à jouer à `loc`. Mute `c`. MSRC 16 l.134 ; LDB 20 l.176 ; CRB 039 l.179 */
export function localiserLaMaladie(c: PorteurDeMaladies, maladieId: string, loc: HitLocation, cat: Catalogue): GameOp[] {
  const dz = (c.diseases ?? []).find((d) => d.id === maladieId && maladieDeclaree(d) && !d.localisation);
  if (!dz) return [];
  dz.localisation = loc;
  const de = perteDe(dz, cat);
  if (!de) return [];
  if (!opsSansTest(de.perte.aLaPerte, { location: loc }, cat).length) dz.symptoms = dz.symptoms.filter((s) => s !== de.inst);
  else dz.symptoms = [...dz.symptoms, ...(de.perte.symptomesDeLaLocalisation ?? []).map((s) => ({ symptom: s.symptom, deLaLocalisation: true as const }))];
  return de.perte.aLaLocalisation ? dansLaMaladie(opsSansTest(de.perte.aLaLocalisation, { location: loc }, cat), dz.id) : [];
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
  return perdue ? { applique, perte: { ops: dansLaMaladie(opsSansTest(de.perte.aLaPerte, { location: localisation, issue }, cat), dz.id), localisation } } : { applique };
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

/** `p` n'est plus accoutumé à celles des `maladies` dont un Test réussi l'accoutume (`accoutumer`). Mute `p`. Lustria 79 l.126 */
export function perdreLAccoutumance(p: PorteurDeMaladies, maladies: readonly string[], cat: Catalogue): void {
  if (!p.maladiesSurvecues) return;
  const reste = p.maladiesSurvecues.filter((id) => !maladies.includes(id) || entreeDe('maladies', id, cat)?.apresGuerison !== 'accoutumance');
  p.maladiesSurvecues = reste.length ? reste : undefined;
}

/** Un Test réussi de `p` contre la maladie `id`, de Contraction ou de fin de Durée, l'y accoutume. Mute `p`.
 *  MDG 14 l.220 ; Lustria 79 l.126 */
const accoutumer = (p: PorteurDeMaladies, id: string, cat: Catalogue): void => marquerLaSurvie(p, id, ['accoutumance'], cat);

/** La guérison de `dz` par `p`, la survie qu'elle marque et les fins des symptômes déclarés qu'elle doit à un porteur à
 *  fiche comprises ; `source`, ce qui la cause. Mute `p`. LDB 20 l.13, l.127-129, l.163 ; CRB 039 l.197 */
export function guerison(p: PorteurDeMaladies, dz: Disease, cat: Catalogue, source?: SourceDuFait): EntreeDuJournal {
  marquerLaSurvie(p, dz.id, ['immunite', 'testQuotidienAvecAvantage'], cat);
  const fins = 'characteristics' in p && maladieDeclaree(dz) ? dz.symptoms.filter((s) => entreeDe('symptoms', s.symptom, cat)?.aLaFin) : [];
  if (fins.length) p.finsDeSymptome = [...(p.finsDeSymptome ?? []), ...fins.map((s) => ({ source: { kind: 'maladie' as const, id: dz.id }, symptome: s.symptom }))];
  // LDB 20 l.176
  const restent = new Set<string>((perteDe(dz, cat)?.perte.symptomesDeLaLocalisation ?? []).filter((s) => s.jusquALaPerte).map((s) => s.symptom));
  const sequelle = dz.symptoms.filter((s) => s.deLaLocalisation && restent.has(s.symptom));
  if (sequelle.length) {
    dz.phase = 'sequelle';
    dz.symptoms = sequelle;
    dz.vecueJusqua = suivieJusqua(dz);
    delete dz.attente;
    delete dz.tempsDus;
    delete dz.endTestPending;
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
    const incision = entreeDe('symptoms', s.inst.symptom, cat)?.incision;
    if (incision && 'maladie' in s.origine) return { inst: s.inst, maladie: s.origine.maladie, incision };
  }
  return undefined;
}

/** L'issue du Test de Guérison jeté pour inciser `symptomeAInciser` : réussi, le symptôme cesse ; raté, `c` contracte la
 *  maladie qu'il nomme, instantanée. Mute `c`. CRB 039 l.65, l.153 */
export function inciserLeSymptome(c: Combatant, reussi: boolean, ouvrir: OuvreurDeTemps, cat: Catalogue): Applique {
  const vise = symptomeAInciser(c, cat);
  if (!vise) return [];
  if (!reussi) return contractDiseaseOnce(c, vise.incision.contracteSiRate.id, ouvrir, { incubation: 'instant' }, cat);
  vise.maladie.symptoms = vise.maladie.symptoms.map((s) => (s === vise.inst ? { ...s, incise: true as const } : s));
  return [entreeDeMaladie(c, vise.maladie.id, { issue: 'incisee', valeur: -1, symptome: vise.inst.symptom })];
}

/** La maladie `id` déclare-t-elle elle-même son Test de fin de Durée ? MDG 14 l.220 ; Lustria 79 l.126 */
const declareSaFin = (id: string, cat: Catalogue): boolean => {
  const def = entreeDe('maladies', id, cat);
  return !!(def?.endTestDifficulty ?? def?.epreuveTiree);
};

/** Réussite au Test de fin d'une maladie jusqu'à la mort : une Durée de plus. Échec à celui que déclare la maladie : une
 *  prolongation (`prolonger`), une Durée de plus, chaque Durée déjà écoulée devant le sien (`rejouerLAttente`). LRCC 65 l.74. Échec à celui de sa `persistance` : ses ops, à jouer au porteur ; l'une
 *  prolonge la maladie (`prolonger`), sinon elle prend fin, aggravée en celle qu'une autre contracte. Mute `c`. MDG 14 l.220 ; LDB 20 l.200 */
export function applyDiseasePersist(
  c: Combatant, diseaseName: string, issue: IssueDeTest, ouvrir: OuvreurDeTemps, cat: Catalogue = catalogueDuProcessus(),
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']> = perteSansCritique(cat),
): { applique: EntreeDuJournal[]; ops: GameOp[] } {
  const dz = (c.diseases ?? []).find((d) => d.id === diseaseName && d.endTestPending);
  if (!dz) return { applique: [], ops: [] };
  dz.endTestPending = undefined;
  const log: EntreeDuJournal[] = [];
  const remove = () => { c.diseases = (c.diseases ?? []).filter((d) => d !== dz); };
  const cure = () => {
    log.push(guerison(c, dz, cat));
    if (dz.phase !== 'sequelle') remove();
  };
  if (issue.reussi) {
    if (dureJusquALaMort(dz.id, cat)) {
      dz.minutesLeft += dz.durationMinutes;
      return { applique: log, ops: [] };
    }
    accoutumer(c, dz.id, cat);
    cure();
    return { applique: log, ops: [] };
  }
  if (declareSaFin(dz.id, cat)) {
    const suites = prolonger(c, dz, ouvrir, cat, perdre);
    dz.minutesLeft += dz.durationMinutes;
    return suites;
  }
  const { persistance } = garanti(persistanceDe(dz.symptoms, cat), dz.id, 'symptôme à persistance');
  const ops = dansLaMaladie(opsSansTest(persistance, { issue }, cat), dz.id);
  const contractions = ops.flatMap((op) => (op.op === 'contractDisease' ? [op] : []));
  if (contractions.some((op) => op.contraction === false && op.disease?.id === dz.id)) {
    const suites = prolonger(c, dz, ouvrir, cat, perdre);
    return { applique: suites.applique, ops: [...suites.ops, ...ops] };
  }
  const fille = contractions.find((op) => op.contraction !== false)?.disease;
  if (fille) {
    remove();
    log.push(entreeDeMaladie(c, dz.id, { issue: 'aggravee', valeur: 1, vers: fille.id }));
  } else cure();
  return { applique: log, ops };
}

/** Compte une prolongation de `dz`, en applique les suites certaines et rend celles qui se tirent, à jouer au porteur ; un
 *  remède (`remedes`) écarte les évitables, et celles de la dernière frappent encore au-delà d'elle qui dure jusqu'à la mort.
 *  FOH 48 l.17, l.29, l.33 ; LRCC 65 l.76-82 */
function prolonger(c: Combatant, dz: Disease, ouvrir: OuvreurDeTemps, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>): { applique: EntreeDuJournal[]; ops: GameOp[] } {
  const compte = (dz.prolongee ?? 0) + 1;
  dz.prolongee = compte;
  const declarees = entreeDe('maladies', dz.id, cat)?.prolongations ?? [];
  const fois = dureJusquALaMort(dz.id, cat) ? Math.min(compte, Math.max(...declarees.map((p) => p.fois))) : compte;
  const dues = declarees.filter((p) => p.fois === fois && !(p.evitable && dz.remedes?.includes('suites'))).flatMap((p) => p.ops);
  const applique: Applique = [];
  applyOnFailInline(c, { maladie: dz }, dues.filter(estOpDuCycleCertain), (name, temps) => {
    applique.push(...contractDiseaseOnce(c, name, ouvrir, temps, cat));
  }, applique, cat, perdre);
  return { applique, ops: dansLaMaladie(dues.filter((op) => !estOpDuCycleCertain(op)), dz.id) };
}

/** Le remède `evite` pris par `c` contre sa maladie `id` : retenu par elle jusqu'à sa fin. FOH 48 l.29 */
export function prendreLeRemede(c: PorteurDeMaladies, id: string, evite: Extract<GameOp, { op: 'remedeDeMaladie' }>['evite']): boolean {
  const dz = maladieSansRemede(c, id, evite);
  if (dz) dz.remedes = [...(dz.remedes ?? []), evite];
  return !!dz;
}

/** La maladie `id` de `c` que le remède `evite` peut encore servir. */
export const maladieSansRemede = (c: PorteurDeMaladies, id: string, evite: Extract<GameOp, { op: 'remedeDeMaladie' }>['evite']): Disease | undefined =>
  (c.diseases ?? []).find((d) => d.id === id && d.phase !== 'sequelle' && !d.remedes?.includes(evite));

/** Mue la maladie `de` de `c` en `vers`, au point où elle en est : ses temps et ses prolongations demeurent, ses symptômes
 *  sont ceux de la nouvelle, aggravés de ce que valent ces prolongations, et gardent la gravité et l'atténuation de ceux
 *  qu'il portait déjà. FOH 48 l.33 */
export function muerLaMaladie(c: Combatant, de: string, vers: string, cat: Catalogue): Applique {
  const dz = (c.diseases ?? []).find((d) => d.id === de && d.phase !== 'sequelle');
  if (!dz || !contractionDue(c, vers, cat, true)) return [];
  dz.id = vers;
  const portes = dz.symptoms;
  dz.symptoms = symptomesChez(vers, c, cat).map((s) => {
    const porte = portes.find((p) => p.symptom === s.symptom);
    const severity = plusGrave(s.gravite, porte?.gravite);
    return { ...porte, ...s, ...(severity ? { gravite: severity } : {}) };
  });
  for (const e of c.activeEffects ?? []) if (e.attenuatedSymptom?.disease === de) e.attenuatedSymptom = { ...e.attenuatedSymptom, disease: vers };
  if (dz.fin !== 'echeance') dz.persistDifficulty = difficulteDePersistance(vers, dz.symptoms, cat);
  const sortie: Applique = [entreeDeMaladie(c, de, { issue: 'muee', valeur: 1, vers })];
  const passees = (entreeDe('maladies', vers, cat)?.prolongations ?? []).filter((p) => p.fois <= (dz.prolongee ?? 0)).sort((a, b) => a.fois - b.fois);
  for (const op of passees.flatMap((p) => p.ops)) if (op.op === 'aggravateSymptom') aggravateDiseaseSymptom(c, op, undefined, sortie);
  return sortie;
}

/** Ce que le cycle d'une FICHE ajoute à la vie de ses maladies (`vieDesMaladies`) ; un porteur sans fiche n'en a pas. */
export interface CycleDeFiche {
  /** Reçoit les Tests que doit la fiche, une fois ses maladies écrites (`vieDesMaladies`). */
  defer: UpkeepDeferTest;
  /** EDOC 09 l.21 */
  peutDeclarer?(maladieId: string): boolean;
  /** Le `minuit` d'une maladie déclarée, après l'incrément de `activeDaysElapsed` : Tests de cycle de la fiche, remis à
   *  `du`. `contractOnce` contracte une maladie à la fin du cycle. */
  journeeActive(dz: Disease, minuit: number, contractOnce: ContracterAuCycle, log: EntreeDuJournal[], du: UpkeepDeferTest): void;
  /** Fin de Durée : `true` = la maladie reste portée (Test de fin remis à `du`) ; sinon elle guérit. */
  finDeDuree(dz: Disease, du: UpkeepDeferTest): boolean;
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

/** Le temps de `depuis` à `jusqua`, en minutes d'horloge, vécu par chaque maladie de `p` à partir de ce qu'elle a déjà vécu
 *  (`Disease.vecueJusqua`) : incubation, éclosion, puis Durée, le reliquat du pas compris ; une maladie jamais suivie se date de
 *  `depuis`. Aucun cycle du jour (`journeeDesMaladies`). Mute `p`, rend le journal. LDB 20 l.10-14 ; MDG 14 l.232 */
export function vivreLesMaladies(
  p: PorteurDeMaladies, depuis: number, jusqua: number, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  if (!p.diseases?.length) return [];
  const vie = vieDesMaladies(p, fiche, cat);
  const debutDuPas = Math.min(depuis, jusqua);
  const auFrais = decompterLeFrais(p, jusqua - debutDuPas);
  const quittees = new Set(p.diseases.filter((dz) => {
    const debut = Math.max(suivieJusqua(dz) ?? depuis, debutDuPas);
    dz.vecueJusqua ??= debut;
    return debut < jusqua && !vie.suivre(dz, { depuis: debut, jusqua, auFrais: Math.max(0, auFrais - (debut - debutDuPas)) });
  }));
  p.diseases = p.diseases.filter((dz) => !quittees.has(dz));
  return vie.clore(ouvrir);
}

/** Le cycle du jour à `minuit`, une fois, de chaque maladie de `p` déclarée à cette minute : ses Tests quotidiens, sa mue, puis le
 *  soin du jour si `p` est `soigne`. Ce qu'il fait contracter naît à `minuit`. Mute `p`, rend le journal. LDB 20 l.145, l.212 ;
 *  EDOC 08 l.122 ; LDB 09 l.265 ; CRB 039 l.201 */
export function journeeDesMaladies(
  p: PorteurDeMaladies, minuit: number, soigne: boolean, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  if (!p.diseases?.length) return [];
  const vie = vieDesMaladies(p, fiche, cat);
  const dues = new Set(p.diseases.filter((dz) => (maladieDeclaree(dz) || enSuspens(dz)) && (suivieJusqua(dz) ?? minuit) <= minuit));
  const quittees = new Set([...dues].filter((dz) => !vie.suivre(dz, { minuit, ...(soigne ? { soigne: true } : {}) })));
  p.diseases = p.diseases.filter((dz) => !quittees.has(dz));
  return vie.clore(ouvrir);
}

/** Le temps de `depuis` à `jusqua` vécu par les maladies d'un porteur sans fiche, le cycle de chaque minuit atteint compris,
 *  `auMinuit` joué avant lui. Mute `p`, rend le journal. LDB 20 l.10-14 ; EDOC 08 l.122 ; MDG 14 l.208, l.232 */
export function avancerLesMaladies(
  p: PorteurDeMaladies, depuis: number, jusqua: number, ouvrir: OuvreurDeTemps, cat: Catalogue, auMinuit?: () => void,
): EntreeDuJournal[] {
  const log: EntreeDuJournal[] = [];
  for (let debut = depuis; debut < jusqua;) {
    const minuit = (dayIndex(debut) + 1) * MINUTES_PER_DAY;
    const fin = Math.min(jusqua, minuit);
    log.push(...vivreLesMaladies(p, debut, fin, ouvrir, undefined, cat));
    if (fin === minuit) {
      auMinuit?.();
      log.push(...journeeDesMaladies(p, minuit, false, ouvrir, undefined, cat));
    }
    debut = fin;
  }
  return log;
}

/** Le temps `sur` de la maladie `maladieId` de `p`, tombé à `total` à la porte : compté, puis, si aucun autre n'est dû, la
 *  maladie vit ce qui l'attendait (`rejouerLAttente`), sinon le suivant s'ouvre. Rien si `p` ne la porte plus ou ne doit plus ce
 *  temps. Mute `p`, rend le journal. LDB 20 l.10-14, l.200 ; EDOC 08 l.92 */
export function poserLeTemps(
  p: PorteurDeMaladies, maladieId: string, sur: TempsDu['sur'], total: number, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  const dz = (p.diseases ?? []).find((d) => d.id === maladieId && d.tempsDus?.length);
  if (!dz) return [];
  const [du, ...restent] = dz.tempsDus!;
  if (du.sur === 'destin' || du.sur !== sur) {
    ouvrirLeTempsDu(p, dz, ouvrir);
    return [];
  }
  const jours = compterLeTemps(dz, du, total, cat) / MINUTES_PER_DAY;
  const log = sur === 'allonge' ? [entreeDeDureeDeMaladie(p, dz.id, jours)] : [];
  if (restent.length) {
    dz.tempsDus = restent;
    ouvrirLeTempsDu(p, dz, ouvrir);
    return log;
  }
  delete dz.tempsDus;
  return [...log, ...rejouerLAttente(p, dz.id, ouvrir, fiche, cat)];
}

/** La réponse de `c` à l'offre du Destin contre la maladie `maladieId`, `paye` s'il a dépensé son Point : non contractée,
 *  il l'évite ou la contracte ; déjà portée, son échéance est repoussée (`retarderParLeDestin`) ou son Test de fin de Durée se
 *  joue. La maladie qui reste vit ce qui l'attendait. Mute `c`, rend le journal. LRCC 65 l.84 */
export function repondreParLeDestin(
  c: Combatant, maladieId: string, paye: boolean, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche, cat: Catalogue,
): EntreeDuJournal[] {
  const dz = c.diseases?.find((d) => d.id === maladieId && (d.endTestPending || d.tempsDus?.[0]?.sur === 'destin'));
  if (!dz) return [];
  if (dz.endTestPending) {
    if (!paye) {
      differerLeTestDeFin(c, dz, (spec) => fiche.defer(spec, dz.vecueJusqua), cat);
      return [];
    }
    delete dz.endTestPending;
    retarderParLeDestin(c, maladieId, cat);
    return rejouerLAttente(c, maladieId, ouvrir, fiche, cat);
  }
  if (paye) {
    c.diseases = c.diseases!.filter((d) => d !== dz);
    return [];
  }
  const restent = dz.tempsDus!.slice(1);
  if (restent.length) dz.tempsDus = restent;
  else delete dz.tempsDus;
  ouvrirLeTempsDu(c, dz, ouvrir);
  return [...entreeDeLaContraction(c, dz), ...rejouerLAttente(c, maladieId, ouvrir, fiche, cat)];
}

/** La maladie `maladieId` de `p`, si plus rien ne la suspend, finit la Durée déjà écoulée puis vit dans l'ordre ce qui
 *  l'attendait (`Disease.attente`) ; ce qu'elle y fait contracter vit la suite de cette attente. Mute `p`, rend le journal.
 *  LDB 20 l.10-14, l.200 */
export function rejouerLAttente(
  p: PorteurDeMaladies, maladieId: string, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  const dz = (p.diseases ?? []).find((d) => d.id === maladieId && d.phase !== 'sequelle');
  if (!dz || enSuspens(dz)) return [];
  const vie = vieDesMaladies(p, fiche, cat);
  if (!vie.rejouer(dz)) p.diseases = (p.diseases ?? []).filter((d) => d !== dz);
  return vie.clore(ouvrir);
}

/** Ce que les maladies de `p` vivent d'un même geste : un pas (`suivre`), temps (`vivre`) ou cycle du jour (`journee`), ou leur
 *  attente (`rejouer`), qui rendent `false` quand la maladie quitte `p` ; `clore` pose ce qu'il a contracté, remet à la fiche les
 *  Tests dus, ouvre les temps que ces maladies se sont mis à devoir et rend le journal. */
function vieDesMaladies(p: PorteurDeMaladies, fiche: CycleDeFiche | undefined, cat: Catalogue) {
  const log: EntreeDuJournal[] = [];
  const contracted: Disease[] = [];
  const enPhaseNeuve: Disease[] = [];
  const dus: Parameters<UpkeepDeferTest>[] = [];
  const du: UpkeepDeferTest = (...test) => { dus.push(test); };
  let minuitDuCycle: number | undefined;
  const contractOnce: ContracterAuCycle = (name, temps) => {
    log.push(...declarerSurLeChamp(p, name, temps));
    if (!contractionDue(p, name, cat, true) || contracted.some((d) => d.id === name)) return; // LDB 20 l.127-129
    const dz = maladieContractee(p, name, temps, cat);
    if (dz) {
      dz.vecueJusqua = minuitDuCycle;
      contracted.push(dz);
      log.push(...entreeDeLaContraction(p, dz));
    }
  };

  const suivre = (dz: Disease, pas: PasDeMaladie): boolean => {
    if (enSuspens(dz)) {
      dz.attente = [...(dz.attente ?? []), pas];
      return true;
    }
    return 'minuit' in pas ? journee(dz, pas) : vivre(dz, pas);
  };

  const vivre = (dz: Disease, { depuis, jusqua, auFrais }: TempsVecu): boolean => {
    const minutes = jusqua - depuis;
    dz.vecueJusqua = jusqua;
    dz.infectedMinutes = (dz.infectedMinutes ?? 0) + minutes; // MSRC 16 l.132
    let incubees = 0;
    if (dz.phase === 'incubation') {
      incubees = Math.min(minutes, dz.minutesLeft);
      dz.minutesLeft -= incubees;
      // EDOC 09 l.21
      if (dz.minutesLeft > 0 || fiche?.peutDeclarer?.(dz.id) === false) return true;
      log.push(...declareDisease(p, dz));
    }
    const ecoule = dz.phase === 'sequelle' || sansEcheance(dz) ? 0 : decompteLeFrais(dz) ? Math.max(0, auFrais - incubees) : minutes - incubees;
    dz.minutesLeft -= ecoule;
    return ecoule === 0 || dz.minutesLeft > 0 || aboutir(dz);
  };

  const journee = (dz: Disease, { minuit, soigne }: CycleDuJour): boolean => {
    if (!maladieDeclaree(dz)) return true;
    minuitDuCycle = minuit;
    dz.activeDaysElapsed = (dz.activeDaysElapsed ?? 0) + 1; // MSRC 16 l.84, l.136
    fiche?.journeeActive(dz, minuit, contractOnce, log, du);
    // EDOC 08 l.122
    const mut = dz.phase === 'active' ? entreeDe('maladies', dz.id, cat)?.mutation : undefined;
    if (mut && dz.activeDaysElapsed > mut.afterDays) {
      log.push(entreeDeMaladie(p, dz.id, { issue: 'muee', valeur: 1, vers: mut.into }));
      contractOnce(mut.into, { incubation: 'instant' });
      return false;
    }
    // LDB 09 l.265 ; CRB 039 l.201 ; MDG 14 l.232
    const court = dz.phase === 'active' && !sansEcheance(dz) && !dureJusquALaMort(dz.id, cat) && (!decompteLeFrais(dz) || !!p.regimeDeBord?.minutesAuFrais);
    if (!soigne || !court) return true;
    const plancher = plancherDuSoin(cat);
    if (dz.minutesLeft <= plancher) return true;
    dz.minutesLeft = Math.max(plancher, dz.minutesLeft - MINUTES_PER_DAY);
    return dz.minutesLeft > 0 || aboutir(dz);
  };

  /** La Durée de `dz` ne se décompte-t-elle que des minutes au frais ? MDG 14 l.232 */
  const decompteLeFrais = (dz: Disease): boolean => dz.fin !== 'echeance' && !!entreeDe('maladies', dz.id, cat)?.dureeAuFrais;

  const rejouer = (dz: Disease): boolean => {
    if (dz.phase === 'active' && dz.minutesLeft <= 0 && !sansEcheance(dz) && !aboutir(dz)) return false;
    while (dz.attente?.length && !enSuspens(dz)) {
      const [pas, ...apres] = dz.attente;
      if (apres.length) dz.attente = apres;
      else delete dz.attente;
      const nees = contracted.length;
      const portee = suivre(dz, pas);
      if (apres.length) for (const nee of contracted.slice(nees)) nee.attente = [...apres];
      if (!portee) return false;
    }
    return true;
  };

  const aboutir = (dz: Disease): boolean => {
    // Lustria 79 l.17-19
    const phase = dz.fin === 'echeance' ? undefined : entreeDe('maladies', dz.id, cat)?.suite?.[dz.etape ?? 0];
    if (phase) {
      dz.etape = (dz.etape ?? 0) + 1;
      dz.symptoms = phase.symptoms.map((symptom) => ({ symptom }));
      dz.persistDifficulty = difficulteDePersistance(dz.id, dz.symptoms, cat);
      dz.durationMinutes = 0;
      inscrireLeTemps(dz, { sur: 'duree', temps: phase.duration }, cat);
      enPhaseNeuve.push(dz);
      return enSuspens(dz) || dz.minutesLeft > 0 || aboutir(dz);
    }
    // MSRC 16 l.84-95
    if (dz.fin !== 'echeance' && diseaseHasCapability(dz, 'persistentActive', cat)) {
      dz.minutesLeft = (dz.minutesLeft % dz.durationMinutes) + dz.durationMinutes;
      return true;
    }
    if (fiche?.finDeDuree(dz, du)) return true;
    log.push(guerison(p, dz, cat));
    return dz.phase === 'sequelle';
  };

  const clore = (ouvrir: OuvreurDeTemps): EntreeDuJournal[] => {
    // La liste grandit de ce que le rejeu fait contracter.
    const portees = new Set<Disease>();
    for (const dz of contracted) if (!dz.attente || enSuspens(dz) || rejouer(dz)) portees.add(dz);
    if (portees.size) p.diseases = [...(p.diseases ?? []), ...portees];
    if (fiche) for (const test of dus) fiche.defer(...test);
    for (const dz of new Set([...enPhaseNeuve, ...portees])) if (p.diseases?.includes(dz)) ouvrirLeTempsDu(p, dz, ouvrir);
    return log;
  };
  return { suivre, rejouer, clore };
}

/** Ce qui reste d'une Durée sous quoi le soin du jour n'en retire plus. LDB 09 l.265 ; CRB 039 l.201 */
const plancherDuSoin = (cat: Catalogue): number =>
  garanti(entreeDe('regles', 'traitement-des-maladies', cat)?.plancherDuSoin, 'traitement-des-maladies', 'plancher du soin') * MINUTES_PER_DAY;

/**
 * Le cycle des maladies de la fiche `c` ; `bonusDEndurance`, son Bonus d'Endurance (seuil de `perteLocalisee`, LDB 20 l.176),
 * vient de l'appelant (cycle évité). AUCUNE valeur de Test n'entre ici : le nœud NOMME ce qu'il teste, la porte le calcule.
 *
 *  - déclarée, à chaque minuit : dès qu'un symptôme la lit, la Localisation imposée par l'instance, sinon son tirage différé
 *    (`localisation-de-maladie`) ; symptômes à `onTick` (Blessé, Toxine) → Test de cycle quotidien,
 *    `dailyTest` de la maladie, `perteLocalisee` localisée → Test journalier ;
 *  - fin de Durée : `persistance` d'un symptôme ou `persistDifficulty` (l.200) → Test de fin, sinon guérison avec
 *    résidu d'infection.
 *
 * `defer` (#1657 B3-3) : TOUT Test du cycle (`onTick` de symptôme, `dailyTest` de maladie, `perteLocalisee`,
 * fin de Durée) et le tirage de Localisation sont COLLECTÉS, à la minute où ils sont dus — le moteur n'en roule AUCUN. Il DIT ce
 * qui est testé (`test`, ids lus au nœud) et ses modificateurs NOMMÉS (`mods`) ; la porte calcule la valeur (`testValue`),
 * ouvre la fenêtre et applique. La maladie en fin de Durée reste `endTestPending` jusqu'à la validation de son étape. La
 * conséquence d'un `onTick` (GameOp `onFail`) est appliquée par l'applier `maladie-test-quotidien` côté state (restFlow) ;
 * perte/persistant par `compterLaPerteLocalisee`/`applyDiseasePersist`.
 */
export function cycleDeFiche(
  c: Combatant, defer: UpkeepDeferTest, bonusDEndurance: () => number, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): CycleDeFiche {
  return {
    defer,
    peutDeclarer,
    journeeActive(dz, minuit, contractOnce, log, du) {
      const defer: UpkeepDeferTest = (spec) => du(spec, minuit);
      const mods = diseaseTestModLines(c, dz.id, cat);
      // MSRC 16 l.134 ; LDB 20 l.176 ; Lustria 79 l.105
      const imposee = dz.localisation ? undefined : dz.symptoms.find((s) => s.localisation)?.localisation;
      if (imposee) applyOnFailInline(c, { maladie: dz }, enOpsCertaines(localiserLaMaladie(c, dz.id, localisationDeLaZone(imposee), cat), dz.id), contractOnce, log, cat, perdre);
      else if (!dz.localisationDemandee && localisationDue(dz, cat)) {
        dz.localisationDemandee = true;
        defer({ kind: 'localisation-de-maladie', label: diseaseLabel(dz.id, cat), tirage: { forme: c.bodyShape ?? 'humanoide' }, meta: { diseaseName: dz.id } });
      }
      for (const s of activeSymptoms(c)) if ('maladie' in s.origine && s.origine.maladie === dz) cycleDuSymptome(c, s, contractOnce, log, defer, cat, perdre);
      // CRB 039 l.153
      for (const { symptom: symptomId, incise } of dz.symptoms) {
        const test = incise && structuredClone(entreeDe('symptoms', symptomId, cat)?.incision?.test); // #2097
        if (!test || symptomSuppressed(c, symptomId)) continue;
        defer({
          kind: 'maladie-test-quotidien',
          label: t('step.sujetPrecision', { sujet: symptomLabel(symptomId, cat), precision: diseaseLabel(dz.id, cat) }),
          test: { skill: test.skill },
          difficulty: test.difficulty,
          ...mods,
          meta: { source: { kind: 'maladie', id: dz.id }, symptom: symptomId, opsEchec: [{ op: 'grantSymptom', symptom: { id: symptomId as Id<'symptome'> }, disease: { id: dz.id as Id<'maladie'> } }] },
        });
      }
      // LDB 20 l.176 ; CRB 039 l.181
      const de = perteDe(dz, cat);
      if (de && dz.localisation && !symptomSuppressed(c, de.inst.symptom)) {
        defer({
          kind: 'maladie-perte-localisee',
          label: t('step.sujetPrecision', { sujet: symptomLabel(de.inst.symptom, cat), precision: diseaseLabel(dz.id, cat) }),
          test: idsDuNoeud(de.perte.test, cat),
          difficulty: de.perte.test.test.difficulty,
          ...mods,
          meta: { diseaseName: dz.id, symptom: de.inst.symptom, be: bonusDEndurance(), localisation: dz.localisation },
        });
      }
      // EDOC 08 l.104-108 ; #674
      const daily = dz.phase === 'active' ? structuredClone(entreeDe('maladies', dz.id, cat)?.dailyTest) : undefined; // #2097
      if (daily && !symptomSuppressed(c, daily.symptom)) {
        const difficulty = daily.test.test.difficulty;
        const onFail = opsDeLEchec(daily.test);
        defer({
          kind: 'maladie-test-quotidien',
          label: t('step.sujetPrecision', { sujet: symptomLabel(daily.symptom, cat), precision: diseaseLabel(dz.id, cat) }),
          test: idsDuNoeud(daily.test, cat),
          difficulty,
          ...mods,
          meta: { source: { kind: 'maladie', id: dz.id }, symptom: daily.symptom, opsEchec: dansLaMaladie(onFail, dz.id) },
        });
      }
    },
    finDeDuree(dz, du) {
      if (dz.endTestPending) return true;
      if (dz.remedes?.includes('prolongation')) return false; // FOH 48 l.29
      if (dz.persistDifficulty || (dz.fin !== 'echeance' && declareSaFin(dz.id, cat))) {
        dz.endTestPending = true;
        if (aUnDestinContre(c, dz.id, cat)) offrirLeDestin(du, dz.id, true, cat, dz.vecueJusqua);
        else differerLeTestDeFin(c, dz, (spec) => du(spec, dz.vecueJusqua), cat);
        return true;
      }
      snapshotInfectionResidual(c, dz, cat); // MSRC 16 l.132
      return false;
    },
  };
}

/** Le cycle quotidien de l'instance active `s` de `c` : sa conséquence certaine appliquée dans `log`, ou son Test différé
 *  à `defer`, dont l'échec s'applique au nom de l'origine de `s`. LDB 20 l.145, l.212-215 ; MSRC 16 l.84, l.136 ;
 *  CRB 039 l.195 */
export function cycleDuSymptome(
  c: Combatant, s: SymptomeActif, contractOnce: ContracterAuCycle, log: EntreeDuJournal[], defer: UpkeepDeferTest, cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): void {
  const tick = symptomOnTick({ ...s.inst, gravite: severiteDuSymptome(c, s) }, cat);
  if (!tick) return;
  const { origine } = s;
  if ('maladie' in origine) {
    const activeDay = origine.maladie.activeDaysElapsed ?? 0;
    if (tick.afterDays != null && activeDay < tick.afterDays) return;
    if (tick.once && activeDay !== tick.afterDays) return;
  }
  if (tick.difficulty == null) {
    const sortie: Applique = [];
    applyOnFailInline(c, origine, tick.onFail, contractOnce, sortie, cat, perdre);
    log.push(...sortie);
    return;
  }
  const entite = entiteDeLOrigine(origine);
  defer({
    kind: 'maladie-test-quotidien',
    label: t('step.sujetPrecision', {
      sujet: symptomLabel(s.inst.symptom, cat),
      precision: 'maladie' in origine ? diseaseLabel(origine.maladie.id, cat) : dataLabel(origine.effet.label),
    }),
    test: tick.test,
    difficulty: tick.difficulty,
    ...('maladie' in origine ? diseaseTestModLines(c, origine.maladie.id, cat) : {}),
    meta: { ...(entite ? { source: entite } : {}), symptom: s.inst.symptom, opsEchec: opsDeLOrigine(tick.onFail, origine) },
  });
}

/** Le Test de fin de Durée de `dz`, que `c` doit : celui que déclare la maladie (MDG 14 l.220), tiré au dé si elle le tire
 *  (Lustria 79 l.126), sinon celui de son symptôme à `persistance` (LDB 20 l.200). `dz` l'attend jusqu'à son issue (`applyDiseasePersist`). */
function differerLeTestDeFin(c: Combatant, dz: Disease, defer: UpkeepDeferTest, cat: Catalogue): void {
  const label = t('dz.endStep', { disease: diseaseLabel(dz.id, cat) });
  if (tireSonEpreuve(dz.id, cat)) {
    defer({ kind: 'epreuve-de-maladie', label, tirage: { epreuve: dz.id }, meta: { diseaseName: dz.id } });
    return;
  }
  const declare = declareSaFin(dz.id, cat);
  defer({
    kind: declare ? 'maladie-fin-de-duree' : 'maladie-persistance',
    label,
    test: TEST_RESISTANCE,
    difficulty: garanti(dz.persistDifficulty, dz.id, 'difficulté du Test de fin de Durée'),
    ...diseaseTestModLines(c, dz.id, cat),
    meta: declare ? { diseaseName: dz.id } : { diseaseName: dz.id, symptom: garanti(persistanceDe(dz.symptoms, cat), dz.id, 'symptôme à persistance').inst.symptom },
  });
}

/** Le Test de fin de Durée que `c` doit à la maladie `maladieId`, son épreuve tombée à `total` ; rien si `c` ne l'attend plus.
 *  Lustria 79 l.126 */
export function differerLeTestDeFinTire(c: Combatant, maladieId: string, total: number, defer: UpkeepDeferTest, cat: Catalogue): void {
  if (!(c.diseases ?? []).some((d) => d.id === maladieId && d.endTestPending)) return;
  const { sujet, difficulty } = epreuveAuDe(maladieId, total, cat);
  defer({
    kind: 'maladie-epreuve-tiree', label: t('dz.endStep', { disease: diseaseLabel(maladieId, cat) }),
    test: idsDuSujet(sujet), difficulty, ...diseaseTestModLines(c, maladieId, cat), meta: { diseaseName: maladieId },
  });
}

/** CRB 039 l.173-175. La plaie porte sa propre Infection. Celle d'une maladie cesse
 *  avec la maladie et ne se soigne pas en pansant la plaie. */
export function infectionsActives(c: Combatant, cat: Catalogue): number {
  if (!plaiesOuvertesActives(cat)) return 0;
  let nombre = infectionsDePlaie(c);
  for (const s of activeSymptoms(c)) if (symptomHasCapability(s.inst.symptom, 'infectionDePlaie', cat)) nombre++;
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

/** L'échec au Test quotidien contre l'Infection : `c` contracte, instantanée, l'`aggravationInfection` d'une maladie qu'il
 *  porte, sinon la maladie que nomme l'`infectionDePlaie` d'un symptôme qu'il subit, sinon celle du catalogue : la plaie
 *  n'a pas de symptôme à elle. Formée hors aggravation, elle résorbe une Infection de plaie. Mute `c`. CRB 039 l.65,
 *  l.173-175 */
export function issueDeLInfection(c: Combatant, ouvrir: OuvreurDeTemps, cat: Catalogue): Applique {
  if (c.dead || !infectionsActives(c, cat)) return [];
  const aggravation = aggravationDeLInfection(c, cat);
  const symptomes = [...activeSymptoms(c).map((s) => entreeDe('symptoms', s.inst.symptom, cat)), ...collectionDuCatalogue('symptoms', cat)];
  const formee = aggravation ?? garanti(symptomes.find((s) => s?.capabilities?.infectionDePlaie)?.capabilities?.infectionDePlaie, 'infectionDePlaie', 'maladie que forme l’Infection').id;
  const sortie = contracter(c, formee, ouvrir, { incubation: 'instant' }, cat);
  if (sortie.length && aggravation == null && c.infectionsDePlaie) c.infectionsDePlaie--;
  return sortie;
}
