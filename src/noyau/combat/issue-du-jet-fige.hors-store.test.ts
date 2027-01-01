/**
 * Le jet figé de l'adversaire est un Test comme un autre : son issue se joue une fois, à la clôture de l'opposition, et au
 * Désengagement son dé tombe au choix de l'Esquive. LDB 12 l.160 ; LDB 14 l.159 ; LDB 15 l.49 ; LDB 62 l.174 ; #1474
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { combattantDeTest, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { stacks } from '../../engine/conditions';
import { engage } from '../../engine/engagement';
import type { Combatant } from '../../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { imposerLesD100, lesDesA } from '../battleRng.testkit';
import { draineEtapes } from '../cascade.testkit';
import { MELEE, reluDans } from '../combatDeTest.testkit';
import { ouvrirLaRecuperation } from './gestes/offerts';
import { startGrapple } from './incantation';
import { emptyScene } from '../monde/scene';
import { PASSE } from '../laissezPasser.testkit';
import { etapeTenue, prendreLaVoie } from '../rompreLeContact.testkit';

const ELAN = 'elan-de-fixture';
const CAT = catalogueAvec({
  'talents.json': [{
    id: ELAN, type: 'talents', label: 'Élan de fixture', max: 1, test: null, desc: '', specs: [], source: { book: 'livre-de-base', page: 1 },
    effects: [{ trigger: 'onOwnTestPassed', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }] } } }],
  }],
}, { coeur: '4e', regles: { ...SANS_DEROUTE, 'combat-longueur-arme': true } });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
const g = () => banc.getState();

/** Le héros `h`, à son tour, Engagé avec l'ennemi `e`, qui porte la fixture. */
function duel(plus: Partial<Combatant> = {}): { h: Combatant; e: Combatant } {
  const de = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant>): Combatant => combattantDeTest({
    id, label: id, camp, pos: { x, y: 2 }, weapons: [MELEE], wounds: blessuresDeBase(20), characteristics: { 'capacite-de-combat': 40, force: 40, agilite: 40 }, ...over,
  });
  const h = de('h', 'groupe', 2, { ...plus });
  const e = de('e', 'ennemis', 3, { talents: [{ talentId: idDeFixture('talent', ELAN), times: 1 }], ...plus });
  engage(h, e);
  const order = ['h', 'e'];
  banc.setState({
    mode: 'battle', party: [h], scene: emptyScene('issue-du-jet-fige'), pendingCascade: null,
    battle: { combatants: [h, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  return { h, e };
}
const issues = (e: Combatant): number => stacks(reluDans(g, e), 'hemorragique', CAT);

const OPPOSITIONS: [string, (adverse: number) => Combatant][] = [
  ['Au contact', (adverse) => { const { h, e } = duel(); h.weapons = [{ ...MELEE, reach: 'Longue' }]; lesDesA(5, adverse, () => g().ouvrirLAuContact('e')); return e; }],
  ['Empoignade', (adverse) => {
    const { h, e } = duel({ conditions: [{ id: 'empetre', value: 1 }] });
    lesDesA(5, adverse, () => startGrapple(g, banc.setState, PASSE, h, e));
    return e;
  }],
  ['se libérer', (adverse) => {
    const { h, e } = duel({ conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'e' } }] }] });
    lesDesA(5, adverse, () => ouvrirLaRecuperation(g, banc.setState, h, 'empetre', false));
    return e;
  }],
];

describe.each(OPPOSITIONS)('%s : l’issue du jet figé de l’adversaire', (_nom, ouvrir) => {
  it('se joue une fois quand il l’emporte, après le Test du héros', () => {
    const e = ouvrir(5);
    expect(issues(e), 'avant la clôture').toBe(0);
    lesDesA(5, 95, () => draineEtapes(g, 1));
    expect(issues(e)).toBe(1);
  });
  it('n’est pas une réussite quand le héros l’emporte', () => {
    const e = ouvrir(95);
    lesDesA(5, 5, () => draineEtapes(g, 1));
    expect(issues(e)).toBe(0);
  });
});

describe('Désengagement : le jet de l’adversaire', () => {
  it.each([[5, 95, 1], [95, 5, 0]])('tombe au choix de l’Esquive, à %i contre %i ; son issue se joue à la clôture', (adverse, esquive, attendues) => {
    const { e } = duel();
    g().rompreLEngagement();
    imposerLesD100(adverse, esquive);
    prendreLaVoie(g, 'esquive');
    const { id } = etapeTenue(g(), 'esquiveDuDesengagement')!;
    g().jetLancer('cascade', id);
    vi.restoreAllMocks();
    expect(etapeTenue(g(), 'esquiveDuDesengagement')).toMatchObject({ meta: { opposed: { aT: { roll: adverse } } }, result: { roll: esquive } });
    expect(issues(e), 'avant la clôture').toBe(0);
    g().jetValider('cascade');
    expect(issues(e)).toBe(attendues);
  });
});
