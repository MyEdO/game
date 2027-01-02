/**
 * Repos / nuit de sommeil — récupération hors combat.
 * Sources : Exténué LDB 16 l.92, l.101 ; Soin de Blessures LDB 18 l.294 ;
 * Cauchemars LDB 21 l.95, sur le héros marqué `nightmares` par l'auteur.
 * Pur : mute `c`, renvoie le journal. Ne dépend que d'autres modules purs du moteur.
 *
 * 5e : CRB 038 l.13. Récupérer en voyage : EDOC 053 l.50.
 *
 * Faim & Soif : `isDeprived` (`engine/provisions.ts`). LDB 18 l.336
 *
 * #T3 (cascade d'horloge) : la PROGRESSION des maladies (LDB 20 — incubation/durée en jours
 * CALENDAIRES) et la CONVALESCENCE des traumas (LDB 18 l.220)
 * ne dépendent PAS du sommeil : la première suit chaque pas d'horloge (`vivreLesMaladiesDeLaFiche`) et son cycle le minuit
 * (`dailyDiseaseUpkeep`), la seconde l'entretien quotidien (`noyau/upkeep.ts`, sur franchissement de jour, quel que soit le
 * chemin — avancerLeTemps, repos, voyage). `nuitDuDormeur` ne garde que ce qui dépend du SOMMEIL. Les maladies d'une fiche
 * restent dans ce module (pur) car il réconcilie les États DÉRIVÉS des passifs de maladie (`syncDerivedConditions`), ce qui
 * importe `conditions` — interdit dans `disease.ts` (cycle d'import via characteristics).
 */
import { effectRef, Combatant, UpkeepDeferTest, type Difficulty } from './types';
import type { IssueDeTest } from './issueDeTest';
import { bonusDe } from './characteristics';
import { type TestDesigne } from './skills';
import { retirerLEtat, reprendreConnaissance } from './poseDesEtats';
import { stacks } from './pionsDEtat';
import { hasCondition, syncDerivedConditions, derivedStacks, perteSansCritique } from './conditions';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { type Applique } from './faits';
import {
  activeSymptoms,
  contractDiseaseOnce,
  diseaseBlesseCount,
  guerison,
  idsDuNoeud,
  maladieDeclaree,
  dureJusquALaMort,
  sansEcheance,
  type Disease,
  type OuvreurDeTemps,
  type TempsDu,
} from './disease';
import { entreeDeDureeDeMaladie } from './faitsDeMaladie';
import {
  cycleDeFiche,
  cycleDuSymptome,
  applyDiseasePersist,
  journeeDesMaladies,
  poserLeTemps,
  rejouerLAttente,
  repondreParLeDestin,
  vivreLesMaladies,
  type CycleDeFiche,
} from './cycleDesMaladies';
import { regagnerLesCaracteristiques } from './pertesDeCaracteristique';
import { dawnMinute, MINUTES_PER_DAY } from './clock';
import { isDeprived } from './provisions';
import { momentDeLaRecuperation } from './regimeDesBlessures';
import { applyHealWounds, cappedHealAmount, guerisonReservee, soinBloqueAZero } from './healing';
import { enPlusParNiveau } from './combatFeatures/talents';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { libelleDeLaCible, refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { nomDe } from './nom';
import { passifsPosesSur, tempsSuspendu } from './suspension';
import { garanti } from '../lib/garanti';
import { entreeDeSansObjet, type EntreeDuJournal, type SourceDuFait } from './journal';
import { COND } from './etatsNommes';
import { testDeRegle } from './reglesChiffrees';

/** Le Test de récupération de la nuit, tel que le jet d'office, l'étape de cascade et le Test différé d'un PNJ gardé le
 *  lisent : son enjeu de nuit, son libellé, la compétence testée et sa Difficulté, que le remède de la journée `jour` de `c`
 *  remplace (`Combatant.guerisonDuJour`) ; `nuit`, celle que donne le couchage, au lieu de celle de la règle. LDB 18 l.294 ;
 *  CRB 038 l.13 ; MSRC 10 l.177 ; DSLF 119 l.33 */
export function testDeRecuperation(c: Combatant, jour: number, nuit: Difficulty | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): { kind: 'recuperation'; label: PlayerText; test: TestDesigne; difficulty: Difficulty } {
  const { skill, difficulty } = testDeRegle('guerison-des-blessures', 'recuperer', cat);
  return { kind: 'recuperation', label: t('step.recuperation'), test: { skill }, difficulty: (c.guerisonDuJour?.jour === jour ? c.guerisonDuJour.difficulty : undefined) ?? nuit ?? difficulty };
}

/** États qui empêchent un repos réparateur. LDB 16 l.105 */
function unstable(c: Combatant, cat: Catalogue): boolean {
  return (c.conditions ?? []).some(({ id }) => !!entreeDe('etats', id, cat)?.aStabiliserAvantLeRepos && hasCondition(c, id, cat));
}

/** Le motif d'un repos qui ne rend aucune Blessure (`rest.refus.<motif>`). */
export type MotifDeRefusDeRecuperation = 'instable' | 'soinBloque' | 'prive' | 'guerisonReservee';

/** Pourquoi le repos ne rend à `c` aucune Blessure : États à stabiliser (`unstable`), soin bloqué à 0
 *  Blessure (`soinBloqueAZero`), guérison réservée (`guerisonReservee`), privation (`isDeprived`) ; `null` sinon. Verdict de `needsRecoveryRoll`,
 *  du soin d'`applyRecoveryDay` et des alertes du repos en vue. LDB 16 l.74, l.105 ; LDB 18 l.336 */
export function refusDeRecuperation(c: Combatant, cat: Catalogue = catalogueDuProcessus()): MotifDeRefusDeRecuperation | null {
  if (unstable(c, cat)) return 'instable';
  if (soinBloqueAZero(c, cat)) return 'soinBloque';
  if (guerisonReservee(c, undefined, cat)) return 'guerisonReservee';
  return isDeprived(c) ? 'prive' : null;
}

/** L'entrée qu'une nuit écrit pour un dormeur que le repos ne soigne pas (`refusDeRecuperation`) ; `null` s'il
 *  récupère. */
function entreeSansRecuperation(c: Combatant, cat: Catalogue): EntreeDuJournal | null {
  if (c.dead || c.outOfRencontre) return null;
  const cause = refusDeRecuperation(c, cat);
  return cause ? entreeDeSansObjet(nomDe(c), { motif: 'sansRecuperation', cause }) : null;
}

/** Le cycle des maladies de la fiche `c` (`cycleDeFiche`), à son Bonus d'Endurance. */
const cycleDe = (c: Combatant, defer: UpkeepDeferTest, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>): CycleDeFiche =>
  cycleDeFiche(c, defer, () => bonusDe(c, 'endurance', undefined, cat), peutDeclarer, cat, perdre);

/** Le temps de `depuis` à `jusqua`, en minutes d'horloge, vécu par les maladies de la fiche `c` (`vivreLesMaladies`), Tests de fin
 *  différés à `defer`, puis ses États portés réconciliés et le Test de chaque fin de symptôme due (`finsDeSymptome`) différé.
 *  Mute `c`, rend le journal. LDB 20 l.10-14, l.157, l.164, l.182 ; CRB 039 l.197 */
export function vivreLesMaladiesDeLaFiche(
  c: Combatant, { depuis, jusqua }: { depuis: number; jusqua: number }, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest,
  peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  if (c.dead) return [];
  const log = c.diseases?.length
    ? [...vivreLesMaladies(c, depuis, jusqua, ouvrir, cycleDe(c, defer, peutDeclarer, cat, perdre), cat), ...syncDerivedConditions(c, cat)] : [];
  // LDB 20 l.157 ; CRB 039 l.197
  const fins = c.finsDeSymptome ?? [];
  c.finsDeSymptome = undefined;
  for (const fin of fins) {
    const noeud = garanti(entreeDe('symptoms', fin.symptome, cat)?.aLaFin, fin.symptome, 'Test à la fin du symptôme');
    defer({
      kind: 'maladie-fin-de-symptome',
      label: t('step.sujetPrecision', { sujet: refLabel('symptoms', { id: fin.symptome }, undefined, cat), precision: libelleDeLaCible(effectRef({ source: fin.source })!, cat) }),
      test: idsDuNoeud(noeud, cat),
      difficulty: noeud.test.difficulty,
      meta: { source: fin.source, symptom: fin.symptome },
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
  // MSRC 55 l.72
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
 *  différés à `defer`, puis ses États portés réconciliés. Mute `c`, renvoie le journal. LDB 20 l.10-14, l.164, l.182 */
export function poserLeTempsDeLaFiche(
  c: Combatant, maladieId: string, sur: TempsDu['sur'], total: number, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest,
  peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  const log = poserLeTemps(c, maladieId, sur, total, ouvrir, cycleDe(c, defer, peutDeclarer, cat, perdre), cat);
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/** La réponse de `c` à l'offre du Destin contre la maladie `maladieId` (`repondreParLeDestin`), Tests de cycle différés à
 *  `defer`, puis ses États portés réconciliés. Mute `c`, rend le journal. LRCC 65 l.84 */
export function repondreAuDestinDeLaFiche(
  c: Combatant, maladieId: string, paye: boolean, ouvrir: OuvreurDeTemps, defer: UpkeepDeferTest,
  peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  const log = repondreParLeDestin(c, maladieId, paye, ouvrir, cycleDe(c, defer, peutDeclarer, cat, perdre), cat);
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/**
 * L'issue `issue` du Test de fin de Durée de la maladie `diseaseName` de `c` : elle se résout (`applyDiseasePersist`), `jouer`
 * applique les ops qu'elle rend, la maladie qui reste vit ce qui l'attendait (`rejouerLAttente`), ses temps à `ouvrir` et ses Tests
 * à `defer`, puis les États portés par les symptômes se réconcilient (`syncDerivedConditions`). Mute `c`, rend le journal.
 * LDB 20 l.182, l.194 ; MDG 75 l.19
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

/** Les maladies portées que guérirait `cureDiseases`, la seule `disease` quand elle est nommée ; une séquelle a déjà guéri, et
 *  rien ne guérit d'une maladie jusqu'à la mort. LDB 20 l.170 ; LRCC 65 l.84 */
export const maladiesAGuerir = (c: Combatant, disease: string | undefined, saufMagiques: true | undefined, cat: Catalogue): Disease[] =>
  (c.diseases ?? []).filter((d) => d.phase !== 'sequelle' && !dureJusquALaMort(d.id, cat) && (!disease || d.id === disease) && !(saufMagiques && d.magique));

/** Retire jusqu'à `n` maladies de `c`, la seule `disease` quand elle est nommée, actives d'abord, l'immunité après
 *  guérison et les États que portaient leurs symptômes compris. Mute `c`, renvoie le journal. LDB 43 l.54-60 ;
 *  LDB 20 l.123 ; MSR 53 l.19 */
export function cureDiseases(
  c: Combatant, n: number, disease: string | undefined, source: SourceDuFait | undefined, cat: Catalogue = catalogueDuProcessus(), saufMagiques: true | undefined = undefined,
): EntreeDuJournal[] {
  if (!c.diseases?.length || n <= 0) return [];
  const order = maladiesAGuerir(c, disease, saufMagiques, cat).sort((a, b) => (maladieDeclaree(a) ? 0 : 1) - (maladieDeclaree(b) ? 0 : 1));
  const removed = new Set(order.slice(0, n));
  c.diseases = c.diseases.filter((d) => !removed.has(d));
  const log = [...removed].map((d) => guerison(c, d, cat, source));
  c.diseases.push(...[...removed].filter((d) => d.phase === 'sequelle'));
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/** Le filtre d'un raccourcissement de maladie : `disease` en scope l'id, `once` exclut une maladie déjà bénie. */
export interface OptionsDeBenediction { disease?: string; once?: boolean }

/** La maladie ACTIVE à Durée décomptée que raccourcirait `blessDiseaseDuration`, ou `undefined`. LDB 41 l.84 ; MSR 53 l.23 ;
 *  LRCC 65 l.72 */
export function maladieABenir(c: Combatant, opts: OptionsDeBenediction = {}, cat: Catalogue = catalogueDuProcessus()): Disease | undefined {
  return (c.diseases ?? []).find((d) => d.phase === 'active' && !d.tempsDus && !sansEcheance(d) && !dureJusquALaMort(d.id, cat)
    && (!opts.disease || d.id === opts.disease)
    && (!opts.once || !d.convalescenceBlessed));
}

/** Raccourcit la maladie active `dz` de `c` (`maladieABenir`) de `days` jour(s), jamais sous 1 jour restant ni au-delà de
 *  sa durée ; `once` pose son verrou. Mute `c`, rend la Durée raccourcie (0 : inchangée). LDB 41 l.84 ; MSRC 10 l.91, l.141 */
export function blessDiseaseDuration(c: Combatant, dz: Disease, days: number, once: boolean | undefined = undefined): Applique {
  if (once) dz.convalescenceBlessed = true;
  const avant = dz.minutesLeft;
  dz.minutesLeft = Math.min(avant, Math.max(MINUTES_PER_DAY, avant - Math.max(0, days) * MINUTES_PER_DAY));
  const jours = dz.minutesLeft === avant ? 0 : Math.max(1, Math.round((avant - dz.minutesLeft) / MINUTES_PER_DAY));
  return [entreeDeDureeDeMaladie(c, dz.id, jours ? -jours : 0)];
}

/** Un héros doit-il lancer le Test de récupération à son échéance (CRB 038 l.13, LDB 18 l.294) ? (Non si mort/éjecté, refusé par
 *  `refusDeRecuperation`, ou PB plein.) Sépare la DÉCISION du jet (pour différer en cascade) de son application. */
export function needsRecoveryRoll(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !c.dead && !c.outOfRencontre && !tempsSuspendu(c) && refusDeRecuperation(c, cat) === null && c.wounds.current < c.wounds.max;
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
 *  déclaré, `undefined` sans repos déclaré. CRB 038 l.13 ; LDB 18 l.294 */
export interface JourneeVecue { jour: number; reposDepuis?: number }

/** Les journées de repos que vaut à `c` la journée dans la guérison de ses Blessures : une pour celle passée au repos
 *  (`reposeDepuisLAube`), ou couverte par l'Étape où il a pris soin de lui (`etapeDeRepos`), une de plus pour le remède qui en
 *  tient lieu (`guerisonDuJour`). Lu à la résolution du Test. LDB 18 l.294 ; CRB 038 l.13 ; EDOC 053 l.50 ; MSRC 10 l.201 */
export function journeesDeRepos(c: Combatant, { jour, reposDepuis }: JourneeVecue, cat: Catalogue): number {
  const e = c.etapeDeRepos;
  const repos = reposeDepuisLAube(jour, reposDepuis, cat) || (!!e && e.du <= jour && (e.au === undefined || jour <= e.au));
  const remede = c.guerisonDuJour?.jour === jour && c.guerisonDuJour.repos === true;
  return Number(repos) + Number(remede);
}

/** Clôt l'Étape de repos de `c` (`etapeDeRepos`), dont `jour` est le dernier, si elle dure encore. EDOC 053 l.50 */
export function cloreLEtapeDeRepos(c: Combatant, jour: number): void {
  const e = c.etapeDeRepos;
  if (e) e.au ??= Math.max(e.du, jour);
}

/** Ce que la journée écoulée donne à la guérison : ses journées de repos (`journeesDeRepos`) et, à la clôture d'un jour de 5e
 *  seulement, les Blessures dues à cette clôture ; le plafond de soin et les verrous demeurent ceux du patient à la
 *  validation. LDB 18 l.294 ; CRB 038 l.13 ; #6164 c.7655114408 */
interface JourDeRecuperation {
  journeesDeRepos: number;
  blessuresARecuperer?: number;
}

/** CRB 038 l.13 et LDB 18 l.294 ; `guerisonEnPlus` quand un Test a eu lieu et qu'une Blessure guérit, CRB 021 l.534. Le BE de repos est
 *  indépendant du succès. */
function rendreLesBlessures(c: Combatant, roll: { sl: number; success: boolean } | null, be: number, a: Applique, cat: Catalogue, jour: JourDeRecuperation): void {
  if (refusDeRecuperation(c, cat) !== null || c.wounds.current >= c.wounds.max) return;
  const rendues = (roll?.success ? Math.max(0, roll.sl) + be : 0) + jour.journeesDeRepos * be;
  const gain = roll && rendues > 0 ? rendues + enPlusParNiveau(c, 'guerisonEnPlus', cat) : rendues;
  const montant = cappedHealAmount(c, Math.min(gain, jour.blessuresARecuperer ?? gain), cat) - diseaseBlesseCount(c, cat);
  if (montant > 0) applyHealWounds(c, montant, a, { wake: jour.blessuresARecuperer !== undefined }, cat);
}

/** Les États qu'une nuit rendrait à `c` (`renduParLeRepos`) et leurs pions. LDB 18 l.336 ; LDB 20 l.139, l.182 */
const fatigueADelasser = (c: Combatant, cat: Catalogue): { etat: string; pions: number }[] =>
  isDeprived(c) ? [] : [...new Set((c.conditions ?? []).map(({ id }) => id))]
    .filter((id) => entreeDe('etats', id, cat)?.renduParLeRepos)
    .map((etat) => ({ etat, pions: stacks(c, etat, cat) - derivedStacks(c, etat, cat) }))
    .filter(({ pions }) => pions > 0);

/** Le repos ôte sa fatigue à `c` (`fatigueADelasser`), le Test d'un État tenace réussi sous `parLeReposEprouve`. LDB 16 l.95 ; MDG 53 l.62 */
export function seDelasser(c: Combatant, cat: Catalogue, portee: 'parLeRepos' | 'parLeReposEprouve'): Applique {
  return fatigueADelasser(c, cat).flatMap(({ etat, pions }) => retirerLEtat(c, etat, pions, cat, undefined, portee));
}

/** Le Test par lequel `c` rend l'État `etat` au repos (`etatTenace.test`) : aucun si un autre passif le tient sans Test. MDG 53 l.62 */
function testDeLEtatTenace(c: Combatant, etat: string): NonNullable<Extract<GameOp, { op: 'etatTenace' }>['test']> | undefined {
  const tenaces = passifsPosesSur(c).flatMap((op) => (op.op === 'etatTenace' && op.etat.id === etat ? [op] : []));
  return tenaces.every((op) => op.test && !op.verrou) ? tenaces[0]?.test : undefined;
}

/**
 * En 5e, un `jour` à `blessuresARecuperer` applique les PB à la validation du Test de fin de journée (CRB 038 l.13). Sans
 * elles, seule la nuit fait son œuvre (CRB 042 l.93-95, l.135). En 4e, le sommeil comprend le Test de récupération — ou
 * `null` si aucun jet n'était requis (LDB 16 l.92 ; LDB 18 l.294, l.30 ; LDB 20 l.139). Mute `c` et émet les faits dans
 * `a`.
 */
export function applyRecoveryDay(
  c: Combatant, recoveryRoll: { sl: number; success: boolean } | null, a: Applique, cat: Catalogue = catalogueDuProcessus(),
  jour: JourDeRecuperation = { journeesDeRepos: 0 },
): void {
  if (c.dead || c.outOfRencontre || tempsSuspendu(c) || unstable(c, cat)) return; // ADE3 47 l.57
  const be = bonusDe(c, 'endurance', undefined, cat);
  // CRB 038 l.13. La clôture ne joue aucun des effets du sommeil (CRB 042 l.93-95).
  if (jour.blessuresARecuperer !== undefined) return rendreLesBlessures(c, recoveryRoll, be, a, cat, jour);
  a.push(...regagnerLesCaracteristiques(c, (regain) => (regain.parJourDeRepos ?? 0) * jour.journeesDeRepos));
  if (jour.journeesDeRepos > 0) c.activeEffects = c.activeEffects?.filter((e) => !e.passive?.some((op) => op.op === 'etatTenace' && op.jusquAuJourDeRepos)); // DSLF 113 l.45
  a.push(...seDelasser(c, cat, 'parLeRepos'));
  // LDB 18 l.294 ; LDB 62 l.248 ; LDB 20 l.139 ; LDB 18 l.30 ; CRB 042 l.135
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
  // (Grave), LDB 20 l.164 — « vous obligeant à rester alité ») revient par la réconciliation.
  a.push(...syncDerivedConditions(c, cat));
}

/** La nuit d'un dormeur vivant dont les Tests sont des étapes : la récupération (LDB 18 l.294)
 *  et les cauchemars (LDB 21 l.95) partent par `jet` ; sans Test utile, la récupération s'applique ici, et
 *  la nuit dit pourquoi le dormeur ne récupère pas (`entreeSansRecuperation`). `journee` : la journée qui finit, dont la
 *  résolution lit ce qu'elle vaut de repos (`journeesDeRepos`) ; `nuit` : la Difficulté que son couchage donne à la récupération. Rend les lignes de ce qu'elle applique. Partagé par la nuit du groupe
 *  (`buildNightCascade`) et celle d'un membre de la réserve (`runDailyUpkeep`). */
export function nuitDuDormeur(c: Combatant, jet: UpkeepDeferTest, journee: JourneeVecue, cat: Catalogue = catalogueDuProcessus(), nuit?: Difficulty): EntreeDuJournal[] {
  if (tempsSuspendu(c)) return []; // ADE3 47 l.57
  const lignes: EntreeDuJournal[] = [];
  if (momentDeLaRecuperation(cat) === 'apresLeSommeil' && needsRecoveryRoll(c, cat)) {
    jet({ ...testDeRecuperation(c, journee.jour, nuit, cat), meta: { journee } });
  } else {
    const sans = entreeSansRecuperation(c, cat);
    applyRecoveryDay(c, null, lignes, cat, { journeesDeRepos: journeesDeRepos(c, journee, cat) });
    if (sans) lignes.push(sans);
  }
  const eprouve = c.outOfRencontre ? undefined : fatigueADelasser(c, cat).map(({ etat }) => testDeLEtatTenace(c, etat)).find((test) => test !== undefined);
  if (eprouve) jet({ kind: 'extenue-tenace', label: t('step.extenueTenace'), test: { ...(eprouve.skill ? { skill: eprouve.skill } : { characteristic: garanti(eprouve.characteristic, 'extenue-tenace', 'sujet du Test') }), contexte: 'etat' }, difficulty: eprouve.difficulty });
  if (c.nightmares) {
    const { skill, difficulty } = testDeRegle('trauma', 'cauchemars', cat);
    jet({ kind: 'cauchemar', label: t('step.cauchemars'), test: { skill, contexte: 'etat' }, difficulty });
  }
  return lignes;
}
