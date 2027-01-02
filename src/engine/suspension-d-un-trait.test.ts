/**
 * LA SUSPENSION D'UN TRAIT (op `traitSuspendu`) : ses capacités se taisent chez son porteur, puis reviennent. HEPG 47 l.99
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { sansTourPropre } from '../noyau/mount';
import { combattantDeTest } from './combattantDeTest.testkit';
import { sensibleAuCharme } from './influence';
import { traitsPortes } from './talentsPossedes';
import { hasTraitKey, traitCapability } from './traits/dispatch';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Combatant } from './types';
import { esquiveSeule } from './toucheResolue';

const cat = catalogueDuProcessus();
const bete = (): Combatant => combattantDeTest({ id: 'bete', label: 'Bête', camp: 'ennemis', traits: [{ id: 'bestial' }, { id: 'nerveux' }] });
const suspendre = (c: Combatant, id: Id<'trait'>): void => {
  c.activeEffects = [{ label: 'Illumination', bonus: 0, duration: { scale: 'rounds', left: 1 }, passive: [{ op: 'traitSuspendu', trait: { id } }] }];
};

describe('op traitSuspendu : les capacités du Trait (HEPG 47 l.99)', () => {
  it('Bestial suspendu, la bête ne se borne plus à l’Esquive, puis s’y borne de nouveau (LDB 85 l.59)', () => {
    const c = bete();
    expect(esquiveSeule(c, cat)).toBe(true);
    suspendre(c, 'bestial');
    expect(esquiveSeule(c, cat)).toBe(false);
    c.activeEffects = [];
    expect(esquiveSeule(c, cat)).toBe(true);
  });

  it('Bestial suspendu, sa parole porte (LDB 85 l.59)', () => {
    const c = bete(), foe = combattantDeTest({ id: 'heros', label: 'Héros', camp: 'groupe' });
    expect(sensibleAuCharme(c, foe, cat)).toBe(false);
    suspendre(c, 'bestial');
    expect(sensibleAuCharme(c, foe, cat)).toBe(true);
  });

  it('Nerveux suspendu, la monture montée retrouve son tour (LDB 14 l.180)', () => {
    const c = { ...bete(), traits: [{ id: 'dresse-guerre' }, { id: 'nerveux' }], riderId: 'heros' } as Combatant;
    expect(sansTourPropre([c], c, cat)).toBe(true);
    suspendre(c, 'nerveux');
    expect(sansTourPropre([c], c, cat)).toBe(false);
  });

  it('un seul Trait se tait, et la fiche garde les deux', () => {
    const c = bete();
    suspendre(c, 'nerveux');
    expect([traitCapability(c, 'bestial', cat), traitCapability(c, 'skittishMount', cat), hasTraitKey(c, 'nerveux')]).toEqual([true, false, false]);
    expect(traitsPortes(c, cat).map((t) => t.id)).toEqual(['bestial']);
    expect(c.traits?.map((t) => t.id)).toEqual(['bestial', 'nerveux']);
  });
});
