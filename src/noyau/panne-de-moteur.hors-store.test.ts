/**
 * La panne d'un moteur est un Critique de sa Localisation, dont les suites sont des États que l'équipage lève : en mer, au
 * fleuve, en combat et en voyage, sur les gestes du noyau. MDG 12 l.307-351 ; MSRC 12 l.247-265 ; LDB 12 l.170-185
 */
import { describe, expect, it, vi } from 'vitest';
import { catalogueDuBanc, ditParLeGeste, journalDepuis, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { Combatant, ConditionInstance } from '../engine/types';
import { projeterLesEtats } from '../engine/conditions';
import { applyOps } from '../engine/ops';
import { withBourseMoney } from '../engine/bourse';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { reliefEtToitureDeTest } from '../scenes/test-fixture';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition } from './compagnies';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, type PoseDe } from './cascade.testkit';
import { jouerLaFile, subirLesCritiques } from './critiqueDeNavire.testkit';
import { lesDesA } from './battleRng.testkit';
import { lieuxVisables } from './fenetreDAttaque';
import { manoeuvrerParLeBarreur } from './shipManeuver';
import { TIME_COST } from '../engine/timeCost';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { runSeaDay } from './voyageEnMer/journee';
import { runRiverDays } from './riverVoyageFlow';
import { chebyshev } from '../engine/grid';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { Scene } from './monde/scene';
import type { MapRoute, WorldMap } from './worldMap';

const NEF = 'nef-de-fixture';
const VAPEUR = 'propulsion-a-vapeur';
const COQUE = 'coque-campagne';
const TOURNIQUET = 'tourniquet-de-fixture';
const VAPEUR_SEULE = 'vapeur-seule-de-fixture';
const GALERE = 'galere-de-fixture';
const GRIPPE = 'tourniquet-grippe-de-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;

/** Un second moteur, d'un autre livre : son nom, sa Localisation, sa table et la Compétence qui le mène et le relance. */
const CAT = (() => {
  const base = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
  const navire = (id: string, propulsions: { propulsion: { id: string }; m: number; crew: number }[]) => ({
    ...vehiculeDuLivreDeTest(id), voies: [{ voie: { id: 'maritime' } }, { voie: { id: 'fluvial' } }],
    hull: { char: { endurance: 30, B: 400 }, bodyShape: 'vehicule' },
    manoeuvre: 0, ship: { crew: 2, lengthM: 10, capacity: 2000, traits: [] }, propulsions,
  });
  return catalogueDeTest({
    ...base,
    'localisations-de-coque.json': [...base['localisations-de-coque.json']!, { id: TOURNIQUET, type: 'localisations-de-coque', label: 'Tourniquet', source: SOURCE }],
    'propulsions.json': [...base['propulsions.json']!, {
      id: TOURNIQUET, type: 'propulsions', label: 'Tourniquet', icon: 'action/course', source: SOURCE, competence: { id: 'athletisme' },
      colonne: 'avirons', localisations: [], moteur: { id: TOURNIQUET, competence: { id: 'athletisme' } },
    }],
    'critiques-de-coque.json': [...base['critiques-de-coque.json']!, {
      id: TOURNIQUET, type: 'critiques-de-coque', label: 'Critiques — Tourniquet', die: { n: 1, sides: 100 }, source: SOURCE,
      localisation: { id: TOURNIQUET }, tables: ['navire', 'navire-fluvial'],
      entries: [{ min: 1, max: 100, id: 'tourniquet-grippe', label: 'Tourniquet grippé', ops: [{ op: 'condition', id: { id: GRIPPE } }], sansAvarie: true, note: 'Grippé.' }],
    }],
    'etats.json': [...base['etats.json']!, {
      id: GRIPPE, type: 'etats', label: 'Tourniquet grippé', desc: 'Il grippe.', source: SOURCE, marqueCouleur: '#779966', persistsAfterCombat: true,
      localisation: { id: TOURNIQUET }, passive: [{ op: 'moveScale', num: 0, den: 1 }], recover: { skill: { id: 'charme' }, enjeu: 'Dégripper.', form: 'descripteur' },
    }],
    'vehicles.json': [...base['vehicles.json']!,
      navire(NEF, [{ propulsion: { id: 'voile' }, m: 8, crew: 2 }]),
      { ...navire(VAPEUR_SEULE, [{ propulsion: { id: 'vapeur' }, m: 4, crew: 2 }]), stations: [{ station: { id: 'machines' } }] },
      navire(GALERE, [{ propulsion: { id: TOURNIQUET }, m: 5, crew: 2 }]),
    ],
  } as never);
})();

const route = (id: string, corps: Partial<MapRoute>): MapRoute => ({ id, a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, modes: ['mer'], ...corps } as MapRoute);
const MER = route('mer', { voie: { id: 'maritime' }, seaHeading: 'est' });
const FLEUVE = route('fleuve', { voie: { id: 'fluvial' }, modes: ['barge-fluviale'] });
const carte: WorldMap = {
  id: 'm', label: 'Eaux',
  places: [
    { id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [MER, FLEUVE],
};
const metier = (advances: number) => ({ id: 'metier', spec: 'ingenieur', characteristic: 'intelligence' as const, advances });
/** Trois héros : le deuxième est le meilleur ingénieur, le troisième l'est à peine. */
const HEROS = tousLesHerosDeScenario(idsDeTest).slice(0, 3).map((h, i) => ({
  ...h, characteristics: { ...h.characteristics, intelligence: 40, force: 40, initiative: 40, endurance: 30 },
  skills: [...h.skills.filter((c) => c.id !== 'metier'), ...(i ? [metier(i === 1 ? 30 : 5)] : [])],
}));
const [, INGENIEUR, APPRENTI] = HEROS.map((h) => h.id);

const scene = (vehicule: string): Scene => ({
  type: 'scene', id: 's', label: 'Rencontre', metresPerTile: 4, dimensions: { w: 24, h: 24 }, ...reliefEtToitureDeTest(),
  layers: [{ z: 0, tiles: new Array(576).fill('eau') }],
  entities: [
    { id: COQUE, kind: 'personnage', vehicule: { id: vehicule }, pos: { x: 6, y: 6 }, facing: 'E', crewIds: [] },
    { id: 'gabier', kind: 'personnage', pos: { x: 22, y: 22 }, statblock: { type: 'statblock', label: 'Gabier', char: { 'capacite-de-combat': 30, force: 60, endurance: 30, agilite: 60, B: 12, M: 4 } } },
  ],
  dialogues: [], triggers: [], flags: {},
  encounters: [{ id: 'enc', members: [{ entityId: { id: 'gabier' }, side: 'ennemi' }, { entityId: { id: COQUE }, side: 'allie', navireDeCampagne: true }] }],
} as unknown as Scene);

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);
const coque = (): Combatant => garanti(get().battle ? get().battle!.combatants.find((c) => c.id === COQUE) : get().travelPlan?.vehicle, COQUE, 'coque');
const etats = () => coque().conditions.map(({ id }) => id);
const porter = (...conditions: ConditionInstance[]) => projeterLesEtats(coque(), conditions);
const courante = (): CascadeStep | undefined => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
const ROUND = TIME_COST.combatRound;

const ouvrir = (vehicleId: string = NEF, upgrades: { id: string }[] = [{ id: VAPEUR }]) => {
  banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true });
  get().lancerLaScene(scene(vehicleId));
  set({
    party: structuredClone(HEROS), battle: null, travelPlan: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480,
    vessel: { uid: 'nef-1', vehicleId, upgrades, jauges: moralDeTest() },
  } as never);
};
type Voie = 'mer' | 'fleuve';
const partir = (voie: Voie, cadence: 'jourParJour' | 'commande' = 'jourParJour') => set({ travelPlan: { ...garanti(voie === 'mer'
  ? planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER)
  : planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, 'barge-fluviale'), voie, 'trajet'), orders: { cadence } } });
const jour = (voie: Voie) => (voie === 'mer' ? runSeaDay(get, set) : runRiverDays(get, set));

const EPREUVE: Record<Voie, string> = { mer: 'equipage-progression', fleuve: 'fleuveNavigation' };
/** Le jour joué jusqu'à la panne : la personne au moteur jette `de` au Test de sa propulsion, les autres réussissent. */
const eprouver = (voie: Voie, de = 99) => {
  jour(voie);
  avanceJusquAuGenre(get, EPREUVE[voie], (st) => (st.table || st.de ? 60 : 1));
  avanceEtapeCascade(get, (st, rangee) => ((rangee ?? st).teste?.skill?.id === 'metier' ? de : 1));
};
const DE_LA_PANNE = new Set(['critiqueDeNavire', 'deDuCritiqueDeNavire', 'liberation', 'operationsDe', 'testDeclencheEnBande']);
/** Joue la panne ouverte jusqu'à la suite du jour, dés posés par `poser` : ses étapes, et l'arrêt que le trajet en compte. */
const jouerLaPanne = (poser: PoseDe) => {
  const vues = new Set<string>();
  const etapes = new Map<string, CascadeStep>();
  let arret = get().travelPlan?.arretDuJour;
  const relever = banc.subscribe(({ pendingCascade, travelPlan }) => {
    arret = travelPlan?.arretDuJour ?? arret;
    for (const e of pendingCascade?.participants ?? []) if (vues.has(e.id)) etapes.set(e.id, e);
  });
  for (let i = 0; i < 80 && DE_LA_PANNE.has(courante()?.kind ?? ''); i++) { vues.add(courante()!.id); avanceEtapeCascade(get, poser); }
  relever();
  return { etapes: [...etapes.values()], arret };
};
/** Les Tests d'une panne jouée : ce que chacun teste, et sa Difficulté. */
const tests = (etapes: readonly CascadeStep[]) => etapes.filter((e) => e.kind === 'liberation').map((e) => {
  const jet = e.participants?.[0] ?? e;
  return [jet.teste?.skill?.id ?? jet.teste?.characteristic, jet.difficulty ?? e.difficulty];
});
/** La table tirée au rang `de`, chaque dé de durée à `duree`, la Force à 01, les Tests de l'ingénieur aux dés `metier`
 *  puis à 60 : le meilleur ingénieur y a 1 DR à la Difficulté Intermédiaire, 0 à la Complexe. */
const des = (de: number, { duree = 6, metier = [] as number[] } = {}): PoseDe => {
  const rangs = new Map<string, number>();
  return (st) => {
    if (st.kind === 'critiqueDeNavire') return de;
    if (st.de) return duree;
    if (st.teste?.characteristic === 'force') return 1;
    if (!rangs.has(st.id)) rangs.set(st.id, metier.shift() ?? 60);
    return rangs.get(st.id)!;
  };
};
const FORCE = ['force', 'intermediaire'];
const REDEMARRER = ['metier', 'intermediaire'];
const REPARER = ['metier', 'complexe'];

// L'attente qui suit un Test commence dans le Round de ce Test.
type Rangee = [nom: string, de: number, tests: readonly string[][], minutes: number, perdues: number];
describe.each<[Voie, Rangee[]]>([
  // MDG 12 l.317-351 : M 4 − 3 pendant qu'il broute ou fuit, 0 à l'arrêt.
  ['mer', [
    ['le moteur broute 1d10 Rounds', 20, [], 6, 6 * 0.75],
    ['pression perdue : redémarrer, puis 5 − DR Rounds', 65, [REDEMARRER, REDEMARRER], 1 + 4, 5],
    ['feu éteint : 10 DR de Force, redémarrer', 75, [FORCE, FORCE, REDEMARRER], 2 + 4, 6],
    ['réservoir rompu : le charbon, 20 + 1d10 minutes, réparer, redémarrer', 93, [FORCE, FORCE, REPARER, REDEMARRER], 1 + 26 + 1 + 4, 28 * 0.75 + 4],
  ]],
  // MSRC 12 l.260-264 : la dérive, au quart de la vitesse.
  ['fleuve', [
    ['le moteur broute 1d10 Rounds', 20, [], 6, 6 * 0.75],
    ['pression perdue : redémarrer, puis 5 − DR Rounds', 75, [REDEMARRER, REDEMARRER], 1 + 4, 5 * 0.75],
    ['feu éteint : d10 Rounds sans Test, redémarrer', 85, [REDEMARRER], 6 + 4, 10 * 0.75],
    ['réservoir rompu : le charbon et 20 + d10 minutes, réparer, redémarrer', 93, [REPARER, REDEMARRER], 26 + 6 + 1 + 4, 37 * 0.75],
  ]],
])('en voyage (%s), la même panne lit la table de sa voie et retarde le jour jusqu’au redémarrage', (voie, rangees) => {
  it.each(rangees)('%s', (_nom, de, attendus, minutes, perdues) => {
    ouvrir(VAPEUR_SEULE, []);
    partir(voie);
    eprouver(voie);
    const { etapes, arret } = jouerLaPanne(des(de, { metier: attendus.filter(([t]) => t === 'metier').length === 2 && attendus[0] === REDEMARRER ? [98] : [] }));
    expect(tests(etapes)).toEqual(attendus);
    expect(etats()).toEqual([]);
    expect([arret?.minutes, arret?.perdues]).toEqual([expect.closeTo(minutes * ROUND), expect.closeTo(perdues * ROUND)]);
  });
});

it.each([
  ['un double raté de la personne au moteur', 'metier', 99, '4e', true],
  ['un double raté du capitaine', 'commandement', 99, '4e', false],
  ['un échec à −5 DR sans double, en 4e', 'metier', 80, '4e', false],
  ['le même échec, Stupéfiant en 5e', 'metier', 80, '5e', true],
] as const)('%s : %s à %i, au cœur %s, la panne se tire : %s (MDG 12 l.315 ; LDB 12 l.102 ; CRB 024 l.97-108)', (_nom, competence, de, coeur, tiree) => {
  ouvrir(VAPEUR_SEULE, []);
  banc.recomposer(composer(livreDe(CAT), { coeur, regles: {} }));
  set({ party: get().party.map((h) => ({ ...h, characteristics: { ...h.characteristics, intelligence: 0 } })) });
  partir('mer');
  jour('mer');
  avanceJusquAuGenre(get, EPREUVE.mer, (st) => (st.table || st.de ? 60 : 1));
  avanceEtapeCascade(get, (_st, rangee) => (rangee?.teste?.skill?.id === competence ? de : 1));
  expect(courante()?.kind === 'critiqueDeNavire').toBe(tiree);
});

describe('le jour garde la trace de la panne (MDG 12 l.315-351 ; MSRC 12 l.255-265)', () => {
  const finirLeJour = () => { for (let i = 0; i < 80 && get().pendingCascade && !get().pendingRest; i++) avanceEtapeCascade(get, (st) => (st.table || st.de ? 60 : 1)); };

  it('en mer, les milles perdus et les minutes d’arrêt passent au relevé du jour clos, et le lendemain repart sans eux', () => {
    ouvrir(VAPEUR_SEULE, []);
    partir('mer');
    eprouver('mer');
    const { milesToday: milles = 0 } = get().travelPlan!.sea!;
    const { arret } = jouerLaPanne(des(93, { duree: 10, metier: Array.from({ length: 15 }, () => 98) }));
    finirLeJour();
    const { kmDone, log, arretDuJour } = get().travelPlan!;
    const attendus = Math.round(milles * (1 - arret!.perdues / 1440));
    expect(attendus).toBeLessThan(milles);
    expect([kmDone, log?.[0].sea?.panne, arretDuJour]).toEqual([attendus, { minutes: Math.round(arret!.minutes), perdus: milles - attendus }, undefined]);
  });

  it('au fleuve, les heures arrêtées manquent aux kilomètres du jour', () => {
    const km = (...conditions: ConditionInstance[]) => {
      ouvrir(VAPEUR_SEULE, []);
      partir('fleuve');
      porter(...conditions);
      jour('fleuve');
      const { arret } = jouerLaPanne(des(93, { metier: Array.from({ length: 15 }, () => 98) }));
      finirLeJour();
      return { km: get().travelPlan!.kmDone, arret, panne: get().travelPlan!.log?.[0].river?.panne };
    };
    const entiere = km();
    const arretee = km({ id: 'moteur-a-reparer-fluvial', value: 1 });
    expect(entiere.arret).toBeUndefined();
    expect(arretee.arret!.minutes).toBeGreaterThan(15 * ROUND);
    expect(arretee.km).toBe(Math.round(entiere.km * (1 - arretee.arret!.perdues / 600)));
    expect([entiere.panne, arretee.panne]).toEqual([undefined, { minutes: Math.round(arretee.arret!.minutes), perdus: entiere.km - arretee.km }]);
  });

  it('au dernier Test permis du jour, le navire reste arrêté jusqu’au soir (maison, `voyage-tests-contre-un-etat-par-jour`)', () => {
    ouvrir(VAPEUR_SEULE, []);
    banc.recomposer(composer(livreDe(CAT), { regles: { 'voyage-tests-contre-un-etat-par-jour': 3 } }));
    partir('mer');
    eprouver('mer');
    const { etapes, arret } = jouerLaPanne(des(65, { metier: [98, 98, 98] }));
    expect([tests(etapes), etats(), arret?.perdues]).toEqual([[REDEMARRER, REDEMARRER, REDEMARRER], ['pression-perdue'], 1440]);
  });

  it('personne ne sait le relancer : le jour entier est perdu (LDB 09 l.30)', () => {
    ouvrir(VAPEUR_SEULE, []);
    partir('mer');
    eprouver('mer');
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((c) => c.id !== 'metier') })) });
    const { etapes, arret } = jouerLaPanne(des(65));
    expect([tests(etapes), etats(), arret?.perdues]).toEqual([[], ['pression-perdue'], 1440]);
    expect(journalDepuis(get(), 0).flatMap((e) => (e.sorte === 'refus' ? [e.raison] : []))).toEqual([{ motif: 'recuperationNonTentable', etat: refLabel('etats', { id: 'pression-perdue' }, undefined, CAT) }]);
  });
});

it('sous ordres, le pilote rend la main au Test de qui sert le moteur, puis le jour se clôt une fois (MDG 12 l.328-330)', () => {
  ouvrir(VAPEUR_SEULE, []);
  partir('mer', 'commande');
  const halte = vi.fn();
  const relever = banc.subscribe((s, avant) => { if (s.pendingRest && !avant.pendingRest) halte(); });
  set({ party: get().party.map((h) => ({ ...h, characteristics: { ...h.characteristics, intelligence: 10 } })) });
  // 55 : le double raté de la Progression, puis la fuite de vapeur.
  lesDesA(5, 55, () => runSeaDay(get, set));
  expect([courante()?.kind, courante()?.participants?.map((p) => [p.id, p.result ?? null]), halte.mock.calls.length]).toEqual(['testDeclencheEnBande', [[INGENIEUR, null]], 0]);
  avanceEtapeCascade(get, () => 1);
  relever();
  expect(halte).toHaveBeenCalledTimes(1);
});

describe('la fuite brûle la personne au moteur, l’explosion tout le compartiment (MDG 12 l.328-330, l.349-351 ; MSRC 12 l.261, l.265)', () => {
  const blessures = () => Object.fromEntries(get().party.map((h) => [h.id, h.wounds.current]));
  /** Les Blessures que la rangée `critique` coûte à chaque héros, les Tests ratés. */
  const subir = (voie: Voie, critique: number, rangee = 9) => {
    partir(voie);
    const avant = blessures();
    subirLesCritiques(banc, { coqueId: coque().id, file: [{ id: 'moteur' }] }, { critique, rangee });
    for (let i = 0; i < 10 && courante()?.kind.startsWith('testDeclenche') || courante()?.kind === 'operationsDe'; i++) avanceEtapeCascade(get, (st) => (st.de ? rangee : 98));
    jouerLaFile(get, { critique: 1 });
    const apres = blessures();
    return tableTotale(Object.keys(avant), (id) => avant[id] - apres[id]);
  };

  it('qui tient la station des machines est brûlé, meilleur ingénieur ou pas ; nul ne la tient, le meilleur ingénieur l’est', () => {
    ouvrir();
    get().affecterALaStation(APPRENTI as never, 'machines' as never);
    const tenue = subir('mer', 50);
    ouvrir();
    const vacante = subir('mer', 50);
    expect(Object.entries(tenue).filter(([, n]) => n).map(([id]) => id)).toEqual([APPRENTI]);
    expect(Object.entries(vacante).filter(([, n]) => n).map(([id]) => id)).toEqual([INGENIEUR]);
  });

  it('1d10 − 5 : des Dégâts en mer, que l’Endurance réduit ; des Blessures au fleuve', () => {
    ouvrir();
    const enMer = subir('mer', 50)[INGENIEUR];
    ouvrir();
    expect([enMer, subir('fleuve', 50)[INGENIEUR]]).toEqual([1, 4]);
  });

  it('gardée par un Martyr, la personne au moteur est épargnée : son prêtre prend les Dégâts (LDB 43 l.107)', () => {
    ouvrir();
    const PRETRE = HEROS[0].id;
    set({ party: get().party.map((h) => (h.id === PRETRE ? { ...h, characteristics: { ...h.characteristics, endurance: 10 } } : h)) });
    const pretre = garanti(get().party.find((h) => h.id === PRETRE), PRETRE, 'prêtre');
    const catalogue = get().catalogue;
    applyOps(garanti(get().party.find((h) => h.id === INGENIEUR), INGENIEUR, 'ingénieur'), [{ op: 'martyr', ajoutAuBE: 0 }], { idNeuf: idsDeTest, caster: pretre, auteurId: PRETRE, defaultDurationRounds: 3, catalogue, now: get().gameTime });
    const pertes = subir('mer', 50);
    expect([pertes[INGENIEUR], pertes[PRETRE] > 0]).toEqual([0, true]);
  });

  it.each([['mer', ['moteur', 'coque']], ['fleuve', ['moteur', 'coque', 'superstructure']]] as const)('%s : elle détruit le moteur et porte un Critique à %j', (voie, touchees) => {
    ouvrir();
    const pertes = subir(voie, 99);
    expect(Object.values(pertes).every((n) => n > 0)).toBe(true);
    expect([get().vessel!.upgrades ?? [], coque().upgrades ?? []]).toEqual([[], []]);
    expect(get().journal.flatMap((e) => (e.sorte === 'critiqueDeNavire' ? [e.critique.localisation] : []))).toEqual(touchees);
  });

  it('l’explosion : la Blessure critique de la personne se joue avant le Critique de la coque', () => {
    ouvrir();
    set({ party: get().party.map((h) => (h.id === INGENIEUR ? { ...h, wounds: { ...h.wounds, current: 1 } } : h)) });
    partir('mer');
    subirLesCritiques(banc, { coqueId: coque().id, file: [{ id: 'moteur' }] }, { critique: 99, rangee: 9 });
    const joues: [string, string | undefined][] = [];
    for (let i = 0; i < 20 && courante() && !joues.some(([genre]) => genre === 'critiqueDeNavire'); i++) { joues.push([courante()!.kind, courante()!.actorId]); avanceEtapeCascade(get, (st) => (st.de ? 9 : 98)); }
    expect(joues.pop()).toEqual(['critiqueDeNavire', undefined]);
    expect(joues).toContainEqual(['critique', INGENIEUR]);
    expect(new Set(joues.map(([, id]) => id))).toEqual(new Set([INGENIEUR]));
  });

  it('le moteur détruit se rachète au chantier', () => {
    ouvrir();
    subir('mer', 99);
    set({ travelPlan: null, pendingCascade: null, party: get().party.map((h) => withBourseMoney(h, { gold: 1000, silver: 0, brass: 0 }, idsDeTest)), vessel: { ...get().vessel!, escale: lieuDeTest('A') as never } });
    get().installerLAmelioration(VAPEUR as never, 1);
    avanceEtapeCascade(get, () => 1);
    expect(get().vessel!.upgrades?.map(({ id }) => id)).toEqual([VAPEUR]);
  });
});

describe('un Critique à la Coque ébranle le moteur (MDG 12 l.315 ; MSRC 12 l.255)', () => {
  const localisations = (localisation: string, critique = 1) => {
    set({ pendingCascade: null });
    const depuis = get().journal.length;
    subirLesCritiques(banc, { coqueId: coque().id, file: [{ id: localisation }] }, { critique, rangee: 1 });
    return get().journal.slice(depuis).flatMap((e) => (e.sorte === 'critiqueDeNavire' ? [e.critique.localisation] : []));
  };

  it('une panne par Critique à la Coque, aucune par un autre, aucune une fois le moteur détruit', () => {
    ouvrir();
    partir('mer');
    expect([localisations('coque', 10), localisations('greement'), localisations('moteur', 99), localisations('coque', 10)])
      .toEqual([['coque', 'moteur'], ['greement'], ['moteur', 'coque'], ['coque']]);
  });
});

describe('en combat, la panne se tire au Test qui mène le navire et l’équipage la lève par ses Actions (MDG 12 l.315-351)', () => {
  /** Le tour de la coque, tout l'équipage neuf. */
  const tour = () => donnerUnTourNeuf(banc, COQUE, { crewActed: {} });
  const combattre = () => { get().lancerLeCombat('enc'); lancerLeRoundDu(banc); banc.abandonner(); tour(); };
  /** La Manœuvre jouée au dé `de` : les cases franchies, et le refus dit. */
  const manoeuvrer = (de: number, crans = 0) => {
    const avant = coque().pos!;
    const { refus } = ditParLeGeste(banc, () => { manoeuvrerParLeBarreur(get, set, COQUE, crans); avanceEtapeCascade(get, () => de); });
    return { cases: chebyshev(avant, coque().pos!), refus };
  };
  const perdreLaPression = () => { manoeuvrer(99); jouerLaFile(get, { critique: 65 }); tour(); };

  it('pression perdue, un marin redémarre, la pression revient en 5 − DR Rounds et le navire repart', () => {
    ouvrir(VAPEUR_SEULE, []);
    combattre();
    perdreLaPression();
    expect(etats()).toEqual(['pression-perdue']);
    expect(manoeuvrer(1).cases).toBe(0);
    tour();
    get().seRemettre(INGENIEUR as never, 'pression-perdue' as never, COQUE as never);
    avanceEtapeCascade(get, () => 60);
    expect([etats(), get().battle!.crewActed]).toEqual([['pression-qui-remonte'], { [COQUE]: [INGENIEUR] }]);
    for (let reste = 4; reste > 0; reste--) {
      expect(coque().conditions).toEqual([expect.objectContaining({ id: 'pression-qui-remonte', roundsLeft: reste })]);
      franchirLeRound(banc, [COQUE]);
      lancerLeRoundDu(banc);
      banc.abandonner();
    }
    expect(etats()).toEqual([]);
    tour();
    expect(manoeuvrer(1).cases).toBeGreaterThan(0);
  });

  it('une voile prend le relais du moteur arrêté', () => {
    ouvrir();
    combattre();
    perdreLaPression();
    expect(etats()).toEqual(['pression-perdue']);
    expect(manoeuvrer(1).cases).toBeGreaterThan(0);
  });

  it('au fleuve, sans autre propulsion, le bateau dérive et le virage est refusé', () => {
    ouvrir(VAPEUR_SEULE, []);
    partir('fleuve');
    combattre();
    perdreLaPression();
    expect(etats()).toEqual(['pression-perdue']);
    expect(manoeuvrer(1, 2).refus).toEqual({ motif: 'virageSansPropulsion' });
  });

  it('un Critique à la Coque du combat y tire aussi la panne', () => {
    ouvrir(VAPEUR_SEULE, []);
    combattre();
    subirLesCritiques(banc, { coqueId: COQUE, file: [{ id: 'coque' }] }, { critique: 65, rangee: 1 });
    expect(etats()).toContain('pression-perdue');
  });
});

it('un moteur d’un autre livre joue sa table et sa Compétence', () => {
  ouvrir(GALERE, []);
  set({ party: get().party.map((h) => ({ ...h, skills: [...h.skills.filter((c) => c.id !== 'athletisme'), { id: 'athletisme', characteristic: 'agilite' as const, advances: 20 }] })) });
  partir('mer');
  jour('mer');
  avanceJusquAuGenre(get, EPREUVE.mer, (st) => (st.table || st.de ? 60 : 1));
  avanceEtapeCascade(get, (_st, rangee) => (rangee?.teste?.skill?.id === 'athletisme' ? 99 : 1));
  const { etapes, arret } = jouerLaPanne(() => 1);
  expect([etapes[0].table?.tableId, tests(etapes), etats(), arret?.perdues]).toEqual([`critique-de-coque-${TOURNIQUET}`, [['charme', 'intermediaire']], [], expect.closeTo(ROUND)]);
});

it('la sauvegarde relit la panne au milieu de sa chaîne, qui se joue de même', () => {
  const jouer = (relire: boolean) => {
    ouvrir(VAPEUR_SEULE, []);
    partir('mer');
    eprouver('mer');
    const poser = des(93);
    for (let i = 0; i < 80 && !etats().includes('moteur-a-reparer'); i++) avanceEtapeCascade(get, poser);
    if (relire) {
      const save = sauverLeBanc(banc);
      set({ travelPlan: null, pendingCascade: null });
      chargerSurLeBanc(banc, save);
      banc.recomposer(CAT);
    }
    const { arret } = jouerLaPanne(poser);
    return { etats: etats(), minutes: arret?.minutes, heure: get().gameTime };
  };
  expect(jouer(true)).toEqual(jouer(false));
});

it('un navire sans moteur ne tire aucun dé de plus : son jour est celui d’un catalogue sans localisation de moteur', () => {
  const base = livreDe(CAT);
  const sansMoteur = catalogueDeTest({
    ...base,
    'localisations-de-coque.json': base['localisations-de-coque.json']!.map(({ ebranleLeMoteur: _e, ...l }) => l),
    'critiques-de-coque.json': base['critiques-de-coque.json']!.filter((d) => d.localisation.id !== 'moteur'),
  } as never);
  const journal = (cat: typeof CAT) => {
    ouvrir(NEF, []);
    banc.recomposer(cat);
    partir('mer');
    subirLesCritiques(banc, { coqueId: coque().id, file: [{ id: 'coque' }] });
    jour('mer');
    for (let i = 0; i < 80 && get().pendingCascade && !get().pendingRest; i++) avanceEtapeCascade(get);
    return [get().journal, get().travelPlan?.kmDone];
  };
  expect(journal(CAT)).toEqual(journal(sansMoteur));
});

it('le moteur n’est pas un lieu qu’une attaque vise (EDOC 07 l.314)', () => {
  ouvrir(VAPEUR_SEULE, []);
  partir('fleuve');
  const lieux = lieuxVisables(coque(), CAT).map(({ emplacement }) => emplacement);
  expect(lieux).toContain('coque');
  expect(lieux).not.toContain('moteur');
});

