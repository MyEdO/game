/**
 * LE GROUPE TEND L'EMBUSCADE (#3005) : l'embusqueur à la Discrétion la plus faible, tenu par un siège humain, jette dans sa
 * propre fenêtre avant les guetteurs. LDB 13 l.67 ; LDB 12 l.160 ; LDB 17 l.17
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { setCadence } from '../engine/cadence';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { applySurprise } from './combat/protection';
import { runFlow } from './effets/effets';
import { avecRencontres } from './monde/encounterAuthoring';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { stacks } from '../engine/pionsDEtat';
import { stepOpposedFreeze } from './jetDeLEtape';
import { emptyScene } from './monde/sceneNeuve';

const TALENT = 'temoin-de-l-embuscade';
const TALENT_ABSENT = 'perce-voile-de-fixture';
const etat = (trigger: string, id: string) => ({ trigger, on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } } });
const CAT = catalogueAvec({
  'talents.json': [{
    id: TALENT, type: 'talents', label: 'Témoin de fixture', max: 1, test: null, desc: '', specs: [], source: { book: 'livre-de-base', page: 1 },
    effects: [etat('onOwnTestPassed', 'hemorragique'), etat('onOwnTestFailed', 'assourdi')],
  }],
} as never, { coeur: '4e', regles: { ...SANS_DEROUTE } });

let banc: Banc;
const g = () => banc.getState();
const etapes = () => g().pendingCascade?.participants ?? [];
const attend = () => etapes().filter((e) => !e.committed).map((e) => [e.kind, e.actorId]);
const corps = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
const surpris = () => g().battle!.combatants.filter((c) => hasCondition(c, 'surpris')).map((c) => c.id);

const fiche = (id: string, camp: Combatant['camp'], agilite: number, over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, characteristics: { agilite, initiative: 40 }, skills: [{ id: 'discretion', characteristic: 'agilite', advances: 1 }], conditions: [], wounds: blessuresDeBase(20), advantage: elanFixe(0), ...over,
});
const TEMOIN = { talents: [{ talentId: idDeFixture('talent', TALENT), times: 1 }] };

beforeEach(() => { setCadence('manuel'); banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true }); });
afterEach(() => { vi.restoreAllMocks(); });

/** Deux héros, `lourd` le moins discret, et deux guetteurs ennemis ; `camp` est pris en embuscade, le groupe sous `voile`. */
function embuscade(camp: 'ennemis' | 'groupe' = 'ennemis', voile: GameOp[] = []): void {
  const heros = [fiche('agile', 'groupe', 60), fiche('lourd', 'groupe', 40, { ...TEMOIN, fortune: 1 })];
  const guetteurs = [fiche('g1', 'ennemis', 40, TEMOIN), fiche('g2', 'ennemis', 50)];
  if (voile.length) for (const h of heros) applyOps(h, voile, { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, label: 'voile', defaultDurationRounds: 5 });
  banc.setState({ mode: 'battle', party: heros, scene: emptyScene('guet', 10, 10), pendingCascade: null, battle: { combatants: [...heros, ...guetteurs], order: ['agile', 'lourd', 'g1', 'g2'], turn: -1, round: 1, log: [], over: null } as never });
  applySurprise(g, banc.setState, camp);
}

describe('le groupe tend l’embuscade', () => {
  it('son embusqueur le moins discret jette seul, d’abord, sous son propre enjeu', () => {
    embuscade();
    expect(attend()).toEqual([['discretionDeLEmbuscade', 'lourd']]);
    expect(etapes()[0]).toMatchObject({ result: null, target: 41, difficulty: 'intermediaire', contexte: 'oppose', teste: { skill: { id: 'discretion' } }, stake: combatStakeRef('embuscade-surprendre', undefined, CAT) });
    expect(surpris()).toEqual([]);
  });

  it.each([[5, 60, ['g1', 'g2']], [95, 5, []]])('les guetteurs lisent son jet (%i contre %i)', (sien, leur, attendus) => {
    embuscade();
    imposerLesD100(50, leur, leur);
    expect(draineCascade(g, 20, () => sien)).toEqual(['discretionDeLEmbuscade']);
    expect(surpris()).toEqual(attendus);
  });

  it('une relance de Chance change le jet que lisent les guetteurs', () => {
    embuscade();
    const { id } = etapes()[0];
    imposerLesD100(95, 5, 60, 60);
    g().jetLancer('cascade', id);
    expect(etapes()[0].result).toMatchObject({ roll: 95 });
    g().jetRelancer('cascade', id);
    expect([etapes()[0].result, corps('lourd').fortune]).toMatchObject([{ roll: 5 }, 0]);
    g().jetValider('cascade');
    expect(surpris()).toEqual(['g1', 'g2']);
  });

  it.each([[5, [1, 0]], [95, [0, 1]]])('l’issue de son jet (%i) se joue une fois pour deux guetteurs, dans sa fenêtre comme d’office', (de, attendu) => {
    const issue = () => ['hemorragique', 'assourdi'].map((e) => stacks(corps('lourd'), e, CAT));
    embuscade();
    imposerLesD100(50, 50, 50);
    draineCascade(g, 20, () => de);
    const enFenetre = issue();
    setCadence('rapide');
    imposerLesD100(de, 50, 50);
    embuscade();
    expect([enFenetre, issue(), g().pendingCascade]).toEqual([attendu, attendu, null]);
  });

  it('nul guetteur ne peut le repérer : ils sont surpris sans fenêtre, et aucun Test n’a d’issue', () => {
    embuscade('ennemis', [{ op: 'inapercu', forme: 'invisible', embusqueSaufTalent: { id: idDeFixture('talent', TALENT_ABSENT) } } as GameOp]);
    expect([attend(), surpris(), stacks(corps('lourd'), 'hemorragique', CAT) + stacks(corps('lourd'), 'assourdi', CAT)]).toEqual([[], ['g1', 'g2'], 0]);
  });

  it('sauvée fenêtre ouverte, l’embuscade se recharge et finit', () => {
    embuscade();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(attend()).toEqual([['discretionDeLEmbuscade', 'lourd']]);
    imposerLesD100(50, 60, 60);
    draineCascade(g, 20, () => 5);
    expect([surpris(), g().pendingCascade]).toEqual([['g1', 'g2'], null]);
  });
});

it('le groupe surpris par des ennemis : leur jet tombe d’office, la bande des héros seule s’ouvre', () => {
  imposerLesD100(35, 50);
  embuscade('groupe');
  expect(etapes().map((e) => [e.kind, e.participants?.map((r) => r.id), stepOpposedFreeze(e)?.aT.roll])).toEqual([['testDeclencheEnBande', ['agile', 'lourd'], 35]]);
  expect(stacks(corps('g1'), 'assourdi', CAT) + stacks(corps('g1'), 'hemorragique', CAT), 'l’issue de l’embusqueur ennemi, une fois').toBe(1);
});

describe('à l’ouverture d’un combat', () => {
  const ouvrir = (lancer: () => void): void => {
    seedBattleRng(3);
    const ennemi = (x: number) => ({ statblock: { type: 'statblock' as const, label: 'Guetteur', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x, y: 5 } });
    banc.setState({ party: [fiche('lourd', 'groupe', 40)] });
    g().chargerLeProjet({ scenes: [avecRencontres(emptyScene('bois', 12, 12), [{ id: 'guet', surprise: 'ennemis', enemies: [ennemi(5), ennemi(7)] }])], entryId: 'bois', worldMap: null, projet: null } as never);
    lancer();
  };
  const jusquALEmbuscade = (): void => { for (let i = 0; i < 10 && attend()[0]?.[0] !== 'discretionDeLEmbuscade'; i++) avanceEtapeCascade(g); };

  it.each([
    ['d’une rencontre lancée', () => g().lancerLeCombat('guet')],
    ['né d’une étape qui se valide', () => {
      const combat = { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'guet' } } } as const;
      runFlow(g, banc.setState, { kind: 'test', test: { skill: { id: 'discretion' }, difficulty: 'intermediaire' }, reussite: combat, echec: combat }, 'Se glisser');
      let parquees = 0;
      const fin = banc.subscribe((s) => { parquees = Math.max(parquees, s.suspendedCascades.length); });
      avanceEtapeCascade(g);
      fin();
      expect(parquees, 'le combat s’ouvre sous la séquence du Test, parquée').toBe(1);
    }],
  ] as [string, () => void][])('%s, la fenêtre de l’embusqueur, puis les Surpris, puis la pause de début de Round', (_, lancer) => {
    ouvrir(lancer);
    jusquALEmbuscade();
    expect([attend()[0], g().pendingRoundStart, g().battle!.turn, surpris()]).toEqual([['discretionDeLEmbuscade', 'lourd'], null, -1, []]);
    banc.reprendreLesEnAttente();
    expect([attend()[0], g().battle!.turn], 'l’IA attend').toEqual([['discretionDeLEmbuscade', 'lourd'], -1]);
    imposerLesD100(50, 90, 90);
    draineCascade(g, 1, () => 5);
    expect([surpris().length, g().pendingRoundStart]).toEqual([2, { round: 1 }]);
  });

  it('les guetteurs qu’un meneur tient ont leur bande, avant la pause', () => {
    ouvrir(() => { banc.setState({ net: { ...g().net, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: {}, gmSeat: 1 } as never }); g().lancerLeCombat('guet'); });
    jusquALEmbuscade();
    avanceEtapeCascade(g, () => 5);
    expect([attend().map(([k]) => k), g().pendingRoundStart, surpris()]).toEqual([['testDeclencheEnBande'], null, []]);
    avanceEtapeCascade(g, () => 90);
    expect([surpris().length, g().pendingRoundStart]).toEqual([2, { round: 1 }]);
  });
});
