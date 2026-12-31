import { porteeDuTir } from './toucheResolue';
import { attackModifiers, combineMods, localisationDuCoup, malusDeCombat } from './modificateursDAttaque';
import { combatBaseValue, combatValue, combatValueModParts } from './modeDeCombat';
import { jetDAttaque, jeterLAttaque } from './combat';
import { reglesIgnorees } from './combatFeatures/dispatch';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { porteeDeTir } from './items/munitions';
import { Combatant, HitLocation, Weapon, type LigneDeModificateur } from './types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { cibleDuJetDeCombat, TestResult, type JetDeTest, type De } from './tests';

/** Jet d'attaque FIGÉ d'un TIR (Test de Projectiles, mods de portée/Taille/État inclus) — mirror de
 *  `rollMeleeAttacker` pour la défense réactive : l'IA fige son tir, le héros oppose ensuite sa défense. */
export function rollRangedAttacker(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  de: De,
  distanceTiles: number | undefined,
  location: HitLocation | undefined,
  env: LigneDeModificateur[] | undefined,
  metresPerTile: number,
  cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const m = attackModifiers(attacker, defender, weapon, { kind: 'distance', location, distanceTiles, env, metresPerTile, resolveTrapping }, cat);
  const jet: JetDeTest = { ...jetDAttaque(attacker, weapon, 'distance', cat), malus: malusDeCombat(m, combatValueModParts(attacker, 'distance', weapon, cat), cat) };
  const cible = cibleDuJetDeCombat(combatValue(attacker, 'distance', weapon, cat), 'intermediaire', combineMods(m.mods, cat));
  const portee = porteeDuTir(distanceTiles, porteeDeTir(resolveTrapping, attacker, weapon, cat), metresPerTile, attacker, defender, cat, reglesIgnorees(attacker, weapon, cat));
  return jeterLAttaque(jet, de, cible, combatBaseValue(attacker, 'distance', weapon, { cat }), defender, portee, m.sources, cat, localisationDuCoup(attacker, weapon, location)); // LDB 12 l.160
}
