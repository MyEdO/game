/**
 * Le soignant et la fin d'un symptôme sur le chemin réel de l'horloge (`avancerLeTemps`) : l'entretien du jour veillé
 * diffère le Test du soignant, dont la réussite protège ce jour-là ; la guérison naturelle d'une maladie dont un
 * symptôme déclare un Test de fin l'ouvre la même nuit, et son échec lit la Localisation aux dés inversés.
 * LDB 09 l.265 ; CRB 039 l.201 ; LDB 20 l.163 ; CRB 039 l.197
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import {
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  livreDe,
  REGLES_DU_TRAITEMENT,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease, protegerDeLaMaladie } from '../engine/disease';
import { entreeDeSansObjet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { openSequence } from './rollSeam';
import { bandesDeContagion } from './contagion';
import { desDuTest } from '../engine/dice.testkit';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { faitsDe } from '../engine/faits';
import type { Combatant } from '../engine/types';
import type { Coeur } from '../engine/modeleDeProgression';
import { garanti } from '../lib/garanti';

type Livre = Omit<LivreDeTest, 'coeur'>;
type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
type SymptomeDuBanc = NonNullable<LivreDeTest['symptoms.json']>[number];
type NoeudDeFin = NonNullable<SymptomeDuBanc['aLaFin']>;
const source = { book: 'livre-de-base', page: 188 };
const source5e = { book: 'core-rulebook-5e', page: 182 };
const unJour = { dice: { n: 0, sides: 0, plus: 1 }, unit: 'days' } as const;
const dixJours = { dice: { n: 0, sides: 0, plus: 10 }, unit: 'days' } as const;
const fin = (competence: string): NoeudDeFin => ({
  kind: 'test', test: { skill: { id: competence }, difficulty: 'intermediaire' },
  reussite: { kind: 'sequence', etapes: [] },
  echec: { kind: 'si', condition: { kind: 'location', is: 'tete' }, alors: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'charDamage', characteristic: 'sociabilite', amount: 1 }], on: 'target' } } },
});
const refs = catalogueDeTest({});
const QUINTE = idDeFixtureSousCatalogue('symptome', 'quinte-du-banc', undefined, refs);
const PUSTULES = idDeFixtureSousCatalogue('symptome', 'pustules-du-banc', undefined, refs);
const maladie = (id: string, symptome: typeof QUINTE, duration: MaladieDuBanc['duration'] = dixJours): MaladieDuBanc => ({
  type: 'maladies', id, label: id, source, contractDifficulty: 'intermediaire', incubation: { dice: { n: 0, sides: 0, plus: 0 }, unit: 'days' }, duration,
  symptoms: [{ symptomId: symptome }],
});
/** Le livre du banc (`catalogueDuBanc`), le Traitement des maladies de fixture, deux maladies et deux symptômes de
 *  fixture, et une table de Localisation de banc. */
const bibliotheque = livreDe(catalogueDuBanc());
const livre: Livre = {
  ...bibliotheque,
  'regles.json': [...(bibliotheque['regles.json'] ?? []).filter((r) => r.id !== 'traitement-des-maladies'), ...REGLES_DU_TRAITEMENT],
  'symptoms.json': [
    ...(bibliotheque['symptoms.json'] ?? []),
    { type: 'symptoms', id: QUINTE, label: 'Quinte du banc', source },
    {
      type: 'symptoms', id: PUSTULES, label: 'Pustules du banc', source, aLaFin: fin('calme'),
      variants: [{ when: { coeur: '5e' }, source: source5e, passive: null, passiveBySeverity: null, effects: null, onTick: null, aLaFin: fin('resistance'), visiblePassive: null, visibleLocations: null, capabilities: null }],
    },
  ],
  'maladies.json': [...(bibliotheque['maladies.json'] ?? []), maladie('toux-du-banc', QUINTE), maladie('verole-du-banc', PUSTULES, unJour)],
  'localisation.json': {
    ...garanti(bibliotheque['localisation.json'], 'localisation', 'table du banc'),
    personnage: { shapes: { humanoide: [{ min: 1, max: 9, loc: 'tete' }, { min: 10, max: 80, loc: 'corps' }, { min: 81, max: 100, loc: 'jambeD' }] } },
  },
};
const sous = (coeur: Coeur) => catalogueDeTest({ ...livre, coeur });

/** Le héros `id` du banc, Caractéristiques à 10 : un d100 de 19 ou de 50 rate tout Test Intermédiaire. */
const heros = (id: string, intelligence = 10, guerison: Combatant['skills'] = []): Combatant => combattantDeTest({
  id, label: id, kind: 'heros',
  characteristics: { endurance: 10, 'force-mentale': 10, intelligence, sociabilite: 30 },
  skills: [{ id: 'resistance', advances: 0, characteristic: 'endurance' }, { id: 'calme', advances: 0, characteristic: 'force-mentale' }, ...guerison],
});
/** Le soignant du banc : Intelligence 60 et 10 avances de Guérison, cible 70 au Test Intermédiaire. */
const soignant = (id: string) => heros(id, 60, [{ id: 'guerison', advances: 10, characteristic: 'intelligence' }]);

function bancDe(coeur: Coeur, party: Combatant[], malade: { id: string; maladie: string }): Banc {
  const catalogue = sous(coeur);
  garanti(party.find((h) => h.id === malade.id), malade.id, 'malade du banc').diseases = [contractDisease(malade.maladie, desDuTest, { incubation: 0 }, catalogue)!];
  return ouvrirLeBanc({ catalogue, desFixes: true, etat: { party } });
}

/** L'étape `kind` de la cascade ouverte : on joue les étapes qui la précèdent au d100 de 100. */
function etapeOuverte(banc: Banc, kind: string) {
  const courante = () => garanti(banc.getState().pendingCascade, kind, 'fenêtre de l’entretien');
  while (courante().participants[courante().cursor].kind !== kind) avanceEtapeCascade(banc.getState, () => 100);
  return courante().participants[courante().cursor];
}
const vif = (banc: Banc, id: string) => garanti(banc.getState().party.find((h) => h.id === id), id, 'héros du banc');

describe('Test du soignant : sa réussite protège du jour veillé (LDB 09 l.265 ; CRB 039 l.201)', () => {
  it('rattrapage de deux jours : B jette le Test de chaque jour veillé de A, et chaque réussite à 0 DR ne protège que lui, de son jour', () => {
    const banc = bancDe('4e', [heros('a'), soignant('b'), heros('c')], { id: 'a', maladie: 'toux-du-banc' });
    const premier = dayIndex(banc.getState().gameTime) + 1;
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    const jours: unknown[] = [];
    for (const _ of [1, 2]) {
      const etape = etapeOuverte(banc, 'protection-du-soignant');
      jours.push([etape.participants?.map((r) => r.id), etape.meta?.jour]);
      avanceEtapeCascade(banc.getState, () => 70);
    }
    expect([jours, vif(banc, 'b').protectionsDeMaladie, vif(banc, 'c').protectionsDeMaladie]).toEqual([
      [[['b'], premier], [['b'], premier + 1]],
      [{ maladie: 'toux-du-banc', jour: premier }, { maladie: 'toux-du-banc', jour: premier + 1 }],
      undefined,
    ]);
  });
  it.each([
    ['4e', 50, 2, ['c', 'd']],
    ['5e', 40, 2, ['c']],
  ] as const)('au cœur %s, un jet de %i à %i DR protège en outre %j', (coeur, d100, _dr, autres) => {
    const banc = bancDe(coeur, [heros('a'), soignant('b'), heros('c'), heros('d'), heros('e')], { id: 'a', maladie: 'toux-du-banc' });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    etapeOuverte(banc, 'protection-du-soignant');
    avanceEtapeCascade(banc.getState, () => d100);
    expect(['c', 'd', 'e'].filter((id) => vif(banc, id).protectionsDeMaladie?.length)).toEqual(autres);
  });
});

describe('rangée de contagion bâtie avant la protection du même jour (CRB 039 l.201 ; LDB 09 l.265)', () => {
  it('protégé après la construction de sa rangée, B la rate sans contracter : sans objet `protege`', () => {
    const banc = bancDe('4e', [heros('a'), heros('b')], { id: 'a', maladie: 'toux-du-banc' });
    const jour = dayIndex(banc.getState().gameTime);
    openSequence(banc.getState, banc.setState, { title: 'Contagion', purpose: 'upkeep', steps: bandesDeContagion(banc.getState, banc.setState, [
      { porteurId: 'b', diseaseName: 'toux-du-banc', difficulty: 'intermediaire', nombre: 1, jour },
    ]) });
    protegerDeLaMaladie(vif(banc, 'b'), ['toux-du-banc'], jour);
    const journal = capterLesEntrees(banc);
    avanceEtapeCascade(banc.getState, () => 100);
    expect([vif(banc, 'b').diseases ?? [], journal.filter((e) => e.sorte === 'sansObjet')])
      .toEqual([[], [entreeDeSansObjet(nomDe(vif(banc, 'b')), { op: 'contractDisease', maladie: 'toux-du-banc', cause: 'protege' })]]);
  });
});

describe('Test à la fin d’un symptôme (LDB 20 l.163 ; CRB 039 l.197)', () => {
  it.each([
    ['4e', 'calme'],
    ['5e', 'resistance'],
  ] as const)('au cœur %s, la guérison naturelle ouvre la même nuit le Test de %s', (coeur, attendue) => {
    const banc = bancDe(coeur, [heros('h')], { id: 'h', maladie: 'verole-du-banc' });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const etape = etapeOuverte(banc, 'maladie-fin-de-symptome');
    expect([etape.meta?.diseaseName, etape.meta?.symptomId, etape.participants?.map((r) => r.teste)]).toEqual(['verole-du-banc', 'pustules-du-banc', [{ skill: { id: attendue } }]]);
  });
  it.each([
    [19, 'jambeD', 30],
    [50, 'tete', 29],
  ] as const)('raté à %i : la Localisation inversée vaut %s, Sociabilité %i', (d100, lieu, sociabilite) => {
    const banc = bancDe('4e', [heros('h')], { id: 'h', maladie: 'verole-du-banc' });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    etapeOuverte(banc, 'maladie-fin-de-symptome');
    const journal = capterLesEntrees(banc);
    avanceEtapeCascade(banc.getState, () => d100);
    expect([faitsDe(journal).find((f) => f.genre === 'localisation')?.valeur, vif(banc, 'h').characteristics.sociabilite]).toEqual([lieu, sociabilite]);
  });
});
