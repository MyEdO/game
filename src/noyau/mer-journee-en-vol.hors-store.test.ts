/** La journée de mer suspendue sur une bande ou une décision, puis reprise. */
import { rangeeDeVoyage } from '../engine/travelTables';
import { sansReperage } from '../engine/seaPerils.testkit';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach, vi, onTestFinished } from 'vitest';
import { creatures, type CreatureData } from '../data';
import { setDataset } from '../data/overrides';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { runSeaDay } from './voyageEnMer/journee';
import type { SeaVoyageState } from './voyageEnMer/etat';
import { patchSea } from './voyageEnMer/journal';
import { poseDuCritiqueDeNavire } from './critiqueDeNavire.testkit';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { setDesFixes } from '../engine/fixedDie';
import { seedBattleRng, battleRng } from './battleRng';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import { avecRencontres } from './monde/encounterAuthoring';
import { emptyScene, type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { type CascadeStep, WORLD_STEP_OWNER } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { runCascadeImmediate, startCascade } from './cascade';
import { duskMinute, minutesUntilNext } from '../engine/clock';
import { avanceEtapeCascade, avanceJusquAuGenre, draineEtapes, type PoseDe, type ChoisitCle, jouerLInitiative } from './cascade.testkit';
import { buildBand } from './rollSeam';
import { entreeDeJalon } from '../engine/journal';
import { t } from '../i18n';
import { checkBattleOver } from './combat/finDeCombat';
import { scoreDHumeur } from '../engine/seaVoyage';
import { modalOwnerOf } from './modalArbiter';
import { contractDisease } from '../engine/disease';
import { applierQuiOuvre, avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import {
  freshState,
  get,
  set,
  banc,
  stepCascade,
  estLaMeteo,
  reperesDe,
  estMancheEnMer,
  poserLesEvenementsDeBord,
  poserLeBancDeMer,
} from '../voyageEnMer.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

poserLeBancDeMer();

/** Les dés de seuil des périls d'auteur au journal, ou du seul `libelle`. */
const desDuPeril = (libelle?: string): number => get().journal
  .filter((l) => l.sorte === 'jet' && l.contexte?.id === 'seuil' && 'libelle' in l.camp.sujet && (libelle === undefined || l.camp.sujet.libelle === libelle)).length;

function sceneDuKraken(): Scene {
  const s = emptyScene('scene-test', 10, 10); s.id = 'kraken'; s.label = 'Mer';
  return avecRencontres(s, [{
    id: 'enc-kraken',
    enemies: [{ statblock: { type: 'statblock', label: 'Kraken', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
  }]);
}

const combatPeril: WorldMap = {
  ...carteDeMer,
  routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Kraken', chance: 100, effects: [{ type: 'transition', scene: { id: 'kraken' } }] }] }],
};

/**
 * Journée sous ordres PARQUÉE sur un choix sans défaut (`cascade.runCascadeImmediate`, #1595) : la
 * décision prise, le jour clos garde les bandes que le pilote a résolues sous `rowSurface`.
 */
describe('journée commandée parquée sur une décision : le jour clos garde le compte rendu des bandes de la reprise', () => {
  beforeEach(freshState);
  beforeEach(() => { avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'progression-choix-test': () => {} } }); });

  it('la bande résolue à la reprise arrive au PV de la halte', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'commande' })! });
    const h = get().party[0];
    const bande = buildBand(get, { stake: { authored: 'Le Test.' }, id: 'bande-pv', kind: 'equipage-orientation', label: fixtureText('Orientation'), difficulty: 'intermediaire', porteurs: [{ actor: h, ligne: { test: { skill: { id: 'orientation' }, characteristic: 'intelligence' } } }] })!;
    const decision: CascadeStep = { id: 'decision', kind: cleDeFixture('progression-choix-test'), label: fixtureText('Décision'), options: [{ key: 'a', label: fixtureText('A') }, { key: 'b', label: fixtureText('B') }] };
    expect(runCascadeImmediate(get, set, [decision, bande], { title: fixtureText('Jour'), purpose: 'travelDay', rowSurface: 'pv' })).toBeUndefined();

    get().jetRegler('cascade', 'choix', 'a', 'decision');
    get().jetValider('cascade');
    for (let i = 0; i < 30 && get().pendingCascade && !get().pendingRest; i++) stepCascade();
    const entrees = get().travelPlan?.log?.slice(-1)[0]?.entries ?? [];
    expect(entrees.length, 'la bande résolue à la reprise n’est pas au PV du jour').toBeGreaterThan(0);
  });
});

describe('Une journée de mer en vol ne se relance pas, la bande d’équipage reste dans sa séquence hôte (#4006)', () => {
  beforeEach(freshState);

  /** Les séquences `travelDay` vivantes, slot et pile confondus (`pendingCascade`/`suspendedCascades`). */
  const journeesVivantes = () => [get().pendingCascade, ...get().suspendedCascades].filter((c) => c?.purpose === 'travelDay');
  /** Une étape de la cascade, puis les reprises différées du banc (patron des sondes du jour). */
  const unPas = (poser?: PoseDe, choisir?: ChoisitCle) => { avanceEtapeCascade(get, poser, choisir); banc.reprendreTout(); };
  const affalerRate: PoseDe = (etape) => (etape.kind === 'testDEquipage' ? 99 : undefined);

  it('le péril d’auteur dont l’effet ouvre un Test parque le jour : sa clôture le reprend UNE fois, `daysAtSea` +1', () => {
    const perilMap: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Froid mordant', chance: 100, effects: [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }] }] }],
    };
    set({ worldMap: perilMap } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), perilMap.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    const jour = get().pendingCascade!;
    expect(jour.purpose, 'prémisse : le jour tient le slot').toBe('travelDay');
    for (let i = 0; i < 10 && get().pendingCascade?.purpose !== 'test'; i++) unPas();
    expect(get().pendingCascade?.purpose, 'prémisse : l’effet du péril ouvre sa séquence `test`').toBe('test');
    expect(get().suspendedCascades.map((c) => c.purpose), 'prémisse : le jour attend en pile').toEqual(['travelDay']);
    const curseurParque = get().suspendedCascades[0]!.cursor;
    expect(curseurParque, 'prémisse : le jour est parqué après son étape de péril').toBeGreaterThan(0);
    for (let i = 0; i < 10 && get().pendingCascade?.purpose === 'test'; i++) unPas();
    expect(journeesVivantes(), 'une seule journée vivante à la clôture du Test').toHaveLength(1);
    const repris = get().pendingCascade!;
    expect(repris.cursor).toBeGreaterThanOrEqual(curseurParque);
    expect(repris.participants.filter((st) => st.kind === 'perilDeScene' && st.committed), 'le péril déjà validé n’est pas rejoué').toHaveLength(1);
    expect(repris.participants.filter((st) => st.kind === 'merProgressionChoix' && st.options), 'un seul choix de Progression').toHaveLength(1);
    expect(get().suspendedCascades).toEqual([]);
    for (let i = 0; i < 40 && get().pendingCascade && !get().pendingRest; i++) {
      unPas();
      expect(journeesVivantes().length).toBeLessThanOrEqual(1);
    }
    expect(get().pendingRest, 'le jour se dénoue sur la halte').toBeTruthy();
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
  });

  it('Ouragan nommé d’avance : la bande du coup à l’équipage (MDG 70 l.109) se joue dans le Test de l’événement, ouvert sous le jour en vol, que la pile rend ensuite à sa Progression', () => {
    seedBattleRng(1);
    setDesFixes(true);
    // Un héros reste debout après l'Ouragan : le groupe demeure viable jusqu'à la halte. LDB 18 l.15
    set({ party: get().party.map((h, i) => ({ ...h, ...(i === 0 ? { wounds: blessuresDeBase(200) } : {}), station: 'greement', skills: (h.skills ?? []).filter((s) => s.id !== 'voile') })) } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'ouragan' } } } as never);
    runSeaDay(get, set);
    expect(get().pendingCascade?.purpose, 'prémisse : le Test d’équipage de l’Ouragan tient le slot').toBe('test');
    expect(get().suspendedCascades.map((c) => c.purpose), 'le jour en vol attend sous le Test').toEqual(['travelDay']);
    const curseurParque = get().suspendedCascades[0]!.cursor;
    const estBande = (x: CascadeStep) => x.kind === 'testDeclencheEnBande';
    const coupAuGreement = poseDuCritiqueDeNavire({ critique: 10 });
    const bandeVivante = () => [get().pendingCascade, ...get().suspendedCascades].some((c) => c?.participants.some(estBande));
    let bandeVue = false;
    let bandeDansLeTest = false;
    for (let i = 0; i < 20 && get().pendingCascade?.purpose === 'test'; i++) {
      expect(journeesVivantes(), 'une seule journée, en pile, pendant le Test de l’événement').toHaveLength(1);
      if (bandeVivante()) bandeVue = true;
      if (get().pendingCascade!.participants.some(estBande)) bandeDansLeTest = true;
      unPas((etape) => coupAuGreement(etape) ?? affalerRate(etape));
    }
    if (bandeVivante()) bandeVue = true;
    expect(bandeVue, 'prémisse : Affaler raté, le tirage des Critiques porte un coup à l’équipage, sa bande existe').toBe(true);
    expect(bandeDansLeTest, 'la bande rejoint la séquence du Test').toBe(true);
    for (const jour of journeesVivantes()) {
      expect(jour!.cursor, 'le jour reprend après l’événement déjà joué').toBeGreaterThanOrEqual(curseurParque);
      expect(jour!.participants.some(estBande), 'la bande ne passe pas dans le jour').toBe(false);
    }
    for (let i = 0; i < 40 && get().pendingCascade && !get().pendingRest; i++) unPas();
    expect(get().pendingRest).toBeTruthy();
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
    expect(get().travelPlan!.log!.flatMap((j) => j.events ?? []).filter((e) => e.title === rangeeDeVoyage('bord', 'ouragan', get().catalogue)!.label)).toHaveLength(1);
  });

  /* Le pilote du jour (`jouerLaJournee`) joue d'office l'étape de table de l'événement de bord : ce que son
   * applier ouvre suspend le jour, dont la clôture le reprend une fois. */
  const CADENCES = ['jourParJour', 'commande'] as const;
  /** Le montage des sondes du juge (#4006) : le gréement sans Voile, l'Humeur de Manann à −60, l'événement de bord
   *  dû ce jour. `sea` surcharge l'état de traversée (un événement nommé d'avance). */
  const monterLeJour = (graine: number, cadence: (typeof CADENCES)[number], sea: Partial<SeaVoyageState> = {}, daysToEvent = 1) => {
    freshState();
    set({
      // Aucun coup de l'événement n'est mortel : la fenêtre du Destin tiendrait le jour. LDB 18 l.15
      party: get().party.map((h) => ({ ...h, wounds: blessuresDeBase(200), station: 'greement', skills: (h.skills ?? []).filter((s) => s.id !== 'voile') })),
      vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: -60 } } },
    } as never);
    seedBattleRng(graine);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
    set({ vessel: { ...get().vessel!, daysToEvent }, travelPlan: { ...plan, sea: { ...plan.sea!, ...sea } } });
  };
  const jourDuMontage = (graine: number, cadence: (typeof CADENCES)[number], sea: Partial<SeaVoyageState> = {}) => {
    monterLeJour(graine, cadence, sea);
    runSeaDay(get, set);
  };
  /** Le jour du montage dont la table tire l'événement `id` : son dé tombe, à la face qui le désigne sous l'Humeur de Manann. */
  const jourOuLaTableTire = (id: string, cadence: (typeof CADENCES)[number], graine = 1) => {
    monterLeJour(graine, cadence);
    const face = garanti(rangeeDeVoyage('bord', id, get().catalogue)!.max, id, 'borne haute de la rangée') - scoreDHumeur(get().vessel!.jauges, get().catalogue);
    const rng = battleRng();
    const tirer = rng.int.bind(rng);
    const des = vi.spyOn(rng, 'int').mockImplementationOnce((min, max) => { tirer(min, max); return face; });
    try {
      runSeaDay(get, set);
    } finally {
      des.mockRestore();
    }
  };
  /** L'événement de bord du jour est-il raconté (`travelPlan.evenements`, versé au procès-verbal à la clôture) ? */
  const evenementRaconte = (id: string) => [...(get().travelPlan!.evenements ?? []), ...(get().travelPlan!.log ?? []).flatMap((j) => j.events ?? [])]
    .some((e) => e.title === rangeeDeVoyage('bord', id, get().catalogue)!.label);
  /** Une séquence vivante, slot ou pile, porte-t-elle une étape de ce `kind` à son curseur ? */
  const ouverte = (kind: string) => [get().pendingCascade, ...get().suspendedCascades].some((c) => c?.participants[c.cursor]?.kind === kind);
  const etapeAuSlot = () => get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind;
  const pile = () => get().suspendedCascades.map((c) => c.purpose);
  /** Les ouvertures de Poursuite au journal. */
  const ouverturesDePoursuite = () => get().journal.filter((e) => e.sorte === 'jalon' && e.jalon.flux === 'poursuite' && e.jalon.moment === 'ouverture').length;
  /** Joue la cascade jusqu'au slot libre ; rend la suite des `purpose` tenus au slot, sans répétition, et les
   *  `kind` des étapes jouées à la fenêtre. */
  const jusquAuSlotLibre = (poser?: PoseDe, choisir?: ChoisitCle) => {
    const vues: string[] = [];
    const etapes: string[] = [];
    for (let i = 0; i < 80 && get().pendingCascade; i++) {
      const p = get().pendingCascade!.purpose;
      if (vues[vues.length - 1] !== p) vues.push(p);
      expect(journeesVivantes().length, 'jamais deux journées vivantes').toBeLessThanOrEqual(1);
      etapes.push(etapeAuSlot() ?? '');
      unPas(poser, choisir);
    }
    expect(get().pendingCascade, 'la cascade se draine').toBeNull();
    return { vues, etapes };
  };
  /** Le navire au rythme forcé, réussi : il sème son Poursuivant, qui ne l'aborde pas. */
  const semerLePoursuivant = () => patchSea(get, set, { paceToday: 'reussite', forcePace: 12 });
  /** Une journée comptée, une seule, dénouée sur la halte. */
  const uneJourneeComptee = (cas: string) => {
    expect(get().travelPlan!.sea!.daysAtSea, `une journée comptée (${cas})`).toBe(1);
    expect(get().travelPlan!.log, `le jour se dénoue une fois (${cas})`).toHaveLength(1);
    expect(get().pendingRest, `la halte du soir (${cas})`).toBeTruthy();
  };
  /** Le jour qu'un péril a mené hors de sa scène : ni journée comptée, ni entretien, ni halte ; la reprise du voyage le finit,
   *  sans rejouer son péril. MyEdO/game#6189 */
  const jourSuspenduPuisFini = (cas: string) => {
    expect([get().travelPlan!.interrupted, get().travelPlan!.sea!.daysAtSea, get().travelPlan!.log, get().pendingRest, get().pendingCascade, pile()], `le jour attend, rien ne s’ouvre dans la scène d’arrivée (${cas})`)
      .toEqual([true, 0, undefined, null, null, []]);
    const perils = desDuPeril();
    set({ travelRecap: null, ...(get().battle ? { battle: null } : {}) } as never);
    get().reprendreLeVoyage();
    jusquAuSlotLibre();
    expect(desDuPeril(), `aucun péril rejoué (${cas})`).toBe(perils);
    uneJourneeComptee(cas);
  };
  /** Joue la séquence `test` de l'événement tant qu'elle tient le slot : pendant ce temps, le jour attend en pile
   *  derrière son étape d'événement, sans Progression jouée, sans journée comptée ni halte ouverte. */
  const jouerLEvenement = (cas: string, poser?: PoseDe, choisir?: ChoisitCle) => {
    for (let i = 0; i < 40 && get().pendingCascade?.purpose === 'test'; i++) {
      const [jour] = journeesVivantes();
      expect(jour?.cursor, `le jour attend derrière son étape d’événement (${cas})`).toBe(1);
      expect(jour!.participants.some((x) => x.kind === 'equipage-progression' && x.committed), `aucune Progression jouée sous l’événement (${cas})`).toBe(false);
      expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous l’événement (${cas})`).toBe(0);
      expect(get().pendingRest, `aucune halte sous l’événement (${cas})`).toBeNull();
      unPas(poser, choisir);
    }
  };

  it('Ouragan NATUREL : les avaries déterminent la Progression après le Test d’équipage', () => {
    for (const cadence of CADENCES) for (const d10 of [2, 7]) {
      const cas = `${cadence}, Gréement ${d10}`;
      jourOuLaTableTire('ouragan', cadence);
      expect(evenementRaconte('ouragan'), `prémisse (${cas}) : la table du jour tire l’Ouragan`).toBe(true);
      expect(ouverte('testDEquipage'), `prémisse (${cas}) : l’applier de la table ouvre le Test d’équipage`).toBe(true);
      expect(etapeAuSlot(), `le Test d’équipage tient le slot (${cas})`).toBe('testDEquipage');
      expect(pile(), `le jour attend sous le Test (${cas})`).toEqual(['travelDay']);
      const rng = battleRng();
      const tirer = rng.int.bind(rng);
      const deDuGreement = vi.spyOn(rng, 'int').mockImplementation((min, max) => {
        if (min === 1 && max === 10) return d10;
        if (min === 1 && max === 100) return 1;
        return tirer(min, max);
      });
      try {
        jouerLEvenement(cas, affalerRate);
      } finally {
        deDuGreement.mockRestore();
      }
      jusquAuSlotLibre((etape) => (etape.kind === 'equipage-progression' || etape.kind === 'equipage-orientation' ? 1 : undefined));
      uneJourneeComptee(cas);
      const recap = get().travelPlan!.log![0];
      expect(recap.sea!.progression, cas).toEqual(d10 === 7 ? { cause: 'avaries' } : { cause: 'test' });
      expect(recap.kmTo > recap.kmFrom, cas).toBe(d10 === 2);
    }
  });

  /** Ce que l'équipage de PJ devient au Test de l'événement du jour, avant sa Progression. */
  const CHUTES = {
    'tous sauf un à 0 Blessure, À terre': (h: Combatant, i: number) => (i > 0 ? { ...h, wounds: { ...h.wounds, current: 0 } } : h),
    'un seul à 0 Blessure, les autres debout': (h: Combatant, i: number) => (i === 0 ? { ...h, wounds: { ...h.wounds, current: 0 } } : h),
  } as const;
  it('Ouragan NATUREL où l’équipage de PJ tombe à 0 Blessure, À terre, sans être hors de combat : il tient ses rôles, joue la Progression du jour, et l’Orientation suit (MDG 72 l.34, MDG 61 l.30, LDB 18 l.15)', () => {
    for (const cadence of CADENCES) for (const [chute, tomber] of Object.entries(CHUTES)) {
      const cas = `${cadence}, ${chute}`;
      jourOuLaTableTire('ouragan', cadence);
      expect(evenementRaconte('ouragan'), `prémisse (${cas}) : la table du jour tire l’Ouragan`).toBe(true);
      let tombe = false;
      const chuteAuTest: PoseDe = (etape) => {
        if (etape.kind !== 'testDEquipage') return undefined;
        if (!tombe) { set({ party: get().party.map(tomber) } as never); tombe = true; }
        return 99;
      };
      const rng = battleRng();
      const tirer = rng.int.bind(rng);
      const deDuGreement = vi.spyOn(rng, 'int').mockImplementation((min, max) => {
        if (min === 1 && max === 10) return 2; // Gréement 2 : le navire reste mobile
        if (min === 1 && max === 100) return 1;
        return tirer(min, max);
      });
      try {
        jouerLEvenement(cas, chuteAuTest);
      } finally {
        deDuGreement.mockRestore();
      }
      expect(tombe, `prémisse (${cas}) : l’équipage tombe au Test de l’événement`).toBe(true);
      const { etapes } = jusquAuSlotLibre((etape) => (etape.kind === 'equipage-progression' || etape.kind === 'equipage-orientation' ? 1 : undefined));
      uneJourneeComptee(cas);
      const recap = get().travelPlan!.log![0];
      const testDeProgression = String(entreeDe('crewTestTypes', 'progression', get().catalogue)!.label);
      expect(etapes.includes('equipage-progression') || recap.lines.some(({ entree: e }) => e.sorte === 'testDEquipage' && e.libelle === testDeProgression), `l’équipage joue son Test de Progression (${cas})`).toBe(true);
      expect(recap.sea!.progression, `Progression appliquée (${cas})`).toEqual({ cause: 'test' });
      expect(recap.kmTo, `milles parcourus (${cas})`).toBeGreaterThan(recap.kmFrom);
      expect(etapes.includes('equipage-orientation') || reperesDe(recap.lines.map((l) => l.entree)).length > 0, `l’Orientation suit (${cas})`).toBe(true);
    }
  });

  it('événement de bord NATUREL à nœud `choix` (Vaisseau fantôme) puis à nœud `test` (Ouragan) : la halte s’ouvre après sa clôture, une journée comptée', () => {
    const montages = [{ evenement: 'vaisseau-fantome-litteralement', noeud: 'choixDeFlux' }, { evenement: 'ouragan', noeud: 'testDEquipage' }];
    for (const cadence of CADENCES) for (const { evenement, noeud } of montages) {
      const cas = `${cadence}, ${evenement}`;
      jourOuLaTableTire(evenement, cadence);
      expect(evenementRaconte(evenement), `prémisse (${cas}) : la table du jour tire l’événement`).toBe(true);
      expect(ouverte(noeud), `prémisse (${cas}) : l’applier de la table ouvre son nœud`).toBe(true);
      expect(etapeAuSlot(), `le nœud de l’événement tient le slot (${cas})`).toBe(noeud);
      expect(pile(), `le jour attend sous l’événement (${cas})`).toEqual(['travelDay']);
      jouerLEvenement(cas, affalerRate);
      jusquAuSlotLibre(affalerRate);
      uneJourneeComptee(cas);
    }
  });

  it('sommation NATURELLE (Cogue pirate) « fuir » : la Poursuite ouverte une fois, composée le jour même, une journée comptée', () => {
    const fuir: ChoisitCle = (etape) => (etape.kind === 'merPiratesSommation' ? 'fuir' : undefined);
    for (const cadence of CADENCES) {
      jourOuLaTableTire('cogue-pirate', cadence);
      expect(evenementRaconte('cogue-pirate'), `prémisse (${cadence}) : la table du jour tire la Cogue pirate`).toBe(true);
      expect(ouverte('merPiratesSommation'), `prémisse (${cadence}) : l’applier de la table ouvre la sommation`).toBe(true);
      expect(etapeAuSlot(), `la sommation tient le slot (${cadence})`).toBe('merPiratesSommation');
      expect(pile(), `le jour attend sous la sommation (${cadence})`).toEqual(['travelDay']);
      semerLePoursuivant();
      jouerLEvenement(cadence, undefined, fuir);
      jusquAuSlotLibre(undefined, fuir);
      expect(ouverturesDePoursuite(), `la Poursuite ouverte une fois (${cadence})`).toBe(1);
      expect(get().travelPlan!.log![0]!.lines!.filter((l) => estMancheEnMer(l.entree)), `les manches de la Poursuite se composent dans le jour de la sommation (${cadence})`).not.toHaveLength(0);
      uneJourneeComptee(cadence);
    }
  });

  it('sommation NATURELLE (Cogue pirate) « combattre » : le jour attend sous l’abordage et reprend une fois après la victoire', () => {
    const combattre: ChoisitCle = (etape) => (etape.kind === 'merPiratesSommation' ? 'combattre' : undefined);
    for (const cadence of CADENCES) {
      jourOuLaTableTire('cogue-pirate', cadence);
      expect(ouverte('merPiratesSommation'), `prémisse (${cadence}) : l’applier de la table ouvre la sommation`).toBe(true);
      expect(etapeAuSlot(), `la sommation tient le slot (${cadence})`).toBe('merPiratesSommation');
      unPas(undefined, combattre);
      expect(get().battle, `prémisse (${cadence}) : « combattre » ouvre l’abordage`).toBeTruthy();
      jouerLInitiative(get);
      expect(pile(), `le jour sous l’abordage (${cadence})`).toEqual(['travelDay']);
      const battle = get().battle!;
      for (const c of battle.combatants) if (c.camp === 'ennemis') c.dead = true;
      set({ battle: { ...battle } });
      checkBattleOver(get, set);
      get().fenetreFermer('victoire');
      const { vues } = jusquAuSlotLibre();
      expect(vues.filter((p) => p === 'travelDay').length, `le jour repris au plus une fois au slot (${cadence})`).toBeLessThanOrEqual(1);
      uneJourneeComptee(cadence);
    }
  });

  const lignesDeMeteo = () => get().journal.filter(estLaMeteo).length;
  /** Les événements de bord racontés dans le jour en cours et dans les procès-verbaux clos. */
  const evenementsDeLaTraversee = () => [...(get().travelPlan!.evenements ?? []), ...(get().travelPlan!.log ?? []).flatMap((j) => j.events ?? [])];
  const racontes = (id: string) => evenementsDeLaTraversee().filter((e) => e.text === rangeeDeVoyage('bord', id, get().catalogue)!.desc);

  it('Présage NOMMÉ d’avance (albatros, feu bleu ; réussi, raté) : le Test de Prière s’ouvre sous le jour en vol, puis le jour reprend, une seule Météo du jour, compteur retiré', () => {
    const prierManann = (x: CascadeStep) => !!x.stake && 'key' in x.stake && x.stake.key?.kind === 'mer-priere-manann';
    // Signe de l'écart d'Humeur de Manann selon l'issue (`tables.json`, MDG 79 l.77, l.93).
    const signes = { 'presage-divin-albatros': { reussi: 0, rate: -1 }, 'presage-divin-feu-bleu': { reussi: 1, rate: 0 } } as const;
    for (const cadence of CADENCES) for (const [presage, signe] of Object.entries(signes)) for (const issue of ['reussi', 'rate'] as const) {
      const cas = `${cadence}, ${presage}, ${issue}`;
      monterLeJour(1, cadence, { forcedEventId: presage }, 99);
      const [h, ...reste] = get().party;
      set({ party: [{ ...h, skills: [...(h.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 20 }], talents: [...h.talents, { talentId: 'beni', spec: 'manann', times: 1 }] }, ...reste] } as never);
      runSeaDay(get, set);
      expect(prierManann(get().pendingCascade!.participants[get().pendingCascade!.cursor]!), `le Test de Prière tient le slot (${cas})`).toBe(true);
      expect(pile(), `le jour attend sous le Test (${cas})`).toEqual(['travelDay']);
      const humeurAvant = scoreDHumeur(get().vessel!.jauges, get().catalogue);
      let prieres = 0;
      for (let i = 0; i < 80 && (testOuvert(get()) || get().pendingCascade); i++) {
        expect(journeesVivantes().length, `jamais deux journées vivantes (${cas})`).toBeLessThanOrEqual(1);
        if (testOuvert(get())) {
          prieres++;
          expect(pile(), `le Test de Prière se joue sous le jour en vol (${cas})`).toEqual(['travelDay']);
          expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous le Test (${cas})`).toBe(0);
          avanceEtapeCascade(get, () => (issue === 'reussi' ? 1 : 99));
        } else unPas();
      }
      expect(prieres, `un Test de Prière joué (${cas})`).toBe(1);
      expect(get().pendingCascade, `la cascade se draine (${cas})`).toBeNull();
      expect(Math.sign(scoreDHumeur(get().vessel!.jauges, get().catalogue) - humeurAvant), `l’issue du Test s’applique (${cas})`).toBe(signe[issue]);
      uneJourneeComptee(cas);
      expect(lignesDeMeteo(), `une seule Météo du jour (${cas})`).toBe(1);
      expect(racontes(presage), `le Présage raconté une fois (${cas})`).toHaveLength(1);
      expect(get().travelPlan!.sea!.forcedEventId, `l’événement nommé est consommé (${cas})`).toBeUndefined();
      expect(get().vessel!.daysToEvent, `le compteur est retiré : le délai suivant se tire le lendemain (${cas})`).toBeUndefined();
    }
  });

  it('le Présage nommé rend le jour aux Tests horaires de Contraction après la Prière (#4445)', () => {
    const id = 'presage-de-test';
    const label = 'Présage en mer';
    const benediction = { kind: 'talent', id: 'beni', spec: 'manann' } as const;
    const contagieuse = 'infection-de-test';
    const symptome = 'touxEternuements';
    poserLesEvenementsDeBord([{
      id, label, min: null, max: null, desc: 'Un albatros paraît.',
      consequence: {
        kind: 'test',
        test: { skill: { id: 'priere' }, difficulty: 'complexe', when: benediction },
        reussite: EMPTY_FLOW,
        echec: EMPTY_FLOW,
      },
      source: { book: 'mer-des-griffes', page: 131 },
    }]);
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({
      ...livreDe(catalogue),
      'symptoms.json': [
        ...catalogue['symptoms.json'].filter((symptomeDeLaPartie) => symptomeDeLaPartie.id !== symptome),
        { id: symptome, type: 'symptoms', label: 'Toux', desc: 'La toux expose les personnes proches.', capabilities: { contagious: true } },
      ],
      'maladies.json': [...catalogue['maladies.json'], {
        id: contagieuse, type: 'maladies', label: 'Infection', desc: 'Infection contagieuse.', source: { book: 'livre-de-base', page: 1 },
        contractDifficulty: 'accessible',
        incubation: { dice: { n: 1, sides: 10 }, unite: 'days' },
        duration: { dice: { n: 1, sides: 10 }, unite: 'days' },
        symptoms: [{ symptom: symptome }],
      }],
    }));

    monterLeJour(1, 'jourParJour', { forcedEventId: id }, 99);
    const debut = get().gameTime + 30;
    const duree = minutesUntilNext(debut, duskMinute());
    const maladie = contractDisease(contagieuse, { incubation: 'instant', duration: enJours(5) }, get().catalogue)!;
    const [pretre, ...compagnons] = get().party;
    set({
      gameTime: debut,
      vessel: { ...get().vessel!, porteurDeLEquipage: { diseases: [maladie] } },
      party: [
        { ...pretre, skills: [...(pretre.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 20 }], talents: [...pretre.talents, { talentId: 'beni', spec: 'manann', times: 1 }] },
        ...compagnons,
      ],
    });
    const pjs = get().party.map((h) => h.id).sort();

    runSeaDay(get, set);
    expect(testOuvert(get())?.sujet?.skill?.id).toBe('priere');
    expect(pile()).toEqual(['travelDay']);
    expect(get().gameTime).toBe(debut);
    expect(get().pendingRest).toBeNull();
    get().jetLancer('cascade', idDuTest(get()));
    get().jetImposerLeResultat('cascade', 1, idDuTest(get()));
    get().jetValider('cascade');
    banc.reprendreTout();

    const heures = new Set<number>();
    const bandes = draineEtapes(get, 140, (etape) => {
      if (etape.kind !== 'contagion') return undefined;
      heures.add(get().gameTime - debut);
      return 1;
    }).filter((e) => e.kind === 'contagion');
    const nombreDHeures = Math.ceil(duree / 60);
    expect([...heures]).toEqual(Array.from({ length: nombreDHeures }, (_, heure) => heure * 60));
    expect(bandes.map((e) => e.participants!.map((r) => r.id).sort())).toEqual(Array(nombreDHeures).fill(pjs));
    expect(get().gameTime - debut).toBe(duree);
    expect(get().travelPlan?.sea?.tempsEnMer).toBeUndefined();
    expect(get().travelPlan?.log?.[0].events?.map((e) => e.title)).toEqual([label]);
    uneJourneeComptee('Prière et Contraction');
  });

  it('« Bateau endommagé » NOMMÉ d’avance : la bande du coup à l’équipage rejoint le jour en vol, qui se clôt une fois', () => {
    const estBande = (x: CascadeStep) => x.kind === 'testDeclencheEnBande';
    for (const cadence of CADENCES) {
      monterLeJour(1, cadence, { forcedEventId: 'bateau-endommage' });
      const hotes = new Set<string>();
      const releve = () => { for (const c of [get().pendingCascade, ...get().suspendedCascades]) if (c?.participants.some(estBande)) hotes.add(c.purpose); };
      lesDesA(3, 15, () => { // MDG 68 l.9-18
        runSeaDay(get, set);
        releve();
        for (let i = 0; i < 80 && get().pendingCascade; i++) { expect(journeesVivantes().length).toBeLessThanOrEqual(1); unPas(); releve(); }
      });
      // Traversée commandée : la journée de routine se joue d'un trait, la bande au procès-verbal du jour.
      if ((get().travelPlan!.log?.[0]?.entries ?? []).some((e) => e.id?.includes('testDeclencheEnBande'))) hotes.add('travelDay');
      expect([...hotes], `la bande rejoint le jour en vol, et lui seul (${cadence})`).toEqual(['travelDay']);
      uneJourneeComptee(cadence);
    }
  });

  it('sommation NOMMÉE d’avance (Cogue pirate, graines 3 et 7) « fuir » : une seule sommation sur la traversée du montage', () => {
    const fuir: ChoisitCle = (etape) => (etape.kind === 'merPiratesSommation' ? 'fuir' : undefined);
    for (const cadence of CADENCES) for (const graine of [3, 7]) {
      const cas = `${cadence}, graine ${graine}`;
      jourDuMontage(graine, cadence, { forcedEventId: 'cogue-pirate' });
      expect(etapeAuSlot(), `la sommation tient le slot (${cas})`).toBe('merPiratesSommation');
      expect(pile(), `le jour attend sous la sommation (${cas})`).toEqual(['travelDay']);
      semerLePoursuivant();
      const { etapes } = jusquAuSlotLibre(undefined, fuir);
      expect(etapes.filter((k) => k === 'merPiratesSommation'), `une seule sommation (${cas})`).toHaveLength(1);
      expect(racontes('cogue-pirate'), `la Cogue pirate racontée une fois (${cas})`).toHaveLength(1);
      expect(ouverturesDePoursuite(), `la Poursuite ouverte une fois (${cas})`).toBe(1);
      expect(get().travelPlan!.sea!.forcedEventId, `l’événement nommé est consommé (${cas})`).toBeUndefined();
      uneJourneeComptee(cas);
    }
  });

  it('nommé d’avance contre tiré à la table (Vaisseau fantôme, même départ) : même rang, même possession, même ligne, même pile ; seules différences : pas de rangée, pas de dé au procès-verbal, un tirage de moins', () => {
    const KIND = 'mer-evenement-de-bord';
    const EV = 'vaisseau-fantome-litteralement';
    for (const cadence of CADENCES) {
      const bras = (monter: () => void) => {
        monter();
        const [jour] = journeesVivantes();
        const rang = jour!.participants.findIndex((x) => x.kind === KIND);
        const etape = jour!.participants[rang]!;
        const releve = {
          rang, etape, slot: etapeAuSlot(), pile: pile(), curseur: jour!.cursor,
          lignes: get().journal.filter((l) => l.sorte === 'donnee' && l.cible.category === 'effectTableRows' && l.cible.id === EV),
          events: (get().travelPlan!.evenements ?? []).map((e) => ({ title: e.title, jet: e.jet })),
          forcedEventId: get().travelPlan!.sea!.forcedEventId,
          tirages: [battleRng().int(1, 1000), battleRng().int(1, 1000), battleRng().int(1, 1000)],
        };
        // Possession : l'étape posée seule au slot, telle qu'elle a été bâtie (sans son commit).
        const { committed: _c, outcome: _o, table, ...decl } = etape;
        const tableDeclaree = table ? (({ result: _r, ...d }) => d)(table) : undefined;
        freshState();
        startCascade(get, set, { title: fixtureText('possession'), purpose: 'travelDay', steps: [{ ...decl, ...(tableDeclaree ? { table: tableDeclaree } : {}) } as never] });
        return { ...releve, proprietaire: modalOwnerOf(get() as never) };
      };
      const naturel = bras(() => jourOuLaTableTire(EV, cadence));
      expect(naturel.etape.table?.result?.id, `prémisse (${cadence}) : la table du jour tire le Vaisseau fantôme`).toBe(EV);
      const nomme = bras(() => jourDuMontage(1, cadence, { forcedEventId: EV }));
      expect(nomme.rang, `même rang dans le jour (${cadence})`).toBe(naturel.rang);
      expect([nomme.etape.worldOwner, nomme.etape.actorId], `même possession déclarée (${cadence})`).toEqual([true, undefined]);
      expect([naturel.etape.worldOwner, naturel.etape.actorId]).toEqual([true, undefined]);
      expect([nomme.proprietaire, naturel.proprietaire], `même propriétaire de la fenêtre (${cadence})`).toEqual([WORLD_STEP_OWNER, WORLD_STEP_OWNER]);
      expect(naturel.lignes, `prémisse (${cadence}) : une ligne de conséquence`).toHaveLength(1);
      expect(nomme.lignes, `même ligne au journal (${cadence})`).toEqual(naturel.lignes);
      expect([nomme.slot, nomme.pile, nomme.curseur], `même slot et même pile après le commit (${cadence})`).toEqual([naturel.slot, naturel.pile, naturel.curseur]);
      expect(nomme.forcedEventId, `l’événement nommé est consommé (${cadence})`).toBeUndefined();
      // Les trois différences, aucun dé n'étant tombé.
      expect([nomme.etape.table, nomme.etape.stake], `pas de rangée de table ni d’enjeu de tirage (${cadence})`).toEqual([undefined, undefined]);
      expect(naturel.etape.stake).toBeDefined();
      expect(naturel.events, `le dé au procès-verbal du tiré (${cadence})`).toEqual([{ title: rangeeDeVoyage('bord', EV, get().catalogue)!.label, jet: { naturel: expect.any(Number), effectif: expect.any(Number) } }]);
      expect(nomme.events, `pas de dé au procès-verbal du nommé (${cadence})`).toEqual([{ title: rangeeDeVoyage('bord', EV, get().catalogue)!.label, jet: undefined }]);
      expect(nomme.tirages.slice(1), `un tirage du générateur de moins (${cadence})`).toEqual(naturel.tirages.slice(0, 2));
    }
  });

  it('un événement nommé pendant qu’une étape tirée attend son commit : la rangée tirée se joue, l’événement nommé reste posé et se joue au jour suivant', () => {
    const NOMME = 'presage-divin-feu-bleu'; // sans Prêtre de Manann à bord : aucune conséquence (`tables.json`)
    const perilMap: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Froid mordant', chance: 100, effects: [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }] }] }],
    };
    set({ worldMap: perilMap } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), perilMap.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    runSeaDay(get, set);
    for (let i = 0; i < 10 && get().pendingCascade?.purpose !== 'test'; i++) unPas();
    const [jour] = journeesVivantes();
    expect(pile(), 'prémisse : le Test du péril parque le jour').toEqual(['travelDay']);
    expect(jour!.participants[jour!.cursor]?.kind, 'prémisse : l’étape d’événement tirée attend son commit').toBe('mer-evenement-de-bord');
    expect(jour!.participants[jour!.cursor]?.table, 'prémisse : c’est l’étape de table').toBeDefined();
    set({ travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, forcedEventId: NOMME } } } as never);
    jusquAuSlotLibre();
    expect(racontes(NOMME), 'le jour joue sa rangée tirée, pas l’événement nommé').toHaveLength(0);
    expect(evenementsDeLaTraversee(), 'la rangée tirée est racontée').toHaveLength(1);
    expect(get().travelPlan!.sea!.forcedEventId, 'l’événement nommé reste posé').toBe(NOMME);
    get().fenetreValider('repos');
    jusquAuSlotLibre();
    expect(racontes(NOMME), 'le jour suivant joue l’événement nommé').toHaveLength(1);
    expect(get().travelPlan!.sea!.forcedEventId).toBeUndefined();
  });

  it('une séquence `test` close sous la halte, en mer, ne bâtit aucune journée (nœud `choix` d’un Flow)', () => {
    const choix = { kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'oui', value: true } } }, { id: 'non', label: 'Non' }] } as never;
    for (const cadence of CADENCES) {
      freshState();
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 9 }, travelPlan: plan });
      runSeaDay(get, set);
      for (let i = 0; i < 150 && get().pendingCascade && !get().pendingRest; i++) unPas();
      expect(get().pendingRest, `prémisse (${cadence}) : la halte du soir attend`).toBeTruthy();
      const avant = { meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, log: get().travelPlan!.log?.length };
      jouerFlowEntier(runFlow(get, set, choix, 'Décision'));
      expect([get().pendingCascade?.purpose, etapeAuSlot()], `prémisse (${cadence}) : le choix ouvre sa séquence \`test\``).toEqual(['test', 'choixDeFlux']);
      unPas(undefined, (e) => (e.kind === 'choixDeFlux' ? 'oui' : undefined));
      expect(get().flags.oui, `prémisse (${cadence}) : la branche est jouée`).toBe(true);
      expect(get().pendingCascade, `aucune journée bâtie à la clôture (${cadence})`).toBeNull();
      expect({ meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, log: get().travelPlan!.log?.length }, `ni météo annoncée, ni journée comptée (${cadence})`).toEqual(avant);
      expect(get().pendingRest, `la halte attend toujours (${cadence})`).toBeTruthy();
    }
  });

  it('ouverture puis combat (Puissant monstre marin) : derrière le combat, le jour attend seul', () => {
    for (const cadence of CADENCES) {
      jourOuLaTableTire('puissant-monstre-marin', cadence);
      expect(evenementRaconte('puissant-monstre-marin'), `prémisse (${cadence}) : la table du jour tire le Puissant monstre marin`).toBe(true);
      expect(get().battle, `prémisse (${cadence}) : le combat est ouvert`).toBeTruthy();
      expect(pile(), `le jour sous le combat (${cadence})`).toEqual(['travelDay']);
    }
  });

  it('une séquence `test` close pendant le combat naval, ennemis hors de combat : le combat se conclut, aucune journée bâtie', () => {
    const choix = { kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'oui', value: true } } }, { id: 'non', label: 'Non' }] } as never;
    for (const cadence of CADENCES) {
      jourOuLaTableTire('puissant-monstre-marin', cadence);
      expect(get().battle, `prémisse (${cadence}) : le Puissant monstre marin ouvre le combat`).toBeTruthy();
      for (let i = 0; i < 50 && get().pendingCascade; i++) unPas();
      expect(get().pendingCascade, `prémisse (${cadence}) : les dés du début de round sont joués`).toBeNull();
      const avant = { meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, pile: pile() };
      const b = get().battle!;
      set({ battle: { ...b, combatants: b.combatants.map((c) => (c.camp === 'groupe' ? c : { ...c, dead: true })) } } as never);
      jouerFlowEntier(runFlow(get, set, choix, 'Décision'));
      expect([get().pendingCascade?.purpose, etapeAuSlot()], `prémisse (${cadence}) : le choix ouvre sa séquence \`test\``).toEqual(['test', 'choixDeFlux']);
      unPas(undefined, (e) => (e.kind === 'choixDeFlux' ? 'oui' : undefined));
      expect(get().flags.oui, `prémisse (${cadence}) : la branche est jouée`).toBe(true);
      for (let i = 0; i < 10 && get().pendingCascade; i++) unPas();
      expect(get().battle?.over?.groupe, `le combat se conclut (${cadence})`).toBe('victoire');
      expect(get().pendingCascade, `aucune journée au slot (${cadence})`).toBeNull();
      expect({ meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, pile: pile() }, `ni météo annoncée, ni journée comptée, le jour toujours en pile (${cadence})`).toEqual(avant);
    }
  });

  describe('péril d’AUTEUR en traversée COMMANDÉE : ce que son effet ouvre passe avant le reste du jour', () => {
    const MALADIE = 'purulence-de-test';
    const perilMap = (effects: NonNullable<WorldMap['routes'][number]['perils']>[number]['effects']): WorldMap => ({
      ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Fièvre', chance: 100, effects }] }],
    });
    const traverser = () => {
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'commande' })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
      runSeaDay(get, set);
    };
    const porteurs = () => get().party.filter((h) => (h.diseases ?? []).some((d) => d.id === MALADIE));
    const titreDeMaladie = t('eff.titreDeMaladie', { disease: 'Purulence de test' });

    it('[inflictDisease, exposureNight] : la maladie, son dé, puis le Test passent avant le jour, qui se dénoue une fois', () => {
      set({ worldMap: perilMap([{ type: 'inflictDisease', disease: MALADIE }, { type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }]) } as never);
      traverser();
      expect(porteurs(), 'prémisse : la maladie est contractée').toHaveLength(1);
      expect(get().pendingCascade?.title, 'la révélation de la maladie tient le slot').toBe(titreDeMaladie);
      expect(pile(), 'le jour attend sous elle').toEqual(['travelDay']);
      expect(get().suspendedCascades[0]!.cursor, 'le jour parqué juste après son péril').toBe(1);
      expect(jusquAuSlotLibre().vues, 'la révélation, puis le Test ; le jour reprend sans fenêtre').toEqual(['affichage', 'test']);
      uneJourneeComptee('commande');
      expect(desDuPeril('Fièvre'), 'le péril joué une fois').toBe(1);
    });

    it('[inflictDisease, transition] : la révélation se montre avant la transition, puis le jour se suspend, voyage interrompu (MyEdO/game#6189)', () => {
      const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
      const vessel = get().vessel;
      get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: perilMap([{ type: 'inflictDisease', disease: MALADIE }, { type: 'transition', scene: { id: 'ilot' } }]), projet: null });
      set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
      traverser();
      expect(get().scene!.id, 'la transition attend le dé de la maladie').toBe('port-a');
      expect(get().pendingCascade?.title, 'la révélation tient le slot').toBe(titreDeMaladie);
      expect(pile(), 'le jour attend sous elle').toEqual(['travelDay']);
      expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée avant la révélation').toBe(0);
      jusquAuSlotLibre();
      expect(get().scene!.id).toBe('ilot');
      jourSuspenduPuisFini('commande');
    });
  });

  for (const geste of ['Suivant', 'Tout résoudre'] as const) it(`péril d’auteur [transition] en jour par jour, par « ${geste} », scène d’arrivée sans carte d’entrée ni rencontre : le jour se suspend au même geste (#4075, MyEdO/game#6189)`, () => {
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    const vessel = get().vessel;
    get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Écueil', chance: 100, effects: [{ type: 'transition', scene: { id: 'ilot' } }] }] }] }, projet: null });
    set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    expect([get().pendingCascade?.purpose, etapeAuSlot()], 'prémisse : le péril tient le slot, en tête du jour').toEqual(['travelDay', 'perilDeScene']);
    if (geste === 'Suivant') unPas(); else { get().jetLancer('cascade'); banc.reprendreTout(); }
    expect(get().scene!.id, 'prémisse : la transition mène à la scène d’arrivée').toBe('ilot');
    expect(get().travelPlan?.interrupted, 'le plan est interrompu').toBe(true);
    jourSuspenduPuisFini(geste);
  });

  it('un péril d’auteur suspend le second jour : le relevé de la veille reste seul, et la reprise ajoute celui du jour fini (MyEdO/game#6189)', () => {
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    const vessel = get().vessel;
    get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: carteDeMer, projet: null });
    set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    jusquAuSlotLibre(affalerRate);
    expect(get().travelPlan!.log![0].sea!.progression, 'prémisse : le premier jour a joué sa Progression').toBeDefined();
    set({ pendingRest: null, worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Écueil', chance: 100, effects: [{ type: 'transition', scene: { id: 'ilot' } }] }] }] } } as never);
    runSeaDay(get, set);
    expect(etapeAuSlot(), 'prémisse : le péril tient le slot, en tête du jour').toBe('perilDeScene');
    jusquAuSlotLibre();
    expect([get().travelPlan!.interrupted, get().travelPlan!.log!.length], 'prémisse : le péril a suspendu le jour').toEqual([true, 1]);
    set({ travelRecap: null });
    get().reprendreLeVoyage();
    jusquAuSlotLibre(affalerRate);
    expect([get().travelPlan!.log!.length, get().travelPlan!.sea!.daysAtSea]).toEqual([2, 2]);
    expect(get().travelPlan!.log![1].sea!.progression).toBeDefined();
  });

  /** Le jour de mer dont le premier péril joue `effects(priant)` (le priant a Prière à 200 avances, sa Petite Prière
   *  exaucée d'office) et dont le second, qui survient toujours, pose `encore` ; joué jusqu'au slot libre, chaque combat
   *  gagné sur-le-champ. */
  const jourAuxPerils = (cadence: (typeof CADENCES)[number], effects: (priant: string) => Effect[]) => {
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    const vessel = get().vessel;
    const priant = get().party[0]!;
    get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [
      { label: 'Sanctuaire', chance: 100, effects: effects(priant.id) },
      { label: 'Encore', chance: 100, effects: [{ type: 'setFlag', flag: 'encore' }] },
    ] }] }, projet: null });
    set({ vessel, party: get().party.map((h) => (h.id === priant.id ? { ...h, skills: [...(h.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 200 } as never] } : h)) } as never); // lancerLaScene remet le vessel de campagne — repose-le
    reglerLaPartie('priere-petites', true);
    seedBattleRng(1);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    let combats = 0;
    for (let i = 0; i < 5 && (get().battle || get().pendingCascade); i++) {
      if (get().battle) {
        combats += 1;
        const battle = get().battle!;
        for (const c of battle.combatants) if (c.camp === 'ennemis') c.dead = true;
        set({ battle: { ...battle } });
        checkBattleOver(get, set);
        get().fenetreFermer('victoire');
        banc.reprendreTout();
      } else jusquAuSlotLibre();
    }
    return { combats };
  };
  const priere = (priant: string, reward: FlowDeScene): Effect => ({ type: 'petitePriere', heroId: priant, reward });

  /** Les deux branches du nœud quittent la mer pour l'îlot. */
  const quitteLaMer: FlowDeScene = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'branche' } }, { kind: 'effet', effet: { type: 'transition', scene: { id: 'ilot' } } }] };
  const NOEUDS_QUI_QUITTENT: { noeud: string; reward: FlowDeScene }[] = [
    { noeud: 'test', reward: { kind: 'test', test: { characteristic: 'force' }, reussite: quitteLaMer, echec: quitteLaMer } },
    { noeud: 'choix', reward: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: quitteLaMer }, { id: 'non', label: 'Non', flow: quitteLaMer }] } },
    { noeud: 'si', reward: { kind: 'si', condition: { kind: 'always' }, alors: quitteLaMer } },
  ];
  for (const cadence of CADENCES) for (const { noeud, reward } of NOEUDS_QUI_QUITTENT) it(`cadence ${cadence}, péril d’auteur dont le nœud \`${noeud}\` change de scène dans sa branche : comme la transition au premier niveau, le voyage s’interrompt, le péril restant tombe, le jour se dénoue une fois (#4115)`, () => {
    jourAuxPerils(cadence, (priant) => [priere(priant, reward)]);
    expect(get().flags.branche, `prémisse (${noeud}) : la branche du nœud est jouée`).toBe(true);
    expect(get().scene!.id, `la branche a changé de scène (${noeud})`).toBe('ilot');
    expect(get().travelPlan!.interrupted, `le voyage est interrompu (${noeud})`).toBe(true);
    expect(get().flags.encore, `le péril restant n’est pas joué (${noeud})`).toBeUndefined();
    jourSuspenduPuisFini(`${cadence}, ${noeud}`);
  });

  /** Un combat sur le pont (`combatEnMer`) : une créature de fixture, posée au registre le temps du test. */
  const combatSurLePont: Effect = { type: 'ops', on: 'navire', ops: [{ op: 'combatEnMer', adversaire: { id: 'monstre-de-fixture', count: 1 } }] } as never;
  const monstreDeFixture: CreatureData = {
    id: 'monstre-de-fixture', type: 'creatures', label: 'Monstre de fixture', titre: null, folder: null,
    char: { 'capacite-de-combat': 30, force: 30, endurance: 30, agilite: 30, initiative: 30 }, traits: [],
    skills: [], talents: [], optionals: [], trappings: [], spells: [],
    appearance: { species: 'humain' }, followsCharacterRules: false,
    source: { book: 'livre-de-base', page: 1 },
  } as unknown as CreatureData;
  const COMBATS: { niveau: string; effects: (priant: string) => Effect[] }[] = [
    { niveau: 'premier niveau', effects: () => [combatSurLePont] },
    { niveau: 'branche `si`', effects: (priant) => [priere(priant, { kind: 'si', condition: { kind: 'always' }, alors: { kind: 'effet', effet: combatSurLePont } })] },
    { niveau: 'branche `test`', effects: (priant) => [priere(priant, { kind: 'test', test: { characteristic: 'force' }, reussite: { kind: 'effet', effet: combatSurLePont }, echec: { kind: 'effet', effet: combatSurLePont } })] },
  ];
  for (const cadence of CADENCES) for (const { niveau, effects } of COMBATS) it(`cadence ${cadence}, péril d’auteur qui ouvre un combat sur le pont (${niveau}) : après la victoire, le voyage est interrompu, le péril restant tombe, le jour se dénoue une fois (#4115)`, () => {
    const originales = [...creatures];
    setDataset('creatures', [...originales, monstreDeFixture]);
    onTestFinished(() => setDataset('creatures', originales));
    const { combats } = jourAuxPerils(cadence, effects);
    expect(combats, `prémisse (${niveau}) : le combat s’est ouvert, une fois`).toBe(1);
    expect(get().travelPlan!.interrupted, `le voyage est interrompu (${niveau})`).toBe(true);
    expect(get().flags.encore, `le péril restant n’est pas joué (${niveau})`).toBeUndefined();
    jourSuspenduPuisFini(`${cadence}, ${niveau}`);
  });

  /** Une transition vers la scène du départ ne la quitte pas : au premier niveau comme dans une branche. */
  const resteAuPort: Effect = { type: 'transition', scene: { id: 'port-a' } };
  const RESTENT: { niveau: string; effects: (priant: string) => Effect[] }[] = [
    { niveau: 'premier niveau', effects: () => [resteAuPort] },
    { niveau: 'branche `si`', effects: (priant) => [priere(priant, { kind: 'si', condition: { kind: 'always' }, alors: { kind: 'effet', effet: resteAuPort } })] },
  ];
  for (const cadence of CADENCES) for (const { niveau, effects } of RESTENT) it(`cadence ${cadence}, transition vers la scène du départ (${niveau}) : le voyage continue, le péril suivant joué, le jour se dénoue une fois (#4115)`, () => {
    jourAuxPerils(cadence, effects);
    expect(get().scene!.id, `prémisse (${niveau}) : le groupe est dans la scène du départ`).toBe('port-a');
    expect(get().travelPlan!.interrupted, `le voyage n’est pas interrompu (${niveau})`).toBe(false);
    expect(get().flags.encore, `le péril suivant est joué (${niveau})`).toBe(true);
    uneJourneeComptee(`${cadence}, ${niveau}`);
  });

  for (const geste of ['Suivant', 'Tout résoudre'] as const) it(`péril d’auteur suivi d’un combat en tête du jour tenu au slot, par « ${geste} » : le jour attend sous le combat ; après la victoire, il reprend chez son pilote et se dénoue une fois (#4075)`, () => {
    const vessel = get().vessel;
    const port = emptyScene('port-a', 2, 2);
    get().chargerLeProjet({ scenes: [port, sceneDuKraken()], entryId: port.id, worldMap: combatPeril, projet: null });
    set({ vessel });
    // Le péril mène à la scène ; le Flow joué sous son applier ouvre la rencontre locale.
    const passages = applierQuiOuvre('perilDeScene', { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'enc-kraken' } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), combatPeril.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    expect([get().pendingCascade?.purpose, get().pendingCascade?.cursor, etapeAuSlot()], 'prémisse : le péril tient le slot, en tête du jour').toEqual(['travelDay', 0, 'perilDeScene']);
    if (geste === 'Suivant') unPas(); else { get().jetLancer('cascade'); banc.reprendreTout(); }
    expect(passages.n, 'le péril a été joué une fois').toBe(1);
    expect(get().battle, 'le combat d’auteur est ouvert').toBeTruthy();
    expect(get().pendingCascade, 'le slot est libre pour le combat').toBeNull();
    expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor, c.participants.length]), 'le jour attend en pile, fini').toEqual([['travelDay', 1, 1]]);
    expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée sous le combat').toBe(0);
    expect(get().pendingRest, 'aucune halte sous le combat').toBeNull();
    const battle = get().battle!;
    for (const c of battle.combatants) if (c.camp === 'ennemis') c.dead = true;
    set({ battle: { ...battle } });
    checkBattleOver(get, set);
    get().fenetreFermer('victoire');
    banc.reprendreTout();
    expect(get().battle, 'la victoire ferme le combat').toBeNull();
    expect(get().suspendedCascades, 'le jour a quitté la pile').toEqual([]);
    jourSuspenduPuisFini(geste);
  });

  describe('péril d’auteur à maladie en jour par jour, le jour tenu au slot : la carte de maladie se montre (#4075)', () => {
    const MALADIE = 'purulence-de-test';
    const titreDeMaladie = t('eff.titreDeMaladie', { disease: 'Purulence de test' });
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    /** Le jour de mer au slot, son péril d'auteur en tête. */
    const jourAuSlot = (effects: NonNullable<WorldMap['routes'][number]['perils']>[number]['effects']) => {
      const vessel = get().vessel;
      get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Fièvre', chance: 100, effects }] }] }, projet: null });
      set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
      runSeaDay(get, set);
      expect([get().pendingCascade?.purpose, etapeAuSlot()], 'prémisse : le péril tient le slot, en tête du jour').toEqual(['travelDay', 'perilDeScene']);
      expect(get().pendingCascade!.participants.length, 'prémisse : le péril est en MILIEU de jour').toBeGreaterThan(1);
    };
    const porteurs = () => get().party.filter((h) => (h.diseases ?? []).some((d) => d.id === MALADIE));
    const cartesVivantes = () => [get().pendingCascade, ...get().suspendedCascades].filter((c) => c?.title === titreDeMaladie);
    /** La carte au curseur du slot, le jour en pile derrière son péril ; fermée, plus aucune carte vivante. */
    const laCarteSeMontreUneFois = (cas: string) => {
      const carte = get().pendingCascade;
      expect([carte?.purpose, carte?.title, carte?.cursor], `la carte de maladie est au curseur du slot (${cas})`).toEqual(['affichage', titreDeMaladie, 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour attend en pile derrière son péril (${cas})`).toEqual([['travelDay', 1]]);
      expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous la carte (${cas})`).toBe(0);
      expect(porteurs(), `prémisse (${cas}) : la maladie est contractée`).toHaveLength(1);
      unPas();
      expect(cartesVivantes(), `la carte fermée ne revient pas (${cas})`).toEqual([]);
      jusquAuSlotLibre();
      expect(cartesVivantes(), `la carte se montre une fois (${cas})`).toEqual([]);
      uneJourneeComptee(cas);
    };

    for (const geste of ['Suivant', 'Tout résoudre'] as const) it(`[inflictDisease], par « ${geste} » : la carte tient le slot, une fois, puis le jour reprend chez son pilote et se dénoue une fois`, () => {
      jourAuSlot([{ type: 'inflictDisease', disease: MALADIE }]);
      if (geste === 'Suivant') unPas(); else { get().jetLancer('cascade'); banc.reprendreTout(); }
      laCarteSeMontreUneFois(geste);
    });

    it('[inflictDisease, transition], par « Suivant » : la carte se montre avant la transition, une fois, puis le jour se suspend (MyEdO/game#6189)', () => {
      jourAuSlot([{ type: 'inflictDisease', disease: MALADIE }, { type: 'transition', scene: { id: 'ilot' } }]);
      unPas();
      expect(get().scene!.id, 'la transition attend le dé de la maladie').toBe('port-a');
      const carte = get().pendingCascade;
      expect([carte?.purpose, carte?.title, carte?.cursor], 'la carte de maladie est au curseur du slot').toEqual(['affichage', titreDeMaladie, 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.participants[c.cursor]?.kind]), 'le jour attend en pile, sur le dé').toEqual([['travelDay', 'temps-de-maladie']]);
      expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée sous la carte').toBe(0);
      unPas();
      expect(cartesVivantes(), 'la carte fermée ne revient pas').toEqual([]);
      jusquAuSlotLibre();
      expect(get().scene!.id).toBe('ilot');
      jourSuspenduPuisFini('transition');
    });

    it('la bande du coup à l’équipage émise sous le jour tenu au slot rejoint le jour, elle n’ouvre pas sa séquence', () => {
      jourAuSlot([{ type: 'inflictDisease', disease: MALADIE }]);
      const jour = get().pendingCascade!;
      expect(jour.piloteImmediat, 'prémisse : le jour est tenu au slot par son pilote à contexte').toBeDefined();
      set({ party: get().party.map((h) => ({ ...h, station: 'greement' })) } as never);
      expect(get().travelPlan!.vehicle, 'prémisse : la coque du voyage').toBeDefined();
      setDesFixes(true);
      ouvrirLesCritiques(get, set, { file: [{ id: 'greement' }] });
      const slot = get().pendingCascade!;
      expect(slot.purpose, 'le jour tient toujours le slot').toBe('travelDay');
      expect(slot.participants.slice(jour.participants.length).map((x) => x.kind), 'le Critique est ajouté au jour').toEqual(['critiqueDeNavire']);
      expect(pile(), 'aucune séquence parquée').toEqual([]);
      avanceJusquAuGenre(get, 'testDeclencheEnBande', poseDuCritiqueDeNavire({ critique: 10 }));
      expect(get().pendingCascade!.purpose, 'sa bande se joue dans le jour').toBe('travelDay');
    });
  });

  describe('Test de scène ouvert par l’applier de l’événement de bord, au niveau voyage (#4006)', () => {
    const drapeau = (flag: string) => ({ kind: 'effet' as const, effet: { type: 'setFlag' as const, flag } });
    const TEST_DE_SCENE = { kind: 'test' as const, test: { characteristic: 'force' as const }, reussite: drapeau('branche'), echec: drapeau('branche') };
    const evenementQuiOuvre = (ouvrir: boolean) => applierQuiOuvre('mer-evenement-de-bord', ouvrir ? TEST_DE_SCENE : null);
    /** Le Test de scène au slot, le jour en pile derrière son événement ; joué jusqu'à sa clôture, le jour reprend. */
    const jouerLeTest = (cas: string) => {
      expect([get().pendingCascade?.purpose, etapeAuSlot(), !!testOuvert(get())], `le Test de scène tient le slot (${cas})`).toEqual(['test', 'testDeScene', true]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour attend en pile derrière son événement (${cas})`).toEqual([['travelDay', 1]]);
      let tours = 0;
      for (; tours < 10 && testOuvert(get()); tours++) {
        expect(journeesVivantes().map((c) => c!.cursor), `le jour attend derrière son événement (${cas})`).toEqual([1]);
        expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous le Test (${cas})`).toBe(0);
        expect(get().pendingRest, `aucune halte sous le Test (${cas})`).toBeNull();
        expect(get().pendingShoreLeave, `aucun accostage sous le Test (${cas})`).toBeNull();
        unPas();
      }
      expect(tours, `le Test s’est clos (${cas})`).toBeLessThan(10);
      expect(get().flags.branche, `la branche du Test est jouée (${cas})`).toBe(true);
      jusquAuSlotLibre(affalerRate);
      expect(get().suspendedCascades, `la pile est vide (${cas})`).toEqual([]);
    };

    for (const cadence of CADENCES) it(`${cadence} (Collision soudaine, graine 1) : le Test au slot, le jour en pile ; clos, le jour se dénoue, une journée comptée, la halte`, () => {
      const passages = evenementQuiOuvre(true);
      jourDuMontage(1, cadence);
      expect(passages.n, `prémisse (${cadence}) : le pilote a joué l’applier de l’événement de bord`).toBe(1);
      jouerLeTest(cadence);
      expect(passages.n, `l’événement n’est pas rejoué (${cadence})`).toBe(1);
      uneJourneeComptee(cadence);
    });

    /** Le jour de l'accostage : 1 km du port, l'événement de bord dû, tous les dés à 1 (le Test de scène ne décale pas
     *  la suite des tirages du jour). */
    const jourAvantLePort = (cadence: (typeof CADENCES)[number], evenement: 'navigation-ordinaire' | 'collision-soudaine' = 'navigation-ordinaire') => {
      imposerLesD100();
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
      set({
        vessel: { ...get().vessel!, daysToEvent: 1 },
        travelPlan: { ...plan, kmDone: plan.km - 1, sea: { ...plan.sea!, forcedEventId: evenement } },
      });
      runSeaDay(get, set);
    };
    /** Le dénouement « arrivée au port », que le témoin sans nœud fixe : plan clos, relâche à terre en attente, sans halte. */
    const accostage = () => [get().travelPlan, get().pendingShoreLeave?.to.id, get().pendingRest, get().journal.slice(-1)[0]];
    const ACCOSTAGE = [null, 'B', null, entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('B'), nom: 'Erengrad' }, eaux: 'mer' })];
    for (const cadence of CADENCES) it(`témoin sans nœud, ${cadence} : le jour de l’événement de bord finit sur l’accostage`, () => {
      const passages = evenementQuiOuvre(false);
      jourAvantLePort(cadence);
      jusquAuSlotLibre(affalerRate);
      expect(passages.n, `prémisse (${cadence}) : le pilote a joué l’applier de l’événement de bord`).toBe(1);
      expect(accostage()).toEqual(ACCOSTAGE);
    });
    for (const cadence of CADENCES) it(`${cadence}, jour de l’accostage : le Test passe avant l’arrivée, puis le navire accoste comme le témoin`, () => {
      const passages = evenementQuiOuvre(true);
      jourAvantLePort(cadence);
      expect(passages.n, `prémisse (${cadence}) : le pilote a joué l’applier de l’événement de bord`).toBe(1);
      jouerLeTest(cadence);
      expect(passages.n, `l’événement n’est pas rejoué (${cadence})`).toBe(1);
      expect(accostage(), `le même dénouement que le témoin (${cadence})`).toEqual(ACCOSTAGE);
    });
    for (const cadence of CADENCES) it(`${cadence} : Collision soudaine à un mille du port, l’échouage empêche d’accoster ce jour`, () => {
      banc.recomposer(sansReperage(get().catalogue));
      jourAvantLePort(cadence, 'collision-soudaine');
      jusquAuSlotLibre();
      const plan = get().travelPlan!;
      expect(plan.kmDone).toBe(plan.km - 1);
      expect(plan.log?.[0]?.sea?.progression).toEqual({ cause: 'echoue' });
      expect(get().pendingShoreLeave).toBeNull();
      uneJourneeComptee(cadence);
    });
  });
});
