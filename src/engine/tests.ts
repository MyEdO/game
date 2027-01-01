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
import { memoParIdentite } from '../lib/memoParIdentite';
import { tableTotale } from '../lib/tableTotale';
import { type TestPolicy, getTestPolicy } from './testPolicy';
import type { Coeur } from './modeleDeProgression';
import type { SeuilsDesPaliers } from './politiqueDuCoeur';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActiviteDuTest } from './flowCore';
import type { TestDesigne } from './skills';
import type { ContexteDeTest, HitLocation, Weapon } from './types';
import type { PairedSense } from './ops/contexte';
import type { Status } from './money';
import type { MenaceId } from './menace';

/** Chiffre des dizaines d'un d100 (00 = 100 → 10). SOURCE UNIQUE du calcul de DR. */
export const tens = (n: number): number => Math.floor(n / 10);

/** Échelle de Difficulté ORDONNÉE, du plus FACILE (tresFacile +60) au plus difficile (impossible −50, EDO 81). */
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
 *  (`LDB 14 l.89-94`) ne peut se dire qu'à cette condition : à défaut, le jet garde sa Difficulté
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

/** Ce contre quoi un Test se juge : la valeur avant bornage, les modificateurs de DR (`CRB 024 l.58-63`, `CRB 076 l.91`), la
 *  part de DR qu'une réussite seule reçoit (`reussite`, LDB 10 l.19), le drapeau d'un Test de Melee ou de Ranged fait en
 *  combat (`CRB 036 l.72-74`), les sources d'Avantage et de Désavantage qu'elle porte sans porteur qui les tienne
 *  (`LigneDeSource`) et le DR qu'une réussite ne dépasse pas (`plafondDR`). Opaque : seuls `cibleDuTest`,
 *  `cibleDuJetDeCombat`, `cibleDe`, `cibleBrute`, `avecModificateur`, `avecDR`, `avecSource` et `avecPlafond`
 *  en fabriquent. */
export interface Cible {
  readonly valeur: number;
  readonly dr: DR;
  readonly reussite: DR;
  readonly combat: boolean;
  readonly sources: readonly LigneDeSource[];
  /** Le DR le plus haut d'une réussite, absent sans plafond. LDB 40 l.57 ; CRB 065 l.44 */
  readonly plafondDR?: number;
  readonly [MARQUE_CIBLE]: true;
}

// eslint-disable-next-line murs/marques -- #6162 : l'unique cast de `DR` — les portes de ce module (cf. JSDoc de `DR`) le frappent ici.
const enDR = (n: number): DR => n as DR;
// eslint-disable-next-line murs/marques -- #6162 : l'unique cast de `Verdict`, frappé par les mêmes portes.
const enVerdict = (b: boolean): Verdict => b as Verdict;
// eslint-disable-next-line murs/marques -- #6162 : l'unique cast de `Cible` — ses constructeurs (cf. JSDoc de `Cible`) la frappent ici.
const fabriquerCible = (c: Pick<Cible, 'valeur' | 'combat' | 'sources' | 'plafondDR'> & { dr: number; reussite?: number }): Cible => ({ ...c, dr: enDR(c.dr), reussite: enDR(c.reussite ?? 0) }) as Cible;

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
  /** La part de `drComptes` que le porteur du jet y a mise, quelle que soit l'issue (`LectureDuPorteur`), absente à 0 : relue
   *  sur la fiche à la relance, conservée pour le rejeu de la même issue. MDG 82 l.17 ; CRB 038 l.218-302 */
  drDeSequelle?: DR;
  /** La part de DR que le porteur n'ajoute qu'à une réussite (`Cible.reussite`), rangée quelle que soit l'issue, absente à
   *  0 ; hors de `drComptes`. LDB 10 l.19 */
  drDeReussite?: DR;
  /** L’issue imposée est un échec même si l’opposition donne gain de cause au porteur. CRB 038 l.302 */
  echecImpose?: true;
  /** Test de Melee ou de Ranged fait en combat (CRB 036 l.72-74), absent hors de lui. */
  combat?: true;
  /** Le d100 jeté avant que l'Avantage ou le Désavantage ne l'inverse (`roll` en est l'issue), absent quand il n'a pas
   *  tourné : le rejeu d'une ligne en repart (`rejeuSansLaLigne`). CRB 024 l.50-54 */
  deNaturel?: number;
  /** Le d100 écarté d'un Test jeté deux fois (`jeterLeD100`), absent d'un Test à un dé. VDM 45 l.187 */
  deEcarte?: number;
  /** Le solde net des sources d'Avantage (positif) et de Désavantage (négatif) que la porte des jets a pris au jet NEUF,
   *  porteur distrait compris, absent à 0 : le rejeu d'une ligne le reprend sans relire le porteur. CRB 024 l.50-54 */
  soldeDAvantage?: number;
  /** Les sources d'Avantage et de Désavantage que porte la cible (`LigneDeSource`), absentes sans elles. */
  sources?: readonly LigneDeSource[];
  /** Le plafond de DR de la cible (`Cible.plafondDR`), absent sans lui. */
  plafondDR?: number;
  /** Issue forcée (`OrigineDuJet.forcee`), absente sur un jet jeté. */
  forcee?: true;
  /** Jet né d'une relance (`OrigineDuJet.relance`), absent d'un premier jet. */
  relance?: true;
  /** Réussite d'office contre une menace : elle emporte le Test opposé quel que soit le DR adverse. CRB 021 l.514 */
  dOffice?: true;
  /** Réussite d'office, prise sans que le dé compte : celle d'un Trait (LDB 85 l.142 ; CRB 115 l.70) ou de Résistance
   *  (Menace) (LDB 10 l.1016 ; CRB 021 l.514), ou d'une arme dont l'échec réussit (DPG 34 l.109). Absent d'une réussite achetée ou d'un dé compté. */
  sansDe?: true;
  /** La seconde lecture d'un Test combiné, jugée sur le même d100 (`combinerLesTests`), absente d'un Test simple.
   *  LDB 12 l.206 */
  secondeLecture?: JetPose;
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
 *  (monteur `rollSeam.rollStep`). LDB 09 l.30 ; #2588 Q1. */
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

/** Le cadre d'un Test que l'état ne redonne pas, lu au dé par les DR de son porteur (`LectureDuPorteur`) : l'Activité dont
 *  il est le Test, l'action de combat qu'il joue, son rang de Test d'équipage, le Domaine du Sort.
 *  LDB 10 l.19, l.304 ; MDG 39 l.54 ; CRB 046 l.17 */
export interface CadreDuTest { activite?: ActiviteDuTest; action?: string }

/** Un jet de Test (#4848) : qui le jette (`null` : un porteur sans fiche), ce qu'il teste, son contexte et, sous le
 *  contexte `psych`, le Trait Psychologique résisté, le Domaine où un Sort se lance ou se focalise, la menace à laquelle
 *  il résiste, et les Groupes de l'interlocuteur qu'il vise. LDB 09 l.126 ; CRB 028 l.220 ; HEPG 16 l.42 ; CRB 021 l.105 ;
 *  DPG 34 l.249 ; `competenceAdverse`, la Compétence du Test auquel il s'oppose. DSLF 024 l.27 ; `malus`, les modificateurs négatifs que nomme sa
 *  ligne, quand elle est connue. CRB 021 l.652 ; `cadre`, ce qui le jette ; `composeSonDR`, un jet dont la cible porte déjà
 *  les DR nommés de son porteur. LDB 46 l.176 ; `sort`, le Sort qu'il lance. VDM 77 l.26 */
export interface JetDeTest { readonly porteur: string | null; readonly teste: CeQueTeste; readonly autrePartie?: string; readonly contexte?: ContexteDeTest; readonly psych?: string; readonly domaine?: string; readonly chaosMagic?: true; readonly menace?: MenaceId; readonly vsGroups?: readonly string[]; readonly vsStatus?: Status; readonly competenceAdverse?: string; readonly etat?: string; readonly malus?: MalusDuJet; readonly cadre?: CadreDuTest; readonly composeSonDR?: true; readonly sort?: string;
  /** L'Avantage que le geste de ce Test dépense, déjà perdu à son dé (`ReverseQuery.elanEngage`). CRB 115 l.58 */
  readonly elanEngage?: number;
  /** Le porteur s'oppose par ce Test à ce qui le vise : une attaque, une manœuvre, un Sort. CRB 036 l.175 */
  readonly enDefense?: true;
  /** Le sens que le Test sollicite, et les Groupes de la source du Trait Psychologique auquel il résiste. LDB 10 l.1045, l.1073 */
  readonly sense?: PairedSense;
  readonly psychGroups?: readonly string[];
  /** Il exige de toucher quelqu'un, quel que soit son `contexte`. VDM 55 l.19 */
  readonly auToucher?: true;
  /** L'attaque que ce Test porte : sa portée, `auLoin` à Portée Longue ou Extrême, et celui qu'elle vise. VDM 45 l.208 ; LDB 11 l.81 */
  readonly attaque?: { readonly mode: 'melee' | 'distance'; readonly contre: string; readonly visee?: HitLocation; readonly auLoin?: true };
  /** L'arme que le Test emploie, à l'attaque ou à la Parade. LDB 10 l.477 ; AA 86 l.23 ; LRCC 21 l.39 */
  readonly arme?: Weapon;
  /** Un Test étendu. LDB 12 l.172 */
  readonly etendu?: true;
  /** Il se relance sans dépense : ce qu'il vise l'offre (`relanceContre`), ou son porteur la garde (`relanceTenueDe`). HEPG 42 l.65 ;
   *  TT 11 l.96 */
  readonly relanceOfferte?: RelanceOfferte }

/** Une relance sans dépense : après un échec ou une réussite seulement, les deux sans `apres` ; `tenue`, son résultat ne se
 *  relance plus. TT 11 l.96, l.100, l.104 */
export interface RelanceOfferte { readonly apres?: 'echec' | 'reussite'; readonly tenue?: true }

/** Les modificateurs négatifs d'un jet, chacun négatif ou nul : ceux de sa valeur et de son DR que sa cible porte, et les
 *  DR comptés après son dé (`drCompte`) ; `valeur` absente quand la ligne ne nomme pas ses modificateurs de valeur,
 *  `difficulte`, ce que sa Difficulté ôte à la valeur. CRB 021 l.652 ; CRB 024 l.58-63 */
export interface MalusDuJet { readonly valeur?: number; readonly difficulte?: number; readonly dr: number; readonly apresLeDe?: number }

/** Le contexte d'un jet de Test : ce que la situation dit de lui. */
export type ContexteDuJet = Pick<JetDeTest, 'contexte' | 'psych' | 'domaine' | 'chaosMagic' | 'menace' | 'vsGroups' | 'vsStatus' | 'competenceAdverse' | 'autrePartie' | 'etat' | 'enDefense' | 'relanceOfferte' | 'sense' | 'psychGroups' | 'arme' | 'attaque' | 'etendu' | 'auToucher'>;

/** Le contexte, le Trait Psychologique résisté, le Domaine du lancement, la menace, les Groupes et le Statut visés, la Compétence adverse, l'État à retirer, la défense, l'arme et l'attaque que porte
 *  `p` (étape, rangée, Test de donnée, pending), pour son jet. */
export function contexteDuJet(p: ContexteDuJet): ContexteDuJet {
  return { ...(p.contexte ? { contexte: p.contexte } : {}), ...(p.autrePartie ? { autrePartie: p.autrePartie } : {}), ...(p.psych ? { psych: p.psych } : {}), ...(p.domaine ? { domaine: p.domaine } : {}), ...(p.chaosMagic ? { chaosMagic: p.chaosMagic } : {}), ...(p.menace ? { menace: p.menace } : {}), ...(p.vsGroups?.length ? { vsGroups: p.vsGroups } : {}), ...(p.vsStatus ? { vsStatus: p.vsStatus } : {}), ...(p.competenceAdverse ? { competenceAdverse: p.competenceAdverse } : {}), ...(p.etat ? { etat: p.etat } : {}), ...(p.relanceOfferte ? { relanceOfferte: p.relanceOfferte } : {}), ...(p.enDefense ? { enDefense: true } : {}),
    ...(p.sense ? { sense: p.sense } : {}), ...(p.psychGroups?.length ? { psychGroups: p.psychGroups } : {}), ...(p.arme ? { arme: p.arme } : {}), ...(p.attaque ? { attaque: p.attaque } : {}), ...(p.etendu ? { etendu: true } : {}), ...(p.auToucher ? { auToucher: true } : {}) };
}

/** Les contextes PLUS LARGES qui incluent un contexte (ACE 93 l.60-62 ; 2026-11-03 ; MDG 41 l.89, l.101 ; DPG 19 l.103 ; DPG 26 l.33 ; VDM 69 l.237 ; VDM 27 l.177). */
const CONTEXTES_INCLUANTS: Partial<Record<ContexteDeTest, readonly ContexteDeTest[]>> = { aLOuie: ['oppose'], amateurDeTheatre: ['amateurDArt'], apaiserLEquipage: ['equipage'], incantationBlessante: ['incantation', 'blesser'], poison: ['etat'], enFlammes: ['etat'], empetre: ['etat'], influence: ['oppose'], jeuDEsprit: ['oppose'], jeuDeCartes: ['jeuDEsprit', 'oppose'], marcheForcee: ['etat'], fuite: ['poursuite'], assommer: ['oppose'], etatBrise: ['etat', 'tenirSaPlace'], toxineSoporifique: ['toxineAmbiante', 'endormissement'] };

/** Le contexte `vise` par une source (`testMod`, Talent, jeton) est-il celui du Test `q` ? Un Test d'un autre contexte vise
 *  aussi le toucher quand il l'exige (`auToucher`, VDM 55 l.19), la Psychologie quand il résiste à un Trait Psychologique (LDB 21 l.9), et l'État quand l'échec en pose un
 *  (`failCondition`) ; une attaque est destinée à blesser. LDB 16 l.86 ; LDB 21 l.54 ; LDB 19 l.163 */
export function contexteTenu(vise: ContexteDeTest, q: Pick<JetDeTest, 'contexte' | 'psych' | 'auToucher'> & { readonly attaque?: unknown }, cat: Catalogue): boolean {
  if (vise === q.contexte || (vise === 'auToucher' && q.auToucher) || (vise === 'blesser' && q.attaque !== undefined) || (q.contexte !== undefined && CONTEXTES_INCLUANTS[q.contexte]?.includes(vise))) return true;
  if (vise === 'psych' && q.contexte !== undefined && q.psych !== undefined) return true;
  return vise === 'etat' && q.psych !== undefined && entreeDe('psychologies', q.psych, cat)?.failCondition !== undefined;
}

/** Comment l'issue d'un jet est née : relancée (Chance, Pacte), ou forcée (Résilience, Résistance). */
export interface OrigineDuJet { readonly relance?: true; readonly forcee?: true }
/** L'origine que porte le jet `r`, sous sa forme rangée comprise. */
export const origineDuTest = (r: OrigineDuJet): OrigineDuJet => ({ ...(r.relance ? { relance: true } : {}), ...(r.forcee ? { forcee: true } : {}) });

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

let forceSansDe = false;

/** Joue `fn` comme le forçage d'un Test qu'aucun dé n'a jugé, au patron de `relancer` : la réussite forcée y est le jet neuf
 *  de son porteur (`ModulateurDesJets`, origine `forcee`). LDB 17 l.68 ; VDM 33 l.203, l.254 */
export function forcerSansDe<T>(fn: () => T): T {
  const avant = forceSansDe;
  forceSansDe = true;
  try { return fn(); } finally { forceSansDe = avant; }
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

let deImpose: { readonly porteur: string; readonly de: number } | undefined;

/** Joue `fn` avec le dé `de` imposé à chaque jet NEUF de `porteur` (`jeterLeDe`), et à nul autre, au patron
 *  d'`avecLaSourceDuPorteur`. DPG 34 l.219, l.437 */
export function avecLeDeImpose<T>(porteur: string, de: number, fn: () => T): T {
  const avant = deImpose;
  deImpose = { porteur, de };
  try { return fn(); } finally { deImpose = avant; }
}

function observer(jet: JetDeTest, r: TestResult): TestResult {
  const rendu = enRelance ? { ...r, relance: true as const } : r;
  observateur?.(jet, rendu, origineDuTest(rendu));
  return rendu;
}

/** Ce que les sources d'Avantage et de Désavantage du porteur font d'un jet NEUF (CRB 024 l.50-54) : le dé retenu, les
 *  DR ajoutés, la cible que ses sources ont changée (`cible`), ou sa réussite d'office au DR `reussite.sl`, qui `emporte`
 *  un Test opposé (CRB 021 l.514) ou s'y compare au DR (LDB 85 l.142 ; LDB 12 l.160), `undefined` quand rien ne change. Le moteur ne connaît pas l'état (règle 3 d'AGENTS.md) : le noyau le pose
 *  (`brancherLeJeu`). Absent ⇒ aucune modulation. */
export type ModulateurDesJets = (jet: JetDeTest, roll: number, cible: Cible, origine: OrigineDuJet) => { roll: number; dr: number; solde: number; echec?: true; reussite?: { sl: number; emporte: boolean }; cible?: Cible } | undefined;

let modulateur: ModulateurDesJets | undefined;

/** Le dé qui relance aussitôt le Test `jet` d'issue `rendu` : celle qu'un tiers impose à une réussite, ou la relance gratuite
 *  d'un porteur sans siège humain après un échec ; `undefined` sans relance. Le noyau le pose (`brancherLeJeu`). Absent ⇒
 *  aucune. LDB 48 l.195 ; LDB 41 l.64 */
export type RelanceAuDe = (jet: JetDeTest, rendu: TestResult) => number | undefined;

let relanceAuDe: RelanceAuDe | undefined;
let relancesAuDe = 0;

/** Pose la relance au dé et REND la précédente, au patron de `poserLObservateurDesJets`. */
export function poserLaRelanceAuDe(fn: RelanceAuDe | undefined): RelanceAuDe | undefined {
  const precedente = relanceAuDe;
  relanceAuDe = fn;
  return precedente;
}

/** Joue `fn` et dit si une relance y a été jouée au dé (`RelanceAuDe`). LDB 12 l.40 */
export function suivreLaRelanceAuDe<T>(fn: () => T): { valeur: T; relance: boolean } {
  const avant = relancesAuDe;
  const valeur = fn();
  return { valeur, relance: relancesAuDe > avant };
}

/** Le jet neuf `rendu` de `jet`, ou ce qu'en fait sa relance au dé (`RelanceAuDe`), `rejouer` le jugeant au dé neuf, contre la même cible ; un
 *  Test relancé ne se relance pas. LDB 12 l.40 ; LDB 48 l.195 */
function sousLaRelanceAuDe(jet: JetDeTest, rendu: TestResult, rejouer: (de: number, meme: Cible) => TestResult): TestResult {
  const de = enRelance ? undefined : relanceAuDe?.(jet, rendu);
  if (de === undefined) return rendu;
  relancesAuDe += 1;
  return relancer(() => rejouer(de, cibleDe(rendu)));
}

/** Pose le modulateur et REND le précédent, au patron de `poserLObservateurDesJets`. */
export function poserLeModulateurDesJets(fn: ModulateurDesJets | undefined): ModulateurDesJets | undefined {
  const precedent = modulateur;
  modulateur = fn;
  return precedent;
}

/** Les DR que le porteur d'un jet ajoute à sa cible, une fois, à la naissance de son issue : à toute issue (`toute`), à la
 *  seule réussite (`reussite`), et le plafond de DR qu'il y pose (`plafondDR`). Lue par `jeterLeDe`, `reussiteForcee` et
 *  `evaluerLeDeChoisi`, sans effet. Le noyau la pose (`brancherLeJeu`). Absente ⇒ aucune part. LDB 10 l.19 ; MDG 82 l.17 ;
 *  LDB 40 l.57 ; `deuxJets` : le Test se jette deux fois (`jeterLeD100`), VDM 45 l.187 */
export type LectureDuPorteur = (jet: JetDeTest, cible: Cible) => { toute: number; reussite: number; plafondDR?: number; deuxJets?: true };

let lecture: LectureDuPorteur | undefined;

/** Pose la lecture et REND la précédente, au patron de `poserLeModulateurDesJets`. */
export function poserLaLectureDuPorteur(fn: LectureDuPorteur | undefined): LectureDuPorteur | undefined {
  const precedente = lecture;
  lecture = fn;
  return precedente;
}

/** La `cible` de `jet` sous les deux parts de son porteur (`LectureDuPorteur`), et celle de toute issue, à ranger. */
function sousLesPartsDuPorteur(jet: JetDeTest, cible: Cible): { cible: Cible; range: Pick<TestResult, 'drDeSequelle'> } {
  const p = lecture?.(jet, cible);
  if (!p) return { cible, range: {} };
  const sous = p.plafondDR === undefined ? cible : avecPlafond(cible, p.plafondDR);
  if (!p.toute && !p.reussite) return { cible: sous, range: {} };
  return {
    cible: fabriquerCible({ ...sous, dr: cible.dr + p.toute, reussite: cible.reussite + p.reussite }),
    range: p.toute ? { drDeSequelle: enDR(p.toute) } : {},
  };
}

/** Le dé `tire` jeté pour `jet` contre `cibleDuJet` : l'issue d'un jet NEUF, le dé imposé (`avecLeDeImpose`) tenant
 *  lieu de dé, que rien n'inverse, modulée par l'Avantage et le Désavantage du porteur (`ModulateurDesJets`), la source de
 *  sa portée comprise (`avecLaSourceDuPorteur`), dont le DR entre dans la cible avant l'évaluation, avec les parts du
 *  porteur (`LectureDuPorteur`), que l'observateur reçoit ; le dé naturel et le solde pris y restent (`deNaturel`,
 *  `soldeDAvantage`). Un dé déjà posé se relit par `evaluateTest`, qui n'observe rien. CRB 024 l.50-54 */
export function jeterLeDe(
  jet: JetDeTest, tire: De, cible: Cible, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const impose = deImpose && jet.porteur === deImpose.porteur ? deImpose.de : undefined;
  const de: DeJete = impose === undefined ? deTombe(tire, jet, cible) : { roll: impose };
  const rendu = jugerLeDe(jet, de.roll, cible, base, policy, cat, impose !== undefined);
  return sousLaRelanceAuDe(jet, de.ecarte !== undefined ? { ...rendu, deEcarte: de.ecarte } : rendu, (relance, meme) => jugerLeDe(jet, relance, meme, base, policy, cat));
}

/** La `cible` de `jet` avec les sources de la portée de son porteur (`avecLaSourceDuPorteur`). */
const sousLesSourcesDuPorteur = (jet: JetDeTest, cible: Cible): Cible =>
  sourcesDuPorteur.filter((p) => p.porteur === jet.porteur).reduce((c, { source }) => {
    const s = typeof source === 'function' ? source(jet, c) : source;
    return s ? avecSource(c, s) : c;
  }, cible);

/** Le dé `roll` de `jeterLeDe`, avant sa relance au dé. */
function jugerLeDe(
  jet: JetDeTest, roll: number, cibleDuJet: Cible, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), impose = false,
): TestResult {
  const cible = sousLesSourcesDuPorteur(jet, cibleDuJet);
  const module = modulateur?.(jet, roll, cible, enRelance ? { relance: true } : {});
  const m = module && impose ? { ...module, roll } : module;
  const prise = { ...(m && m.roll !== roll ? { deNaturel: roll } : {}), ...(m?.solde ? { soldeDAvantage: m.solde } : {}) };
  if (m?.reussite) return observer(jet, { ...reussiteForcee(jet, 1, m.cible ?? cible, { impose: m.reussite.sl }, base, policy, cat), sansDe: true, ...(m.reussite.emporte ? { dOffice: true as const } : {}) });
  const { cible: c, range } = sousLesPartsDuPorteur(jet, m?.cible ?? cible);
  // CRB 038 l.284+302. Même la bande de réussite automatique ne rend pas la parole.
  if (m?.echec) {
    const t = evaluateTest(roll, c, base, policy, cat);
    return observer(jet, { ...t, ...range, ...issueAgregee(Math.min(0, t.sl), false), forcee: true, echecImpose: true });
  }
  const r = evaluateTest(m?.roll ?? roll, m?.dr ? fabriquerCible({ ...c, dr: c.dr + m.dr }) : c, base, policy, cat);
  return observer(jet, { ...r, ...(m?.dr ? { drDAvantage: enDR(m.dr) } : {}), ...range, ...prise });
}

/** L'issue du dé `roll` que le joueur choisit pour `jet` contre `cible` : jugé avec les DR des effets du porteur et son
 *  plafond, sans Avantage ni Désavantage, et sans l'observer. LDB 17 l.68 ; CRB 025 l.32 ; CRB 024 l.58-63 */
export function evaluerLeDeChoisi(
  jet: JetDeTest, roll: number, cible: Cible, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  return evaluateTest(roll, sousLesPartsDuPorteur(jet, cible).cible, base, policy, cat);
}

/** Le solde des sources `sources`, Avantage et Désavantage s'annulant source pour source. CRB 024 l.54 */
export const soldeDesSources = (sources: readonly LigneDeSource[]): number =>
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

/** L'issue du d100 `roll` contre `cible` sous le solde net `solde` (`moduleParLeSolde`). CRB 024 l.50-54 */
export function issueSousLeSolde(roll: number, cible: Cible, solde: number, policy: TestPolicy): TestResult {
  const m = moduleParLeSolde(roll, cible, solde, policy);
  return evaluateTest(m.roll, fabriquerCible({ ...cible, dr: cible.dr + m.dr }), undefined, policy);
}

/** L'issue qu'aurait eue le jet posé `t` sans la ligne `ligne` de sa cible : sa valeur ou son DR retirés, ou la source de
 *  Désavantage retirée de la cible et du solde pris, l'Avantage et le Désavantage rejoués sur le dé naturel
 *  (`moduleParLeSolde`), sans relire aucun porteur ; le DR que `t` compte hors de sa cible (`bumpSL` au `4e`) le suit.
 *  Une source d'Avantage ne s'y retire pas : le solde pris ne dit pas si un porteur distrait l'a comptée. Seule porte de
 *  la question « aurait-il réussi sans cette circonstance ? ». LDB 14 l.104, l.114 ; LDB 12 l.119-121 ; CRB 024 l.50-54 ;
 *  CRB 021 l.199 */
export function rejeuSansLaLigne(
  t: JetPose, ligne: Exclude<LigneDeModificateur, LigneDeSource> | (LigneDeSource & { sens: 'desavantage' }), policy: TestPolicy = getTestPolicy(),
): TestResult {
  const rejoue = (cible: Cible, solde: number): TestResult => issueSousLeSolde(t.deNaturel ?? t.roll, cible, solde, policy);
  const avec = fabriquerCible({ ...cibleDe({ ...t, drDeSequelle: undefined }), reussite: t.drDeReussite });
  const solde = t.soldeDAvantage ?? 0;
  if (!('sens' in ligne) && porteSansMalus(t) && montantDe(ligne) < 0) return rejoue(avec, solde);
  const retiree = 'sens' in ligne && avec.sources.some((s) => s.cause === ligne.cause);
  const sans = 'sens' in ligne ? fabriquerCible({ ...avec, sources: avec.sources.filter((s) => s.cause !== ligne.cause) })
    : 'dr' in ligne ? fabriquerCible({ ...avec, dr: avec.dr - ligne.dr })
      : avecModificateur(avec, -ligne.value);
  const r = rejoue(sans, retiree ? solde + 1 : solde);
  const horsCible = t.sl - rejoue(avec, solde).sl;
  return horsCible ? bumpSL(r, horsCible, policy) : r;
}

/** Le dé naturel du jet posé `t` relu contre `cible`, à la valeur nue `base` : l'Avantage et le Désavantage des sources de
 *  la cible y rejouent (`moduleParLeSolde`), sans porteur relu ni jet observé. CRB 024 l.50-54 */
export function relireContre(t: JetPose, cible: Cible, base: number, cat: Catalogue): TestResult {
  const policy = getTestPolicy(cat);
  const de = t.deNaturel ?? t.roll;
  const solde = soldeDesSources(cible.sources);
  const m = moduleParLeSolde(de, cible, solde, policy);
  return {
    ...evaluateTest(m.roll, fabriquerCible({ ...cible, dr: cible.dr + m.dr }), base, policy, cat),
    ...(m.dr ? { drDAvantage: enDR(m.dr) } : {}), ...(m.roll !== de ? { deNaturel: de } : {}), ...(solde ? { soldeDAvantage: solde } : {}),
  };
}

/** Le d100 gardé d'un Test neuf, et celui qu'il écarte quand il se jette deux fois. VDM 45 l.187 */
export interface DeJete { readonly roll: number; readonly ecarte?: number }

/** Le d100 à juger d'un jet : ce que jette son porteur contre sa cible (`jeterLeD100`). */
export type Jeteur = (jet: JetDeTest, cible: Cible) => number | DeJete;

/** Le d100 d'un jet, tombé, ou que `Jeteur` jette contre sa cible. */
export type De = number | DeJete | Jeteur;

/** Le d100 que `de` porte pour `jet` contre `cible`. */
export const deTombe = (de: De, jet: JetDeTest, cible: Cible): DeJete => {
  const tombe = typeof de === 'function' ? de(jet, cible) : de;
  return typeof tombe === 'number' ? { roll: tombe } : tombe;
};

/** Le d100 à juger pour `jet` contre `cible` : un dé, ou le moins bon de deux quand son porteur le jette deux fois
 *  (`LectureDuPorteur`). LDB 12 l.7-13 ; VDM 45 l.187 */
export function jeterLeD100(jet: JetDeTest, cible: Cible, rng: RNG, cat: Catalogue = catalogueDuProcessus()): DeJete {
  const premier = d100(rng);
  if (!lecture?.(jet, cible).deuxJets) return { roll: premier };
  const second = d100(rng);
  const rang = (r: number): number => rangDeLIssue(evaluateTest(r, cible, undefined, undefined, cat));
  return rang(second) < rang(premier) ? { roll: second, ecarte: premier } : { roll: premier, ecarte: second };
}

/** Le d100 jeté pour `jet` contre `cible` (LDB 12 l.7-13). */
export function jeterLeTest(
  jet: JetDeTest, cible: Cible, rng: RNG, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  return jeterLeDe(jet, jeterLeD100(jet, cible, rng, cat), cible, base, policy, cat);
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
    ? fabriquerCible({ valeur: value + modifier, dr: mod + dr, combat: false, sources: [] })
    : fabriquerCible({ valeur: value + mod + modifier, dr, combat: false, sources: [] });
}

/** `cibleDuTest` d'un Test de Melee ou de Ranged fait en combat : attaque, défense, riposte, et ses modificateurs de DR
 *  `dr`. CRB 036 l.72-74 ; CRB 024 l.58-63 */
export function cibleDuJetDeCombat(value: number, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT, modifier = 0, policy: TestPolicy = getTestPolicy(), dr = 0): Cible {
  const c = cibleDuTest(value, difficulty, modifier, policy);
  return fabriquerCible({ ...c, dr: c.dr + dr, combat: true });
}

/** La `cible` qui porte la source `s`, que la porte des jets compte (`avantageDuTest`), une fois par cause (`cause`), ce
 *  qu'elle lève (`leve`) rendu à sa valeur et à son DR, ce qu'elle apporte (`apport`) à son DR. CRB 024 l.50-54, l.144 ; CRB 037 l.13 ; CRB 021 l.652 ; HEPG 48 l.29 */
export function avecSource(cible: Cible, s: LigneDeSource): Cible {
  return cible.sources.some((x) => x.cause === s.cause) ? cible
    : fabriquerCible({ ...cible, valeur: cible.valeur - (s.leve?.valeur ?? 0), dr: cible.dr - (s.leve?.dr ?? 0) + (s.apport ?? 0), sources: [...cible.sources, s] });
}

/** La `cible` dont une réussite ne dépasse pas `plafondDR`. LDB 40 l.57 ; CRB 065 l.44 */
export function avecPlafond(cible: Cible, plafondDR: number): Cible {
  return fabriquerCible({ ...cible, plafondDR: Math.min(plafondDR, cible.plafondDR ?? plafondDR) });
}

/** La cible ou le jet `t` se joue sans modificateur négatif. CRB 021 l.652 */
const porteSansMalus = (t: { readonly sources?: readonly LigneDeSource[] }): boolean => !!t.sources?.some((s) => s.sens === 'sansMalus');

/** Ce que le modificateur de DR `dr` ajoute au jet ou à la cible `t` : rien quand il est négatif et que `t` se joue sans
 *  modificateur négatif. CRB 021 l.652 */
export const drCompte = (t: { readonly sources?: readonly LigneDeSource[] }, dr: number): number => (dr < 0 && porteSansMalus(t) ? 0 : dr);

/** La somme des modificateurs de DR `mods` que compte le jet `t` (`drCompte`), le pendant de `sommeDesModificateursDR`. */
export const sommeDesDRComptes = (t: { readonly sources?: readonly LigneDeSource[] }, mods: readonly LigneDeDR[] | undefined): number =>
  mods?.reduce((somme, mod) => somme + drCompte(t, mod.dr), 0) ?? 0;
/** Le DR `sl` d'une issue de verdict `success`, sous le plafond de sa cible. */
const sousLePlafond = (success: boolean, sl: number, plafondDR: number | undefined): number =>
  (success && plafondDR !== undefined ? Math.min(plafondDR, sl) : sl);

/** L'issue `success`, `sl` telle que les sources de `cible` la changent (`issueDuTest`), au dé inchangé : sous un plancher,
 *  un échec réussit à ce DR et une réussite ne descend pas dessous ; un palier se gagne, jamais ne se perd.
 *  Un échec d'office (`rate`) rate toujours. LDB 43 l.162 ; VDM 57 l.125 ; DSLF 019 l.53 ; VDM 78 l.35 */
function sousLesIssues(success: boolean, sl: number, cible: Cible, paliers: SeuilsDesPaliers): { success: boolean; sl: number } {
  const seuils: Record<SLTier, number> = { minime: 0, ...paliers };
  return cible.sources.reduce((r, { issue }) => {
    if (!issue) return r;
    if (issue.rate && issue.echec) return { success: false, sl: Math.min(r.sl, -seuils[issue.echec]) };
    if (!r.success) return issue.plancher !== undefined ? { success: true, sl: issue.plancher } : issue.echec ? { ...r, sl: Math.min(r.sl, -seuils[issue.echec]) } : r;
    return { ...r, sl: Math.max(r.sl, issue.plancher ?? r.sl, issue.reussite ? seuils[issue.reussite] : r.sl) };
  }, { success, sl });
}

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

/** L'issue `a` vaut-elle mieux que `b` : la réussite d'abord, puis le DR ? */
export const meilleureIssue = (a: { success: boolean; sl: number }, b: { success: boolean; sl: number }): boolean => (a.success === b.success ? a.sl > b.sl : a.success);

/** Le DR `sl` d'un dé `r` réussi contre `cible`, modificateurs de DR compris : relevé au chiffre des unités quand la
 *  cible en porte la source (`unites`). Seul lieu qui les convertit. CRB 021 l.680 */
const avecLesUnites = (r: number, sl: number, cible: Cible): number =>
  (cible.sources.some((s) => s.sens === 'unites') ? Math.max(sl, (r % 10) + cible.dr) : sl);

/** Évalue un jet déjà obtenu contre une cible (utile pour rejouer un jet ; `cibleBrute` d'un jet posé) : le
 *  constructeur BORNE sa valeur lui-même (`clampTarget`) et MESURE l'écrêtage (`clamped`) — aucun appelant ne borne ni
 *  ne relaie ; ses modificateurs de DR s'ajoutent au DR sans toucher le verdict (LDB 12 l.119-121), sa part de réussite à
 *  la seule réussite (LDB 10 l.19).
 *  `base` = valeur NUE testée (avant Difficulté/modificateurs) : un site qui la connaît la fait voyager
 *  jusqu'au départage d'un Test opposé (LDB 12 l.160). */
export function evaluateTest(
  r: number, cible: Cible, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const p = policy ?? getTestPolicy(cat);
  const mesure = clampTarget(cible, p, cat);
  const { target } = mesure;
  if (p.verdict === 'dr') {
    const du = issueAuCoeur5e(r, target, cible, p);
    const { success, sl } = sousLesIssues(du.success, du.sl, cible, p.paliers);
    return { roll: r, success: enVerdict(success), sl: enDR(sousLePlafond(success, sl, cible.plafondDR)), isDouble: isDoubleRoll(r), ...(base != null ? { base } : {}), ...mesure };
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
  const total = sl + cible.dr;
  const issue = sousLesIssues(success, success ? avecLesUnites(r, total, cible) + cible.reussite : total, cible, p.paliers);
  return { roll: r, success: enVerdict(issue.success), sl: enDR(sousLePlafond(issue.success, issue.sl, cible.plafondDR)), isDouble: isDoubleRoll(r), ...(base != null ? { base } : {}), ...mesure };
}

/** L'issue du dé `r` contre la valeur bornée `target` et les modificateurs de DR de `cible`, au `5e` : `−0` est
 *  `{ success: false, sl: 0 }`. CRB 024 l.14, l.24-27, l.39, l.43-48, l.58-63, l.91-93 ; CRB 036 l.72-74 ; CRB 021 l.680 */
function issueAuCoeur5e(r: number, target: number, cible: Cible, policy: TestPolicy): { success: boolean; sl: number } {
  const sl = tens(target) - tens(r) + cible.dr;
  let success = sl > 0 || (sl === 0 && r <= target);
  let issue = sl;
  if (r <= policy.autoSuccessMax && !success) { success = true; issue = 0; }
  else if (r >= policy.autoFailMin && success) { success = false; issue = 0; }
  if (success) issue = avecLesUnites(r, issue, cible) + cible.reussite;
  if (cible.combat || !isDoubleRoll(r)) return { success, sl: issue };
  return { success, sl: success ? Math.max(policy.paliers.stupefiant, issue) : Math.min(-policy.paliers.stupefiant, issue) };
}

/** Ce qu'un jet neuf reçoit de son porteur, hors de sa cible : le solde net de ses sources d'Avantage et de Désavantage,
 *  ses modificateurs de DR, ceux d'une seule réussite, et le Test jeté deux fois. CRB 024 l.50-54 ; LDB 10 l.19 ; VDM 45 l.187 */
export interface ModulationDuJet extends Readonly<Pick<ReturnType<LectureDuPorteur>, 'deuxJets'>> { readonly solde: number; readonly dr: number; readonly reussite?: number; readonly office?: number }

/** L'issue du dé `roll` contre `cible`, modulé comme `jeterLeDe` le module (`moduleParLeSolde`), sans porteur ni
 *  observateur : l'atome des probabilités et des espérances. CRB 024 l.50-63 */
export function issueModulee(
  roll: number, cible: Cible, modulation: ModulationDuJet, base: number | undefined, policy: TestPolicy, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const { dr, reussite = 0, office } = modulation;
  if (office !== undefined) return reussiteForcee({ porteur: null, teste: { puissance: true } }, 1, fabriquerCible({ ...cible, reussite: cible.reussite + dr + reussite }), { impose: office }, base, policy, cat);
  const m = moduleParLeSolde(roll, cible, modulation.solde, policy);
  return evaluateTest(m.roll, fabriquerCible({ ...cible, dr: cible.dr + m.dr + dr, reussite: cible.reussite + reussite }), base, policy, cat);
}

/** Le nombre de paires de dés, sur dix mille, qui gardent chacun des cent dés d'un Test contre `cible` : cent chacun, ou,
 *  jeté deux fois (`jeterLeD100`), celles où il est le meilleur. LDB 12 l.28 ; VDM 45 l.187 */
function pairesDesCentDes(cible: Cible, deuxJets: ModulationDuJet['deuxJets'], policy: TestPolicy, cat: Catalogue): number[] {
  const des = Array.from({ length: 100 }, (_, i) => i + 1);
  if (!deuxJets) return des.map(() => 100);
  const rangs = des.map((r) => rangDeLIssue(evaluateTest(r, cible, undefined, policy, cat)));
  return rangs.map((rang) => rangs.reduce((n, x) => n + (x >= rang ? 1 : 0) + (x > rang ? 1 : 0), 0));
}

/** La probabilité de réussir un Test de cible `cible` (avant bornage) au DR exigé `requis` (`auDRRequis`) : la part des
 *  cent jets que `evaluateTest` réussit, bandes automatiques comprises (LDB 12 l.28), chacun modulé (`issueModulee`) par
 *  la modulation reçue, ou par les seules sources de la cible, et pesé par le nombre de paires qui le gardent quand le
 *  Test se jette deux fois (`jeterLeD100`). CRB 024 l.50-54 ; VDM 45 l.187 */
export function probabiliteDeReussite(
  cible: Cible, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  { solde = soldeDesSources(cible.sources), dr = 0, deuxJets, office }: Partial<ModulationDuJet> = {}, requis = 0,
): number {
  const p = policy ?? getTestPolicy(cat);
  return pairesDesCentDes(cible, deuxJets, p, cat)
    .reduce((somme, paires, i) => (auDRRequis(issueModulee(i + 1, cible, { solde, dr, office }, undefined, p, cat), requis) ? somme + paires : somme), 0) / 10000;
}

/** Une issue qu'un jet peut rendre, et le nombre de paires de dés, sur dix mille, qui la rendent. */
export interface IssuePesee { readonly jet: TestResult; readonly paires: number }

const memoDesIssues = memoParIdentite((_cat: Catalogue) => new Map<string, readonly IssuePesee[]>());

/** Les issues des cent dés contre `cible` à la valeur nue `base`, chacun modulé (`issueModulee`) et pesé comme
 *  `probabiliteDeReussite`, comptées une fois par jet. CRB 024 l.50-63 ; VDM 45 l.187 */
export function issuesPesees(cible: Cible, modulation: ModulationDuJet, base: number | undefined, cat: Catalogue): readonly IssuePesee[] {
  const policy = getTestPolicy(cat);
  const memo = memoDesIssues(cat);
  const cle = JSON.stringify([cible, modulation, base, policy]);
  const issues = memo.get(cle) ?? pairesDesCentDes(cible, modulation.deuxJets, policy, cat).map((paires, i) => ({ jet: issueModulee(i + 1, cible, modulation, base, policy, cat), paires }));
  memo.set(cle, issues);
  return issues;
}

/** Les issues du jet posé `t` rejeté sur sa cible (`cibleDe`), ce que son porteur y avait mis compris. LDB 12 l.40 */
export const issuesDuRejet = (t: TestResult, cat: Catalogue): readonly IssuePesee[] =>
  issuesPesees(cibleDe(t), { solde: t.soldeDAvantage ?? 0, dr: t.drDeSequelle ?? 0, reussite: t.drDeReussite ?? 0, ...(t.deEcarte === undefined ? {} : { deuxJets: true as const }) }, t.base, cat);

/** L'issue du jet posé `jet`, seule à pouvoir tomber. */
export const issueTombee = (jet: TestResult): readonly IssuePesee[] => [{ jet, paires: 10000 }];

/** Les `issues` d'un même jet, celles qu'un Test opposé ne distingue pas comptées ensemble. LDB 12 l.160 ; CRB 024 l.81-83 */
export function issuesDistinctes<T extends IssuePesee>(issues: readonly T[]): readonly T[] {
  const parIssue = new Map<string, T>();
  for (const issue of issues) {
    const { jet, paires } = issue;
    const cle = [jet.sl, jet.success, jet.forcee, jet.echecImpose, jet.sansDe, jet.dOffice].join('|');
    parIssue.set(cle, { ...issue, paires: paires + (parIssue.get(cle)?.paires ?? 0) });
  }
  return [...parIssue.values()];
}

/** La part (0 à 1) des dés de `a` et de `b` dont `juge` retient la paire. */
export const partDesPaires = <A extends { readonly paires: number }, B extends { readonly paires: number }>(a: readonly A[], b: readonly B[], juge: (a: A, b: B) => boolean): number =>
  a.reduce((n, x) => n + x.paires * b.reduce((k, y) => k + (juge(x, y) ? y.paires : 0), 0), 0) / 1e8;

/** Le DR moyen des cent dés contre `cible`, chacun modulé (`issueModulee`) et pesé comme `probabiliteDeReussite` : ce que
 *  vaut un Test opposé, que le DR décide. LDB 12 l.160 ; CRB 024 l.50-63 */
export function drMoyen(cible: Cible, modulation: ModulationDuJet, cat: Catalogue): number {
  const policy = getTestPolicy(cat);
  return pairesDesCentDes(cible, modulation.deuxJets, policy, cat).reduce((somme, paires, i) => somme + paires * issueModulee(i + 1, cible, modulation, undefined, policy, cat).sl, 0) / 10000;
}

/** Le jet de chacun des cent dés contre `cible`. LDB 12 l.28 */
export function jetsDesCentDes(cible: Cible, cat: Catalogue = catalogueDuProcessus()): TestResult[] {
  const policy = getTestPolicy(cat);
  return Array.from({ length: 100 }, (_, i) => evaluateTest(i + 1, cible, undefined, policy, cat));
}

/** Le DR de chacun des cent dés contre `cible` (avant bornage). LDB 12 l.28 */
export const drDesCentDes = (cible: Cible, cat: Catalogue = catalogueDuProcessus()): number[] => jetsDesCentDes(cible, cat).map(({ sl }) => sl);

/** La `Cible` que mesure `t`, ses modificateurs de DR au total `dr`. */
const cibleMesureeAu = (t: CibleMesuree, dr: number, reussite?: number): Cible => fabriquerCible({
  valeur: t.target - (t.clamped ?? 0), dr, reussite, combat: t.combat === true, sources: t.sources ?? [], ...(t.plafondDR !== undefined ? { plafondDR: t.plafondDR } : {}),
});

/** Le plus haut dé qui réussit contre la cible mesurée `m` : sa valeur bornée, ou, au cœur où le DR final fait le verdict,
 *  celui que ses modificateurs de DR permettent encore. CRB 024 l.24-27, l.58-63, l.91-93 */
export function seuilDeReussite(m: { target: number; drComptes?: number }, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const p = policy ?? getTestPolicy(cat);
  if (p.verdict !== 'dr' || !m.drComptes) return m.target;
  const cible = fabriquerCible({ valeur: m.target, dr: m.drComptes, combat: false, sources: [] });
  let r = 100;
  while (r > 1 && !issueAuCoeur5e(r, m.target, cible, p).success) r--;
  return r;
}

/** Le plus haut dé qui réussit contre `cible` (avant bornage), modulé comme `probabiliteDeReussite` (`modulation`). CRB 024 l.50-54 */
export function seuilModule(cible: Cible, modulation: ModulationDuJet, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (modulation.office !== undefined) return 100;
  const p = policy ?? getTestPolicy(cat);
  const { dr } = moduleParLeSolde(100, cible, modulation.solde, p);
  return seuilDeReussite({ target: clampTarget(cible, p, cat).target, drComptes: cible.dr + dr + modulation.dr }, p, cat);
}

/** La `Cible` d'un jet POSÉ, telle que son constructeur l'a mesurée (`evaluateTest`, `forcedTR`), modificateurs de DR
 *  et part de réussite compris : son dé s'y réévalue à l'identique. Un jet EN ATTENTE se lit par `cibleDe`. CRB 024 l.58-63 */
export function cibleBrute(t: Pick<JetPose, 'roll'> & CibleMesuree): Cible {
  return cibleMesureeAu(t, t.drComptes ?? 0, t.drDeReussite);
}

/** La `Cible` d'un jet EN ATTENTE, rangée à son ouverture par `clampTarget` (valeur bornée, écrêtage, modificateurs de
 *  DR, combat) : le dé qui tombe s'évalue contre elle, sans l'Avantage ni les parts du porteur qu'un jet déjà rangé y a
 *  comptés (`drDAvantage`, `drDeSequelle`, `drDeReussite`), que le porteur redonne au jet neuf. CRB 024 l.54 */
export function cibleDe(p: CibleMesuree): Cible {
  return cibleMesureeAu(p, (p.drComptes ?? 0) - (p.drDAvantage ?? 0) - (p.drDeSequelle ?? 0));
}

/** Cible d'un jet telle que son constructeur l'a MESURÉE : la cible bornée, son écrêtage et ses composantes (DR comptés,
 *  combat, issue forcée) voyagent ENSEMBLE dans toute forme RANGÉE d'un jet — aucun stockage ne garde l'une sans
 *  l'autre. */
export type CibleMesuree = Pick<TestResult, 'target' | 'clamped' | 'drComptes' | 'drDAvantage' | 'drDeSequelle' | 'drDeReussite' | 'echecImpose' | 'deNaturel' | 'deEcarte' | 'soldeDAvantage' | 'combat' | 'sources' | 'plafondDR' | 'forcee' | 'relance' | 'secondeLecture' | 'sansDe'>;
/** Projection UNIQUE de la cible mesurée d'un jet vers une forme rangée ou affichée ; ses composantes absentes à 0. */
export function cibleMesuree(t: CibleMesuree): CibleMesuree {
  return {
    target: t.target,
    ...(t.clamped ? { clamped: t.clamped } : {}),
    ...(t.drComptes ? { drComptes: t.drComptes } : {}),
    ...(t.drDeSequelle ? { drDeSequelle: t.drDeSequelle } : {}),
    ...(t.drDeReussite ? { drDeReussite: t.drDeReussite } : {}),
    ...(t.echecImpose ? { echecImpose: true as const } : {}),
    ...(t.drDAvantage ? { drDAvantage: t.drDAvantage } : {}),
    ...(t.deNaturel ? { deNaturel: t.deNaturel } : {}),
    ...(t.deEcarte ? { deEcarte: t.deEcarte } : {}),
    ...(t.soldeDAvantage ? { soldeDAvantage: t.soldeDAvantage } : {}),
    ...(t.combat ? { combat: true as const } : {}),
    ...(t.sources?.length ? { sources: t.sources } : {}),
    ...(t.plafondDR !== undefined ? { plafondDR: t.plafondDR } : {}),
    ...origineDuTest(t),
    ...(t.sansDe ? { sansDe: true as const } : {}),
    ...(t.secondeLecture ? { secondeLecture: t.secondeLecture } : {}),
  };
}

const COMPOSANTES_MESUREES: readonly string[] = Object.keys({
  target: true, clamped: true, drComptes: true, drDAvantage: true, drDeSequelle: true, drDeReussite: true, echecImpose: true, deNaturel: true, deEcarte: true, soldeDAvantage: true, combat: true, sources: true, plafondDR: true, forcee: true, relance: true, secondeLecture: true, sansDe: true,
} satisfies Record<keyof CibleMesuree, true>);
/** `porteur` sans la cible mesurée du jet qu'il range : le jet qui le remplace n'en garde aucune composante. */
export const sansCibleMesuree = <T extends object>(porteur: T): Omit<T, keyof CibleMesuree> =>
  Object.fromEntries(Object.entries(porteur).filter(([k]) => !COMPOSANTES_MESUREES.includes(k))) as Omit<T, keyof CibleMesuree>;

/** Forme RANGÉE d'un jet (`{ roll, target, sl, success }` + l'écrêtage de sa cible) : `cibleBrute`
 *  d'un jet rangé rend la cible du constructeur. */
export type JetPose = Pick<TestResult, 'roll' | 'sl' | 'success'> & CibleMesuree;
/** Projection UNIQUE d'un `TestResult` vers sa forme rangée (`JetPose`). */
export function jetPose(t: JetPose): JetPose {
  return { roll: t.roll, sl: t.sl, success: t.success, ...cibleMesuree(t) };
}

/** L'issue d'un dé lu en SEUIL PUR (`dé ≤ nombre visé`, DR nul, aucune bande) : un pourcentage tel que le RAW l'écrit,
 *  pas un Test (#1426). */
export function lireLeSeuil(roll: number, target: number): Pick<TestResult, 'sl' | 'success'> {
  return { sl: enDR(0), success: enVerdict(roll <= target) };
}

/** L'issue d'un Test de groupe composée des DR de ses jets (Test d'équipage, MDG 72 l.15) : le total `sl` et le verdict
 *  `success` que la règle du groupe en tire, ou le +0 DR d'un Sort lancé sans Test (ADE II 21 l.457). Seule porte d'une issue qui ne sort pas d'un dé contre une cible. */
export function issueAgregee(sl: number, success: boolean): Pick<TestResult, 'sl' | 'success'> {
  return { sl: enDR(sl), success: enVerdict(success) };
}

/** La `cible` décalée de `modifier` sur sa valeur, de `dr` sur son DR : ce qu'elle aurait été sans (ou avec) un modificateur. */
export function avecModificateur(cible: Cible, modifier: number, dr = 0): Cible {
  return fabriquerCible({ ...cible, valeur: cible.valeur + modifier, dr: cible.dr + dr });
}

/** La `cible` et `dr` modificateurs de DR de plus. CRB 024 l.58-63 */
export function avecDR(cible: Cible, dr: number): Cible {
  return fabriquerCible({ ...cible, dr: cible.dr + dr });
}

/** Le verdict NATUREL d'un jet rangé (son dé contre sa cible ; un jet forcé est réussi), quand sa rangée en porte un
 *  autre (la branche d'un Test opposé). LDB 12 l.160 */
export function verdictNaturel(r: Omit<JetPose, 'sl' | 'success'>, policy: TestPolicy = getTestPolicy()): Verdict {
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

/** Le Test combiné NEUF : le d100 `roll` jeté pour chacun de ses deux Tests (`jeterLeDe`, chacun modulé par les DR,
 *  l'Avantage et le Désavantage de son porteur). LDB 12 l.206 ; CRB 024 l.50-63 */
export function jeterLeCombine(
  jet1: JetDeTest, jet2: JetDeTest, roll: number, target1: Cible, target2: Cible, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const lire = (de: number): TestResult => combinerLesTests(jugerLeDe(jet1, de, target1, undefined, policy, cat), jugerLeDe(jet2, de, target2, undefined, policy, cat));
  const rendu = lire(roll);
  return rendu.secondeLecture?.success ? sousLaRelanceAuDe(jet1, rendu, lire) : rendu;
}

/** L'issue `a` d'un Test combiné, qui porte sa seconde lecture `b` du même dé. LDB 12 l.206 */
export const combinerLesTests = (a: TestResult, b: TestResult): TestResult => ({ ...a, secondeLecture: jetPose(b) });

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
 *    `LDB 62 l.233` : « Si vous remportez le Test, votre adversaire gagne un État Sonné » — « vous » = l'opposant) ;
 *  - `true` : le jeteur doit L'EMPORTER, la conséquence est portée par `success` (Piège-lame,
 *    `LDB 62 l.278` : « Si vous l'emportez, votre adversaire laisse tomber la lame »).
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
 *  DR monte sans toucher le verdict ; au `5e`, le jet se ré-évalue depuis ses composantes (`CRB 076 l.91`), part de réussite
 *  comprise s'il réussit alors, garde son `isDouble` posé et un jet forcé reste réussi. */
export function bumpSL<T extends Omit<JetPose, 'success'> & { success?: Verdict; base?: number }>(t: T, by = 1, policy: TestPolicy = getTestPolicy()): T {
  if (policy.verdict !== 'dr') return { ...t, sl: enDR(sousLePlafond(t.success ?? false, t.sl + by, t.plafondDR)) } as T;
  const dr = (t.drComptes ?? 0) + by;
  const composantes = dr ? { drComptes: enDR(dr) } : {};
  const { drComptes: _ancien, ...sansDR } = t;
  const brut = cibleBrute(t);
  const e = evaluateTest(t.roll, fabriquerCible({ ...brut, dr }), t.base, policy);
  const issue = t.echecImpose ? issueAgregee(Math.min(0, e.sl), false)
    : t.forcee ? { sl: enDR(e.success ? e.sl : e.sl + brut.reussite), success: t.success } : { sl: e.sl, success: e.success };
  return { ...sansDR, ...composantes, ...issue } as T;
}

/** `TestResult` d'une réussite FORCÉE (Résilience « Je ne faillirai pas ! » LDB 17 l.68 / Résistance
 *  Menace LDB 10) au dé `roll`, que l'observateur reçoit comme forcée. `dr` : `plancher`, le DR du dé, parts du porteur
 *  comprises (`LectureDuPorteur`), au moins ce plancher ; `impose`, ce DR, puis ces parts. `cible` = la cible AVANT
 *  bornage et sans ces parts, bornée et MESURÉE ici comme dans `evaluateTest` ; `base` = valeur nue, à fournir quand le site la connaît (départage opposé, LDB 12 l.160). */
export function forcedTR(
  jet: JetDeTest, roll: number, cible: Cible, dr: { plancher: number } | { impose: number }, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  if (forceSansDe) modulateur?.(jet, roll, sousLesSourcesDuPorteur(jet, cible), { forcee: true });
  return observer(jet, reussiteForcee(jet, roll, cible, dr, base, policy, cat));
}

/** La réussite forcée de `forcedTR`, sans l'observer : le dé que le joueur choisit sur une réussite déjà forcée
 *  (`imposerLeResultat`) réécrit le jet que la Résilience a acheté (LDB 17 l.68), il n'en jette aucun ; son DR tient sous
 *  le plafond du porteur (`plafondDR`). Au `5e`, ses modificateurs de DR rangés portent l'écart entre son DR et celui de
 *  son dé, qu'une ré-évaluation (`bumpSL`) garde. LDB 40 l.57 */
export function reussiteForcee(
  jet: JetDeTest, roll: number, cible: Cible, dr: { plancher: number } | { impose: number }, base: number | undefined = undefined, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const p = policy ?? getTestPolicy(cat);
  const { cible: c, range } = sousLesPartsDuPorteur(jet, cible);
  const e = evaluateTest(roll, c, base, p, cat);
  const duDe = e.success ? e.sl : e.sl + c.reussite;
  const sl = sousLePlafond(true, 'plancher' in dr ? Math.max(duDe, dr.plancher) : dr.impose + (range.drDeSequelle ?? 0) + c.reussite, c.plafondDR);
  const { drComptes: _dr, ...issue } = e;
  const comptes = c.dr + (p.verdict === 'dr' ? sl - duDe : 0);
  return { ...issue, success: enVerdict(true), sl: enDR(sl), ...(comptes ? { drComptes: enDR(comptes) } : {}), ...range, forcee: true };
}

/** L'issue qu'un porteur décide pour son Test, et le DR qu'elle pose (un échec : 0). */
export interface IssueDecidee { issue: VerdictDuJet; sl: number }

/** Le dé rangé d'un échec décidé : un échec automatique aux deux cœurs, sans double. LDB 12 l.28 ; CRB 024 */
const DE_DE_L_ECHEC_DECIDE = 98;

/** Le Test `jet` dont `decidee` pose l'issue sans jeter de dé, forcé, sous les parts de son porteur
 *  (`LectureDuPorteur`) : une réussite à son DR (`reussiteForcee`), ou un échec, qu'elles ne changent pas en réussite.
 *  La menace n'y compte plus : la Résistance qui décide ne s'ajoute pas au DR qu'elle pose. LDB 10 l.1012-1016 ; CRB 021 l.514 ; HEPG 17 l.21 */
export function deciderLeTest({ menace: _menace, ...jet }: JetDeTest, cible: Cible, { issue, sl }: IssueDecidee, base?: number, cat: Catalogue = catalogueDuProcessus()): TestResult {
  if (issue === 'reussite') return observer(jet, { ...reussiteForcee(jet, 1, cible, { impose: sl }, base, undefined, cat), sansDe: true });
  const p = getTestPolicy(cat);
  const { cible: c, range } = sousLesPartsDuPorteur(jet, cible);
  const { drComptes: _dr, ...e } = evaluateTest(DE_DE_L_ECHEC_DECIDE, c, base, p, cat);
  const dr = Math.min(0, sl + (range.drDeSequelle ?? 0));
  const comptes = c.dr + (p.verdict === 'dr' ? dr - e.sl : 0);
  return observer(jet, { ...e, ...issueAgregee(dr, false), ...(comptes ? { drComptes: enDR(comptes) } : {}), ...range, forcee: true, echecImpose: true });
}

/** `TestResult` RE-HYDRATÉ depuis un détail de jet stocké (RollBreakdown/attackerDetail/étape de
 *  cascade…) : ajoute `isDouble` dérivé du dé. `success` NATUREL préservé (≠ forcedTR qui force
 *  success:true). La valeur NUE est relue à `nue` EN PRIORITÉ (`RollBreakdown.nue`, `LDB 09 l.17`) et
 *  à `base` à défaut — les détails de COMBAT ont un `base` qui est la valeur TESTÉE, reprendre celui-là
 *  rouvrirait le départage mixte que #1153 ferme (`LDB 12 l.160`) ; hors combat les deux coïncident.
 *  Atome PARTAGÉ. */
export function hydrateTR(d: JetPose & { base?: number; nue?: number }, cat: Catalogue = catalogueDuProcessus()): TestResult {
  const nue = d.nue ?? d.base;
  return { roll: d.roll, success: d.success, sl: d.sl, isDouble: isDoubleRoll(d.roll), ...(nue != null ? { base: nue } : {}), ...cibleMesuree(d), ...clampTarget(cibleBrute(d), undefined, cat) };
}

/** Test Soutenu (LDB 12 l.187-200) — BONUS de coopération : chaque soutien octroie +10 au Test, MAIS le
 *  meneur ne peut être soutenu par plus de Personnages que son propre Bonus de Caractéristique de la carac
 *  testée (`cap`, l.198). Primitive PURE et GÉNÉRALE de la coopération : le « plus compétent lance » est
 *  porté par `candidatsDuGroupe` (engine/testDeGroupe) qui appelle ceci. Réutilisée PARTOUT où le groupe
 *  œuvre de concert (Test étendu, Tests de groupe hors combat, Dissipation à plusieurs LDB 46 l.165…). */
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
): Omit<CibleMesuree, 'forcee' | 'drDAvantage' | 'drDeSequelle' | 'echecImpose' | 'deNaturel' | 'deEcarte' | 'soldeDAvantage'> {
  const target = clamp(cible.valeur, policy ?? getTestPolicy(cat));
  return {
    target,
    ...(target !== cible.valeur ? { clamped: target - cible.valeur } : {}),
    ...(cible.dr ? { drComptes: cible.dr } : {}),
    ...(cible.reussite ? { drDeReussite: cible.reussite } : {}),
    ...(cible.combat ? { combat: true as const } : {}),
    ...(cible.sources.length ? { sources: cible.sources } : {}),
    ...(cible.plafondDR !== undefined ? { plafondDR: cible.plafondDR } : {}),
  };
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

/** Le DR où commence le palier `palier` sous les seuils `seuils`. LDB 12 l.104-114 ; CRB 024 l.97-108 */
export const seuilDuPalier = (palier: SLTier, seuils: SeuilsDesPaliers): number => (palier === 'minime' ? 0 : seuils[palier]);

/** Le palier d'un jet de DR `sl` et de d100 `roll` (`null` : une résolution sans dé), sous le catalogue reçu.
 *  LDB 12 l.127 ; CRB 024 l.43-46 */
export function palierDuJet(sl: number, roll: number | null, cat: Catalogue = catalogueDuProcessus()): SLTier {
  return roll !== null && regleActive('test-critiques-doubles', cat) && isDoubleRoll(roll) ? 'stupefiant' : slTier(sl, getTestPolicy(cat).paliers);
}

/** Le verdict d'un Test tombé. */
export type VerdictDuJet = 'reussite' | 'echec';

/** Le verdict naturel du jet que son double rend Stupéfiant (`palierDuJet`, son DR à part), `undefined` sans lui. LDB 12 l.127 */
export function verdictStupefiantAuDouble(jet: JetPose, cat: Catalogue = catalogueDuProcessus()): VerdictDuJet | undefined {
  if (palierDuJet(0, jet.roll, cat) !== 'stupefiant') return undefined;
  return verdictNaturel(jet, getTestPolicy(cat)) ? 'reussite' : 'echec';
}

/** « Succès Impressionnant ou mieux ». */
export const isImpressiveSuccess = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => success && sl >= paliers.impressionnant;
/** « Échec Impressionnant ou pire ». */
export const isImpressiveFailure = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => !success && sl <= -paliers.impressionnant;
/** « Succès Stupéfiant ». */
export const isAstoundingSuccess = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => success && sl >= paliers.stupefiant;
/** « Échec Stupéfiant ». */
export const isAstoundingFailure = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => !success && sl <= -paliers.stupefiant;
