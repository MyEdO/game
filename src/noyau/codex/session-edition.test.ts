/**
 * LA SESSION DU COMPENDIUM SOUS UNE ÉDITION (#7066) : sous celle de la partie, une entrée d'un autre cœur n'est offerte
 * nulle part (liste, comptes, recherche, renvois, suivi), l'atelier voit tout ; l'historique des entrées montrées ; le
 * filtre de l'Index. CRB 013 l.9-13 ; CRB 116 l.3-35
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesCompetences } from '../../data/schemas/defs/personnages/skills';
import type { Coeur } from '../../engine/modeleDeProgression';
import {
  categorieOfferte,
  categoriesFiltrees,
  compendium,
  entreeEpinglee,
  entreeMontree,
  montreeEpinglee,
  entreesListees,
  ouvrirLeCompendium,
  resultatsDeLaRecherche,
  type GesteDuCompendium,
  type SessionDuCompendium,
} from './session';

const source = { book: 'livre-de-test', page: 1 } as const;
const competence = (id: string, label: string, coeur?: Coeur) =>
  ({ id, type: 'skills', label, source, acces: 'base', characteristic: 'force', desc: 'Compétence de test.', ...(coeur ? { coeur } : {}) }) as const;
const CAT = catalogueDeTest({
  'characteristics.json': [{ id: 'force', type: 'characteristics', label: 'Force', desc: 'Caractéristique de fixture.', abr: 'F', nature: 'roll', source }],
  [fichierDesCompetences]: [competence('marchandage-4e', 'Marchandage', '4e'), competence('marchandage-5e', 'Marchandage (5e)', '5e'), competence('calibrage', 'Calibrage')],
});

const jouer = (s: SessionDuCompendium, ...gestes: GesteDuCompendium[]): SessionDuCompendium => gestes.reduce(compendium, s);
const ouvert = (edition: Coeur | null) => ouvrirLeCompendium(null, [], undefined, CAT, edition);
const ids = (items: readonly { id: string }[]) => items.map((i) => i.id).sort();
const renvoisDeLaForce = (s: SessionDuCompendium) =>
  entreeMontree(jouer(s, { geste: 'suivre', categorie: 'characteristics', id: 'force' }))!.sections!.flatMap((sec) => (sec.inverse ? sec.rows.flatMap((r) => (r.t === 'ref' ? [r.id] : [])) : [])).sort();

describe('le Compendium sous une édition', () => {
  it('sous la 4e, l’entrée 5e n’est ni listée, ni comptée, ni trouvée, ni renvoyée, ni suivie', () => {
    const s = ouvert('4e');
    expect(ids(entreesListees(jouer(s, { geste: 'categorie', categorie: 'skills' })))).toEqual(['calibrage', 'marchandage-4e']);
    expect(categorieOfferte(s, 'skills')!.entrees.length).toBe(2);
    expect(resultatsDeLaRecherche(jouer(s, { geste: 'recherche', terme: 'marchandage' })).map((r) => [r.categorie.key, ids(r.entrees)])).toEqual([['skills', ['marchandage-4e']]]);
    expect(renvoisDeLaForce(s)).toEqual(['calibrage', 'marchandage-4e']);
    expect(jouer(s, { geste: 'suivre', categorie: 'skills', id: 'marchandage-5e' }).refus).toBe('« Marchandage (5e) » n’est pas de l’édition 4e de la partie.');
  });

  it('sous la 5e, la jumelle 5e seule ; à l’atelier, toutes', () => {
    expect(ids(entreesListees(jouer(ouvert('5e'), { geste: 'categorie', categorie: 'skills' })))).toEqual(['calibrage', 'marchandage-5e']);
    expect(ids(entreesListees(jouer(ouvert(null), { geste: 'categorie', categorie: 'skills' })))).toEqual(['calibrage', 'marchandage-4e', 'marchandage-5e']);
    expect(renvoisDeLaForce(ouvert(null))).toEqual(['calibrage', 'marchandage-4e', 'marchandage-5e']);
  });
});

const livreDuCoeur = (id: string, abbr: string, coeur: Coeur) => ({ id, type: 'books', label: `Livre ${abbr}`, abbr, langue: null, folder: null, coeur }) as const;
const au4e = { book: 'livre-4e', page: 1 } as const;
const au5e = { book: 'livre-5e', page: 1 } as const;
const talent = (id: string, label: string, src: typeof au4e | typeof au5e, editionExclusive?: true) =>
  ({ id, type: 'talents', label, max: 1, test: null, source: src, ...(editionExclusive ? { editionExclusive } : {}) }) as const;
const carriere = { type: 'careers', class: { id: 'citadins' }, source: au4e } as const;
const PAR_EDITION = catalogueDeTest({
  'books.json': [livreDuCoeur('livre-4e', 'L4', '4e'), livreDuCoeur('livre-5e', 'L5', '5e')],
  'talents.json': [talent('baratiner', 'Baratiner', au4e), talent('destinee-5e', 'Destinée (5e)', au5e, true)],
  'classes.json': [{ id: 'citadins', type: 'classes', label: 'Citadins', desc: 'Classe de test.', source: au4e, trappings: [] }],
  'careers.json': [{ ...carriere, id: 'agitateur', label: 'Agitateur' }, { ...carriere, id: 'agitateur-5e', label: 'Agitateur (5e)', coeur: '5e', aLaPlaceDe: { id: 'agitateur' } }],
});

describe('l’entrée de l’édition : partagée, sauf propre à une autre (son cœur, exclusive, ou remplacée)', () => {
  const listees = (edition: Coeur, categorie: string) =>
    ids(entreesListees(jouer(ouvrirLeCompendium(null, [], undefined, PAR_EDITION, edition), { geste: 'categorie', categorie })));
  it('sous la 5e, Agitateur (5e) à la place d’Agitateur, Baratiner partagé, Destinée (5e) montrée', () => {
    expect(listees('5e', 'careers')).toEqual(['agitateur-5e']);
    expect(listees('5e', 'talents')).toEqual(['baratiner', 'destinee-5e']);
  });
  it('sous la 4e, Agitateur seul, Baratiner partagé, Destinée (5e) cachée', () => {
    expect(listees('4e', 'careers')).toEqual(['agitateur']);
    expect(listees('4e', 'talents')).toEqual(['baratiner']);
  });
});

describe('l’historique des entrées montrées', () => {
  it('Précédent et Suivant reviennent sur les entrées montrées ; une entrée montrée après un retour oublie la suite ; ses bords refusent', () => {
    const lue = (s: SessionDuCompendium) => [s.categorie, s.montree?.id];
    const deux = jouer(ouvert(null), { geste: 'suivre', categorie: 'skills', id: 'calibrage' }, { geste: 'suivre', categorie: 'characteristics', id: 'force' });
    const avant = jouer(deux, { geste: 'precedent' });
    expect(lue(avant)).toEqual(['skills', 'calibrage']);
    expect(lue(jouer(avant, { geste: 'suivant' }))).toEqual(['characteristics', 'force']);
    expect(jouer(avant, { geste: 'precedent' }).refus).toBe('Aucune entrée n’a été montrée avant celle-ci.');
    expect(jouer(deux, { geste: 'suivant' }).refus).toBe('Aucune entrée n’a été montrée après celle-ci.');
    const bifurque = jouer(avant, { geste: 'montrer', id: 'marchandage-4e' });
    expect(bifurque.historique.entrees.map((e) => e.id)).toEqual(['calibrage', 'marchandage-4e']);
    expect(jouer(bifurque, { geste: 'suivant' }).refus).toBe('Aucune entrée n’a été montrée après celle-ci.');
  });
});

describe('l’épingle', () => {
  const CALIBRAGE = { categorie: 'skills', id: 'calibrage' };
  const surLaForce = () => jouer(ouvert(null), { geste: 'suivre', ...CALIBRAGE }, { geste: 'epingler' }, { geste: 'suivre', categorie: 'characteristics', id: 'force' });
  it('l’entrée montrée s’épingle et reste quand une autre se montre ; une autre épinglée prend sa place ; détachée, plus rien', () => {
    const s = surLaForce();
    expect([s.epinglee, entreeEpinglee(s)?.id, entreeMontree(s)?.id, montreeEpinglee(s)]).toEqual([CALIBRAGE, 'calibrage', 'force', false]);
    expect(montreeEpinglee(jouer(s, { geste: 'precedent' }))).toBe(true);
    expect(jouer(s, { geste: 'epingler' }).epinglee).toEqual({ categorie: 'characteristics', id: 'force' });
    expect(jouer(s, { geste: 'detacher' }).epinglee).toBeNull();
  });
  it('sans entrée montrée ni épinglée, elle refuse', () => {
    expect(jouer(ouvert(null), { geste: 'epingler' }).refus).toBe('Montrez d’abord l’entrée à épingler.');
    expect(jouer(ouvert(null), { geste: 'detacher' }).refus).toBe('Aucune entrée n’est épinglée.');
  });
  it('l’épinglée suit l’entrée que l’atelier renomme, et tombe avec celle qu’il supprime', () => {
    const issue = (enCours: 'enregistrer' | 'supprimer', id: string) => {
      const s = jouer(ouvert(null), { geste: 'suivre', ...CALIBRAGE }, { geste: 'epingler' }, { geste: 'modifier' });
      return jouer({ ...s, atelier: { ...s.atelier!, entree: { ...s.atelier!.entree, id }, enCours } }, { geste: 'enregistrement', reussi: true }).epinglee;
    };
    expect(issue('enregistrer', 'calibrage-fin')).toEqual({ categorie: 'skills', id: 'calibrage-fin' });
    expect(issue('supprimer', 'calibrage')).toBeNull();
  });
});

describe('le filtre de l’Index', () => {
  it('filtre les catégories de toutes les familles par leur libellé, par famille ; vide, rien', () => {
    const filtre = categoriesFiltrees(jouer(ouvert(null), { geste: 'index', terme: 'competen' }));
    expect(filtre.map((f) => [f.famille, f.categories.map((c) => c.categorie.key)])).toEqual([['competences', ['skills']]]);
    expect(categoriesFiltrees(ouvert(null))).toEqual([]);
  });
});
