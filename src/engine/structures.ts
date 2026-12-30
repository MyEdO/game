/**
 * Structures DESTRUCTIBLES de siège (ADE II 26-29 « Le théâtre de la guerre ») comme `Combatant` à PV —
 * module FEUILLE. Calqué sur `engine/vehicle.ts` (coque inerte) : une structure (`structures.json`) devient
 * une cible inanimée à Blessures qui encaisse les Dégâts par la langue UNIQUE `woundsFromHit`/`GameOp`. RAW
 * dit lui-même que Structure / Véhicule / Navire suivent le MÊME modèle Endurance/Blessures (AA 76 l.7, AA 77 l.24).
 *
 * Trois Atouts data-driven greffés sur le résolveur de Blessures (`woundsCalc`) — JAMAIS de code par-nom :
 *  - **Siège** (atout d'ARME, ADE II 29 l.183) : « inflige le double des dégâts aux structures physiques ».
 *    Lu sur l'arme par sa capacité de qualité `siege` (`qualities.json`).
 *  - **Résistant** (atout de STRUCTURE, ADE II 29 l.187) : « ne peuvent pas être abîmées par une Arme à distance sans
 *    l'Atout Siège » — le corps à corps passe. Capacité de trait `structResistant` (`traits.json`).
 *  - **Impénétrable** (atout de STRUCTURE, ADE II 29 l.191) : « ne peuvent pas être abîmées par une Arme sans l'Atout
 *    Siège » — toute arme. Capacité de trait `structImpenetrable` (namespace DISTINCT de la qualité d'armure
 *    LDB 63 « Impénétrable », `impenetrableAt` : ici c'est un Trait `impenetrable-structure`).
 *  - **Bélier** (ADE II 29 l.140) : « n'infligent des dégâts qu'aux portes » — capacité de qualité `ram`.
 *
 * N'importe JAMAIS `combat`/`ops` (`woundsCalc` peut le greffer).
 */
import type { Combatant, Weapon, StructureData } from './types';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { traitsSansTirage } from './statEntry';
import { indiceSurLeProfil } from './formule';
import { resolveQualities, type QualityCarrier } from './qualities/dispatch';
import { hasCapability } from './capabilities';
import { traitCapability } from './traits/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { CARACTERISTIQUE_D_OBJET, inanimateCombatant } from './inanimate';
import { estNavire, isVehicle, seDeplace } from './coque';
import { defenseurImmobile } from './shipBuild';
import { chebyshev } from './grid';
import { sizeGap, type SizeCategory } from './size';

/** Cette cible est-elle une STRUCTURE de siège (`bodyShape:'structure'`) ? Prédicat NOMMÉ (source UNIQUE —
 *  jamais un littéral `'structure'` dispersé) : une structure est inerte (Tableau de Localisation propre,
 *  Psychologie ignorée) et porte les Atouts Résistant/Impénétrable. */
export function isStructure(c: Pick<Combatant, 'bodyShape'>): boolean {
  return c.bodyShape === 'structure';
}

/** Emplacement d'artillerie de siège (`bodyShape:'engin'`) — affût servi par un équipage (≠ 'structure' = mur/porte). */
export function isEngin(c: Pick<Combatant, 'bodyShape'>): boolean {
  return c.bodyShape === 'engin';
}

/** Objet noté BE et B (`bodyShape:'objet'`), qui se brise : une ligne de grappin. EDO 80 l.13-17 ; MSRC 43 l.70 */
export function isObjet(c: Pick<Combatant, 'bodyShape'>): boolean {
  return c.bodyShape === 'objet';
}

/** Nature d'AUTHORING d'une structure (posable sur une arête, comme cloison ou fermeture) : `edgeKind`
 *  s'il diverge du `kind` mécanique (Herse — Bélier n'y applique pas, cf. `structures-aa.test.ts`, mais
 *  se pose comme une fermeture), sinon `kind`. */
export function structureEdgeKind(s: Pick<StructureData, 'kind' | 'edgeKind'>): 'porte' | 'mur' {
  return s.edgeKind ?? s.kind;
}

/** La structure est-elle un MATÉRIAU DE MUR posable sur une arête (sélecteur de l'outil Cloison) ? */
export function isWallEdgeStructure(s: StructureData): boolean {
  return structureEdgeKind(s) === 'mur';
}

/** La structure est-elle une FERMETURE posable sur une arête (sélecteur de l'outil Porte) ? */
export function isDoorEdgeStructure(s: StructureData): boolean {
  return structureEdgeKind(s) === 'porte';
}

/** Cette cible est-elle un OBJET INANIMÉ (pas une créature) — STRUCTURE de siège (ADE II 29), VÉHICULE-coque
 *  (navire/chariot/barge, MDG), objet noté BE et B (`isObjet`, EDO 80 l.13) ou pièce SERVIE explicitement inerte
 *  (`inert`, ex. un affût d'artillerie) ? Source
 *  UNIQUE et NOMMÉE du « c'est un objet » : aucune réaction de combat (ni Parade/Esquive, ni Localisation, ni
 *  Engagement). La DESTRUCTION reste, elle, par-type (Siège ×2 propre aux structures, Critiques navals propres
 *  aux véhicules) → garder `isStructure`/`isVehicle` à ces sites-là. */
export function isInanimate(c: Pick<Combatant, 'bodyShape' | 'inert'>): boolean {
  return isStructure(c) || isVehicle(c) || isObjet(c) || !!c.inert;
}

/** Une attaque de mêlée touche-t-elle `cible` d'office, `emplacement` visé ou non : un objet inanimé à l'arrêt, sans visée ; un
 *  navire, toujours ; un véhicule que son conducteur défend (`defenseurImmobile`), jamais. AA 77 l.5 ; EDOC 047 l.5 ; SWC 05 l.49 ;
 *  MDG 68 l.47 ; EW 19 l.116 ; DPG 28 l.23 */
export const toucheeDOffice = (cible: Combatant, emplacement: object | undefined, cat: Catalogue): boolean =>
  isInanimate(cible) && !defenseurImmobile(cible, cat) && (estNavire(cible, cat) || (!seDeplace(cible) && !emplacement));

/** `c` est-il une créature vivante : ni Mort-vivant (le Trait, pas le Groupe du bestiaire), ni objet inanimé ?
 *  LDB 85 l.170 ; Middenheim 38 l.11 ; CRB 115 l.96, l.198 */
export function vivante(c: Pick<Combatant, 'bodyShape' | 'inert' | 'traits'>, cat: Catalogue): boolean {
  return !isInanimate(c) && !traitCapability(c.traits, 'undead', cat);
}

/** Ce porteur peut-il lancer un Test de ce sujet ? Un objet inanimé ne lance que le Test de sa Caractéristique
 *  d'objet, sans Compétence. MDG 54 l.86 ; MDG 62 l.15, MDG 69 l.15 ; MDG 91 l.50 */
export function peutLancerLeTest(c: Pick<Combatant, 'bodyShape' | 'inert'>, sujet: SujetDuJet): boolean {
  return !isInanimate(c) || (!sujet.skill && sujet.characteristic === CARACTERISTIQUE_D_OBJET);
}

/** `weapon` porte-t-elle l'Atout de siège `cap` ? ADE II 29 l.187 */
export function weaponHasCap(weapon: QualityCarrier | undefined, cap: 'siege' | 'ram', cat: Catalogue): boolean {
  return resolveQualities(weapon, cat).some((r) => !!r.caps?.[cap]);
}

/** Catégorie physique de la structure cible (`porte`/`mur`), lue dans le catalogue par son `id` (posé sur
 *  `creatureId` au build) — pour la règle « Bélier : portes uniquement ». `undefined` si la cible n'est pas
 *  une structure du catalogue. */
function structureKind(target: Combatant, cat: Catalogue): 'porte' | 'mur' | undefined {
  return entreeDe('structures', target.creatureId, cat)?.kind;
}

/** Catégorie de Taille de la structure cible, lue dans le CATALOGUE par son `id` (posé sur `creatureId`
 *  au build) — même patron que `structureKind`. Elle n'est JAMAIS portée par le `Combatant` : `Combatant.size`
 *  est le Trait Taille d'une créature (LDB 85 l.344), lu par le mod de Tir, l'empreinte de grille, le
 *  multiplicateur de Dégâts, le Test de Force opposé et la Peur/Terreur — un mur n'entre dans aucun de ces
 *  comptes (AA 77 l.5 : toute attaque au corps à corps contre une Structure touche automatiquement).
 *  `undefined` si la cible n'est pas une structure du catalogue. */
export function structureTaille(target: Pick<Combatant, 'bodyShape' | 'creatureId'>, cat: Catalogue = catalogueDuProcessus()): SizeCategory | undefined {
  if (!isStructure(target)) return undefined;
  return entreeDe('structures', target.creatureId, cat)?.size;
}

/** ADE II 29 l.140 */
export function ramVsNonDoor(weapon: Pick<Weapon, 'qualities'> | undefined, target: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return weaponHasCap(weapon, 'ram', cat) && structureKind(target, cat) !== 'porte';
}

/** ADE II 29 l.187/191 */
export function structureImmune(weapon: Weapon | undefined, target: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const siege = weaponHasCap(weapon, 'siege', cat);
  if (!siege && hasCapability(target, 'structImpenetrable', cat)) return true;
  if (!siege && weapon?.type === 'distance' && hasCapability(target, 'structResistant', cat)) return true;
  return false;
}

/** ADE II 29 l.183 */
export function siegeMultiplier(weapon: QualityCarrier | undefined, target: Pick<Combatant, 'bodyShape'>, cat: Catalogue = catalogueDuProcessus()): number {
  return isStructure(target) && weaponHasCap(weapon, 'siege', cat) ? 2 : 1;
}

/** AA 77 l.7 ; LDB 14 l.126 */
export function structureEnduranceMult(
  weapon: Pick<Weapon, 'qualities'> | undefined,
  target: Pick<Combatant, 'bodyShape' | 'creatureId'>,
  attackerSize: SizeCategory | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  if (!isStructure(target) || weaponHasCap(weapon, 'siege', cat)) return 1;
  return 1 + Math.max(0, sizeGap(structureTaille(target, cat), attackerSize, cat));
}

/** Les DEUX cases bordant l'arête d'une structure (ses deux FACES) — calque `parapetTilesAbove` au sol
 *  (z de l'arête). Une arête N borde `(x,y)` (intérieur) ET `(x,y-1)` (extérieur) ; E borde `(x,y)` et
 *  `(x+1,y)` ; une cloison diagonale n'a qu'une case. Vide si la structure ne porte pas d'arête. */
export function structureFaceCells(c: Pick<Combatant, 'structureEdge'>): { x: number; y: number }[] {
  const e = c.structureEdge;
  if (!e) return [];
  if (e.side === 'N') return [{ x: e.x, y: e.y }, { x: e.x, y: e.y - 1 }];
  if (e.side === 'E') return [{ x: e.x, y: e.y }, { x: e.x + 1, y: e.y }];
  return [{ x: e.x, y: e.y }];
}

/** Case de VISÉE d'une structure depuis `from` : sa FACE la plus proche de l'attaquant. C'est la seule
 *  par laquelle la Ligne de Vue n'est PAS coupée par l'arête de la structure ELLE-MÊME (on voit/frappe la
 *  face d'un mur depuis son côté ; on ne « voit pas à travers » jusqu'à la case derrière). Repli sur `pos`
 *  (structure sans arête / fixture de test). Réutilisé par l'IA (cible la porte) ET la résolution (LdV de tir). */
export function structureAimCell(from: { x: number; y: number }, target: Pick<Combatant, 'structureEdge' | 'pos'>): { x: number; y: number } {
  const faces = structureFaceCells(target);
  if (!faces.length) return target.pos ?? from;
  const cheb = (p: { x: number; y: number }) => chebyshev(p, from);
  return faces.reduce((best, f) => (cheb(f) < cheb(best) ? f : best));
}

/** L'id du combattant de la structure posée sur l'arête `w` d'une scène. */
export const idDeLaStructure = (w: { x: number; y: number; side: string; z?: number }): string => `structure-${w.x}-${w.y}-${w.side}-${w.z ?? 0}`;

/** Adaptateur de `inanimateCombatant` (builder UNIQUE des objets inanimés) pour une structure de siège
 *  (`structures.json`). `E = BE × 10` (la table ADE II donne le Bonus d'Endurance ⇒ `bonus(E)` retrouve
 *  `BE`) ; `wounds = Blessures`. Les Atouts Résistant/Impénétrable sont posés en `traits` (lus par
 *  `hasCapability` dans `structureImmune`). */
export function structureCombatant(struct: StructureData, id = `structure-${struct.id}`, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const c = inanimateCombatant({
    id,
    label: struct.label,
    refId: struct.id, // clé du catalogue (porte/mur) — lue par `structureKind`
    bodyShape: 'structure',
    hull: { e: struct.char.BE * 10, woundsB: struct.char.B }, // ADE II donne le Bonus d'Endurance ⇒ E = BE × 10 (verbatim)
  }, cat);
  c.traits = traitsSansTirage(struct.traits, { id, indice: indiceSurLeProfil(c, cat) }, cat);
  return c;
}
