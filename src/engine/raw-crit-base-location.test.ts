import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { woundsAtCritLocation } from './combat';
import { type AttackResult } from './modeDeCombat';
import { evaluateTest, cibleDuTest } from './tests';
import { effectiveWeapon } from './weaponDamage';
import type { Combatant, Weapon } from './types';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from './journal.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resolveMeleePassive } from './attaqueSansOpposition';

/** #80 ; LDB 18 l.53, l.55 ; LDB 62 l.133. */
const weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as Weapon;

const target = (): Combatant =>
  (blessuresSurLeProfil({
    id: 'T', name: 'Cible', camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], traumas: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 4, jambeG: 0, jambeD: 0 }, // corps blindé (PA 4), tête nue (PA 0)
    skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
  })) as unknown as Combatant;

// Coup Critique : dégâts bruts 12, jet de touche PAIR (pas de Partielle), aucun PA externe (Tir sûr / opposition).
const crit: AttackResult = {
  hit: true, critical: true, attackerRoll: 12, netSL: 1, location: 'corps', damage: 12,
  woundsLost: 5, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
};

const combattant = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', name: 'X', label: 'X', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], movement: 4, ...over,
  })) as unknown as Combatant;

describe('#80 — Dégâts non-critiques à la localisation RE-TIRÉE du Coup Critique (LDB 18 l.55)', () => {
  it('utilise la PA de la NOUVELLE localisation, pas celle d’origine', () => {
    const t = target(); // BE(E35) = 3
    // Origine corps (PA 4) : 12 − 3 − 4 = 5.  Loc re-tirée tête (PA 0) : 12 − 3 − 0 = 9.
    expect(woundsAtCritLocation(crit, weapon, undefined, t, 'corps')).toBe(5);
    expect(woundsAtCritLocation(crit, weapon, undefined, t, 'tete')).toBe(9);
  });

  it('PA externe sans localisations (Tir sûr / opposition) reste pris en compte à toute localisation', () => {
    const t = target();
    // Terme négatif = PA ignoré (Tir sûr ignore N PA) : corps (PA 4) → ignore 4 → 12-3-0=9.
    const sureShot: AttackResult = { ...crit, paExterne: [{ montant: -4 }] };
    expect(woundsAtCritLocation(sureShot, weapon, undefined, t, 'corps')).toBe(9);
  });

  it('arme usée à +0 : la Localisation relancée lit le profil EFFECTIF (LDB 62 l.133)', () => {
    const usee = { label: 'Estoc usé', type: 'melee', damage: { plusBF: true, flat: 4 }, damageTaken: 4, qualities: [{ id: 'perforante' }] } as Weapon;
    const cible = combattant({ wounds: blessuresDeBase(12, 0), armour: { tete: 0, brasG: 2, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });
    const res = resolveMeleePassive(combattant({ label: 'A', size: 'moyenne' } as Partial<Combatant>), cible, usee, evaluateTest(35, cibleDuTest(60)), {}, 'corps', [], undefined, false);
    const blessures = woundsAtCritLocation(res, usee, undefined, cible, 'brasG');
    expect(blessures).toBe(0);
    expect(blessures).toBe(woundsAtCritLocation(res, effectiveWeapon(usee, undefined, catalogueDuProcessus()), undefined, cible, 'brasG'));
  });
});
