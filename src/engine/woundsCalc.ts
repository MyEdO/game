/**
 * Résolveur de Blessures d'un COUP D'ARME — `woundsFromHit`. Module FEUILLE, hors du cycle de
 * `combat.ts` (pour être réutilisable SANS cycle par `ops.ts` : `op:'wounds'` en « mode coup d'arme » y délègue, et
 * `combat.ts` le ré-exporte pour ses importeurs). N'importe QUE des modules feuilles (characteristics,
 * mitigation, qualities, armourBypass) — aucune dépendance vers `ops`/`combat`.
 */
import { itemCapability } from './capabilities';
import { objetSourceDeLArme } from './weaponLoad';
import type { Weapon, Combatant, HitLocation } from './types';
import { bonus, bonusDeForce, effectiveChar, effectiveArmourAt, forceDuPorteur } from './characteristics';
import { effectiveWeaponDamage } from './weaponDamage';
import { bypassedAP } from './armourBypass';
import { qualitySum, qualityArmourBypasses, weaponPassiveOps } from './qualities/dispatch';
import { groupMatch, groupesDe } from './groups';
import type { GameOp } from './ops';
import { blessuresInfligeesPar, reductionDesDegats } from './mitigation';
import { degatsAttenues, paContreLesTypes, typesDeLArme } from './typesDeDegats';
import { isStructure, structureImmune, siegeMultiplier, structureEnduranceMult } from './structures';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/**
 * Blessures infligées par un coup : `totalDamage` (Dégâts d'arme + DR + qualités) moins le Bonus
 * d'Endurance et les PA EFFECTIFS à la `location` (armure portée/naturelle + `extraAP`, dont `paMagiquesDuCoup`, matériau
 * ignoré PUIS retrait plat, LDB 62 l.270). `minWounds` = plancher (1 pour un PERSONNAGE — garantit
 * Robuste LDB 10 ; 0 pour un NAVIRE, MDG 13 l.605 : un coup trop faible peut ricocher sur la coque).
 *
 * STRUCTURE de siège (ADE II 8) : on greffe l'Atout Siège data-driven (cf. `engine/structures`). Une arme
 * IMPARABLE (Résistant/Impénétrable/Bélier hors-porte) inflige 0 ; sinon le TOTAL de Dégâts est doublé par
 * Siège AVANT le Bonus d'Endurance (RAW « le double des dégâts »), et le plancher passe à 0 (un coup trop
 * faible ne raye pas la structure — comme une coque). Sans PA, l'`effectiveArmour` d'une structure vaut 0.
 *
 * `attaquant` : sa Taille compte le Bonus d'Endurance d'une STRUCTURE (`structureEnduranceMult`, `AA 10 l.98`), ses
 * Groupes ce qu'un objet de la cible divise (`blessuresInfligeesPar`, ADE II 04 l.468). REQUIS (jamais omis à l'appel) :
 * `undefined` est une valeur qui se PASSE, et `effectiveSize` la rabat alors sur Moyenne (`LDB 14 l.128`).
 */
export function woundsFromHit(
  weapon: Weapon | undefined, target: Combatant, location: HitLocation | undefined, totalDamage: number,
  extraAP = 0, minWounds = 1, attaquant: Combatant | undefined, cat: Catalogue = catalogueDuProcessus(),
  paMagiquesDuCoup = 0,
): number {
  // Engin de siège INERTE (AA 10 l.136-193) : le RAW ne lui donne aucune Blessure → NON-DESTRUCTIBLE (immune).
  // On le neutralise en tuant son équipage, jamais en le frappant. (≠ structure/véhicule, qui NE sont PAS `inert`.)
  if (target.inert) return 0;
  if (isStructure(target)) {
    if (weapon && structureImmune(weapon, target, cat)) return 0;
    if (weapon) totalDamage *= siegeMultiplier(weapon, target, cat);
    minWounds = 0;
  }
  // LDB 62 l.327 ; CRB 086 l.304
  const passifs = weaponPassiveOps(weapon, cat);
  const dommages = passifs.filter((op): op is Extract<GameOp, { op: 'weaponDamageMod' }> => op.op === 'weaponDamageMod');
  if (dommages.some((op) => op.sansMinimumDeBlessure)) minWounds = 0;
  const types = location && weapon ? typesDeLArme(weapon, cat) : [];
  if (location) totalDamage = degatsAttenues(target, location, types, totalDamage, cat);
  totalDamage -= reductionDesDegats(target, cat);
  // `AA 10 l.98` — le BE d'une Structure se compte une fois de plus par catégorie de Taille au-dessus de
  // l'attaquant (Atout Siège exempté) ; hors Structure le multiplicateur vaut 1.
  const tb = bonus(effectiveChar(target, 'endurance', cat)) * structureEnduranceMult(weapon, target, attaquant?.size, cat);
  // PA bruts = armure portée/naturelle + PA temporisés de sort + PA conférés par l'arme d'opposition
  // (`extraAP`). `location` ABSENTE (STRUCTURE inanimée, ADE II 8 : pas de Localisation) → aucune armure
  // de pièce (une structure a 0 PA partout) : le terme d'armure vaut 0.
  const rawAP = (location ? effectiveArmourAt(target, location, cat, weapon?.type) : 0) + extraAP;
  // ORDRE (LDB 62 l.270) : bypass (`weapon.bypass` — Épée de justice → 'all', etc. — et les bypass de
  // qualité, ex. Perforante) sur le reliquat AVANT le retrait plat (`armourReduction`) — jamais l'inverse.
  let ap = rawAP;
  if (location && weapon) {
    for (const b of [weapon.bypass, ...qualityArmourBypasses(weapon, cat)]) ap = Math.max(0, ap - bypassedAP(target, location, b, ap, cat, weapon.type, paMagiquesDuCoup));
  }
  if (weapon) ap = Math.max(0, ap - qualitySum(weapon, 'armourReduction', cat));
  if (location) ap = paContreLesTypes(target, location, { bruts: rawAP, restants: ap }, types, cat); // HEPG 09 l.82-85
  const effAP = dommages.some((op) => op.armureDoublee) ? ap * 2 : ap; // LDB 62 l.327 ; CRB 086 l.304
  const facteur = passifs.reduce((n, op) => (op.op === 'multiplieLesBlessures' && groupMatch(op.envers.id, groupesDe(target, cat), cat) ? n * op.facteur : n), 1); // ADE II 04 l.245
  return blessuresInfligeesPar(attaquant, target, facteur * Math.max(minWounds, totalDamage - (tb + effAP)), cat);
}

/** `arme` est-elle un objet qui vient à bout d'une porte ou d'un mur (`dissoutLObstacle`). VDM 03 l.752 */
export function dissoutLObstacle(actor: Combatant, arme: Weapon | undefined): boolean {
  const objet = arme && objetSourceDeLArme(actor, arme);
  return !!objet && itemCapability(objet, 'dissoutLObstacle');
}

/** Les Blessures qu'inflige `actor` à un objet noté BE et B (une porte, une corde) au DR `sl`, au plancher 0 : le Bonus de
 *  Force à mains nues, la moitié des Dégâts de l'arme `arme` sinon. EDO 11 l.91-95 ; décision de l'orchestrateur
 *  (2026-11-03, #3059) : avec une arme, ⌊dégâts de l'arme ÷ 2⌋ au lieu du Bonus de Force. */
export function degatsDEnfoncement(actor: Combatant, arme: Weapon | undefined, sl: number, be: number, reste: number): number {
  if (dissoutLObstacle(actor, arme)) return reste;
  return Math.max(0, sl + (arme ? Math.floor(effectiveWeaponDamage(arme, forceDuPorteur(actor)) / 2) : bonusDeForce(actor)) - be);
}
