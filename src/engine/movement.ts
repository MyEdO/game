/**
 * Règles de déplacement étendu — Livre de base, ch.15 « Déplacement ».
 */
import { RNG } from './dice';
import { effectiveChar } from './characteristics';
import { loseWounds, addCondition, faitsDesPoses } from './conditions';
import { type Applique, entreeDeFait } from './faits';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from './types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { rollTest, cibleMesuree, type CibleMesuree, type JetDeTest, type TestResult } from './tests';
import { effectiveMovement } from './encumbrance';
import { casesDansLaPortee, casesDansLaPorteeSansPlancher } from './grid';
import { getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/**
 * Le plus PETIT Mouvement effectif (`effectiveMovement`) des membres fournis ; liste vide → 0, plancher
 * 0. LDB 51 l.193. LOI UNIQUE, paramétrée par la LISTE : c'est l'APPELANT qui décide qui compte (le
 * voyage prend les vivants, la portée de saut du groupe sa propre population). PUR.
 */
export function slowestMovement(membres: readonly Combatant[]): number {
  return membres.length ? Math.max(0, Math.min(...membres.map((c) => effectiveMovement(c)))) : 0;
}

/** Le Test de fiche que jette un cavalier (LDB 14 l.179), posé UNE fois par l'ouvreur de la Course,
 *  `ouvrirLaCourse`, que l'IA joue aussi par le geste du joueur. Le saut et la chute volontaire ne se jouent pas montés : refus
 *  `geste.refus.monte` (`gesteDArete`, `noyau/gesteDArete.ts`), saut du groupe hors combat (`noyau/monde/jumpMove.ts`). */
export function testDuCavalier<T extends { readonly skill: RefDesignee }>(actor: Pick<Combatant, 'mountId'>, test: T): T {
  return actor.mountId ? { ...test, skill: { id: 'chevaucher' } } : test;
}

/** Issue rangée d'une Course : le jet (cible mesurée) et son DR, dont `distanceDeCourse` lit la distance. */
export type IssueDeCourse = { success: boolean; roll: number; dr: number } & CibleMesuree;
/** PROJECTION PURE d'un `TestResult` sur l'issue d'une Course. SÉPARE le jet de sa
 *  lecture : le socle des jets rejoue cette projection sur un dé SAISI sans relancer, et sans recopier
 *  la formule. */
export function runFromTest(t: TestResult): IssueDeCourse {
  return { success: t.success, roll: t.roll, ...cibleMesuree(t), dr: t.sl };
}

/** Distance du Tour de Course en cases : la Marche `2·marche` mètres plus la Course `4·course + DR` mètres, en portée
 *  stricte à l'échelle `metresPerTile`. LDB 15 l.41 ; LDB 15 l.18-31. `dr` 0 = distance NOMINALE, avant le jet. SOURCE
 *  UNIQUE de l'issue du Test et de la zone affichée. */
export function distanceDeCourse(marche: number, course: number, dr: number, metresPerTile: number): number {
  return casesDansLaPorteeSansPlancher(2 * marche + 4 * course + dr, metresPerTile);
}

/**
 * Portée d'une CHARGE, en cases : la Course `4·M` mètres (× `runMult`), plancher d'une case, à l'échelle
 * `metresPerTile`. LDB 15 l.35-37 ; LDB 15 l.18-31. `runMult` = multiplicateur de Course dû aux Traits
 * (`runMultiplier`, Bond/Foulée/Rampant), passé par l'appelant pour garder ce module libre de la donnée.
 */
export function chargeReach(movement: number, runMult: number, metresPerTile: number): number {
  return casesDansLaPortee(4 * movement * runMult, metresPerTile);
}

/** Saut libre en cases : `M/3` mètres en portée stricte à l'échelle `metresPerTile`. LDB 15 l.76 */
export function freeJumpTiles(movement: number, metresPerTile: number): number {
  return casesDansLaPorteeSansPlancher(movement / 3, metresPerTile);
}

/** Mètres ajoutés au saut libre pour la distance MAXIMALE qu'on peut tenter au prix du Test de la fiche `saut`
 *  (`maison`, #6021). LDB 15 l.76 */
const ALLONGE_DU_SAUT_TENTE_M = 2;

/** Saut tenté maximal en cases : `M/3 + ALLONGE_DU_SAUT_TENTE_M` mètres en portée stricte. LDB 15 l.76 */
export function maxJumpTiles(movement: number, metresPerTile: number): number {
  return casesDansLaPorteeSansPlancher(movement / 3 + ALLONGE_DU_SAUT_TENTE_M, metresPerTile);
}

/** Un saut de `tiles` cases exige-t-il le Test de `saut` ? Oui dès qu'il dépasse le saut libre. LDB 15 l.76 */
export function jumpNeedsTest(movement: number, tiles: number, metresPerTile: number): boolean {
  return tiles > freeJumpTiles(movement, metresPerTile);
}

/**
 * Escalade — échelle ou surface facile (LDB 15 l.55). « Le fait de grimper à une échelle,
 * ou sur une autre surface tout aussi facile, ne nécessite pas de Test mais va simplement vous ralentir.
 * Sur de telles surfaces, vous vous déplacez à la moitié de votre vitesse. » La Marche = 2×M mètres/Round →
 * la montée passive (½ vitesse) atteint `M` mètres avec le Mouvement d'un Round (ex. 4 m de Mouvement pour
 * gravir 2 m d'échelle : ½ vitesse). Pur.
 */
export function ladderClimbReach(movement: number): number {
  return Math.max(0, movement);
}

/**
 * Escalade RAPIDE d'une échelle/surface facile (LDB 15 l.55) : « utilisez votre Action pour effectuer un
 * Test d'Escalade Accessible (+20). Vous escaladerez alors une distance supplémentaire équivalent à votre
 * Mouvement + DR mètres » (ex. M4, DR+2 → 6 m de plus). Le bonus s'applique même sur DR négatif (clampé ≥ 0).
 */
export function resolveLadderClimb(
  jet: JetDeTest,
  escalade: number,
  movement: number,
  rng: RNG,
  cat: Catalogue = catalogueDuProcessus(),
): { success: boolean; roll: number; target: number; dr: number; metres: number } {
  const t = rollTest(jet, escalade, 'accessible', rng, 0, getTestPolicy(cat)); // Escalade Accessible (+20)
  return { success: t.success, roll: t.roll, target: t.target, dr: t.sl, metres: Math.max(0, movement + t.sl) };
}

/**
 * Surface d'escalade trop difficile pour qui ne possède pas le Talent Grimpeur (LDB 15 l.57) : gate PUR,
 * partagé par `resolveSurfaceClimb` (moteur) et la résolution de scène (`noyau/monde/climbMove`).
 */
export function surfaceClimbImpossible(requiresGrimpeur: boolean, hasGrimpeur: boolean): boolean {
  return requiresGrimpeur && !hasGrimpeur;
}

/**
 * Coût en CASES de Mouvement pour gravir `metres` de hauteur à la MOITIÉ de la vitesse (LDB 15 l.55 :
 * « vous vous déplacez à la moitié de votre vitesse »). Une case = `metresPerTile` m ; à ½ vitesse,
 * franchir `metres` de dénivelé dépense `2·metres` de budget de Marche, soit `2·metres/metresPerTile`
 * cases (arrondi supérieur — un dénivelé entamé coûte une case pleine). Pur.
 */
export function climbMovementCost(metres: number, metresPerTile: number): number {
  return Math.ceil((2 * Math.max(0, metres)) / metresPerTile);
}

/**
 * Escalade d'une surface À PRISES, deux mains libres (LDB 15 l.57) : « en utilisant votre Action du tour et
 * en réussissant un Test d'Escalade. Votre vitesse (de monte ou de descente) est (½ Mouvement + DR) mètres.
 * La difficulté du Test est définie par le MJ… Certaines escalades seront bien trop compliquées pour la
 * plupart des Personnages qui ne possèdent pas le Talent Grimpeur. » `tooHard` (surface exigeant Grimpeur) +
 * absence du Talent ⇒ escalade IMPOSSIBLE (0 m). Sur un échec de Test : aucune progression. Pur.
 */
export function resolveSurfaceClimb(
  jet: JetDeTest,
  escalade: number,
  movement: number,
  rng: RNG,
  opts: { difficulty?: Difficulty; requiresGrimpeur?: boolean; hasGrimpeur?: boolean } = {},
  cat: Catalogue = catalogueDuProcessus(),
): { success: boolean; roll: number; target: number; dr: number; metres: number; impossible: boolean } {
  if (surfaceClimbImpossible(!!opts.requiresGrimpeur, !!opts.hasGrimpeur)) {
    return { success: false, roll: 0, target: 0, dr: 0, metres: 0, impossible: true };
  }
  const t = rollTest(jet, escalade, opts.difficulty ?? DIFFICULTE_PAR_DEFAUT, rng, 0, getTestPolicy(cat));
  return { success: t.success, roll: t.roll, target: t.target, dr: t.sl, metres: t.success ? Math.max(0, Math.floor(movement / 2) + t.sl) : 0, impossible: false };
}

/**
 * Chute VOLONTAIRE — « à dessein » (LDB 15 l.82). `difficulty` est la Difficulté RÉSOLUE du Test (fiche
 * `chute`, `testDeRegle`), jamais relue ici. Renvoie la hauteur EFFECTIVE de chute (à passer à `applyFall`)
 * après réduction ; seul un DR POSITIF réduit. Pur ; ne mute rien.
 */
export function resolveDeliberateFall(
  jet: JetDeTest,
  athletics: number,
  difficulty: Difficulty,
  metres: number,
  rng: RNG,
  cat: Catalogue = catalogueDuProcessus(),
): IssueDeChute {
  return fallFromTest(rollTest(jet, athletics, difficulty, rng, 0, getTestPolicy(cat)), metres);
}

/** Issue rangée d'une chute volontaire : le jet (cible mesurée) et la hauteur effective. */
export type IssueDeChute = { success: boolean; roll: number; dr: number; effectiveMetres: number } & CibleMesuree;
/** PROJECTION PURE d'un `TestResult` sur l'issue d'une chute volontaire (−1 m par DR positif,
 *  LDB 15 l.82). SÉPARE le jet de sa lecture : le socle des jets rejoue cette projection sur un dé SAISI sans
 *  relancer, et sans recopier la formule. */
export function fallFromTest(t: TestResult, metres: number): IssueDeChute {
  const reduction = Math.max(0, t.sl); // −1 m par DR (positif) ; échec = aucune réduction
  return { success: t.success, roll: t.roll, ...cibleMesuree(t), dr: t.sl, effectiveMetres: Math.max(0, metres - reduction) };
}

/**
 * CHUTE appliquée à UN combattant (LDB 15 l.80, l.84) — FOYER UNIQUE de la formule dans tout `src/**` :
 * 3 Dégâts par mètre + 1d10, réduits par le Bonus d'Endurance et par lui seul ; si les Blessures
 * subies dépassent le BE, l'État À Terre est posé. MUTE `c`.
 *
 * Vit ICI, avec les deux autres briques de chute du chapitre (`resolveDeliberateFall`, `fallFromTest`) :
 * toute chute du jeu — repositionnement de groupe (Effet `fall`), effondrement d'une passerelle
 * (`collapseStructure`), incident de monture, op `fall` du gréement (MDG 13 l.678) — s'y applique.
 *
 * Le 1d10 entre PAR PARAMÈTRE (#1508) : c'est un dé du jeu comme un autre, il tombe à la porte des jets
 * (étape à dé nu, affichable/posable), et `applyFall` en est le seul LECTEUR. Ce qui vit ici est la
 * formule, pas le tirage.
 *
 * Ses faits et leurs lignes sont émis dans `a`.
 */
export function applyFall(c: Combatant, metres: number, d10Chute: number, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  const m = Math.max(0, metres);
  const be = Math.floor(effectiveChar(c, 'endurance', cat) / 10);
  const lost = Math.max(0, 3 * m + d10Chute - be);
  loseWounds(c, lost, null, a, { pa: 'ignores', be: 'deduit' }, cat); // LDB 15 l.80
  if (lost > be) {
    const poser = () => addCondition(c, 'a-terre', 1, undefined, undefined, undefined, undefined, undefined, undefined, undefined, cat);
    for (const f of faitsDesPoses(c, ['a-terre'], poser)) a.push(entreeDeFait(c, f));
  }
}
