/**
 * LA NOYADE HORS COMBAT (op `noyade`) : qu'une étreinte tienne un héros sous l'eau, il lutte Round après Round au Test
 * opposé de l'Empoignade, perd ses Blessures, puis Conscience, puis la vie ; un compagnon plonge pour l'inconscient.
 * LDB 16 l.66 ; LDB 18 l.342-344 ; SYL 09 l.145
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { hasCondition } from '../engine/conditions';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import type { CascadeStep } from './pendings/cascade';
import { draineEtapes } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();

const heros = (id: string, force: number): Combatant => {
  const c = combattantDeTest({ id, label: id, camp: 'groupe' });
  return { ...c, characteristics: { ...c.characteristics, force, endurance: 20 } };
};
const etat = (id: string, nom: string) => hasCondition(get().party.find((h) => h.id === id)!, nom, get().catalogue);

/** Le premier héros happé, tenu par `pions` d'Empêtré à la Force 45, puis noyé, les dés des mains à `mains` ; les étapes
 *  jouées, chaque lutteur au dé `lutte`. */
function happer(party: Combatant[], pions: number, mains: number, lutte: number) {
  banc.setState({ party });
  poserLesBlessures(get().party[0], { ...get().party[0].wounds, current: 3 });
  let etapes: CascadeStep[] = [];
  lesDesA(5, mains, () => {
    applyEffects(get, banc.setState, [
      { type: 'ops', on: 'heros', heroId: party[0].id, ops: [{ op: 'condition', id: { id: 'empetre' }, value: pions, escapeStrength: 45 }] },
      { type: 'ops', on: 'heros', heroId: party[0].id, ops: [{ op: 'noyade', etat: { id: 'empetre' } }] },
    ]);
    etapes = draineEtapes(get, 40, (e) => (e.kind === 'lutteContreLaNoyade' ? lutte : undefined));
  });
  return etapes.map((e) => [e.kind, e.actorId]);
}
const LUTTE = 'lutteContreLaNoyade';

describe('la lutte sous l’eau', () => {
  it('le Test opposé gagné délie l’étreinte : le héros reprend son souffle, rien de plus ne se joue', () => {
    expect(happer([heros('rolf', 60)], 1, 99, 1)).toEqual([[LUTTE, 'rolf']]);
    expect(etat('rolf', 'empetre')).toBe(false);
    expect(get().party[0]).toMatchObject({ wounds: { current: 3 } });
    expect(get().party[0].suffocationCountdown).toBeUndefined();
  });

  it('chaque Round perdu coûte une Blessure, puis Conscience ; le plus fort des siens plonge à sa place (LDB 18 l.344 ; SYL 09 l.145)', () => {
    const etapes = happer([heros('rolf', 30), heros('lise', 25), heros('otto', 40)], 1, 1, 99);
    expect(etapes.slice(0, 4)).toEqual([[LUTTE, 'rolf'], [LUTTE, 'rolf'], [LUTTE, 'rolf'], [LUTTE, 'otto']]);
    expect(etat('rolf', 'inconscient')).toBe(true);
  });

  it('au bout du décompte, il meurt : Bonus d’Endurance Rounds après l’Inconscience (LDB 18 l.344)', () => {
    const etapes = happer([heros('rolf', 30), heros('otto', 40)], 1, 1, 99);
    expect(etapes).toEqual([[LUTTE, 'rolf'], [LUTTE, 'rolf'], [LUTTE, 'rolf'], [LUTTE, 'otto'], [LUTTE, 'otto']]);
    expect(get().party[0].dead).toBeTruthy();
  });

  it('seul et inconscient, personne ne lutte : le décompte court sans Test', () => {
    expect(happer([heros('rolf', 30)], 1, 1, 99)).toEqual([[LUTTE, 'rolf'], [LUTTE, 'rolf'], [LUTTE, 'rolf']]);
    expect(get().party[0].dead).toBeTruthy();
  });

  it('sans étreinte, personne ne se noie', () => {
    banc.setState({ party: [heros('rolf', 30)] });
    applyEffects(get, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'rolf', ops: [{ op: 'noyade', etat: { id: 'empetre' } }] }]);
    expect(get().pendingCascade).toBeNull();
    expect(get().party[0].suffocationCountdown).toBeUndefined();
  });
});
