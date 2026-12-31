import { enJours, maladieAuxDes } from '../engine/maladie.testkit';
/**
 * Le soignant et la fin d'un symptôme sur le chemin réel de l'horloge (`avancerLeTemps`) : l'entretien du jour veillé
 * diffère le Test du soignant, dont la réussite protège ce jour-là ; la guérison naturelle d'une maladie dont un
 * symptôme déclare un Test de fin l'ouvre la même nuit, et son échec lit la Localisation aux dés inversés.
 * LDB 09 l.265 ; CRB 039 l.201 ; LDB 20 l.157 ; CRB 039 l.197
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre } from './cascade.testkit';
import {
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  livreDe,
  REGLES_DU_TRAITEMENT,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { protegerDeLaMaladie } from '../engine/disease';
import { applyOps } from '../engine/ops';
import { cureDiseases } from '../engine/rest';
import { calculerLesTestsDExposition } from './expositionAMaladie';
import { preparerLEntretienQuotidien } from './horloge';
import { ouvrirLesContagions } from './combat/contagionsDeFin';
import { arena } from './mapSpec';
import { registerScene } from './monde/registreDesScenes';
import type { SceneEntity } from './monde/scene';
import { entreeDeSansObjet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { openSequence } from './rollSeam';
import { etapesDeContagion } from './contagion';
import { desDuTest } from '../engine/dice.testkit';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { faitsDe } from '../engine/faits';
import type { Combatant } from '../engine/types';
import type { Coeur } from '../engine/modeleDeProgression';
import { garanti } from '../lib/garanti';
import { fixtureText } from '../i18n/fixtureText';

type Livre = Omit<LivreDeTest, 'coeur'>;
type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
type SymptomeDuBanc = NonNullable<LivreDeTest['symptoms.json']>[number];
type NoeudDeFin = NonNullable<SymptomeDuBanc['aLaFin']>;
const source = { book: 'livre-de-base', page: 188 };
const source5e = { book: 'core-rulebook-5e', page: 182 };
const unJour = { dice: { n: 0, sides: 0, plus: 1 }, unite: 'days' } as const;
const dixJours = { dice: { n: 0, sides: 0, plus: 10 }, unite: 'days' } as const;
const fin = (competence: string): NoeudDeFin => ({
  kind: 'test', test: { skill: { id: competence }, difficulty: 'intermediaire' },
  reussite: { kind: 'sequence', etapes: [] },
  echec: { kind: 'si', condition: { kind: 'location', is: 'tete' }, alors: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'charDamage', characteristic: 'sociabilite', amount: 1 }], on: 'target' } } },
});
/** La fin d'un symptôme qui lit l'issue de son Test : l'Agilité sur Maladresse, la Dextérité dès −3 DR, et la maladie guérie,
 *  qui ne se prolonge plus. */
const perdre = (characteristic: 'agilite' | 'dexterite') => ({ kind: 'effet' as const, effet: { type: 'ops' as const, ops: [{ op: 'charDamage' as const, characteristic, amount: 1 }], on: 'target' as const } });
const finQuiLitLIssue: NoeudDeFin = { ...fin('calme'), echec: { kind: 'sequence', etapes: [
  { kind: 'si', condition: { kind: 'maladresse' }, alors: perdre('agilite') },
  { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -3 }, alors: perdre('dexterite') },
  { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'contractDisease', contraction: false, duration: unJour }], on: 'target' } },
] } };
const refs = catalogueDeTest({});
const QUINTE = idDeFixtureSousCatalogue('symptome', 'quinte-du-banc', undefined, refs);
const PUSTULES = idDeFixtureSousCatalogue('symptome', 'pustules-du-banc', undefined, refs);
const SPASMES = idDeFixtureSousCatalogue('symptome', 'spasmes-du-banc', undefined, refs);
const CRACHATS = idDeFixtureSousCatalogue('symptome', 'crachats-du-banc', undefined, refs);
const maladie = (id: string, symptome: typeof QUINTE, duration: MaladieDuBanc['duration'] = dixJours, plus: Partial<MaladieDuBanc> = {}): MaladieDuBanc => ({
  type: 'maladies', id, label: id, source, contractDifficulty: 'intermediaire', incubation: { dice: { n: 0, sides: 0, plus: 0 }, unite: 'days' }, duration,
  symptoms: [{ symptom: symptome }], ...plus,
});
/** Le livre du banc (`catalogueDuBanc`), le Traitement des maladies de fixture, deux maladies et deux symptômes de
 *  fixture, et une table de Localisation de banc. */
const bibliotheque = livreDe(catalogueDuBanc());
const livre: Livre = {
  ...bibliotheque,
  'regles.json': [...(bibliotheque['regles.json'] ?? []).filter((r) => r.id !== 'traitement-des-maladies'), ...REGLES_DU_TRAITEMENT],
  'symptoms.json': [
    ...(bibliotheque['symptoms.json'] ?? []),
    { type: 'symptoms', id: SPASMES, label: 'Spasmes du banc', source, aLaFin: finQuiLitLIssue },
    { type: 'symptoms', id: QUINTE, label: 'Quinte du banc', source },
    { type: 'symptoms', id: CRACHATS, label: 'Crachats du banc', source, capabilities: { contagious: true } },
    {
      type: 'symptoms', id: PUSTULES, label: 'Pustules du banc', source, aLaFin: fin('calme'),
      variants: [{ when: { coeur: '5e' }, source: source5e, passive: null, passiveBySeverity: null, passiveParOrgane: null, effects: null, onTick: null, aLaFin: fin('resistance'), perteLocalisee: null, persistance: null, visiblePassive: null, visibleLocations: null, capabilities: null, groupeDeRemede: null, incision: null, grantsManeuvers: null }],
    },
  ],
  'maladies.json': [
    ...(bibliotheque['maladies.json'] ?? []), maladie('toux-du-banc', QUINTE), maladie('verole-du-banc', PUSTULES, unJour), maladie('danse-du-banc', SPASMES, unJour),
    maladie('fievre-du-banc', CRACHATS), maladie('peste-du-banc', QUINTE, dixJours, { apresGuerison: 'testQuotidienAvecAvantage' }),
  ],
  'localisation.json': {
    ...garanti(bibliotheque['localisation.json'], 'localisation', 'table du banc'),
    shapes: { humanoide: [{ min: 1, max: 9, localisation: 'tete' }, { min: 10, max: 80, localisation: 'corps' }, { min: 81, max: 100, localisation: 'jambeD' }] },
  },
};
const sous = (coeur: Coeur) => catalogueDeTest({ ...livre, coeur });

/** Le héros `id` du banc, Caractéristiques à 10 : un d100 de 19 ou de 50 rate tout Test Intermédiaire. */
const heros = (id: string, intelligence = 10, guerison: Combatant['skills'] = []): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe',
  characteristics: { endurance: 10, 'force-mentale': 10, intelligence, sociabilite: 30 },
  skills: [{ id: 'resistance', advances: 0, characteristic: 'endurance' }, { id: 'calme', advances: 0, characteristic: 'force-mentale' }, ...guerison],
});
/** Le soignant du banc : Intelligence 60 et 10 avances de Guérison, cible 70 au Test Intermédiaire. */
const soignant = (id: string) => heros(id, 60, [{ id: 'guerison', advances: 10, characteristic: 'intelligence' }]);

function bancDe(coeur: Coeur, party: Combatant[], malade: { id: string; maladie: string }): Banc {
  const catalogue = sous(coeur);
  garanti(party.find((h) => h.id === malade.id), malade.id, 'malade du banc').diseases = [maladieAuxDes(malade.maladie, desDuTest, { incubation: 'instant' }, catalogue)!];
  return ouvrirLeBanc({ catalogue, desFixes: true, etat: { party } });
}

/** L'étape `kind` de la cascade ouverte : on joue les étapes qui la précèdent au d100 de 100. */
const etapeOuverte = (banc: Banc, kind: string) => avanceJusquAuGenre(banc.getState, kind, () => 100);
const vif = (banc: Banc, id: string) => garanti(banc.getState().party.find((h) => h.id === id), id, 'héros du banc');

describe('Test du soignant : sa réussite protège du jour veillé (LDB 09 l.265 ; CRB 039 l.201)', () => {
  it('rattrapage de deux jours : B jette le Test de chaque jour veillé de A, et chaque réussite à 0 DR ne protège que lui, de son jour', () => {
    const banc = bancDe('4e', [heros('a'), soignant('b'), heros('c')], { id: 'a', maladie: 'toux-du-banc' });
    const premier = dayIndex(banc.getState().gameTime);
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

describe('le jour veillé et ceux qui sont auprès du patient (LDB 09 l.265 ; CRB 039 l.201)', () => {
  it('la rangée de contagion de la nuit veillée, dans la cascade de son entretien, est sans objet pour B qui réussit ; l’exposition du lendemain lui ouvre un Test', () => {
    const banc = bancDe('4e', [heros('a'), soignant('b')], { id: 'a', maladie: 'fievre-du-banc' });
    const veille = dayIndex(banc.getState().gameTime);
    const groupe = () => [banc.getState().party.map((h) => ({ id: h.id, porteur: h }))];
    const exposition = calculerLesTestsDExposition(banc.getState, banc.setState, 60, groupe());
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    const { steps } = preparerLEntretienQuotidien(banc.getState, banc.setState, MINUTES_PER_DAY);
    openSequence(banc.getState, banc.setState, { title: fixtureText('Nuit'), purpose: 'upkeep', steps: [...steps, ...etapesDeContagion(banc.getState, banc.setState, exposition)] });
    etapeOuverte(banc, 'protection-du-soignant');
    avanceEtapeCascade(banc.getState, () => 70);
    etapeOuverte(banc, 'contagion');
    const journal = capterLesEntrees(banc);
    avanceEtapeCascade(banc.getState, () => 100);
    expect([exposition.map((t) => [t.porteurId, t.jour]), vif(banc, 'b').diseases ?? [], journal.filter((e) => e.sorte === 'sansObjet')]).toEqual([
      [['b', veille]], [], [entreeDeSansObjet(nomDe(vif(banc, 'b')), { op: 'contractDisease', maladie: 'fievre-du-banc', cause: 'protege' })],
    ]);
    expect(calculerLesTestsDExposition(banc.getState, banc.setState, 60, groupe()).map((t) => [t.porteurId, t.jour])).toEqual([['b', veille + 1]]);
  });
  it('une sœur de l’hospice, meilleure à la Guérison, veille sans dé : le soignant du groupe jette le Test, la Durée se réduit', () => {
    const SOEUR = { kind: 'personnage', id: 'soeur', pos: { x: 8, y: 5 }, veilleLesMalades: true,
      statblock: { type: 'statblock', label: 'Sœur', char: { intelligence: 40 }, skills: [{ id: 'guerison', value: 90 }] } } as SceneEntity;
    const banc = bancDe('4e', [heros('a'), soignant('b')], { id: 'a', maladie: 'toux-du-banc' });
    const base = arena({ id: 'banc-hospice', label: 'Hospice' });
    banc.setState({ scene: registerScene({ ...base, entities: [...base.entities, SOEUR] }, banc.getState().catalogue), enSceneDepuis: 0, mode: 'exploration' });
    const avant = garanti(vif(banc, 'a').diseases?.[0], 'a', 'maladie du banc').minutesLeft;
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const etape = etapeOuverte(banc, 'protection-du-soignant');
    expect([etape.participants?.map((r) => r.id), avant - garanti(vif(banc, 'a').diseases?.[0], 'a', 'maladie du banc').minutesLeft])
      .toEqual([['b'], 2 * MINUTES_PER_DAY]);
  });
  it('les DR ne protègent que ceux qui sont auprès du patient : un réserviste sans logement n’y est pas', () => {
    const banc = bancDe('4e', [heros('a'), soignant('b'), heros('c')], { id: 'a', maladie: 'toux-du-banc' });
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, reserve: [{ heros: heros('e'), lieu: null }] } : c)) }));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    etapeOuverte(banc, 'protection-du-soignant');
    avanceEtapeCascade(banc.getState, () => 50);
    const reserviste = garanti(banc.getState().compagnies.flatMap((c) => c.reserve).find((m) => m.heros.id === 'e'), 'e', 'réserviste du banc').heros;
    expect([vif(banc, 'c').protectionsDeMaladie?.length, reserviste.protectionsDeMaladie]).toEqual([1, undefined]);
  });
});

describe('survivant : un Test de Contraction par jour (CRB 039 l.29)', () => {
  it('une veille à cheval sur minuit compte ses heures par jour : chacune ne relève que de la protection du sien', () => {
    const banc = bancDe('4e', [heros('a'), heros('b')], { id: 'a', maladie: 'fievre-du-banc' });
    const veille = dayIndex(banc.getState().gameTime);
    banc.setState({ gameTime: (veille + 1) * MINUTES_PER_DAY - 60 });
    const dus = calculerLesTestsDExposition(banc.getState, banc.setState, 120, [banc.getState().party.map((h) => ({ id: h.id, porteur: h }))]);
    expect(dus.map((t) => [t.porteurId, t.nombre, t.jour])).toEqual([['b', 1, veille], ['b', 1, veille + 1]]);
  });
  it('exposé à 10 h puis à 16 h, deux fois au même lot : un seul Test, dont la réussite rend la seconde exposition sans objet', () => {
    const banc = bancDe('4e', [heros('a'), heros('s', 10)], { id: 'a', maladie: 'toux-du-banc' });
    const minuit = (dayIndex(banc.getState().gameTime) + 1) * MINUTES_PER_DAY;
    banc.setState({ gameTime: minuit + 10 * 60 });
    vif(banc, 's').maladiesSurvecues = ['peste-du-banc'];
    const exposer = () => {
      applyOps(vif(banc, 's'), [{ op: 'exposeDisease', disease: { id: 'peste-du-banc' } }, { op: 'exposeDisease', disease: { id: 'peste-du-banc' } }], { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId });
      ouvrirLesContagions(banc.getState, banc.setState, ['s']);
    };
    exposer();
    const rangees = garanti(banc.getState().pendingCascade, 's', 'Contraction de 10 h').participants.flatMap((st) => st.participants ?? []);
    avanceEtapeCascade(banc.getState, () => 1);
    banc.setState({ gameTime: minuit + 16 * 60 });
    exposer();
    expect([rangees.map((r) => r.id), banc.getState().pendingCascade, vif(banc, 's').diseases ?? []]).toEqual([['s'], null, []]);
  });
});

describe('rangée de contagion bâtie avant la protection du même jour (CRB 039 l.201 ; LDB 09 l.265)', () => {
  it('protégé après la construction de sa rangée, B la rate sans contracter : sans objet `protege`', () => {
    const banc = bancDe('4e', [heros('a'), heros('b')], { id: 'a', maladie: 'toux-du-banc' });
    const jour = dayIndex(banc.getState().gameTime);
    openSequence(banc.getState, banc.setState, { title: fixtureText('Contagion'), purpose: 'upkeep', steps: etapesDeContagion(banc.getState, banc.setState, [
      { porteurId: 'b', diseaseName: 'toux-du-banc', difficulty: 'intermediaire', nombre: 1, jour },
    ]) });
    protegerDeLaMaladie(vif(banc, 'b'), ['toux-du-banc'], jour);
    const journal = capterLesEntrees(banc);
    avanceEtapeCascade(banc.getState, () => 100);
    expect([vif(banc, 'b').diseases ?? [], journal.filter((e) => e.sorte === 'sansObjet')])
      .toEqual([[], [entreeDeSansObjet(nomDe(vif(banc, 'b')), { op: 'contractDisease', maladie: 'toux-du-banc', cause: 'protege' })]]);
  });
});

describe('Test à la fin d’un symptôme (LDB 20 l.157 ; CRB 039 l.197)', () => {
  it('une Vérole guérie pendant son incubation ne doit aucun Test de fin : ses Pustules n’ont jamais paru', () => {
    const h = heros('h');
    h.diseases = [maladieAuxDes('verole-du-banc', desDuTest, { incubation: enJours(1) }, sous('4e'))!];
    cureDiseases(h, 1, undefined, undefined, sous('4e'));
    expect([h.diseases, h.finsDeSymptome]).toEqual([[], undefined]);
  });
  it.each([
    ['4e', 'calme'],
    ['5e', 'resistance'],
  ] as const)('au cœur %s, la guérison naturelle ouvre la même nuit le Test de %s', (coeur, attendue) => {
    const banc = bancDe(coeur, [heros('h')], { id: 'h', maladie: 'verole-du-banc' });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const etape = etapeOuverte(banc, 'maladie-fin-de-symptome');
    expect([etape.meta?.source, etape.meta?.symptom, etape.participants?.map((r) => r.teste)]).toEqual([{ kind: 'maladie', id: 'verole-du-banc' }, 'pustules-du-banc', [{ skill: { id: attendue } }]]);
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
  it.each([
    [22, 'Maladresse à −1 DR', [29, 30]],
    [45, '−3 DR, sans double', [30, 29]],
    [44, 'Maladresse à −3 DR', [29, 29]],
    [21, '−1 DR, sans double', [30, 30]],
  ] as const)('raté à %i, la fin lit l’issue du jet : %s (LDB 12 l.127)', (d100, _nom, attendu) => {
    const h = heros('h');
    Object.assign(h.characteristics, { agilite: 30, dexterite: 30 });
    const banc = bancDe('4e', [h], { id: 'h', maladie: 'danse-du-banc' });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    etapeOuverte(banc, 'maladie-fin-de-symptome');
    avanceEtapeCascade(banc.getState, () => d100);
    const { agilite, dexterite } = vif(banc, 'h').characteristics;
    expect([agilite, dexterite]).toEqual(attendu);
  });
});
