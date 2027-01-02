/**
 * Les voleurs de la chambre commune (#7698) : chaque nuit réglée où un héros y dort tire la table maison
 * `voleurs-de-la-chambre-commune` sur un dormeur, dont la rangée du voleur ouvre un Test opposé. LDB 66 l.26 ;
 * DSLF 027 l.19, l.31 ; LRCC 74 l.55 ; TAV 21 l.9-20 ; TAV 22 l.15
 */
import { describe, expect, it } from 'vitest';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { campaignStart, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { OpenRestOpts, RestLodging } from './chambresDuRepos';
import { emptyScene } from './monde/sceneNeuve';

const VOLEUR = 10;
const RIEN = 11;
/** Le d100 du dormeur, le voleur jetant 50 sous 65 (Escamotage 45, +20). */
const VOLE = 96;
const VEILLE = 1;
/** Une nuit en chambre commune. LDB 66 l.12 */
const LIT = 10;

const heros = (id: string, brass: number, careerLevel = 3, career = 'soldat'): Combatant =>
  withBourseMoney(combattantDeTest({ id, camp: 'groupe', label: id, career, careerLevel } as Partial<Combatant> & Pick<Combatant, 'id'>), fromBrass(brass), idsDeTest);

const banc = (party: Combatant[], catalogue = catalogueDuBanc()): Banc => ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true, etat: { party } });
const bourses = (b: Banc): number[] => b.getState().party.map(bourseBrass);

interface EtapeVue { kind: string; acteur?: string; jour: number; enRoute: boolean }
interface Des { table?: number; test?: number; cible?: number }
const DU_VOL = ['cibleDuVol', 'tableDuRepos', 'testOppose'];

/** Joue la fenêtre de repos validée jusqu'au bout sous les `des`, et rend les étapes du vol au moment où leur dé tombe. */
function jouerLaNuit(b: Banc, { table = VOLEUR, test = VOLE, cible = 1 }: Des = {}): EtapeVue[] {
  const vues: EtapeVue[] = [];
  const faces: Record<string, number> = { tableDuRepos: table, testOppose: test, cibleDuVol: cible };
  lesDesA(5, 50, () => {
    b.getState().fenetreValider('repos');
    draineEtapes(b.getState, 200, (e: CascadeStep) => {
      if (!DU_VOL.includes(e.kind)) return undefined;
      const { gameTime, travelRecap } = b.getState();
      vues.push({ kind: e.kind, ...(e.actorId ? { acteur: e.actorId } : {}), jour: dayIndex(gameTime), enRoute: travelRecap === null });
      return faces[e.kind];
    });
  });
  return vues;
}

/** Ouvre le repos et règle le couchage de chaque héros, sans pitance. */
function regler(b: Banc, couchages: Record<string, RestLodging>, opts: Partial<OpenRestOpts> = {}): void {
  b.getState().offrirLeRepos({ lieu: { nom: fixtureText('Relais') }, places: { auberge: true, maison: true, camp: true }, ...opts });
  for (const [id, couchage] of Object.entries(couchages)) {
    b.getState().fenetreChoisir('repos', 'couchage', couchage, id);
    b.getState().fenetreChoisir('repos', 'pitance', 'rien', id);
  }
}

describe('une nuit en chambre commune tire la table des voleurs (LDB 66 l.26)', () => {
  it.each([
    ['Argent 5', 'soldat', 3, 60],
    ['Argent 1', 'soldat', 1, 12],
    ['Or 1', 'noble', 1, 240],
    ['Bronze 0', 'mendiant', 1, 0],
  ] as const)('volé, un dormeur au Statut %s perd ses pièces (DSLF 027 l.31)', (_statut, career, niveau, perte) => {
    const b = banc([heros('h1', 5000, niveau, career)]);
    regler(b, { h1: 'commune' });
    expect(jouerLaNuit(b).map((v) => [v.kind, v.acteur])).toEqual([['tableDuRepos', 'h1'], ['testOppose', 'h1']]);
    expect(bourses(b)).toEqual([5000 - LIT - perte]);
  });

  it('jamais plus que sa bourse', () => {
    const b = banc([heros('h1', LIT + 2)]);
    regler(b, { h1: 'commune' });
    jouerLaNuit(b);
    expect(bourses(b)).toEqual([0]);
  });

  it('le dormeur qui gagne le Test ne perd rien', () => {
    const b = banc([heros('h1', 5000)]);
    regler(b, { h1: 'commune' });
    expect(jouerLaNuit(b, { test: VEILLE }).map((v) => v.kind)).toEqual(['tableDuRepos', 'testOppose']);
    expect(bourses(b)).toEqual([5000 - LIT]);
  });

  it('le voleur a +20 la nuit (LRCC 74 l.55)', () => {
    const b = banc([heros('h1', 5000)]);
    regler(b, { h1: 'commune' });
    let cible: unknown;
    lesDesA(5, 50, () => {
      b.getState().fenetreValider('repos');
      draineEtapes(b.getState, 200, (e) => {
        if (e.kind === 'testOppose') cible = e.meta?.opposed?.aT.target;
        return e.kind === 'tableDuRepos' ? VOLEUR : undefined;
      });
    });
    expect(cible).toBe(65);
  });

  it('la rangée vide : aucun Test, aucune perte', () => {
    const b = banc([heros('h1', 5000)]);
    regler(b, { h1: 'commune' });
    expect(jouerLaNuit(b, { table: RIEN }).map((v) => v.kind)).toEqual(['tableDuRepos']);
    expect(bourses(b)).toEqual([5000 - LIT]);
  });
});

describe('ni la chambre fermée, ni le logis, ni le bord, ni le campement, ni la règle coupée n’ouvrent la table', () => {
  it.each([
    ['chambre', 'chambre-1'],
    ['logis', 'maison'],
    ['campement', 'dehors'],
    ['bord', 'bord'],
  ] as const)('%s', (_cas, couchage) => {
    const b = banc([heros('h1', 5000)]);
    regler(b, { h1: couchage }, couchage === 'bord' ? { places: { bord: true } } : {});
    expect(b.getState().pendingRest!.perHero.h1.lodging, 'prémisse : le couchage réglé').toBe(couchage);
    expect(jouerLaNuit(b)).toEqual([]);
  });

  it('règle coupée', () => {
    const b = banc([heros('h1', 5000)], catalogueDuBanc({ 'voleurs-de-la-chambre-commune': false }));
    regler(b, { h1: 'commune' });
    expect(jouerLaNuit(b)).toEqual([]);
    expect(bourses(b)).toEqual([5000 - LIT]);
  });
});

describe('plusieurs dormeurs : le dé désigne parmi eux seuls (TAV 22 l.15)', () => {
  it.each([[1, 'h1', [60, 0, 0]], [2, 'h3', [0, 0, 60]]] as const)('face %i : %s', (cible, vise, pertes) => {
    const b = banc([heros('h1', 5000), heros('h2', 5000), heros('h3', 5000)]);
    regler(b, { h1: 'commune', h2: 'chambre-1', h3: 'commune' });
    const avant: number[] = [];
    let faces: number | undefined;
    const vues: string[] = [];
    lesDesA(5, 50, () => {
      b.getState().fenetreValider('repos');
      avant.push(...bourses(b));
      draineEtapes(b.getState, 200, (e) => {
        if (e.kind === 'cibleDuVol') { faces = e.de!.spec.sides; return cible; }
        if (e.kind === 'tableDuRepos') { vues.push(e.actorId!); return VOLEUR; }
        return e.kind === 'testOppose' ? VOLE : undefined;
      });
    });
    expect([faces, vues]).toEqual([2, [vise]]);
    expect(bourses(b).map((n, i) => avant[i] - n)).toEqual([...pertes]);
  });
});

describe('le Test de la nuit se joue avant ce qui la suit', () => {
  it('deux nuits, héros indemne : le Test de la nuit 1 avant toute étape de la nuit 2', () => {
    const b = banc([heros('h1', 5000)]);
    regler(b, { h1: 'commune' }, { jours: 2 });
    const depart = dayIndex(b.getState().gameTime);
    expect(jouerLaNuit(b).map((v) => [v.kind, v.jour - depart])).toEqual([['tableDuRepos', 1], ['testOppose', 1], ['tableDuRepos', 2], ['testOppose', 2]]);
    expect(bourses(b)).toEqual([5000 - 2 * LIT - 2 * 60]);
  });

  it('halte de voyage : la route ne reprend qu’après le Test', () => {
    const b = banc([heros('h1', 5000)]);
    const [depart, arrivee] = [emptyScene('scene-depart', 10, 10), emptyScene('scene-arrivee', 10, 10)];
    b.getState().chargerLeProjet({ scenes: [depart, arrivee], entryId: depart.id, projet: null, worldMap: {
      id: 'carte', label: 'Carte',
      places: [
        { id: lieuDeTest('pa'), label: 'Weiler', pos: { x: 20, y: 50 }, scene: { id: depart.id } },
        { id: lieuDeTest('pb'), label: 'Federholz', pos: { x: 70, y: 40 }, scene: { id: arrivee.id } },
      ],
      routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 30, modes: ['pied'], perilDie: 0, inns: true }],
    } });
    b.setState({ gameTime: campaignStart() });
    b.getState().partirEnVoyage('r1', 'pied');
    expect(b.getState().pendingRest?.travelHalt, 'prémisse : la halte').toBe(true);
    b.getState().fenetreChoisir('repos', 'couchage', 'commune', 'h1');
    expect(jouerLaNuit(b).map((v) => [v.kind, v.enRoute])).toEqual([['tableDuRepos', true], ['testOppose', true]]);
    expect(b.getState().travelRecap?.status).toBe('arrived');
  });

  it('une nuit coupée par minuit : un seul tirage (CRB 038 l.13)', () => {
    const b = banc([{ ...heros('h1', 5000), progression: '5e' }], catalogueDuJeu5e());
    b.setState({ gameTime: Math.floor(b.getState().gameTime / MINUTES_PER_DAY) * MINUTES_PER_DAY + 20 * 60 });
    regler(b, { h1: 'commune' });
    expect(jouerLaNuit(b).map((v) => v.kind)).toEqual(['tableDuRepos', 'testOppose']);
  });
});
