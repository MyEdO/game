/** Une rangée de bande forcée par la Résilience rend au moins le DR que son Test exige. LDB 17 l.68 ; LDB 12 l.92-94 ; #6821 */
import { expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/conditions';
import { fixtureText } from '../i18n/fixtureText';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { startCascade } from './cascade';
import { draineEtapes } from './cascade.testkit';
import { bandeTriggeredTest } from './combat/triggeredTest';

it.each([1, 2, 3])('bande au DR exigé %i : la Résilience réussit, même à une cible trop basse', (drRequis) => {
  const banc = ouvrirLeBanc();
  const party = [8, 25].map((agilite, i) => combattantDeTest({ id: `h${i}`, camp: 'groupe', resilience: 2, resolve: 2, characteristics: { agilite } } as never));
  banc.setState({ battle: null, party, pendingCascade: null });
  const chute = { kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', drRequis, noSupport: true }, reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' }, value: 1 }] } } } as Extract<Flow, { kind: 'test' }>;
  startCascade(banc.getState, banc.setState, { title: fixtureText('Chute'), purpose: 'test', steps: [bandeTriggeredTest(banc.getState, banc.setState, party, chute, 'Chute')!] } as never);
  for (const { id } of party) banc.getState().jetForcerLaReussite('cascadeEnBande', id);
  draineEtapes(banc.getState);
  expect(banc.getState().party.map((h) => [stacks(h, 'a-terre'), h.resilience])).toEqual([[0, 1], [0, 1]]);
});
