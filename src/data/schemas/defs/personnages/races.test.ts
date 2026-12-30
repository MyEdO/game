/**
 * #5892 — la race est une entité à document : un document de race qu'un livre ajoute est accepté par les schémas et
 * énuméré par chaque lecteur du catalogue, sans ligne de code. LDB 06 l.278-452
 */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../../validate';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue, livreDe } from '../../catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../../catalogue/catalogue';
import { lignesNeuves } from '../../defs-scenes/ecritures-du-narratif';
import { versDisque } from '../../grammaire/prose';
import { sexeSchema } from '../../grammaire/valeurs/apparence';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

const base = versDisque(livreDe(catalogueDuProcessus()));
const RACE = 'race-du-livre-de-test';
const livre = { ...base, 'races.json': [...base['races.json']!, documentDeRaceDeTest(RACE, { book: 'livre-de-base', page: 1 })] };
const cat = catalogueDeTest(livre);

describe('#5892 — un document de race ajouté par un livre', () => {
  it('est accepté par le schéma des races et énuméré par le catalogue', () => {
    expect(validateDataset('races.json', livre['races.json'], cat)).toBeNull();
    expect(collectionDuCatalogue('races', cat).map((r) => r.id)).toContain(RACE);
  });

  it('refuse un dé en plus sur une face que son dé n’a pas (LDB 06 l.408)', () => {
    const avec = (face: number) => validateDataset('races.json', livre['races.json'].map((r) => (r.id === RACE ? { ...r, taille: { ...r.taille, deEnPlus: { gatedByRule: { id: 'creation-taille-au-de-en-plus' }, face } } } : r)), cat);
    expect([avec(10), avec(11)]).toEqual([null, expect.stringContaining('la face 11')]);
  });

  it('est une race qu’une espèce désigne : `refChar` le juge au catalogue des races', () => {
    const especes = [...base['species.json']!, { ...base['species.json']![0], id: 'espece-du-livre-de-test', refChar: { id: RACE } }];
    expect(validateDataset('species.json', especes, cat)).toBeNull();
    expect(validateDataset('species.json', especes, catalogueDeTest(base))).toMatch(new RegExp(`${RACE}.*races`));
  });

  it('exige son document de nature de mutation, que le raffinement lit au catalogue des races', () => {
    const natures = base['mutation-nature.json']!;
    expect(validateDataset('mutation-nature.json', natures, cat)).toMatch(new RegExp(`aucun document ne tire la nature de la mutation de la race « ${RACE} »`));
    const nature = { ...natures[0], id: `mutation-nature-${RACE}`, race: { id: RACE } };
    expect(validateDataset('mutation-nature.json', [...natures, nature], cat)).toBeNull();
  });

  it('a son jeu de races au tableau des races aléatoires, que le raffinement lit au catalogue des races', () => {
    const ESPECE = 'espece-du-livre-de-test';
    const especes = [...base['species.json']!, { ...base['species.json']![0], id: ESPECE, refChar: { id: idDeFixtureSousCatalogue('race', RACE, undefined, cat) } }];
    const avecEspece = catalogueDeTest({ ...livre, 'species.json': especes });
    const tableaux = base['especes-aleatoires.json']!;
    expect(validateDataset('especes-aleatoires.json', tableaux, avecEspece)).toMatch(new RegExp(`aucun document pour le jeu de races « [^»]*${RACE}`));
    const couvrants = tableaux.map((d) => ({
      ...d,
      entries: d.entries.flatMap((r, i) => i === 0 ? [{ ...r, max: r.max - 1 }, { id: ESPECE, min: r.max, max: r.max }] : [r]),
    }));
    expect(validateDataset('especes-aleatoires.json', couvrants, avecEspece)).toBeNull();
  });

  it('reçoit ses lignes neuves d’identité, une par sexe', () => {
    const races = collectionDuCatalogue('races', cat).map((r) => r.id);
    const lignes = lignesNeuves({ ancres: ['ancre'], reperes: [], lignes: [] }, races).filter((l) => l.race === RACE);
    expect(lignes.map((l) => l.sex)).toEqual(sexeSchema.options);
  });
});
