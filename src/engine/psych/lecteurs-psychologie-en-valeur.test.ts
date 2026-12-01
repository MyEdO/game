import { expect, it } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { formatTrait, formatWardSave, optionalLabels, traitLabelById, traitLisible } from '../traits/dispatch';
import { ciblePsy, libelleDeCible, libelleDePsy } from './ciblage';
import { libelleDuTraitOctroye, opPsy } from './opsPsy';

const GROUPE = 'groupe-du-temoin';
const PSY = 'haine';
const TRAIT = 'trait-du-temoin';
const SAUVEGARDE = 'sauvegarde-du-temoin';
const source = { book: 'livre-de-base', page: 1 } as const;

function livre(lettre: string) {
  return catalogueDeTest({
    'groups.json': [{ id: GROUPE, type: 'groups', label: `Groupe ${lettre}` }],
    'psychology.json': [{ id: PSY, type: 'psychology', label: `Psychologie ${lettre}`, cibles: ['groupe', 'individu'], source }],
    'traits.json': [
      { id: TRAIT, type: 'traits', label: `Trait ${lettre}`, specsSource: 'ciblesPsy', capabilities: { psychType: PSY }, source },
      { id: SAUVEGARDE, type: 'traits', label: `Protection ${lettre}`, capabilities: { wardSave: true }, source },
    ],
    'qualities.json': [{ id: SAUVEGARDE, type: 'qualities', label: `Qualité ${lettre}`, polarite: 'atout', subType: 'objet', source }],
  });
}

const a = livre('A');
const b = livre('B');
const lectures = [[a, 'A'], [b, 'B'], [a, 'A']] as const;

it('lit le groupe, la psychologie et le Trait octroyé dans le catalogue de chaque appel', () => {
  const cible = ciblePsy.groupe(GROUPE);
  const octroi = opPsy.octroi(PSY, cible);
  const envers = { ...opPsy.octroi(PSY), envers: 'personneChoisie' } satisfies ReturnType<typeof opPsy.octroi>;
  for (const [cat, lettre] of lectures) {
    expect(libelleDeCible(cible, undefined, cat)).toBe(`Groupe ${lettre}`);
    expect(libelleDePsy(PSY, cible, undefined, cat)).toBe(`Psychologie ${lettre} (Groupe ${lettre})`);
    expect(libelleDuTraitOctroye(octroi, cat)).toBe(`Psychologie ${lettre} (Groupe ${lettre})`);
    expect(libelleDuTraitOctroye(envers, cat)).toBe(`Psychologie ${lettre} (une personne choisie)`);
  }
});

it('lit le Trait posé, son argument et chaque source de sauvegarde dans le catalogue de chaque appel', () => {
  const trait = { id: TRAIT, arg: GROUPE };
  for (const [cat, lettre] of lectures) {
    expect(formatTrait(trait, cat)).toBe(`Trait ${lettre} (Groupe ${lettre})`);
    expect(traitLisible(trait, undefined, cat)).toBe(`Trait ${lettre} (Groupe ${lettre})`);
    expect(optionalLabels([trait, { note: 'all-traits', label: 'Option de copie' }], cat))
      .toEqual([`Trait ${lettre} (Groupe ${lettre})`, 'Option de copie']);
    expect(traitLabelById(TRAIT, cat)).toBe(`Trait ${lettre}`);
    expect(formatWardSave({ kind: 'trait', id: SAUVEGARDE }, 7, cat)).toBe(`Protection ${lettre} (7+)`);
    expect(formatWardSave({ kind: 'qualite', id: SAUVEGARDE }, 7, cat)).toBe(`Qualité ${lettre} (7+)`);
  }
});
