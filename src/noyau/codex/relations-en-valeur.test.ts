import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer } from '../../data/schemas/catalogue/catalogue';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { file as fichierDesCompetences } from '../../data/schemas/defs/personnages/skills';
import { file as fichierDesSorts } from '../../data/schemas/defs/magie/spells';
import { bookContents, labelIndex, reverseGroups, tokenizeLinks } from './relations';

describe('relations du Codex sous le couple bibliothèque et catalogue', () => {
  it('retrouve les livres, les inverses et les libellés de chaque bibliothèque à catalogue fixe', () => {
    const id = 'competence-de-sonde';
    const competence = { id, type: 'skills', acces: 'base', characteristic: 'force', desc: 'Compétence de test.' } as const;
    const bibliothequeA = {
      [fichierDesCompetences]: [{ ...competence, label: 'Calibrage', source: { book: 'livre-de-test-a', page: 1 } }],
    } satisfies LivreDeTest;
    const bibliothequeB = {
      [fichierDesCompetences]: [{ ...competence, label: 'Arrimage', source: { book: 'livre-de-test-b', page: 2 } }],
    } satisfies LivreDeTest;
    const cat = catalogueDeTest({});
    const indexA = labelIndex(bibliothequeA, cat);
    const contenuA = [{ category: 'skills', entries: [{ id, label: 'Calibrage' }] }];
    const inverseA = [{ category: 'skills', title: 'Compétences liées', referrers: [{ category: 'skills', id, label: 'Calibrage' }] }];
    const texte = 'Calibrage puis Arrimage.';
    const liensA = [{ category: 'skills', id, label: 'Calibrage', text: 'Calibrage' }, ' puis Arrimage.'];

    expect(bookContents('livre-de-test-a', bibliothequeA, cat)).toEqual(contenuA);
    expect(bookContents('livre-de-test-b', bibliothequeA, cat)).toEqual([]);
    expect(reverseGroups('characteristics', 'force', bibliothequeA, cat)).toEqual(inverseA);
    expect(indexA.get('calibrage')).toEqual({ category: 'skills', label: 'Calibrage' });
    expect(indexA.has('arrimage')).toBe(false);
    expect(tokenizeLinks(texte, undefined, undefined, bibliothequeA, cat)).toEqual(liensA);

    const indexB = labelIndex(bibliothequeB, cat);
    expect(indexB).not.toBe(indexA);
    expect(indexB.get('arrimage')).toEqual({ category: 'skills', label: 'Arrimage' });
    expect(indexB.has('calibrage')).toBe(false);
    expect(bookContents('livre-de-test-a', bibliothequeB, cat)).toEqual([]);
    expect(bookContents('livre-de-test-b', bibliothequeB, cat)).toEqual([
      { category: 'skills', entries: [{ id, label: 'Arrimage' }] },
    ]);
    expect(reverseGroups('characteristics', 'force', bibliothequeB, cat)).toEqual([
      { category: 'skills', title: 'Compétences liées', referrers: [{ category: 'skills', id, label: 'Arrimage' }] },
    ]);
    expect(tokenizeLinks(texte, undefined, undefined, bibliothequeB, cat)).toEqual([
      'Calibrage puis ', { category: 'skills', id, label: 'Arrimage', text: 'Arrimage' }, '.',
    ]);

    expect(labelIndex(bibliothequeA, cat)).toBe(indexA);
    expect(bookContents('livre-de-test-a', bibliothequeA, cat)).toEqual(contenuA);
    expect(reverseGroups('characteristics', 'force', bibliothequeA, cat)).toEqual(inverseA);
    expect(tokenizeLinks(texte, undefined, undefined, bibliothequeA, cat)).toEqual(liensA);
  });

  it('déduit les races accédant à une Carrière des espèces du catalogue effectif', () => {
    const source = { book: 'livre-de-base', page: 1 } as const;
    const bibliotheque = {
      'species.json': [{
        id: 'humains-reiklander', type: 'species', label: 'Espèce auteur', source,
        refChar: { id: 'humain' }, refCareer: { id: 'humain' }, movement: 4, fate: { fate: 0, resilience: 0, extra: 0 },
        skills: [], talents: [], grantGroups: [],
        baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0,
          agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
      }],
      [fichierDesCompetences]: [{
        id: 'competence-de-sonde', type: 'skills', label: 'Calibrage', source, acces: 'base',
        characteristic: 'force', desc: 'Compétence de test.',
      }],
    } satisfies LivreDeTest;
    const carriere = { id: 'artisan', type: 'careers', label: 'Artisan', class: { id: 'citadins' }, source } as const;
    const catA = catalogueDeTest({
      'species.json': [{ ...bibliotheque['species.json'][0], label: 'Espèce effective' }],
      'carrieres-aleatoires.json': [{
        id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Humain', source, tableauDuLdb: true,
        die: { n: 1, sides: 100 }, entries: [{ id: 'artisan', min: 1, max: 100 }],
      }],
      'careers.json': [carriere],
    });
    const catB = catalogueDeTest({ 'careers.json': [carriere] });
    const inverseA = [{
      category: 'especes', title: 'Races y accédant',
      referrers: [{ category: 'especes', id: 'humains-reiklander', label: 'Espèce effective' }],
    }];

    expect(reverseGroups('careers', 'artisan', bibliotheque, catA)).toEqual(inverseA);
    expect(reverseGroups('characteristics', 'force', bibliotheque, catB)).toEqual([{
      category: 'skills', title: 'Compétences liées',
      referrers: [{ category: 'skills', id: 'competence-de-sonde', label: 'Calibrage' }],
    }]);
    expect(reverseGroups('careers', 'artisan', bibliotheque, catB)).toEqual([]);
    expect(reverseGroups('careers', 'artisan', bibliotheque, catA)).toEqual(inverseA);
  });

  it('suit les effets et libellés des Sorts du catalogue en gardant leur publication auteur', () => {
    const id = 'sort-de-sonde';
    const sort = {
      id, type: 'spells', famille: 'mineure', ecole: 'Magie mineure', subType: null, cn: 0,
      range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: 'Sort de test.',
    } as const;
    const bibliotheque = {
      [fichierDesSorts]: [{ ...sort, label: 'Sort auteur', source: { book: 'livre-auteur-de-test', page: 1 } }],
    } satisfies LivreDeTest;
    const catA = catalogueDeTest({
      [fichierDesSorts]: [{
        ...sort, label: 'Sort Braise', source: { book: 'livre-effectif-de-test-a', page: 2 },
        effects: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } },
      }],
      'etats.json': [{
        id: 'en-flammes', type: 'etats', label: 'En flammes', marqueCouleur: '#fd5800',
        desc: 'État de test.', source: { book: 'livre-effectif-de-test-a', page: 2 },
      }],
    });
    const catB = catalogueDeTest({
      [fichierDesSorts]: [{
        ...sort, label: 'Sort Entaille', source: { book: 'livre-effectif-de-test-b', page: 3 },
        effects: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'hemorragique' } }] } },
      }],
      'etats.json': [{
        id: 'hemorragique', type: 'etats', label: 'Hémorragique', marqueCouleur: '#a52a2a',
        desc: 'État de test.', source: { book: 'livre-effectif-de-test-b', page: 3 },
      }],
    });
    const auteur = [{ category: 'spells', entries: [{ id, label: 'Sort auteur' }] }];
    const inverseA = [{ category: 'spells', title: 'Sorts l’infligeant', referrers: [{ category: 'spells', id, label: 'Sort Braise' }] }];

    expect(reverseGroups('etats', 'en-flammes', bibliotheque, catA)).toEqual(inverseA);
    expect(reverseGroups('etats', 'hemorragique', bibliotheque, catA)).toEqual([]);
    expect(bookContents('livre-auteur-de-test', bibliotheque, catA)).toEqual(auteur);
    expect(bookContents('livre-effectif-de-test-a', bibliotheque, catA)).toEqual([]);

    expect(reverseGroups('etats', 'hemorragique', bibliotheque, catB)).toEqual([
      { category: 'spells', title: 'Sorts l’infligeant', referrers: [{ category: 'spells', id, label: 'Sort Entaille' }] },
    ]);
    expect(reverseGroups('etats', 'en-flammes', bibliotheque, catB)).toEqual([]);
    expect(bookContents('livre-auteur-de-test', bibliotheque, catB)).toEqual(auteur);
    expect(bookContents('livre-effectif-de-test-b', bibliotheque, catB)).toEqual([]);

    expect(reverseGroups('etats', 'en-flammes', bibliotheque, catA)).toEqual(inverseA);
    expect(bookContents('livre-auteur-de-test', bibliotheque, catA)).toEqual(auteur);
  });

  it('restitue le texte intact quand le couple ne fournit aucun mot à lier', () => {
    const bibliotheque = {};
    const cat = catalogueDeTest({});
    const texte = '— Texte sans vocabulaire.';
    expect(tokenizeLinks(texte, undefined, undefined, bibliotheque, cat)).toEqual([texte]);
    expect(tokenizeLinks('', undefined, undefined, bibliotheque, cat)).toEqual([]);
  });

  it('les inverses suivent l’entrée EFFECTIVE de l’auteur sous le cœur de la partie (#1816)', () => {
    const source = { book: 'livre-de-test', page: 1 } as const;
    const manoeuvre = idDeFixture('maneuver', 'manoeuvre-de-l-inverse-de-test');
    const bibliotheque = {
      'traits.json': [{
        id: 'trait-de-l-inverse-de-test', type: 'traits', label: 'Trait octroyant', desc: 'Forme de base.', source,
        grantsManeuvers: [{ id: manoeuvre }],
        variants: [{ when: { coeur: '5e' }, grantsManeuvers: [] }],
      }],
      'maneuvers.json': [{
        id: manoeuvre, type: 'maneuvers', label: 'Manœuvre octroyée', rendu: null, kind: 'souffle',
        activation: 'free', coutEnAvantage: 2, ciblage: 'zone', effects: [], source,
      }],
    } satisfies LivreDeTest;
    const inverses = (coeur: '4e' | '5e') => reverseGroups('maneuvers', manoeuvre, bibliotheque, composer(bibliotheque, { regles: {}, coeur }));

    expect(inverses('4e').flatMap((g) => g.referrers.map((r) => r.id))).toEqual(['trait-de-l-inverse-de-test']);
    expect(inverses('5e')).toEqual([]);
  });
});
