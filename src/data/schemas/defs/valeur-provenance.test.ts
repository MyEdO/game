/** Les valeurs d'auteur portent leur provenance, refusée absente par le schéma : la Condition `si` d'un aspect de
 *  Puissance (`mass-battle.json`), l'`ajustement` et les `milieux` d'un profil du bestiaire (`creatures.json`).
 *  MyEdO/game#6552 ; MyEdO/game#6550 */
import { describe, expect, it } from 'vitest';
import { schema as massBattle } from './mass-battle';
import { schema as creatures } from './creatures';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';
import { FORET, LIVRE_DES_MILIEUX } from '../../../engine/milieuxDeTest.testkit';

const cat = catalogueDuProcessus();
const vivant = livreDe(cat);
const chemins = (r: { success: boolean; error?: { issues: readonly { path: readonly PropertyKey[] }[] } }): string[] =>
  r.success ? [] : r.error!.issues.map((i) => i.path.join('.'));

describe('provenance de la Condition d’un aspect de Puissance', () => {
  const source = { book: 'livre-de-base', page: 1 };
  const rangee = {
    id: 'aspect-de-fixture', label: 'Aspect de fixture', mod: -10, example: 'Exemple de fixture', source,
    si: { kind: 'compare', subject: { who: 'target', trait: { id: 'armure' } }, op: '<=', value: 1 },
    provenanceDuSi: { maison: 'raison' },
  };
  const docDe = (r: object) => ({
    id: 'bataille-de-fixture', type: 'mass-battle', label: 'Bataille de fixture',
    powerEstimate: [], mightModifiers: [r], warMachines: [], structures: [],
    hazards: { die: { n: 1, sides: 1 }, entries: [{ id: 'alea-de-fixture', min: 1, max: 1, label: 'Aléa de fixture', desc: 'Texte de fixture.', source }] },
  });

  it('admet l’aspect de fixture', () => {
    expect(chemins(parserSousCatalogue(massBattle, docDe(rangee), cat))).toEqual([]);
  });

  it('un aspect sans provenance de sa Condition est refusé', () => {
    const { provenanceDuSi: _, ...sans } = rangee;
    expect(chemins(parserSousCatalogue(massBattle, docDe(sans), cat))).toContain('mightModifiers.0.provenanceDuSi');
  });

  it('une provenance vide est refusée', () => {
    expect(chemins(parserSousCatalogue(massBattle, docDe({ ...rangee, provenanceDuSi: {} }), cat))).toContain('mightModifiers.0.provenanceDuSi.source');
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
    traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], source: { book: 'livre-de-base', page: 1 }, appearance: { species: espece },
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
