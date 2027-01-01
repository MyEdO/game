/**
 * Règles de déplacement étendu — Livre de base, ch.15 « Déplacement ».
 */
import type { MitigationDesBlessures } from './faits';
import type { Combatant, Difficulty, EffectSource } from './types';
import { easeDifficulty, cibleMesuree, type CibleMesuree, type JetPose } from './tests';
import { effectiveMovement } from './encumbrance';
import { casesDansLaPortee, casesDansLaPorteeSansPlancher, enUnites } from './grid';
import { estContinue, type Echelle } from '../geometry/grid';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { issueDeTest } from './issueDeTest';
import { slBonus } from './formule';
import { blessuresInfligeesPar, bonusContreLesDegats, degatsReduits, incomingDamageNullified, type SourceDeDegats } from './mitigation';
import { hasLeap } from './traits/dispatch';
import { sizeGap, type SizeCategory } from './size';

/**
 * Le plus PETIT Mouvement effectif (`effectiveMovement`) des membres fournis ; liste vide → 0, plancher
 * 0. LDB 51 l.193. LOI UNIQUE, paramétrée par la LISTE : c'est l'APPELANT qui décide qui compte (le
 * voyage prend les vivants, la portée de saut du groupe sa propre population). PUR.
 */
export function slowestMovement(membres: readonly Combatant[], mouvementDe: (c: Combatant) => number = effectiveMovement): number {
  return membres.length ? Math.max(0, Math.min(...membres.map((c) => mouvementDe(c)))) : 0;
}

/** Les mètres d'un point de Mouvement en un tour, à chaque allure de la table. LDB 15 l.18-31 ; CRB 035 l.11-25 */
export const metresParPointDeMouvement = (cat: Catalogue) => garanti(entreeDe('regles', 'mouvement', cat)?.metresParPoint, 'mouvement', 'mètres par point de Mouvement');

/** Distance du Tour de Course en cases : les `metresDuMouvement` du Mouvement du tour (0 : la Course seule) plus la Course
 *  `4·course` mètres (× `runMult`, `runMultiplier`) `+ DR`, en portée stricte à l'échelle `echelle`. LDB 15 l.41 ;
 *  CRB 035 l.37. `dr` 0 = distance NOMINALE, avant le jet. SOURCE UNIQUE de l'issue du Test et de la zone affichée. */
export function distanceDeCourse(metresDuMouvement: number, course: number, runMult: number, dr: number, echelle: Echelle, cat: Catalogue): number {
  return casesDansLaPorteeSansPlancher(metresDuMouvement + metresParPointDeMouvement(cat).course * course * runMult + dr, echelle);
}

/**
 * Portée d'une CHARGE, en cases : la Course `4·M` mètres (× `runMult`), plancher d'une case, à l'échelle
 * `echelle`. LDB 15 l.35-37 ; LDB 15 l.18-31. `runMult` = multiplicateur de Course dû aux Traits
 * (`runMultiplier`, Bond/Foulée/Rampant), passé par l'appelant pour garder ce module libre de la donnée. `perdusM`
 * mètres ôtés, sans descendre sous la Marche. DPG 34 l.325
 */
export function chargeReach(movement: number, runMult: number, echelle: Echelle, cat: Catalogue, perdusM = 0): number {
  const parPoint = metresParPointDeMouvement(cat);
  const course = parPoint.course * movement * runMult;
  return casesDansLaPortee(Math.max(Math.min(course, parPoint.marche * movement), course - perdusM), echelle);
}

/** Ce que la réussite du Test, puis chaque DR, ajoute au saut libre, et ce qu'un corps tente au plus au-delà. LDB 15 l.76 */
const allongeDuSaut = (cat: Catalogue) => garanti(entreeDe('regles', 'saut', cat)?.allongeDuSaut, 'saut', 'allonge du saut');

const sautAuMouvement = (cat: Catalogue) => entreeDe('regles', 'saut', cat)?.sautAuMouvement;

/** Le Mouvement dont `c` saute : doublé par Bond quand la fiche `saut` mesure la distance au Mouvement.
 *  LDB 15 l.76 ; LDB 85 l.63 ; CRB 032 l.39 ; CRB 115 l.37 */
export const mouvementDeSaut = (c: Combatant, cat: Catalogue): number =>
  effectiveMovement(c, cat) * (sautAuMouvement(cat) && hasLeap(c.traits, cat) ? 2 : 1);

/** Les portées de saut d'un corps de Mouvement `movement`, en cases, en portée stricte à l'échelle `echelle` :
 *  `libre` sans Test, `reussi` à la réussite du Test, `max` au DR le plus haut. LDB 15 l.76 ; CRB 032 l.39 */
export function porteesDuSaut(movement: number, echelle: Echelle, cat: Catalogue): { libre: number; reussi: number; max: number } {
  const cases = (metres: number) => casesDansLaPorteeSansPlancher(metres, echelle);
  const mesure = sautAuMouvement(cat);
  if (mesure) return { libre: 0, reussi: cases(movement), max: cases(mesure.plafond * movement) };
  const libre = movement / 3, { aLaReussiteCm, auPlusM } = allongeDuSaut(cat);
  return { libre: cases(libre), reussi: cases(libre + aLaReussiteCm / 100), max: cases(libre + auPlusM) };
}

/** Le DR que demande un saut de `metres` à un corps de Mouvement `movement` : le premier qui couvre ce qui dépasse la
 *  distance de la réussite, 0 quand elle suffit. LDB 15 l.76 ; CRB 032 l.39 */
export function drDuSaut(movement: number, metres: number, cat: Catalogue): number {
  const mesure = sautAuMouvement(cat);
  if (!mesure) {
    const allonge = Math.round((metres - movement / 3) * 100);
    const { aLaReussiteCm, parDRCm } = allongeDuSaut(cat);
    return allonge <= aLaReussiteCm ? 0 : Math.ceil(allonge / parDRCm);
  }
  if (metres <= movement) return 0;
  const { every, amount, apresLePremier } = mesure.parDR;
  return every * Math.ceil((metres - movement) / amount) + (apresLePremier ? 1 : 0);
}

/** Le Test de qui rattrape un sauteur sur un échec à 0 DR, `undefined` sans règle. CRB 032 l.21 */
export const rattrapageDuSaut = (cat: Catalogue) => sautAuMouvement(cat)?.rattrapage.test;

/** La Difficulté d'un saut de Difficulté `base` pour un corps de Mouvement `movement`. CRB 032 l.23 */
export function difficulteDuSaut(base: Difficulty, movement: number, cat: Catalogue): Difficulty {
  const mesure = sautAuMouvement(cat);
  if (!mesure) return base;
  return easeDifficulty(base, movement <= mesure.plusDurJusqua ? -1 : movement >= mesure.plusFacileDes ? 1 : 0);
}

/** Surface d'escalade fermée à qui n'a ni le Talent Grimpeur ni de quoi l'accrocher. LDB 15 l.57 ; LDB 74 l.45 */
export function surfaceClimbImpossible(requiresGrimpeur: boolean, sesMoyens: boolean): boolean {
  return requiresGrimpeur && !sesMoyens;
}

/** Coût en cases de Mouvement pour gravir `metres` de hauteur à l'échelle `echelleDeMarche` de sa Marche
 *  (`noyau/mount.ts`), une case entamée comptée pleine. LDB 15 l.55 ; CRB 032 l.13 */
export function climbMovementCost(metres: number, echelleDeMarche: Echelle): number {
  return enUnites(2 * Math.max(0, metres), echelleDeMarche, Math.ceil);
}

/** Les mètres de dénivelé que gravit `mouvement` à la moitié de sa vitesse (`climbMovementCost`). LDB 15 l.55 ; CRB 032 l.13 */
export const metresGravis = (mouvement: number, echelleDeMarche: Echelle): number =>
  (mouvement * (estContinue(echelleDeMarche) ? echelleDeMarche.metresParUnite : echelleDeMarche)) / 2;

/** Issue rangée d'une chute volontaire : le jet (cible mesurée) et la hauteur effective. */
export type IssueDeChute = { success: boolean; roll: number; dr: number; effectiveMetres: number } & CibleMesuree;
/** PROJECTION PURE d'un jet posé (`JetPose`) sur l'issue d'une chute volontaire, réduite par la `reductionDeChute` de la
 *  fiche `chute` sous `cat`. SÉPARE le jet de sa lecture : le règlement de la bande de chute (`noyau/gesteDArete.ts`) la
 *  joue sur la rangée jetée, influences comprises, sans recopier la formule. LDB 15 l.82 ; CRB 032 l.43 */
export function fallFromTest(t: JetPose, metres: number, cat: Catalogue): IssueDeChute {
  const { aLaReussite, parDR } = garanti(entreeDe('regles', 'chute', cat)?.reductionDeChute, 'chute', 'réduction de la chute');
  const reduction = (t.success ? aLaReussite : 0) + slBonus({ issue: issueDeTest(t, { requis: 0 }, cat) }, parDR);
  return { success: t.success, roll: t.roll, ...cibleMesuree(t), dr: t.sl, effectiveMetres: Math.max(0, metres - reduction) };
}

/** La règle des Dégâts de chute du cœur de `cat` (fiche `chute`). LDB 15 l.80, l.84 ; CRB 037 l.45 */
export const degatsDeChute = (cat: Catalogue) => garanti(entreeDe('regles', 'chute', cat)?.degatsDeChute, 'chute', 'Dégâts de chute');

/** La hauteur dont tombe le cavalier d'une monture de Taille `taille`, en mètres. AA 69 l.9 */
export function hauteurDeSelle(taille: SizeCategory | undefined, cat: Catalogue): number {
  const { metres, auDelaDe, metresParCran } = garanti(entreeDe('regles', 'tomber-d-une-monture', cat)?.desarconnement, 'tomber-d-une-monture', 'hauteur de la chute');
  return metres + metresParCran * Math.max(0, sizeGap(taille, auDelaDe, cat));
}

/** Ce que pose une chute (`applyFall`), Test ou op, dit cette règle pour source. LDB 15 l.80 ; CRB 037 l.45 */
export const SOURCE_DE_CHUTE: EffectSource = { kind: 'regle', id: 'chute' };

/** Tolérance flottante d'une hauteur mesurée, en mètres. */
const EPSILON_M = 1e-9;

/** CHUTE de `metres`, comptés entiers, appliquée à UN combattant : FOYER UNIQUE de la formule (`degatsDeChute`) dans tout
 *  `src/**`. LDB 15 l.80 ; LDB 85 l.134 ; CRB 037 l.45 ; VDM 39 l.74. Le dé de la règle entre PAR PARAMÈTRE (#1508), 0 quand elle n'en a pas ;
 *  `perdre` retire les Blessures, réduites par les atténuations du tombant et par le seul Bonus d'Endurance, augmenté de `ajoutAuBE` (LDB 43 l.107). Rend ce que la règle ajoute au-delà de ce Bonus, que l'op `fall` joue, `null` en deçà. */
export function applyFall(
  c: Combatant, metres: number, de: number, perdre: (blessures: number, mitigation: MitigationDesBlessures) => void, cat: Catalogue = catalogueDuProcessus(), ajoutAuBE = 0,
): ReturnType<typeof degatsDeChute>['auDelaDuBE'] | null {
  const { parMetre, auDelaDuBE, typeDeDegats } = degatsDeChute(cat);
  const source: SourceDeDegats = { types: [typeDeDegats.id], magique: false, provenance: 'autre' };
  const be = bonusContreLesDegats(c, cat, source) + ajoutAuBE;
  const { degats, sansBlessure } = degatsReduits(c, parMetre * Math.floor(Math.max(0, metres) + EPSILON_M) + de, source, cat, true);
  const blessures = sansBlessure || incomingDamageNullified(c, source, cat) ? 0 : Math.max(0, degats - be);
  perdre(blessuresInfligeesPar(undefined, c, blessures, cat), { pa: 'ignores', be: 'deduit' });
  return blessures > be ? auDelaDuBE : null;
}
