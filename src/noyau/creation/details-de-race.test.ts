/**
 * Âge, taille, yeux et cheveux d'un héros se tirent au document de SA race, par la procédure 4e comme par la procédure
 * `creation-5e`, et le Codex de son espèce les affiche. LDB 06 l.389-452 ; NADJ 51 l.80-112 ; ADE II 08 l.177-214
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { libelleDeCouleur } from '../../data/schemas/catalogue/creation';
import { collectionDuCatalogue, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../banc.testkit';
import { raceDetailSection } from '../codex/categories/personnage';
import { draftSpecies, newDraft, withSpecies } from './brouillon';
import { avecLePhysique } from './remplir.testkit';

const livre = livreDe(catalogueDuBanc());
const source = { book: 'livre-de-base', page: 40 };

/** Chaque race reçoit des tables propres : un dé à une face d'Âge et de Taille, une rangée unique de couleur sur le dé du tableau,
 *  un ou deux tirages des yeux en alternance. */
const fixture: LivreDeTest = {
  ...livre,
  'races.json': livre['races.json']!.map((race, k) => ({
    ...race,
    age: { dice: { n: 1, sides: 1, plus: 100 + k }, source },
    taille: { dice: { n: 1, sides: 1, plus: 200 + k }, source },
    yeux: { source, tirages: (k % 2) + 1, entries: [{ id: 'yeux-de-test', label: `Yeux ${race.id}`, min: 2, max: 20 }] },
    cheveux: { source, entries: [{ id: 'cheveux-de-test', label: `Cheveux ${race.id}`, min: 2, max: 20 }] },
  })),
};
const races = fixture['races.json']!.map((r) => r.id);

const PROCEDURES: readonly (readonly [string, Catalogue])[] = [
  ['4e', catalogueDeTest(fixture)],
  ['5e', catalogueDeTest({ ...fixture, regles: { ...fixture.regles, 'creation-5e': true } })],
];

/** Les espèces du catalogue que la procédure de `cat` sait jouer, chacune à sa race. */
const especesJouees = (cat: Catalogue) => collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation).flatMap(({ id }) => {
  const espece = draftSpecies(withSpecies(newDraft(1, cat), id), cat);
  return espece ? [{ id, race: espece.refChar.id }] : [];
});

/** Les rangées de texte que la fiche de l'espèce `id` affiche, et le champ d'où chacune sort. */
const textesDeLEspece = (id: string, cat: Catalogue) =>
  raceDetailSection(collectionDuCatalogue('species', cat).find((e) => e.id === id)!, cat).rows.flatMap((r) => (r.t === 'text' && r.porteur ? [{ text: r.text, ...r.porteur }] : []));

describe('détails physiques au document de la race', () => {
  it.each(PROCEDURES)('procédure %s : chaque espèce jouée tire les tables de sa race', (procedure, cat) => {
    expect(newDraft(1, cat).procedure).toBe(procedure);
    const especes = especesJouees(cat);
    expect(especes.length).toBeGreaterThan(0);
    for (const { id, race } of especes) {
      const d = avecLePhysique(withSpecies(newDraft(4242, cat), id), cat);
      const k = races.indexOf(race);
      const yeux = { id: 'yeux-de-test', colonne: race };
      expect({ age: d.age, taille: d.height, yeux: d.yeux, cheveux: d.cheveux }, id).toEqual({
        age: 101 + k,
        taille: 201 + k,
        yeux: k % 2 ? [yeux, yeux] : [yeux],
        cheveux: { id: 'cheveux-de-test', colonne: race },
      });
      expect([libelleDeCouleur('yeux', d.yeux?.[0], cat), libelleDeCouleur('cheveux', d.cheveux, cat)], id).toEqual([`Yeux ${race}`, `Cheveux ${race}`]);
    }
  });

  it('les deux procédures jouent à elles deux chaque race qu’une espèce de la création prend', () => {
    const jouees = new Set(PROCEDURES.flatMap(([, cat]) => especesJouees(cat).map(({ race }) => race)));
    expect([...jouees].sort()).toEqual([...new Set(fixture['species.json']!.filter((e) => !e.horsDeLaCreation).map((e) => e.refChar.id))].sort());
  });

  it('le Codex d’une espèce affiche l’Âge, la Taille et les couleurs du document de sa race', () => {
    const [, cat] = PROCEDURES[0];
    for (const espece of collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation)) {
      const k = races.indexOf(espece.refChar.id);
      const textes = raceDetailSection(espece, cat).rows.flatMap((r) => (r.t === 'text' ? [r.text] : []));
      expect(textes, espece.id).toEqual(expect.arrayContaining([
        `1d1+${100 + k} ans`, `1d1+${200 + k} cm`, `Yeux ${espece.refChar.id}`, `Cheveux ${espece.refChar.id}`,
      ]));
    }
  });

  it('une race affiche les textes d’aide de son document, et la Taille commune quand elle n’en a pas la sienne (#5951)', () => {
    const [aidee, nue] = [...new Set(collectionDuCatalogue('species', PROCEDURES[0][1]).filter((e) => !e.horsDeLaCreation).map((e) => e.refChar.id))];
    const cat = catalogueDeTest({ ...fixture, 'races.json': fixture['races.json']!.map(({ aides: _, ...race }) => (race.id === aidee ? { ...race, aides: { nom: 'Aide au nom', age: 'Aide à l’âge', taille: 'Aide à la taille' } } : race)) });
    const espece = (race: string) => collectionDuCatalogue('species', cat).find((e) => !e.horsDeLaCreation && e.refChar.id === race)!.id;
    expect(textesDeLEspece(espece(aidee), cat)).toEqual([
      { text: 'Aide à l’âge', type: 'races', id: aidee, chemin: 'aides.age' },
      { text: 'Aide à la taille', type: 'races', id: aidee, chemin: 'aides.taille' },
      { text: 'Aide au nom', type: 'races', id: aidee, chemin: 'aides.nom' },
    ]);
    expect(textesDeLEspece(espece(nue), cat)).toEqual([{ text: cat['details.json']!.texts.taille, type: 'details', id: 'details', chemin: 'texts.taille' }]);
  });
});
