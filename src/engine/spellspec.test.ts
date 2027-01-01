/**
 * engine/spellspec + SpellData — métadonnées de résolution curées.
 * Les specs curées vivent dans SpellData (spells.json). Ces tests vérifient que la résolution
 * applique bien les effets curés directement sur les données JSON.
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { applyOps } from './ops';
import { resolveFormula } from './formule';
import { spells, gods, findSpellById, type SpellData } from '../data';
import { spellOps } from './flowCore';
import { spellSupportOf } from './spellspec';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import type { Applique } from './faits';

function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 45, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 38, sociabilite: 42 },
    wounds: blessuresDeBase(12, 6), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [],
    ...p,
  }) as Combatant;
}

/** Applique les effets d'un sort comme applyCast le fait (ops `on:'target'` de `spell.effects`, durée
 *  résolue contre le lanceur au DR du lancer, nul ici). La durée et les effets vivent sur SpellData. */
function castVia(spell: SpellData, caster: Combatant, target: Combatant): Applique {
  const sl = 0;
  const rounds = spell.duration?.kind === 'rounds' ? resolveFormula(spell.duration.value, caster, undefined, undefined, undefined, undefined, undefined, { issue: issueDeMarge(sl) }) : null;
  return applyOps(target, spellOps(spell.effects, 'target'), { auteurId: caster.id, idNeuf: idsDeTest, caster, label: spell.label, issue: issueDeMarge(sl), ...(rounds != null ? { defaultDurationRounds: rounds } : {}) });
}

describe('specs curées — résolution', () => {
  it('Bénédiction de Guérison : op heal littérale (+1 PB)', () => {
    const spell = findSpellById('benediction-de-guerison')!;
    const target = hero();
    castVia(spell, hero({ id: 'c' }), target);
    expect(target.wounds.current).toBe(7);
  });

  it('Caresse de Rhya : « Guérir (Bonus de Sociabilité) Blessures » résolu contre le LANCEUR', () => {
    const spell = findSpellById('caresse-de-rhya')!;
    const caster = hero({ id: 'c' }); // Soc 42 → BSoc 4
    const target = hero();
    castVia(spell, caster, target);
    expect(target.wounds.current).toBe(6);
    const [differee] = spellOps(spell.effects, 'target').filter((o) => o.op === 'delayed');
    applyOps(target, differee.ops, { idNeuf: idsDeTest, caster, auteurId: caster.id });
    expect(target.wounds.current).toBe(10); // 6 + 4
  });

  it('Écorce : +2 au Bonus d’Endurance et −10 en Agilité/Dextérité — effets lus de spell.effects', () => {
    const spell = findSpellById('ecorce')!;
    expect(spellOps(spell.effects, 'target')).toEqual([
      { op: 'bonusMod', characteristic: 'endurance', amount: 2 },
      { op: 'charMod', characteristic: 'agilite', mod: -10 },
      { op: 'charMod', characteristic: 'dexterite', mod: -10 },
    ]);
  });
});

describe('registre — couverture', () => {
  it('les Bénédictions du registre sont exactement celles des cultes (LDB 41 l.5 ; ADE3 53 l.13)', () => {
    const beni = spells.filter((s) => s.famille === 'beni').map((s) => s.id);
    expect(beni.length).toBeGreaterThan(0);
    expect(new Set(beni)).toEqual(new Set(gods.flatMap((g) => g.blessings)));
  });
});

describe('spellSupport — seul ce qui PRODUIT un effet compte mécanique', () => {
  const sansOp = (p: Partial<SpellData>): SpellData => ({
    ...findSpellById('explosion')!, missile: false, effects: { kind: 'sequence', etapes: [] },
    target: { kind: 'area', span: 'diameter', metres: 8 }, ...p,
  });

  it('une ZdE sans op ne fait que choisir des cibles : narratif', () => {
    expect(spellSupportOf(sansOp({}))).toBe('narratif');
  });

  it('la touche d’un Projectile et l’attaque du Souffle produisent un effet sans op', () => {
    expect(spellSupportOf(sansOp({ missile: true }))).toBe('mecanique');
    expect(spellSupportOf(sansOp({ breathAttack: { indice: 0 } }))).toBe('mecanique');
  });
});
