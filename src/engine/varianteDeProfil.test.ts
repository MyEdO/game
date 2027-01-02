/** La variante qui change le profil d'un engagé. AA 74 l.97-159 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { dataLabel } from '../data/schemas/dataLabel';
import { combattantDeTest } from './combattantDeTest.testkit';
import { effectiveMaxWounds } from './characteristics';
import type { FluxDeDes } from './dice';
import type { Combatant } from './types';
import { prendreLaVariante } from './varianteDeProfil';

const CAT = catalogueDuProcessus();
/** Des dés aux faces de `faces`, la dernière ensuite. */
const aux = (...faces: number[]): FluxDeDes => ((): number => (faces.length > 1 ? faces.shift()! : faces[0])) as unknown as FluxDeDes;
const change = (c: Combatant, v: Parameters<typeof prendreLaVariante>[1], de = aux(1)) => prendreLaVariante(c, v, de, dataLabel('dé'), CAT);
const augmentations = (c: Combatant, id: string, spec?: string) => c.skills?.find((s) => s.id === id && s.spec === spec)?.advances;

const homme = () => combattantDeTest({
  id: 'm', species: 'humains-reiklander',
  skills: [
    { id: 'calme', characteristic: 'force-mentale', advances: 5 },
    { id: 'corps-a-corps', spec: 'armes-d-hast', characteristic: 'capacite-de-combat', advances: 15 },
  ],
});

describe('prendreLaVariante', () => {
  it('ajoute ses écarts aux Caractéristiques et aux Compétences, sans toucher l’original', () => {
    const c = homme();
    const avant = structuredClone(c);
    const neuf = change(c, { characteristics: { force: 5 }, skills: [{ plus: 10, refs: [{ id: 'calme' }, { id: 'esquive' }] }] });
    expect([neuf.characteristics.force - c.characteristics.force, augmentations(neuf, 'calme'), augmentations(neuf, 'esquive')]).toEqual([5, 15, 10]);
    expect(c).toEqual(avant);
  });

  it('une Compétence au choix va à la spécialisation où il est le meilleur, sinon à la première', () => {
    const v = { skills: [{ plus: 10, refs: [{ id: 'corps-a-corps' as const, choix: ['base', 'armes-d-hast'] }] }] };
    expect(augmentations(change(homme(), v), 'corps-a-corps', 'armes-d-hast')).toBe(25);
    expect(augmentations(change(combattantDeTest({ id: 'n', skills: [] }), v), 'corps-a-corps', 'base')).toBe(10);
  });

  it('au choix parmi toutes, elle va à celle où il est le meilleur', () => {
    const marin = combattantDeTest({ id: 'm', skills: [{ id: 'voile', spec: 'drakkar', characteristic: 'agilite', advances: 5 }] });
    expect(augmentations(change(marin, { skills: [{ plus: 10, refs: [{ id: 'voile', choix: true }] }] }), 'voile', 'drakkar')).toBe(15);
  });

  it('l’infirme perd sur toutes ses Compétences, jamais sous 0 de Caractéristique, et ses Blessures suivent', () => {
    const c = homme();
    const neuf = change(c, { characteristics: { endurance: -10, agilite: -200 }, movement: -1, toutesCompetences: -10 });
    expect([augmentations(neuf, 'calme'), augmentations(neuf, 'corps-a-corps', 'armes-d-hast'), neuf.characteristics.agilite, neuf.movement]).toEqual([-5, 5, 0, c.movement - 1]);
    expect(c.wounds.current - neuf.wounds.current).toBe(effectiveMaxWounds(c, CAT) - effectiveMaxWounds(neuf, CAT));
  });

  it('les Talents aléatoires se tirent sur la table, un doublon se retire', () => {
    const neuf = change(homme(), { talentsAleatoires: 3 }, aux(1, 1, 4, 7));
    expect(neuf.talents?.map((x) => x.talentId).sort()).toEqual(['affable', 'affinite-avec-les-animaux', 'ambidextre']);
  });
});
