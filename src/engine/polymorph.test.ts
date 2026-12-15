import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { polymorphOps } from './polymorph';
import { applyOps, type OpsCtx } from './ops';
import { blessuresPosees, effectiveChar } from './characteristics';
import { endOfRound } from './conditions';
import { hasTraitKey } from './traits/dispatch';
import type { Combatant } from './types';
import { combattantDeTest, type SurchargeDeCombattant, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { desDuTest } from './dice.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

// Forme bestiale (LDB 48) : `polymorphOps` (charMod + grantTrait, auto-restitués à l'expiration).
const source = { book: 'livre-de-base', page: 315 };
type CreatureDeTest = NonNullable<LivreDeTest['creatures.json']>[number];
const bete = (id: string, char: CreatureDeTest['char'], traits: CreatureDeTest['traits']): CreatureDeTest => ({
  id, type: 'creatures', label: `Bête ${id}`, title: null, folder: 'Bêtes de test', char, traits,
  optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, source,
});
const profil = (force: number, endurance: number, agilite: number, dexterite: number | null): CreatureDeTest['char'] => ({
  M: 4, 'capacite-de-combat': 35, 'capacite-de-tir': null, force, endurance, initiative: 20, agilite, dexterite,
  intelligence: 10, 'force-mentale': 15, sociabilite: null, B: 10,
});
const cat = catalogueDeTest({
  'creatures.json': [
    bete('bete-grande', profil(55, 45, 25, 15), [{ id: 'bestial' }, { id: 'morsure', value: 9 }, { id: 'taille', arg: 'grande' }]),
    bete('bete-petite', profil(30, 25, 35, null), [{ id: 'bestial' }, { id: 'taille', arg: 'petite' }]),
    bete('bete-a-portee', profil(30, 30, 30, 30), [{ id: 'crachat', value: 5, range: 12 }, { id: 'bestial', range: 3 }]),
  ],
  'traits.json': [
    { id: 'bestial', type: 'traits', label: 'Bestial', nonTransferable: true, source },
    { id: 'morsure', type: 'traits', label: 'Morsure', indice: { label: 'Indice' }, source },
    { id: 'crachat', type: 'traits', label: 'Crachat', indice: { label: 'Indice' }, source },
    { id: 'taille', type: 'traits', label: 'Taille', specsSource: 'sizes', source },
    { id: 'nuee', type: 'traits', label: 'Nuée', capabilities: { swarm: true }, source },
  ],
});
const ctx = (label: string, defaultDurationRounds: number): OpsCtx =>
  ({ auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label, defaultDurationRounds, catalogue: cat });

/** Mage F30 E30 FM40 (formule Moyenne 3 + 6 + 4 = 13), né à B 14 imprimé : écart 1 (`blessuresPosees`). */
const dummy = (p: SurchargeDeCombattant = {}): Combatant => {
  const mage = combattantDeTest({
    id: 'x', label: 'Mage', kind: 'heros',
    characteristics: { 'capacite-de-combat': 40, initiative: 35, agilite: 40, dexterite: 45, intelligence: 40, 'force-mentale': 40 },
    ...p,
  });
  return blessuresSurLeProfil({ ...mage, wounds: blessuresPosees(mage, 14, undefined, cat) });
};

describe('polymorphOps — Forme bestiale', () => {
  it('remplace F/E/Ag/Dex par celles de la créature et accorde ses Traits, sauf ceux `nonTransferable`', () => {
    const c = dummy({});
    applyOps(c, polymorphOps(c, 'bete-grande', cat), ctx('Forme bestiale', 3));
    expect(effectiveChar(c, 'force', cat)).toBe(55);
    expect(effectiveChar(c, 'endurance', cat)).toBe(45);
    expect(effectiveChar(c, 'agilite', cat)).toBe(25);
    expect(effectiveChar(c, 'dexterite', cat)).toBe(15);
    expect(hasTraitKey(c.traits, 'morsure')).toBe(true);
    expect(hasTraitKey(c.traits, 'bestial')).toBe(false);
  });

  it('une Caractéristique absente du profil de la créature reste celle de la cible', () => {
    const c = dummy({});
    applyOps(c, polymorphOps(c, 'bete-petite', cat), ctx('Forme bestiale', 3));
    expect(effectiveChar(c, 'dexterite', cat)).toBe(45);
  });

  it('reprend sa vraie forme à l’expiration (Caractéristiques restaurées, Traits retirés)', () => {
    const c = dummy({});
    applyOps(c, polymorphOps(c, 'bete-grande', cat), ctx('Forme bestiale', 1));
    endOfRound(c, desDuTest, idsDeTest, undefined, cat);
    expect(effectiveChar(c, 'force', cat)).toBe(30);
    expect(effectiveChar(c, 'agilite', cat)).toBe(40);
    expect(hasTraitKey(c.traits, 'morsure')).toBe(false);
  });
});

describe('op `polymorph` : la métamorphose est un fait `effet`, après les `charMod` et `grantTrait` (#4574 ; LDB 48 l.23)', () => {
  /** MUTATIONS : développer la forme sous `catalogueDuProcessus()` plutôt que sous le catalogue du ctx (ops.ts, `polymorph`)
   *  — la créature du seul catalogue du ctx est introuvable et `garanti` lève ; retirer `appliquer(o, …)` — aucun fait
   *  `polymorph`. */
  it('la créature du seul catalogue du ctx pose ses `charMod`, ses `grantTrait`, puis UN fait `polymorph` à la durée du sort, sans ligne', () => {
    const c = dummy({});
    const grande = idDeFixtureSousCatalogue('creature', 'bete-grande', undefined, cat);
    const a = applyOps(c, [{ op: 'polymorph', creature: { id: grande } }], ctx('Forme bestiale', 3));
    expect(a.map((e) => (e.sorte === 'fait' && e.fait.genre === 'effet' && 'op' in e.fait ? e.fait.op.op : e.sorte))).toEqual(['charMod', 'charMod', 'charMod', 'charMod', 'grantTrait', 'grantTrait', 'polymorph']);
    expect(a[a.length - 1]).toEqual(expect.objectContaining({
      sorte: 'fait', fait: expect.objectContaining({ genre: 'effet', cible: 'x', op: { op: 'polymorph', creature: { id: 'bete-grande' } }, valeur: 1, duree: { rounds: 3 } }),
    }));
  });
});

describe('polymorphOps — Blessures recalculées sur le profil ET la Taille de la créature (LDB 48 l.23, l.27 ; LDB 85 l.393-401)', () => {
  it.each([
    // Grande : (BF 5 + 2×BE 4 + BFM 4) × 2 = 34, + écart 1.
    ['bete-grande', 35],
    // Petite : 2×BE 2 + BFM 4 = 8, + écart 1 — jamais la formule Moyenne (3 + 4 + 4).
    ['bete-petite', 9],
  ] as const)('%s : 10/14 → maximum %i, 4 Points perdus conservés ; la fin du Sort rend 10/14', (ref, max) => {
    const c = dummy();
    c.wounds = { ...c.wounds, current: 10 };
    applyOps(c, polymorphOps(c, ref, cat), ctx('Forme bestiale', 1));
    expect(c.wounds).toEqual({ current: max - 4, max, ecart: 1 });
    endOfRound(c, desDuTest, idsDeTest, undefined, cat);
    expect(c.wounds).toEqual({ current: 10, max: 14, ecart: 1 });
  });

  it('un Trait Nuée accordé multiplie par 5 les Blessures d’une créature type, écart du livre compris (LDB 85 l.253)', () => {
    const c = dummy();
    applyOps(c, [{ op: 'grantTrait', trait: { id: 'nuee' } }], ctx('Nuée', 1));
    expect(c.wounds).toEqual({ current: (13 + 1) * 5, max: (13 + 1) * 5, ecart: 1 });
    endOfRound(c, desDuTest, idsDeTest, undefined, cat);
    expect(c.wounds).toEqual({ current: 14, max: 14, ecart: 1 });
  });
});

describe('polymorphOps — Portée des Traits transférés (LDB 85 l.209)', () => {
  it('un Trait transférable à Portée la porte dans son grantTrait ; un Trait non transférable n’est pas accordé', () => {
    const accordes = polymorphOps(dummy({}), 'bete-a-portee', cat).flatMap((o) => (o.op === 'grantTrait' ? [o.trait] : []));
    expect(accordes).toEqual([{ id: 'crachat', value: 5, range: 12 }]);
  });
});
