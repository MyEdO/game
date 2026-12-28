/** La fiche Codex d'un Talent dit ce que sa ligne « Tests » donne, quand son texte source ne la porte pas. CRB 021 l.5, l.514, l.530, l.680 */
import { describe, expect, it } from 'vitest';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { humanizeDonneDuTest } from './mots/flux';

type Test = NonNullable<NonNullable<LivreDeTest['talents.json']>[number]['test']>;
const CAT = catalogueAvec({}, { regles: {}, coeur: '5e' });
const dite = (matches: Test['matches']) => humanizeDonneDuTest({ matches }, [], CAT);

describe('la ligne « Tests » qui donne', () => {
  it.each<[string, Test['matches'], string | null]>([
    ['les unités', [{ skill: { id: 'ragot' }, donne: 'unites' }], 'Ragot : le DR ou le dé des unités, au mieux'],
    ['la dispense, son contexte et son plafond', [{ skill: { id: 'ramer' }, contexte: 'perilDesEaux', jusqua: 'intermediaire', donne: 'dispense' }],
      'Ramer, pour traverser des eaux dangereuses, jusqu’à Intermédiaire (+0 DR) : la dispense du Test'],
    ['deux Tests', [{ skill: { id: 'charme' }, donne: 'avantage' }, { skill: { id: 'ragot' }, donne: 'unites' }],
      'Charme : l’Avantage ; Ragot : le DR ou le dé des unités, au mieux'],
    ['la menace de l’instance, après son usage', [{ menaceDeLInstance: true, apresLUsage: true, donne: 'avantage' }],
      'Test contre la menace de la spécialisation, une fois son usage de la séance pris : l’Avantage'],
    ['le DR par Niveau que le texte imprime', [{ skill: { id: 'ragot' }, donne: 'drParNiveau' }], 'Ragot : +1 DR par Niveau'],
    ['rien d’autre que son DR', [{ skill: { id: 'ragot' } }], null],
  ])('%s', (_cas, matches, phrase) => {
    expect(dite(matches)).toBe(phrase);
  });
});
