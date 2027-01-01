/**
 * LE TEMPS QUI RETIRE L'EXTÉNUÉ (règle optionnelle `extenue-recuperation`) : la nuit seule par défaut, puis les deux
 * cadences plus rapides du livre, hors combat. LDB 16 l.92, l.101 ; MyEdO/game#6866
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroDuDuel, heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { collectRoundEndTestSteps } from './combat/testsSubis';
import { fireTriggers } from './declenchement';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { applyRecoveryDay } from '../engine/rest';
import { testScene } from '../scenes/scene.testkit';
import { draineCascade } from './cascade.testkit';
import { TIME_COST } from '../engine/timeCost';
import type { ValeurDeRegle } from '../data/schemas/_ids.generated';
import type { Combatant } from '../engine/types';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

type Cadence = ValeurDeRegle['extenue-recuperation'];
const CADENCES: readonly Cadence[] = ['nuit', 'heures', 'rounds'];

/** Un héros à trois Exténué, seul membre du groupe, sous la cadence `cadence`. */
function extenueSous(cadence: Cadence): Combatant {
  reglerLaPartie('extenue-recuperation', cadence);
  const heros = heroDuDuel();
  poserLEtat(heros, COND.extenue, 3, banc.getState().catalogue);
  banc.setState({ party: [heros] });
  return banc.getState().party[0];
}
const pions = (): number => stacks(banc.getState().party[0], COND.extenue, banc.getState().catalogue);

describe('la récupération de l’Exténué, à la cadence de la table ; LDB 16 l.101', () => {
  it.each(CADENCES)('« %s » : la nuit de repos retire tous les pions', (cadence) => {
    const heros = extenueSous(cadence);
    applyRecoveryDay(heros, null, [], banc.getState().catalogue);
    expect(stacks(heros, COND.extenue, banc.getState().catalogue)).toBe(0);
  });

  it.each([['nuit', [3, 3, 3]], ['heures', [3, 3, 1]], ['rounds', [1, 0, 0]]] as const)('« %s » : ce qui reste après deux Rounds, une heure, puis cinq heures hors combat', (cadence, attendu) => {
    extenueSous(cadence);
    const restes = [2 * TIME_COST.combatRound, 60 - 2 * TIME_COST.combatRound, 4 * 60].map((minutes) => {
      banc.getState().avancerLeTemps(minutes);
      return pions();
    });
    expect(restes).toEqual(attendu);
    expect(banc.getState().pendingCascade, 'sans Test').toBeNull();
  });

  it.each(CADENCES)('« %s » : un Round de combat n’en retire aucun, sans Test', (cadence) => {
    reglerLaPartie('extenue-recuperation', cadence);
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    draineCascade(banc.getState);
    expect(banc.getState().battle?.over, 'prémisse : le combat tourne').toBeNull();
    poserLEtat(H, COND.extenue, 3, banc.getState().catalogue);
    fireTriggers(banc.getState, H, 'onRoundEnd', { set: banc.setState, deferInteractiveTest: true });
    const apres = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect([stacks(apres, COND.extenue, banc.getState().catalogue), collectRoundEndTestSteps(banc.getState, apres)]).toEqual([3, []]);
  });
});
