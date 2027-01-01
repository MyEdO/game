/** Le scénario « Trois camps » joué par ses gestes : l'allié du péage se retourne au Round qui suit la perte de sa moitié, et
 *  chaque camp a son issue. MyEdO/game#5210, MyEdO/game#5275 */
import { expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { campOf } from '../../engine/relations';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { checkBattleOver } from '../combat/finDeCombat';
import { jouerLaFinDuRound } from '../combat/passageDuTour';
import { buildAiInput } from '../combat/vueIA';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/trois-camps';

/** Le scénario lancé, et les combattants de chacun de ses camps. */
function troisCamps() {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const g = banc.getState;
  lancerLeScenario(g, banc.setState, lancementDuScenario(scenario, idsDeTest, g().catalogue));
  draineEtapes(g, 60);
  return { banc, g, du: (camp: string) => g().battle!.combatants.filter((c) => c.camp === camp) };
}

it('l’allié combat avec le groupe, se retourne à la moitié des siens, et chaque camp finit avec son issue', () => {
  const { banc, g, du } = troisCamps();
  const [passe, garde] = du('camp-3');
  const vise = () => new Set(buildAiInput(garde, g).heroes.map((c) => c.camp));
  expect([du('ennemis').length, du('camp-3').length, campOf(garde), vise()]).toEqual([3, 2, 'groupe', new Set(['ennemis'])]);
  passe.dead = true;
  jouerLaFinDuRound(g, banc.setState, { round: 2, lignes: [] });
  draineEtapes(g, 60);
  expect([campOf(garde), vise()]).toEqual(['camp-3', new Set(['groupe', 'ennemis'])]);
  for (const c of [...du('ennemis'), ...du('camp-3')]) c.dead = true;
  checkBattleOver(g, banc.setState);
  draineCascade(g);
  expect(g().battle!.over).toEqual({ groupe: 'victoire', ennemis: 'defaite', 'camp-3': 'defaite' });
});

it('le groupe en fuite, l’occupation des lieux se juge entre les deux camps restés, à la fin de son Round', () => {
  const { banc, g, du } = troisCamps();
  const [passe] = du('camp-3');
  passe.dead = true;
  jouerLaFinDuRound(g, banc.setState, { round: 2, lignes: [] });
  draineEtapes(g, 60);
  for (const c of du('groupe')) Object.assign(c, { outOfRencontre: true, exitReason: 'fuite' });
  const auRound = (round: number) => {
    banc.setState({ tourDeCampagne: { numero: 1, debut: 0, graine: 1, ordres: {}, trajets: {}, rencontres: [] }, battle: { ...g().battle!, round, victoryCondition: { type: 'tenirLesZones', zones: [], auRound: 6, egalite: 'ennemis' } } });
    checkBattleOver(g, banc.setState);
    draineCascade(g);
    return g().battle!.over;
  };
  expect(auRound(6)).toBeNull();
  expect(auRound(7)).toEqual({ groupe: 'fuite', ennemis: 'victoire', 'camp-3': 'defaite' });
  expect(g().battle!.raison).toMatchObject({ genre: 'lieux', round: 6 });
});
