/**
 * Règles de déplacement étendu — Livre de base, ch.15 « Déplacement ».
 */
import { RNG } from './dice';
import { effectiveChar } from './characteristics';
import type { MitigationDesBlessures } from './faits';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty, type EffectSource } from './types';
import { easeDifficulty, rollTest, cibleMesuree, type CibleMesuree, type JetDeTest, type JetPose } from './tests';
import { effectiveMovement } from './encumbrance';
import { casesDansLaPortee, casesDansLaPorteeSansPlancher, enUnites } from './grid';
import type { Echelle } from '../geometry/grid';
import { getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { issueDeTest } from './issueDeTest';
import { slBonus } from './formule';
import { blessuresInfligeesPar, degatsReduits, incomingDamageNullified, type SourceDeDegats } from './mitigation';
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
export const METRES_PAR_POINT = { marche: 2, course: 4 } as const;

/** Distance du Tour de Course en cases : les `metresDuMouvement` du Mouvement du tour (0 : la Course seule) plus la Course
 *  `4·course` mètres (× `runMult`, `runMultiplier`) `+ DR`, en portée stricte à l'échelle `echelle`. LDB 15 l.41 ;
 *  CRB 035 l.37. `dr` 0 = distance NOMINALE, avant le jet. SOURCE UNIQUE de l'issue du Test et de la zone affichée. */
export function distanceDeCourse(metresDuMouvement: number, course: number, runMult: number, dr: number, echelle: Echelle): number {
  return casesDansLaPorteeSansPlancher(metresDuMouvement + METRES_PAR_POINT.course * course * runMult + dr, echelle);
}

/**
 * Portée d'une CHARGE, en cases : la Course `4·M` mètres (× `runMult`), plancher d'une case, à l'échelle
 * `echelle`. LDB 15 l.35-37 ; LDB 15 l.18-31. `runMult` = multiplicateur de Course dû aux Traits
 * (`runMultiplier`, Bond/Foulée/Rampant), passé par l'appelant pour garder ce module libre de la donnée. `perdusM`
 * mètres ôtés, sans descendre sous la Marche. DPG 34 l.325
 */
export function chargeReach(movement: number, runMult: number, echelle: Echelle, perdusM = 0): number {
  const course = METRES_PAR_POINT.course * movement * runMult;
  return casesDansLaPortee(Math.max(Math.min(course, METRES_PAR_POINT.marche * movement), course - perdusM), echelle);
}

/** Mètres ajoutés au saut libre pour la distance MAXIMALE qu'on peut tenter au prix du Test de la fiche `saut`
 *  (`maison`, #6021). LDB 15 l.76 */
const ALLONGE_DU_SAUT_TENTE_M = 2;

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
  const tente = cases(movement / 3 + ALLONGE_DU_SAUT_TENTE_M);
  return { libre: cases(movement / 3), reussi: tente, max: tente };
}

/** Le DR que demande un saut de `metres` à un corps de Mouvement `movement` : le premier dont `perSL` couvre ce qui
 *  dépasse le Mouvement, 0 quand la réussite suffit. CRB 032 l.39 */
export function drDuSaut(movement: number, metres: number, cat: Catalogue): number {
  const mesure = sautAuMouvement(cat);
  if (!mesure || metres <= movement) return 0;
  const { every, amount, apresLePremier } = mesure.perSL;
  return every * Math.ceil((metres - movement) / amount) + (apresLePremier ? 1 : 0);
}

/** La Difficulté d'un saut de Difficulté `base` pour un corps de Mouvement `movement`. CRB 032 l.23 */
export function difficulteDuSaut(base: Difficulty, movement: number, cat: Catalogue): Difficulty {
  const mesure = sautAuMouvement(cat);
  if (!mesure) return base;
  return easeDifficulty(base, movement <= mesure.plusDurJusqua ? -1 : movement >= mesure.plusFacileDes ? 1 : 0);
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
 * `echelleDeMarche` m de Marche (`noyau/mount.ts`) ; à ½ vitesse, franchir `metres` de dénivelé en dépense
 * `2·metres` (arrondi supérieur — un dénivelé entamé coûte une case pleine). Pur.
 */
export function climbMovementCost(metres: number, echelleDeMarche: Echelle): number {
  return enUnites(2 * Math.max(0, metres), echelleDeMarche, Math.ceil);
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
  const reduction = (t.success ? aLaReussite : 0) + slBonus({ issue: issueDeTest(t, { requis: 0 }, cat) }, perSL);
  return { success: t.success, roll: t.roll, ...cibleMesuree(t), dr: t.sl, effectiveMetres: Math.max(0, metres - reduction) };
}

/** La règle des Dégâts de chute du cœur de `cat` (fiche `chute`). LDB 15 l.80, l.84 ; CRB 037 l.45 */
export const degatsDeChute = (cat: Catalogue) => garanti(entreeDe('regles', 'chute', cat)?.degatsDeChute, 'chute', 'Dégâts de chute');

/** La hauteur dont tombe le cavalier d'une monture de Taille `taille`, en mètres. AA 09 l.114 */
export function hauteurDeSelle(taille: SizeCategory | undefined, cat: Catalogue): number {
  const { metres, auDelaDe, metresParCran } = garanti(entreeDe('regles', 'tomber-d-une-monture', cat)?.desarconnement, 'tomber-d-une-monture', 'hauteur de la chute');
  return metres + metresParCran * Math.max(0, sizeGap(taille, auDelaDe, cat));
}

/** Ce que pose une chute (`applyFall`), Test ou op, dit cette règle pour source. LDB 15 l.80 ; CRB 037 l.45 */
export const SOURCE_DE_CHUTE: EffectSource = { kind: 'regle', id: 'chute' };

/** Tolérance flottante d'une hauteur mesurée, en mètres. */
const EPSILON_M = 1e-9;

/** CHUTE de `metres`, comptés entiers, appliquée à UN combattant : FOYER UNIQUE de la formule (`degatsDeChute`) dans tout
 *  `src/**`. LDB 15 l.80 ; LDB 85 l.134 ; CRB 037 l.45 ; VDM 06 l.315. Le dé de la règle entre PAR PARAMÈTRE (#1508), 0 quand elle n'en a pas ;
 *  `perdre` retire les Blessures, réduites par les atténuations du tombant et par le seul Bonus d'Endurance, augmenté de `ajoutAuBE` (LDB 43 l.107). Rend ce que la règle ajoute au-delà de ce Bonus, que l'op `fall` joue, `null` en deçà. */
export function applyFall(
  c: Combatant, metres: number, de: number, perdre: (blessures: number, mitigation: MitigationDesBlessures) => void, cat: Catalogue = catalogueDuProcessus(), ajoutAuBE = 0,
): ReturnType<typeof degatsDeChute>['auDelaDuBE'] | null {
  const { parMetre, auDelaDuBE, typeDeDegats } = degatsDeChute(cat);
  const source: SourceDeDegats = { types: [typeDeDegats.id], magique: false, provenance: 'autre' };
  const be = Math.floor(effectiveChar(c, 'endurance', cat) / 10) + ajoutAuBE;
  const { degats, sansBlessure } = degatsReduits(c, parMetre * Math.floor(Math.max(0, metres) + EPSILON_M) + de, source, cat, true);
  const blessures = sansBlessure || incomingDamageNullified(c, source, cat) ? 0 : Math.max(0, degats - be);
  perdre(blessuresInfligeesPar(undefined, c, blessures, cat), { pa: 'ignores', be: 'deduit' });
  return blessures > be ? auDelaDuBE : null;
}
