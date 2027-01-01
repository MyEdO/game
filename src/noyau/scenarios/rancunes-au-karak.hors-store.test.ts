/** Scénario « Rancunes au karak » : prises au carnet, réglées au péage et au pont, puis l'humeur des Nains pèse sur le
 *  Test de Charme envers la doyenne. DPG 22 l.33, l.53-55 ; LSS 48 l.39-48 */
import { beforeEach, expect, it } from 'vitest';
import type { FlowTest } from '../../engine/flowCore';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { traitsPsyPossedes } from '../../engine/psych/ciblesAcquises';
import { testValue } from '../../engine/skills';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/rancunes-au-karak';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { carnetEnVue } from '../campagne';
import { draineCascade, draineEtapes, jetSansEffet } from '../cascade.testkit';
import { battleRng } from '../battleRng';
import { imposerLesD100 } from '../battleRng.testkit';
import { applyAttackResult } from '../combat/toucheDuCoup';
import { checkBattleOver } from '../combat/finDeCombat';
import { resolveMelee } from '../../engine/toucheResolue';
import { relireLesConditionsDEtat } from '../effets/effets';
import { ouvrirDialogue } from '../dialogue';
import { clore } from '../interlude.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { garanti } from '../../lib/garanti';
import { desDe } from '../../engine/dice.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { poserLesBlessures } from '../../engine/characteristics';

let banc: Banc;
const get = () => banc.getState();
const relire = () => relireLesConditionsDEtat(get, banc.setState);
const dire = (choix: string) => {
  banc.setState({ dialogue: ouvrirDialogue(get(), get().scene!.dialogues[0], 'doyenne') });
  get().fenetreChoisir('dialogue', 'reponse', choix);
  relire();
};
const prendre = (ambition: string) => { get().fixerLAmbition(ambition, 'durin'); relire(); };
/** Ce que vaut le Test de Charme de la doyenne pour le premier Nain. */
const charme = () => {
  const { flow } = get().scene!.dialogues[0].nodes[0].choix!.find((c) => c.id === 'plaider-pour-le-groupe')!;
  if (flow?.kind !== 'test') throw new Error('le choix ouvre un Test');
  return testValue(get().party[0], flow.test as FlowTest);
};
const xp = () => get().party.map((h) => h.xp ?? 0);

beforeEach(() => {
  banc = ouvrirLeBanc({ desFixes: true });
  lancerLeScenario(get, banc.setState, lancementDuScenario(scenario, idsDeTest, get().catalogue));
  draineCascade(get);
});

it('le carnet offre les Rancunes aux seuls Nains ; prise, chacune tient l’Animosité de sa Cible', () => {
  const offertes = (id: string) => carnetEnVue(get()).choix.filter((c) => c.heros?.id === id).flatMap((c) => c.offertes.map((o) => o.ambition.id));
  expect([offertes('durin').sort(), offertes('hilde')]).toEqual([['rancune-des-mineurs', 'rancune-du-peage', 'rancune-du-pont'], []]);
  prendre('rancune-du-pont');
  expect(traitsPsyPossedes(get().party[0]).filter((p) => p.src?.kind === 'ambition').map((p) => [p.type, p.cible])).toEqual([['animosite', 'peau-verte']]);
});

it('le péage rendu et le gobelin abattu paient chacun 25 PX au Nain qui en gardait la Rancune', () => {
  prendre('rancune-du-peage');
  prendre('rancune-du-pont');
  const [durin] = xp();
  dire('reclamer-le-peage');
  expect(xp()[0] - durin).toBe(25);
  dire('marcher-sur-le-pont');
  draineCascade(get);
  const gobelin = garanti(get().battle?.combatants.find((c) => c.camp === 'ennemis'), 'gobelin', 'adversaire');
  const nain = garanti(get().battle!.combatants.find((c) => c.id === 'durin'), 'durin', 'Nain au combat');
  poserLesBlessures(gobelin, { ...gobelin.wounds, current: 1 });
  const arme = nain.weapons[0];
  imposerLesD100(1, 95);
  applyAttackResult(get, banc.setState, nain, gobelin, arme, resolveMelee(nain, gobelin, arme, desDe(battleRng()), {}, get().catalogue), { suite: { passe: PASSE } });
  draineCascade(get);
  checkBattleOver(get, banc.setState);
  relire();
  draineCascade(get);
  expect(xp()[0] - durin).toBe(50);
});

it('deux semaines au karak, l’humeur au plus bas : la doyenne est plus dure à convaincre', () => {
  const avant = charme();
  dire('passer-la-semaine');
  draineEtapes(get, 60, (e) => (!e.table || e.table.result ? undefined : e.table.tableId === 'humeur-des-nains' ? 2 : jetSansEffet(e.table.tableId)));
  clore(banc);
  expect(charme() - avant).toBe(-5);
});
