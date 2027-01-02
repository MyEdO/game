/**
 * #4574, classe A : le geste annoncé des navires et du fleuve. Une manœuvre de navire en combat se dit au journal du
 * combat ; l'éperonnage, la chanson entonnée et le barrage déblayé se disent par leur geste ; un Test que personne ne
 * peut tenter faute de barreur se dit par son refus. MDG 61 l.13, MDG 66 l.23-43 ; MDG 39 l.36-38 ; MSRC 28 l.25, MSRC 31 l.11,
 * MSRC 31 l.19 ; LDB 09 l.30
 */
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { documentDeCritiques } from '../engine/shipCritical.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import {
  catalogueDeTest,
  NAVIGATION_DE_TEST,
  REGLES_DES_FLUX,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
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
import type { TravelPlan } from './devisDeTrajet';

const SOURCE = { book: 'livre-du-navire-de-test', page: 1 };
const NAVIRE = 'navire-a-rames-du-livre-de-test';
const BARQUE = 'barque-fluviale-du-livre-de-test';
const CHANSON = 'chanson-de-la-fixture-6998';
const BARRAGE = 'barrage-de-la-fixture-6998';
const ROCHERS = 'rochers-de-la-fixture-6998';
const de = { n: 1, sides: 10 };
const tirage = { dice: de };
const effet = { arriere: {}, cote: {}, contraire: { pourcentage: -25, risqueDeGreement: true } };

const catalogue = catalogueDeTest({
  ...NAVIGATION_DE_TEST,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [{ id: 'perception', type: 'skills', label: 'Perception', characteristic: 'initiative', acces: 'base', source: SOURCE }, { id: 'ramer', type: 'skills', label: 'Ramer', characteristic: 'force', acces: 'base', source: SOURCE }],
  'vehicles.json': [
    { ...vehiculeDuLivreDeTest(NAVIRE), manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 2 }] },
    { ...vehiculeDuLivreDeTest(BARQUE), hull: { char: { endurance: 1, B: 1 }, bodyShape: 'vehicule', footprint: 1 }, voies: [{ voie: { id: 'fluvial' } }],
      manoeuvre: 0, ship: { crew: 1, longueurM: 5, capacity: 10, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 1 }, { propulsion: { id: 'voile' }, m: 3, crew: 1 }] },
  ],
  'stakes.json': ['fleuve-navigation', 'fleuve-peril-detection', 'fleuve-ecueil-evitement', 'fleuve-preserver-greement'].map((id) => ({ id, type: 'stakes' as const, cascade: 'voyage' as const, label: id, template: 'Enjeu de fixture.', form: 'descripteur' as const, source: SOURCE })),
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
    windTickDie: { n: 1, sides: 10 }, windTickThreshold: 1, windTicksPerDay: 4,
    driftPctOfSpeed: 25, driftNavPenalty: -10, navBaseDifficulty: 'intermediaire', tackDifficulty: 'accessible',
    savoirVoiesFluvialesDR: 1, barreurSansVoile: { difficulty: 'intermediaire', echecPct: -20, echecSpectaculaire: { maxDR: -6, pct: -50 }, source: SOURCE }, nautonier: { petitBateau: { longueurAuPlus: 15, sous: 72 }, grandBateau: { sous: 720 }, imposteur: { chance: 0, table: { id: 'audience' }, value: 1 }, source: SOURCE, maison: 'Prix de la fixture' }, surcharge: { pctPlafond: 150, seuilInclus: true, paliers: [], source: SOURCE }, capsize: { removeSailDifficulty: 'accessible', rightDifficulty: 'accessible', rightCumulativePenalty: -5, failCritLocation: { id: 'greement' }, source: SOURCE },
    horsDeControle: { navPenalty: -20, source: SOURCE }, echouage: { hullDamage: 12, source: SOURCE },
    permanentRepairCarpenterPenalty: 0, permanentRepairGoldPerDamage: 1, permanentRepairWounds: tirage, permanentRepairHours: tirage,
    temporaryRepair: { woundsPerRepair: tirage, enduranceDifficulty: 'accessible', failDamage: tirage, source: SOURCE, maison: 'Durée de la fixture' },
  },
  'critiques-de-coque.json': [documentDeCritiques('navire-fluvial', 'greement', [{ id: 'greement-de-la-fixture', label: 'Gréement (fixture)', note: 'Rangée de critique de la fixture.', ops: [] }])],
  'river-perils.json': {
    id: 'river-perils', type: 'river-perils', label: 'Dangers de la fixture', source: SOURCE,
    perils: [
      { id: BARRAGE, label: 'Barrage (fixture)', kind: 'obstacle', obstacle: { endurance: tirage, enduranceMult: 10, blessures: tirage, ramDamage: 10 }, source: SOURCE },
      { id: ROCHERS, label: 'Rochers (fixture)', kind: 'perception', onHit: { hullDamage: 5 }, source: SOURCE },
    ],
  },
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });
const g = () => banc.getState();

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const coque = (id: string, label: string, vehicule: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label, camp: 'neutre', bodyShape: 'vehicule', creatureId: vehicule, characteristics: CHARS, wounds: blessuresDeBase(30),
  advantage: elanFixe(0), conditions: [], weapons: [], skills: [], talents: [], ...over,
});
const marin = (id: string, label: string): Combatant => combattantDeTest({
  id, label, camp: 'groupe', characteristics: CHARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [], skills: [], talents: [],
});
const A = (c: Pick<Combatant, 'id' | 'label'>) => ({ id: c.id, nom: c.label });

/** Les coques `combatants` au combat, sans scène, aux caps `facing`. */
const auCombat = (combatants: Combatant[], facing: Record<string, string>) => banc.setState({
  battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [] } as never,
  party: [], scene: null as never, travelPlan: null, facing, vessel: null, journal: [],
} as never);

describe('une manœuvre de navire en combat se dit au journal du combat (C15 ; MDG 61 l.13)', () => {
  it('virer de bord : le geste du navire et son nouveau cap, le journal d’exploration intact', () => {
    const n = coque('n', 'La Mouette', NAVIRE);
    auCombat([n], { n: 'N' });
    g().virerLeNavire('n', 1);
    expect(g().battle!.log).toEqual([
      { kind: 'deplacement', entree: { sorte: 'geste', acteur: A(n), geste: { verbe: 'virerDeBord', cap: 'NE' } }, actorId: 'n' },
    ]);
    expect(g().journal).toEqual([]);
  });

  it('avancer jusqu’à une coque au cap opposé : l’avance, puis l’éperonnage de plein fouet et les faits des deux coques (C21 ; MDG 66 l.23-43)', () => {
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

describe('la chanson entonnée se dit par son geste, nommée par son entrée de Codex (C23 ; MDG 39 l.36-38)', () => {
  it('le chanteur entonne la chanson de fixture : le seul geste, sans durée', () => {
    const n = coque('n', 'La Mouette', NAVIRE);
    const s = marin('s', 'Griet');
    banc.setState({ party: [s] });
    expect(applyShantyToCrew(g, n, s, CHANSON, 2)).toEqual([
      { sorte: 'geste', acteur: A(s), geste: { verbe: 'entonner', chanson: { category: 'seaShanties', id: CHANSON } } },
    ]);
  });
});

describe('le fleuve sans barreur : les Tests non tentés se disent par leur refus (C20 ; MSRC 28 l.25, MSRC 31 l.19 ; LDB 09 l.30)', () => {
  const route: MapRoute = { id: 'r', a: { id: 'a' }, b: { id: 'b' }, km: 10, modes: ['barge-fluviale'], voie: { id: 'fluvial' }, inns: true, perilDie: 0 } as never;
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
      { sorte: 'critiqueDeNavire', critique: { localisation: 'greement', rangee: { category: 'rangeesDeCritiqueDeCoque', id: 'greement-de-la-fixture' } } },
      { sorte: 'fait', fait: { genre: 'etat', cible: b.id, camp: 'neutre', id: 'hors-de-controle', valeur: 1 }, nom: b.label, source: { libelle: t('step.fleuveGreement') } },
    ]);
  });

  it('un péril à détecter sans barreur : le refus du Test d’Agilité à la place du jet, puis les Dégâts à la coque, son BE déduit (MSRC 29 l.5)', () => {
    surLaBarque('calme', 'arriere');
    const step = { id: 'river-peril-0', kind: 'fleuveTestDePeril' as const, label: fixtureText('Péril'), meta: { perilId: ROCHERS, chancePct: 100 } };
    const { applique, ouvertes } = appliquerEnChaine(g, banc.setState, step as never, deMin);
    expect({ applique, ouvertes }).toEqual({ ouvertes: [], applique: [
      { sorte: 'refus', raison: { motif: 'nonTentable', qui: null, quoi: { characteristic: 'agilite' } } },
      { sorte: 'fait', fait: { genre: 'blessures', cible: 'b', camp: 'neutre', valeur: -1, mitigation: { pa: 'touches', be: 'deduit' } }, nom: 'La Barque', source: { libelle: 'Rochers (fixture)' } },
    ] });
  });

  it('un péril à détecter, un barreur du groupe : un nautonier s’offre, puis, refusé, sa Perception et son Agilité, la coque attend leur issue (MSRC 31 l.17-19)', () => {
    surLaBarque('calme', 'arriere');
    const s = marin('s', 'Griet');
    banc.setState(({ travelPlan }) => ({ party: [s], travelPlan: { ...travelPlan, river: { ...travelPlan!.river, day: { timonier: s.id } } } as unknown as TravelPlan }));
    const jouer = (step: unknown) => appliquerEnChaine(g, banc.setState, step as never, deMin);
    const rate = { roll: 99, target: 30, sl: drFixe(-6), success: verdictFixe(false) };
    const offre = jouer({ id: 'river-peril-0', kind: 'fleuveTestDePeril' as const, label: fixtureText('Péril'), meta: { perilId: ROCHERS, chancePct: 100 } });
    expect(offre).toMatchObject({ applique: [], ouvertes: [{ kind: 'fleuveNautonier', actorId: s.id, meta: { perilId: ROCHERS } }] });
    const reperage = jouer({ ...offre.ouvertes[0], chosen: 'seul' });
    expect(reperage).toMatchObject({ applique: [], ouvertes: [{ kind: 'fleuveDetectionDePeril', actorId: s.id, teste: { skill: { id: 'perception' } }, meta: { perilId: ROCHERS } }] });
    const evitement = jouer({ ...reperage.ouvertes[0], result: rate });
    expect(evitement).toMatchObject({ applique: [], ouvertes: [{ kind: 'fleuveEvitementDEcueil', actorId: s.id, teste: { characteristic: 'agilite' }, meta: { perilId: ROCHERS } }] });
    expect(g().travelPlan!.vehicle!.wounds.current).toBe(30);
    jouer({ ...evitement.ouvertes[0], result: rate });
    expect(g().travelPlan!.vehicle!.wounds.current).toBe(29);
  });

  it('le barrage sans débris à dégager, déblayé à la main : le geste du groupe, nommé par son entrée de Codex (MSRC 31 l.11)', () => {
    surLaBarque('calme', 'arriere');
    const step = { id: 'river-peril-0-obstacle', kind: 'fleuveChoixDObstacle' as const, label: fixtureText('Barrage'), chosen: 'deblayer', meta: { perilId: BARRAGE } };
    const issue = applierDe('fleuveChoixDObstacle')!(g, banc.setState, step as never, undefined, { steps: [step as never], index: 0 });
    expect(issue).toEqual({ applique: [{ sorte: 'geste', acteur: null, geste: { verbe: 'deblayer', obstacle: { category: 'riverPerils', id: BARRAGE } } }] });
  });
});
