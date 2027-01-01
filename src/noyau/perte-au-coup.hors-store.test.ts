/**
 * #7055 — l'effet `onWoundLoss` du porteur se joue une fois au coup d'arme et au Projectile magique qui le blessent, jamais au coup
 * qui ne blesse pas. LDB 85 l.310 ; CRB 115 l.74
 */
import { describe, expect, it } from 'vitest';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { stacks } from '../engine/pionsDEtat';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const FAROUCHE = {
  id: 'farouche-de-test', type: 'traits', label: 'Farouche', source: sourceDuCoeur('4e'),
  effects: [{ trigger: 'onWoundLoss', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'brise' } }] } } }],
};
const LAME = { uid: 'lame', id: 'lame', label: 'Lame', type: 'melee', damage: 0, qualities: [] } as unknown as Weapon;
const coup = (woundsLost: number): AttackResult => (naitreLaTouche({
  attackerRoll: 21, netSL: 1, location: 'corps', damage: woundsLost ? woundsLost + 5 : 1, woundsLost,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee'));

describe.each(['4e', '5e'] as const)('au cœur %s', (coeur) => {
  function duel() {
    const cat = composer(
      { ...BIBLIOTHEQUE, 'traits.json': [...BIBLIOTHEQUE['traits.json'] as object[], FAROUCHE] },
      { regles: {}, ...(coeur === '5e' ? { coeur } : {}) },
    );
    const banc = ouvrirLeBanc({ desFixes: true, cadence: 'manuel', catalogue: cat });
    const cible = blesseDeTest(12, { id: 'c', camp: 'groupe', traits: [{ id: 'farouche-de-test' }], pos: { x: 2, y: 1 } });
    const attaquant = combattantDeTest({ id: 'a', camp: 'ennemis', important: true, porteurDeFiche: FICHE_DE_TEST, pos: { x: 1, y: 1 } });
    banc.setState({ scene: emptyScene('duel'), party: [cible], mode: 'battle', battle: {
      combatants: [attaquant, cible], order: ['a', 'c'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } });
    const lu = (): Combatant => garanti(banc.getState().battle?.combatants.find((c) => c.id === 'c'), 'c', 'cible');
    return { banc, cible, attaquant, cat, lu };
  }

  it.each([[3, 1], [0, 0]] as const)('un coup d’arme à %i Blessures le joue %i fois', (blessures, fois) => {
    const { banc, cible, attaquant, cat, lu } = duel();
    applyAttackResult(banc.getState, banc.setState, attaquant, cible, LAME, coup(blessures), { suite: { passe: PASSE } });
    expect([12 - lu().wounds.current, stacks(lu(), 'brise', cat)]).toEqual([blessures, fois]);
  });

  it('un Projectile magique qui blesse le joue une fois', () => {
    const { banc, cible, attaquant, cat, lu } = duel();
    const sort = garanti(entreeDe('spells', 'carreau', cat), 'carreau', 'Sort');
    const incantation: CastResult = { cast: true, roll: 56, target: 90, sl: drFixe(4), isCritical: false, isFumble: false };
    applyCast(banc.getState, banc.setState, PASSE, attaquant, [cible], sort, evaluateMissile(attaquant, cible, sort, incantation, undefined, undefined, cat), true);
    draineEtapes(banc.getState, 10, poseSurDeNonTombe(99));
    expect(lu().wounds.current).toBeLessThan(12);
    expect(stacks(lu(), 'brise', cat)).toBe(1);
  });
});
