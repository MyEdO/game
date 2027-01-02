import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { castTestTalentDR } from './magic';
import { sommeDesModificateursDR, type Combatant } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';

/**
 * Versant cast↔aura : `TraitData.aura.passive` accepte toute `GameOp` ; `aurasDuCombat` en
 * projette les ops dans `passifsProjetes` des cibles, et le LANCEMENT lit un `skillDRBonus` projeté via
 * `castTestTalentDR` (une ligne à côté de celles des Talents). Un caster dont `passifsProjetes` porte le bonus voit son DR
 * d'incantation augmenté.
 */
const mk = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'm', label: 'Mage', camp: 'ennemis',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 40, sociabilite: 30 },
  skills: [], talents: [], traits: [], conditions: [], activeEffects: [],
  ...over,
});

const EMETTEUR = collectionDuCatalogue('traits', catalogueDuProcessus())[0].id;

/** Une op d'aura telle que la PROJETTE `aurasDuCombat` : emballée en `PassiveMod`, avec le
 *  trait émetteur en `src`. */
const aura = (op: unknown) => ({ op, src: { category: 'traits', id: EMETTEUR } });

describe('aura — +1 DR au lancement lu depuis passifsProjetes (cast↔aura)', () => {
  it('castTestTalentDR somme le skillDRBonus d’aura (Langue (Magick) ET Focalisation)', () => {
    const c = mk({ passifsProjetes: [aura({ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, bonus: 1 }), aura({ op: 'skillDRBonus', skill: { id: 'focalisation' }, bonus: 1 })] as never });
    expect(sommeDesModificateursDR(castTestTalentDR(c, { skill: { id: 'langue', spec: 'magick' } }, 'porteur'))).toBe(1);
    expect(sommeDesModificateursDR(castTestTalentDR(c, { skill: { id: 'focalisation' } }, 'porteur'))).toBe(1);
    expect(sommeDesModificateursDR(castTestTalentDR(c, { skill: { id: 'priere' } }, 'porteur'))).toBe(0); // l’aura ne porte pas de DR de Prière
  });

  it('la spec est respectée : Langue (Magick) boostée, mais PAS Langue (Bretonnien)', () => {
    const c = mk({ passifsProjetes: [aura({ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, bonus: 1 })] as never });
    expect(sommeDesModificateursDR(castTestTalentDR(c, { skill: { id: 'langue', spec: 'magick' } }, 'porteur'))).toBe(1);
    expect(sommeDesModificateursDR(castTestTalentDR(c, { skill: { id: 'langue', spec: 'bretonnien' } }, 'porteur'))).toBe(0); // spec ≠ → aucun bonus (le sort seul est boosté)
  });

  it('sans aura → aucun bonus de DR', () => {
    expect(sommeDesModificateursDR(castTestTalentDR(mk(), { skill: { id: 'langue', spec: 'magick' } }, 'porteur'))).toBe(0);
  });

  it('cumule avec un second exemplaire d’aura (sources distinctes — DR additif)', () => {
    const c = mk({ passifsProjetes: [aura({ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, bonus: 1 }), aura({ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, bonus: 1 })] as never });
    expect(sommeDesModificateursDR(castTestTalentDR(c, { skill: { id: 'langue', spec: 'magick' } }, 'porteur'))).toBe(2);
  });
});
