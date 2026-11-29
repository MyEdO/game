/**
 * L'atelier nomme la saison sous le catalogue (#5070) : sous-formulaire d'un prix saisonnier, `select` de saison,
 * variantes du prix d'une cargaison.
 */
import { describe, expect, it } from 'vitest';
import { choixDuNoeud, inferFields, unionDuNoeud } from './editFields';
import { prixSaisonnierSchema, saisonSchema } from '../../data/schemas/grammaire/valeurs';
import { valeursSous } from '../../data/schemas/grammaire/meta';
import { weatherIdSchema } from '../../data/schemas/defs/weather';
import { noeudDuChamp, noeudObjet, schemaForFile } from '../../data/schemas/validate';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

const NOMS_DE_TEST = { printemps: 'Germinal de test', ete: 'Messidor de test', automne: 'Brumaire de test', hiver: 'Nivôse de test' };

const CAT = catalogueDeTest({
  'weather.json': {
    id: 'weather',
    type: 'weather',
    label: 'Météo de la suite',
    maison: 'fixture de test',
    seasons: (Object.keys(NOMS_DE_TEST) as (keyof typeof NOMS_DE_TEST)[]).map((id) => ({
      id,
      label: NOMS_DE_TEST[id],
      die: { n: 1, sides: 100 },
      entries: [{ min: 1, max: 100, weather: 'sec' as const }],
    })),
    physicalTestChars: [],
    conditions: weatherIdSchema.options.map((id) => ({ id, label: `Météo ${id} de test` })),
  },
});

describe('saisons à l’atelier, sous le catalogue', () => {
  it('le sous-formulaire d’un prix saisonnier vide offre les quatre saisons, nommées sous le catalogue', () => {
    const champs = inferFields([{}], { noeud: prixSaisonnierSchema, niveau: 'profondeur' }, CAT);
    expect(champs.map((c) => [c.key, c.label])).toEqual(Object.entries(NOMS_DE_TEST));
  });

  it('la saison d’une cargaison aléatoire est un `select` aux libellés du catalogue', () => {
    const entree = noeudObjet(schemaForFile('cargaisons-aleatoires.json'));
    const saison = inferFields([{ saison: 'hiver' }], { noeud: entree, niveau: 'profondeur' }, CAT).find((c) => c.key === 'saison');
    expect(saison).toMatchObject({ kind: 'select', valeurs: NOMS_DE_TEST });
  });

  it('les choix de saison sont nommés par le catalogue du processus', () => {
    const noms = valeursSous(saisonSchema, catalogueDuProcessus())!;
    expect(choixDuNoeud(saisonSchema)).toEqual(saisonSchema.options.map((valeur) => ({ valeur, libelle: noms[valeur] })));
  });

  it('le prix d’une cargaison offre la variante « par saison » et la variante « dés »', () => {
    expect(unionDuNoeud(noeudDuChamp('cargoes.json', 'price'))?.variantes.map((v) => v.libelle)).toEqual(['par saison', 'dés']);
  });
});
