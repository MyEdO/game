/**
 * Un Trait `psychReciproque` (Marque) fait porter son type psy, envers les Groupes qu'il accorde, à tout membre de sa
 * Cible psychologique, Marque ou non, sous l'édition de son livre. CRB 115 l.160-166 ; MDG 34 l.56 ; EDOC 104 l.131 ; #1816
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { effectivePsychTraits } from './psychology';
import { combattantDeTest } from './combattantDeTest.testkit';
import { ciblePsy, identiteDeCiblage } from './psych/ciblage';
import type { Coeur } from './modeleDeProgression';

/** Un supplément du registre : un livre sans cœur, offert aux deux. */
const SUPPLEMENT = { book: collectionDuCatalogue('books', catalogueDuProcessus()).find((b) => b.coeur == null)!.id, page: 1 };

const marque = (source: { book: string; page: number }) => ({
  id: 'marque-de-fixture', type: 'traits', label: 'Marque de fixture', desc: 'fixture', source,
  capabilities: { psychType: 'animosite', psychCible: 'nain', psychReciproque: true, grantGroups: ['elfe'] },
});

const animosites = (coeur: Coeur, source: { book: string; page: number }, porteur: object) => {
  const cat = catalogueAvec({ 'traits.json': [marque(source)] } as never, { regles: {}, coeur });
  return effectivePsychTraits(combattantDeTest({ id: 'suivant', ...porteur } as never), cat)
    .filter((p) => p.type === 'animosite').map((p) => identiteDeCiblage(p.type, p.cible!));
};

const ENVERS_ELFE = identiteDeCiblage('animosite', ciblePsy.groupe('elfe'));

describe('Animosité réciproque des Marques (CRB 115 l.160-166 ; MDG 34 l.56)', () => {
  it('5e : un membre de la Cible sans Marque porte l’Animosité envers le Groupe accordé', () => {
    expect(animosites('5e', sourceDuCoeur('5e'), { groups: ['nain'] })).toEqual([ENVERS_ELFE]);
  });
  it('4e : une Marque de supplément joue aussi', () => {
    expect(animosites('4e', SUPPLEMENT, { groups: ['nain'] })).toEqual([ENVERS_ELFE]);
  });
  it('4e : une Marque du seul CRB ne joue pas', () => {
    expect(animosites('4e', sourceDuCoeur('5e'), { groups: ['nain'] })).toEqual([]);
  });
  it('hors de la Cible, rien ; déjà porté, pas en double', () => {
    expect(animosites('5e', sourceDuCoeur('5e'), { groups: ['elfe'] })).toEqual([]);
    expect(animosites('5e', sourceDuCoeur('5e'), { groups: ['nain'], psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] })).toEqual([ENVERS_ELFE]);
  });
});
