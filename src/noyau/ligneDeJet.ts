/**
 * LA LIGNE D'UN JET (#1153) : le monteur canonique `rollLine` — qui teste quoi, à quelle Difficulté, la valeur
 * décomposée en base NUE et composantes NOMMÉES, la cible écrêtée — avec ses types et ses aides. Module FEUILLE : il ne
 * lit que le moteur, sans aucun flux ; `rollSeam` (les étapes et les cascades) et les flux le composent.
 */
import { type Ciel, lignesDuCiel } from '../engine/ciel';
import {
  DIFFICULTY_NAMES,
  modificateurDeDifficulte,
  sommeDesModificateursDR,
  type Combatant,
  type Difficulty,
  type LigneDeDR,
  type LigneDeSource,
  type Weapon,
} from '../engine/types';
import { atteinteDuSens } from '../engine/sequellesDuTest';
import type { PairedSense } from '../engine/ops/contexte';
import type { ModLine } from '../engine/combat';
import { combatBaseValue, combatValueModParts, conditionModLines, combatCharKey, combineMods, composeDifficulty } from '../engine/combat';
import { volatileCharLines } from '../engine/characteristics';
import {
  effectiveSkillCharKey,
  rawCombatTestBase,
  testValue,
  testValueSplit,
  testValueParts,
  skillBaseValue,
  supportSplit,
  cibleSoutenue,
  type SujetContextualise,
  type SupportDetail,
  type TestDesigne,
  contexteDesEtats,
} from '../engine/skills';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { defautInterne } from '../lib/defautInterne';
import { garanti } from '../lib/garanti';
import type { RefusNonTentable } from '../engine/journal';
import {
  lignesDuTesteur,
  testStatePenaltyParts,
  sourcesDAvantage,
} from '../engine/conditions';
import { malusLeves, type JugeDesConditions } from '../engine/talentsPossedes';
import { refLabel } from '../data/schemas/catalogue/libelles';
import {
  avecSource,
  clampTarget,
  cibleDuTest,
  cibleMesuree,
  DIFFICULTY_LADDER,
  difficulteJouee,
  probabiliteDeReussite,
  seuilDeReussite,
  type CibleMesuree,
  type MalusDuJet,
} from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { RULE_REF } from '../engine/ruleRefs';
import { difficulteEnversLesFideles } from '../engine/magic';
import { t as tr } from '../i18n';

/** Ce que désigne le Test d'une ligne (#4848) : sa Compétence, sinon sa Caractéristique ; `undefined` s'il ne
 *  nomme ni l'une ni l'autre. */
export function designeDuSujet(test: SujetDuJet | undefined): TestDesigne | undefined {
  if (test?.skill) return { skill: structuredClone(test.skill), ...(test.characteristic ? { characteristic: test.characteristic } : {}) }; // #2097
  return test?.characteristic ? { characteristic: test.characteristic } : undefined;
}

/** La part de la Difficulté `difficulty` dans la colonne de DR du cœur, nommée ; aucune quand elle ne pèse rien.
 *  CRB 024 l.58-63 */
export function drDeLaDifficulte(difficulty: Difficulty | undefined, cat: Catalogue): LigneDeDR[] {
  const dr = difficulty && getTestPolicy(cat).echelle === 'dr' ? modificateurDeDifficulte(difficulty, coeurDeLaPartie(cat)) : 0;
  return difficulty && dr ? [{ label: DIFFICULTY_NAMES[difficulty], dr, famille: 'circonstance', ref: RULE_REF['difficulte-et-modificateurs-du-personnage'] }] : [];
}

/** Les modificateurs négatifs que porte la cible d'une ligne, tels qu'elle les nomme : ceux de sa valeur, de son DR et de sa
 *  Difficulté dans la colonne de son cœur ; `undefined` quand elle ne nomme ni Difficulté ni modificateur.
 *  CRB 021 l.652 ; CRB 024 l.58-63 */
export function malusDeLaLigne(
  l: Partial<Pick<RollLineParts, 'mods' | 'modsDR' | 'difficulty' | 'difficultyParts' | 'difficultyCombined'>>, cat: Catalogue = catalogueDuProcessus(),
): MalusDuJet | undefined {
  if (!l.mods && !l.modsDR && !l.difficulty) return undefined;
  const circonstances = (l.difficultyParts ?? []).filter((m) => m.ref?.id !== RULE_REF['combiner-les-difficultes'].id);
  const enValeur = l.difficulty && !l.difficultyParts && getTestPolicy(cat).echelle === 'valeur' ? modificateurDeDifficulte(l.difficulty, coeurDeLaPartie(cat)) : 0;
  return {
    ...(l.mods ? { valeur: l.mods.reduce((n, m) => n + Math.min(0, m.value), 0) } : {}),
    difficulte: circonstances.length ? combineMods(circonstances, cat) - combineMods(circonstances.filter((m) => m.value > 0), cat) : Math.min(0, enValeur),
    dr: [...(l.modsDR ?? []), ...drDeLaDifficulte(l.difficulty, cat)].reduce((n, m) => n + Math.min(0, m.dr), 0),
  };
}

/** Les malus d'une ligne de combat, dont les DR se comptent après le dé. CRB 021 l.652 ; CRB 024 l.58-75 */
export function malusDeLaLigneDeCombat(l: Parameters<typeof malusDeLaLigne>[0], cat: Catalogue): MalusDuJet | undefined {
  const m = malusDeLaLigne(l, cat);
  return m && { ...m, dr: 0, apresLeDe: m.dr };
}

/** Ce que désigne un Test dont le producteur garantit le sujet : Test de DONNÉE (`nommerCeQueTesteLeJet`,
 *  `grammaire/mecanique/tests.ts`), défense armée (`defenseTestOf` hors mode social). */
export function designeGaranti(test: SujetDuJet, ou: string): TestDesigne {
  return garanti(designeDuSujet(test), ou, 'sujet du Test');
}

/** Ce qui est VRAI de tout jet : qui teste quoi, à quelle Difficulté, et ce qui pèse SUR LA CIBLE. */
interface RollLineBase {
  /** Le jeteur. Absent (côté MONDE : seuil d100 posé par l'appelant) ⇒ `valeur` tient lieu de base. */
  actor?: Combatant;
  /** Ids du Test — MÊME forme que `RollRequest['test']` (aucun texte : la ligne se NOMME depuis le catalogue). */
  test?: SujetContextualise & { sense?: PairedSense };
  difficulty: Difficulty;
  /** Modificateurs NOMMÉS qui s'ajoutent À LA CIBLE et que la valeur ne contient PAS (dérive
   *  MSRC 28 l.22, hors de contrôle l.25, −5 cumulatif du redressement l.24, km déjà au pas de course
   *  EDOC 044 l.48). Les déclarer ici les compte UNE fois — dans la cible et sur la ligne. */
  surLaCible?: ModLine[];
  /** Lignes au DR, hors de la valeur. CRB 037 l.59+63 */
  surLeDR?: LigneDeDR[];
  /** PLAFONNEMENT des `surLaCible` (`LDB 14 l.89-94`) : le monteur combine lui-même les
   *  modificateurs (`combineMods`, plafonds data-driven `combat-plafond-bonus-difficulte`/`-malus`, appliqués
   *  aux seules `famille: 'circonstance'`) et, quand la combinaison diffère de la somme brute, ÉMET
   *  l'écart en ligne NOMMÉE « plafond Difficultés » liée à sa fiche de règle. Sans ce mode, un
   *  appelant qui plafonnait sa cible à la main laissait l'amputation en chip « autres ». Réservé aux
   *  jets de COMBAT : valeur MAISON (`LDB 12` silencieux sur le cumul ; `l.135`
   *  est permissif hors combat ; la combinaison vit au chapitre Combat, `LDB 14 l.48` et `l.93`). */
  plafond?: 'difficultes';
  /** Les sources d'Avantage et de Désavantage que porte la cible sans porteur qui les tienne (`LigneDeSource`), hors de
   *  l'aide d'un `soutien` : celles d'une attaque (`attackModifiers`), le Momentum d'un camp sans fiche. CRB 024 l.50-54 ;
   *  CRB 037 l.13 */
  sources?: readonly LigneDeSource[];
  /** Les Conditions des lignes « Tests » de Talent, jugées sur la partie (`conditionsTenues`) : celui qui monte la ligne
   *  et tient l'état la passe, sans quoi une source à Condition ne se voit qu'au dé. CRB 021 l.340 */
  whenHolds?: JugeDesConditions;
  /** Le ciel que subit le testeur (`cielSubiPar`) : le monteur en tire les lignes « Météo : … » (`lignesDuCiel`). EDOC 052 l.35 ;
   *  MDG 63 l.26 ; Lustria 83 l.56 */
  ciel?: Ciel;
  /** LIGNE NON TENTABLE (`peutTenter` faux, LDB 09 l.30 ; #2588 Q1) : le refus NOMMÉ du porteur. Le
   *  monteur (`rollStep`) rend alors la ligne RÉSOLUE — `ECHEC_SANS_JET`, aucun dé — avec ce refus. */
  refus?: RefusNonTentable;
}

/**
 * CANAL de valeur d'un jet de COMBAT (#1153 L1a) — le combat ne se calcule pas avec `testValue` :
 *  - `'melee'`/`'distance'` : valeur d'ATTAQUE/de tir — base `combatBaseValue` (`engine/combat.ts`,
 *    Caractéristique + Spé du Groupe de l'arme) et composantes `combatValueModParts` ;
 *  - `'test'` : Test de combat NON-attaque (gate d'Action, Résistance de fin de rencontre) — base
 *    `rawCombatTestBase` (`engine/skills.ts` : `testValue` privée de la pénalité d'États HORS combat)
 *    et pénalité d'États en version COMBAT (`conditionModLines` → `combatTestPenaltyParts`), comptée
 *    une seule fois. Le contrat des deux grandeurs est celui du moteur, pas de ce monteur.
 *
 * BRANCHÉ à `volatileCharLines` (`engine/characteristics.ts`) sur `'melee'`/`'distance'` (#1153 L3a) :
 * ces lignes décomposent l'intérieur de la CARACTÉRISTIQUE (`effectiveChar`), donc de la valeur NUE.
 * Le canal les SORT de la base autant qu'il les pose en lignes — la valeur de combat et la cible
 * restent identiques au point près, seule la répartition base/chips change.
 */
export type RollLineCombat = { kind: 'melee' | 'distance'; weapon?: Weapon } | { kind: 'test'; weapon?: never };

/** LA valeur du jet — trois régimes EXCLUSIFS, et le compilateur tient l'exclusion :
 *  - DÉRIVÉE de l'acteur (`testValue`) : rien d'autre à déclarer ;
 *  - DÉRIVÉE du COMBAT (`combat`) : la valeur suit le canal, l'appelant peut la fournir FONDUE
 *    (`valeur`, ex. Soutien des servants d'une pièce) — l'oracle du canal vérifie qu'elle s'y réduit ;
 *  - FOURNIE par l'appelant (`valeur`) : alors, et alors seulement, il peut dire ce qu'il a fondu
 *    dedans (`soutien`, `dansLaValeur`) ou DÉCLARER une valeur d'une AUTRE formule (`valeurEtrangere`).
 *  Un `soutien` sans `valeur` est INEXPRIMABLE : le Soutien n'existe que fondu dans une valeur. */
type RollLineValeur =
  | {
    /** Valeur FONDUE dont la cible dérive : valeur SOUTENUE du testeur (`candidatsDuTest`), valeur d'un porteur MONDE. */
    valeur: number;
    /** Détail du Soutien (LDB 12) DÉJÀ fondu dans `valeur` — il ressort en ligne NOMMÉE. */
    soutien?: SupportDetail;
    /** Parts que l'appelant a lui-même fondues dans `valeur` et qu'il NOMME (−10 du réparateur de
     *  substitution `MSRC 30 l.5`) : elles SORTENT de la base pour prendre leur place de ligne.
     *  Les déclarer sans les avoir fondues fausse la base — la garde d'exactitude le refuse. */
    dansLaValeur?: ModLine[];
    /** La valeur vient d'une AUTRE formule que `testValue` (soigneur PNJ sans fiche, seuil de table) :
     *  la décomposition est alors IMPOSSIBLE et le drapeau la DÉCLARE — la base rendue n'est PAS un
     *  Niveau de Compétence. Sans lui, une reconstruction ratée est un BUG. Une valeur de COMBAT ne
     *  relève PLUS de ce drapeau : elle a son canal (`combat`). */
    valeurEtrangere?: true;
    combat?: never;
  }
  | {
    /** Canal COMBAT : la base et les composantes viennent des jumelles de `engine/combat.ts`. */
    combat: RollLineCombat;
    /** Valeur de combat DÉJÀ fondue par l'appelant (Soutien des servants) — omise, elle est dérivée. */
    valeur?: number;
    soutien?: SupportDetail;
    dansLaValeur?: ModLine[];
    valeurEtrangere?: never;
  }
  | { valeur?: never; soutien?: never; dansLaValeur?: never; valeurEtrangere?: never; combat?: never };

/** DÉCLARATION d'une ligne de jet — le CONTRAT d'entrée du monteur canonique `rollLine`. Aucun calcul
 *  chez l'appelant : il DIT l'acteur, le Test, la Difficulté, sa valeur et ses poches. */
export type RollLineSpec = RollLineBase & RollLineValeur;

/** MÊME déclaration, Difficulté EXCEPTÉE — pour les résolveurs qui savent QUI teste QUOI mais pas
 *  encore à quelle Difficulté (le meilleur réparateur de bateau, le meneur d'une enquête) : la
 *  Difficulté vient du SITE qui ouvre le jet. Se complète par `withDifficulty`. */
export type RollLineDecl = Omit<RollLineBase, 'difficulty'> & RollLineValeur;

/** Complète une déclaration par sa Difficulté. Générique : la branche EXACTE de l'union (valeur
 *  fournie / valeur dérivée) est CONSERVÉE, donc l'exclusivité `soutien` ⇒ `valeur` reste vérifiée
 *  par le compilateur après composition. */
export function withDifficulty<T extends RollLineDecl>(decl: T, difficulty: Difficulty): T & { difficulty: Difficulty } {
  return { ...decl, difficulty };
}

/** Ce qu'une étape-jet doit porter pour être lisible : base NUE, lignes NOMMÉES, cible, écrêtage —
 *  et, en mode plafonné, le PALIER de Difficulté que la combinaison des circonstances compose. */
export interface RollLineParts extends Omit<CibleMesuree, 'forcee' | 'drDAvantage'> {
  base: number;
  mods: ModLine[];
  modsDR?: LigneDeDR[];
  /** Difficulté à AFFICHER : le palier COMPOSÉ quand les circonstances tombent sur un cran de
   *  l'échelle (`LDB 14 l.89-94`), la Difficulté déclarée sinon. */
  difficulty: Difficulty;
  /** Modificateur RÉEL des circonstances quand il ne tombe sur AUCUN cran de l'échelle (`LDB 14` n'en
   *  nomme pas) : l'AFFICHAGE en compose « Combinée (+30) ». Présent ⇒ `difficulty` est la DÉCLARÉE
   *  et ne doit JAMAIS s'afficher seule. DÉRIVÉ : absent de `RollLineSpec`, aucun site ne peut le poser. */
  difficultyCombined?: number;
  /** Composition du palier (les lignes `famille:'circonstance'` + l'écart du plafond) : elles ne sont
   *  PLUS dans `mods` — le palier les porte, son popover les détaille. Absente = Difficulté déclarée,
   *  tous les modificateurs restent en chips. */
  difficultyParts?: ModLine[];
}

/** Composantes de `testValue` HORS pénalité d'États : `testValueParts` les NOMME EN TÊTE (il ouvre sur
 *  `testStatePenaltyParts`, `engine/skills.ts`) — un Test de COMBAT leur substitue `conditionModLines`.
 *  Le découpage positionnel est VÉRIFIÉ par l'oracle du canal (`rawCombatTestBase`), jamais supposé. */
function partsHorsEtats(actor: Combatant, t: NonNullable<RollLineBase['test']>, cat: Catalogue): ModLine[] {
  const etats = testStatePenaltyParts(actor, t.skill, contexteDesEtats(actor, t, t.sense, cat), cat).filter((p) => p.value !== 0).length;
  return testValueParts(actor, t, t.sense, cat).slice(etats);
}

/** DÉFAIT une valeur de COMBAT en base NUE + composantes NOMMÉES — jumeau de `testValueSplit` pour le
 *  canal `combat` : même contrat (`base + Σ mods === valeur`, `exact` DIT si la reconstruction a tenu),
 *  autres jumelles moteur. L'ORACLE est la valeur que le canal SAIT produire (`combatBaseValue + Σ
 *  combatValueModParts`, ou `rawCombatTestBase`) : une `valeur` fournie qui ne s'y réduit pas — au
 *  Soutien et au `fused` déclarés près — est refusée, exactement comme hors combat.
 *  Les lignes volatiles de la CARACTÉRISTIQUE (`volatileCharLines` : Bénédiction de Bataille,
 *  séquelle « Fracture −30 ») vivent DANS `combatBaseValue` via `effectiveChar` : le canal les
 *  RETIRE de la base à mesure qu'il les pose en lignes, jamais l'un sans l'autre. */
function combatValueSplit(
  actor: Combatant | undefined, canal: RollLineCombat, t: NonNullable<RollLineBase['test']>,
  value: number, support: SupportDetail | undefined, fused: number, cat: Catalogue,
): { base: number; mods: ModLine[]; exact: boolean } {
  const sup = supportSplit(value, support, cat);
  if (!actor) return { ...sup, exact: true };
  const charLines = canal.kind === 'test' ? [] : volatileCharLines(actor, combatCharKey(canal.kind, canal.weapon), cat);
  const nue = canal.kind === 'test'
    ? skillBaseValue(actor, t, cat)
    : combatBaseValue(actor, canal.kind, canal.weapon, { cat }) - charLines.reduce((s, l) => s + l.value, 0);
  const parts = canal.kind === 'test'
    ? [...partsHorsEtats(actor, t, cat), ...conditionModLines(actor, contexteDesEtats(actor, t, t.sense, cat), cat)]
    : [...charLines, ...combatValueModParts(actor, canal.kind, canal.weapon, cat)];
  const sum = parts.reduce((s, p) => s + p.value, 0);
  if (nue + sum + fused !== sup.base) return { ...sup, exact: false };
  return { base: sup.base - sum, mods: [...sup.mods, ...parts], exact: true };
}

/** Valeur DÉRIVÉE d'un canal de combat quand l'appelant n'en fournit aucune. */
function combatChannelValue(actor: Combatant | undefined, canal: RollLineCombat, t: NonNullable<RollLineBase['test']>, cat: Catalogue): number {
  if (!actor) return 0;
  return canal.kind === 'test'
    ? rawCombatTestBase(actor, t, t.sense, cat)
      + conditionModLines(actor, contexteDesEtats(actor, t, t.sense, cat), cat).reduce((s, m) => s + m.value, 0)
    : combatBaseValue(actor, canal.kind, canal.weapon, { cat }) + combatValueModParts(actor, canal.kind, canal.weapon, cat).reduce((s, m) => s + m.value, 0);
}

/**
 * SÉPARABILITÉ des familles sous plafond — invariant du monteur, pas une lecture du RAW.
 *
 * `LDB 14 l.93` dit la combinaison (« faire la somme des différents modificateurs sans dépasser Très
 * Difficile -30 ») sans distinguer d'où vient chaque modificateur. La partition en DEUX familles
 * (SITUATIONNEL du Test, plafonné / ressource ou état PROPRE du jeteur, hors plafond) est un
 * ARBITRAGE du projet, consigné #1218 — c'est `combineMods` qui l'applique, et c'est LUI que cette
 * garde surveille.
 *
 * Ce que l'arbitrage autorise : couper la ligne en deux (la Difficulté porte la combinaison des
 * circonstances, les chips portent le reste). Le jour où la combinaison mordrait aussi sur l'autre
 * famille, la Difficulté annoncée mentirait exactement de la part remboursée — et le TOTAL resterait
 * juste, donc le mensonge serait muet. Le fait se crie (THROW en DEV, journal en PROD — patron de la
 * garde d'exactitude ci-dessous).
 *
 * Exportée pour être jugée SEULE : le mock de MODULE est interdit ici (`isolate: false`, garde
 * `src/vi-mock-isolate-guard.test.ts`), la régression ne peut donc se simuler qu'en appelant
 * l'invariant avec une combinaison qui ment. `SEPARABILITE.vus` compte les passages RÉELS — c'est ce
 * compteur, et non la présence d'un appel dans le source, qui prouve le câblage.
 */
export const SEPARABILITE = { vus: 0 };

export function assertSeparabilite(surLaCible: ModLine[], combine: number, circCombined: number): void {
  SEPARABILITE.vus += 1;
  const horsTable = surLaCible.filter((m) => m.famille !== 'circonstance').reduce((s, m) => s + m.value, 0);
  if (combine === circCombined + horsTable) return;
  defautInterne(`[seam] rollLine : la combinaison plafonnée (${combine}) n'est pas séparable — circonstances ${circCombined} `
    + `+ hors table ${horsTable} ≠ ${combine} (arbitrage de familles #1218). La Difficulté composée serait FAUSSE.`);
}

/**
 * MONTEUR CANONIQUE d'une ligne de jet (#1153) — le SEUL endroit du jeu où `base`/`mods`/`target`
 * d'une étape se calculent. La porte du seam (`buildMonoStep`) comme les monteurs LOCAUX des flux
 * (voyage fluvial/maritime/terrestre, activités hors combat) le consomment : un
 * call-site DÉCLARE, il ne calcule plus — une erreur de cette famille se corrige ICI, une fois.
 *
 * INVARIANTS :
 *  - `base` = Niveau de Compétence NU (`skillBaseValue`, `LDB 09 l.17`), la grandeur qui s'affiche et
 *    qui DÉPARTAGE à DR égal (`LDB 12 l.160`) — SAUF côté MONDE (aucun acteur : la base EST le seuil
 *    posé par l'appelant), SAUF canal `combat` (base = valeur de combat NUE, `combatBaseValue`) et
 *    SAUF `valeurEtrangere` (formule hors `testValue`, assumée au call-site) ;
 *  - `base + Σ mods + Difficulté + écrêtage === target` : tout l'écart est NOMMÉ (Soutien, États,
 *    Encombrement, séquelles, passifs, outil manquant — `testValueSplit`/`combatValueSplit`), aucune
 *    chip « autres » ;
 *  - la CIBLE dérive de la valeur FONDUE, écrêtée par la MÊME primitive que `rollTest` (`clampTarget`).
 *
 * GARDE D'EXACTITUDE : l'invariant arithmétique seul est TAUTOLOGIQUE (la base est une soustraction,
 * elle absorbe l'erreur). Une reconstruction ratée non déclarée — modificateur annoncé mais jamais
 * fondu, ou fondu ET redéclaré en double — THROW en DEV et se journalise en PROD (patron
 * `rollSeam.refusePorte`) : le mensonge se voit au premier passage au lieu de se lire comme une base juste.
 * Une Difficulté inconnue est refusée de même : sans elle la cible serait `NaN`, en silence. Un soutien déclaré porte
 * l'aide de la cible (`cibleSoutenue`) sous le `5e`.
 */
export function rollLine(declaree: RollLineSpec, cat: Catalogue = catalogueDuProcessus()): RollLineParts {
  const t = declaree.test ?? {};
  // LDB 40 l.83, l.85
  const imposee = declaree.actor && difficulteEnversLesFideles(declaree.actor, t, cat);
  const palier = difficulteJouee(imposee ? imposee.difficulty : declaree.difficulty, cat);
  const spec = palier === declaree.difficulty ? declaree : { ...declaree, difficulty: palier };
  const dansLaValeur = spec.dansLaValeur ?? [];
  const fusedSum = dansLaValeur.reduce((s, m) => s + m.value, 0);
  if (!DIFFICULTY_LADDER.includes(spec.difficulty)) throw new Error(`rollLine : Difficulté inconnue « ${String(spec.difficulty)} » — la cible serait NaN.`);
  // Un ACTEUR jette forcément QUELQUE CHOSE : sans valeur posée (`valeur`), sans canal de combat et
  // sans ids, `testValue` rendrait 0 et la ligne annoncerait une cible qui n'est la valeur de
  // personne — auto-échec MUET (#1657 B3-3). Le producteur nomme son Test, ou pose sa valeur.
  if (spec.actor && spec.valeur === undefined && !spec.combat && !t.skill && !t.characteristic) {
    throw new Error(`rollLine : Test de « ${spec.actor.label} » sans compétence ni caractéristique et sans valeur posée `
      + '— la porte le jouerait sur 0 (auto-échec muet). Nommer `test.skill`/`test.characteristic`, ou passer `valeur`.');
  }
  const value = spec.valeur ?? (spec.combat
    ? combatChannelValue(spec.actor, spec.combat, t, cat)
    : (spec.actor ? testValue(spec.actor, t, t.sense, cat) : 0));
  const split = spec.combat
    ? combatValueSplit(spec.actor, spec.combat, t, value, spec.soutien, fusedSum, cat)
    : testValueSplit(spec.actor, value, {
      support: spec.soutien, sujet: t, sense: t.sense, fused: fusedSum,
    }, cat);
  if (!split.exact && !spec.valeurEtrangere) {
    const formule = spec.combat ? (spec.combat.kind === 'test' ? 'la valeur de Test de combat brute' : 'la valeur de combat NUE') : 'le Niveau de Compétence';
    defautInterne(`[seam] rollLine : la valeur (${value}) ne se reconstruit pas depuis ${formule} `
      + `(${t.skill?.id ?? t.characteristic ?? spec.combat?.kind ?? '?'} ${spec.actor ? `de « ${spec.actor.label} »` : 'sans acteur'}) + ses composantes + ${fusedSum} en modificateurs déclarés `
      + '— une poche est mal remplie (modificateur non fondu, ou fondu ET redéclaré). La base affichée serait FAUSSE.');
  }
  if (spec.combat && spec.ciel) throw new Error('rollLine : `ciel` sur un canal de combat — le moteur de combat lit `Combatant.ciel`, la ligne serait comptée deux fois.');
  const duTesteur = spec.actor && lignesDuTesteur(spec.actor, t, spec.difficulty, cat);
  const leves = spec.actor && (t.skill || t.characteristic) ? malusLeves(spec.actor, t, spec.whenHolds ?? (() => false), cat) : [];
  const duCiel = lignesDuCiel(spec.ciel, { ck: spec.actor && (t.skill || t.characteristic) ? effectiveSkillCharKey(spec.actor, t, undefined, cat) : null, skill: t.skill }, cat);
  const situation = [...(spec.surLaCible ?? []), ...(leves.some(({ leve }) => leve === 'sansMalusDuTemps') ? duCiel.filter((m) => m.value > 0) : duCiel)];
  const circonstances = [...situation, ...(duTesteur?.mods ?? [])];
  const ameliorations = imposee ? [...split.mods, ...dansLaValeur, ...circonstances].reduce((s, m) => s + Math.max(0, m.value), 0) : 0;
  const surLaCible: ModLine[] = imposee && ameliorations ? [...circonstances, { label: tr('ligne.sansAmelioration', { source: imposee.source.label }), value: -ameliorations, famille: 'jet', ref: imposee.source.ref }] : circonstances;
  const brut = surLaCible.reduce((s, m) => s + m.value, 0);
  // Mode plafonné (`LDB 14 l.89-94`) : la combinaison est celle du moteur, et la Difficulté AFFICHÉE
  // est celle que les circonstances composent — MÊME primitive que le post-jet (`bd`, `engine/combat.ts`).
  const plafonne = spec.plafond === 'difficultes';
  const combine = plafonne ? combineMods(surLaCible, cat) : brut;
  const compo = plafonne ? composeDifficulty(spec.difficulty, surLaCible, cat) : undefined;
  if (compo) assertSeparabilite(surLaCible, combine, compo.circCombined);
  const policy = getTestPolicy(cat);
  // CRB 024 l.58-63 ; CRB 028 l.220
  const surLeDR = [...(spec.surLeDR ?? []), ...(duTesteur?.modsDR ?? [])].filter((l) => !imposee || l.dr < 0);
  const cible = cibleDuTest(value, spec.difficulty, combine, policy, sommeDesModificateursDR(surLeDR));
  const sens = spec.actor && t.sense ? atteinteDuSens(spec.actor, entreeDe('skills', t.skill?.id, cat), t.sense, cat) : [];
  const siennes = spec.actor && (t.skill || t.characteristic) ? sourcesDAvantage(spec.actor, t, spec.whenHolds ?? (() => false), cat) : [];
  // LDB 10 l.526, l.777, l.954
  const penalites = () => malusDeLaLigne({ mods: situation, modsDR: [...(spec.surLeDR ?? [])], difficulty: spec.difficulty }, cat);
  const levees = leves.flatMap(({ id, leve }): LigneDeSource[] => {
    const ref = { category: 'talents' as const, id };
    const { valeur = 0, difficulte = 0, dr = 0 } = (leve === 'sansMalus' && penalites()) || {};
    return valeur + difficulte + dr < 0 ? [{ label: refLabel('talents', { id }, undefined, cat), famille: 'jet', ref, sens: 'sansMalus', cause: `talents/${id}/sansMalus`, leve: { valeur: valeur + difficulte, dr } }] : [];
  });
  return {
    base: split.base - fusedSum,
    ...(surLeDR.length ? { modsDR: surLeDR } : {}),
    mods: [...split.mods, ...dansLaValeur, ...(compo ? compo.mods : surLaCible)],
    ...cibleMesuree(clampTarget([...(spec.sources ?? []), ...sens, ...siennes, ...levees].filter((s) => !imposee || s.sens === 'desavantage')
      .reduce(avecSource, imposee ? cible : cibleSoutenue(cible, spec.soutien)), policy)),
    difficulty: compo?.difficulty ?? spec.difficulty,
    ...(compo?.difficultyCombined != null ? { difficultyCombined: compo.difficultyCombined } : {}),
    ...(compo?.difficultyParts ? { difficultyParts: compo.difficultyParts } : {}),
  };
}

/** Les chances, en pour cent, du Test en attente de la ligne `l`, ses sources d'Avantage et de Désavantage comptées ;
 *  `null` sans cible, ou le dé tombé. CRB 024 l.50-54 */
export function chancesDeLaLigne(l: { cible: number | null; jet?: unknown; sources?: readonly LigneDeSource[] }, cat: Catalogue): number | null {
  if (l.cible === null || l.jet) return null;
  const policy = getTestPolicy(cat);
  return Math.round(100 * probabiliteDeReussite((l.sources ?? []).reduce(avecSource, cibleDuTest(l.cible, 'intermediaire', 0, policy)), policy, cat));
}

/** Ce que lit `chancesDeLaLigne` de l'attaque d'avance `p` : son seuil, ses modificateurs de DR comptés, et ses sources. MyEdO/game#7976 */
export const ligneDeLApercu = ({ target, modsDR = [], sources }: { target: number; modsDR?: readonly LigneDeDR[]; sources?: readonly LigneDeSource[] }, cat: Catalogue): { cible: number; sources?: readonly LigneDeSource[] } =>
  ({ cible: seuilDeReussite({ target, drComptes: sommeDesModificateursDR(modsDR) }, undefined, cat), sources });

/** Les chances du Test `l` au détail de la valeur qui le choisit ; rien sans cible. */
export function detailDesChances(l: Parameters<typeof chancesDeLaLigne>[0], cat: Catalogue): { detail?: string } {
  const chances = chancesDeLaLigne(l, cat);
  return chances === null ? {} : { detail: tr('ecran.enScene.chances', { chances }) };
}
