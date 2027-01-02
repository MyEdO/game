/**
 * Résolveur de Blessures d'un COUP D'ARME — `woundsFromHit`. Module FEUILLE, hors du cycle de
 * `combat.ts` (pour être réutilisable SANS cycle par `ops/blessures.ts` : `op:'wounds'` en « mode coup d'arme » y délègue, et
 * `combat.ts` le ré-exporte pour ses importeurs). N'importe QUE des modules feuilles (characteristics,
 * mitigation, qualities, armourBypass) — aucune dépendance vers `ops`/`combat`.
 */
import { itemCapability } from './capabilities';
import { objetSourceDeLArme } from './weaponLoad';
import type { Weapon, Combatant, HitLocation } from './types';
import {
  bonusDeForce,
  effectiveArmourAt,
  forceDuPorteur,
} from './characteristics';
import { enPlusParNiveau } from './combatFeatures/talents';
import { effectiveWeaponDamage } from './weaponDamage';
import { bypassedAP, ignoreLArmure, paIrreductiblesA } from './armourBypass';
import {
  qualityArmourBypasses,
  weaponPassiveOps,
  reductionDArmure,
} from './qualities/dispatch';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { MitigationDesBlessures } from './faits';
import { immuniteAuCoup } from './immunites';
import {
  attenuationsSubies,
  blessuresInfligeesPar,
  bonusContreLesDegats,
  incomingDamageNullified,
  degatsReduits,
  joueContre,
} from './mitigation';
import { degatsAttenues, paContreLesTypes, sourceDuCoup } from './typesDeDegats';
import { isEngin, isStructure, structureImmune, siegeMultiplier, structureEnduranceMult } from './structures';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { tailleCourante } from './size';

/** Ce que la touche de `weapon` par `attaquant` à la `location` de `target` laisse déduire de ses Dégâts : le Bonus
 *  d'Endurance et les PA, sauf ceux que l'arme ignore. ACE 33 l.89 ; DPG 34 l.167 */
export function mitigationDuCoup(weapon: Weapon | undefined, target: Combatant, location: HitLocation | undefined, attaquant: Combatant | undefined, cat: Catalogue): Exclude<MitigationDesBlessures, 'sans'> {
  const sansPA = !!weapon && [weapon.bypass, ...qualityArmourBypasses(weapon, cat)].includes('all') && !(location && paIrreductiblesA(target, location, cat));
  const sansBE = weaponPassiveOps(weapon, cat, { attaquant, cible: target }).some((op) => op.op === 'armourPierce' && op.ignoreBE);
  return { pa: sansPA ? 'ignores' : 'touches', be: sansBE ? 'ignore' : 'deduit' };
}

/**
 * Blessures infligées par un coup : `totalDamage` (Dégâts d'arme + DR + qualités) moins le Bonus
 * d'Endurance et les PA EFFECTIFS à la `location` (armure portée/naturelle + `extraAP`, dont `paMagiquesDuCoup`, matériau
 * ignoré PUIS retrait plat, LDB 62 l.268). `minWounds` = plancher (1 pour un PERSONNAGE — garantit
 * Robuste LDB 10 ; 0 pour un NAVIRE, MDG 68 l.41 : un coup trop faible peut ricocher sur la coque).
 *
 * STRUCTURE de siège (ADE II 29) : on greffe l'Atout Siège data-driven (cf. `engine/structures`). Une arme
 * IMPARABLE (Résistant/Impénétrable/Bélier hors-porte) inflige 0 ; sinon le TOTAL de Dégâts est doublé par
 * Siège AVANT le Bonus d'Endurance (RAW « le double des dégâts »), et le plancher passe à 0 (un coup trop
 * faible ne raye pas la structure — comme une coque). Sans PA, l'`effectiveArmour` d'une structure vaut 0.
 *
 * `dr` : le DR du coup, tout ce qu'en laisse une atténuation de mode `drSeul`, ce qu'en ôte une de mode `sansDR` ; un coup sans Test n'en a pas.
 * `attaquant` : sa Taille compte le Bonus d'Endurance d'une STRUCTURE (`structureEnduranceMult`, `AA 77 l.7`), ses
 * Groupes ce qu'un objet de la cible divise (`blessuresInfligeesPar`, ADE II 21 l.466). REQUIS (jamais omis à l'appel) :
 * `undefined` est une valeur qui se PASSE, et `effectiveSize` la rabat alors sur Moyenne (`LDB 14 l.126`).
 */
export function woundsFromHit(
  weapon: Weapon | undefined, target: Combatant, location: HitLocation | undefined, totalDamage: number,
  extraAP = 0, minWounds = 1, attaquant: Combatant | undefined, cat: Catalogue = catalogueDuProcessus(),
  paMagiquesDuCoup = 0, dr = 0,
): number {
  if (target.inert && !isEngin(target)) return 0;
  const source = sourceDuCoup(weapon, attaquant, cat);
  if (incomingDamageNullified(target, source, cat)) return 0; // LDB 85 l.134
  if (immuniteAuCoup(target, weapon, cat)) return 0; // LDB 85 l.174 ; CRB 115 l.142
  if (isStructure(target)) {
    if (weapon && structureImmune(weapon, target, cat)) return 0;
    if (weapon) totalDamage *= siegeMultiplier(weapon, target, cat);
    minWounds = 0;
  }
  if (attenuationsSubies(target, 'drSeul', cat).some(({ op }) => joueContre(op.contre, source, cat))) return blessuresInfligeesPar(attaquant, target, Math.max(0, dr), cat); // VDM 27 l.242
  if (attenuationsSubies(target, 'sansDR', cat).some(({ op }) => joueContre(op.contre, source, cat))) totalDamage -= Math.max(0, dr); // EDO 44 l.21
  // LDB 62 l.325 ; CRB 086 l.304
  const passifs = weaponPassiveOps(weapon, cat, { attaquant, cible: target });
  const dommages = passifs.filter((op): op is Extract<GameOp, { op: 'weaponDamageMod' }> => op.op === 'weaponDamageMod');
  if (dommages.some((op) => op.sansMinimumDeBlessure)
    || attenuationsSubies(target, 'sansPlancher', cat).some(({ op }) => joueContre(op.contre, source, cat))) minWounds = 0; // VDM 31 l.26
  const { types } = source;
  if (location) totalDamage = degatsAttenues(target, location, types, totalDamage, cat);
  const { degats, sansBlessure } = degatsReduits(target, totalDamage, source, cat);
  if (sansBlessure) return 0;
  totalDamage = degats;
  // `AA 77 l.7` — le BE d'une Structure se compte une fois de plus par catégorie de Taille au-dessus de
  // l'attaquant (Atout Siège exempté) ; hors Structure le multiplicateur vaut 1.
  const tb = mitigationDuCoup(weapon, target, location, attaquant, cat).be === 'ignore' ? 0 : bonusContreLesDegats(target, cat, source) * structureEnduranceMult(weapon, target, attaquant && tailleCourante(attaquant), cat);
  // PA bruts = armure portée/naturelle + PA temporisés de sort + PA conférés par l'arme d'opposition
  // (`extraAP`). `location` ABSENTE (STRUCTURE inanimée, ADE II 29 : pas de Localisation) → aucune armure
  // de pièce (une structure a 0 PA partout) : le terme d'armure vaut 0.
  const portes = location ? effectiveArmourAt(target, location, cat, weapon) : 0;
  const irreductibles = location ? paIrreductiblesA(target, location, cat) : 0; // DPG 34 l.167
  const reduits = (avant: number, apres: number): number => Math.max(0, Math.min(avant, irreductibles), apres);
  const rawAP = extraAP < 0 ? Math.max(Math.min(portes, irreductibles), portes + extraAP) : portes + extraAP;
  // ORDRE (LDB 62 l.268) : bypass (`weapon.bypass` — Épée de justice → 'all', etc. — et les bypass de
  // qualité, ex. Perforante) sur le reliquat AVANT le retrait plat (`armourReduction`) — jamais l'inverse.
  let ap = rawAP;
  if (location && weapon) {
    const ignorees = [weapon.bypass, ...qualityArmourBypasses(weapon, cat)];
    const sansNonMetal = ignorees.includes('nonMetal');
    for (const b of ignorees) if (!sansNonMetal || typeof b !== 'object') ap = reduits(ignoreLArmure(b) ? 0 : ap, ap - bypassedAP(target, location, b, ap, cat, weapon, paMagiquesDuCoup));
    if (weapon.paEnDegats) totalDamage += bypassedAP(target, location, weapon.bypass, rawAP, cat, weapon, paMagiquesDuCoup); // ADE3 84 l.15
  }
  if (weapon) ap = reduits(ap, ap - reductionDArmure(weapon, cat));
  if (location) ap = paContreLesTypes(target, location, { bruts: rawAP, restants: ap }, types, cat); // HEPG 09 l.80-83
  const effAP = dommages.some((op) => op.armureDoublee) ? ap * 2 : ap; // LDB 62 l.325 ; CRB 086 l.304
  const blessures = passifs.reduce((n, op) => (op.op === 'multiplieLesBlessures' && n > 0 ? n * op.facteur + (op.plus ?? 0) : n),
    Math.max(minWounds, totalDamage - (tb + effAP))); // ADE II 21 l.243 ; LSS 09 l.45
  return blessuresInfligeesPar(attaquant, target, blessures, cat);
}

/** `arme` est-elle un objet qui vient à bout d'une porte ou d'un mur (`dissoutLObstacle`). VDM 21 l.129 */
export function dissoutLObstacle(actor: Combatant, arme: Weapon | undefined): boolean {
  const objet = arme && objetSourceDeLArme(actor, arme);
  return !!objet && itemCapability(objet, 'dissoutLObstacle');
}

/** Les Blessures qu'inflige `actor` à un objet noté BE et B (une porte, une corde) au DR `sl`, au plancher 0 : le Bonus de
 *  Force à mains nues, la moitié des Dégâts de l'arme `arme` sinon, et ceux de ses Talents. EDO 80 l.13-17 ; LDB 10 l.390 ; décision de l'orchestrateur
 *  (2026-11-03, #3059) : avec une arme, ⌊dégâts de l'arme ÷ 2⌋ au lieu du Bonus de Force. */
export function degatsDEnfoncement(actor: Combatant, arme: Weapon | undefined, sl: number, be: number, reste: number, cat: Catalogue): number {
  if (dissoutLObstacle(actor, arme)) return reste;
  return Math.max(0, sl + (arme ? Math.floor(effectiveWeaponDamage(arme, forceDuPorteur(actor)) / 2) : bonusDeForce(actor)) + enPlusParNiveau(actor, 'degatsAuxObjets', cat) - be);
}
