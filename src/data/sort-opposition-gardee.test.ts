/** La garde de l'opposition de lancement (`SpellData.opposed.garde`) est une Condition de la grammaire : une garde hors
 *  vocabulaire est refusée au parse. #6035 */
import { describe, it, expect } from 'vitest';
import { schema as spellsSchema } from './schemas/defs/magie/spells';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const sortGarde = (garde: unknown) => ({
  id: 'sort-oppose-garde-de-test', type: 'spells', label: 'Sort de test', famille: 'arcane', ecole: 'Magie des Arcanes',
  subType: null, cn: 0, range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' },
  desc: 'Sort de test.', source: { book: 'guide-frenchy', page: 1 },
  opposed: { characteristic: 'force-mentale', garde },
});

describe('schéma — `opposed.garde` est une Condition', () => {
  it('une garde `relation` est admise, une garde hors vocabulaire refusée', () => {
    const parse = (garde: unknown) => parserSousCatalogue(spellsSchema, [sortGarde(garde)], catalogueDuProcessus()).success;
    expect(parse({ kind: 'relation', who: 'target', is: 'adversaire' })).toBe(true);
    expect(parse({ kind: 'relation', who: 'target', is: 'reticent' })).toBe(false);
  });
});
