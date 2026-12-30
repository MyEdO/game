/** Le scénario « Renforts » joué par ses gestes : la corde et le Round 2 font entrer leurs renforts. MyEdO/game#5211 */
import { expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { draineEtapes } from '../cascade.testkit';
import { jouerLaFinDuRound } from '../combat/passageDuTour';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/renforts';

it('un pas au-delà de la corde fait entrer le gobelin de l’alarme, le Round 2 le garde de la route, et chacun a son rang', () => {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const g = banc.getState;
  lancerLeScenario(g, banc.setState, lancementDuScenario(scenario, idsDeTest, g().catalogue));
  draineEtapes(g, 60);
  const presents = () => g().battle!.combatants.map((c) => c.id).filter((id) => id.startsWith('enemy-')).sort();
  expect(presents()).toEqual(['enemy-enc-guet-0', 'enemy-enc-guet-1']);
  const heros = g().party[0].id;
  donnerUnTourNeuf(banc, heros, { movedPreAction: false });
  for (let i = 0; i < 2; i++) g().cliquerLaCase({ x: 5, y: 4 });
  draineEtapes(g, 60);
  expect(presents()).toEqual(['enemy-enc-alarme-0', 'enemy-enc-guet-0', 'enemy-enc-guet-1']);
  jouerLaFinDuRound(g, banc.setState, { round: 2, lignes: [] });
  draineEtapes(g, 60);
  expect(presents()).toEqual(['enemy-enc-alarme-0', 'enemy-enc-garde-0', 'enemy-enc-guet-0', 'enemy-enc-guet-1']);
  const { combatants, order } = g().battle!;
  expect(combatants.find((c) => c.id === 'enemy-enc-garde-0')!.camp).toBe('groupe');
  expect([...order].sort()).toEqual(combatants.map((c) => c.id).sort());
});
