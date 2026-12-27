/** Les valeurs d'auteur portent leur provenance, refusée absente par le schéma : la `valeur` d'un Trait (`traits.json`) et
 *  des Tailles (`sizes.json`), le compte dans la valeur d'une Caractéristique (`characteristics.json`) et d'une Compétence
 *  (`skills.json`), l'`ajustement` et les `milieux` d'un profil du bestiaire (`creatures.json`).
 *  MyEdO/game#6552 ; MyEdO/game#6550 ; MyEdO/game#6609 */
import { describe, expect, it } from 'vitest';
import { schema as traits } from './creatures/traits';
import { schema as sizes } from './creatures/sizes';
import { schema as creatures } from './creatures/creatures';
import { schema as characteristics } from './personnages/characteristics';
import { schema as skills } from './personnages/skills';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';
import { FORET, LIVRE_DES_MILIEUX } from '../../../engine/milieuxDeTest.testkit';
import { BLESSURES_DU_BANC } from '../../../engine/tailles.testkit';

const cat = catalogueDuProcessus();
const vivant = livreDe(cat);
const chemins = (r: { success: boolean; error?: { issues: readonly { path: readonly PropertyKey[] }[] } }): string[] =>
  r.success ? [] : r.error!.issues.map((i) => i.path.join('.'));

describe('valeur d’un Trait, d’une Taille, d’une Caractéristique et d’une Compétence', () => {
  const source = { book: 'livre-de-base', page: 1 };
  const trait = { id: idDeFixture('trait', 'trait-de-fixture'), type: 'traits', label: 'Trait de fixture', desc: 'Trait de fixture.', source, valeur: { base: 50, parPoint: -10 } };
  const TABLE = { minuscule: 0, tresPetite: 0, petite: 0, moyenne: 0, grande: 0, enorme: 0, monstrueuse: 0 };
  const COMPTE = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
  const caracteristique = { id: 'force', type: 'characteristics', label: 'Force', abr: 'F', nature: 'roll', desc: 'Caractéristique de fixture.', source, compteALaValeur: true };
  const competence = { id: idDeFixture('skill', 'competence-de-fixture'), type: 'skills', label: 'Compétence de fixture', characteristic: 'force', acces: 'base', desc: 'Compétence de fixture.', source, compteALaValeur: true };
  const tailles = { id: 'sizes', type: 'sizes', label: 'Tailles de fixture', source, blessures: BLESSURES_DU_BANC, cranCRB: TABLE, compteAuSurnombre: COMPTE, shipboardEnc: TABLE, vehicleEnc: TABLE, footprintSide: TABLE, valeur: { grande: 100 } };

  it.each([
    ['un Trait', traits, [trait], '0.provenanceDeLaValeur'],
    ['une Taille', sizes, tailles, 'provenanceDeLaValeur'],
    ['une Caractéristique', characteristics, [caracteristique], '0.provenanceDeLaValeur'],
    ['une Compétence', skills, [competence], '0.provenanceDeLaValeur'],
  ] as const)('la valeur d’%s sans provenance est refusée, avec sa provenance elle est admise', (_, schema, entree, chemin) => {
    expect(chemins(parserSousCatalogue(schema, entree, cat))).toEqual([chemin]);
    const prouvee = Array.isArray(entree) ? [{ ...entree[0], provenanceDeLaValeur: { maison: 'raison' } }] : { ...entree, provenanceDeLaValeur: { maison: 'raison' } };
    expect(chemins(parserSousCatalogue(schema, prouvee, cat))).toEqual([]);
  });

  it('le Trait de Taille ne porte pas de valeur', () => {
    const taille = { ...trait, specsSource: 'sizes', provenanceDeLaValeur: { maison: 'raison' } };
    expect(chemins(parserSousCatalogue(traits, [taille], cat))).toEqual(['0.valeur']);
  });
});

describe('provenance des valeurs d’un profil du bestiaire', () => {
  const espece = idDeFixture('planDeBestiaire', 'espece-de-fixture');
  const bestiaire = catalogueDeTest({
    ...LIVRE_DES_MILIEUX,
    'books.json': vivant['books.json'],
    'planDeBestiaire.json': [{ id: espece, type: 'planDeBestiaire', label: 'Espèce de fixture', omis: 'Fixture sans rendu.', localisations: 'humanoide', maison: 'fixture' }],
  });
  const profil = {
    id: idDeFixture('creature', 'profil-de-fixture'), type: 'creatures', label: 'Profil de fixture', title: null, folder: null, char: { B: 10 },
    traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], source: { book: 'livre-de-base', page: 1 }, appearance: { species: espece }, sansRecolte: 'Créature de banc.',
  };

  it.each([
    ['ajustement', 5, 'provenanceDeLAjustement'],
    ['milieux', [FORET], 'provenanceDesMilieux'],
  ] as const)('`%s` sans provenance est refusé, avec sa provenance il est admis', (champ, valeur, provenance) => {
    expect(chemins(parserSousCatalogue(creatures, [{ ...profil, [champ]: valeur }], bestiaire))).toEqual([`0.${provenance}`]);
    const r = parserSousCatalogue(creatures, [{ ...profil, [champ]: valeur, [provenance]: { maison: 'raison' } }], bestiaire);
    expect(chemins(r)).toEqual([]);
  });
});

describe('les milieux du bestiaire livré', () => {
  it('toute créature générique porte la provenance de ses milieux, ou de leur absence', () => {
    const sans = vivant['creatures.json']!.filter((c) => c.named !== true && c.provenanceDesMilieux === undefined).map((c) => c.id);
    expect(sans, `${sans.length} créature(s) générique(s) sans provenance des milieux`).toEqual([]);
  });
});
