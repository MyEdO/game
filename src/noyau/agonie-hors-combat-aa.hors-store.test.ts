/** La perte de sang d'Aux Armes hors combat. AA 42 l.5, l.7 ; MyEdO/game#2917 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { hasCondition} from '../engine/conditions';
import { faitsDe } from '../engine/faits';
import { TIME_COST } from '../engine/timeCost';
import type { Combatant } from '../engine/types';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { poser } from './combatDeTest.testkit';
import { COND } from '../engine/etatsNommes';
import { poserLEtat } from '../engine/poseDesEtats';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
const g = () => banc.getState();
const h = (): Combatant => g().party[0];
const pose = (aa: boolean) => catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': aa ? 'aa' : 'ldb' });
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: pose(true), cadence: 'manuel', desFixes: true }); });

/** Un héros à 0 Blessure qui saigne de `pions` pions ; `camarade` le suit. */
function saigne(pions = 1): Combatant {
  const c = combattantDeTest({ id: 'h', camp: 'groupe', fate: 0, characteristics: { endurance: 30 } });
  poserLesBlessures(c, { ...c.wounds, current: 0 });
  poserLEtat(c, COND.hemorragique, pions, g().catalogue, { auteur: null });
  return c;
}
const horsCombat = (c: Combatant): void => banc.setState({ party: [c, combattantDeTest({ id: 'autre', camp: 'groupe' })], battle: null });
const avancer = (rounds: number): void => { g().avancerLeTemps(rounds * TIME_COST.combatRound); };
/** Les Tests de perte de sang joués à `d100`. */
const resister = (d100: number): number => draineCascade(g, 60, ({ de }) => (de ? undefined : d100)).filter((k) => k === 'hemorragieInconscient').length;

describe('hors combat, sous Aux Armes', () => {
  it('chaque Round à 0 Blessure appelle son Test ; réussi, il garde connaissance', () => {
    horsCombat(saigne());
    avancer(3);
    expect(g().pendingCascade?.participants).toMatchObject([{ kind: 'hemorragieInconscient', actorId: 'h', result: null, stake: { key: { kind: 'combat-aa-hemorragie' } } }]);
    expect(resister(10)).toBe(3);
    expect([g().pendingCascade, hasCondition(h(), COND.inconscient, g().catalogue), h().dead ?? false]).toEqual([null, false, false]);
  });

  it('raté, il perd connaissance, puis les Rounds suivants jettent sa mort et non plus ce Test', () => {
    horsCombat(saigne(2));
    const journal = capterLesEntrees(banc);
    avancer(1);
    lesDesA(9, 95, () => expect(resister(95)).toBe(1));
    expect([hasCondition(h(), COND.inconscient, g().catalogue), h().dead ?? false]).toEqual([true, false]);
    lesDesA(1, 1, () => { avancer(1); expect(resister(1)).toBe(0); });
    expect([h().dead, h().deces, faitsDe(journal).filter((f) => f.genre === 'mort').length]).toEqual([true, { genre: 'hemorragie' }, 1]);
  });

  it('sous les Blessures du LDB, nul Test : l’Hémorragique y fait perdre connaissance seul (LDB 16 l.105)', () => {
    banc.recomposer(pose(false));
    horsCombat(saigne());
    avancer(1);
    expect(resister(10)).toBe(0);
  });
});

describe('la minute de la sortie du combat', () => {
  it('la victoire ferme le combat sans Test ; la minute qui suit en joue un, qui la suspend puis la reprend', () => {
    const c = saigne();
    poser(banc, [c, combattantDeTest({ id: 'e', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST })], 'h');
    banc.setState({ party: [c], screen: 'campaign' });
    g().battle!.combatants[1].dead = true;
    checkBattleOver(g, banc.setState);
    draineCascade(g);
    expect(g().battle?.over?.groupe).toBe('victoire');
    g().fenetreFermer('victoire');
    expect(g().battle).toBeNull();
    const avant = g().gameTime;
    avancer(1);
    const joues = resister(10);
    expect([joues, g().gameTime - avant]).toEqual([1, TIME_COST.combatRound]);
    expect(hasCondition(h(), COND.inconscient, g().catalogue)).toBe(false);
  });
});
