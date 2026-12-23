/**
 * Règles de déplacement étendu — Livre de base, ch.15 « Déplacement ».
 */
import { RNG } from './dice';
import { effectiveChar } from './characteristics';
import type { MitigationDesBlessures } from './faits';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from './types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { rollTest, cibleMesuree, type CibleMesuree, type JetDeTest, type JetPose } from './tests';
import { effectiveMovement } from './encumbrance';
import { casesDansLaPortee, casesDansLaPorteeSansPlancher } from './grid';
import { getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { issueDeMarge } from './issueDeTest';
import { slBonus } from './formule';

/**
 * Le plus PETIT Mouvement effectif (`effectiveMovement`) des membres fournis ; liste vide → 0, plancher
 * 0. LDB 51 l.193. LOI UNIQUE, paramétrée par la LISTE : c'est l'APPELANT qui décide qui compte (le
 * voyage prend les vivants, la portée de saut du groupe sa propre population). PUR.
 */
export function slowestMovement(membres: readonly Combatant[]): number {
  return membres.length ? Math.max(0, Math.min(...membres.map((c) => effectiveMovement(c)))) : 0;
}

/** Le Test de fiche que jette un cavalier (LDB 14 l.179), posé UNE fois par l'étape de la Course,
 *  `etapeDeCourse`, que l'IA joue aussi par le geste du joueur. Le saut et la chute volontaire ne se jouent pas montés : refus
 *  `piedATerreRequis` (`gesteDArete`, `noyau/gesteDArete.ts`), saut du groupe hors combat (`noyau/monde/jumpMove.ts`). */
export function testDuCavalier<T extends { readonly skill: RefDesignee }>(actor: Pick<Combatant, 'mountId'>, test: T): T {
  return actor.mountId ? { ...test, skill: { id: 'chevaucher' } } : test;
}

/** Les mètres d'un point de Mouvement en un tour, à chaque allure de la table. LDB 15 l.18-31 ; CRB 035 l.11-25 */
export const METRES_PAR_POINT = { marche: 2, course: 4 } as const;

/** Distance du Tour de Course en cases : les `metresDuMouvement` du Mouvement du tour (0 : la Course seule) plus la Course
 *  `4·course` mètres (× `runMult`, `runMultiplier`) `+ DR`, en portée stricte à l'échelle `metresPerTile`. LDB 15 l.41 ;
 *  CRB 035 l.37. `dr` 0 = distance NOMINALE, avant le jet. SOURCE UNIQUE de l'issue du Test et de la zone affichée. */
export function distanceDeCourse(metresDuMouvement: number, course: number, runMult: number, dr: number, metresPerTile: number): number {
  return casesDansLaPorteeSansPlancher(metresDuMouvement + METRES_PAR_POINT.course * course * runMult + dr, metresPerTile);
}

/**
 * Portée d'une CHARGE, en cases : la Course `4·M` mètres (× `runMult`), plancher d'une case, à l'échelle
 * `metresPerTile`. LDB 15 l.35-37 ; LDB 15 l.18-31. `runMult` = multiplicateur de Course dû aux Traits
 * (`runMultiplier`, Bond/Foulée/Rampant), passé par l'appelant pour garder ce module libre de la donnée.
 */
export function chargeReach(movement: number, runMult: number, metresPerTile: number): number {
  return casesDansLaPortee(METRES_PAR_POINT.course * movement * runMult, metresPerTile);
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
 * Surface d'escalade trop difficile pour qui ne possède pas le Talent Grimpeur (LDB 15 l.57) : gate PUR,
 * partagé par `resolveSurfaceClimb` (moteur) et la résolution de scène (`noyau/monde/climbMove`).
 */
export function surfaceClimbImpossible(requiresGrimpeur: boolean, hasGrimpeur: boolean): boolean {
  return requiresGrimpeur && !hasGrimpeur;
}

/**
 * Coût en CASES de Mouvement pour gravir `metres` de hauteur à la MOITIÉ de la vitesse (LDB 15 l.55 :
 * « vous vous déplacez à la moitié de votre vitesse » ; CRB 032 l.13), celle de la Marche. Une case de budget vaut
 * `metresDeMarcheParCase` m de Marche (`noyau/mount.ts`) ; à ½ vitesse, franchir `metres` de dénivelé en dépense
 * `2·metres` (arrondi supérieur — un dénivelé entamé coûte une case pleine). Pur.
 */
export function climbMovementCost(metres: number, metresDeMarcheParCase: number): number {
  return Math.ceil((2 * Math.max(0, metres)) / metresDeMarcheParCase);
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

/** Issue rangée d'une chute volontaire : le jet (cible mesurée) et la hauteur effective. */
export type IssueDeChute = { success: boolean; roll: number; dr: number; effectiveMetres: number } & CibleMesuree;
/** PROJECTION PURE d'un jet posé (`JetPose`) sur l'issue d'une chute volontaire, réduite par la `reductionDeChute` de la
 *  fiche `chute` sous `cat`. SÉPARE le jet de sa lecture : le règlement de la bande de chute (`noyau/gesteDArete.ts`) la
 *  joue sur la rangée jetée, influences comprises, sans recopier la formule. LDB 15 l.82 ; CRB 032 l.43 */
export function fallFromTest(t: JetPose, metres: number, cat: Catalogue): IssueDeChute {
  const { aLaReussite, perSL } = garanti(entreeDe('regles', 'chute', cat)?.reductionDeChute, 'chute', 'réduction de la chute');
  const reduction = (t.success ? aLaReussite : 0) + slBonus({ issue: issueDeMarge(t.sl) }, perSL);
  return { success: t.success, roll: t.roll, ...cibleMesuree(t), dr: t.sl, effectiveMetres: Math.max(0, metres - reduction) };
}

/** La règle des Dégâts de chute du cœur de `cat` (fiche `chute`). LDB 15 l.80, l.84 ; CRB 037 l.45 */
export const degatsDeChute = (cat: Catalogue) => garanti(entreeDe('regles', 'chute', cat)?.degatsDeChute, 'chute', 'Dégâts de chute');

/** CHUTE de `metres` appliquée à UN combattant : FOYER UNIQUE de la formule (`degatsDeChute`) dans tout `src/**`. Le dé
 *  de la règle entre PAR PARAMÈTRE (#1508), 0 quand elle n'en a pas ; `perdre` retire les Blessures, réduites par le seul
 *  Bonus d'Endurance. Rend ce que la règle ajoute au-delà de ce Bonus, que l'op `fall` joue, `null` en deçà. */
export function applyFall(
  c: Combatant, metres: number, de: number, perdre: (blessures: number, mitigation: MitigationDesBlessures) => void, cat: Catalogue = catalogueDuProcessus(),
): ReturnType<typeof degatsDeChute>['auDelaDuBE'] | null {
  const { parMetre, auDelaDuBE } = degatsDeChute(cat);
  const be = Math.floor(effectiveChar(c, 'endurance', cat) / 10);
  const blessures = Math.max(0, parMetre * Math.max(0, metres) + de - be);
  perdre(blessures, { pa: 'ignores', be: 'deduit' });
  return blessures > be ? auDelaDuBE : null;
}
