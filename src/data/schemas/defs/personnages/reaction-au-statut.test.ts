/** LDB 08 l.40-46. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, LIVRE_DE_TEST, SOURCE_DE_TEST } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './reaction-au-statut';

const cat = catalogueDeTest(LIVRE_DE_TEST);
const table = {
  id: 'reactions-de-fixture', type: 'reaction-au-statut', label: 'Réactions de test',
  maison: 'Document synthétique pour le test.',
  source: SOURCE_DE_TEST,
  die: { n: 1, sides: 10 },
  entries: [
    { id: 'reaction-basse', min: 1, max: 3, issue: 'braver-le-statut' },
    { id: 'reaction-mediane', min: 4, max: 6, issue: 'reactions-classiques' },
    { id: 'reaction-haute', min: 7, max: 10, issue: 'opinions-extremes' },
  ],
};

describe('reaction-au-statut.json — rangées', () => {
  it('accepte une table qui couvre le d10', () => {
    expect(parserSousCatalogue(schema, table, cat).success).toBe(true);
  });

  it('refuse une rangée retirée en nommant le trou dans le d10', () => {
    const resultat = parserSousCatalogue(schema, { ...table, entries: [table.entries[0], table.entries[2]] }, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['entries'],
        message: "reaction-au-statut.json › reactions-de-fixture : les rangées ne couvrent pas le 1d10 d'un seul tenant"
          + ' — la rangée « reaction-haute » (7-10) commence à 7 au lieu de 4.',
      }),
    ]);
  });

  it('refuse une issue hors du tableau au chemin de la rangée', () => {
    const [premiere, mediane, derniere] = table.entries;
    const entries = [premiere, { ...mediane, issue: 'indifference' }, derniere];
    const resultat = parserSousCatalogue(schema, { ...table, entries }, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: ['entries', 1, 'issue'], code: 'invalid_value' }),
    ]);
  });
});
