/**
 * `onCrit` à chaque Blessure critique non létale, avec son origine ; le filtre `coupCritique` réserve un
 * effet au Coup Critique (`estUnCoupCritique`). LDB 62 l.246-248 ; AA 49 l.11 ; #1595 C6.
 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import type { Combatant, Weapon } from '../engine/types';
import { applyAttackResult } from './combat/toucheDuCoup';
import type { AttackResult } from '../engine/modeDeCombat';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST, coupDeTest } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Un arc qui porte Taillade (toute Blessure critique) et Empaleuse (le seul Coup Critique). */
function arcTailladeEmpaleuse(): Weapon {
  const arc = weaponFromItem(itemFromTrappingById('arc', idsDeTest)!);
  return { ...arc, qualities: [...(arc.qualities ?? []), { id: 'taillade', value: 1 }, { id: 'empaleuse' }] };
}

const munitions = (c: Combatant | undefined): number => c?.conditions?.find((x) => x.id === 'munition-logee')?.value ?? 0;

describe('onCrit : chaque Blessure critique non létale, le filtre coupCritique au seul Coup Critique (#1595 C6)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null });
    banc.getState().ensemencerLeTirage(7);
  });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 14, y: 10 };
    E.important = true; // LDB 18 l.44 : hors Mort subite
    poserLesBlessures(E, blessuresDeBase(30, 30, E));
    poserLElan(H, 3);
    return { H, E };
  }

  const cible = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id);

  /** Draine la cascade du coup ; rend l'offre de Taillade si elle s'est ouverte. */
  function offreDeTaillade() {
    for (let i = 0; i < 20 && banc.getState().pendingCascade; i++) {
      const pc = banc.getState().pendingCascade!;
      const cur = pc.participants[pc.cursor];
      if (cur?.kind === 'choixDeclenche') return cur;
      avanceEtapeCascade(banc.getState);
    }
    return undefined;
  }

  const touche = (over: Partial<AttackResult>): AttackResult => coupDeTest(true, {
    attackerRoll: 44, netSL: 4, location: 'corps',
    damage: 6, woundsLost: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, ...over,
  });

  it('Blessure critique de DÉPASSEMENT : Taillade joue, la munition ne se loge pas (LDB 62 l.248 ; AA 49 l.11)', () => {
    const { H, E } = setup();
    poserLesBlessures(E, { ...E.wounds, current: 2 });
    applyAttackResult(banc.getState, banc.setState, H, E, arcTailladeEmpaleuse(), touche({ woundsLost: 3 }), { suite: { passe: PASSE } });
    expect(offreDeTaillade(), 'onCrit n’est pas parti sur la Blessure critique du dépassement').toBeDefined();
    expect(munitions(cible(E.id)), 'Empaleuse a logé sa munition hors Coup Critique').toBe(0);
  });

  it('COUP CRITIQUE : Taillade joue et la munition se loge (LDB 62 l.246-248)', () => {
    const { H, E } = setup();
    applyAttackResult(banc.getState, banc.setState, H, E, arcTailladeEmpaleuse(), touche({ critical: true, critLocation: 'corps' }), { suite: { passe: PASSE } });
    expect(offreDeTaillade()).toBeDefined();
    expect(munitions(cible(E.id))).toBe(1);
  });

  it('Poings d’ignominie : maladie au seul Coup Critique, rien au dépassement (VDM 78 l.125, l.129)', () => {
    const poings = () => weaponFromItem(itemFromTrappingById('poings-d-ignominie', idsDeTest)!);
    let { H, E } = setup(); E.pos = { x: 11, y: 10 }; poserLesBlessures(E, { ...E.wounds, current: 2 });
    applyAttackResult(banc.getState, banc.setState, H, E, poings(), touche({ woundsLost: 3 }), { suite: { passe: PASSE } });
    draineCascade(banc.getState);
    expect(cible(H.id)?.diseases ?? [], 'le dépassement a déclenché la malédiction').toEqual([]);
    ({ H, E } = setup()); E.pos = { x: 11, y: 10 };
    applyAttackResult(banc.getState, banc.setState, H, E, poings(), touche({ critical: true, critLocation: 'corps' }), { suite: { passe: PASSE } });
    draineCascade(banc.getState);
    expect(cible(H.id)?.diseases?.length).toBe(1);
  });
});
