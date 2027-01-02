/**
 * LES ZONES DU COMPENDIUM (#7066) : l'historique en gestes, les familles et les catégories comptées, le filtre de
 * l'Index, la recherche dans tout le Compendium et son filtre de livre, les facettes et la liste à valeur et compte
 * séparés, la fiche à son genre et ses renvois à part, chacun son livre quand il n'est pas celui de l'entrée ; l'ouverture
 * sur une entrée hors de l'édition, dite ; la période d'un effet déclenché, écrite par les offres de l'atelier.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesCompetences } from '../data/schemas/defs/personnages/skills';
import {
  codexGroupLabel,
  compendium,
  ouvrirLeCompendium,
  type GesteDuCompendium,
  type SessionDuCompendium,
  valeurNeuveDe,
} from '../noyau/index';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { triggeredEffectSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { compendiumOuvert, gesteDuCompendium, zonesDuCompendium, zonesDuPanneauDuCompendium } from './compendium';
import type { Bouton, Choix, Entite } from './elements';

const livre = (id: string, abbr: string) => ({ id, type: 'books', label: `Livre ${abbr}`, abbr, langue: null, folder: null }) as const;
const competence = (id: string, label: string, book: string, coeur?: '4e' | '5e') =>
  ({ id, type: 'skills', label, source: { book, page: 1 }, acces: 'base', characteristic: 'force', desc: 'Compétence de test.', ...(coeur ? { coeur } : {}) }) as const;
const CAT = catalogueDeTest({
  'books.json': [livre('livre-de-test', 'LDT'), livre('autre-livre', 'AL')],
  'characteristics.json': [{ id: 'force', type: 'characteristics', label: 'Force', desc: 'Caractéristique de fixture.', abr: 'F', nature: 'roll', source: { book: 'livre-de-test', page: 1 }, alsoIn: [{ book: 'autre-livre', page: 12, quote: 'La force' }] }],
  'talents.json': [{ id: 'negociateur', type: 'talents', label: 'Négociateur', desc: 'Talent de test.', source: { book: 'livre-de-test', page: 1 }, max: 1, test: { raw: 'Calibrage', matches: [{ skill: { id: 'calibrage' }, donne: 'drParNiveau' }] } }],
  [fichierDesCompetences]: [
    competence('calibrage', 'Calibrage', 'livre-de-test'), { ...competence('arrimage', 'Arrimage', 'livre-de-test'), maison: 'Note de mainteneur.' },
    competence('marchandage', 'Marchandage', 'autre-livre', '4e'), competence('marchandage-5e', 'Marchandage (5e)', 'autre-livre', '5e'),
  ],
});
const jouer = (...gestes: GesteDuCompendium[]): SessionDuCompendium => gestes.reduce(compendium, ouvrirLeCompendium(null, [], undefined, CAT, '4e'));
const valeurs = (c: Choix | undefined) => (c?.valeurs ?? []).map((b) => [b.libelle, b.detail]);
const boutons = (e: Entite | undefined) => (e?.elements ?? []).filter((x): x is Bouton => x.type === 'bouton');

describe('les zones du Compendium', () => {
  it('la liste et ses facettes : chaque entrée offerte dans l’ordre alphabétique et le sigle de son livre, chaque valeur et son compte, la plus fournie d’abord', () => {
    const z = zonesDuCompendium(jouer({ geste: 'categorie', categorie: 'skills' }));
    expect(valeurs(z['compendium.liste'][0])).toEqual([['Arrimage', 'LDT'], ['Calibrage', 'LDT'], ['Marchandage', 'AL']]);
    expect(valeurs(z['compendium.recherche'].find((e): e is Choix => e.id === 'facette/book'))).toEqual([['LDT', '2'], ['AL', '1']]);
  });

  it('la recherche : ses résultats par catégorie, chacun suivi ; le filtre de livre reste, ses cochées filtrent les résultats', () => {
    const z = zonesDuCompendium(jouer({ geste: 'categorie', categorie: 'skills' }, { geste: 'recherche', terme: 'ma' }));
    expect(z['compendium.liste'].map((c) => [c.id, valeurs(c)])).toEqual([['resultats/skills', [['Arrimage', 'LDT'], ['Marchandage', 'AL']]]]);
    expect(z['compendium.liste'][0].valeurs[1].jeu).toEqual({ compendium: { geste: 'suivre', categorie: 'skills', id: 'marchandage' } });
    expect(z['compendium.recherche'].map((e) => e.id)).toEqual(['recherche', 'facette/book']);
    const cochee = zonesDuCompendium(jouer({ geste: 'categorie', categorie: 'skills' }, { geste: 'recherche', terme: 'ma' }, { geste: 'facette', cle: 'book', valeur: 'AL' }));
    expect(cochee['compendium.liste'].map((c) => [c.id, valeurs(c)])).toEqual([['resultats/skills', [['Marchandage', 'AL']]]]);
  });

  it('ouvert sur une entrée hors de l’édition, il le dit ; une entrée qu’il ne porte pas lève', () => {
    const s = compendiumOuvert(null, [], { categorie: 'skills', id: 'marchandage-5e' }, CAT, '4e');
    expect(zonesDuCompendium(s)['compendium.etat'].map((l) => l.texte)).toEqual(['« Marchandage (5e) » n’est pas de l’édition 4e de la partie.']);
    expect(() => compendiumOuvert(null, [], { categorie: 'skills', id: 'inconnue' }, CAT, '4e')).toThrow('L’entrée « inconnue » n’est pas dans la catégorie « skills ».');
  });

  it('la fiche : son genre, son autre emplacement et sa citation (#2179) ; ses renvois à part de ses sections, le livre d’un renvoi d’un autre livre en détail', () => {
    const fiche = zonesDuCompendium(jouer({ geste: 'suivre', categorie: 'characteristics', id: 'force' }))['compendium.fiche'];
    const tete = fiche.find((e) => e.id === 'tete')!;
    expect(tete.elements.find((x) => x.id === 'genre')).toMatchObject({ type: 'ligne', texte: 'Caractéristique' });
    expect(tete.elements.find((x) => x.id === 'aussiDans/0')).toMatchObject({ type: 'ligne', texte: 'Aussi publié dans AL p. 12', detail: 'La force' });
    expect(fiche.filter((e) => e.id.startsWith('section/')).flatMap(boutons)).toEqual([]);
    expect(boutons(fiche.find((e) => e.id === 'renvoi/skills')).map((b) => [b.libelle, b.detail])).toEqual([['Arrimage', null], ['Calibrage', null], ['Marchandage', 'AL']]);
  });

  it('la fiche d’une valeur maison le dit, sans la note de qui l’a posée', () => {
    const fiche = zonesDuCompendium(jouer({ geste: 'suivre', categorie: 'skills', id: 'arrimage' }))['compendium.fiche'];
    expect(fiche.flatMap((e) => e.elements).find((x) => x.id === 'maison')).toMatchObject({ texte: 'Valeur maison' });
    expect(JSON.stringify(fiche)).not.toContain('Note de mainteneur.');
  });

  it('chaque référence porte l’entrée qu’elle suit en aperçu ; un fait lié dit sa rubrique et sa valeur à part', () => {
    const fiche = zonesDuCompendium(jouer({ geste: 'suivre', categorie: 'talents', id: 'negociateur' }))['compendium.fiche'];
    expect(boutons(fiche.find((e) => e.id === 'tete'))).toEqual([expect.objectContaining({
      libelle: 'Test : Calibrage', couple: { rubrique: 'Test', valeur: 'Calibrage' }, apercu: expect.objectContaining({ nom: 'Calibrage', texte: 'Compétence de test.', pied: 'LDT p.1' }),
    })]);
    const force = zonesDuCompendium(jouer({ geste: 'suivre', categorie: 'characteristics', id: 'force' }))['compendium.fiche'];
    expect(boutons(force.find((e) => e.id === 'renvoi/skills')).map((b) => b.apercu?.nom)).toEqual(['Arrimage', 'Calibrage', 'Marchandage']);
  });

  it('une autre famille ouverte à l’Index laisse la liste et la fiche en place, sous la famille de leur catégorie', () => {
    const z = zonesDuCompendium(jouer({ geste: 'suivre', categorie: 'skills', id: 'calibrage' }, { geste: 'famille', famille: 'tables' }));
    expect(z['compendium.familles'].find((e): e is Choix => e.type === 'choix')!.valeurs.find((b) => b.presse)!.id).toBe('tables');
    expect([z['compendium.liste'][0].famille, z['compendium.liste'][0].valeurs.find((b) => b.presse)!.id, z['compendium.fiche'][0].nom]).toEqual([codexGroupLabel('competences'), 'calibrage', 'Calibrage']);
  });

  it('l’historique en gestes, refusé à ses bords ; les familles et les catégories comptées ; le total des entrées', () => {
    const s = jouer({ geste: 'suivre', categorie: 'skills', id: 'calibrage' }, { geste: 'suivre', categorie: 'skills', id: 'arrimage' });
    expect(zonesDuCompendium(s)['compendium.historique'].map((b) => [b.id, b.refus === null])).toEqual([['precedent', true], ['suivant', false]]);
    const z = zonesDuCompendium(s);
    const familles = z['compendium.familles'].find((e): e is Choix => e.type === 'choix')!;
    expect(familles.valeurs.find((b) => b.id === 'competences')!.detail).toBe(String(z['compendium.categories'].flatMap((c) => c.valeurs).length));
    expect(z['compendium.categories'].flatMap((c) => c.valeurs).find((b) => b.id === 'skills')!.detail).toBe('3');
    expect(z['compendium.familles'].find((e) => e.type === 'puce')).toMatchObject({ id: 'entrees' });
  });
});

describe('l’épingle du Compendium', () => {
  const gestes = (s: SessionDuCompendium) => zonesDuPanneauDuCompendium(s)['compendium.gestes'].map((b) => b.id);
  it('l’entrée montrée s’épingle, puis se détache ; une autre montrée, la fiche de l’épinglée vient à côté', () => {
    expect(gestes(jouer({ geste: 'categorie', categorie: 'skills' }))).toEqual(['fermer']);
    const calibrage = { geste: 'suivre', categorie: 'skills', id: 'calibrage' } as const;
    expect(gestes(jouer(calibrage))).toEqual(['fermer', 'epingler']);
    const epinglee = jouer(calibrage, { geste: 'epingler' });
    expect([gestes(epinglee), zonesDuCompendium(epinglee)['compendium.epinglee']]).toEqual([['fermer', 'detacher'], []]);
    const deux = jouer(calibrage, { geste: 'epingler' }, { geste: 'montrer', id: 'arrimage' });
    const z = zonesDuCompendium(deux);
    expect([gestes(deux), z['compendium.epinglee'][0].nom, z['compendium.fiche'][0].nom]).toEqual([['fermer', 'epingler', 'detacher'], 'Calibrage', 'Arrimage']);
  });
});

describe('la période d’un effet déclenché, à l’atelier', () => {
  /** L'atelier `s` où la valeur `libelle` du choix `id` est jouée, telle que ses zones l'offrent. */
  const choisir = (s: SessionDuCompendium, id: string, libelle: string): SessionDuCompendium => {
    const z = zonesDuCompendium(s);
    const choix = z['compendium.atelier'].find((e) => e.id === id);
    const offre = choix && 'valeurs' in choix ? choix.valeurs.find((v) => v.libelle === libelle) : undefined;
    expect(offre, `${id} : ${libelle}`).toBeDefined();
    const suite = compendium(s, gesteDuCompendium(z, s, offre!.jeu)!);
    expect(suite.refus).toBeNull();
    return suite;
  };
  const ecrire = (s: SessionDuCompendium, chemin: (string | number)[], valeur: unknown): SessionDuCompendium => {
    const suite = compendium(s, { geste: 'valeur', chemin, valeur });
    expect(suite.refus).toBeNull();
    return suite;
  };
  const effet = (s: SessionDuCompendium) => (s.atelier!.entree.effects as Record<string, unknown>[])[0];
  const TRIGGER = 'valeur/effects/0/trigger';
  const PERIODE = 'valeur/effects/0/tousLes/forme';

  it('d’un effet de fin de Round, l’auteur fait un effet d’horloge tous les deux jours, puis toutes les semaines', () => {
    const neuf = ecrire(jouer({ geste: 'categorie', categorie: 'etats' }, { geste: 'creer' }), ['effects', 0], valeurNeuveDe(triggeredEffectSchema, CAT));
    const enRounds = ecrire(choisir(ecrire(neuf, ['effects', 0, 'trigger'], 'onRoundEnd'), PERIODE, 'Rounds'), ['effects', 0, 'tousLes'], 3);
    expect(effet(enRounds)).toMatchObject({ trigger: 'onRoundEnd', tousLes: 3 });
    expect(parserSousCatalogue(triggeredEffectSchema, effet(enRounds), CAT).error?.issues ?? []).toEqual([]);

    const declencheur = zonesDuCompendium(enRounds)['compendium.atelier'].find((e): e is Choix => e.id === TRIGGER)!;
    const horloge = declencheur.valeurs.find((v) => 'args' in v.jeu && v.jeu.args.includes('onHorloge'))!;
    const enJours = ecrire(choisir(choisir(enRounds, TRIGGER, horloge.libelle), PERIODE, 'Jours'), ['effects', 0, 'tousLes', 'jours'], 2);
    expect(effet(enJours)).toMatchObject({ trigger: 'onHorloge', tousLes: { jours: 2 } });
    expect(parserSousCatalogue(triggeredEffectSchema, effet(enJours), CAT).error?.issues ?? []).toEqual([]);

    const enSemaines = choisir(enJours, PERIODE, 'Semaines');
    expect(effet(enSemaines)).toMatchObject({ trigger: 'onHorloge', tousLes: { semaines: 1 } });
    expect(parserSousCatalogue(triggeredEffectSchema, effet(enSemaines), CAT).error?.issues ?? []).toEqual([]);
  });
});
