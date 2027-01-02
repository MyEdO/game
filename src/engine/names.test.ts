import { describe, it, expect } from 'vitest';
import { cleDeDe } from './faitsDOp';
import { banqueDeNoms, generateName } from './names';
import { catalogueDeTest, documentDeRaceDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { sourceAuxFaces, sourceDeLaGraine } from '../noyau/rollSeam';
import { sexeSchema, type Sexe } from '../data/schemas/grammaire/valeurs/apparence';
const startsWithOne = (name: string, pool: string[]) => pool.some((p) => name.startsWith(p + ' '));
const endsWithOne = (name: string, pool: string[]) => pool.some((p) => name.endsWith(' ' + p));
/** Document d'une race, retrouvé par son id. */
const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const banque = (id: string) => entreeDe('races', id, cat)!;
const tirer = (race: string, sexe: Sexe, id: number) => generateName(race, sexe, String(id), sourceDeLaGraine, cat);

// generateName est keyé par `species.refChar`, l'id du document de race.
describe('generateName — banques de noms', () => {
  it('Humain : « Prénom Famille », prénom du pool du SEXE', () => {
    for (let s = 1; s <= 25; s++) {
      const m = tirer('humain', 'M', s)!;
      expect(startsWithOne(m, banque('humain').maleFirstNames), m).toBe(true);
      expect(endsWithOne(m, banque('humain').lastNames), m).toBe(true);
      const f = tirer('humain', 'F', s)!;
      expect(startsWithOne(f, banque('humain').femaleFirstNames), f).toBe(true);
    }
  });

  it('Nain : famille = parent + suffixe SEXUÉ (l.622), jamais le pool (vide)', () => {
    for (let s = 1; s <= 25; s++) {
      const m = tirer('nain', 'M', s)!;
      expect(startsWithOne(m, banque('nain').maleFirstNames), m).toBe(true);
      expect(m).toMatch(/(sson|snev)$/);
      const f = tirer('nain', 'F', s)!;
      expect(startsWithOne(f, banque('nain').femaleFirstNames), f).toBe(true);
      expect(f).toMatch(/(sdottir|sniz)$/);
    }
  });

  it('Nain : le nom complet ajoute un nom de clan au nom d’usage, que le PNJ de scène dit seul (LDB 06 l.325-329)', () => {
    const { reservoirs, nomAuxRangs } = banqueDeNoms('nain', 'M', cat)!;
    const { maleFirstNames: [prenom], femaleFirstNames, lastNameSuffixes, clanNames } = banque('nain');
    const parents = [...banque('nain').maleFirstNames, ...femaleFirstNames].filter((p) => !p.includes(' '));
    expect(reservoirs[3]).toEqual(clanNames);
    expect(nomAuxRangs([1, 2, 1, 3])).toBe(`${prenom} ${parents[1]}${lastNameSuffixes!.M[0]} ${clanNames![2]}`);
    for (let s = 1; s <= 25; s++) expect(endsWithOne(tirer('nain', 'M', s)!, clanNames!)).toBe(false);
  });

  it('le parent du patronyme nain vient du pool de prénoms nains (mono-mot)', () => {
    const m = tirer('nain', 'M', 7)!;
    const fam = m.slice(m.lastIndexOf(' ') + 1);
    const suffix = banque('nain').lastNameSuffixes!.M.find((sf) => fam.endsWith(sf))!;
    const parent = fam.slice(0, -suffix.length);
    expect([...banque('nain').maleFirstNames, ...banque('nain').femaleFirstNames]).toContain(parent);
  });

  // LDB 06 l.344-363
  it.each([
    ['haut-elfe', [1, 3, 4], 'Aesdiafin'],
    ['haut-elfe', [10, 20, 10], 'Ulliawing'],
    ['elfe-sylvain', [9, 10, 6], 'Morthannoc'],
    ['elfe-sylvain', [6, 11, 10], 'Imwyth'],
  ] as const)('Elfes : le générateur du livre compose le prénom, l’épithète le suit — %s, faces %j', (race, faces, prenom) => {
    const { lastNames } = banque(race);
    const tombees = new Map([...faces, 2].map((face, rang) => [cleDeDe(rang, 'nom:elfe'), face]));
    expect(generateName(race, 'F', 'elfe', sourceAuxFaces(tombees).des, cat)).toBe(`${prenom} ${lastNames[1]}`);
  });

  it('Gnome : prénom du sexe et clan ou pseudonyme de sa banque (NADJ 51 l.55-72)', () => {
    for (const sex of sexeSchema.options) {
      const gnome = banque('gnome');
      const nom = tirer('gnome', sex, 42)!;
      expect(startsWithOne(nom, sex === 'F' ? gnome.femaleFirstNames : gnome.maleFirstNames)).toBe(true);
      expect(endsWithOne(nom, gnome.lastNames)).toBe(true);
    }
  });

  it.each([
    [1, 1, 'Arabba'],
    [65, 19, 'Tergarthash'],
    [67, 24, 'Thagelg'],
    [68, 27, 'Thazelg'],
    [69, 1, 'Thegizabba'],
    [70, 1, 'Therabba'],
    [71, 1, 'Thugabba'],
    [100, 100, 'Zoryogg'],
  ] as const)('Ogre traditionnel : les faces %i et %i donnent %s', (racine, terminaison, attendu) => {
    const faces = new Map([racine, terminaison].map((face, rang) => [cleDeDe(rang, 'nom:ogre'), face]));
    expect(generateName('ogre', 'F', 'ogre', sourceAuxFaces(faces).des, cat)).toBe(attendu);
  });

  // TOS 41 l.9-28
  it.each([
    ['la composante médiane posée', [1, 2, 3, 4, 5], 'AbeC Rudevent'],
    ['aucune composante médiane', [1, 4, 3, 4, 5], 'AC Rudevent'],
  ] as const)('prénom à trois composantes et nom composé : %s', (_, faces, attendu) => {
    const race = { ...documentDeRaceDeTest('race-composee', { book: 'livre-de-test' }), firstNamePrefixes: ['A', 'B'], firstNameMiddles: ['a', 'be'], firstNameSuffixes: ['a', 'b', 'C'],
      lastNamePrefixes: ['Un', 'Deux', 'Trois', 'Rude'], lastNameEndings: ['a', 'b', 'c', 'd', 'vent'] };
    expect(generateName('race-composee', 'F', 'composee', sourceAuxFaces(new Map(faces.map((face, rang) => [cleDeDe(rang, 'nom:composee'), face]))).des, catalogueDeTest({ 'races.json': [race] as never }))).toBe(attendu);
  });

  it('l’Elfe noir compose son prénom et son nom de guerre (TOS 41 l.9-28)', () => {
    const elfe = banque('elfe-noir');
    for (let s = 1; s <= 25; s++) {
      const [prenom, guerre, ...reste] = tirer('elfe-noir', 'F', s)!.split(' ');
      expect(reste).toEqual([]);
      expect([elfe.firstNamePrefixes!.some((p) => prenom.startsWith(p)), elfe.firstNameSuffixes!.some((x) => prenom.endsWith(x)),
        elfe.lastNamePrefixes!.some((p) => elfe.lastNameEndings!.some((e) => guerre === p + e))], `${prenom} ${guerre}`).toEqual([true, true, true]);
    }
  });

  it('CHAQUE species de la création résout son pool (par refChar) et produit un nom (M et F)', () => {
    // Preuve du routage par refChar : on parcourt les VRAIES espèces (les 20 variantes régionales
    // partagent la banque de leur race — `humain`, `halfling`, `nain`…).
    for (const sp of collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation)) {
      expect(entreeDe('races', sp.refChar.id, cat), `${sp.label} → refChar ${JSON.stringify(sp.refChar.id)} absent de races.json`).toBeTruthy();
      for (const sex of sexeSchema.options) {
        const n = tirer(sp.refChar.id, sex, 11);
        expect(n, `${sp.label} (${sp.refChar.id}) ${sex}`).toBeTruthy();
        if (banque(sp.refChar.id).firstNamePrefixes && !banque(sp.refChar.id).lastNames.length) {
          expect(n).toMatch(/^\S+$/);
        } else {
          expect(n!.split(' ').length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('déterministe à graine égale, varie avec la graine', () => {
    expect(tirer('nain', 'F', 42)).toBe(tirer('nain', 'F', 42));
    const set = new Set(Array.from({ length: 12 }, (_, i) => tirer('humain', 'M', i + 1)));
    expect(set.size).toBeGreaterThan(6); // banque large → très peu de collisions sur 12 tirages
  });
});
