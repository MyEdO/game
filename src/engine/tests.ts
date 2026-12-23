/** Tests et Degrés de Réussite. LDB 12 ; CRB 024 ; CRB 076 l.85-115 */
import { d100, RNG } from './dice';
import {
  DIFFICULTE_PAR_DEFAUT,
  DIFFICULTES,
  Difficulty,
  libelleDeDifficulte,
  modificateurDeDifficulte,
  montantDe,
  type LigneDeDR,
  type LigneDeModificateur,
  type LigneDeSource,
} from './types';
import { tableTotale } from '../lib/tableTotale';
import { type TestPolicy, getTestPolicy } from './testPolicy';
import type { Coeur } from './modeleDeProgression';
import type { SeuilsDesPaliers } from './politiqueDuCoeur';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ModLine } from './combat';
import type { TestDesigne } from './skills';
import type { ContexteDeTest } from './types';
import type { MenaceId } from './menace';

/** Chiffre des dizaines d'un d100 (00 = 100 → 10). SOURCE UNIQUE du calcul de DR. */
export const tens = (n: number): number => Math.floor(n / 10);

/** Échelle de Difficulté ORDONNÉE, du plus FACILE (tresFacile +60) au plus difficile (impossible −50, EDO App.2). */
export const DIFFICULTY_LADDER: Difficulty[] = ['tresFacile', 'facile', 'accessible', 'intermediaire', 'complexe', 'difficile', 'tresDifficile', 'presqueImpossible', 'impossible'];

/** Les libellés des Difficultés de l'échelle sous le cœur `coeur`. */
export const libellesDesDifficultes = (coeur: Coeur): Record<Difficulty, string> =>
  tableTotale(DIFFICULTY_LADDER, (d) => libelleDeDifficulte(d, coeur));

/** La Difficulté que désigne l'argument d'instance `arg` d'un porteur, par son id (`LDB 85 l.423`). Un `arg`
 *  qui n'en désigne aucune vaut `DIFFICULTE_PAR_DEFAUT` sans règle qui le fonde — `LDB 85 l.425` ne vise
 *  que l'arg ABSENT, que `withArg` (`noyau/triggeredEffects.ts`) ne passe pas ici. Porteur : la fourchette
 *  du Serpent (`LDB 78 l.104`, #1463). */
export function difficulteDeLArg(arg: string): Difficulty {
  return (DIFFICULTY_LADDER as readonly string[]).includes(arg) ? (arg as Difficulty) : DIFFICULTE_PAR_DEFAUT;
}

/** Décale une difficulté de `steps` crans vers PLUS FACILE (bornée aux extrémités de l'échelle). PUR. */
export function easeDifficulty(base: Difficulty, steps: number): Difficulty {
  const i = DIFFICULTY_LADDER.indexOf(base);
  return DIFFICULTY_LADDER[Math.max(0, Math.min(DIFFICULTY_LADDER.length - 1, i - steps))];
}

/** Difficulté dont le modificateur de valeur est le plus proche de `mod` (`modificateurDeDifficulte(id, '4e')`). PUR.
 *  Source unique pour composer une difficulté à partir d'un modificateur plat RAW (−10/−20/−30/+20…). */
export function difficultyFromModifier(mod: number): Difficulty {
  let best: Difficulty = 'intermediaire';
  let bestDist = Infinity;
  for (const key of DIFFICULTY_LADDER) {
    const dist = Math.abs(modificateurDeDifficulte(key, '4e') - mod);
    if (dist < bestDist) { bestDist = dist; best = key; }
  }
  return best;
}

/** Difficulté dont le modificateur vaut EXACTEMENT `mod`, `undefined` sinon — pendant STRICT de
 *  `difficultyFromModifier` (plus proche voisin : un −15 y rend « Complexe (−10) », un −25
 *  « Difficile (−20) » — mesuré). Un palier NOMMÉ à partir d'une combinaison de modificateurs
 *  (`LDB 14 l.91-96`) ne peut se dire qu'à cette condition : à défaut, le jet garde sa Difficulté
 *  déclarée et ses modificateurs en chips. PUR. */
export function exactDifficultyFromModifier(mod: number): Difficulty | undefined {
  return DIFFICULTY_LADDER.find((k) => modificateurDeDifficulte(k, '4e') === mod);
}

declare const MARQUE_DR: unique symbol;
declare const MARQUE_VERDICT: unique symbol;
declare const MARQUE_CIBLE: unique symbol;

/** Degrés de Réussite d'une issue de Test : seules les portes de ce module en fabriquent (`evaluateTest`, `bumpSL`,
 *  `reussiteForcee`, `hydrateTR`) ; une sauvegarde ou un JSON relu caste à sa frontière. CRB 024 l.58-63 */
export type DR = number & { readonly [MARQUE_DR]: true };
/** Verdict (réussite ou échec) d'une issue de Test, fabriqué par les mêmes portes que son `DR`. */
export type Verdict = boolean & { readonly [MARQUE_VERDICT]: true };

/** Ce contre quoi un Test se juge : la valeur avant bornage, les modificateurs de DR (`CRB 024 l.58-63`, `076 l.91`), le
 *  drapeau d'un Test de Melee ou de Ranged fait en combat (`CRB 036 l.72-74`) et les sources d'Avantage et de Désavantage
 *  qu'elle porte sans porteur qui les tienne (`LigneDeSource`). Opaque : seuls `cibleDuTest`, `cibleDuJetDeCombat`, `cibleDe`, `cibleBrute`, `avecModificateur`,
 *  `avecSource`, `avecSiReussite` et `avecLesApports` en fabriquent. */
export interface Cible {
  readonly valeur: number;
  readonly dr: DR;
  readonly combat: boolean;
  readonly sources: readonly LigneDeSource[];
  /** Les DR que le montage du Test ajoute à sa seule réussite ; présent, le montage a compté les DR d'effet du porteur, de
   *  toute issue comme de réussite, et la porte des jets n'en relit aucun (`apportsDuPorteur`). LDB 10 l.19 */
  readonly siReussite?: number;
  /** Ce que la porte des jets ajoute pour le porteur (`avecLesApports`), hors de ce que la cible range (`cibleDe`). */
  readonly apports?: ApportsDeDR;
  readonly [MARQUE_CIBLE]: true;
}

/** Les DR du porteur d'un jet : de toute issue (`dr`), et de sa seule réussite (`siReussite`). CRB 024 l.58-63 ; LDB 10 l.19 */
export interface ApportsDeDR { readonly dr: number; readonly siReussite: number }

// eslint-disable-next-line murs/marques -- #6162 : l'unique cast de `DR` — les portes de ce module (cf. JSDoc de `DR`) le frappent ici.
const enDR = (n: number): DR => n as DR;
// eslint-disable-next-line murs/marques -- #6162 : l'unique cast de `Verdict`, frappé par les mêmes portes.
const enVerdict = (b: boolean): Verdict => b as Verdict;
const fabriquerCible = (valeur: number, dr: number, combat: boolean, sources: readonly LigneDeSource[], siReussite?: number, apports?: ApportsDeDR): Cible =>
  // eslint-disable-next-line murs/marques -- #6162 : l'unique cast de `Cible` — ses constructeurs (cf. JSDoc de `Cible`) la frappent ici.
  ({ valeur, dr: enDR(dr), combat, sources, ...(siReussite !== undefined ? { siReussite } : {}), ...(apports ? { apports } : {}) }) as Cible;
/** La `cible` aux champs `champs` remplacés. */
const refaire = (c: Cible, champs: Partial<Pick<Cible, 'sources' | 'siReussite' | 'apports'>> & { valeur?: number; dr?: number }): Cible => {
  const n = { ...c, ...champs };
  return fabriquerCible(n.valeur, n.dr, n.combat, n.sources, n.siReussite, n.apports);
};
/** Les DR qu'un dé compte contre `c` quelle que soit son issue, puis ceux de sa réussite. */
const drDeLaCible = (c: Cible): number => c.dr + (c.apports?.dr ?? 0);
const drSiReussite = (c: Cible): number => drCompte(c, (c.siReussite ?? 0) + (c.apports?.siReussite ?? 0));

export interface TestResult {
  roll: number;
  target: number; // valeur effective après difficulté
  /** Niveau de Compétence NU testé (`LDB 09 l.17`) : Caractéristique effective + Augmentations, AVANT
   *  Difficulté, modificateurs du jet ET modificateurs de la VALEUR (États, Encombrement, effets
   *  char-qualifiés). C'est elle qui départage un Test opposé à DR égal (`LDB 12 l.160`). ≠
   *  `RollBreakdown.base` (la valeur TESTÉE, qui en combat porte encore les mods de valeur) : c'est
   *  `RollBreakdown.nue` qui lui correspond, et `hydrateTR` la relit là. Absente quand le producteur du
   *  jet n'en pose aucune — le départage retombe alors sur les cibles des DEUX camps (`openValues`). */
  base?: number;
  success: Verdict;
  /** Degrés de Réussite (positif = réussite, négatif = échec), modificateurs de DR compris. */
  sl: DR;
  /** Les modificateurs de DR comptés dans `sl` (CRB 024 l.58-63), absents à 0. Nom propre : `dr` désigne déjà le DR
   *  CUMULÉ d'un Test étendu dans les formes rangées (`FocusResult.dr`, Course, Chute). */
  drComptes?: DR;
  /** La part de `drComptes` que l'Avantage et le Désavantage du jet NEUF y ont mise (CRB 024 l.54), absente à 0 : un jet
   *  rejeté sur la même cible la reçoit à nouveau de son porteur (`jeterLeDe`), jamais de sa rangée (`cibleDe`). */
  drDAvantage?: DR;
  /** La part de `drComptes` que le porteur a mise au jet (`Cible.apports`), DR de réussite compris : relue sur la fiche à
   *  chaque dé, jeté ou relu, conservée pour le rejeu de la même issue. CRB 038 l.218-302 */
  drDeSequelle?: DR;
  /** Les DR de réussite du montage (`Cible.siReussite`), 0 compris ; la part comptée au jet est dans `drDeSequelle`. */
  siReussite?: number;
  /** L’issue imposée est un échec même si l’opposition donne gain de cause au porteur. CRB 038 l.302 */
  echecImpose?: true;
  /** Test de Melee ou de Ranged fait en combat (CRB 036 l.72-74), absent hors de lui. */
  combat?: true;
  /** Le d100 jeté avant que l'Avantage ou le Désavantage ne l'inverse (`roll` en est l'issue), absent quand il n'a pas
   *  tourné : le rejeu d'une ligne en repart (`rejeuSansLaLigne`). CRB 024 l.50-54 */
  deNaturel?: number;
  /** Le solde net des sources d'Avantage (positif) et de Désavantage (négatif) que la porte des jets a pris au jet NEUF,
   *  porteur distrait compris, absent à 0 : le rejeu d'une ligne le reprend sans relire le porteur. CRB 024 l.50-54 */
  soldeDAvantage?: number;
  /** Les sources d'Avantage et de Désavantage que porte la cible (`LigneDeSource`), absentes sans elles. */
  sources?: readonly LigneDeSource[];
  /** Issue forcée (`OrigineDuJet.forcee`), absente sur un jet jeté. */
  forcee?: true;
  /** Réussite d'office contre une menace : elle emporte le Test opposé quel que soit le DR adverse. CRB 021 l.514 */
  dOffice?: true;
  /** Double réussi/raté (11,22,…,99,00) — déclenche Critique/Maladresse en combat. */
  isDouble: boolean;
  /** ÉCRÊTAGE RÉELLEMENT subi par la cible (`target − cible calculée`), quand `clamp` (bornes de
   *  `TestPolicy`) a mordu : négatif au plafond, positif au plancher. Purement INFORMATIF (aucun
   *  verdict n'en dépend) — c'est ce qui permet de NOMMER « plafond 99 : −N » à l'écran au lieu de
   *  le deviner d'une cible qui vaut 99 par coïncidence. Absent = aucun bornage. */
  clamped?: number;
}

/** ISSUE d'un Test que l'acteur ne peut pas tenter (`peutTenter` faux) : aucun dé, aucun RNG, ni cible
 *  ni jet à lire. LDB 09 l.30 ; #2588 Q1. Valeur CONSTANTE : toutes les lignes non tentables la partagent. */
export interface EchecSansJet {
  readonly sansJet: true;
  readonly success: false & Verdict;
  readonly sl: 0 & DR;
  readonly roll?: undefined;
  readonly target?: undefined;
}
export const ECHEC_SANS_JET: EchecSansJet = Object.freeze({ sansJet: true, success: false, sl: 0 } as EchecSansJet);

/** L'issue que porte un jet en attente avant que son dé ne tombe (`roll: null`) : aucune réussite, aucun DR. */
export const ISSUE_AVANT_LE_JET: Pick<TestResult, 'sl' | 'success'> = Object.freeze({ sl: enDR(0), success: enVerdict(false) });

/** Le dé a-t-il été JETÉ ? Faux pour une issue sans jet (`EchecSansJet`) comme pour un slot sans dé (`null`). */
export function estJete<T extends object>(r: T | EchecSansJet | null | undefined): r is Exclude<T, EchecSansJet> {
  return r != null && (r as { sansJet?: true }).sansJet !== true;
}

/** Ligne NON TENTABLE : l'issue constante et son refus NOMMÉ, posés ENSEMBLE — source UNIQUE de la paire
 *  (monteur `rollSeam.rollStep`, Test d'équipage `combatSlice.openCrewTestPending`). LDB 09 l.30 ; #2588 Q1. */
export function ligneSansJet<R>(refus: R): { result: EchecSansJet; refus: R } {
  return { result: ECHEC_SANS_JET, refus };
}

/** Refus NOMMÉ d'une ligne née sans jet, `undefined` pour une ligne tentable (jetée ou en attente de dé) :
 *  prédicat UNIQUE de « non tentable ⇒ témoin » (`rollSeam.temoinSiSansJet`, `buildParticipantRows`). */
export function refusSansJet<R>(ligne: { result?: object | null; refus?: R }): R | undefined {
  return ligne.result != null && !estJete(ligne.result) ? ligne.refus : undefined;
}

/** Ce qu'un jet de Test teste : sa Compétence ou sa Caractéristique (`TestDesigne`), ou la Puissance d'une armée
 *  (`massBattle.ts`, ADE II), seul Test qui ne vise pas une fiche. */
export type CeQueTeste = TestDesigne | { readonly puissance: true; readonly skill?: undefined; readonly characteristic?: undefined };

/** Un jet de Test (#4848) : qui le jette (`null` : un porteur sans fiche), ce qu'il teste, son contexte et, sous le
 *  contexte `psych`, le Trait Psychologique résisté, sous le contexte `incantation`, le Domaine du lancement, et la menace à
 *  laquelle il résiste. LDB 09 l.126 ; CRB 028 l.220 ; HEPG 16 l.42 ; CRB 021 l.105 ; `malus`, les modificateurs négatifs que nomme sa ligne, quand elle est connue. CRB 021 l.652 */
export interface JetDeTest { readonly porteur: string | null; readonly teste: CeQueTeste; readonly contexte?: ContexteDeTest; readonly psych?: string; readonly domaine?: string; readonly menace?: MenaceId; readonly malus?: MalusDuJet }

/** Les modificateurs négatifs d'un jet, chacun négatif ou nul : ceux de sa valeur et de son DR que sa cible porte, et les
 *  DR comptés après son dé (`drCompte`) ; `valeur` absente quand la ligne ne nomme pas ses modificateurs de valeur,
 *  `difficulte`, ce que sa Difficulté ôte à la valeur. CRB 021 l.652 ; CRB 024 l.58-63 */
export interface MalusDuJet { readonly valeur?: number; readonly difficulte?: number; readonly dr: number; readonly apresLeDe?: number }

/** Le contexte, le Trait Psychologique résisté, le Domaine du lancement et la menace que porte `p` (étape, rangée, Test de
 *  donnée, pending), pour son jet. */
export function contexteDuJet(p: Pick<JetDeTest, 'contexte' | 'psych' | 'domaine' | 'menace'>): Pick<JetDeTest, 'contexte' | 'psych' | 'domaine' | 'menace'> {
  return { ...(p.contexte ? { contexte: p.contexte } : {}), ...(p.psych ? { psych: p.psych } : {}), ...(p.domaine ? { domaine: p.domaine } : {}), ...(p.menace ? { menace: p.menace } : {}) };
}

/** Comment l'issue d'un jet est née : relancée (Chance, Pacte), ou forcée (Résilience, Résistance). */
export interface OrigineDuJet { readonly relance?: true; readonly forcee?: true }

/** Ce qui regarde chaque jet de Test du moteur. Le moteur ne connaît pas ses lecteurs (règle 3 d'AGENTS.md) : le
 *  noyau le pose (`brancherLeJeu`). Absent ⇒ aucun lecteur. */
export type ObservateurDesJets = (jet: JetDeTest, resultat: TestResult, origine: OrigineDuJet) => void;

let observateur: ObservateurDesJets | undefined;
let enRelance = false;

/** Pose l'observateur et REND le précédent, au patron de `poserLeNommeur` (`engine/nom.ts`). */
export function poserLObservateurDesJets(fn: ObservateurDesJets | undefined): ObservateurDesJets | undefined {
  const precedent = observateur;
  observateur = fn;
  return precedent;
}

/** Joue `fn` comme la relance d'un Test (LDB 17 l.23, LDB 12 l.40) : chaque jet qu'elle jette se dit relancé. */
export function relancer<T>(fn: () => T): T {
  const avant = enRelance;
  enRelance = true;
  try { return fn(); } finally { enRelance = avant; }
}

/** Une source qu'un porteur pose sur ses jets, ou ce qui la calcule du jet et de sa cible (`null` : aucune). */
type SourceDuPorteur = LigneDeSource | ((jet: JetDeTest, cible: Cible) => LigneDeSource | null);

let sourcesDuPorteur: readonly { readonly porteur: string; readonly source: SourceDuPorteur }[] = [];

/** Joue `fn` avec la source `source` posée sur chaque jet NEUF de `porteur` (`jeterLeDe`), et sur nul autre, au patron de
 *  `relancer` ; les portées s'emboîtent. CRB 025 l.9 ; CRB 024 l.52-54 ; CRB 021 l.652 */
export function avecLaSourceDuPorteur<T>(porteur: string, source: SourceDuPorteur, fn: () => T): T {
  const avant = sourcesDuPorteur;
  sourcesDuPorteur = [...avant, { porteur, source }];
  try { return fn(); } finally { sourcesDuPorteur = avant; }
}

function observer(jet: JetDeTest, r: TestResult): TestResult {
  observateur?.(jet, r, { ...(enRelance ? { relance: true as const } : {}), ...(r.forcee ? { forcee: true as const } : {}) });
  return r;
}

/** Ce que les sources d'Avantage et de Désavantage du porteur font d'un jet NEUF (CRB 024 l.50-54) : le dé retenu, les
 *  DR ajoutés, la cible que ses sources ont changée (`cible`), ou la réussite d'office que le porteur prend à ce DR
 *  (`reussite`, CRB 021 l.514), `undefined` quand rien ne change. Le moteur ne connaît pas l'état (règle 3 d'AGENTS.md) : le noyau le pose
 *  (`brancherLeJeu`). Absent ⇒ aucune modulation. */
export type ModulateurDesJets = (jet: JetDeTest, roll: number, cible: Cible) => { roll: number; dr: number; solde: number; echec?: true; reussite?: number; cible?: Cible } | undefined;

let modulateur: ModulateurDesJets | undefined;

/** Les DR que le porteur du jet apporte à un dé relu sans être jeté contre la cible, les mêmes qu'au jet neuf
 *  (`apportsDuPorteur`). Posé par le noyau (`brancherLeJeu`) ; absent ⇒ aucun. LDB 17 l.68 */
export type LecteurDesApports = (jet: JetDeTest, cible: Cible) => ApportsDeDR | undefined;

let lecteurDesApports: LecteurDesApports | undefined;

/** Pose le lecteur et REND le précédent, au patron de `poserLObservateurDesJets`. */
export function poserLeLecteurDesApports(fn: LecteurDesApports | undefined): LecteurDesApports | undefined {
  const precedent = lecteurDesApports;
  lecteurDesApports = fn;
  return precedent;
}

/** La `cible` d'un dé de `jet` relu sans être jeté (Résilience, dé choisi, inversion), chargée des DR de son porteur : elle
 *  remplace ceux qu'elle portait. LDB 17 l.68 ; LDB 23 l.209 */
export function cibleRelue(jet: JetDeTest, cible: Cible): Cible {
  return avecLesApports(cible, lecteurDesApports?.(jet, cible));
}

/** Pose le modulateur et REND le précédent, au patron de `poserLObservateurDesJets`. */
export function poserLeModulateurDesJets(fn: ModulateurDesJets | undefined): ModulateurDesJets | undefined {
  const precedent = modulateur;
  modulateur = fn;
  return precedent;
}

/** Le dé `roll` jeté pour `jet` contre `cibleDuJet` : l'issue d'un jet NEUF, modulée par l'Avantage et le Désavantage du
 *  porteur (`ModulateurDesJets`), la source de sa portée comprise (`avecLaSourceDuPorteur`), dont le DR entre dans la
 *  cible avant l'évaluation, que l'observateur reçoit ; le dé naturel et le solde pris y restent (`deNaturel`,
 *  `soldeDAvantage`). Un dé déjà posé se relit par `evaluateTest`, qui n'observe rien. CRB 024 l.50-54 */
export function jeterLeDe(
  jet: JetDeTest, roll: number, cibleDuJet: Cible, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const cible = sourcesDuPorteur.filter((p) => p.porteur === jet.porteur).reduce((c, { source }) => {
    const s = typeof source === 'function' ? source(jet, c) : source;
    return s ? avecSource(c, s) : c;
  }, cibleDuJet);
  const m = modulateur?.(jet, roll, cible);
  const prise = { ...(m && m.roll !== roll ? { deNaturel: roll } : {}), ...(m?.solde ? { soldeDAvantage: m.solde } : {}) };
  const c = m?.cible ?? cible;
  if (m?.reussite !== undefined) return observer(jet, { ...reussiteForcee(1, c, m.reussite, base, policy, cat), dOffice: true });
  // CRB 038 l.284+302. Même la bande de réussite automatique ne rend pas la parole.
  if (m?.echec) {
    const t = evaluateTest(roll, c, base, policy, cat);
    return observer(jet, { ...t, ...issueAgregee(Math.min(0, t.sl), false), forcee: true, echecImpose: true });
  }
  if (!m?.dr) return observer(jet, { ...evaluateTest(m?.roll ?? roll, c, base, policy, cat), ...prise });
  return observer(jet, { ...evaluateTest(m.roll, refaire(c, { dr: c.dr + m.dr }), base, policy, cat), drDAvantage: enDR(m.dr), ...prise });
}

/** Le solde des sources `sources`, Avantage et Désavantage s'annulant source pour source. CRB 024 l.54 */
const soldeDesSources = (sources: readonly LigneDeSource[]): number =>
  sources.reduce((n, s) => n + (s.sens === 'avantage' ? 1 : s.sens === 'desavantage' ? -1 : 0), 0);

/** Rang d'une issue : la réussite d'abord, puis le DR. */
const rangDeLIssue = (r: { success: boolean; sl: number }): number => (r.success ? 1000 : 0) + r.sl;

/** Ce que le solde net `solde` des sources d'Avantage (positif) et de Désavantage (négatif) fait du d100 `roll` contre
 *  `cible` : le dé, inversé quand l'Avantage améliore l'issue ou quand le Désavantage l'empire, et le DR des sources nettes
 *  après la première (+1 chacune d'Avantage, −1 de Désavantage, que `sansMalus` lève). CRB 024 l.50-54 ; CRB 021 l.652 */
export function moduleParLeSolde(roll: number, cible: Cible, solde: number, policy: TestPolicy): { roll: number; dr: number } {
  if (!solde) return { roll, dr: 0 };
  const actuel = rangDeLIssue(evaluateTest(roll, cible, undefined, policy));
  const inverse = rangDeLIssue(evaluateTest(reverseRoll(roll), cible, undefined, policy));
  const inversion = solde > 0 ? inverse > actuel : inverse < actuel;
  return { roll: inversion ? reverseRoll(roll) : roll, dr: solde > 0 ? solde - 1 : drCompte(cible, solde + 1) };
}

/** L'issue qu'aurait eue le jet posé `t` sans la ligne `ligne` de sa cible : sa valeur ou son DR retirés, ou la source de
 *  Désavantage retirée de la cible et du solde pris, l'Avantage et le Désavantage rejoués sur le dé naturel
 *  (`moduleParLeSolde`), sans relire aucun porteur ; le DR que `t` compte hors de sa cible (`bumpSL` au `4e`) le suit.
 *  Une source d'Avantage ne s'y retire pas : le solde pris ne dit pas si un porteur distrait l'a comptée. Seule porte de
 *  la question « aurait-il réussi sans cette circonstance ? ». LDB 14 l.106, l.116 ; LDB 12 l.119-121 ; CRB 024 l.50-54 ;
 *  CRB 021 l.199 */
export function rejeuSansLaLigne(
  t: JetPose, ligne: Exclude<LigneDeModificateur, LigneDeSource> | (LigneDeSource & { sens: 'desavantage' }), policy: TestPolicy = getTestPolicy(),
): TestResult {
  const rejoue = (cible: Cible, solde: number): TestResult => {
    const m = moduleParLeSolde(t.deNaturel ?? t.roll, cible, solde, policy);
    return evaluateTest(m.roll, refaire(cible, { dr: cible.dr + m.dr }), undefined, policy);
  };
  const avec = cibleDe({ ...t, drDeSequelle: undefined, siReussite: undefined });
  const solde = t.soldeDAvantage ?? 0;
  if (!('sens' in ligne) && porteSansMalus(t) && montantDe(ligne) < 0) return rejoue(avec, solde);
  const retiree = 'sens' in ligne && avec.sources.some((s) => s.cause === ligne.cause);
  const sans = 'sens' in ligne ? refaire(avec, { sources: avec.sources.filter((s) => s.cause !== ligne.cause) })
    : 'dr' in ligne ? refaire(avec, { dr: avec.dr - ligne.dr })
      : avecModificateur(avec, -ligne.value);
  const r = rejoue(sans, retiree ? solde + 1 : solde);
  const horsCible = t.sl - rejoue(avec, solde).sl;
  return horsCible ? bumpSL(r, horsCible, policy) : r;
}

/** Le d100 jeté pour `jet` contre `cible` (LDB 12 l.7-13). */
export function jeterLeTest(
  jet: JetDeTest, cible: Cible, rng: RNG, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  return jeterLeDe(jet, d100(rng), cible, base, policy, cat);
}

/** Effectue un Test simple contre une valeur cible (d100 ≤ valeur, LDB 12 l.7-13).
 *  Le `TestResult` rendu ne porte AUCUNE valeur nue (`base`) : `value` est la valeur TESTÉE, qui n'est
 *  la valeur nue du départage (`LDB 12 l.160`, `LDB 09 l.17`) que par coïncidence. Un site dont le jet
 *  atteint `resolveOpposed` pose SA nue explicitement (accesseur canon `skillBaseValue`/`combatBaseValue`/
 *  `defenseBaseValue`, ou la valeur elle-même quand elle EST nue) ; à défaut, `openValues` retombe sur
 *  les cibles des DEUX camps — jamais un départage mixte, et le repli se JOURNALISE en DEV
 *  (`REPLIS_DEUX_CIBLES`) : il tranche sur une grandeur que le RAW ne désigne pas. `sources` : celles que porte la
 *  cible (`avecSource`), l'aide d'un soutien (`SupportDetail.avantage`) comprise. CRB 024 l.144 */
export function rollTest(
  jet: JetDeTest,
  value: number,
  difficulty: Difficulty,
  rng: RNG,
  modifier = 0,
  policy: TestPolicy | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  sources: readonly LigneDeSource[] = [],
  dr = 0,
): TestResult {
  const p = policy ?? getTestPolicy(cat);
  return jeterLeTest(jet, sources.reduce(avecSource, cibleDuTest(value, difficulty, modifier, p, dr)), rng, undefined, p, cat);
}

/** Cible d'un Test : valeur testée + modificateurs, et la Difficulté dans la colonne de son cœur, la valeur au `4e`
 *  (LDB 12 l.92-94), le DR au `5e` (CRB 024 l.58-63). C'est elle que reçoivent les constructeurs (`evaluateTest`,
 *  `forcedTR`) — un dé forcé AVANT le jet en part aussi. */
export function cibleDuTest(value: number, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT, modifier = 0, policy: TestPolicy = getTestPolicy(), dr = 0): Cible {
  const mod = DIFFICULTES[difficulty][policy.echelle];
  return policy.echelle === 'dr'
    ? fabriquerCible(value + modifier, mod + dr, false, [])
    : fabriquerCible(value + mod + modifier, dr, false, []);
}

/** `cibleDuTest` d'un Test de Melee ou de Ranged fait en combat : attaque, défense, riposte, et ses modificateurs de DR
 *  `dr`. CRB 036 l.72-74 ; CRB 024 l.58-63 */
export function cibleDuJetDeCombat(value: number, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT, modifier = 0, policy: TestPolicy = getTestPolicy(), dr = 0): Cible {
  const c = cibleDuTest(value, difficulty, modifier, policy);
  return fabriquerCible(c.valeur, c.dr + dr, true, []);
}

/** La `cible` qui porte la source `s`, que la porte des jets compte (`avantageDuTest`), une fois par cause (`cause`), ce
 *  qu'elle lève (`leve`) rendu à sa valeur et à son DR. CRB 024 l.50-54, l.144 ; CRB 037 l.13 ; CRB 021 l.652 */
export function avecSource(cible: Cible, s: LigneDeSource): Cible {
  return cible.sources.some((x) => x.cause === s.cause) ? cible
    : refaire(cible, { valeur: cible.valeur - (s.leve?.valeur ?? 0), dr: cible.dr - (s.leve?.dr ?? 0), sources: [...cible.sources, s] });
}

/** La `cible` dont le montage a compté les DR d'effet du porteur, `siReussite` à la seule réussite du jet. LDB 10 l.19 */
export const avecSiReussite = (cible: Cible, siReussite: number): Cible => refaire(cible, { siReussite });

/** La `cible` chargée des DR `apports` du porteur de son jet, à la place de ceux qu'elle portait. CRB 024 l.58-63 */
export const avecLesApports = (cible: Cible, apports: ApportsDeDR | undefined): Cible =>
  refaire(cible, { apports: apports && (apports.dr || apports.siReussite) ? apports : undefined });

/** La cible ou le jet `t` se joue sans modificateur négatif. CRB 021 l.652 */
const porteSansMalus = (t: { readonly sources?: readonly LigneDeSource[] }): boolean => !!t.sources?.some((s) => s.sens === 'sansMalus');

/** Ce que le modificateur de DR `dr` ajoute au jet ou à la cible `t` : rien quand il est négatif et que `t` se joue sans
 *  modificateur négatif. CRB 021 l.652 */
export const drCompte = (t: { readonly sources?: readonly LigneDeSource[] }, dr: number): number => (dr < 0 && porteSansMalus(t) ? 0 : dr);

/** La somme des modificateurs de DR `mods` que compte le jet `t` (`drCompte`), le pendant de `sommeDesModificateursDR`. */
export const sommeDesDRComptes = (t: { readonly sources?: readonly LigneDeSource[] }, mods: readonly LigneDeDR[] | undefined): number =>
  mods?.reduce((somme, mod) => somme + drCompte(t, mod.dr), 0) ?? 0;

/** Un d100 est-il un « double » (11, 22, …, 99, 00=100) ? Génère Critique (réussi) ou Maladresse (raté). */
export function isDoubleRoll(roll: number): boolean {
  return roll === 100 || roll % 11 === 0;
}

/** Inverse un jet de pourcentage (23 → 32 ; « 00 » → 100). LDB 12 l.42 */
export function reverseRoll(r: number): number {
  const n = r % 100; // 100 → 0
  const t = Math.floor(n / 10);
  const o = n % 10;
  let rev = o * 10 + t;
  if (rev === 0) rev = 100;
  return rev;
}

/** Le DR `sl` d'un dé `r` réussi contre `cible`, modificateurs de DR compris : relevé au chiffre des unités quand la
 *  cible en porte la source (`unites`). Seul lieu qui les convertit. CRB 021 l.680 */
const avecLesUnites = (r: number, sl: number, cible: Cible, dr: number): number =>
  (cible.sources.some((s) => s.sens === 'unites') ? Math.max(sl, (r % 10) + dr) : sl);

/** L'issue mesurée d'un dé réussi ou raté contre `cible` : ses DR comptés, et la part du porteur ou du seul succès. */
function drsComptes(cible: Cible, success: boolean): Pick<TestResult, 'drComptes' | 'drDeSequelle'> {
  const part = (cible.apports?.dr ?? 0) + (success ? drSiReussite(cible) : 0);
  const total = cible.dr + part;
  return { ...(total ? { drComptes: enDR(total) } : {}), ...(part ? { drDeSequelle: enDR(part) } : {}) };
}

/** Évalue un jet déjà obtenu contre une cible (utile pour rejouer un jet ; `cibleBrute` d'un jet posé) : le
 *  constructeur BORNE sa valeur lui-même (`clampTarget`) et MESURE l'écrêtage (`clamped`) — aucun appelant ne borne ni
 *  ne relaie ; ses modificateurs de DR s'ajoutent au DR sans toucher le verdict (LDB 12 l.119-121).
 *  `base` = valeur NUE testée (avant Difficulté/modificateurs) : un site qui la connaît la fait voyager
 *  jusqu'au départage d'un Test opposé (LDB 12 l.160). */
export function evaluateTest(
  r: number, cible: Cible, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const p = policy ?? getTestPolicy(cat);
  const mesure = clampTarget(cible, p, cat);
  const { target } = mesure;
  const dr = drDeLaCible(cible);
  if (p.verdict === 'dr') {
    const brute = issueAuCoeur5e(r, target, cible, dr, p);
    const bonus = brute.success ? drSiReussite(cible) : 0;
    const { success, sl } = bonus ? issueAuCoeur5e(r, target, cible, dr + bonus, p) : brute;
    return { roll: r, success: enVerdict(success), sl: enDR(sl), isDouble: isDoubleRoll(r), ...(base != null ? { base } : {}), ...mesure, ...drsComptes(cible, brute.success) };
  }
  // 1) Réussite « numérique » : jet ≤ cible.
  let success = r <= target;
  // 2) Bandes automatiques (LDB 12 l.28). 'normal' = RAW (01..autoSuccessMax réussite auto,
  //    autoFailMin..00 échec auto) ; 'inverted' = maison (bandes échangées) ; 'off' = aucune.
  const lowBand = r <= p.autoSuccessMax;
  const highBand = r >= p.autoFailMin;
  let forced: 'success' | 'fail' | null = null;
  if (p.bandsMode === 'normal') {
    if (lowBand) { success = true; forced = 'success'; }
    else if (highBand) { success = false; forced = 'fail'; }
  } else if (p.bandsMode === 'inverted') {
    if (lowBand) { success = false; forced = 'fail'; }
    else if (highBand) { success = true; forced = 'success'; }
  }
  // 3) DR : 'fast' = dizaines du jet sur une RÉUSSITE (LDB 12 l.102) ; sinon différence de dizaines.
  const baseSL = p.slMode === 'fast' && success ? tens(r) : tens(target) - tens(r);
  // 4) DR auto des bandes (LDB 12 l.119/l.121) : réussite forcée ≥ +1 ; échec forcé ≤ −1.
  const sl = forced === 'success' ? Math.max(1, baseSL) : forced === 'fail' ? Math.min(-1, baseSL) : baseSL;
  const total = success ? avecLesUnites(r, sl + dr, cible, dr) + drSiReussite(cible) : sl + dr;
  return { roll: r, success: enVerdict(success), sl: enDR(total), isDouble: isDoubleRoll(r), ...(base != null ? { base } : {}), ...mesure, ...drsComptes(cible, success) };
}

/** L'issue du dé `r` contre la valeur bornée `target` de `cible` et les modificateurs de DR `dr`, au `5e` : `−0` est
 *  `{ success: false, sl: 0 }`. CRB 024 l.14, l.24-27, l.39, l.43-48, l.58-63, l.91-93 ; CRB 036 l.72-74 ; CRB 021 l.680 */
function issueAuCoeur5e(r: number, target: number, cible: Cible, dr: number, policy: TestPolicy): { success: boolean; sl: number } {
  const sl = tens(target) - tens(r) + dr;
  let success = sl > 0 || (sl === 0 && r <= target);
  let issue = sl;
  if (r <= policy.autoSuccessMax && !success) { success = true; issue = 0; }
  else if (r >= policy.autoFailMin && success) { success = false; issue = 0; }
  if (success) issue = avecLesUnites(r, issue, cible, dr);
  if (cible.combat || !isDoubleRoll(r)) return { success, sl: issue };
  return { success, sl: success ? Math.max(policy.paliers.stupefiant, issue) : Math.min(-policy.paliers.stupefiant, issue) };
}


/** La probabilité de réussir un Test de cible `cible` (avant bornage) : la part des cent jets que `evaluateTest`
 *  réussit, bandes automatiques comprises (LDB 12 l.28), chacun modulé comme `jeterLeDe` le module (`moduleParLeSolde`) :
 *  au solde net `solde` de ses sources d'Avantage et de Désavantage, celui de la cible par défaut. CRB 024 l.50-54 */
export function probabiliteDeReussite(
  cible: Cible, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  solde: number = soldeDesSources(cible.sources),
): number {
  const p = policy ?? getTestPolicy(cat);
  let reussis = 0;
  for (let r = 1; r <= 100; r++) {
    const m = moduleParLeSolde(r, cible, solde, p);
    if (evaluateTest(m.roll, refaire(cible, { dr: cible.dr + m.dr }), undefined, p, cat).success) reussis++;
  }
  return reussis / 100;
}

/** Le plus haut dé qui réussit contre la cible mesurée `m` : sa valeur bornée, ou, au cœur où le DR final fait le verdict,
 *  celui que ses modificateurs de DR permettent encore. CRB 024 l.24-27, l.58-63, l.91-93 */
export function seuilDeReussite(m: { target: number; drComptes?: number }, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const p = policy ?? getTestPolicy(cat);
  if (p.verdict !== 'dr' || !m.drComptes) return m.target;
  const cible = fabriquerCible(m.target, m.drComptes, false, []);
  let r = 100;
  while (r > 1 && !issueAuCoeur5e(r, m.target, cible, cible.dr, p).success) r--;
  return r;
}

/** Le plus haut dé qui réussit contre `cible` (avant bornage), modulé comme `probabiliteDeReussite` (`solde`). CRB 024 l.50-54 */
export function seuilModule(cible: Cible, solde: number, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const p = policy ?? getTestPolicy(cat);
  const { dr } = moduleParLeSolde(100, cible, solde, p);
  return seuilDeReussite({ target: clampTarget(cible, p, cat).target, drComptes: drDeLaCible(cible) + dr }, p, cat);
}

/** La `Cible` d'un jet POSÉ, telle que son constructeur l'a mesurée (`evaluateTest`, `forcedTR`), modificateurs de DR
 *  compris : son dé s'y réévalue à l'identique. Un jet EN ATTENTE se lit par `cibleDe`. CRB 024 l.58-63 */
export function cibleBrute(t: Pick<JetPose, 'roll'> & CibleMesuree): Cible {
  return fabriquerCible(t.target - (t.clamped ?? 0), t.drComptes ?? 0, t.combat === true, t.sources ?? []);
}

/** La `Cible` d'un jet EN ATTENTE, rangée à son ouverture par `clampTarget` (valeur bornée, écrêtage, modificateurs de
 *  DR, combat) : le dé qui tombe s'évalue contre elle, sans l'Avantage ni les DR du porteur qu'un jet déjà rangé y a comptés
 *  (`drDAvantage`, `drDeSequelle`), que le porteur redonne au jet neuf. CRB 024 l.54 */
export function cibleDe(p: CibleMesuree): Cible {
  return fabriquerCible(p.target - (p.clamped ?? 0), (p.drComptes ?? 0) - (p.drDAvantage ?? 0) - (p.drDeSequelle ?? 0), p.combat === true, p.sources ?? [], p.siReussite);
}

/** Cible d'un jet telle que son constructeur l'a MESURÉE : la cible bornée, son écrêtage et ses composantes (DR comptés,
 *  combat, issue forcée) voyagent ENSEMBLE dans toute forme RANGÉE d'un jet — aucun stockage ne garde l'une sans
 *  l'autre. */
export type CibleMesuree = Pick<TestResult, 'target' | 'clamped' | 'drComptes' | 'drDAvantage' | 'drDeSequelle' | 'siReussite' | 'echecImpose' | 'deNaturel' | 'soldeDAvantage' | 'combat' | 'sources' | 'forcee'>;
/** Projection UNIQUE de la cible mesurée d'un jet vers une forme rangée ou affichée, ses champs absents omis. */
export function cibleMesuree(t: CibleMesuree): CibleMesuree {
  return {
    target: t.target,
    ...(t.clamped ? { clamped: t.clamped } : {}),
    ...(t.drComptes ? { drComptes: t.drComptes } : {}),
    ...(t.drDeSequelle ? { drDeSequelle: t.drDeSequelle } : {}),
    ...(t.siReussite !== undefined ? { siReussite: t.siReussite } : {}),
    ...(t.echecImpose ? { echecImpose: true as const } : {}),
    ...(t.drDAvantage ? { drDAvantage: t.drDAvantage } : {}),
    ...(t.deNaturel ? { deNaturel: t.deNaturel } : {}),
    ...(t.soldeDAvantage ? { soldeDAvantage: t.soldeDAvantage } : {}),
    ...(t.combat ? { combat: true as const } : {}),
    ...(t.sources?.length ? { sources: t.sources } : {}),
    ...(t.forcee ? { forcee: true as const } : {}),
  };
}

/** Forme RANGÉE d'un jet (`{ roll, target, sl, success }` + l'écrêtage de sa cible) : `cibleBrute`
 *  d'un jet rangé rend la cible du constructeur. */
export type JetPose = Pick<TestResult, 'roll' | 'sl' | 'success'> & CibleMesuree;
/** Projection UNIQUE d'un `TestResult` vers sa forme rangée (`JetPose`). */
export function jetPose(t: JetPose): JetPose {
  return { roll: t.roll, sl: t.sl, success: t.success, ...cibleMesuree(t) };
}
/** Le jet `t` écrit À PLAT sur la forme qui range le précédent : ce que `t` n'a pas mesuré s'y efface. */
export const jetRepose = (t: JetPose): JetPose => ({
  drComptes: undefined, drDAvantage: undefined, drDeSequelle: undefined, echecImpose: undefined, deNaturel: undefined, soldeDAvantage: undefined, ...jetPose(t),
});

/** L'issue d'un dé lu en SEUIL PUR (`dé ≤ nombre visé`, DR nul, aucune bande) : un pourcentage tel que le RAW l'écrit,
 *  pas un Test (#1426). */
export function lireLeSeuil(roll: number, target: number): Pick<TestResult, 'sl' | 'success'> {
  return { sl: enDR(0), success: enVerdict(roll <= target) };
}

/** L'issue d'un Test de groupe composée des DR de ses jets (Test d'équipage, MDG 14 l.19) : le total `sl` et le verdict
 *  `success` que la règle du groupe en tire, ou le +0 DR d'un Sort lancé sans Test (ADE II 04 l.459). Seule porte d'une issue qui ne sort pas d'un dé contre une cible. */
export function issueAgregee(sl: number, success: boolean): Pick<TestResult, 'sl' | 'success'> {
  return { sl: enDR(sl), success: enVerdict(success) };
}

/** La `cible` décalée de `modifier` sur sa valeur : ce qu'elle aurait été sans (ou avec) un modificateur. */
export function avecModificateur(cible: Cible, modifier: number): Cible {
  return refaire(cible, { valeur: cible.valeur + modifier });
}

/** Le verdict NATUREL d'un jet rangé (son dé contre sa cible ; un jet forcé est réussi), quand sa rangée en porte un
 *  autre (la branche d'un Test opposé). LDB 12 l.160 */
export function verdictNaturel(r: JetPose, policy: TestPolicy = getTestPolicy()): Verdict {
  return r.forcee ? enVerdict(!r.echecImpose) : evaluateTest(r.roll, cibleBrute(r), undefined, policy).success;
}

/** Le verdict d'une issue au DR EXIGÉ `requis` (absent à 0) : réussie, et d'au moins `requis` DR. LDB 12 l.92-94,
 *  l.104-112 */
export function auDRRequis(t: Pick<TestResult, 'sl' | 'success'>, requis: number): Verdict {
  return enVerdict(t.success && (requis > 0 ? t.sl >= requis : true));
}

/** Valeur maximale d'un dé FORCÉ par la Résilience « Je ne faillirai pas ! » (LDB 17 l.68) : le dé
 *  choisi doit RESTER une réussite — ≤ cible ET hors bande d'échec auto. En mode 'normal' la bande
 *  haute (≥ autoFailMin) échoue toujours (LDB 12 l.28), d'où le plafond `autoFailMin − 1` — DÉRIVÉ
 *  de la policy, jamais un nombre en dur. SOURCE UNIQUE (sélecteur + résolveurs de jet forcé). */
export function maxForcedRoll(target: number, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const p = policy ?? getTestPolicy(cat);
  const ceil = p.bandsMode === 'normal' ? p.autoFailMin - 1 : p.targetMax;
  return Math.min(clamp(target, p), ceil);
}

/** Le dé qui MAXIMISE le DR d'une réussite FORCÉE (« Je ne faillirai pas ! », LDB 17 l.68 : on choisit
 *  le résultat → LE MEILLEUR), selon le `slMode` — car le meilleur jet DÉPEND de la policy :
 *  - **fast** (DR = dizaines du jet, LDB 12 l.102) → le jet valide le PLUS HAUT (`maxForcedRoll` : dizaines max) ;
 *  - **standard** (DR = différence de dizaines) → **01** (le plus bas → dizaines de la cible).
 *  SOURCE UNIQUE du dé PAR DÉFAUT de la Résilience — remplace les `01` codés en dur (faux en Fast DR). */
export function bestForcedRoll(target: number, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const p = policy ?? getTestPolicy(cat);
  return p.slMode === 'fast' ? maxForcedRoll(target, p, cat) : 1;
}

/** Issue d'un Test Combiné (LDB 12 l.202-206, règle optionnelle) : UN seul d100 confronté à DEUX valeurs. */
export interface CombinedTestResult {
  roll: number;
  /** Résultat vs la 1ʳᵉ valeur (même jet). */
  a: TestResult;
  /** Résultat vs la 2ᵈᵉ valeur (même jet). */
  b: TestResult;
  /** `full` = les deux réussies ; `partial` = une seule ; `fail` = aucune. */
  level: 'full' | 'partial' | 'fail';
}

/** Test Combiné (LDB 12 l.202-206) : un MÊME jet d100 est évalué contre deux valeurs cibles (deux
 *  Compétences). Réutilise `evaluateTest` (bandes/DR identiques) pour chaque cible. PUR : la primitive
 *  est neutre ; l'activation (règle `test-combined`) et le branchement des issues vivent côté flux. */
export function evaluateCombinedTest(
  roll: number, target1: Cible, target2: Cible, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): CombinedTestResult {
  return combinerLesTests(roll, evaluateTest(roll, target1, undefined, policy, cat), evaluateTest(roll, target2, undefined, policy, cat));
}

/** Le Test combiné NEUF : le d100 `roll` jeté pour chacun de ses deux Tests (`jeterLeDe`, chacun modulé par l'Avantage
 *  et le Désavantage de son porteur), puis lus ensemble sur le dé retenu du premier. LDB 12 l.206 ; CRB 024 l.50-54 */
export function jeterLeCombine(
  jet1: JetDeTest, jet2: JetDeTest, roll: number, target1: Cible, target2: Cible, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): CombinedTestResult {
  const a = jeterLeDe(jet1, roll, target1, undefined, policy, cat);
  return combinerLesTests(a.roll, a, jeterLeDe(jet2, roll, target2, undefined, policy, cat));
}

/** Les deux issues `a` et `b` d'un Test combiné sur le d100 `roll`, lues ensemble. LDB 12 l.206 */
export function combinerLesTests(roll: number, a: TestResult, b: TestResult): CombinedTestResult {
  const passed = (a.success ? 1 : 0) + (b.success ? 1 : 0);
  return { roll, a, b, level: passed === 2 ? 'full' : passed === 1 ? 'partial' : 'fail' };
}

/** Détail d'AFFICHAGE d'un Test (base + mod = cible · d100 · DR) à sa Difficulté `difficulty` — la forme des lignes de
 *  jet (RollLine / NightEntry.d). UNE construction partagée, au lieu d'objets recopiés par site.
 *  `mods` : le détail ÉTIQUETÉ (Soutien, allure forcée…) rendu en chips par `RollLine` — un site qui
 *  connaît l'origine de son écart la NOMME, il ne laisse pas un « −30 » anonyme. */
export function testDetail(label: string, base: number, t: TestResult, difficulty: Difficulty, mods?: ModLine[]): {
  label: string; base: number; modifier: number; target: number; roll: number; success: Verdict; sl: DR; difficulty: Difficulty; mods?: ModLine[];
} {
  return { label, base, modifier: t.target - base, target: t.target, roll: t.roll, success: t.success, sl: t.sl, difficulty, ...(mods?.length ? { mods } : {}) };
}

/** Vainqueur d'un Test opposé (LDB 12 l.160 ; CRB 024 l.81-83) : `egalite` = statu quo, aucun vainqueur. */
export type VainqueurOppose = 'attaquant' | 'defenseur' | 'egalite';

export interface OpposedResult {
  attacker: TestResult;
  defender: TestResult;
  winner: VainqueurOppose;
  /** `true` si et seulement si `winner === 'attaquant'`. */
  attackerWins: boolean;
  /** DR net du vainqueur (sert aux dégâts en combat). */
  netSL: number;
  /** Critère qui a TRANCHÉ, en ids STABLES (LDB 12 l.160 ; CRB 024 l.81-83) : `dr` = les issues diffèrent ; `valeur` =
   *  DR égaux, départage sur la valeur nue (`base`, à défaut la cible) ; `egalite` = rien n'a
   *  départagé (`winner === 'egalite'`) ; `initiateur` = issues égales au `5e`, l'initiateur l'emporte (CRB 024 l.83) ; `force` =
   *  victoire IMPOSÉE par une ressource/règle (Résilience LDB 17 l.68), aucun départage joué. Donnée d'AFFICHAGE en
   *  aval, aucun verdict n'en dépend. */
  decidedBy: 'dr' | 'valeur' | 'egalite' | 'initiateur' | 'force';
}

/**
 * Test opposé — LDB 12 l.160.
 * Les deux jets sortent de `rollTest`, qui ne pose AUCUNE valeur nue : sans `bases`, le départage à DR
 * égal se fait sur les CIBLES — et avec deux Difficultés DIFFÉRENTES, elles ne sont plus comparables
 * (`LDB 12 l.166` applique les modificateurs aux deux groupes). `bases` porte les nues des DEUX camps
 * (TOUT-OU-RIEN par construction) : c'est le SEUL canal par lequel une nue entre dans un jet roulé ici.
 */
export function opposedTest(
  jets: { attacker: JetDeTest; defender: JetDeTest },
  attackerValue: number,
  defenderValue: number,
  rng: RNG,
  attackerDifficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  defenderDifficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  /** Valeurs NUES des deux camps (`LDB 09 l.17`), grandeur du départage à DR égal (`LDB 12 l.160`). */
  bases: { attacker: number; defender: number } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): OpposedResult {
  const attacker = { ...rollTest(jets.attacker, attackerValue, attackerDifficulty, rng, 0, undefined, cat), ...(bases ? { base: bases.attacker } : {}) };
  const defender = { ...rollTest(jets.defender, defenderValue, defenderDifficulty, rng, 0, undefined, cat), ...(bases ? { base: bases.defender } : {}) };
  return resolveOpposed(attacker, defender, getTestPolicy(cat));
}

/** Compteur DEV des départages retombés sur les CIBLES faute de nue (#1153) — sonde partagée, patron
 *  `ANONYMES` de la ligne de jet : un test ou un écran de recette y prouve qu'un chemin oppose bien deux nues.
 *  Inerte en PROD. */
export const REPLIS_DEUX_CIBLES = { count: 0 };

/** Grandeurs COMPARABLES des deux jets pour le départage (LDB 12 l.160) : les valeurs NUES quand les
 *  DEUX côtés la portent, sinon les cibles des deux côtés. TOUT-OU-RIEN : opposer la valeur nue d'un
 *  camp à la cible modifiée de l'autre comparerait deux grandeurs différentes (c'est le défaut que ce
 *  départage corrige) — un jet sans `base` fait donc retomber les DEUX sur la cible.
 *  Ce repli n'est PAS neutre : les cibles portent Difficulté, modificateurs et ÉCRÊTAGE (aux bornes de
 *  la policy, deux cibles écrêtées à 99 s'égalisent) — il tranche sur une grandeur que le RAW ne
 *  désigne pas. C'est un MANQUE assumé des chemins non migrés, pas une règle : en DEV il se JOURNALISE
 *  là où il se produit, au lieu de passer pour un verdict. */
function openValues(attacker: TestResult, defender: TestResult): [number, number] {
  if (attacker.base == null || defender.base == null) {
    if (import.meta.env?.DEV) {
      REPLIS_DEUX_CIBLES.count += 1;
      console.error(`[resolveOpposed] départage sans valeur nue (attaquant ${attacker.base ?? '—'}, défenseur ${defender.base ?? '—'}) : repli sur les cibles ${attacker.target}/${defender.target} — poser la nue au PRODUCTEUR du jet (LDB 12 l.160).`);
    }
    return [attacker.target, defender.target];
  }
  return [attacker.base, defender.base];
}

/** LDB 12 l.160 ; CRB 024 l.81-83 ; arbitrage du 2026-12-06 sur #6162 (`+0` bat `−0`). `initiateur` : le camp qui a
 *  lancé le jet, lu au seul `5e` (CRB 024 l.83) ; `null` pour un Test opposé sans initiateur. CRB 033 l.29 ; M5 de #6968 */
export function resolveOpposed(
  attacker: TestResult, defender: TestResult, policy: TestPolicy = getTestPolicy(), initiateur: 'attaquant' | 'defenseur' | null = 'attaquant',
): OpposedResult {
  const netSL = Math.abs(attacker.sl - defender.sl);
  const issue = (winner: VainqueurOppose, decidedBy: OpposedResult['decidedBy']): OpposedResult =>
    ({ attacker, defender, winner, attackerWins: winner === 'attaquant', netSL, decidedBy });
  if (!!attacker.dOffice !== !!defender.dOffice) return issue((attacker.dOffice ? attacker.success : !defender.success) ? 'attaquant' : 'defenseur', 'force');
  const parLeDR = attacker.sl !== defender.sl ? issue(attacker.sl > defender.sl ? 'attaquant' : 'defenseur', 'dr') : null;
  if (policy.departage === 'initiateur') {
    if (parLeDR) return parLeDR;
    if (attacker.success !== defender.success) return issue(attacker.success ? 'attaquant' : 'defenseur', 'dr');
    return initiateur ? issue(initiateur, 'initiateur') : issue('egalite', 'egalite');
  }
  const [aVal, dVal] = openValues(attacker, defender);
  if (parLeDR) return parLeDR;
  if (aVal !== dVal) return issue(aVal > dVal ? 'attaquant' : 'defenseur', 'valeur');
  return issue('egalite', 'egalite');
}

/**
 * BRANCHE prise par le camp qui JETTE le Test opposé (le « défenseur » au sens de `resolveOpposed`) :
 * `true` = branche `success`, `false` = branche `fail`.
 *
 * `defenderMustWin` dit quel camp le RAW nomme « vous » — celui qui doit REMPORTER pour que la
 * conséquence tombe :
 *  - ABSENT (défaut) : le jeteur RÉSISTE, la conséquence est portée par `fail` (Assommante,
 *    `LDB 62 l.235` : « Si vous remportez le Test, votre adversaire gagne un État Sonné » — « vous » = l'opposant) ;
 *  - `true` : le jeteur doit L'EMPORTER, la conséquence est portée par `success` (Piège-lame,
 *    `LDB 62 l.280` : « Si vous l'emportez, votre adversaire laisse tomber la lame »).
 *  Au `5e`, ce camp est aussi l'initiateur de l'égalité d'issues (CRB 024 l.83, `resoudreOppositionDeCascade`).
 *
 * À égalité de DR et de valeur nue, `defenderMustWin` sélectionne la branche de statu quo. LDB 12 l.160.
 */
export function opposedBranchSuccess(o: OpposedResult, defenderMustWin?: boolean): Verdict {
  return enVerdict(o.winner === 'egalite' ? !defenderMustWin : o.winner !== 'attaquant');
}

/** RAISON du verdict d'un Test opposé, prête pour la LIGNE (Z5) du camp qui la porte — zone Z5c de
 *  `docs/ajouter-un-flux-de-jet.md`. Donnée d'AFFICHAGE en ids STABLES : le texte FR est rendu par la ligne de jet,
 *  aucun verdict n'en dépend. `own`/`other` = les grandeurs comparées au départage (`own` = celle de
 *  la ligne porteuse), renseignées pour `valeur` seulement. */
export interface VerdictReason {
  by: 'valeur' | 'egalite' | 'initiateur';
  own?: number;
  other?: number;
}

/** Ce que chaque ligne d'un Test opposé a à DIRE de son verdict (LDB 12 l.160) : `[attaquant,
 *  défenseur]`. Rien quand les DR ont tranché (`dr`) ou qu'une ressource a imposé la victoire
 *  (`force`) : le cas nominal ne se commente pas. `valeur` → la raison va au VAINQUEUR, avec les deux
 *  grandeurs comparées ; `egalite` → les deux lignes portent le statu quo, qu'aucune n'a emporté.
 *  Les grandeurs sortent de `openValues`, la MÊME source que le départage — jamais recomposées en aval. */
export function opposedReasons(opp: OpposedResult): [VerdictReason | undefined, VerdictReason | undefined] {
  if (opp.decidedBy === 'egalite') return [{ by: 'egalite' }, { by: 'egalite' }];
  if (opp.decidedBy === 'initiateur') return opp.winner === 'attaquant' ? [{ by: 'initiateur' }, undefined] : [undefined, { by: 'initiateur' }];
  if (opp.decidedBy !== 'valeur') return [undefined, undefined];
  const [aVal, dVal] = openValues(opp.attacker, opp.defender);
  return opp.winner === 'attaquant'
    ? [{ by: 'valeur', own: aVal, other: dVal }, undefined]
    : [undefined, { by: 'valeur', own: dVal, other: aVal }];
}

/** Influence « +`by` DR » sur un jet DÉJÀ résolu (Chance, LDB 17 l.24 ; bonus de Piège-lame, LDB 62 ; modificateurs de
 *  DR, CRB 024 l.58-63) : la SEULE porte d'un DR ajouté à un jet posé, pour le RÉ-opposer ou le réappliquer. Au `4e`, le
 *  DR monte sans toucher le verdict ; au `5e`, le jet se ré-évalue depuis ses composantes (`CRB 076 l.91`), garde son
 *  `isDouble` posé et un jet forcé reste réussi. */
export function bumpSL<T extends Omit<JetPose, 'success'> & { success?: Verdict; base?: number }>(t: T, by = 1, policy: TestPolicy = getTestPolicy()): T {
  if (policy.verdict !== 'dr') return { ...t, sl: enDR(t.sl + by) } as T;
  const { drComptes, drDeSequelle, ...sansDR } = t;
  const siReussite = t.forcee ? undefined : t.siReussite;
  const comptee = t.success ? drCompte(t, siReussite ?? 0) : 0;
  const e = evaluateTest(t.roll, refaire(cibleBrute(t), { dr: (drComptes ?? 0) - comptee + by, siReussite }), t.base, policy);
  const part = (drDeSequelle ?? 0) - comptee + (e.drDeSequelle ?? 0);
  const composantes = { ...(e.drComptes ? { drComptes: e.drComptes } : {}), ...(part ? { drDeSequelle: enDR(part) } : {}) };
  const issue = t.echecImpose ? issueAgregee(Math.min(0, e.sl), false) : { sl: e.sl, success: t.forcee ? t.success : e.success };
  return { ...sansDR, ...composantes, ...issue } as T;
}

/** Le dé rangé d'un échec décidé : un échec automatique aux deux cœurs, sans double. LDB 12 l.28 ; CRB 024 */
const DE_DE_L_ECHEC_DECIDE = 98;

/** `TestResult` d'une réussite FORCÉE (Résilience « Je ne faillirai pas ! » LDB 17 l.68 / Résistance
 *  Menace LDB 10) au dé `roll`, DR `sl` imposé, que l'observateur reçoit comme forcée. Collapse le littéral
 *  `{ roll, target, success: true, sl, isDouble: isDoubleRoll(roll) }` recopié dans chaque résolveur forcé — atome
 *  PARTAGÉ, voisin de `bumpSL`. `cible` = la cible AVANT bornage, bornée et MESURÉE ici comme dans `evaluateTest` ;
 *  `base` = valeur nue, à fournir quand le site la connaît (départage opposé, LDB 12 l.160). */
export function forcedTR(
  jet: JetDeTest, roll: number, cible: Cible, sl: number, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  return observer(jet, reussiteForcee(roll, cible, sl, base, policy, cat));
}

/** La réussite forcée de `forcedTR`, sans l'observer : le dé que le joueur choisit sur une réussite déjà forcée
 *  (`imposerLeResultat`) réécrit le jet que la Résilience a acheté (LDB 17 l.68), il n'en jette aucun. Au `5e`, ses
 *  modificateurs de DR rangés sont l'écart entre le DR imposé et le DR naturel, qu'une ré-évaluation (`bumpSL`) garde ; ce
 *  qui dépasse ceux de sa cible n'y revient pas au dé suivant (`drDeSequelle`, `cibleDe`). */
export function reussiteForcee(
  roll: number, cible: Cible, sl: number, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const p = policy ?? getTestPolicy(cat);
  const { drComptes: _dr, ...mesure } = clampTarget(cible, p, cat);
  const comptes = drsComptes(cible, true);
  const dr = p.verdict === 'dr' ? sl - evaluateTest(roll, fabriquerCible(cible.valeur, 0, cible.combat, cible.sources), undefined, p, cat).sl : comptes.drComptes ?? 0;
  const part = p.verdict === 'dr' ? dr - cible.dr : comptes.drDeSequelle ?? 0;
  return { roll, success: enVerdict(true), sl: enDR(sl), isDouble: isDoubleRoll(roll), ...(base != null ? { base } : {}), ...mesure,
    ...(dr ? { drComptes: enDR(dr) } : {}), ...(part ? { drDeSequelle: enDR(part) } : {}), forcee: true };
}

/** L'issue qu'un porteur décide pour son Test, et le DR qu'elle pose (un échec : 0). */
export interface IssueDecidee { issue: VerdictDuJet; sl: number }

/** Le Test `jet` dont `decidee` pose l'issue sans jeter de dé, forcé : une réussite à son DR, ou un échec. LDB 10 l.1016-1020 ;
 *  CRB 021 l.514 ; HEPG 17 l.21 */
export function deciderLeTest(jet: JetDeTest, cible: Cible, { issue, sl }: IssueDecidee, base?: number, cat: Catalogue = catalogueDuProcessus()): TestResult {
  if (issue === 'reussite') return observer(jet, reussiteForcee(1, cible, sl, base, undefined, cat));
  const { drComptes: _dr, ...mesure } = clampTarget(cible, undefined, cat);
  return observer(jet, { roll: DE_DE_L_ECHEC_DECIDE, ...issueAgregee(sl, false), isDouble: false, ...(base != null ? { base } : {}), ...mesure, forcee: true, echecImpose: true });
}

/** La réussite que la Résilience achète à `jet` sans dé choisi : le meilleur dé contre sa `cible` (`bestForcedRoll`), ou
 *  `de`, relu avec les DR de son porteur (`cibleRelue`), au moins à `plancher` DR. LDB 17 l.68 ; CRB 025 l.32 */
export function reussiteAuMeilleurDe(
  jet: JetDeTest, cible: Cible, { de, plancher = -Infinity, base, policy }: { de?: number; plancher?: number; base?: number; policy?: TestPolicy } = {}, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const relue = cibleRelue(jet, cible);
  const roll = de ?? bestForcedRoll(relue.valeur, policy, cat);
  return forcedTR(jet, roll, relue, Math.max(evaluateTest(roll, relue, undefined, policy, cat).sl, plancher), base, policy, cat);
}

/** `TestResult` RE-HYDRATÉ depuis un détail de jet stocké (RollBreakdown/attackerDetail/étape de
 *  cascade…) : ajoute `isDouble` dérivé du dé. `success` NATUREL préservé (≠ forcedTR qui force
 *  success:true). La valeur NUE est relue à `nue` EN PRIORITÉ (`RollBreakdown.nue`, `LDB 09 l.17`) et
 *  à `base` à défaut — les détails de COMBAT ont un `base` qui est la valeur TESTÉE, reprendre celui-là
 *  rouvrirait le départage mixte que #1153 ferme (`LDB 12 l.160`) ; hors combat les deux coïncident.
 *  Atome PARTAGÉ. */
export function hydrateTR(d: JetPose & { base?: number; nue?: number }, cat: Catalogue = catalogueDuProcessus()): TestResult {
  const nue = d.nue ?? d.base;
  return { roll: d.roll, success: d.success, sl: d.sl, isDouble: isDoubleRoll(d.roll), ...(nue != null ? { base: nue } : {}), ...clampTarget(cibleBrute(d), undefined, cat), ...(d.drDeSequelle ? { drDeSequelle: d.drDeSequelle } : {}), siReussite: d.siReussite, ...(d.echecImpose ? { echecImpose: true as const } : {}), ...(d.drDAvantage ? { drDAvantage: d.drDAvantage } : {}), ...(d.deNaturel ? { deNaturel: d.deNaturel } : {}), ...(d.soldeDAvantage ? { soldeDAvantage: d.soldeDAvantage } : {}), ...(d.forcee ? { forcee: true as const } : {}) };
}

/** Test Soutenu (LDB 12 l.187-200) — BONUS de coopération : chaque soutien octroie +10 au Test, MAIS le
 *  meneur ne peut être soutenu par plus de Personnages que son propre Bonus de Caractéristique de la carac
 *  testée (`cap`, l.198). Primitive PURE et GÉNÉRALE de la coopération : le « plus compétent lance » est
 *  porté par `candidatsDuGroupe` (engine/testDeGroupe) qui appelle ceci. Réutilisée PARTOUT où le groupe
 *  œuvre de concert (Test étendu, Tests de groupe hors combat, Dissipation à plusieurs LDB 46 l.162…). */
export function assistBonus(supporters: number, cap: number): number {
  return Math.min(Math.max(0, supporters), Math.max(0, cap)) * 10;
}

function clamp(v: number, policy: TestPolicy): number {
  return Math.max(policy.targetMin, Math.min(policy.targetMax, v));
}

/** La `Cible` MESURÉE : sa valeur BORNÉE, l'écrêtage RÉELLEMENT subi (`clamped`, absent si aucun) et ses composantes —
 *  MÊME `clamp` que `rollTest`, pour les call-sites qui pré-calculent la cible d'un pending (`openSkillTest`) au lieu
 *  de la laisser à `rollTest`. Un site qui bornait à la main (`Math.min(99, …)`) perdait l'info. */
export function clampTarget(
  cible: Cible, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): Omit<CibleMesuree, 'forcee' | 'drDAvantage' | 'drDeSequelle' | 'echecImpose' | 'deNaturel' | 'soldeDAvantage'> {
  const target = clamp(cible.valeur, policy ?? getTestPolicy(cat));
  return {
    target,
    ...(target !== cible.valeur ? { clamped: target - cible.valeur } : {}),
    ...(cible.dr ? { drComptes: cible.dr } : {}),
    ...(cible.siReussite !== undefined ? { siReussite: cible.siReussite } : {}),
    ...(cible.combat ? { combat: true as const } : {}),
    ...(cible.sources.length ? { sources: cible.sources } : {}),
  };
}

/** Un Round d'un Test ÉTENDU ; `sl` est le DR que le Round apporte au cumul, planché par `policy.etendu.drMinimum`
 *  (`isDouble` : le double du jet du Round, plancher `policy.paliers.stupefiant` sous `policy.etendu.critique`), `total` le cumul que garde le Round
 *  suivant, réglés par `policy.etendu` : un cumul sous 0 `repart` de 0 ou `echoue`, que `total` garde. LDB 12 l.170-185 ;
 *  CRB 076 l.111-113 */
export function extendedTestStep(
  prev: number,
  r: { success: boolean; sl: number; isDouble: boolean },
  drCible: number,
  policy: TestPolicy,
): { total: number; done: boolean; repart: boolean; echoue: boolean; sl: number } {
  const plancher = r.isDouble && policy.etendu.critique ? policy.paliers.stupefiant : 1;
  const sl = policy.etendu.drMinimum ? (r.success ? Math.max(plancher, r.sl) : Math.min(-plancher, r.sl)) : r.sl;
  const brut = prev + sl;
  if (policy.etendu.sousZero === 'echoue') return { total: brut, done: brut >= drCible, repart: false, echoue: brut < 0, sl };
  const total = Math.max(0, brut);
  return { total, done: total >= drCible, repart: brut < 0, echoue: false, sl };
}

/** Les Rounds `jets` d'un Test étendu, dans l'ordre, depuis `prev` : le Test s'arrête à la cible ou à l'échec ; `cloture`,
 *  l'indice dans `jets` du jet qui atteint la cible, absent quand aucun ne l'atteint. LDB 12 l.170-185 ; CRB 076 l.111-113 */
export function extendedTestSteps(
  prev: number,
  jets: readonly { success: boolean; sl: number; isDouble: boolean }[],
  drCible: number,
  policy: TestPolicy,
): { total: number; done: boolean; echoue: boolean; cloture?: number } {
  let cur = { total: prev, done: prev >= drCible, echoue: false };
  let cloture: number | undefined;
  jets.forEach((r, i) => {
    if (cur.done || cur.echoue) return;
    cur = extendedTestStep(cur.total, r, drCible, policy);
    if (cur.done) cloture = i;
  });
  return { total: cur.total, done: cur.done, echoue: cur.echoue, ...(cloture === undefined ? {} : { cloture }) };
}

// Tableau des Résultats (`TestPolicy.paliers`). LDB 12 l.104-114 ; CRB 024 l.97-108

/** Palier qualitatif d'un DR (par sa MAGNITUDE), indépendant du succès/échec. */
export type SLTier = 'minime' | 'normal' | 'impressionnant' | 'stupefiant';
export function slTier(sl: number, seuils: SeuilsDesPaliers): SLTier {
  const m = Math.abs(sl);
  if (m >= seuils.stupefiant) return 'stupefiant';
  if (m >= seuils.impressionnant) return 'impressionnant';
  if (m >= seuils.normal) return 'normal';
  return 'minime';
}

/** Le palier d'un jet de DR `sl` et de d100 `roll` (`null` : une résolution sans dé), sous le catalogue reçu.
 *  LDB 12 l.127 ; CRB 024 l.43-46 */
export function palierDuJet(sl: number, roll: number | null, cat: Catalogue = catalogueDuProcessus()): SLTier {
  return roll !== null && regleActive('test-critiques-doubles', cat) && isDoubleRoll(roll) ? 'stupefiant' : slTier(sl, getTestPolicy(cat).paliers);
}

/** Le verdict d'un Test tombé. */
export type VerdictDuJet = 'reussite' | 'echec';

/** « Succès Impressionnant ou mieux ». */
export const isImpressiveSuccess = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => success && sl >= paliers.impressionnant;
/** « Échec Impressionnant ou pire ». */
export const isImpressiveFailure = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => !success && sl <= -paliers.impressionnant;
/** « Succès Stupéfiant ». */
export const isAstoundingSuccess = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => success && sl >= paliers.stupefiant;
/** « Échec Stupéfiant ». */
export const isAstoundingFailure = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => !success && sl <= -paliers.stupefiant;
