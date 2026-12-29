/** #1897, #2993 */
import { describe, it, expect } from 'vitest';
import { CHAR_KEYS } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import type { Catalogue } from './schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { especeDApparenceSchema, messageDEspeceInconnue } from './schemas/grammaire/valeurs/objets';

const vide = catalogueDeTest({});
const source = { book: idDeFixtureSousCatalogue('book', 'livre-des-especes-d-apparence-de-test', undefined, vide), page: 1 };
const race = idDeFixtureSousCatalogue('race', 'race-d-apparence-de-test', undefined, vide);
const colonne = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-d-apparence-de-test', 'colonne', vide);
const especeJouable = {
  id: 'espece-jouable-de-test', type: 'species', label: 'Espèce jouable de test',
  source, refChar: { id: race }, refCareer: { id: colonne }, movement: 4, fate: { fate: 0, resilience: 0, extra: 0 },
  skills: [], talents: [], grantGroups: [], baseChar: tableTotale(CHAR_KEYS, () => 30),
} satisfies NonNullable<LivreDeTest['species.json']>[number];
const planDuBestiaire = {
  id: 'espece-du-bestiaire-de-test', type: 'planDeBestiaire', label: 'Espèce du bestiaire de test',
  omis: 'Fixture sans rendu.', localisations: 'humanoide', maison: 'Entrée de test',
} satisfies NonNullable<LivreDeTest['planDeBestiaire.json']>[number];
const catalogueJouable = catalogueDeTest({ 'species.json': [especeJouable] });
const catalogueBestiaire = catalogueDeTest({ 'planDeBestiaire.json': [planDuBestiaire] });

const espece = (id: string, catalogue: Catalogue) => parserSousCatalogue(especeDApparenceSchema, id, catalogue);

describe('espèce d’apparence — un id de catalogue', () => {
  it('admet une espèce jouable dans le seul catalogue qui la porte', () => {
    expect(espece(especeJouable.id, catalogueJouable)).toEqual({ success: true, data: especeJouable.id });
    expect(espece(especeJouable.id, catalogueBestiaire).success).toBe(false);
    expect(espece(especeJouable.id, catalogueJouable).success).toBe(true);
  });

  it('admet une espèce du plan de bestiaire dans le seul catalogue qui la porte', () => {
    expect(espece(planDuBestiaire.id, catalogueBestiaire)).toEqual({ success: true, data: planDuBestiaire.id });
    expect(espece(planDuBestiaire.id, catalogueJouable).success).toBe(false);
    expect(espece(planDuBestiaire.id, catalogueBestiaire).success).toBe(true);
  });

  it('refuse une espèce inconnue', () => {
    expect(espece('toString', catalogueJouable).success).toBe(false);
    expect(espece('forme-inconnue', catalogueBestiaire).error?.issues).toEqual([
      expect.objectContaining({ path: [], message: messageDEspeceInconnue('forme-inconnue') }),
    ]);
  });
});
