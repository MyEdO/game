/**
 * #5876 — une entrée dont un effet déclenché écrit son geste au journal déclare le rendu de sa vignette (`exigerLeRenduDuGeste`),
 * `null` compris ; une entrée sans effet n'en porte aucun.
 */
import { describe, expect, it } from 'vitest';
import { schema as traitsSchema } from '../defs/creatures/traits';
import { schema as talentsSchema } from '../defs/personnages/talents';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';

type Schema = Parameters<typeof parserSousCatalogue>[0];

const livre = idDeFixture('book', 'livre-de-la-fixture-5876');
const CAT = catalogueAvec({ 'books.json': [{ id: livre, type: 'books', label: 'Livre de la fixture', abbr: 'F.+', language: 'VF', folder: null }] } as never);
const EFFETS = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } } }];

/** Les champs propres à chaque dataset, hors du rendu. */
const PROPRES: Record<string, Record<string, unknown>> = { traits: {}, talents: { max: null, test: null, specs: [] } };

const fautes = (schema: Schema, type: string, champs: Record<string, unknown>): string[] => {
  const entree = { id: 'entree-de-la-fixture-5876', type, label: 'Entrée', desc: 'Texte.', source: { book: livre, page: 1 }, ...PROPRES[type], ...champs };
  const r = parserSousCatalogue(schema, [entree], CAT);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

describe('#5876 — le rendu du geste d’une entrée à effets déclenchés', () => {
  it.each([['trait', traitsSchema, 'traits'], ['talent', talentsSchema, 'talents']] as const)('%s à effets sans rendu : refusé', (_nom, schema, type) => {
    expect(fautes(schema, type, { effects: EFFETS })).toEqual(['0.rendu Une entrée à effets déclenchés déclare le rendu de son geste (vide : la vignette seule).']);
  });

  it.each([['trait', traitsSchema, 'traits'], ['talent', talentsSchema, 'talents']] as const)('%s à effets au rendu vide, ou sans effet ni rendu : admis', (_nom, schema, type) => {
    expect(fautes(schema, type, { effects: EFFETS, rendu: null })).toEqual([]);
    expect(fautes(schema, type, {})).toEqual([]);
  });
});
