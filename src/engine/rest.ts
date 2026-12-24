/**
 * Repos / nuit de sommeil — récupération hors combat.
 * Sources : Exténué LDB 16 l.92, l.101 ; Soin de Blessures LDB 18 l.296 ;
 * Cauchemars LDB 21 l.95, sur le héros marqué `nightmares` par l'auteur.
 * Pur : mute `c`, renvoie le journal. Ne dépend que d'autres modules purs du moteur.
 *
 * 5e : CRB 038 l.13. Récupérer en voyage : EDOC 08 l.176.
 *
 * Faim & Soif : `isDeprived` (`engine/provisions.ts`). LDB 18 l.338
 *
 * #T3 (cascade d'horloge) : la PROGRESSION des maladies (LDB 20 — incubation/durée en jours
 * CALENDAIRES) et la CONVALESCENCE des traumas (LDB 18 l.222)
 * ne dépendent PAS du sommeil : la première suit chaque pas d'horloge (`vivreLesMaladiesDeLaFiche`) et son cycle le minuit
 * (`dailyDiseaseUpkeep`), la seconde l'entretien quotidien (`noyau/upkeep.ts`, sur franchissement de jour, quel que soit le
 * chemin — avancerLeTemps, repos, voyage). `restRecovery` ne garde que ce qui dépend du SOMMEIL. Les maladies d'une fiche
 * restent dans ce module (pur) car il réconcilie les États DÉRIVÉS des passifs de maladie (`syncDerivedConditions`), ce qui
 * importe `conditions` — interdit dans `disease.ts` (cycle d'import via characteristics).
 */
import { CATEGORY_BY_SOURCE_KIND, Combatant, UpkeepDeferTest, type Difficulty } from './types';
import { RNG } from './dice';
import { rollTest, type TestResult } from './tests';
import type { IssueDeTest } from './issueDeTest';
import { effectiveChar, bonus } from './characteristics';
import { testValue, type TestDesigne } from './skills';
import {
  epuiserLesRoundsHorsCombat,
  retirerLEtat,
  reprendreConnaissance,
  stacks,
  hasCondition,
  nightmareCheck,
  syncDerivedConditions,
  derivedStacks,
  COND,
  TEST_DES_CAUCHEMARS,
  perteSansCritique,
} from './conditions';
import type { GameOp, OpsCtx } from './ops';
import { type Applique, entreeDeFait } from './faits';
import {
  activeSymptoms,
  contractDiseaseOnce,
  cycleDeFiche,
  cycleDuSymptome,
  diseaseBlesseCount,
  applyDiseasePersist,
  entreeDeDureeDeMaladie,
  guerison,
  idsDuNoeud,
  journeeDesMaladies,
  maladieDeclaree,
  poserLeTemps,
  rejouerLAttente,
  sansEcheance,
  vivreLesMaladies,
  type CycleDeFiche,
  type Disease,
  type OuvreurDeTemps,
  type TempsDu,
} from './disease';
import { dawnMinute, MINUTES_PER_DAY } from './clock';
import { isDeprived } from './provisions';
import { momentDeLaRecuperation, regimeDesBlessures } from './regimeDesBlessures';
import { applyHealWounds, cappedHealAmount, soinBloqueAZero } from './healing';
import { campOf } from './relations';
import { guerisonEnPlus } from './combatFeatures/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { nomDe } from './nom';
import { garanti } from '../lib/garanti';
import { entreeDeSansObjet, type EntreeDuJournal, type IssueSansFenetre, type SourceDuFait } from './journal';

/** Le Test de récupération de la nuit, tel que le jet d'office, l'étape de cascade et le Test différé d'un PNJ gardé le
 *  lisent : son enjeu de nuit, son libellé, la compétence testée et sa Difficulté, que le remède de la journée `jour` de `c`
 *  remplace (`Combatant.guerisonDuJour`). LDB 18 l.296 ; MSRC 04 l.279 */
export function testDeRecuperation(c: Combatant, jour: number): { kind: 'recuperation'; label: PlayerText; test: TestDesigne; difficulty: Difficulty } {
  return { kind: 'recuperation', label: t('step.recuperation'), test: { skill: { id: 'resistance' } }, difficulty: (c.guerisonDuJour?.jour === jour ? c.guerisonDuJour.difficulte : undefined) ?? 'accessible' };
}

/** États qui empêchent un repos réparateur. LDB 16 l.105 */
function unstable(c: Combatant, cat: Catalogue): boolean {
  return regimeDesBlessures(cat).regime !== 'crb' && hasCondition(c, 'hemorragique', cat);
}

/** Le motif d'un repos qui ne rend aucune Blessure (`rest.refus.<motif>`). */
export type MotifDeRefusDeRecuperation = 'instable' | 'soinBloque' | 'prive';

/** Pourquoi le repos ne rend à `c` aucune Blessure : États à stabiliser (`unstable`), soin bloqué à 0
 *  Blessure (`soinBloqueAZero`), privation (`isDeprived`) ; `null` sinon. Verdict de `needsRecoveryRoll`,
 *  du soin d'`applyRecoveryDay` et des alertes du repos en vue. LDB 16 l.74, l.105 ; LDB 18 l.338 */
export function refusDeRecuperation(c: Combatant, cat: Catalogue = catalogueDuProcessus()): MotifDeRefusDeRecuperation | null {
  if (unstable(c, cat)) return 'instable';
  if (soinBloqueAZero(c, cat)) return 'soinBloque';
  return isDeprived(c) ? 'prive' : null;
}

/** L'entrée qu'une nuit écrit pour un dormeur que le repos ne soigne pas (`refusDeRecuperation`) ; `null` s'il
 *  récupère. Partagée par la nuit d'un bloc (`restRecovery`) et la nuit en cascade (`nuitDuDormeur`). */
function entreeSansRecuperation(c: Combatant, cat: Catalogue): EntreeDuJournal | null {
  if (c.dead || c.outOfRencontre) return null;
  const cause = refusDeRecuperation(c, cat);
  return cause ? entreeDeSansObjet(nomDe(c), { motif: 'sansRecuperation', cause }) : null;
}

/** Le cycle des maladies de la fiche `c` (`cycleDeFiche`), à son Bonus d'Endurance. */
const cycleDe = (c: Combatant, defer: UpkeepDeferTest, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>): CycleDeFiche =>
  cycleDeFiche(c, defer, () => bonus(effectiveChar(c, 'endurance', cat)), peutDeclarer, cat, perdre);

/** Le temps de `depuis` à `jusqua`, en minutes d'horloge, vécu par les maladies de la fiche `c` (`vivreLesMaladies`), Tests de fin
 *  différés à `defer`, puis ses États portés réconciliés et le Test de chaque fin de symptôme due (`finsDeSymptome`) différé.
 *  Mute `c`, rend le journal. LDB 20 l.10-14, l.163, l.170, l.188 ; CRB 039 l.197 */
export function vivreLesMaladiesDeLaFiche(
  c: Combatant, { depuis, jusqua }: { depuis: number; jusqua: number }, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest,
  peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  if (c.dead) return [];
  const log = c.diseases?.length
    ? [...vivreLesMaladies(c, depuis, jusqua, ouvrir, cycleDe(c, defer, peutDeclarer, cat, perdre), cat), ...syncDerivedConditions(c, cat)] : [];
  // LDB 20 l.163 ; CRB 039 l.197
  const fins = c.finsDeSymptome ?? [];
  c.finsDeSymptome = undefined;
  for (const fin of fins) {
    const noeud = garanti(entreeDe('symptoms', fin.symptome, cat)?.aLaFin, fin.symptome, 'Test à la fin du symptôme');
    defer({
      kind: 'maladie-fin-de-symptome',
      label: t('step.sujetPrecision', { sujet: refLabel('symptoms', { id: fin.symptome }, undefined, cat), precision: refLabel(CATEGORY_BY_SOURCE_KIND[fin.source.kind], { id: fin.source.id }, undefined, cat) }),
      test: idsDuNoeud(noeud),
      difficulty: noeud.test.difficulty,
      meta: { source: fin.source, symptomId: fin.symptome },
    });
  }
  return log;
}

/**
 * Le `minuit` des maladies (LDB 20) de `c`, appelé par l'entretien quotidien (#T3) à CHAQUE franchissement de jour (repos OU
 * PAS) : leur cycle du jour, soin d'un soignant compris (`journeeDesMaladies`, LDB 09 l.265 ; CRB 039 l.201), celui des symptômes
 * octroyés sans maladie (`cycleDuSymptome`), puis leur vie de ce minuit à `jusqua` (`vivreLesMaladies`) ; les États PORTÉS par
 * les passifs des symptômes (Malaise → Exténué l.188, Fièvre (Grave) → Inconscient l.170) se réconcilient par le SOCLE
 * `syncDerivedConditions`, jamais un delta de compte par symptôme. Mute `c`, renvoie le journal.
 */
export function dailyDiseaseUpkeep(
  c: Combatant, { minuit, jusqua }: { minuit: number; jusqua: number }, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest, caredFor = false,
  peutDeclarer: CycleDeFiche['peutDeclarer'] = undefined, cat: Catalogue = catalogueDuProcessus(),
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']> = perteSansCritique(cat),
): EntreeDuJournal[] {
  if (c.dead) return [];
  // MSRC 16 l.138
  if (c.residualDiseaseTestMod) c.residualDiseaseTestMod = c.residualDiseaseTestMod - 1 || undefined;
  const log = c.diseases?.length
    ? [...journeeDesMaladies(c, minuit, caredFor, ouvrir, cycleDe(c, defer, peutDeclarer, cat, perdre), cat), ...syncDerivedConditions(c, cat)] : [];
  // CRB 040 l.7 ; CRB 039 l.195
  const contracter: Parameters<typeof cycleDuSymptome>[2] = (maladie, temps) => { log.push(...contractDiseaseOnce(c, maladie, ouvrir, temps, cat)); };
  for (const s of activeSymptoms(c)) if ('effet' in s.origine) cycleDuSymptome(c, s, contracter, log, defer, cat, perdre);
  log.push(...vivreLesMaladiesDeLaFiche(c, { depuis: minuit, jusqua }, ouvrir, defer, peutDeclarer, cat, perdre));
  return log;
}

/** Le temps `sur` de la maladie `maladieId` de `c`, tombé à `total` (`poserLeTemps`) : ce que la fiche en vit, Tests de cycle
 *  différés à `defer`, puis ses États portés réconciliés. Mute `c`, renvoie le journal. LDB 20 l.10-14, l.170, l.188 */
export function poserLeTempsDeLaFiche(
  c: Combatant, maladieId: string, sur: TempsDu['sur'], total: number, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest,
  peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  const log = poserLeTemps(c, maladieId, sur, total, ouvrir, cycleDe(c, defer, peutDeclarer, cat, perdre), cat);
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/**
 * L'issue `issue` du Test de fin de Durée de la maladie `diseaseName` de `c` : elle se résout (`applyDiseasePersist`), `jouer`
 * applique les ops qu'elle rend, la maladie qui reste vit ce qui l'attendait (`rejouerLAttente`), ses temps à `ouvrir` et ses Tests
 * à `defer`, puis les États portés par les symptômes se réconcilient (`syncDerivedConditions`). Mute `c`, rend le journal.
 * LDB 20 l.188, l.200 ; MDG 14 l.220
 *
 * Le foyer est CE module et non `disease.ts` : la réconciliation lit `conditions`, que `disease.ts` ne
 * peut pas importer (cycle mesuré `conditions` → `trauma` → `disease`).
 */
export function applyDiseaseEnd(
  c: Combatant, diseaseName: string, issue: IssueDeTest, jouer: (ops: GameOp[]) => Applique, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest,
  peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  const { applique, ops } = applyDiseasePersist(c, diseaseName, issue, ouvrir, cat, perdre);
  return [
    ...applique, ...(ops.length ? jouer(ops) : []),
    ...rejouerLAttente(c, diseaseName, ouvrir, cycleDe(c, defer, peutDeclarer, cat, perdre), cat), ...syncDerivedConditions(c, cat),
  ];
}

/** Les maladies portées que guérirait `cureDiseases`, la seule `disease` quand elle est nommée ; une séquelle a déjà guéri.
 *  LDB 20 l.176 */
export const maladiesAGuerir = (c: Combatant, disease: string | undefined): Disease[] =>
  (c.diseases ?? []).filter((d) => d.phase !== 'sequelle' && (!disease || d.id === disease));

/** Retire jusqu'à `n` maladies de `c`, la seule `disease` quand elle est nommée, actives d'abord, l'immunité après
 *  guérison et les États que portaient leurs symptômes compris. Mute `c`, renvoie le journal. LDB 43 l.54-60 ;
 *  LDB 20 l.127-129 ; MSR 08 l.70 */
export function cureDiseases(
  c: Combatant, n: number, disease: string | undefined, source: SourceDuFait | undefined, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  if (!c.diseases?.length || n <= 0) return [];
  const order = maladiesAGuerir(c, disease).sort((a, b) => (maladieDeclaree(a) ? 0 : 1) - (maladieDeclaree(b) ? 0 : 1));
  const removed = new Set(order.slice(0, n));
  c.diseases = c.diseases.filter((d) => !removed.has(d));
  const log = [...removed].map((d) => guerison(c, d, cat, source));
  c.diseases.push(...[...removed].filter((d) => d.phase === 'sequelle'));
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/** Le filtre d'un raccourcissement de maladie : `disease` en scope l'id, `once` exclut une maladie déjà bénie. */
export interface OptionsDeBenediction { disease?: string; once?: boolean }

/** La maladie ACTIVE à Durée décomptée que raccourcirait `blessDiseaseDuration`, ou `undefined`. LDB 41 l.84 ; MSR 08 l.74 */
export function maladieABenir(c: Combatant, opts: OptionsDeBenediction = {}): Disease | undefined {
  return (c.diseases ?? []).find((d) => d.phase === 'active' && !d.tempsDus && !sansEcheance(d)
    && (!opts.disease || d.id === opts.disease)
    && (!opts.once || !d.convalescenceBlessed));
}

/** Raccourcit la maladie active `dz` de `c` (`maladieABenir`) de `days` jour(s), jamais sous 1 jour restant ni au-delà de
 *  sa durée ; `once` pose son verrou. Mute `c`, rend la Durée raccourcie (0 : inchangée). LDB 41 l.84 ; MSRC 04 l.186, l.241 */
export function blessDiseaseDuration(c: Combatant, dz: Disease, days: number, once: boolean | undefined = undefined): Applique {
  if (once) dz.convalescenceBlessed = true;
  const avant = dz.minutesLeft;
  dz.minutesLeft = Math.min(avant, Math.max(MINUTES_PER_DAY, avant - Math.max(0, days) * MINUTES_PER_DAY));
  const jours = dz.minutesLeft === avant ? 0 : Math.max(1, Math.round((avant - dz.minutesLeft) / MINUTES_PER_DAY));
  return [entreeDeDureeDeMaladie(c, dz.id, jours ? -jours : 0)];
}

/** Jet d'une nuit (bilan structuré de la modale de Repos) : récupération ou cauchemars. */
export interface RestRoll extends Pick<TestResult, 'target' | 'roll' | 'sl' | 'success'> {
  kind: 'recuperation' | 'cauchemar';
  difficulty: Difficulty;
  base: number;
}

/** Un héros doit-il lancer le Test de récupération à son échéance (CRB 038 l.13, LDB 18 l.296) ? (Non si mort/éjecté, refusé par
 *  `refusDeRecuperation`, ou PB plein.) Sépare la DÉCISION du jet (pour différer en cascade) de son application. */
export function needsRecoveryRoll(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !c.dead && !c.outOfRencontre && refusDeRecuperation(c, cat) === null && c.wounds.current < c.wounds.max;
}

/** CRB 038 l.13. Pendant le report, les soins réduisent le manque sur la fiche du patient
 *  (applyHealWounds). Le Test, même raté, ne peut consommer sa journée qu’une fois. */
export function solderLaRecuperation(c: Combatant, jour: number): number {
  const attentes = c.recuperationsEnAttente;
  const i = attentes?.findIndex((r) => r.jour === jour) ?? -1;
  if (!attentes || i < 0) return 0;
  const [solde] = attentes.splice(i, 1);
  if (!attentes.length) delete c.recuperationsEnAttente;
  return solde.manque;
}

/** Le jour `jour` (`dayIndex`) fut-il passé au repos déclaré depuis la minute `reposDepuis`, de son aube à sa fin ?
 *  CRB 038 l.13 ; CRB 039 l.201 ; #6164 c.7655114408 */
export const reposeDepuisLAube = (jour: number, reposDepuis: number | undefined, cat: Catalogue): boolean =>
  reposDepuis !== undefined && reposDepuis <= jour * MINUTES_PER_DAY + dawnMinute(cat);

/** Une journée vécue, telle que la nuit ou la clôture la lit : son `dayIndex`, et la minute depuis laquelle dure le repos
 *  déclaré, `undefined` sans repos déclaré. CRB 038 l.13 ; LDB 18 l.296 */
export interface JourneeVecue { jour: number; reposDepuis?: number }

/** Les journées de repos que vaut à `c` la journée dans la guérison de ses Blessures : une pour celle passée au repos
 *  (`reposeDepuisLAube`), ou couverte par l'Étape où il a pris soin de lui (`etapeDeRepos`), une de plus pour le remède qui en
 *  tient lieu (`guerisonDuJour`). Lu à la résolution du Test. LDB 18 l.296 ; CRB 038 l.13 ; EDOC 08 l.176 ; MSRC 04 l.303 */
export function journeesDeRepos(c: Combatant, { jour, reposDepuis }: JourneeVecue, cat: Catalogue): number {
  const e = c.etapeDeRepos;
  const repos = reposeDepuisLAube(jour, reposDepuis, cat) || (!!e && e.du <= jour && (e.au === undefined || jour <= e.au));
  const remede = c.guerisonDuJour?.jour === jour && c.guerisonDuJour.repos === true;
  return Number(repos) + Number(remede);
}

/** Clôt l'Étape de repos de `c` (`etapeDeRepos`), dont `jour` est le dernier, si elle dure encore. EDOC 08 l.176 */
export function cloreLEtapeDeRepos(c: Combatant, jour: number): void {
  const e = c.etapeDeRepos;
  if (e) e.au ??= Math.max(e.du, jour);
}

/** Ce que la journée écoulée donne à la guérison : ses journées de repos (`journeesDeRepos`) et, à la clôture d'un jour de 5e
 *  seulement, les Blessures dues à cette clôture ; le plafond de soin et les verrous demeurent ceux du patient à la
 *  validation. LDB 18 l.296 ; CRB 038 l.13 ; #6164 c.7655114408 */
interface JourDeRecuperation {
  journeesDeRepos: number;
  blessuresARecuperer?: number;
}

/** CRB 038 l.13 et LDB 18 l.296 ; `guerisonEnPlus` quand un Test a eu lieu et qu'une Blessure guérit, CRB 021 l.534. Le BE de repos est
 *  indépendant du succès. */
function rendreLesBlessures(c: Combatant, roll: { sl: number; success: boolean } | null, be: number, a: Applique, cat: Catalogue, jour: JourDeRecuperation): void {
  if (refusDeRecuperation(c, cat) !== null || c.wounds.current >= c.wounds.max) return;
  const rendues = (roll?.success ? Math.max(0, roll.sl) + be : 0) + jour.journeesDeRepos * be;
  const gain = roll && rendues > 0 ? rendues + guerisonEnPlus(c, cat) : rendues;
  const montant = cappedHealAmount(c, Math.min(gain, jour.blessuresARecuperer ?? gain), cat) - diseaseBlesseCount(c, cat);
  if (montant > 0) applyHealWounds(c, montant, a, { wake: jour.blessuresARecuperer !== undefined }, cat);
}

/**
 * En 5e, un `jour` à `blessuresARecuperer` applique les PB à la validation du Test de fin de journée (CRB 038 l.13). Sans
 * elles, seule la nuit fait son œuvre (CRB 042 l.93-95, l.135). En 4e, le sommeil comprend le Test de récupération — ou
 * `null` si aucun jet n'était requis (LDB 16 l.92 ; LDB 18 l.296, l.28 ; LDB 20 l.145). Mute `c` et émet les faits dans
 * `a`. Partagé par `restRecovery` (eager) et l'applicateur de cascade « recuperation » — zéro duplication.
 */
export function applyRecoveryDay(
  c: Combatant, recoveryRoll: { sl: number; success: boolean } | null, a: Applique, cat: Catalogue = catalogueDuProcessus(),
  jour: JourDeRecuperation = { journeesDeRepos: 0 },
): void {
  if (c.dead || c.outOfRencontre || unstable(c, cat)) return;
  const be = bonus(effectiveChar(c, 'endurance', cat));
  // CRB 038 l.13. La clôture ne joue aucun des effets du sommeil (CRB 042 l.93-95).
  if (jour.blessuresARecuperer !== undefined) return rendreLesBlessures(c, recoveryRoll, be, a, cat, jour);
  // LDB 18 l.338
  const starving = isDeprived(c);
  // LDB 20 l.145, l.188
  const derives = derivedStacks(c, 'extenue', cat);
  const fat = stacks(c, 'extenue', cat);
  const removable = starving ? 0 : Math.max(0, fat - derives);
  if (removable > 0) a.push(...retirerLEtat(c, 'extenue', removable, cat, undefined, 'parLeRepos'));
  // LDB 18 l.296 ; LDB 62 l.250 ; LDB 20 l.145 ; LDB 18 l.28 ; CRB 042 l.135
  if (momentDeLaRecuperation(cat) === 'finDuJour') reprendreConnaissance(c, a, undefined, cat);
  else {
    rendreLesBlessures(c, recoveryRoll, be, a, cat, jour);
    if (c.wounds.current > 0) {
      c.roundsAtZero = 0;
      reprendreConnaissance(c, a, undefined, cat);
      a.push(...retirerLEtat(c, COND.aTerre, 'tous', cat));
    }
  }
  // Le réveil ci-dessus retire TOUT l'Inconscient : celui qu'un fait toujours vivant PORTE (Fièvre
  // (Grave), LDB 20 l.170 — « vous obligeant à rester alité ») revient par la réconciliation.
  a.push(...syncDerivedConditions(c, cat));
}

/** La nuit d'un dormeur vivant dont les Tests sont des étapes : la récupération (Résistance Accessible, LDB 18 l.296)
 *  et les cauchemars (Calme Facile, LDB 21 l.95) partent par `jet` ; sans Test utile, la récupération s'applique ici, et
 *  la nuit dit pourquoi le dormeur ne récupère pas (`entreeSansRecuperation`). `journee` : la journée qui finit, dont la
 *  résolution lit ce qu'elle vaut de repos (`journeesDeRepos`). Rend les lignes de ce qu'elle applique. Partagé par la nuit du groupe
 *  (`buildNightCascade`) et celle d'un membre de la réserve (`runDailyUpkeep`). */
export function nuitDuDormeur(c: Combatant, jet: UpkeepDeferTest, journee: JourneeVecue, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  if (momentDeLaRecuperation(cat) === 'apresLeSommeil' && needsRecoveryRoll(c, cat)) {
    jet({ ...testDeRecuperation(c, journee.jour), meta: { journee } });
  } else {
    const sans = entreeSansRecuperation(c, cat);
    applyRecoveryDay(c, null, lignes, cat, { journeesDeRepos: journeesDeRepos(c, journee, cat) });
    if (sans) lignes.push(sans);
  }
  if (c.nightmares) jet({ kind: 'cauchemar', label: t('step.cauchemars'), test: { ...TEST_DES_CAUCHEMARS, contexte: 'etat' }, difficulty: 'facile' });
  return lignes;
}

/** Les nuits de `c`, une par journée de `journees`, celle qui finit avec elle
 *  (`journeesDeRepos`) : chaque nuit, le Test de récupération et sa conséquence (`applyRecoveryDay`), puis les
 *  cauchemars, l'issue de chaque Test après sa conséquence (`issueDe`) ; les Rounds d'une journée passent entre deux nuits.
 *  Rend le journal, jour par jour ; `bilan` reçoit les jets et les constats du séjour, dont un seul fait de Blessures pour
 *  tout le gain et le réveil. */
export function restRecovery(
  c: Combatant, rng: RNG, issueDe: IssueSansFenetre, journees: readonly JourneeVecue[] = [{ jour: 0 }], bilan: { jets: RestRoll[]; constats: EntreeDuJournal[] } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  if (c.dead || c.outOfRencontre) return []; // un mort / éjecté ne se repose pas
  const journal: EntreeDuJournal[] = [];
  const dire = (sans: EntreeDuJournal) => {
    journal.push(sans);
    bilan?.constats.push(sans);
  };
  // LDB 16 l.105
  if (unstable(c, cat)) {
    dire(garanti(entreeSansRecuperation(c, cat), c.id, 'dormeur à stabiliser'));
    return journal;
  }

  const startPB = c.wounds.current;
  const sejour: EntreeDuJournal[] = [];

  for (const [rang, journee] of journees.entries()) {
    // LDB 18 l.296
    let roll: TestResult | null = null;
    const recuperation = testDeRecuperation(c, journee.jour);
    const sortie: Applique = rang > 0 ? epuiserLesRoundsHorsCombat(c, cat) : [];
    if (momentDeLaRecuperation(cat) === 'apresLeSommeil' && needsRecoveryRoll(c, cat)) {
      const base = testValue(c, recuperation.test, undefined, cat);
      roll = rollTest({ porteur: c.id, teste: recuperation.test }, base, recuperation.difficulty, rng, 0, undefined, cat);
      bilan?.jets.push({ kind: 'recuperation', difficulty: recuperation.difficulty, base, target: roll.target, roll: roll.roll, sl: roll.sl, success: roll.success });
    }
    applyRecoveryDay(c, roll, sortie, cat, { journeesDeRepos: journeesDeRepos(c, journee, cat) });
    if (roll) sortie.push(...issueDe(c, recuperation.test, roll));
    if (c.nightmares) {
      const out: { base: number; result: import('./tests').TestResult }[] = [];
      sortie.push(...nightmareCheck(c, testValue(c, { ...TEST_DES_CAUCHEMARS, contexte: 'etat' }, undefined, cat), rng, issueDe, out, cat)); // LDB 21 l.95
      for (const o of out) bilan?.jets.push({ kind: 'cauchemar', difficulty: 'facile', base: o.base, target: o.result.target, roll: o.result.roll, sl: o.result.sl, success: o.result.success });
    }
    sejour.push(...sortie.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat'
      && ((e.fait.id === COND.inconscient && e.fait.valeur < 0) || e.fait.id === COND.extenue)));
    journal.push(...sortie);
  }

  const healed = c.wounds.current - startPB;
  if (healed > 0) bilan?.constats.push(entreeDeFait(c, { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: healed }));
  bilan?.constats.push(...sejour);
  const sans = entreeSansRecuperation(c, cat);
  if (sans) dire(sans);
  return journal;
}
