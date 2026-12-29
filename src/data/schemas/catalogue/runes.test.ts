/**
 * #7464 — les genres runiques : supports et supports voisins d'une forme de rune, runes d'une forme dans chacun des deux
 * univers, et leur absence de la création d'artefact. DPG 33 l.19-43, 34 l.7, l.119, l.265, l.365
 */
import { describe, expect, it } from 'vitest';
import { genreDArtefactDe } from '../../../engine/qualities/craftEconomy';
import { runesDeDotation, runesDuGenre } from './ids';
import { catalogueDeTest } from './catalogueDeTest.testkit';
import { capacitesMagiques, supportRunique } from './objets';
import { parserSousCatalogue } from './references';
import { schema as schemaDesGenres } from '../defs/magie/artefacts';

const source = { book: 'livre-de-fixture', page: 1 } as const;
const genre = (id: string, champs: object) => ({ id, type: 'artefacts', label: id, accord: 'masculin', source, ...champs });
const objet = (id: string, categorie: string, subType: string, champs: object = {}) => ({
  id, type: 'trappings', label: id, categorie, subType: { id: subType }, qualities: [], source, ...champs,
});
const capacite = (id: string, artefacts: string[], rune?: object) => ({
  id, type: 'qualities', label: id, desc: id, polarite: 'atout', subType: 'arme', source, capabilities: { objetMagique: true }, artefacts, ...(rune ? { rune } : {}),
});
const enMetal = { matiere: 'metal' };

const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre de fixture', abbr: 'LF', langue: 'VF', folder: null }],
  'artefacts.json': [
    genre('arme', { nomInconnu: 'arme', cout: { base: 'prix', facteur: 50 }, semaines: 8, categories: ['melee', 'distance'] }),
    genre('rune-de-lame', {
      runique: { supports: { groupes: ['base'], ...enMetal, objets: ['hache-longue'] }, voisins: { groupes: ['armes-d-hast'], ...enMetal }, malusDesVoisins: -20, dotes: ['massue'] },
    }),
    genre('rune-de-plates', { runique: { eveil: 'attaque', supports: { objets: ['plastron-nain'] } } }),
    genre('rune-de-peuple', { runique: { eveil: 'attaque', supports: { objets: ['banniere'] }, radiusM: 6, supportsAuRayonDouble: ['banniere'] } }),
    genre('rune-de-machine', { runique: { eveil: 'attaque', supports: { engins: ['baliste'] }, voisins: { engins: ['cracheur'] }, malusDesVoisins: -20 } }),
  ],
  'trappings.json': [
    objet('hache', 'melee', 'base', enMetal), objet('massue', 'melee', 'base'), objet('arc', 'distance', 'arc'),
    objet('baton', 'melee', 'armes-d-hast'), objet('lance', 'melee', 'armes-d-hast', enMetal), objet('hache-longue', 'melee', 'armes-d-hast', enMetal),
    objet('plastron', 'armor', 'plate'), objet('plastron-nain', 'armor', 'plate'), objet('banniere', 'trapping', 'possessions-diverses'),
  ],
  'qualities.json': [
    capacite('flamboyante', ['arme']), capacite('rune-simple', ['rune-de-lame'], { dr: 10 }), capacite('rune-double', ['rune-de-lame', 'rune-de-plates'], { dr: 12 }),
    { ...capacite('rune-a-cible', ['rune-de-peuple'], { dr: 10 }), specsSource: 'ciblesPsy' },
    capacite('rune-perdue', ['rune-de-lame'], {}), capacite('rune-reine', ['rune-de-lame'], { dr: 30, majeure: true }),
    capacite('rune-reine-perdue', ['rune-de-lame'], { majeure: true }), capacite('rune-reine-de-plates', ['rune-de-plates'], { dr: 24, majeure: true }),
  ],
} as never);

describe('supportRunique — la Règle de Forme (DPG 33 l.29-33)', () => {
  it.each([
    ['rune-de-lame', 'hache', 'support'], ['rune-de-lame', 'massue', undefined], ['rune-de-lame', 'arc', undefined], ['rune-de-lame', 'baton', undefined],
    ['rune-de-lame', 'lance', 'voisin'], ['rune-de-lame', 'hache-longue', 'support'], ['rune-de-lame', 'baliste', undefined],
    ['rune-de-plates', 'plastron', undefined], ['rune-de-plates', 'plastron-nain', 'support'], ['rune-de-plates', 'hache', undefined],
    ['rune-de-peuple', 'banniere', 'support'], ['rune-de-peuple', 'hache', undefined],
    ['arme', 'hache', undefined],
  ] as const)('%s sur « %s » : %s', (g, id, attendu) => {
    expect(supportRunique(g as never, { type: 'trapping', id }, cat)).toBe(attendu);
  });
  it.each([['baliste', 'support'], ['cracheur', 'voisin'], ['trebuchet', undefined]] as const)('rune-de-machine sur l’engin « %s » : %s', (id, attendu) => {
    expect(supportRunique('rune-de-machine' as never, { type: 'engin', id }, cat)).toBe(attendu);
  });
});

describe('les deux univers de runes (DPG 33 l.19, l.43)', () => {
  it.each([
    ['runes', 'rune-de-lame', ['rune-simple', 'rune-double']], ['runes', 'rune-de-plates', ['rune-double']], ['runes', 'rune-de-peuple', ['rune-a-cible']],
    ['runesMajeures', 'rune-de-lame', ['rune-reine']], ['runesMajeures', 'rune-de-plates', ['rune-reine-de-plates']],
  ] as const)('%s de la forme %s : %j, une rune sans DR n’y est jamais', (univers, g, attendu) => {
    expect(runesDuGenre(univers, g as never, cat)).toEqual(attendu);
  });
});

describe('runesDeDotation — la rune d’un objet doté gravé (DPG 34 l.9, l.53, l.119)', () => {
  it.each([
    ['rune', ['hache'], ['rune-simple', 'rune-double']], ['runeMaitresse', ['hache'], ['rune-reine']], ['rune', ['massue'], ['rune-simple', 'rune-double']],
    ['rune', ['lance'], []], ['rune', ['banniere'], []], ['rune', ['plastron'], []], ['rune', ['hache', 'massue'], ['rune-simple', 'rune-double']], ['rune', ['hache', 'plastron-nain'], []],
  ] as const)('%s sur %j : %j, aucune pour un support voisin, un lot sans forme commune ou une rune à cible', (classe, ids, attendu) => {
    expect(runesDeDotation(classe, ids, cat)).toEqual(attendu);
  });
});

describe('« Fabriquer » n’offre aucune rune (ADE II 04 l.25-36)', () => {
  it('ni parmi les capacités magiques, toutes ou d’un genre', () => {
    expect(capacitesMagiques(cat)).toEqual(['flamboyante']);
    expect(capacitesMagiques(cat, 'rune-de-lame' as never)).toEqual([]);
  });
  it('ni par le genre d’un objet : aucun genre runique ne se lit d’une catégorie', () => {
    for (const categorie of ['melee', 'armor', 'trapping'] as const) for (const shield of [undefined, true] as const)
      expect(genreDArtefactDe({ categorie, shield }, cat)?.runique).toBeUndefined();
  });
});

describe('artefacts.json — le bloc `runique`', () => {
  const refus = (champs: object): string[] => {
    const r = parserSousCatalogue(schemaDesGenres, [genre('genre-7464', champs)], cat);
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  const supports = { objets: ['banniere'] };
  it.each<[string, object, string[]]>([
    ['des supports seuls', { runique: { eveil: 'attaque', supports } }, []],
    ['des voisins et leur malus', { runique: { eveil: 'attaque', supports, voisins: { objets: ['hache'] }, malusDesVoisins: -20 } }, []],
    ['des voisins sans malus', { runique: { eveil: 'attaque', supports, voisins: { objets: ['hache'] } } }, ['0.runique.malusDesVoisins']],
    ['un malus sans voisins', { runique: { eveil: 'attaque', supports, malusDesVoisins: -20 } }, ['0.runique.malusDesVoisins']],
    ['un rayon doublé sans rayon', { runique: { eveil: 'attaque', supports, supportsAuRayonDouble: ['banniere'] } }, ['0.runique.radiusM']],
    ['des supports vides', { runique: { eveil: 'attaque', supports: {} } }, ['0.runique.supports']],
    ['une matière sans Groupes', { runique: { eveil: 'attaque', supports: { ...supports, matiere: 'metal' } } }, ['0.runique.supports']],
    ['un genre runique qui couvre des catégories', { runique: { eveil: 'attaque', supports }, categories: ['melee'], cout: { base: 'prix', facteur: 50 }, semaines: 8 }, ['0.cout', '0.semaines', '0.categories']],
  ])('%s', (_, champs, attendu) => expect(refus(champs)).toEqual(attendu));
});
