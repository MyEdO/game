/** Le jet d’une étape : opposition, rangées, dés posés et traces. */
import { stepInteraction } from './interactionDEtape';
import { campDuJet, entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { type AttenteDEtape, type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import type { PlayerText } from '../i18n/playerText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { sommeDesModificateursDR, type Difficulty } from '../engine/types';
import { d100, plageNaturelle, type RNG, type DiceSpec } from '../engine/dice';
import type {
  CascadeStep,
  PendingCascade,
  RowSurface,
  CascadeRoll,
  BatchParticipant,
  CascadeAggregate,
  CascadeSecondRead,
  CascadeDeDecl,
  CascadeDeTirage,
  CascadeDeResult,
  CascadeTableDecl,
  StepEvaluation,
} from './pendings/cascade';
import type { CascadeRollStep, CascadeTestStep, CascadeStepMeta } from './pendings/etape';
import type { OpposedRowFreeze } from './pendings/gels';
import type { ForcedPick, RollParticipant, PendingBase } from './fluxDeJet/contrat';
import { refuserGeste } from './refusVisible';
import { malusDeLaLigne } from './ligneDeJet';
import { entreeDOppositionFigee } from './libellesDeJet';
import { garanti } from '../lib/garanti';
import { getTestPolicy } from '../engine/testPolicy';
import { dataLabel } from '../data/schemas/dataLabel';
import { decidingSeat, intentAllowedFor } from './netOwnership';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { enchainementOuvert } from './etapeDAttaque';
import { porteurParId } from './monde/combatants';
import { pnjDeSceneHorsRencontre } from './monde/sceneNpc';
import {
  jeterLeD100,
  jeterLeDe,
  type DeJete,
  jeterLeCombine,
  bumpSL,
  cibleBrute,
  cibleDe,
  lireLeSeuil,
  issueAgregee,
  evaluateTest,
  combinerLesTests,
  bestForcedRoll,
  estJete,
  hydrateTR,
  refusSansJet,
  cibleMesuree,
  type CeQueTeste,
  type Cible,
  type CibleMesuree,
  type EchecSansJet,
  type JetDeTest,
  type JetPose,
  type TestResult,
  contexteDuJet,
  drCompte,
  forcedTR,
  jetPose,
  auDRRequis,
  sommeDesDRComptes,
} from '../engine/tests';
import { resolveOpposed, opposedBranchSuccess } from '../engine/testOppose';
import { deciderLeTest, type IssueDecidee } from '../engine/paliersDeTest';
import { trancherParLaTaille } from '../engine/size';
import { battleRng } from './battleRng';
import { tablesPosees } from './tablesPosees';
import { TOUT_RESOUDRE } from './combatAuto';
import { deNuJete, liveTableDecl, plageDuDeNu, tableDuTirage, tableSpec, tableStepResolved, tirageDeTable } from './tableDEtape';

/** L'étape est-elle prête à être validée ? jet → lancée (`result`, celui de l'attaque sous `meta.coup`, de l'incantation sous `meta.incantation`) ; table → tirée (`table.result`) ;
 *  batch → TOUS les participants INTERACTIFS ont un `result` ; quantité → un nombre est posé
 *  (`amount` — le mint en pose un d'ouverture, cf. `rollSeam.quantityStep`) ; choix → tranchée
 *  (`chosen`) ; affichage → toujours, sauf l'offre de frappe suivante d'un enchaînement ouvert (`enchainementOuvert`, #5636) et une
 *  étape qui attend ce qu'un réglage engage (`aEngager`).
 *
 *  CONTRAT d'une rangée TÉMOIN (`interactive:false`) : elle NAÎT avec son `result` — c'est son
 *  PRODUCTEUR qui le roule à la construction (`coureurs.rangeeDeCourse`). Rien ne
 *  roule les rangées d'une étape ouverte : `rollBatchParticipants` n'est appelé QUE par les pilotes
 *  « tout résoudre »/immédiat (`resolveRemainingCascade`/`runCascadeImmediate`). Une témoin sans
 *  `result` n'en obtiendrait donc jamais — et comme elle ne freine pas ce prédicat, son jet serait
 *  simplement PERDU à la validation. */
export function stepReady(step: CascadeStep, s: Partial<Jeu>): boolean {
  if (step.committed) return true;
  switch (stepInteraction(step)) {
    case 'jet': return !!(step.meta?.coup ?? step.meta?.incantation ?? step).result;
    case 'table': return !!step.table!.result;
    case 'de': return !!step.de!.result;
    case 'batch': return step.participants!.every((p) => p.interactive === false || !!p.result);
    case 'quantite': return step.amount != null;
    case 'choix': return step.chosen != null;
    case 'affichage': return !step.aEngager && !enchainementOuvert(s, step);
  }
}

/** Ce qui ferme « tout résoudre » sur l'étape `etape`, que `resolveRemainingCascade` ne joue pas : elle attend un réglage, une frappe suivante, ou la clôture de son
 *  incantation. */
export function fermetureHoteDeToutResoudre(s: Jeu, etape: CascadeStep): 'etapeHoteEnAttente' | 'horsSiege' | null {
  if (!etape.meta?.incantation && (stepInteraction(etape) !== 'affichage' || stepReady(etape, s))) return null;
  const { verbe, flux } = TOUT_RESOUDRE;
  return intentAllowedFor(s, decidingSeat(s), verbe, [flux]) ? 'etapeHoteEnAttente' : 'horsSiege';
}

/**
 * BORNE d'une saisie de quantité — SITE UNIQUE : la valeur est ramenée dans `[min, max]` et calée sur
 * le pas déclaré depuis `min` (une étape qui compte de 5 en 5 ne rend pas 7). Le poseur d'état
 * (`setCascadeAmount`) et le mint (`rollSeam.quantityStep`) l'appellent tous deux : la valeur
 * d'OUVERTURE et la valeur SAISIE obéissent à la même règle, sinon l'ouverture pourrait porter un
 * nombre que le compteur ne sait plus atteindre. PURE.
 */
export function clampStepAmount(q: NonNullable<CascadeStep['quantity']>, n: number): number {
  // TOTALE : un champ numérique vidé rend `NaN` (`Number('')`), qui traverserait toute comparaison
  // (`NaN < min` est faux, `Math.min` le propage) et poserait un `amount` illisible. Seul `NaN` est
  // hors domaine — un infini, lui, tombe naturellement sur la borne qu'il vise.
  if (Number.isNaN(n)) return q.min;
  const pas = Math.max(1, Math.floor(q.step ?? 1));
  const cale = q.min + Math.round((Math.round(n) - q.min) / pas) * pas;
  return Math.min(q.max, Math.max(q.min, cale));
}

/** La SECONDE LECTURE du jet `result` d'un Test combiné, sous la déclaration `second` de son étape : celle que son dé a
 *  mesurée (`TestResult.secondeLecture`). `undefined` sans déclaration ni jet. LDB 12 l.202-208 */
export function secondReadOf(second: CascadeSecondRead | undefined, result: CascadeRoll | null | undefined):
{ label: string; target: number; base?: number; difficulty?: Difficulty; roll: number; sl: number; success: boolean; sansDe?: true } | undefined {
  if (!second || !result) return undefined;
  const b = garanti(result.secondeLecture, second.teste.skill?.id ?? second.teste.characteristic, 'seconde lecture du jet');
  return {
    label: second.label,
    target: second.target,
    ...(second.base != null ? { base: second.base } : {}),
    ...(second.difficulty ? { difficulty: second.difficulty } : {}),
    roll: b.roll,
    sl: b.sl,
    success: b.success,
    ...(result.sansDe && b.success ? { sansDe: true as const } : {}),
  };
}

/** Le jet `jet` de l'étape `step`, tel qu'une opposition le lit : une issue décidée l'y tranche (`dOffice`). LDB 12 l.160 ;
 *  HEPG 17 l.21 */
export const jetDeLOpposition = (step: Pick<CascadeStep, 'base' | 'decidee'>, jet: CascadeRoll, cat: Catalogue): TestResult =>
  ({ ...hydrateTR({ ...jet, base: step.base }, cat), ...(step.decidee ? { dOffice: true as const } : {}) });

/** Le Test opposé de deux étapes jetées, `attaque` contre `defense`, chacune son issue entière (`issueEntiere`), l'attaque à l'initiative
 *  ou sans initiateur (`initiateur`) : le juge (`resolveOpposed`) et les deux Tests qu'il a lus. LDB 12 l.160 ; CRB 024 l.83 */
export function issueOpposee(attaque: CascadeStep, defense: CascadeStep, cat: Catalogue, initiateur: 'attaquant' | null = 'attaquant') {
  const [a, d] = [attaque, defense].map((etape) => {
    const r = issueEntiere(etape);
    return jetDeLOpposition(etape, garanti(estJete(r) ? r : undefined, etape.id, 'Test opposé jeté'), cat);
  });
  return { ...resolveOpposed(a, d, getTestPolicy(cat), initiateur), a, d };
}

/** L'issue ENTIÈRE du jet d'une étape ou d'une rangée `p` : un Test combiné (`second`) n'est réussi que si ses deux
 *  lectures le sont, au DR de la plus faible ; une issue décidée vaut pour les deux. LDB 12 l.206 */
export function issueEntiere<P extends Pick<PendingBase, 'decidee'> & { second?: CascadeSecondRead; result?: CascadeRoll | EchecSansJet | null }>(p: P): P['result'] {
  const r = p.result;
  const b = estJete(r) && !p.decidee ? secondReadOf(p.second, r) : undefined;
  return (b && estJete(r) ? { ...r, success: r.success && b.success, sl: Math.min(r.sl, b.sl) } : r) as P['result'];
}

/**
 * ISSUE d'un jet de cascade OPPOSÉ à un jet d'adversaire FIGÉ — SOURCE UNIQUE (étape MONO du flux
 * `cascade`, rangée d'une étape BATCH) : `resolveOpposed` est le SEUL juge (LDB 12 l.160) et
 * `opposedBranchSuccess` la SEULE lecture de branche (statu quo à l'égalité parfaite). `bonusSL`
 * s'ajoute au DR du défenseur AVANT l'opposition (Piège-lame, LDB 62 l.278) sans entrer dans le `sl`
 * reporté ; `selonLaTaille` impose l'issue d'un Test opposé de Force (LDB 85 l.378) ; `statuQuo` marque l'égalité parfaite — rien ne s'est passé, ce n'est pas un Test raté.
 *
 * `defBase` = le Niveau de Compétence NU du défenseur, quand l'émetteur l'a posé : il n'entre QUE
 * dans l'opposition. Absent ⇒ les deux camps retombent sur leurs cibles (tout-ou-rien d'`openValues`) :
 * le dé est jeté sur une cible DÉJÀ modifiée, l'opposer à un `base` d'attaquant comparerait deux
 * grandeurs distinctes. PURE.
 */
export function resoudreOppositionDeCascade(def: TestResult, opp: OpposedRowFreeze, defBase?: number) {
  const initiateur = opp.sansInitiateur ? null : opp.defenderMustWin ? 'defenseur' : 'attaquant';
  const issue = resolveOpposed(opp.aT, { ...bumpSL(def, opp.bonusSL ?? 0), base: defBase }, undefined, initiateur);
  return opp.selonLaTaille ? trancherParLaTaille(issue, opp.selonLaTaille) : issue;
}

/** L'opposition d'une étape mono jetée `jet` contre le jet figé de son `meta.opposed` (`resoudreOppositionDeCascade`) ;
 *  `undefined` pour une étape non opposée. LDB 12 l.160 */
export function oppositionDeLEtape(step: CascadeStep, jet: CascadeRoll) {
  const fige = stepOpposedFreeze(step);
  return fige && resoudreOppositionDeCascade(hydrateTR({ ...jet, base: step.base }), fige, step.base);
}

export function opposedCascadeRoll(def: TestResult, opp: OpposedRowFreeze, target: number, defBase?: number): CascadeRoll {
  const o = resoudreOppositionDeCascade(def, opp, defBase);
  return {
    ...cibleMesuree(def), roll: def.roll, target, sl: def.sl,
    success: opposedBranchSuccess(o, opp.defenderMustWin),
    ...(o.winner === 'egalite' ? { statuQuo: true as const } : {}),
  };
}

/**
 * LA LECTURE D'UN DÉ D'ÉTAPE (#1426) — expression UNIQUE des deux évaluations (`CascadeStep.evaluation`),
 * lue par les TROIS pilotes (interactif `FLOWS.cascade`, « tout résoudre », immédiat) et par les
 * rangées batch. Deux lectures, jamais une troisième :
 *  - `'test'` (défaut) : la lecture WFRP complète, déléguée à `evaluateTest` (bandes LDB 12 l.28 + DR) ;
 *  - `'seuil'` : `dé ≤ nombre visé`, DR nul, aucune bande — le pourcentage tel que le RAW l'écrit.
 * La CIBLE n'est jamais écrêtée en mode seuil : un nombre visé de 100 vaut 100 %.
 */
export function lireDeEtape(roll: number, target: number, evaluation?: StepEvaluation): CascadeRoll {
  if (evaluation === 'seuil') return { roll, target, ...lireLeSeuil(roll, target) };
  const ev = evaluateTest(roll, cibleDe({ target }));
  return { roll, target, sl: ev.sl, success: ev.success };
}

/** Les modificateurs négatifs que nomme une étape, une rangée ou une seconde lecture, pour son jet (`malusDeLaLigne`). */
const malusNomme = (l: Parameters<typeof malusDeLaLigne>[0]): Pick<JetDeTest, 'malus'> => {
  const malus = malusDeLaLigne(l);
  return malus ? { malus } : {};
};

/** Le cadre que range une étape ou une rangée, pour son jet. LDB 10 l.19 */
const cadreRange = (p: Pick<RollParticipant, 'cadreDuTest'>): Pick<JetDeTest, 'cadre'> => (p.cadreDuTest ? { cadre: p.cadreDuTest } : {});

/** Une étape ou une rangée à cible de DR jette un Test étendu. LDB 12 l.174 */
const etenduRange = (p: Pick<RollParticipant, 'extendedDrTarget'>): Pick<JetDeTest, 'etendu'> => (p.extendedDrTarget !== undefined ? { etendu: true } : {});

/** Le jet de Test d'une étape (#4848) : son porteur (`null` pour une étape du MONDE), ce qu'elle teste, son cadre, ses malus
 *  nommés et l'Avantage que son geste dépense (`meta.avantage`). */
export function jetDeLEtape(st: CascadeTestStep): JetDeTest {
  const elanEngage = st.meta?.avantage;
  return {
    porteur: st.actorId ?? null, teste: st.teste, ...cadreRange(st), ...contexteDuJet(st), ...etenduRange(st), ...malusNomme(st),
    ...(typeof elanEngage === 'number' && elanEngage ? { elanEngage } : {}),
  };
}

/** Le jet de Test d'une rangée de bande (#4848) : son porteur (`null` pour le MONDE), ce qu'elle teste et son cadre. */
export function jetDeLaRangee(p: BatchParticipant): JetDeTest {
  return { porteur: p.id === WORLD_STEP_OWNER ? null : p.id, teste: p.teste, ...cadreRange(p), ...contexteDuJet(p), ...etenduRange(p), ...malusNomme(p) };
}

/** Le jet de la seconde lecture `second` du Test combiné de `jet`, au même cadre. LDB 12 l.206 */
const jetDuSecond = ({ malus: _malus, ...jet }: JetDeTest, second: CascadeSecondRead): JetDeTest => ({ ...jet, teste: second.teste, ...malusNomme(second) });

/** Le dé `roll` jeté pour `jet`, celui d'une étape ou d'une rangée `p` : un Test combiné (`second`) jette sa seconde
 *  lecture sur le même dé (`jeterLeCombine`), chacune observée. `force` : la réussite forcée (Résilience ;
 *  `forcedTR`), que la seconde lecture suit à son propre DR. LDB 12 l.206 ; LDB 17 l.68 */
export function jeterLEtape(
  jet: JetDeTest, p: CibleMesuree & { second?: CascadeSecondRead }, tire: number | DeJete, force?: { plancher: number },
  cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const cible = cibleDe(p);
  const roll = typeof tire === 'number' ? tire : tire.roll;
  if (force) return avecLaSeconde(jet, p, forcedTR(jet, roll, cible, force, undefined, undefined, cat), (j, r, c) => forcedTR(j, r, c, { plancher: 0 }, undefined, undefined, cat));
  return p.second ? jeterLeCombine(jet, jetDuSecond(jet, p.second), roll, cible, cibleDe(p.second), undefined, cat) : jeterLeDe(jet, tire, cible, undefined, undefined, cat);
}

/** Le jet `t` d'une étape ou d'une rangée `p`, sa seconde lecture jugée par `lire` sur le même dé quand elle en déclare
 *  une. LDB 12 l.206 */
export function avecLaSeconde(jet: JetDeTest, p: { second?: CascadeSecondRead }, t: TestResult, lire: (jet: JetDeTest, roll: number, cible: Cible) => TestResult): TestResult {
  return p.second ? combinerLesTests(t, lire(jetDuSecond(jet, p.second), t.roll, cibleDe(p.second))) : t;
}

/** Le jet `t`, inversé depuis le jet posé `avant`, sa seconde lecture relue sur le dé inversé contre la cible qu'elle avait
 *  mesurée. LDB 12 l.42, l.206 */
export function avecLaSecondeInversee(t: TestResult, avant: JetPose): TestResult {
  return avant.secondeLecture ? combinerLesTests(t, evaluateTest(t.roll, cibleBrute(avant.secondeLecture))) : t;
}

/** Le jet d'une étape ou d'une rangée `p` à l'issue décidée d'office, sans ré-opposition : la réussite prend le DR de
 *  l'étape (`drDuJetDeCascade`) ; un Test combiné suit la décision à ses deux lectures. LDB 10 l.1012-1016 ; CRB 021 l.514 ; HEPG 17 l.21 */
export function deciderLEtape(jet: JetDeTest, p: Parameters<typeof drDuJetDeCascade>[0] & CibleMesuree & { second?: CascadeSecondRead }, decidee: IssueDecidee): CascadeRoll {
  const t = deciderLeTest(jet, cibleDe(p), decidee);
  if (p.second) deciderLeTest(jetDuSecond(jet, p.second), cibleDe(p.second), decidee);
  return t.success ? drDuJetDeCascade(p, t) : { ...jetPose(t), target: p.target };
}

/**
 * LE ROULAGE d'un dé d'étape — UN d100 dans les deux modes (parité de flux RNG garantie), aucun quand l'étape
 * porte son dé (`meta.deImpose`), puis `lireDeEtape`. En mode `'test'` la cible passe par `rollTest` (qui l'écrête aux bornes de
 * `TestPolicy`) ; en mode `'seuil'` le dé est NU et la cible intacte.
 */
export function roulerDeEtape(st: CascadeRollStep, rng: RNG): CascadeRoll {
  if (st.evaluation === 'seuil') return lireDeEtape(d100(rng), st.target, st.evaluation);
  const jet = jetDeLEtape(st);
  return drDuJetDeCascade(st, jeterLEtape(jet, st, st.meta?.deImpose ?? jeterLeD100(jet, cibleDe(st), rng)), stepOpposedFreeze(st));
}

/** Jet d'UN participant batch — GÉNÉRIQUE : d100 contre sa cible EFFECTIVE (`target`, difficulté déjà
 *  appliquée à la construction), au DR que rend `drDuJetDeCascade`. PUR (RNG injecté), aucun
 *  concept de domaine.
 *
 *  `opposed` — jet d'adversaire FIGÉ de l'étape (`meta.opposed`) : la rangée est alors un Test OPPOSÉ
 *  et son issue vient d'`opposedCascadeRoll`, pas de `roll ≤ cible`. UNE opposition figée vaut pour
 *  TOUTES les rangées de l'étape (LDB 13 l.67) — c'est le producteur qui l'a jetée, une seule fois. */
export function rollBatchParticipant(p: BatchParticipant, rng: RNG, opposed?: OpposedRowFreeze, cat: Catalogue = catalogueDuProcessus()): CascadeRoll {
  const jet = jetDeLaRangee(p);
  return drDuJetDeCascade(p, jeterLEtape(jet, p, jeterLeD100(jet, cibleDe(p), rng, cat), undefined, cat), opposed);
}

/** Le jet de l'étape `st` au dé de la partie. */
export const etapeJetee = (st: CascadeRollStep): CascadeRoll => roulerDeEtape(st, battleRng());

/** Le jet de la rangée `p` au dé de la partie, contre le jet figé `opposed`. */
export const rangeeJetee = (p: BatchParticipant, opposed: OpposedRowFreeze | undefined = undefined, cat: Catalogue | undefined = undefined): CascadeRoll =>
  rollBatchParticipant(p, battleRng(), opposed, cat);

/** L'issue `t` de l'étape `p` avec les DR que l'outil du jeteur ajoute à un Test raté au DR exigé (`CascadeStep.drSiRate`),
 *  ceux qu'elle comptait déjà retirés d'abord. LDB 60 l.22, l.58 */
export function avecLeDRSiRate<T extends TestResult | CascadeRoll>(p: Pick<CascadeStep, 'drSiRate' | 'requireSL'>, t: T): T & Pick<CascadeRoll, 'drSiRate'> {
  const compte = ('drSiRate' in t && t.drSiRate) || 0;
  const nu = compte ? { ...bumpSL(t, -compte), drSiRate: undefined } : t;
  const dr = p.drSiRate && !auDRRequis(nu, p.requireSL ?? 0) ? sommeDesDRComptes(nu, p.drSiRate) : 0;
  return dr ? { ...bumpSL(nu, dr), drSiRate: dr } : nu;
}

/** LE DR d'un jet de cascade `t` (dé naturel, saisi, fixé, forcé ou inversé), étape mono comme rangée de bande `p` :
 *  `meta.modificateurDR` sur tout jet, `drSiRate` sur un Test raté (`avecLeDRSiRate`), puis la ré-opposition au jet figé
 *  `opposed` de l'étape. Un dé lu en seuil n'est pas un Test (`lireDeEtape`). PUR. LDB 12 l.160, l.206 ; CRB 024 l.58-63 */
export function drDuJetDeCascade(
  p: { target: number; base?: number; meta?: CascadeStepMeta; evaluation?: StepEvaluation } & Pick<CascadeStep, 'drSiRate' | 'requireSL'>,
  t: TestResult,
  opposed?: OpposedRowFreeze,
): CascadeRoll {
  if (p.evaluation === 'seuil') return lireDeEtape(t.roll, p.target, p.evaluation);
  const mod = p.meta?.modificateurDR;
  const b = avecLeDRSiRate(p, typeof mod === 'number' ? bumpSL(t, drCompte(t, mod)) : t);
  if (opposed) return opposedCascadeRoll(b, opposed, p.target, p.base);
  return { ...cibleMesuree(b), roll: b.roll, target: p.target, sl: b.sl, success: b.success, ...(b.drSiRate ? { drSiRate: b.drSiRate } : {}) };
}

/** Résilience « Je ne faillirai pas ! » (LDB 17 l.68) pour UN participant batch : DR MAXIMAL policy-aware
 *  sur sa cible, la plus basse des deux d'un Test combiné (LDB 12 l.206) (réussite forcée), au moins `plancher`. PUR,
 *  générique. */
export function forceBatchParticipant(p: BatchParticipant, plancher: number): CascadeRoll {
  const die = bestForcedRoll(Math.min(p.target, p.second?.target ?? p.target));
  return drDuJetDeCascade(p, jeterLEtape(jetDeLaRangee(p), p, die, { plancher }));
}

/** Agrège les jets d'une étape À PARTICIPANTS PRÊTE en un `CascadeRoll` scalaire — GÉNÉRIQUE (aucun
 *  concept de domaine) : `best` = le meilleur DR l'emporte ; `tous` = réussi si chaque participant réussit, au
 *  pire DR ; `compter` = réussi si chaque participant réussit, au nombre de réussites ; `unSuffit` = réussi si l'un d'eux réussit, au meilleur DR ; `summed-dr` (défaut) = Σ des DR (les
 *  participants `essential` comptent DOUBLE, MDG 72 l.15) + `flatDR` (modificateur plat versé par le
 *  flux), plafonné à `capTo` s'il est fourni (plafond CHIFFRÉ par le flux — Manque de bras MDG 72 l.50) ;
 *  `opposed` = ce total net d'`opposeSl`. Le SEUIL de succès du total sommé est `successOf`, injecté par
 *  le flux propriétaire (naval : `crewTestSuccess`) ; absent = ≥ 1. PUR, aucun concept de domaine.
 */
export function aggregateBatchRolls(
  parts: BatchParticipant[],
  aggregate: CascadeAggregate = 'summed-dr',
  opts: { flatDR?: number; capTo?: number; opposeSl?: number; successOf?: (sl: number) => boolean } = {},
): { sl: number; success: boolean } {
  if (aggregate === 'best') {
    const sl = parts.reduce((m, p) => (p.result && p.result.sl > m ? p.result.sl : m), -Infinity);
    const best = Number.isFinite(sl) ? sl : 0;
    return { sl: best, success: best > 0 };
  }
  if (aggregate === 'tous') {
    const sl = parts.reduce((m, p) => Math.min(m, p.result?.sl ?? 0), Infinity);
    return { sl, success: parts.every((p) => p.result?.success === true) };
  }
  if (aggregate === 'compter') {
    const reussites = parts.filter((p) => p.result?.success === true).length;
    return { sl: reussites, success: reussites === parts.length };
  }
  if (aggregate === 'unSuffit') {
    const sl = parts.reduce((m, p) => Math.max(m, p.result?.sl ?? 0), -Infinity);
    return { sl, success: parts.some((p) => p.result?.success === true) };
  }
  let total = opts.flatDR ?? 0;
  for (const p of parts) if (p.result) total += p.essential ? p.result.sl * 2 : p.result.sl;
  if (opts.capTo != null && total > opts.capTo) total = opts.capTo;
  if (aggregate === 'opposed') { const sl = total - (opts.opposeSl ?? 0); return { sl, success: sl > 0 }; }
  return { sl: total, success: (opts.successOf ?? ((n: number) => n >= 1))(total) };
}

/** Agrège une étape « batch » PRÊTE (`stepReady`) en un `CascadeRoll` scalaire — même vocabulaire
 *  `result` qu'une étape mono, pour que l'applier `applierDe(kind)` reste kind-agnostique du
 *  nombre de contributeurs (seam de jet #275 Décision 4 cran 1). Les paramètres de formule vivent en
 *  `meta` NEUTRE (`aggregateFlatDR`/`aggregateDRMods`/`aggregateCapTo`/`aggregateOpposeSl`/`aggregateSuccessRule`), versés
 *  à la construction. L'étape porte l'ID du prédicat (`TablesDuJeu.reglesDeSucces`), jamais la
 *  fonction : un pending est snapshoté en JSON (sauvegarde, coop). Un id de règle de succès INCONNU
 *  jette (fail-closed) : retomber en silence sur le seuil générique appliquerait à un domaine un seuil
 *  qui n'est pas le sien. */
export function aggregateBatchStep(step: CascadeStep, cat: Catalogue): CascadeRoll {
  const meta = step.meta;
  const flatDR = (typeof meta?.aggregateFlatDR === 'number' ? meta.aggregateFlatDR : 0) + sommeDesModificateursDR(meta?.aggregateDRMods);
  const capTo = typeof meta?.aggregateCapTo === 'number' ? meta.aggregateCapTo : undefined;
  const opposeSl = typeof meta?.aggregateOpposeSl === 'number' ? meta.aggregateOpposeSl : 0;
  const ruleId = typeof meta?.aggregateSuccessRule === 'string' ? meta.aggregateSuccessRule : undefined;
  const regleDeSucces = ruleId ? tablesPosees().reglesDeSucces[ruleId] : undefined;
  if (ruleId && !regleDeSucces) throw new Error(`aggregateBatchStep : règle de succès « ${ruleId} » absente des tables (\`reglesDeSucces\`).`);
  const successOf = regleDeSucces ? (sl: number) => regleDeSucces(sl, cat) : undefined;
  const { sl, success } = aggregateBatchRolls(step.participants!, step.aggregate ?? 'summed-dr', { flatDR, capTo, opposeSl, successOf });
  return { roll: 0, target: 0, ...issueAgregee(sl, success) };
}

/**
 * OPPOSITION FIGÉE d'une étape, telle que la lisent les résolveurs de rangée (`meta.opposed`) —
 * SOURCE UNIQUE de la lecture : le jet d'adversaire est jeté UNE fois par le producteur et vaut pour
 * toutes les rangées. `undefined` = étape non opposée (jet simple sur la cible).
 *
 * CONTRAT d'une étape OPPOSÉE : sa `base` est NUE (Niveau de Compétence, `LDB 09 l.17`) — c'est elle
 * qui DÉPARTAGE à DR égal (`LDB 12 l.160`, `engine/testOppose.openValues`), et une valeur SOUTENUE y
 * comparerait deux grandeurs distinctes. `CascadeStepBase` ne peut plus porter de Soutien FONDU : le
 * Soutien est une ligne NOMMÉE de `mods` (`soutienMod`) pour TOUT producteur d'étape.
 */
export function stepOpposedFreeze(step: Pick<CascadeStep, 'meta'> | undefined): OpposedRowFreeze | undefined {
  const opp = step?.meta?.opposed;
  if (!opp) return undefined;
  return {
    aT: opp.aT,
    ...(opp.bonusSL != null ? { bonusSL: opp.bonusSL } : {}),
    ...(opp.defenderMustWin ? { defenderMustWin: true } : {}),
    ...(opp.sansInitiateur ? { sansInitiateur: true } : {}),
    ...(opp.selonLaTaille ? { selonLaTaille: opp.selonLaTaille } : {}),
  };
}

/**
 * Lance d'office les participants SANS influence (pilotes automatiques — `resolveRemainingCascade`/
 * `runCascadeImmediate`) : même Test générique que la modale (`rollBatchParticipant`), même opposition
 * figée, simplement sans le cycle Chance/Résilience du flux `cascadeEnBande`.
 *
 * `autoResolved` — la rangée est roulée SANS FENÊTRE (`runCascadeImmediate` : bande de témoins d'une
 * fin de combat, cadence auto) : elle porte l'étampe `meta.autoResolved`, que `commitStep` lit pour
 * émettre SA ligne de trace (#1281). « Tout lancer » (`resolveRemainingCascade`) ne la pose PAS : sa
 * modale reste ouverte sur le BILAN, où chaque rangée montre son dé.
 *
 * `resout` — les rangées que le pilote roule (« Tout résoudre » : `resoutLaRangeeIci`) ; les autres gardent leur attente.
 */
export function rollBatchParticipants(step: CascadeStep, autoResolved = false, resout: (id: string) => boolean = () => true) {
  const opp = stepOpposedFreeze(step);
  // Une rangée née sans jet (ligne non tentable) n'a aucun dé à tirer, mais son refus a le journal pour
  // SEULE surface quand aucune fenêtre ne s'ouvre : elle reçoit la même étampe de trace.
  return step.participants!.map((p) => (p.result || !resout(p.id) ? (autoResolved && refusSansJet(p) != null ? { ...p, meta: { ...p.meta, autoResolved: true } } : p) : {
    ...p,
    ...(autoResolved ? { meta: { ...p.meta, autoResolved: true } } : {}),
    result: rangeeJetee(p, opp),
  }));
}

/** L'entrée d'un Test qu'aucune surface n'a montré : ce qu'il teste à sa Difficulté, précisé de `precision`. */
function entreeDuTest(nom: PlayerText | null, test: { teste: CeQueTeste; difficulty: Difficulty }, jet: CascadeRoll, precision?: PlayerText): EntreeDuJournal {
  const sujet = { teste: test.teste, difficulte: test.difficulty, ...(precision ? { precision: { libelle: precision } } : {}) };
  return { sorte: 'jet', camp: campDuJet(nom, sujet, jet), reussi: jet.success };
}

/** L'entrée du jet d'une étape mono selon la LECTURE du dé (`LectureDuDe`, #2389) : un seuil pur nomme sa situation, ne
 *  porte aucun DR, et son issue est le VERDICT de l'étape ; un Test opposé à jet figé porte ses DEUX camps
 *  (`entreeDOppositionFigee`) ; un Test sans porteur (siège MONDE) est précisé du libellé de l'étape, seul à nommer QUI
 *  lance (#1595). LDB 12 l.160 */
function entreeDuJetMono(step: CascadeRollStep, nom: PlayerText | null, jet: CascadeRoll, cat: Catalogue): EntreeDuJournal {
  if (step.evaluation === 'seuil') {
    const verdict = step.verdict[jet.success ? 'reussite' : 'echec'];
    return { sorte: 'jet', camp: campDuJet(nom, { libelle: step.label }, { roll: jet.roll, target: jet.target }), reussi: jet.success, contexte: { id: 'seuil', verdict } };
  }
  const opp = step.meta?.opposed;
  const opposition = oppositionDeLEtape(step, jet);
  if (!opp || !opposition) return entreeDuTest(nom, step, jet, nom ? undefined : step.label);
  const defenseur = campDuJet(garanti(nom, step.id, 'défenseur d’une étape opposée'), { teste: step.teste, difficulte: step.difficulty }, jet);
  return entreeDOppositionFigee(opp, defenseur, opposition.winner, cat);
}

/** La TRACE du jet d'une rangée de bande qu'aucune surface n'a montré, que l'hôte rédige : la ligne de son refus sans
 *  jet, l'entrée `jet` de son dé précisée de la situation de sa bande (`situation`, son libellé), rien pour une rangée non
 *  jetée. #5790 */
export function traceDeLaRangee(s: Jeu, row: BatchParticipant, situation?: PlayerText): EntreeDuJournal | null {
  const refus = refusSansJet(row);
  if (refus != null) return entreeDeRefus(refus);
  if (!estJete(row.result)) return null;
  return entreeDuTest(nomDuPorteurDeTrace(s, row.id), row, row.result, situation);
}

/** Le nom du porteur `id` d'une trace : un porteur de la partie (`porteurParId`), sinon le PNJ de scène hors rencontre
 *  (`pnjDeSceneHorsRencontre`) ; `null` sans porteur (siège MONDE). */
function nomDuPorteurDeTrace(s: Jeu, id: string): PlayerText | null {
  const porteur = porteurParId(s, id) ?? pnjDeSceneHorsRencontre(s, id, null);
  return porteur ? nomDe(porteur) : null;
}

/** La trace d'un jet, et l'id de la rangée de bande qui la porte ; sans lui, l'étape la porte. */
type TraceDeJet = { entree: EntreeDuJournal; porteur?: string };

/** L'entrée du dé nu `result` de l'étape `step`, porté par `nom`. */
function entreeDuDeNu(step: CascadeStep, { roll, total }: NonNullable<CascadeDeDecl['result']>, { unite, seuil, auMJ }: CascadeDeDecl, nom: PlayerText | null): EntreeDuJournal {
  return { sorte: 'de', nom, ...(step.label ? { libelle: step.label } : {}), roll, total, ...(unite ? { unite } : {}), ...(seuil ? { seuil } : {}), ...(auMJ ? { auMJ } : {}) };
}

/** Écrit l'entrée unique (`tirages`) des dés nus de la séquence finie `steps`, jouée sous `rowSurface: 'tirages'`, loin de
 *  la vue du groupe, ceux qu'un siège a saisis marqués (`deFixe`). #7589 */
export function ecrireLesTirages(get: Get, steps: readonly CascadeStep[]): void {
  const entrees = steps.flatMap((x) => (x.de?.result ? [{ ...entreeDuDeNu(x, x.de.result, x.de, null), ...(x.fixed ? { deFixe: true as const } : {}) }] : []));
  get().ecrireAuJournal({ sorte: 'tirages', qui: null, entrees, ailleurs: true, ...(entrees.some((e) => e.deFixe) ? { deFixe: true } : {}) });
}

/**
 * TRACES des jets d'une étape qu'AUCUNE SURFACE n'a montrés — une entrée par jet, que l'hôte rédige :
 * porteur — libellé : dé/cible → issue (DR). Deux formes :
 *  - BANDE : les rangées étampées `meta.autoResolved` (posée par `rollBatchParticipants(step, true)`), et sous un pilote
 *    SANS fenêtre (`unwitnessed`) celles nées roulées (`surfaceRow`) d'un porteur de la partie ou de la scène : un
 *    figurant sans fiche se compte dans son flux ;
 *  - MONO : l'étape à jet résolue par un pilote SANS fenêtre — le pilote le DÉCLARE (`unwitnessed`,
 *    `runCascadeImmediate` ; `advanceCascade` le RE-DÉRIVE de `surfaceOf(porteurDe)` pour le dé que le
 *    curseur a posé lui-même), il n'est pas déduit d'un champ d'étape (rien n'entre dans la sauvegarde) ; le jet d'un
 *    coup se lit à l'entrée de ce coup (`meta.jetAuCoup`).
 *
 * PARTITION : « Tout lancer » (`resolveRemainingCascade`) n'étampe rien — sa modale reste ouverte sur le
 * BILAN, où chaque rangée montre son dé. Et le journal n'est pas la SEULE surface possible d'une rangée
 * sans fenêtre : le pilote qui rend ses bandes sur un PROCÈS-VERBAL structuré (traversée de mer,
 * `rowSurface: 'pv'`) le DÉCLARE, et chaque verbe qui commet une de ses bandes, « Tout lancer » compris,
 * l'y écrit (`noterAuProcesVerbal`) — chaque dé sur EXACTEMENT une surface durable, jamais deux (#1291). Une séquence
 * dont les dés entrent à sa seule entrée de clôture (`rowSurface: 'tirages'`) n'en trace aucun. #7589
 *
 * Là où il l'est, le journal est la SEULE surface de ces jets — le cas nominatif que la doctrine #295
 * réserve (cf. `cascade-consequence-guard.test.ts`). Règle de CADENCE : une cadence qui réduit les
 * interruptions ne réduit jamais les TRACES.
 */
export function unwitnessedTraceLines(get: Get, step: CascadeStep, unwitnessed: boolean, rowSurface?: RowSurface): TraceDeJet[] {
  if (rowSurface === 'tirages') return [];
  const s = get();
  if (!step.participants) return unwitnessed ? tracesDuPas(s, step) : [];
  if (rowSurface) return [];
  return tracesDesRangees(s, step, (row) => !!row.meta?.autoResolved || (unwitnessed && row.interactive === false && nomDuPorteurDeTrace(s, row.id) != null));
}

/** Les traces des rangées jetées de la bande `step` que retient `garde`. */
const tracesDesRangees = (s: Jeu, step: CascadeStep, garde: (row: BatchParticipant) => boolean): TraceDeJet[] =>
  (step.participants ?? []).flatMap((row) => {
    const entree = row.result && garde(row) ? traceDeLaRangee(s, row, step.label) : null;
    return entree ? [{ entree, porteur: row.id }] : [];
  });

/** Les traces du jet, du refus sans jet et du dé nu de l'étape sans bande `step`. #1508 */
function tracesDuPas(s: Jeu & CatalogueDeLaPartie, step: CascadeStep): TraceDeJet[] {
  const refus = refusSansJet(step);
  const nom = step.actorId ? nomDuPorteurDeTrace(s, step.actorId) : null;
  return [
    ...(refus != null ? [{ entree: entreeDeRefus(refus) }] : []),
    ...(step.target != null && !step.meta?.jetAuCoup && estJete(step.result) ? [{ entree: entreeDuJetMono(step, nom, step.result, s.catalogue) }] : []),
    ...(step.de?.result ? [{ entree: entreeDuDeNu(step, step.de.result, step.de, nom) }] : []),
  ];
}

/** Les jets de la séquence `p` que sa fenêtre montre, étape résolue par étape résolue jusqu'à son curseur, en entrées que l'hôte rédige : ce
 *  qu'un hôte sans fenêtre lit pour les dire. Ceux d'un figurant sans fiche se comptent dans son flux. #6864 */
export const jetsMontres = (s: Jeu & CatalogueDeLaPartie, p: PendingCascade): { etape: string; entrees: EntreeDuJournal[] }[] =>
  p.participants.slice(0, p.cursor + 1).filter((step) => stepReady(step, s)).map((step) => ({
    etape: step.id,
    entrees: (step.participants ? tracesDesRangees(s, step, (row) => nomDuPorteurDeTrace(s, row.id) != null) : tracesDuPas(s, step)).map(({ entree }) => entree),
  }));

/** Le nom de l'étape `st` : son libellé, à défaut son id. */
const nomDeLEtape = (st: CascadeStep): PlayerText => st.label ?? dataLabel(st.id);

/**
 * GARDE D'ÉTAPE des verbes d'étape (`jetRegler('cascade', 'choix' | 'quantite')`, `jetLancer('cascadeTirage')` et
 * `jetImposerLeResultat('cascadeTirage')`) : un verbe joue l'étape COURANTE (`stepId`) dans l'interaction qu'il sert (`sert`, ordre de
 * `stepInteraction`), ou, pour une re-pose de dé (`repose`), une étape dont ce dé est déjà tombé. Rend le refus qui
 * nomme l'étape attendue et ce qu'elle attend, `null` si l'étape est servie.
 */
function refusDEtape(p: PendingCascade | null | undefined, stepId: string, sert: AttenteDEtape, repose?: (cur: CascadeStep) => boolean): RaisonDuRefus | null {
  if (!p) return { motif: 'aucuneSequence' };
  const cur = p.participants[p.cursor];
  if (!cur) return { motif: 'sequenceAuBilan' };
  const attendue = { etape: nomDeLEtape(cur), id: cur.id, attendu: stepInteraction(cur) };
  if (cur.id !== stepId) return { motif: 'autreEtape', vise: stepId, ...attendue };
  if (stepInteraction(cur) !== sert && !repose?.(cur)) return { motif: 'pasCetteInteraction', ...attendue, sert };
  return null;
}

/** L'étape servie (`refusDEtape`), ou `null` après avoir refusé le geste (`refuserGeste`). */
function etapeServie(get: Get, set: Set, stepId: string, sert: AttenteDEtape, repose?: (cur: CascadeStep) => boolean): CascadeStep | null {
  const p = get().pendingCascade;
  const refus = refusDEtape(p, stepId, sert, repose);
  if (refus) {
    refuserGeste(get, set, refus);
    return null;
  }
  return p!.participants[p!.cursor];
}

/** Le refus du jet de l'étape `stepId` (`refusDEtape`), `null` s'il se joue maintenant ; `enFace` : celui du jet figé auquel elle
 *  répond, qu'elle ait un dé à jeter ou non. Garde des verbes du flux `cascade`. */
export function refusDuJetDEtape(s: Pick<Jeu, 'pendingCascade'>, stepId: string, enFace = false): RaisonDuRefus | null {
  return refusDEtape(s.pendingCascade, stepId, 'jet', (cur) => enFace && !!cur.meta?.defense);
}

/** Remplace l'étape COURANTE de la séquence. */
export function poserLaCourante(get: Get, set: Set, etape: CascadeStep): void {
  const p = get().pendingCascade!;
  set({ pendingCascade: { ...p, participants: p.participants.map((x, k) => (k === p.cursor ? etape : x)) } });
}

/** L'étape courante refaite en `refaite`, à son id, ce qu'on a réglé avant son dé : elle garde la suite qu'on lui a confiée et,
 *  à son même porteur, ce qu'il a pris pour ce jet. */
export function reposerLaCourante(get: Get, set: Set, refaite: CascadeStep): void {
  const { participants, cursor } = get().pendingCascade!;
  const { actorId, avantageAchete, sansMalus, modificateurJoue, effort, meta } = participants[cursor];
  const prises = refaite.actorId === actorId ? { ...(avantageAchete ? { avantageAchete } : {}), ...(sansMalus ? { sansMalus } : {}), ...(modificateurJoue ? { modificateurJoue } : {}), ...(effort ? { effort } : {}) } : {};
  poserLaCourante(get, set, { ...refaite, ...prises, meta: { ...meta, ...refaite.meta } });
}

/** Pose le choix du joueur sur l'étape « choix » COURANTE, ou sur l'étape-jet jetée qui porte ses issues
 *  (`MonoSpec.issues`) (`etapeServie`, `key ∈ options`). Analogue de `jetLancer('cascade', id)` côté jet : prépare
 *  l'étape ; la VALIDATION (conséquence) reste à `advanceCascade`. */
export function setCascadeChoice(get: Get, set: Set, stepId: string, key: string): void {
  const cur = etapeServie(get, set, stepId, 'choix', (c) => !!c.options && !!c.result);
  if (!cur) return;
  const option = cur.options?.find((o) => o.key === key);
  if (!option) {
    refuserGeste(get, set, { motif: 'choixInconnu', cle: key, etape: nomDeLEtape(cur), voies: (cur.options ?? []).map((o) => o.key) });
    return;
  }
  // Une option que l'étape refuse (`refus`) ne se choisit pas, et le refus se dit.
  if (option.refus) {
    refuserGeste(get, set, option.refus);
    return;
  }
  poserLaCourante(get, set, { ...cur, chosen: key });
}

/** Pose le NOMBRE saisi sur l'étape « quantité » COURANTE — jumeau exact de `setCascadeChoice` : la
 *  valeur est ramenée dans la plage DÉCLARÉE par l'étape (`clampStepAmount`, site unique de la borne),
 *  jamais crue telle quelle ; la VALIDATION (conséquence) reste à `advanceCascade`. */
export function setCascadeAmount(get: Get, set: Set, stepId: string, n: number): void {
  const cur = etapeServie(get, set, stepId, 'quantite');
  if (!cur?.quantity) return;
  poserLaCourante(get, set, { ...cur, amount: clampStepAmount(cur.quantity, n) });
}

/** Le porteur du dé de l'étape `cur` : sa table ou son dé nu (une étape n'a jamais les deux), `null` sans dé. */
const porteurDuDe = (cur: CascadeStep): 'table' | 'de' | null => (cur.de ? 'de' : cur.table ? 'table' : null);

/** Le refus du dé de l'étape `stepId` (`refusDEtape`) : l'étape COURANTE attend son dé, ou l'a déjà tiré (un dé posé
 *  se re-pose tant que l'étape est courante) ; `null` s'il se joue. Garde des verbes du flux `cascadeTirage`. */
export function refusDuDeDEtape(s: Pick<Jeu, 'pendingCascade'>, stepId: string): RaisonDuRefus | null {
  const p = s.pendingCascade;
  const cur = p?.participants[p.cursor];
  const sert = (cur && porteurDuDe(cur)) ?? 'table';
  return refusDEtape(p, stepId, sert, (c) => !!c[sert]?.result);
}

/** Tire le dé de l'étape `cur` par le résolveur unique de son porteur (`rollTableStep`, `roulerDe`), RNG de bataille,
 *  sur la déclaration RÉSOLUE (`liveTableDecl`) : le `mod` qui a servi reste lisible sur l'étape. `null`
 *  sans dé. */
export function tirerLeDeDEtape(s: Jeu, get: Get, cur: CascadeStep): CascadeStep | null {
  if (cur.de) {
    const de = cur.de;
    return deStepResolved(cur, de, deNuJete(de));
  }
  if (!cur.table) return null;
  const table = liveTableDecl(s, cur);
  return tableStepResolved(cur, table, tirageDeTable(table, get), get);
}

/** Le total NATUREL tombé de l'étape `cur` (`null` avant le tirage) et ses dés (`ForcedPick.tirage`) ; `null` sans dé. */
export function deDEtape(cur: CascadeStep, cat: Catalogue = catalogueDuProcessus()): { roll: number | null; tirage: NonNullable<ForcedPick['tirage']> } | null {
  const desDe = ({ n, sides }: DiceSpec) => ({ n, sides });
  if (cur.de) {
    const { spec, chacunSous, auMJ, result } = cur.de;
    return { roll: result?.roll ?? null, tirage: { des: desDe(spec), plage: plageDuDeNu(cur.de), ...(chacunSous === undefined ? {} : { chacunSous }), ...(auMJ ? { auMJ } : {}) } };
  }
  if (!cur.table) return null;
  const { auMJ, result } = cur.table;
  return { roll: result?.roll ?? null, tirage: { des: desDe(tableSpec(cur.table, cat)), plage: plageNaturelle(tableSpec(cur.table, cat)), ...(auMJ ? { auMJ } : {}) } };
}

/** Étape à dé NU RÉSOLUE : la déclaration qui a tiré + son résultat. Jumeau PUR de `tableStepPosee`
 *  (aucun enjeu à faire redescendre — un dé nu n'a pas de ligne où descendre, aucun pli non plus :
 *  rien ne se dérive d'un total qui EST la conséquence). */
export function deStepResolved(step: CascadeStep, decl: CascadeDeDecl, result: CascadeDeResult): CascadeStep {
  return { ...step, de: { ...decl, result } };
}

/** Les dés qui, divisés (`deDivise`), tombent de `min` à `max`. ADE II 21 l.291 */
export const naturelsDuTotal = ({ diviseur = 1 }: CascadeDeTirage, min: number, max: number) => ({ min: (min - 1) * diviseur + 1, max: max * diviseur });

/** Ramène une SAISIE libre aux naturels que CETTE table peut résoudre (faces du dé ∩ plage couverte,
 *  `mod` compris) — sans quoi une saisie extrême sous `mod` sortirait de la plage et ferait lever
 *  `rollTableStep` en pleine modale. */
function clampTableNatural(decl: CascadeTableDecl, roll: number, cat: Catalogue): number {
  const def = tableDuTirage(decl, cat);
  const mod = decl.mod ?? 0;
  const plage = plageNaturelle(def.die);
  const { min, max } = naturelsDuTotal(decl, def.rows[0].min - mod, def.rows[def.rows.length - 1].max - mod);
  const lo = Math.max(plage.min, min);
  const hi = Math.min(plage.max, max);
  return Math.min(Math.max(Math.floor(roll), lo), hi);
}

/**
 * POSE LE DÉ NATUREL `roll` de l'étape `cur` (#942 L3, #1508) : le `mod` s'applique après, dans le résolveur UNIQUE de
 * son porteur. La saisie est ramenée dans les faces du dé (et, pour une table, dans sa plage couverte) ; le dé posé EST
 * le tirage. Le champ « Fixer le dé » et le clic sur une ligne de table posent tous deux ici, par `jetImposerLeResultat`.
 * `null` sans dé, ou sur une étape déjà validée.
 */
export function poserLeDeDEtape(s: Jeu, get: Get, cur: CascadeStep, roll: number): CascadeStep | null {
  if (cur.committed) return null;
  if (cur.de) {
    const live = cur.de;
    const { min, max } = plageDuDeNu(live);
    const de: CascadeDeDecl = { ...live, forcedRoll: Math.min(Math.max(Math.floor(roll), min), max) };
    return deStepResolved(cur, de, deNuJete(de));
  }
  if (!cur.table) return null;
  const live = liveTableDecl(s, cur);
  const table: CascadeTableDecl = { ...live, forcedRoll: clampTableNatural(live, roll, get().catalogue) };
  return tableStepResolved(cur, table, tirageDeTable(table, get), get);
}
