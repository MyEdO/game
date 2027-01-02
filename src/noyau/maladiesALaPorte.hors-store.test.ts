/**
 * Les dés d'une maladie à la porte : leur fenêtre, leur siège et la suite qui les attend. LDB 20 l.10-14, l.194 ;
 * EDOC 052 l.43 ; EDOC 055 l.13 ; #6539
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { endOfRound, projeterLesEtats } from '../engine/conditions';
import { contractDisease, declareDisease, sujetDeContraction } from '../engine/disease';
import { poserLeTemps } from '../engine/cycleDesMaladies';
import { enJours } from '../engine/maladie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { runCascadeImmediate } from './piloteDeCascade';
import { bandeDeContraction, crochetDeMaladie, porteurDeContraction } from './maladiesALaPorte';
import { buildBand } from './bandes';
import { openSequence } from './rollSeam';
import { deferredUpkeepSteps } from './restFlow';
import { testDEntretien } from './entretien/tests';
import { fixtureText } from '../i18n/fixtureText';
import { lesDesA } from './battleRng.testkit';
import { membreParId } from './compagnies';
import { poserLEtat } from '../engine/poseDesEtats';

const vide = catalogueDeTest({});
const MALADIE = idDeFixtureSousCatalogue('maladie', 'maladie-a-des-de-test', undefined, vide);
const PHASEE = idDeFixtureSousCatalogue('maladie', 'maladie-phasee-de-test', undefined, vide);
const PARASITE = idDeFixtureSousCatalogue('creature', 'parasite-de-test', undefined, vide);
const HEBERGEE = idDeFixtureSousCatalogue('maladie', 'parasitisme-de-test', undefined, vide);
const LDB = { book: 'livre-de-base', page: 186 };
const JOURS = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
const maladie = (id: string, extra: Partial<Maladie> = {}): Maladie => ({
  id, type: 'maladies', label: `Maladie ${id}`, source: LDB, contractDifficulty: 'intermediaire', incubation: JOURS, duration: JOURS, symptoms: [], ...extra,
});
const base = livreDe(catalogueDuBanc());
const CATALOGUE = catalogueDeTest({
  ...base,
  regles: { ...base.regles, 'maladie-mode': 'full' },
  'creatures.json': [...(base['creatures.json'] ?? []), {
    id: PARASITE, type: 'creatures', label: 'Parasite de test', source: LDB, titre: null, folder: null,
    char: { B: 1, endurance: 25 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
  }],
  'maladies.json': [
    ...(base['maladies.json'] ?? []),
    maladie(MALADIE),
    maladie(HEBERGEE, { duration: 'jusquAuTraitement', parasite: { id: PARASITE } }),
    maladie(PHASEE, { suite: [{ symptoms: ['fievre'], duration: JOURS }], dailyTest: { test: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } }, symptom: 'fievre' }, symptoms: [{ symptom: 'fievre' }] }),
  ],
});

const heros = (id: string): Combatant => combattantDeTest({ id, camp: 'groupe', label: id });
let banc: Banc;
const get = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { party: [heros('h1'), heros('h2')] } }); });

const infliger = (c: Combatant) => applyOps(c, [{ op: 'contractDisease', disease: { id: MALADIE } }], {
  auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE, ...crochetDeMaladie(banc.getState, banc.setState),
});
const maladieDe = (id: string) => membreParId(get(), id)!.diseases?.[0];
const lesTemps: PoseDe = (e) => (e.meta?.tempsDe === 'incubation' ? 3 : e.meta?.tempsDe === 'duree' ? 7 : undefined);
const TOMBES = { id: MALADIE, phase: 'incubation', minutesLeft: 3 * MINUTES_PER_DAY, durationMinutes: 7 * MINUTES_PER_DAY };

describe('la maladie que pose une op', () => {
  it('hors séquence : la fenêtre s’ouvre sur l’incubation du porteur, puis sur la Durée ; rien n’est tiré avant', () => {
    infliger(membreParId(get(), 'h1')!);
    expect(maladieDe('h1')).toMatchObject({ minutesLeft: 0, durationMinutes: 0, tempsDus: [{ sur: 'incubation' }, { sur: 'duree' }] });
    const jouees = draineEtapes(get, 10, lesTemps);
    expect(jouees.map((e) => [e.kind, e.actorId, e.meta?.tempsDe])).toEqual([['temps-de-maladie', 'h1', 'incubation'], ['temps-de-maladie', 'h1', 'duree']]);
    expect(maladieDe('h1')).toMatchObject(TOMBES);
    expect(maladieDe('h1')!.tempsDus).toBeUndefined();
  });

  it('deux porteurs du même geste : chacun ses deux dés', () => {
    for (const id of ['h1', 'h2']) infliger(membreParId(get(), id)!);
    const jouees = draineEtapes(get, 10, lesTemps);
    expect(jouees.map((e) => `${e.actorId}:${e.meta?.tempsDe}`).sort()).toEqual(['h1:duree', 'h1:incubation', 'h2:duree', 'h2:incubation']);
    for (const id of ['h1', 'h2']) expect(maladieDe(id)).toMatchObject(TOMBES);
  });

  it('« Tout résoudre » joue les dés de chaque porteur', () => {
    for (const id of ['h1', 'h2']) infliger(membreParId(get(), id)!);
    get().jetLancer('cascade');
    expect(get().pendingCascade!.participants.map((e) => [e.actorId, e.meta?.tempsDe, !!e.de?.result])).toEqual([
      ['h1', 'incubation', true], ['h1', 'duree', true], ['h2', 'incubation', true], ['h2', 'duree', true],
    ]);
    draineEtapes(get);
    for (const id of ['h1', 'h2']) {
      expect(maladieDe(id)!.tempsDus, id).toBeUndefined();
      expect(maladieDe(id)!.durationMinutes, id).toBeGreaterThan(0);
    }
  });

  it('sous le pilote immédiat, l’échec de deux porteurs joue leurs dés sans fenêtre', () => {
    const porteurs = ['h1', 'h2'].map((id) => porteurDeContraction(membreParId(get(), id)!, MALADIE, undefined, sujetDeContraction(MALADIE, CATALOGUE), CATALOGUE));
    const bande = buildBand(get, bandeDeContraction('contraction', 'maladieDeFinDeCombat', fixtureText('Contagion'), { disease: MALADIE, difficulty: 'intermediaire', entry: 'contagion' }, porteurs, CATALOGUE))!;
    lesDesA(7, 96, () => { runCascadeImmediate(banc.getState, banc.setState, [bande]); });
    expect([get().pendingCascade, get().suspendedCascades]).toEqual([null, []]);
    for (const id of ['h1', 'h2']) expect(maladieDe(id)).toMatchObject({ id: MALADIE, minutesLeft: 7 * MINUTES_PER_DAY, durationMinutes: 7 * MINUTES_PER_DAY });
  });

  it('en bataille : les dés du combattant se jouent dans la fenêtre du combat, sur sa fiche de combat', () => {
    const h = { ...heros('h1'), pos: { x: 1, y: 1 } };
    const ennemi = combattantDeTest({ id: 'e1', camp: 'ennemis', label: 'e1', pos: { x: 5, y: 5 } });
    banc.setState({ battle: { combatants: [h, ennemi], order: ['h1', 'e1'], turn: 0, round: 1, log: [], over: null } as never });
    infliger(h);
    expect(get().pendingCascade?.participants.map((e) => e.actorId)).toEqual(['h1']);
    draineEtapes(get, 10, lesTemps);
    expect(get().battle!.combatants.find((c) => c.id === 'h1')!.diseases?.[0]).toMatchObject(TOMBES);
  });

  it('la mort du porteur avant son dé laisse l’étape sans effet', () => {
    infliger(membreParId(get(), 'h1')!);
    membreParId(get(), 'h1')!.dead = true;
    draineEtapes(get, 10, lesTemps);
    expect(maladieDe('h1')).toMatchObject({ minutesLeft: 0, durationMinutes: 0 });
  });
});

describe('le temps que la maladie attend', () => {
  it('déclarée avant son dé d’incubation, elle n’attend plus que sa Durée (EDOC 055 l.13)', () => {
    const h = heros('h1');
    h.diseases = [contractDisease(MALADIE, undefined, CATALOGUE)!];
    declareDisease(h, h.diseases[0]);
    expect(h.diseases[0]).toMatchObject({ phase: 'active', tempsDus: [{ sur: 'duree' }] });
    const ouverts: string[] = [];
    poserLeTemps(h, MALADIE, 'incubation', 9, (_p, _id, du) => { ouverts.push(du.sur); }, undefined, CATALOGUE);
    expect([ouverts, h.diseases[0].minutesLeft], 'le dé d’incubation déjà ouvert ne compte plus : la Durée s’ouvre').toEqual([['duree'], 0]);
    poserLeTemps(h, MALADIE, 'duree', 5, () => {}, undefined, CATALOGUE);
    expect(h.diseases[0]).toMatchObject({ phase: 'active', minutesLeft: 5 * MINUTES_PER_DAY, durationMinutes: 5 * MINUTES_PER_DAY });
  });

  it('un saut de six jours : la phase neuve attend son dé, puis vit les jours restants et leurs Tests quotidiens', () => {
    const h = membreParId(get(), 'h1')!;
    h.diseases = [contractDisease(PHASEE, { incubation: 'instant', duration: enJours(2) }, CATALOGUE)!];
    get().avancerLeTemps(6 * MINUTES_PER_DAY);
    const jouees = draineEtapes(get, 80, (e) => (e.meta?.tempsDe === 'duree' ? 7 : 1));
    expect(jouees.filter((e) => e.kind === 'temps-de-maladie').map((e) => e.meta?.tempsDe)).toEqual(['duree']);
    expect(jouees.map((e) => e.id).length, 'aucune étape en double').toBe(new Set(jouees.map((e) => e.id)).size);
    const quotidiens = jouees.filter((e) => e.kind === 'maladie-test-quotidien');
    const jours = quotidiens.flatMap((e) => (e.participants ?? []).map(() => Number(e.meta?.day) - Number(quotidiens[0].meta?.day)));
    expect(jours, 'un Test par jour vécu, chacun à son jour').toEqual([0, 1, 2, 3, 4, 5]);
    expect(maladieDe('h1')).toMatchObject({ id: PHASEE, minutesLeft: 3 * MINUTES_PER_DAY, durationMinutes: 7 * MINUTES_PER_DAY });
  });

  it('un dé qui tombe sous les jours déjà attendus mène la maladie à sa fin', () => {
    const h = membreParId(get(), 'h1')!;
    h.diseases = [contractDisease(PHASEE, { incubation: 'instant', duration: enJours(2) }, CATALOGUE)!];
    get().avancerLeTemps(6 * MINUTES_PER_DAY);
    const jouees = draineEtapes(get, 80, () => 1);
    expect(jouees.filter((e) => e.kind === 'maladie-test-quotidien').flatMap((e) => e.participants ?? []).length, 'aucun Test au-delà de la Durée tombée').toBe(3);
    expect(membreParId(get(), 'h1')!.diseases ?? []).toEqual([]);
  });
});

describe('le d100 d’un vivre qui lasse (SYL 16 l.72)', () => {
  it.each([[20, [MALADIE]], [21, []]])('à 20 %%, un %i', (de, attendues) => {
    const risque = testDEntretien(membreParId(get(), 'h1')!, 1, { kind: 'risque-de-maladie', label: MALADIE, pourcent: 20, meta: { diseaseName: MALADIE } }, undefined, CATALOGUE);
    openSequence(banc.getState, banc.setState, { title: fixtureText('Repas'), icon: 'medical/infection', purpose: 'test', steps: deferredUpkeepSteps(get(), [risque], 0, CATALOGUE) });
    expect(get().pendingCascade!.participants.map((e) => [e.kind, e.actorId, e.result?.success])).toEqual([['risque-de-maladie', 'h1', undefined]]);
    draineEtapes(get, 10, (e) => (e.kind === 'risque-de-maladie' ? de : 5));
    expect(['h1', 'h2'].map((id) => (membreParId(get(), id)!.diseases ?? []).map((d) => d.id))).toEqual([attendues, []]);
  });
});

describe('le parasite que le poison éprouve (Lustria 79 l.169)', () => {
  const heberger = (etat: 'empoisonne' | 'extenue', rounds: number) => {
    const h = membreParId(get(), 'h1')!;
    h.diseases = [contractDisease(HEBERGEE, { incubation: 'instant' }, CATALOGUE)!];
    poserLEtat(h, etat, 1, CATALOGUE, { auteur: null });
    for (let i = 0; i < rounds; i++) endOfRound(h, idsDeTest, undefined, CATALOGUE);
    projeterLesEtats(h, []);
    get().avancerLeTemps(MINUTES_PER_DAY);
  };
  const eprouves = (de: number) => draineEtapes(get, 40, (e) => (e.kind === 'epreuve-du-parasite' ? de : 5)).flatMap((e): { kind?: string; target?: number }[] => e.participants ?? [e]).filter((e) => e.kind === 'epreuve-du-parasite');

  it.each([['empoisonne', 1], ['extenue', 2]] as const)('%s %i Round(s) : aucune Épreuve, la maladie tient', (etat, rounds) => {
    heberger(etat, rounds);
    expect(eprouves(100)).toEqual([]);
    expect(maladieDe('h1')?.id).toBe(HEBERGEE);
  });
  it('autant de Rounds que le Bonus d’Endurance du parasite : il résiste à son Endurance, et le compte repart', () => {
    heberger('empoisonne', 2);
    expect(eprouves(25)).toHaveLength(1);
    expect(maladieDe('h1')).toMatchObject({ id: HEBERGEE, roundsDePoison: 0 });
    get().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(maladieDe('h1')?.id).toBe(HEBERGEE);
  });
  it('au-dessus de son Endurance il meurt, et son hôte guérit le lendemain', () => {
    heberger('empoisonne', 2);
    eprouves(26);
    expect(maladieDe('h1')).toMatchObject({ id: HEBERGEE, fin: 'echeance', durationMinutes: MINUTES_PER_DAY });
    get().avancerLeTemps(MINUTES_PER_DAY);
    draineEtapes(get, 40, () => 5);
    expect(maladieDe('h1')).toBeUndefined();
  });
});
