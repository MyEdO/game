/** Le Bouton Brûlant de Katarina Briesach (MyEdO/game#7699) : son toucher met le feu sans blesser, et il corrompt qui le porte.
 *  ACE 88 l.21-35 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { attackTestOf } from '../engine/modeDeCombat';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Combatant, SkillInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { resolveAttack } from './combat/resolution';
import { PASSE } from './laissezPasser.testkit';
import type { BattleState } from './etatDeBataille';
import { jeterLeD100 } from './battleRng.testkit';
import { corruptionsDues } from './corruptionDue.testkit';
import { emptyScene } from './monde/sceneNeuve';

const BOUTON = 'bouton-brulant';
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ graine: 7699 }); });

/** Katarina et son bouton, en main ou au fond du sac. */
function porteur(equipped = true): Combatant {
  const h = combattantDeTest({
    id: 'katarina', label: 'Katarina', camp: 'groupe', wounds: blessuresDeBase(20), pos: { x: 4, y: 4 }, characteristics: { 'capacite-de-combat': 55, force: 45 } as Combatant['characteristics'],
    skills: [{ id: 'corps-a-corps', spec: 'bagarre', characteristic: 'capacite-de-combat', advances: 40 } as SkillInstance], items: [{ ...itemFromTrappingById(BOUTON, idsDeTest)!, equipped }],
  });
  if (equipped) recomputeLoadout(h);
  return h;
}

describe('le Bouton Brûlant (ACE 88 l.35)', () => {
  it('touche par un Test opposé de Corps à corps (Bagarre) : un État En flammes, aucune Blessure', () => {
    const [h, e] = [porteur(), combattantDeTest({ id: 'e', label: 'E', camp: 'ennemis', important: true, wounds: blessuresDeBase(20), pos: { x: 5, y: 4 }, characteristics: { 'capacite-de-combat': 5, agilite: 5, endurance: 30 } as Combatant['characteristics'] })];
    const arme = h.weapons.find((w) => w.trappingId === BOUTON) ?? h.weapons[0];
    expect(attackTestOf(h, arme, 'melee', { cat: catalogueDuProcessus() })).toMatchObject({ skill: { id: 'corps-a-corps', spec: 'bagarre' } });
    banc.setState({ battle: { combatants: [h, e], order: [h.id, e.id], baseOrder: [h.id, e.id], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState, mode: 'battle', scene: emptyScene('s', 10, 10), party: [h] });
    const cible = () => banc.getState().battle!.combatants.find((c) => c.id === 'e')!;
    let res = resolveAttack(banc.getState, h, cible(), arme, jeterLeD100)!.res;
    for (let i = 0; i < 30 && (!res.hit || res.critical); i++) res = resolveAttack(banc.getState, h, cible(), arme, jeterLeD100)!.res;
    expect(res.hit, 'une touche sans Coup Critique').toBe(true);
    applyAttackResult(banc.getState, banc.setState, h, cible(), arme, res, { suite: { passe: PASSE } });
    draineCascade(banc.getState);
    expect([cible().wounds.current, cible().conditions?.find((c) => c.id === 'en-flammes')?.value]).toEqual([20, 1]);
  });

  it.each([[true, ['mineure']], [false, []]])('au doigt ou en main %j, un jour l’expose à %j', (equipped, niveaux) => {
    const h = porteur(equipped);
    banc.setState({ party: [h] });
    const { gameTime } = banc.getState();
    banc.setState({ lastUpkeepDay: dayIndex(gameTime), lastNightDay: dayIndex(gameTime) });
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    const s = banc.getState();
    expect(corruptionsDues(s).flatMap((p) => (p?.heroId === h.id && 'niveau' in p ? [p.niveau] : []))).toEqual(niveaux);
  });

  it('se lit au Compendium, aux mains de Katarina', () => {
    const cat = catalogueDuProcessus();
    expect(entreeDe('trappings', BOUTON, cat)?.descRef).toBeDefined();
    expect(entreeDe('creatures', 'katarina-briesach', cat)?.trappings).toContainEqual({ id: BOUTON });
  });
});
