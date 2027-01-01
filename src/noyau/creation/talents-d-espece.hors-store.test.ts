import { describe, expect, it } from 'vitest';
import { SOURCE_DE_TEST, catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { schema as schemaDesEspeces } from '../../data/schemas/defs/personnages/species';
import { schema as schemaDesTalentsAleatoires } from '../../data/schemas/defs/personnages/talents-aleatoires';
import { versDisque } from '../../data/schemas/grammaire/prose';
import { catalogueDuBanc } from '../banc.testkit';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { avecLeJetDuTalent, speciesTalentRandomDrawn, tiragesDeTalentAFaire } from './brouillon';
import { newDraft, withSpecies } from './tiragesDuBrouillon';
import { apresLeGeste } from './pagesDeLaCreation';
import { rubriquesDeLaPage } from './vueDeLaCreation';

describe('la référence à une table de Talents, de l’atelier à la création', () => {
  it('édite la table d’une option, affiche les dés actifs, tire sur la nouvelle table et refuse une référence morte', () => {
    const livre = livreDe(catalogueDuBanc());
    const base = catalogueDeTest(livre);
    const tables = collectionDuCatalogue('talentsAleatoires', base);
    const especes = collectionDuCatalogue('species', base);
    const espece = especes.find((esp) => esp.id === 'humains-nordland')!;
    const id = 'autres-talents-du-nordland';
    const table = {
      id, type: tables[0].type, label: 'Autres Talents du Nordland', maison: 'Table du test', source: SOURCE_DE_TEST,
      die: { n: 2, sides: 6 },
      entries: [{ id: 'ambidextre', min: 2, max: 12 }],
    };
    const modifier = (cible: string) => ({
      ...espece,
      talents: espece.talents.map((a) => 'of' in a
        ? { ...a, of: a.of.map((option) => 'table' in option ? { ...option, table: { id: cible } } : option) }
        : a),
    });
    const avecTable = [...tables, table];
    expect(parserSousCatalogue(schemaDesTalentsAleatoires, versDisque(avecTable), base).success).toBe(true);
    const livreAvecTable = { ...livre, 'talents-aleatoires.json': avecTable };
    const surcharger = (cible: string) => especes.map((esp) => esp.id === espece.id ? modifier(cible) : esp);
    const cat = catalogueDeTest({ ...livreAvecTable, 'species.json': surcharger(id) });
    expect(parserSousCatalogue(schemaDesEspeces, versDisque(surcharger(id)), cat).success).toBe(true);

    const d = withSpecies(newDraft(1, cat), espece.id);
    const page = () => rubriquesDeLaPage(d, 'skills.talents', undefined, cat);
    expect(page().find((r) => r.id === 'tirage')).toMatchObject({ donnees: { genre: 'talents', n: 2, des: [{ n: 1, sides: 100 }] } });
    const adresseChoix = adresseDeCreation.especeTalent(2);
    const choix = page().find((r) => r.id === `option/${adresseChoix}`);
    if (choix?.genre !== 'choix') throw new Error('Choix de Talent absent');
    const option = choix.options.find((o) => o.geste.geste === 'talentDEspece' && 'table' in o.geste.args[1]);
    expect(option?.geste).toMatchObject({ args: [adresseChoix, { pick: 1, table: { id } }] });
    const dChoisi = apresLeGeste(d, option!.geste, cat);
    const geste = rubriquesDeLaPage(dChoisi, 'skills.talents', undefined, cat).find((r) => r.id === 'tirage');
    expect(geste).toMatchObject({ donnees: { genre: 'talents', n: 3, des: [{ n: 2, sides: 6 }, { n: 1, sides: 100 }] } });
    if (geste?.genre !== 'geste') throw new Error('Tirage de Talents absent');
    const tire = tiragesDeTalentAFaire(dChoisi, cat).reduce((b, x) => avecLeJetDuTalent(b, x.adresse, 7), dChoisi);
    expect(speciesTalentRandomDrawn(tire, cat).find((r) => r.adresse === adresseDeCreation.especeTirage(2, 0))?.ref)
      .toEqual({ id: 'ambidextre' });

    const refuse = parserSousCatalogue(schemaDesEspeces, versDisque(surcharger('table-fantome')), cat);
    expect(refuse.success).toBe(false);
    expect(refuse.success ? [] : refuse.error.issues.map((issue) => issue.message))
      .toEqual(expect.arrayContaining([expect.stringMatching(/table-fantome.*absent du catalogue des tables de Talents aléatoires/)]));
    expect(collectionDuCatalogue('species', base).find((esp) => esp.id === espece.id)).toBe(espece);
  });
});
