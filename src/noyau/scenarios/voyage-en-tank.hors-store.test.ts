/** Le scénario « Voyage en tank », joué par les gestes du jeu : le don, le départ au rythme choisi, l'embuscade à bord. */
import { beforeEach, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { TravelMode } from '../../engine/travel';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/voyage-en-tank';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade } from '../cascade.testkit';
import { runFlow } from '../combatEffects';
import { lancerLeScenario } from '../lancementDeScenario';
import { refusDeDepart } from '../travelFlow';

const TANK = 'tank-a-vapeur-au-triple-canon' as TravelMode;
let banc: Banc;
const g = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc(); });

it('le tank reçu part à M 5, manque son Test, et mène l’embuscade avec son incident et son équipage', () => {
  lancerLeScenario(g, banc.setState, lancementDuScenario(scenario, idsDeTest, g().catalogue));
  draineCascade(g);
  runFlow(g, banc.setState, g().scene!.dialogues[0].nodes[0].choices[0].flow!);
  expect(refusDeDepart(g(), 'r-route', TANK, { rythme: 1 })).toBeNull();
  g().partirEnVoyage('r-route', TANK, { rythme: 1 });
  let manque = false;
  for (let i = 0; i < 8 && g().scene?.id !== 'test-tank-embuscade'; i++) {
    lesDesA(5, 40, () => draineCascade(g, 200, (e) => {
      if (e.kind !== 'rythmeForceATerreMachine') return e.table ? 40 : e.de || e.target !== undefined ? 1 : undefined;
      const de = manque ? 1 : 100;
      manque = true;
      return de;
    }));
    if (g().pendingRest) g().fenetreValider('repos');
    if (g().travelRecap) g().fenetreFermer('recitDeVoyage');
  }
  expect(g().scene?.id).toBe('test-tank-embuscade');
  g().lancerLeCombat('enc-route-du-tank');
  draineCascade(g);
  const tank = g().battle!.combatants.find((c) => c.creatureId === TANK)!;
  expect(tank.conditions.map((c) => c.id)).toContain('fuite-de-vapeur');
  expect(tank.crewIds).toHaveLength(4);
});
