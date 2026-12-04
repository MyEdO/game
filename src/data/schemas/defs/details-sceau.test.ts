/**
 * #1525 — le sceau des surcharges par race de `details.texts` : `bySpecies` est keyé par les ids du catalogue des
 * races (`details.ts`, champ `bySpecies`). Le SCHÉMA refuse toute autre clé AU CHARGEMENT (une surcharge d'une race
 * inconnue serait chargée et jamais rendue).
 */
import { describe, expect, it } from 'vitest';
import { schema } from './details';
import detailsJson from '../../details.json';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDeTest, documentDeRaceDeTest, livreDe } from '../catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

type Details = { texts: { nom: { all: string; bySpecies: Record<string, string> } } };
const clone = (): Details => structuredClone(detailsJson) as unknown as Details;

const livre = livreDe(catalogueDuProcessus());
const RACE_DE_FIXTURE = 'race-de-fixture';
const cat = catalogueDeTest({ ...livre, 'races.json': [...livre['races.json']!, documentDeRaceDeTest(RACE_DE_FIXTURE, { book: 'livre-de-base', page: 1 })] });

describe('details.json — les surcharges par race sont SCELLÉES par le catalogue des races', () => {
  it('m0 TÉMOIN : le document RÉEL parse, et la clé d’une race du catalogue est acceptée', () => {
    expect(parserSousCatalogue(schema, detailsJson, cat).success).toBe(true);
    const doc = clone();
    doc.texts.nom.bySpecies[RACE_DE_FIXTURE] = 'texte';
    expect(parserSousCatalogue(schema, doc, cat).success).toBe(true);
  });

  const refusees = ['race-absente', 'Race race-de-fixture', ''];
  for (const cle of refusees) {
    it(`refuse la clé hors catalogue « ${cle} »`, () => {
      const doc = clone();
      doc.texts.nom.bySpecies[cle] = 'texte';
      expect(parserSousCatalogue(schema, doc, cat).success).toBe(false);
    });
  }
});
