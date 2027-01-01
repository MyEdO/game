/** Un geste sur soi à deux Actions : celle du Tour, puis celle du Tour suivant (`loseTurn`). MCLB 39 l.22 */
import { expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { emptyScene } from './monde/sceneNeuve';

const GESTE = 'mue-de-test';
const PORTEUR = 'trait-de-la-mue-de-test';
const source = { book: 'livre-de-test', page: 1 };
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'maneuvers.json': [...(LIVRE['maneuvers.json'] ?? []), {
    id: GESTE, type: 'maneuvers', label: 'Mue de test', kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', rendu: null, source,
    stake: 'Enjeu de la mue.', stakeForm: 'descripteur',
    effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn', what: 'action', cause: 'prise' }] } } }],
  }] as never,
  'traits.json': [...(LIVRE['traits.json'] ?? []), { id: PORTEUR, type: 'traits', label: 'Mue de test', desc: 'Texte.', source, grantsManeuvers: [{ id: GESTE }] }] as never,
});

it('le geste prend l’Action du Tour, puis celle du Tour suivant, et pas une troisième', () => {
  const banc = ouvrirLeBanc({ catalogue: CAT });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', label: 'h', wounds: blessuresDeBase(20), pos: { x: 2, y: 2 }, traits: [{ id: PORTEUR }] } as never);
  const e = combattantDeTest({ id: 'e', camp: 'groupe', label: 'e', wounds: blessuresDeBase(20), pos: { x: 9, y: 9 } } as never);
  const x = combattantDeTest({ id: 'x', camp: 'ennemis', label: 'x', wounds: blessuresDeBase(20), pos: { x: 14, y: 14 } } as never);
  banc.setState({
    mode: 'battle', party: [h, e], scene: emptyScene('mue', 16, 16), pendingCascade: null,
    battle: { combatants: [h, e, x], order: ['h', 'e', 'x'], baseOrder: ['h', 'e', 'x'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  const prise = () => banc.getState().battle!.acted;
  banc.getState().manoeuvrerSurSoi(GESTE);
  const tours = [prise()];
  for (let i = 0; i < 2; i++) {
    ouvrirLeTourSuivant(banc, 'h', 'e');
    expect(prise(), 'le Tour du voisin garde son Action').toBe(false);
    ouvrirLeTourSuivant(banc, 'e', 'h');
    tours.push(prise());
  }
  expect(tours).toEqual([true, true, false]);
});
