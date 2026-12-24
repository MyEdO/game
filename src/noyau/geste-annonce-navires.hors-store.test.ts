/**
 * #4574, classe A : le geste annoncé des navires et du fleuve. Une manœuvre de navire en combat se dit au journal du
 * combat ; l'éperonnage, la chanson entonnée et le barrage déblayé se disent par leur geste ; un Test que personne ne
 * peut tenter faute de barreur se dit par son refus. MDG 13 l.49, l.444-464 ; MDG 09 l.36-38 ; MSRC 07 l.41, l.128,
 * l.136 ; LDB 09 l.30
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { aucunDe, deMin } from '../engine/dice.testkit';
import { appliquerEnChaine } from './cascade.testkit';
import { applyShantyToCrew } from './shipCrew';
import { buildRiverDayCascade } from './riverVoyageFlow';
import { applierDe } from './cascade';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import type { Combatant } from '../engine/types';
import type { MapRoute } from './worldMap';
import type { TravelPlan } from './travelFlow';

const SOURCE = { book: 'livre-du-navire-de-test', page: 1 };
const NAVIRE = 'navire-a-rames-du-livre-de-test';
const BARQUE = 'barque-fluviale-du-livre-de-test';
const CHANSON = 'chanson-de-la-fixture-6998';
const BARRAGE = 'barrage-de-la-fixture-6998';
const ROCHERS = 'rochers-de-la-fixture-6998';
const de = { n: 1, sides: 10 };
const tirage = { dice: de };
const effet = { arriere: {}, cote: {}, contraire: { pourcentage: -25, risqueDeGreement: true } };
const rang = { min: 1, max: 10, note: 'Rangée de critique de la fixture.' };

const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'vehicles.json': [
    { ...vehiculeDuLivreDeTest(NAVIRE), ship: { crew: 2, manoeuvre: 0, lengthM: 10, capacity: 100, oars: { m: 3, crew: 2 }, traits: [] } },
    { ...vehiculeDuLivreDeTest(BARQUE), hull: { char: { endurance: 1, B: 1 }, bodyShape: 'vehicule', propulsion: 'fluvial', footprint: 1 },
      ship: { crew: 1, manoeuvre: 0, lengthM: 5, capacity: 10, oars: { m: 3, crew: 1 }, traits: [] } },
  ],
  'stakes.json': ['fleuve-navigation', 'fleuve-peril-detection', 'fleuve-preserver-greement'].map((id) => ({ id, type: 'stakes' as const, cascade: 'voyage' as const, label: id, template: 'Enjeu de fixture.', form: 'descripteur' as const, source: SOURCE })),
  'etats.json': [{ id: 'hors-de-controle', type: 'etats', label: 'Hors de contrôle (fixture)', marqueCouleur: '#6a6a90', source: SOURCE }],
  'sea-shanties.json': [{ id: CHANSON, type: 'sea-shanties', label: 'Chanson (fixture)', desc: 'Chanson de fixture.', source: SOURCE }],
  'river-navigation.json': {
    type: 'river-navigation', id: 'fleuve-de-la-fixture', label: 'Navigation de la fixture', source: SOURCE,
    windForces: { die: de, entries: ['calme', 'leger', 'modere', 'fort', 'tres-fort'].map((id, i) => ({ id, label: id, min: 2 * i + 1, max: 2 * i + 2, effet, source: SOURCE })) },
    windDirections: { die: de, entries: [
      { id: 'arriere', label: 'Arrière', min: 1, max: 3, source: SOURCE },
      { id: 'cote', label: 'Côté', min: 4, max: 7, source: SOURCE },
      { id: 'contraire', label: 'Contraire', min: 8, max: 10, source: SOURCE },
    ] },
    windTickThreshold: 1, windTicksPerDay: 4,
    driftPctOfSpeed: 25, driftNavPenalty: -10, navBaseDifficulty: 'intermediaire', tackDifficulty: 'accessible',
    savoirVoiesFluvialesDR: 1, capsize: { removeSailDifficulty: 'accessible', rightDifficulty: 'accessible', rightCumulativePenalty: -5, source: SOURCE },
    horsDeControle: { navPenalty: -20, source: SOURCE }, echouage: { hullDamage: 12, source: SOURCE },
    permanentRepairCarpenterPenalty: 0, permanentRepairGoldPerDamage: 1, permanentRepairWounds: tirage, permanentRepairHours: tirage,
    temporaryRepair: { woundsPerRepair: tirage, enduranceDifficulty: 'accessible', failDamage: tirage, source: SOURCE, maison: 'Durée de la fixture' },
  },
  'river-criticals.json': {
    id: 'river-criticals', type: 'river-criticals', label: 'Critiques de la fixture', source: SOURCE,
    replisSansExpose: { cible: 'coque' },
    tables: {
      greement: [{ ...rang, id: 'greement-de-la-fixture', label: 'Gréement (fixture)', ops: [] }],
      avirons: [{ ...rang, id: 'avirons-de-la-fixture', label: 'Avirons (fixture)', ops: [] }],
      gouvernail: [{ ...rang, id: 'gouvernail-de-la-fixture', label: 'Gouvernail (fixture)', ops: [] }],
      coque: [{ ...rang, id: 'coque-de-la-fixture', label: 'Coque (fixture)', ops: [] }],
      superstructure: [{ ...rang, id: 'superstructure-de-la-fixture', label: 'Superstructure (fixture)', ops: [] }],
    },
  },
  'river-perils.json': {
    id: 'river-perils', type: 'river-perils', label: 'Dangers de la fixture', source: SOURCE,
    perils: [
      { id: BARRAGE, label: 'Barrage (fixture)', kind: 'obstacle', obstacle: { endurance: tirage, enduranceMult: 10, wounds: tirage, ramDamage: 10 }, ref: 'MSRC 07 l.128', source: SOURCE },
      { id: ROCHERS, label: 'Rochers (fixture)', kind: 'perception', onHit: { hullDamage: 5 }, ref: 'MSRC 07 l.140', source: SOURCE },
    ],
  },
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });
const g = () => banc.getState();

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const coque = (id: string, label: string, vehicule: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label, kind: 'pnj', bodyShape: 'vehicule', creatureId: vehicule, characteristics: CHARS, wounds: blessuresDeBase(30),
  advantage: elanFixe(0), conditions: [], weapons: [], skills: [], talents: [], ...over,
});
const marin = (id: string, label: string): Combatant => combattantDeTest({
  id, label, kind: 'heros', characteristics: CHARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [], skills: [], talents: [],
});
const A = (c: Pick<Combatant, 'id' | 'label'>) => ({ id: c.id, nom: c.label });

/** Les coques `combatants` au combat, sans scène, aux caps `facing`. */
const auCombat = (combatants: Combatant[], facing: Record<string, string>) => banc.setState({
  battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [] } as never,
  party: [], scene: null as never, travelPlan: null, facing, vessel: null, journal: [],
} as never);

describe('une manœuvre de navire en combat se dit au journal du combat (C15 ; MDG 13 l.49)', () => {
  it('virer de bord : le geste du navire et son nouveau cap, le journal d’exploration intact', () => {
    const n = coque('n', 'La Mouette', NAVIRE);
    auCombat([n], { n: 'N' });
    g().virerLeNavire('n', 1);
    expect(g().battle!.log).toEqual([
      { kind: 'deplacement', entree: { sorte: 'geste', acteur: A(n), geste: { verbe: 'virerDeBord', cap: 'NE' } }, actorId: 'n' },
    ]);
    expect(g().journal).toEqual([]);
  });

  it('avancer jusqu’à une coque au cap opposé : l’avance, puis l’éperonnage de plein fouet et les faits des deux coques (C21 ; MDG 13 l.444-464)', () => {
    const n = coque('n', 'La Mouette', NAVIRE, { pos: { x: 2, y: 2 } });
    const v = coque('v', 'Le Brochet', NAVIRE, { pos: { x: 4, y: 2 } });
    auCombat([n, v], { n: 'E', v: 'O' });
    expect(g().avancerLeNavire('n', 3)).toBe(1);
    const choc = (c: Combatant) => ({ sorte: 'fait', fait: { genre: 'blessures', cible: c.id, camp: 'neutre', valeur: -9, mitigation: { pa: 'touches', be: 'deduit' } }, nom: c.label });
    expect(g().battle!.log).toEqual([
      { kind: 'deplacement', entree: { sorte: 'geste', acteur: A(n), geste: { verbe: 'avancer', cases: 1, cap: 'E' } }, actorId: 'n' },
      { kind: 'deplacement', entree: { sorte: 'geste', acteur: A(n), geste: { verbe: 'percuter', cible: A(v), deFront: true } }, actorId: 'n', targetId: 'v' },
      { kind: 'deplacement', entree: choc(v), actorId: 'n', targetId: 'v' },
      { kind: 'deplacement', entree: choc(n), actorId: 'n', targetId: 'v' },
    ]);
    expect(g().journal).toEqual([]);
  });
});

describe('la chanson entonnée se dit par son geste, nommée par son entrée de Codex (C23 ; MDG 09 l.36-38)', () => {
  it('le chanteur entonne la chanson de fixture : le seul geste, sans durée', () => {
    const n = coque('n', 'La Mouette', NAVIRE);
    const s = marin('s', 'Griet');
    banc.setState({ party: [s] });
    expect(applyShantyToCrew(g, n, s, CHANSON, 2)).toEqual([
      { sorte: 'geste', acteur: A(s), geste: { verbe: 'entonner', chanson: { category: 'seaShanties', id: CHANSON } } },
    ]);
  });
});

describe('le fleuve sans barreur : les Tests non tentés se disent par leur refus (C20 ; MSRC 07 l.41, l.136 ; LDB 09 l.30)', () => {
  const route: MapRoute = { id: 'r', a: { id: 'a' }, b: { id: 'b' }, km: 10, modes: ['barge-fluviale'], river: true, inns: true, perilDie: 0 } as never;
  /** La barque de fixture sur le trajet, au vent `windForce`/`windDir`, sans personne à bord qui tienne la barre. */
  const surLaBarque = (windForce: string, windDir: string) => {
    const b = coque('b', 'La Barque', BARQUE);
    banc.setState({ party: [], journal: [], worldMap: { id: 'm', label: 'Carte (fixture)', places: [], routes: [route] } as never,
      travelPlan: { mode: 'barge-fluviale', vehicle: b, river: { windForce, windDir, daysAfloat: 0 } } as unknown as TravelPlan });
    return b;
  };

  it('vent très fort contraire, sans barreur : le refus de la barre, celui du gréement, puis le Critique au gréement et la dérive', () => {
    const b = surLaBarque('tres-fort', 'contraire');
    const refus = { sorte: 'refus', raison: { motif: 'nonTentable', qui: null, quoi: { skill: { id: 'ramer' } } } };
    const { steps, log } = buildRiverDayCascade(g, banc.setState, route);
    expect(log.slice(1)).toEqual([refus]);
    expect(steps.map((s) => s.kind)).toEqual(['fleuveGreement']);
    const { applique } = appliquerEnChaine(g, banc.setState, steps[0], aucunDe);
    expect(applique).toEqual([
      refus,
      { sorte: 'critiqueDeNavire', critique: { localisation: 'greement', rangee: { category: 'riverCriticalsGreement', id: 'greement-de-la-fixture' } } },
      { sorte: 'fait', fait: { genre: 'etat', cible: b.id, camp: 'neutre', id: 'hors-de-controle', valeur: 1 }, nom: b.label, source: { libelle: t('step.fleuveGreement') } },
    ]);
  });

  it('un péril à détecter sans barreur : le refus du Test d’Agilité à la place du jet, puis les Dégâts à la coque, son BE déduit (MSRC 07 l.46)', () => {
    surLaBarque('calme', 'arriere');
    const step = { id: 'river-peril-0', kind: 'fleuveTestDePeril' as const, label: fixtureText('Péril'), meta: { perilId: ROCHERS, chancePct: 100 } };
    const { applique, ouvertes } = appliquerEnChaine(g, banc.setState, step as never, deMin);
    expect({ applique, ouvertes }).toEqual({ ouvertes: [], applique: [
      { sorte: 'refus', raison: { motif: 'nonTentable', qui: null, quoi: { characteristic: 'agilite' } } },
      { sorte: 'fait', fait: { genre: 'blessures', cible: 'b', camp: 'neutre', valeur: -1, mitigation: { pa: 'touches', be: 'deduit' } }, nom: 'La Barque', source: { libelle: 'Rochers (fixture)' } },
    ] });
  });

  it('un péril à détecter, un barreur du groupe : son Test d’Agilité s’ouvre à la porte, la coque attend son issue (MSRC 07 l.136)', () => {
    surLaBarque('calme', 'arriere');
    const s = marin('s', 'Griet');
    banc.setState({ party: [s] });
    const barre = { id: 'barre', kind: 'fleuveNavigation' as const, actorId: s.id, label: fixtureText('Barre') };
    const step = { id: 'river-peril-0', kind: 'fleuveTestDePeril' as const, label: fixtureText('Péril'), meta: { perilId: ROCHERS, chancePct: 100 } };
    const issue = appliquerEnChaine(g, banc.setState, step as never, deMin, { avant: [barre as never] });
    expect(issue).toMatchObject({ applique: [], ouvertes: [{ kind: 'fleuveDetectionDePeril', actorId: s.id, teste: { characteristic: 'agilite' }, meta: { perilId: ROCHERS } }] });
    expect(g().travelPlan!.vehicle!.wounds.current).toBe(30);
  });

  it('le barrage sans débris à dégager, déblayé à la main : le geste du groupe, nommé par son entrée de Codex (MSRC 07 l.128)', () => {
    surLaBarque('calme', 'arriere');
    const step = { id: 'river-peril-0-obstacle', kind: 'fleuveChoixDObstacle' as const, label: fixtureText('Barrage'), chosen: 'deblayer', meta: { perilId: BARRAGE } };
    const issue = applierDe('fleuveChoixDObstacle')!(g, banc.setState, step as never, undefined, { steps: [step as never], index: 0 });
    expect(issue).toEqual({ applique: [{ sorte: 'geste', acteur: null, geste: { verbe: 'deblayer', obstacle: { category: 'riverPerils', id: BARRAGE } } }] });
  });
});
