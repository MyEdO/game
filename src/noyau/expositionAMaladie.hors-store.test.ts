import { enJours, auxDes, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { expect, it } from 'vitest';
import { avancerLesMaladies, vivreLesMaladies } from '../engine/cycleDesMaladies';
import { contractDisease, declareDisease, type PorteurDeMaladies } from '../engine/disease';
import { makeRNG } from '../engine/dice';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { calculerLePasDExposition, calculerLesTestsDExposition } from './expositionAMaladie';
import { fixtureText } from '../i18n/fixtureText';
import { dayIndex } from '../engine/clock';
import type { ContagionSpec } from './contagion';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const maladieId = 'verole-de-test';
const rng = makeRNG(1);
/** Les heures d'exposition des Tests `dus`, tous jours confondus. */
const heures = (dus: readonly ContagionSpec[]) => dus.reduce((n, t) => n + t.nombre, 0);
/** `minutes` minutes d'horloge du banc, vécues par les maladies de `porteur`. */
function vivre(banc: Banc, porteur: PorteurDeMaladies, minutes: number): void {
  const { gameTime: depuis, catalogue } = banc.getState();
  banc.getState().avancerLHorloge(minutes);
  avancerLesMaladies(porteur, depuis, depuis + minutes, auxDes(rng), catalogue);
}

it.each([
  { debutIncubee: 15, nombre: 1 },
  { debutIncubee: 20, nombre: 1 },
  { debutIncubee: 21, nombre: 2 },
])('unit ou sépare les contacts pour une éclosion à la minute $debutIncubee (LDB 20 l.12-13, l.200)', ({ debutIncubee, nombre }) => {
  const banc = ouvrirLeBanc();
  const declaree = { ...contractDisease(maladieId, { incubation: 'instant', duration: enJours(1) })!, minutesLeft: 20 };
  const incubee = {
    ...contractDisease(maladieId, { incubation: enJours(1), duration: enJours(1) })!,
    minutesLeft: debutIncubee,
    durationMinutes: 20,
  };
  const source = { id: 'source', porteur: { id: 'source', label: fixtureText('Source'), camp: 'groupe' as const, diseases: [declaree] } };
  const releve = { id: 'releve', porteur: { id: 'releve', label: fixtureText('Relève'), camp: 'groupe' as const, diseases: [incubee] } };
  const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
  const jour = dayIndex(banc.getState().gameTime);
  expect(calculerLesTestsDExposition(banc.getState, banc.setState, 90, [[source, releve, temoin]])).toEqual([
    { porteurId: temoin.id, diseaseName: maladieId, difficulty: 'accessible', nombre, jour },
  ]);
});

it.each([
  { phase: 'active', minutesLeft: 55, segments: [30, 40], attendus: [1, 0] },
  { phase: 'active', minutesLeft: 55, segments: [30, 40], attendus: [1, 1], allonge: 60 },
  { phase: 'incubation', minutesLeft: 20, segments: [10, 20], attendus: [0, 1] },
  { phase: 'incubation', minutesLeft: 20, segments: [10, 20], attendus: [0, 1], allonge: 60 },
])('garde l’heure d’une phase $phase que ses pas d’horloge découpent, sa Durée allongée de $allonge (LDB 20 l.12-13 ; EDOC 052 l.43)', ({ phase, minutesLeft, segments, attendus, allonge = 0 }) => {
  const banc = ouvrirLeBanc();
  const maladie = {
    ...contractDisease(maladieId, { incubation: enJours(phase === 'incubation' ? 1 : 0), duration: enJours(1) })!,
    minutesLeft,
  };
  const source = { id: 'source', porteur: { id: 'source', label: fixtureText('Source'), camp: 'groupe' as const, diseases: [maladie] } };
  const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
  const nombres = segments.map((minutes) => {
    const dus = calculerLesTestsDExposition(banc.getState, banc.setState, minutes, [[source, temoin]]);
    vivre(banc, source.porteur, minutes);
    maladie.durationMinutes += allonge;
    if (phase === 'active') maladie.minutesLeft += allonge;
    return heures(dus);
  });
  expect(nombres).toEqual(attendus);
});

it('expose à chaque heure tant qu’elle court jusqu’au traitement (LDB 20 l.13, l.200 ; MSR 53 l.23)', () => {
  const banc = ouvrirLeBanc();
  const maladie = { ...contractDisease('vermine-de-test', { incubation: 'instant' })!, symptoms: contractDisease(maladieId)!.symptoms };
  const source = { id: 'source', porteur: { id: 'source', label: fixtureText('Source'), camp: 'groupe' as const, diseases: [maladie] } };
  const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
  expect(heures(calculerLesTestsDExposition(banc.getState, banc.setState, 180, [[source, temoin]]))).toBe(3);
});

it('ouvre une nouvelle heure après une séparation réelle malgré une phase inchangée', () => {
  const banc = ouvrirLeBanc();
  const maladie = { ...contractDisease(maladieId, { incubation: 'instant', duration: enJours(1) })!, minutesLeft: 60 };
  const source = { id: 'source', porteur: { id: 'source', label: fixtureText('Source'), camp: 'groupe' as const, diseases: [maladie] } };
  const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
  const parcours = [
    { minutes: 20, groupes: [[source, temoin]] },
    { minutes: 5, groupes: [[source], [temoin]] },
    { minutes: 20, groupes: [[source, temoin]] },
  ];
  const nombres = parcours.map(({ minutes, groupes }) => {
    const dus = calculerLesTestsDExposition(banc.getState, banc.setState, minutes, groupes);
    banc.getState().avancerLHorloge(minutes);
    return heures(dus);
  });
  expect(nombres).toEqual([1, 0, 1]);
});

it.each([{ segments: [1550] }, { segments: [50, 1500] }, { segments: [50, 20, 1480] }])(
  'conserve les 24 heures contagieuses avec le vrai décompte collectif, découpage $segments (LDB 20 l.12-13, l.200)',
  ({ segments }) => {
    const banc = ouvrirLeBanc();
    const maladie = { ...contractDisease(maladieId, { incubation: enJours(1), duration: enJours(1) })!, minutesLeft: 30 };
    const source = { id: 'equipage', porteur: { id: 'equipage', label: fixtureText('Équipage'), camp: 'groupe' as const, diseases: [maladie] } };
    const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
    let nombre = 0;
    for (const minutes of segments) {
      nombre += heures(calculerLesTestsDExposition(banc.getState, banc.setState, minutes, [[source, temoin]]));
      vivre(banc, source.porteur, minutes);
    }
    expect(nombre).toBe(24);
  },
);

it('démarre la durée à l’arrivée pour une incubation différée (EDOC 055 l.13)', () => {
  const banc = ouvrirLeBanc();
  const maladie = { ...contractDisease(maladieId, { incubation: enJours(1), duration: enJours(1) })!, minutesLeft: 30 };
  const source = { id: 'source', porteur: { id: 'source', label: fixtureText('Source'), camp: 'groupe' as const, diseases: [maladie] } };
  const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
  const groupe = [[source, temoin]];
  expect(calculerLesTestsDExposition(banc.getState, banc.setState, 100, groupe, () => false)).toEqual([]);
  const depuis = banc.getState().gameTime;
  banc.getState().avancerLHorloge(100);
  vivreLesMaladies(source.porteur, depuis, depuis + 100, auxDes(rng), { defer: () => {}, peutDeclarer: () => false, journeeActive: () => {}, finDeDuree: () => false }, banc.getState().catalogue);
  expect(maladie).toMatchObject({ phase: 'incubation', minutesLeft: 0 });
  const dus = calculerLesTestsDExposition(banc.getState, banc.setState, 1440, groupe);
  expect(heures(dus)).toBe(24);
});

it('part de la déclaration observée quand la phase bascule sans temps d’infection écoulé', () => {
  const banc = ouvrirLeBanc();
  const maladie = { ...contractDisease(maladieId, { incubation: enJours(1), duration: enJours(1) })!, minutesLeft: 30 };
  const source = { id: 'source', porteur: { id: 'source', label: fixtureText('Source'), camp: 'groupe' as const, diseases: [maladie] } };
  const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
  const groupe = [[source, temoin]];
  expect(calculerLesTestsDExposition(banc.getState, banc.setState, 10, groupe)).toEqual([]);
  banc.getState().avancerLHorloge(100);
  declareDisease(source.porteur, maladie);
  const dus = calculerLesTestsDExposition(banc.getState, banc.setState, 1440, groupe);
  expect(heures(dus)).toBe(24);
});

it('attend l’heure d’éclosion, le minuit franchi compris (LDB 20 l.12, l.200)', () => {
  const banc = ouvrirLeBanc();
  const maladie = { ...contractDisease(maladieId, { incubation: enJours(1), duration: enJours(8) })!, minutesLeft: 1380 };
  const source = { id: 'source', porteur: { id: 'source', label: fixtureText('Source'), camp: 'groupe' as const, diseases: [maladie] } };
  const temoin = { id: 'temoin', porteur: { id: 'temoin', label: fixtureText('Témoin'), camp: 'groupe' as const } };
  const groupe = [[source, temoin]];
  const pas = (minutes: number) => calculerLePasDExposition(banc.getState, banc.setState, minutes, groupe);
  expect(pas(960)).toEqual({ minutes: 960, tests: [] });
  vivre(banc, source.porteur, 960);
  expect(maladie).toMatchObject({ phase: 'incubation', minutesLeft: 420 });

  expect(pas(60)).toEqual({ minutes: 60, tests: [] });
  vivre(banc, source.porteur, 60);
  expect(pas(480)).toEqual({ minutes: 360, tests: [] });
  vivre(banc, source.porteur, 360);
  expect(maladie.phase).toBe('active');
  expect(pas(120)).toEqual({
    minutes: 60,
    tests: [{ porteurId: temoin.id, diseaseName: maladieId, difficulty: 'accessible', nombre: 1, jour: dayIndex(banc.getState().gameTime) }],
  });
});
