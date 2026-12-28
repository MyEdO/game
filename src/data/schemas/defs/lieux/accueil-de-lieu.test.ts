/** L'accueil d'un lieu en donnée : la table d'accueil (`nature: 'accueil'`, `tables.ts`) et les champs d'un établissement qui
 *  la jouent (`placeServiceSchema`). GMB 33 l.23-31 ; MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../../catalogueAvec.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { placeServiceSchema } from '../../defs-scenes/worldmap';
import { validateDataset } from '../../validate';

const envers = { op: 'grantPsychTrait', psychType: { id: 'haine' }, envers: 'porteur' };
const rangee = (over: object = {}) => ({ id: 'rangee', label: 'Rangée', min: 1, max: null, ops: [envers], ...over });
const table = (over: object = {}) => ({
  id: 'accueil-de-test', type: 'tables', kind: 'parValeur', nature: 'accueil', label: 'Accueil de test', borneHauteOuverte: true,
  source: { book: 'livre-de-base', page: 1 }, entries: [rangee()], ...over,
});
const ORDINAIRE = table({ id: 'table-de-test', nature: undefined, entries: [rangee({ ops: [] })] });
const CAT = catalogueAvec({
  'lieux-services.json': [{ id: 'maison-de-test', type: 'lieux-services', label: 'Maison de test' }],
  'tables.json': [table(), ORDINAIRE] as never,
});
const dit = (t: object) => validateDataset('tables.json', [t], CAT);

describe('la table d’accueil', () => {
  it('ne porte que des Traits envers le visiteur, sur des rangées lues par l’écart', () => {
    expect(dit(table())).toBeNull();
    expect(dit(table({ borneHauteOuverte: undefined, entries: [rangee({ max: 3 })] }))).toMatch(/dernière rangée ouverte/);
  });

  it.each([
    ['une autre op', [{ op: 'wounds', amount: 1 }]],
    ['un Trait envers une Cible écrite', [{ op: 'grantPsychTrait', psychType: { id: 'haine' }, target: { id: 'elfe' } }]],
  ])('%s est refusée', (_, ops) => {
    expect(dit(table({ entries: [rangee({ ops })] }))).toMatch(/que des Traits psychologiques envers le porteur/);
  });

  it('« envers » est refusé hors d’une table d’accueil', () => {
    expect(dit({ ...ORDINAIRE, entries: [rangee()] })).toMatch(/qu’à une table d’accueil/);
  });
});

describe('l’établissement qui accueille selon le Statut', () => {
  const refus = (doc: object): string[] => {
    const r = parserSousCatalogue(placeServiceSchema, { id: 'maison', kind: { id: 'maison-de-test' }, ...doc }, CAT);
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  const accueil = { savoirVivre: 'nobles', habitue: { kind: 'species', id: 'halflings' }, accueil: { id: 'accueil-de-test' } };

  it('étiquette, habitué et table accompagnent son Échelon', () => {
    expect(refus({ echelon: 'or', ...accueil })).toEqual([]);
    expect(refus(accueil).sort()).toEqual(['accueil', 'habitue', 'savoirVivre']);
  });

  it('une table qui n’est pas d’accueil est refusée', () => {
    expect(refus({ echelon: 'or', accueil: { id: 'table-de-test' } })).toEqual(['accueil.id']);
  });
});
