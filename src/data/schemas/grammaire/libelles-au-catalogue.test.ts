/**
 * Libellés au catalogue (#5070) : un nœud qui déclare `libellesAuCatalogue` nomme ses valeurs ou ses clés par la
 * collection de cette clé sous le catalogue reçu (`valeursSous`, `libellesDesCles`).
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { libellesDesCles, nommerChamps, nommerNoeud, valeursDe, valeursSous } from './meta';
import { settlementSchema } from './valeurs';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { weatherIdSchema } from '../defs/weather';
import { tableTotale } from '../../../lib/tableTotale';

const NOMS_DE_TEST = { printemps: 'Germinal de test', ete: 'Messidor de test', automne: 'Brumaire de test', hiver: 'Nivôse de test' };
type IdDeTest = keyof typeof NOMS_DE_TEST;
const IDS_DE_TEST = Object.keys(NOMS_DE_TEST) as [IdDeTest, ...IdDeTest[]];

/** Un `weather.json` de suite : quatre saisons aux libellés de test, chacune à une seule rangée, et une fiche par météo. */
const meteoDeTest = {
  id: 'weather',
  type: 'weather' as const,
  label: 'Météo de la suite',
  maison: 'fixture de test',
  seasons: IDS_DE_TEST.map((id) => ({ id, label: NOMS_DE_TEST[id], die: { n: 1, sides: 100 }, entries: [{ min: 1, max: 100, weather: 'sec' as const }] })),
  physicalTestChars: [],
  conditions: weatherIdSchema.options.map((id) => ({ id, label: `Météo ${id} de test` })),
};

const CAT = catalogueDeTest({ 'weather.json': meteoDeTest });
const SANS_METEO = catalogueDeTest({});
const IDS = { printemps: 'printemps', ete: 'ete', automne: 'automne', hiver: 'hiver' };
const ENUM = nommerNoeud(z.enum(IDS_DE_TEST), { libellesAuCatalogue: 'weather' });
const OBJET = nommerNoeud(z.strictObject(tableTotale(IDS_DE_TEST, () => z.number())), { libellesAuCatalogue: 'weather' });

describe('libellés au catalogue — un nœud se nomme par sa collection, sous le catalogue reçu', () => {
  it('`valeursSous` nomme chaque valeur de l’enum par le libellé de son entrée, dans l’ordre des options', () => {
    expect(Object.entries(valeursSous(ENUM, CAT) ?? {})).toEqual(Object.entries(NOMS_DE_TEST));
  });

  it('`libellesDesCles` nomme chaque clé de l’objet', () => {
    expect(libellesDesCles(OBJET, CAT)).toEqual(NOMS_DE_TEST);
  });

  it('une entrée absente du catalogue se nomme par son id', () => {
    expect(valeursSous(ENUM, SANS_METEO)).toEqual(IDS);
    expect(libellesDesCles(OBJET, SANS_METEO)).toEqual(IDS);
  });

  it('un nœud à libellés ÉCRITS se lit tel qu’écrit, un nœud sans déclaration reste muet', () => {
    expect(valeursSous(settlementSchema, CAT)).toEqual(valeursDe(settlementSchema));
    expect(libellesDesCles(nommerChamps(z.strictObject({ a: z.number() }), { a: { label: 'A' } }), CAT)).toEqual({ a: 'A' });
    expect(valeursSous(z.enum(['a', 'b']), CAT)).toBeUndefined();
    expect(libellesDesCles(z.strictObject({ a: z.number() }), CAT)).toBeUndefined();
  });
});
