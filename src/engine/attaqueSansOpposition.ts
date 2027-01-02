import { nomDe } from './nom';
import { cibleDe, TestResult, type JetDeTest, evaluerLeDeChoisi } from './tests';
import { toucheeDOffice } from './structures';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from './catalogueDu';
import { Combatant, HitLocation, Weapon, type LigneDeModificateur } from './types';
import { frappeMortelleDeTaille, tailleCourante } from './size';
import {
  type AttackOptions,
  type AttackResult,
  attackTestLabel,
  combatValue,
  type DerivationDeTir,
  type DerivationDeTouche,
  type RollBreakdown,
} from './modeDeCombat';
import { type AttackComposition, attackModifiers, auResultatChoisi, bd, compoDeRepli, composeAttack, localisationDuCoup } from './modificateursDAttaque';
import { jetDAttaque, resultatChoisi, tueDOffice, sansEchecDeLArme, applyHit, dePres, drDeLAttaque } from './combat';
import { avecLesDR } from './drDeLEchange';
import { traitCapability } from './traits/dispatch';

/** La portée d'un coup contre une cible sans défense : le tir à bout portant s'y distingue. CRB 036 l.183 */
export type PorteeDuCoup = 'melee' | 'distance' | 'bout-portant' | 'lointaine';

/** L'attaque de portée `portee` que porte un Test contre `cible`, à la Localisation `visee` s'il y en a une. LDB 10 l.477 ; LDB 11 l.81 */
export const attaqueDuTest = (portee: PorteeDuCoup, cible: Pick<Combatant, 'id'>, visee?: HitLocation | null): NonNullable<JetDeTest['attaque']> =>
  ({ mode: portee === 'melee' ? 'melee' : 'distance', contre: cible.id, ...(visee ? { visee } : {}), ...(portee === 'lointaine' ? { auLoin: true } : {}) });

/** La touche de `attacker` active-t-elle la Frappe mortelle : son Trait, ou l'écart de Taille, celle de la monture en charge.
 *  LDB 85 l.362/253 ; LDB 14 l.181 ; EDOC 108 l.53 */
export const porteUneFrappeMortelle = (attacker: Combatant, defender: Combatant, dmgProxy: AttackOptions['dmgProxy'], cat: Catalogue): boolean =>
  traitCapability(attacker, 'frappeMortelle', cat) || frappeMortelleDeTaille({ size: dmgProxy?.size ?? tailleCourante(attacker), swarm: attacker.swarm }, tailleCourante(defender), cat);

/** Attaque de mêlée sans défense, à partir d'un jet d'attaque déjà obtenu. LDB 16 l.135 ; LDB 16 l.113 ;
 *  LDB 15 l.63 */
export function resolveMeleePassive(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  derivation: DerivationDeTouche,
  location?: HitLocation,
  env: LigneDeModificateur[] = [],
  dmgProxy?: AttackOptions['dmgProxy'], // Charge montée : Force+Taille de la monture (LDB 14 l.181), attaque gratuite (CRB 115 l.220)
  withhold = false, // LDB 18 l.30 ; AA 45 l.37, l.39
  compo?: AttackComposition, // Difficulté FIGÉE par l'orchestrateur (#1153 L4) ; absente = composée ici
): AttackResult {
  const cat = catalogueDu(derivation);
  const atkBd = bd(attackTestLabel(attacker, weapon, 'melee', cat), combatValue(attacker, 'melee', weapon, cat), atk, compo ?? composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'melee', location, emplacement: derivation.emplacement, env, solde: atk.soldeDAvantage }, cat), cat), cat);
  return passiveOutcome(attacker, defender, weapon, atk, atkBd, 'melee', derivation, location, dmgProxy, withhold);
}

/** Ce jet d'attaque compte-t-il le DR d'un défenseur qui ne jette pas (`attackModifiers`) ? DPG 28 l.23 */
export const contreUnImmobile = (atk: RollBreakdown): boolean => !!atk.modsDR?.some((l) => l.ref?.category === 'tablesDeCoque');

/** Issue d'un jet d'attaque NON opposé dont le breakdown est composé : SOURCE UNIQUE de la résolution
 *  passive (`resolveMeleePassive`, `resolveRanged`) et de sa re-dérivation (`rederivePassiveAttack`). */
export function passiveOutcome(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  atkBd: RollBreakdown,
  kind: 'melee' | 'distance',
  derivation: DerivationDeTouche,
  location?: HitLocation,
  dmgProxy?: AttackOptions['dmgProxy'],
  withhold = false,
): AttackResult {
  const cat = catalogueDu(derivation);
  if (kind === 'melee') [atk, atkBd] = sansEchecDeLArme(weapon, attacker, atk, atkBd, cat);
  const [, ligne] = avecLesDR(atk, atkBd, drDeLAttaque(attacker, defender, weapon, atkBd.success, cat), cat);
  const dOffice = !ligne.success && kind === 'melee' && toucheeDOffice(defender, derivation.emplacement, cat);
  const dr = Math.max(dOffice ? 0 : -Infinity, ligne.sl);
  // DPG 28 l.23 ; EW 19 l.116 ; LDB 13 l.125 ; LDB 15 l.63 ; arbitrage A6 du 2026-10-13 (#1765, commentaire 6142721431).
  if (contreUnImmobile(atkBd) ? dr <= 0 : !ligne.success && !dOffice) return {
    hit: false,
    attackerRoll: atk.roll,
    attackerDetail: ligne,
    netSL: dr,
    critical: false,
    advantageTo: null,
    defenderDefeated: false,
    ...(dmgProxy ? { dmgProxy } : {}),
    issue: { genre: 'manque', attaquant: nomDe(attacker), cible: nomDe(defender) },
  };
  const res = applyHit(attacker, defender, weapon, ligne, dr, atk.isDouble && ligne.success, derivation, localisationDuCoup(attacker, weapon, location), dmgProxy, undefined, withhold);
  if (kind === 'melee' && res.hit && porteUneFrappeMortelle(attacker, defender, dmgProxy, cat)) res.cleave = true;
  return res;
}

/**
 * Re-dérive une attaque NON opposée (tir OU mêlée passive) à partir d'un jet d'attaque DÉJÀ figé
 * — pour la Chance « +1 DR » (LDB 17 l.24) : le DR voulu est porté par `atk.sl`, on NE relance PAS
 * le d100 (le succès reste celui du jet propre) et on recalcule uniquement les Dégâts.
 */
export function rederivePassiveAttack<K extends 'melee' | 'distance'>(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  kind: K,
  derivation: [K] extends ['melee'] ? DerivationDeTouche : DerivationDeTir,
  location?: HitLocation,
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  compo?: AttackComposition, // Difficulté FIGÉE par la résolution d'origine (#1153 L4)
  dmgProxy?: AttackOptions['dmgProxy'], // LDB 14 l.181
): AttackResult {
  const cat = catalogueDu(derivation);
  // La composition FIGÉE par la résolution d'origine est TRANSPORTÉE : re-composer ici depuis un
  // contexte appauvri (ni distance, ni env, ni flanc/dos) annoncerait une autre Difficulté et
  // laisserait l'écart en chip « autres » — dépenser sa Chance ne change pas la Difficulté du jet.
  const atkBd = bd(attackTestLabel(attacker, weapon, kind, cat), combatValue(attacker, kind, weapon, cat), atk, compo ?? compoDeRepli(attackModifiers(attacker, defender, weapon, { kind, location, emplacement: derivation.emplacement, solde: atk.soldeDAvantage }, cat), 'rederivePassiveAttack', cat), cat);
  return passiveOutcome(attacker, defender, weapon, atk, atkBd, kind, derivation, location, dmgProxy, withhold);
}

/** Issue de l'attaque figée `atk`, de portée `portee`, contre `defender` qui renonce à s'y opposer : il compte sans
 *  défense, au résultat choisi de corps à corps ou à bout portant (`cible-sans-defense`) ; au-delà, le jet figé vaut sans
 *  opposition. CRB 036 l.183-187 */
export function attaqueSansOpposition(
  attacker: Combatant, defender: Combatant, weapon: Weapon, atk: TestResult, portee: PorteeDuCoup, derivation: DerivationDeTir,
  location?: HitLocation, withhold = false, compo?: AttackComposition, dmgProxy?: AttackOptions['dmgProxy'],
): AttackResult {
  const cat = catalogueDu(derivation);
  const kind = weapon.type === 'distance' ? 'distance' : 'melee';
  const cible = cibleDe(atk);
  const test: JetDeTest = jetDAttaque(attacker, weapon, kind, cat);
  const jet = dePres(portee) && auResultatChoisi(cat)
    ? { ...evaluerLeDeChoisi(test, resultatChoisi(test, cible, defender, localisationDuCoup(attacker, weapon, location), cat), cible, atk.base, undefined, cat), ...(atk.soldeDAvantage ? { soldeDAvantage: atk.soldeDAvantage } : {}) } : atk;
  const res = rederivePassiveAttack(attacker, defender, weapon, jet, kind, derivation, location, withhold, compo, dmgProxy);
  return res.hit && tueDOffice(defender, portee, cat, true) ? { ...res, autoKill: true } : res;
}
