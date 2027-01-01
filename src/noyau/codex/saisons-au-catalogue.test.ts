/**
 * L'atelier nomme la saison sous le catalogue (#5070) : sous-formulaire d'un prix saisonnier, `select` de saison,
 * variantes du prix d'une cargaison.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { choixDuNoeud, inferFields, unionDuNoeud } from './editFields';
import { prixSaisonnierSchema } from '../../data/schemas/grammaire/valeurs/monnaie';
import { saisonSchema } from '../../data/schemas/grammaire/valeurs/meteo';
import { nommerNoeud } from '../../data/schemas/grammaire/meta';
import { noeudDuChamp, noeudObjet, schemaForFile } from '../../data/schemas/validate';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

const NOMS_DE_TEST = { printemps: 'Germinal de test', ete: 'Messidor de test', automne: 'Brumaire de test', hiver: 'Nivôse de test' };

const catalogueSaisonnier = (noms: Record<keyof typeof NOMS_DE_TEST, string>) => catalogueDeTest({
  'weather.json': {
    id: 'weather',
    type: 'weather',
    label: 'Météo de la suite',
    maison: 'fixture de test',
    saisons: saisonSchema.options.map((id) => ({
      id,
      label: noms[id],
      debut: { mois: 'jahrdrung', jour: 1 },
      provenanceDuDebut: { maison: 'fixture de test' },
      die: { n: 1, sides: 100 },
      entries: [{ min: 1, max: null, temps: { id: 'sec' as const } }],
    })),
    physicalTestChars: [],
    conditions: [{ id: 'sec', label: 'Météo sec de test', icon: 'meteo/beau' }],
    temperatures: [], precipitations: [], visibilites: [], vents: [],
  },
});

const AUTRES_NOMS = { printemps: 'Avril', ete: 'Juillet', automne: 'Octobre', hiver: 'Janvier' };
const CAT = catalogueSaisonnier(NOMS_DE_TEST);
const AUTRE_CAT = catalogueSaisonnier(AUTRES_NOMS);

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

  it('le même nœud de choix reprend les libellés de chaque catalogue', () => {
    const choix = (noms: typeof NOMS_DE_TEST) => saisonSchema.options.map((valeur) => ({ valeur, libelle: noms[valeur] }));
    expect(choixDuNoeud(saisonSchema, CAT)).toEqual(choix(NOMS_DE_TEST));
    expect(choixDuNoeud(saisonSchema, AUTRE_CAT)).toEqual(choix(AUTRES_NOMS));
    expect(choixDuNoeud(saisonSchema, CAT)).toEqual(choix(NOMS_DE_TEST));
  });

  it('le même nœud d’union reprend les libellés de ses discriminants sous chaque catalogue', () => {
    const branche = (saison: 'printemps' | 'hiver') => z.strictObject({
      saison: nommerNoeud(z.enum([saison]), { libellesAuCatalogue: 'weather' }),
    });
    const noeud = z.discriminatedUnion('saison', [branche('printemps'), branche('hiver')]);

    expect(unionDuNoeud(noeud, CAT)?.variantes).toMatchObject([
      { cle: 'printemps', libelle: NOMS_DE_TEST.printemps },
      { cle: 'hiver', libelle: NOMS_DE_TEST.hiver },
    ]);
    expect(unionDuNoeud(noeud, AUTRE_CAT)?.variantes).toMatchObject([
      { cle: 'printemps', libelle: AUTRES_NOMS.printemps },
      { cle: 'hiver', libelle: AUTRES_NOMS.hiver },
    ]);
    expect(unionDuNoeud(noeud, CAT)?.variantes).toMatchObject([
      { cle: 'printemps', libelle: NOMS_DE_TEST.printemps },
      { cle: 'hiver', libelle: NOMS_DE_TEST.hiver },
    ]);
  });

  it('le prix d’une cargaison offre la variante « par saison » et la variante « dés »', () => {
    expect(unionDuNoeud(noeudDuChamp('cargoes.json', 'price'), CAT)?.variantes.map((v) => v.libelle)).toEqual(['par saison', 'dés']);
  });
});
