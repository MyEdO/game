/**
 * Un Groupe d'armes lu sous un autre au cœur de la partie (`luComme`, #6163 Q8) : le Groupe d'une arme
 * (`groupeDeLArme`), le pool des spécialisations de Groupe (`poolDeSpecs`) et leur désignation (`specsLuesSous`).
 * CRB 020 l.169 ; CRB 086 l.73-78
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer } from './catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from './catalogueDeTest.testkit';
import { poolDeSpecs, specsLuesSous } from './ids';
import { groupeDeLArme, groupeLuSous } from './objets';

const VIDE = catalogueDeTest({});
const LIVRE = idDeFixtureSousCatalogue('book', 'livre-de-test', undefined, VIDE);
const LU = 'groupe-lu-de-test';
const CIBLE = idDeFixtureSousCatalogue('weaponGroup', 'groupe-cible-de-test', undefined, VIDE);
const AUTRE = 'groupe-autre-de-test';
const source = { book: LIVRE, page: 1 };

const LIVRE_DE_TEST: LivreDeTest = {
  'weaponGroups.json': [
    { id: LU, type: 'weaponGroups', label: 'Groupe lu', kind: 'weapon', combat: 'melee', source, variants: [{ when: { coeur: '5e' }, source, luComme: { id: CIBLE } }] },
    { id: CIBLE, type: 'weaponGroups', label: 'Groupe cible', kind: 'weapon', combat: 'melee', source },
    { id: AUTRE, type: 'weaponGroups', label: 'Groupe autre', kind: 'weapon', combat: 'melee', source },
  ],
};

const C4 = catalogueDeTest(LIVRE_DE_TEST);
const C5 = composer(bibliothequeDe(C4), { regles: {}, coeur: '5e' });
const deGroupe = { specsSource: 'weaponGroupsMelee' } as const;
const inline: { specsSource?: undefined; specs: { id: string }[] } = { specs: [{ id: LU }] };

describe('groupeLuSous — le Groupe sous lequel se lit un Groupe', () => {
  it('sous le cœur de la partie', () => {
    expect([groupeLuSous(LU, C4), groupeLuSous(LU, C5)]).toEqual([LU, CIBLE]);
    expect(groupeLuSous(AUTRE, C5)).toBe(AUTRE);
  });

  it('groupeDeLArme lit le Groupe d’une arme du moteur ou d’une entrée, `weaponGroup` d’abord', () => {
    expect(groupeDeLArme({ subType: LU }, C4)).toBe(LU);
    expect(groupeDeLArme({ subType: LU }, C5)).toBe(CIBLE);
    expect(groupeDeLArme({ subType: { id: LU } }, C5)).toBe(CIBLE);
    expect(groupeDeLArme({ subType: AUTRE, weaponGroup: LU }, C5)).toBe(CIBLE);
    expect(groupeDeLArme({ subType: null }, C5)).toBeUndefined();
  });
});

describe('poolDeSpecs et specsLuesSous — les spécialisations de Groupe au cœur de la partie', () => {
  it('le pool d’une source de Groupes ne propose pas le Groupe lu sous un autre à ce cœur', () => {
    expect(poolDeSpecs(deGroupe, C4)).toEqual([LU, CIBLE, AUTRE]);
    expect(poolDeSpecs(deGroupe, C5)).toEqual([CIBLE, AUTRE]);
    expect(poolDeSpecs(inline, C5)).toEqual([LU]);
  });

  it('une spécialisation de Groupe se désigne sous le Groupe où elle se lit, sans doublon ; une autre source reste telle quelle', () => {
    expect(specsLuesSous(deGroupe, [LU, CIBLE, AUTRE, undefined], C5)).toEqual([CIBLE, AUTRE, undefined]);
    expect(specsLuesSous(deGroupe, [LU, CIBLE], C4)).toEqual([LU, CIBLE]);
    expect(specsLuesSous(inline, [LU], C5)).toEqual([LU]);
  });
});
