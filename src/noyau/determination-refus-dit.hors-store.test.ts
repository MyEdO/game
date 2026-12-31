/**
 * Détermination « Retirez un État » (`LDB 17 l.61`) : le geste `depenserLaDetermination` lit le verdict
 * `refusDeDetermination`, celui du gate `determination-en-reserve` — ouvert à tout porteur (PNJ compris),
 * et son refus se DIT au siège qui pilote le porteur.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { stacks } from '../engine/pionsDEtat';
import { projeterLesEtats } from '../engine/conditions';
import { refusDeDetermination } from '../engine/porteeDUnTest';
import type { Combatant, ConditionInstance } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function setup() {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp !== 'groupe')!;
  return { H, E };
}

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

describe('depenserLaDetermination — verdict `refusDeDetermination` (LDB 17 l.61)', () => {
  it('PNJ à Détermination 2, Sonné ×2 : un pion retiré, un point débité', () => {
    const { E } = setup();
    E.resolve = 2;
    projeterLesEtats(E, [{ id: 'sonne', value: 2 }] as ConditionInstance[]);
    banc.getState().depenserLaDetermination(E.id, 'retirerUnEtat', 'sonne');
    expect(stacks(vivant(E.id), 'sonne')).toBe(1);
    expect(vivant(E.id).resolve).toBe(1);
  });

  it('héros piloté à Détermination 0 : le refus est DIT, rien ne bouge', () => {
    const { H } = setup();
    H.resolve = 0;
    projeterLesEtats(H, [{ id: 'sonne', value: 1 }] as ConditionInstance[]);
    expect(refusDeDetermination(vivant(H.id), 'sonne', banc.getState().catalogue)).toEqual({ motif: 'sansDetermination' });
    banc.getState().depenserLaDetermination(H.id, 'retirerUnEtat', 'sonne');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'sansDetermination' });
    expect(stacks(vivant(H.id), 'sonne')).toBe(1);
  });

  it('héros piloté, État non porté : le refus est DIT, le point reste', () => {
    const { H } = setup();
    H.resolve = 1;
    projeterLesEtats(H, []);
    expect(refusDeDetermination(vivant(H.id), 'sonne', banc.getState().catalogue)).toEqual({ motif: 'etatNonPorte' });
    banc.getState().depenserLaDetermination(H.id, 'retirerUnEtat', 'sonne');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'etatNonPorte' });
    expect(vivant(H.id).resolve).toBe(1);
  });
});
