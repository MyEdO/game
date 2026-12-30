/**
 * La table de Localisation d'un combattant né d'une créature est celle que déclare le plan de son espèce
 * (`planDeBestiaire.localisations`, #5414), celui de la race d'apparence pour une espèce jouable (`refChar`) ; une espèce
 * sans plan ne naît pas. LDB 76 l.15-29
 */
import { describe, expect, it } from 'vitest';
import { creatureToCombatant } from './spawn';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Id } from '../../data/schemas/grammaire/ref';
import { sourceDeLaGraine } from '../rollSeam';
import { lieuxVisables } from '../fenetreDAttaque';
import { combattantDeTest, FICHE_DE_TEST } from '../../engine/combattantDeTest.testkit';

const SERPENTINE = 'espece-serpentine-de-fixture' as Id<'planDeBestiaire'>;
const JOUABLE = 'espece-jouable-de-fixture';
const RACE = 'humain';
const banc = catalogueDuBanc();
const livre = livreDe(banc);
const plan = (id: Id<'planDeBestiaire'>, localisations: 'serpent') =>
  ({ id, type: 'planDeBestiaire' as const, label: id, omis: 'fixture', localisations, maison: 'fixture' });
const cat = catalogueDeTest({
  ...livre,
  'planDeBestiaire.json': [
    ...(livre['planDeBestiaire.json'] ?? []).map((e) => (e.id === RACE ? { ...e, localisations: 'araignee' as const } : e)),
    plan(SERPENTINE, 'serpent'),
  ],
  'species.json': [...(livre['species.json'] ?? []), { ...entreeDe('species', 'humains-reiklander', banc)!, id: JOUABLE, refChar: { id: RACE } }],
});
const donneur = entreeDe('creatures', 'humain', banc)!;
const ne = (species: string) => creatureToCombatant({ ...donneur, appearance: { species } } as typeof donneur, `${species}-1`, sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);

describe('la table de Localisation de l’espèce (#5414)', () => {
  it('une créature naît à la table que déclare le plan de son espèce', () => {
    expect(ne(SERPENTINE).bodyShape).toBe('serpent');
  });

  it('une espèce jouable naît à la table du plan de sa race d’apparence', () => {
    expect(ne(JOUABLE).bodyShape).toBe('araignee');
  });

  it('une espèce sans plan ne naît pas', () => {
    expect(() => ne('espece-sans-plan-de-fixture')).toThrow(/espece-sans-plan-de-fixture/);
  });

  it.each([
    ['serpent', ['tete', 'corps']],
    ['bipede', ['tete', 'corps', 'jambeD', 'jambeG']],
    ['tentacules', ['tete', 'corps', 'brasD']],
    ['apode', ['tete', 'corps', 'brasD', 'brasG']],
  ] as const)('un coup ne vise sur %s que les Localisations de sa table (#6450)', (bodyShape, lieux) => {
    expect(lieuxVisables({ ...combattantDeTest({ id: 'cible', label: 'Cible', porteurDeFiche: FICHE_DE_TEST }), bodyShape }, cat).map((l) => l.location)).toEqual(lieux);
  });
});
