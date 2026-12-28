/** Les champs que seule lit la règle du Statut (`modificateursDeStatut`) ne s'écrivent que sur elle. LDB 08 l.57-83 */
import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/regles/regles';

const cat = catalogueDuProcessus();
const refus = (id: 'statut' | 'main-secondaire', rangee: object, plus: object = {}): string[] => {
  const { variants: _variants, desc: _desc, rangees = [], ...regle } = structuredClone(entreeDe('regles', id, cat)!) as { variants?: unknown; desc?: unknown; rangees?: object[] };
  return parserSousCatalogue(schema, [{ ...regle, rangees: [{ ...rangees[0], ...rangee }, ...rangees.slice(1)], ...plus }], cat).error?.issues.map((i) => i.path.slice(1).join('.')) ?? [];
};

it('une rangée du Statut nomme ses Compétences', () => {
  expect(refus('statut', {})).toEqual([]);
  expect(refus('statut', { skills: undefined })).toEqual(['rangees.0.skills']);
});

it('une autre règle n’a ni Compétences, ni Condition, ni mendicité, ni opinions extrêmes', () => {
  expect(refus('main-secondaire', {})).toEqual([]);
  expect(refus('main-secondaire', { skills: ['charme'], when: { kind: 'always' }, mendicite: true })).toEqual(['rangees.0.skills', 'rangees.0.when', 'rangees.0.mendicite']);
  expect(refus('main-secondaire', {}, { opinionsExtremes: { inverse: ['charme'], avis: 10 } })).toContain('opinionsExtremes');
});
