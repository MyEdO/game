import { describe, expect, it } from 'vitest';
import { schema } from './presets-de-personnage';
import { entreeDe } from '../catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';
import { piecesDeLObjet } from '../catalogue/garde-robe';
import { parserSousCatalogue } from '../catalogue/references';

const VIDE = catalogueDeTest({});
const LIVRE = idDeFixtureSousCatalogue('book', 'livre-des-presets-de-test', undefined, VIDE);
const GABARIT = idDeFixtureSousCatalogue('gabarit', 'gabarit-de-test', undefined, VIDE);
const TENUE = idDeFixtureSousCatalogue('gardeRobe', 'tenue-de-test', 'tenue', VIDE);
const CHEMISE = idDeFixtureSousCatalogue('gardeRobe', 'chemise-de-test', 'piece', VIDE);
const CALOTTE = idDeFixtureSousCatalogue('gardeRobe', 'calotte-de-test', 'piece', VIDE);
const SANGLE = idDeFixtureSousCatalogue('gardeRobe', 'sangle-de-test', 'piece', VIDE);
const SOURCE = { book: LIVRE, page: 1 };
const PIECES = [CHEMISE, CALOTTE, SANGLE].map((id) => ({
  id, type: 'garde-robe', label: id, kind: 'piece', categorie: 'vetement', rang: 10,
} as const));
const ENSEMBLE_DU_HEAUME = {
  id: 'ensemble-du-heaume', type: 'garde-robe', label: 'Ensemble du heaume', kind: 'ensemble',
  habille: { type: 'trapping', id: 'heaume-de-test' }, pieces: [CALOTTE],
} satisfies NonNullable<LivreDeTest['garde-robe.json']>[number];
const OBJETS = ['heaume-de-test', 'outil-de-test', 'bouton-de-test', 'service-de-test'].map((id) => ({
  id, type: 'trappings', label: id, categorie: 'trapping', subType: null, availability: null, qualities: [],
  price: null, source: SOURCE, ...(id === 'service-de-test' ? { service: true } : {}),
} satisfies NonNullable<LivreDeTest['trappings.json']>[number]));
const DOCUMENTS = {
  'books.json': [{ id: LIVRE, type: 'books', label: 'Livre des presets de test', abbr: 'LPT', language: null, folder: null }],
  'gabarits.json': [{ id: GABARIT, type: 'gabarits', label: 'Carrure de test', maison: 'Figure synthétique.', sl: 1.13, st: 0.93, legs: 1.09 }],
  'raceAppearance.json': [{
    id: 'race-de-test', type: 'raceAppearance', label: 'Race de test', maison: 'Figure synthétique.', gabarit: { id: GABARIT },
  }],
  'garde-robe.json': [
    { id: 'race-de-test', type: 'garde-robe', label: 'Tête de test', kind: 'tete', svg: '<svg viewBox="-20 -30 40 40"></svg>', sommet: -10 },
    { id: TENUE, type: 'garde-robe', label: 'Tenue de test', kind: 'tenue' },
    { id: 'ensemble-de-la-tenue', type: 'garde-robe', label: 'Ensemble de la tenue', kind: 'ensemble', habille: { type: 'tenue', id: TENUE }, pieces: [CHEMISE] },
    ...PIECES,
    ENSEMBLE_DU_HEAUME,
  ],
  'trappings.json': OBJETS,
} satisfies LivreDeTest;
const CATALOGUE = catalogueDeTest(DOCUMENTS);
const SANS_ENSEMBLE_DU_HEAUME = catalogueDeTest({
  ...DOCUMENTS, 'garde-robe.json': DOCUMENTS['garde-robe.json'].filter((ligne) => ligne.id !== ENSEMBLE_DU_HEAUME.id),
});

const avec = (champs: Record<string, unknown> = {}) => [{
  id: 'preset-de-test', type: 'presets-de-personnage', label: 'Preset de test', source: SOURCE,
  race: { id: 'race-de-test' }, sex: 'M', tete: { id: 'race-de-test' }, tenue: { id: TENUE },
  objets: ['heaume-de-test', 'bouton-de-test'], prises: { main: { id: 'outil-de-test' } }, ...champs,
}];
const issues = (doc: unknown): { path: string; message: string }[] => {
  const r = parserSousCatalogue(schema, doc, CATALOGUE);
  expect(r.success, 'le document devait être refusé').toBe(false);
  return r.error?.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) ?? [];
};
const accepte = (doc: unknown) => {
  const r = parserSousCatalogue(schema, doc, CATALOGUE);
  expect(r.success, r.error?.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join('\n')).toBe(true);
  return r.data!;
};

describe('presets-de-personnage.json — preset de personnage entier (#3086)', () => {
  it('le lecteur rend le preset déclaré dans son catalogue', () => {
    const presets = accepte(avec());
    const cat = catalogueDeTest({ ...DOCUMENTS, 'presets-de-personnage.json': presets });
    expect(entreeDe('presetsDePersonnage', 'preset-de-test', cat)?.tenue).toEqual({ id: TENUE });
  });

  it('un id de tenue, de pièce ou d’objet inconnu est refusé', () => {
    expect(issues(avec({ tenue: { id: 'tenue-inconnue' } })).map((i) => i.path)).toEqual(['0.tenue.id']);
    expect(issues(avec({ tenue: { id: SANGLE } })).map((i) => i.path)).toEqual(['0.tenue.id']);
    expect(issues(avec({ pieces: ['piece-inconnue'] })).map((i) => i.path)).toEqual(['0.pieces.0']);
    expect(issues(avec({ objets: ['objet-inconnu'] })).map((i) => i.path)).toEqual(['0.objets.0']);
    expect(issues(avec({ prises: { main: { id: 'objet-inconnu' } } })).map((i) => i.path)).toEqual(['0.prises.main.id']);
  });

  it('un objet non instanciable (un service) n’est ni porté ni tenu', () => {
    expect(issues(avec({ objets: ['heaume-de-test', 'bouton-de-test', 'service-de-test'] })).map((i) => i.path)).toEqual(['0.objets.2']);
    expect(issues(avec({ prises: { main: { id: 'service-de-test' } } })).map((i) => i.path)).toEqual(['0.prises.main.id']);
  });

  it('la corpulence reste sur [0 ; 1]', () => {
    accepte(avec({ build: 0 }));
    accepte(avec({ build: 1 }));
    expect(issues(avec({ build: -0.01 })).map((i) => i.path)).toEqual(['0.build']);
    expect(issues(avec({ build: 1.01 })).map((i) => i.path)).toEqual(['0.build']);
  });

  it('une chose portée deux fois est refusée à l’élément qui la porte la seconde fois', () => {
    const cas: [string, Record<string, unknown>, { path: string; message: string }][] = [
      ['pièce de l’ensemble de la tenue', { pieces: [SANGLE, CHEMISE] }, { path: '0.pieces.1', message: `« ${CHEMISE} » est porté deux fois : déjà par l’ensemble de la tenue « ${TENUE} ».` }],
      ['pièce en double', { pieces: [SANGLE, SANGLE] }, { path: '0.pieces.1', message: `« ${SANGLE} » est porté deux fois : déjà par pieces[0].` }],
      ['pièce et ensemble d’un objet', { pieces: [SANGLE, CALOTTE] }, { path: '0.objets.0', message: `« ${CALOTTE} » est porté deux fois : déjà par pieces[1].` }],
      ['objet aux deux mains', { prises: { main: { id: 'outil-de-test' }, secondaire: { id: 'outil-de-test' } } }, { path: '0.prises.secondaire', message: '« outil-de-test » est porté deux fois : déjà par la prise main.' }],
      ['pièce d’un objet en double', { objets: ['heaume-de-test', 'heaume-de-test', 'bouton-de-test'] }, { path: '0.objets.1', message: `« ${CALOTTE} » est porté deux fois : déjà par l’objet « heaume-de-test ».` }],
      ['objet tenu et rangé', { objets: ['heaume-de-test', 'outil-de-test'] }, { path: '0.objets.1', message: '« outil-de-test » est porté deux fois : déjà par la prise main.' }],
    ];
    for (const [nom, champs, attendu] of cas) expect(issues(avec(champs)), nom).toEqual([attendu]);
  });

  it('le doublon d’une pièce d’objet dépend de l’ensemble déclaré dans le catalogue passé', () => {
    const doc = avec({ pieces: [SANGLE, CALOTTE] });
    const doublon = [{ path: '0.objets.0', message: `« ${CALOTTE} » est porté deux fois : déjà par pieces[1].` }];
    expect(issues(doc)).toEqual(doublon);
    expect(parserSousCatalogue(schema, doc, SANS_ENSEMBLE_DU_HEAUME).success).toBe(true);
    expect(issues(doc)).toEqual(doublon);
  });

  it('un objet porté sans pièce se porte en plusieurs exemplaires (#3844)', () => {
    expect(piecesDeLObjet('bouton-de-test', undefined, CATALOGUE)).toEqual([]);
    accepte(avec({ objets: ['bouton-de-test', 'bouton-de-test', 'bouton-de-test'] }));
  });
});
