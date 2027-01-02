/** Un corps qu'un effet fait grandir tient l'empreinte de sa Taille courante, et se pose où elle tient. LDB 85 l.342-344 ; LDB 15 l.12 ; LDB 48 l.23 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { chebyshev } from '../engine/grid';
import type { SizeCategory } from '../engine/size';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seChevauchent } from './monde/combatGeometry';
import { footprintN } from './monde/footprint';
import { pointDeVueDe } from './monde/lineOfSight';
import { terrainsFermesA } from './monde/passages';
import { type Scene } from './monde/scene';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const forme = (taille: SizeCategory) => ({ label: 'Forme', bonus: 0, duration: { scale: 'rounds', rounds: 3 }, grantedTrait: { id: 'taille', arg: taille } }) as unknown as NonNullable<Combatant['activeEffects']>[number];
const druide = () => banc.getState().battle!.combatants[0];
/** Pose le druide en (4, 4), et son voisin en `voisin`. */
function poser(voisin: { x: number; y: number }, scene: Scene = emptyScene('plaine', 12, 12)): void {
  const combatants = [combattantDeTest({ id: 'druide', camp: 'groupe', pos: { x: 4, y: 4 } }), combattantDeTest({ id: 'voisin', camp: 'ennemis', pos: voisin })];
  banc.setState({ scene, battle: { combatants, order: combatants.map((c) => c.id), turnIdx: 0, round: 1, zones: [], log: [], over: null, phase: 'active' } } as never);
}
/** Le druide prend la Taille `taille`, ou reprend la sienne. */
const devenir = (taille: SizeCategory | null) => banc.setState((s) => ({
  battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'druide' ? { ...c, activeEffects: taille ? [forme(taille)] : [] } : c)) },
}));

describe('l’empreinte suit la Taille courante', () => {
  it('le temps de l’effet, sur ses cases, à la vue et aux passages bas', () => {
    poser({ x: 9, y: 9 });
    const cat = banc.getState().catalogue, mesures = () => [footprintN(druide(), cat), pointDeVueDe(druide(), druide().pos!).size, terrainsFermesA(druide(), cat, false)?.has('passage-bas') ?? false];
    expect(mesures()).toEqual([1, 'moyenne', false]);
    devenir('grande');
    expect([...mesures(), druide().pos]).toEqual([2, 'grande', true, { x: 4, y: 4 }]);
    devenir(null);
    expect([...mesures(), druide().pos]).toEqual([1, 'moyenne', false, { x: 4, y: 4 }]);
  });

  it('grandi sur un voisin, il se pose à la place libre la plus proche ; le voisin ne bouge pas', () => {
    poser({ x: 5, y: 5 });
    devenir('grande');
    const { scene, catalogue, battle } = banc.getState();
    expect(seChevauchent(scene!, druide(), battle!.combatants[1], catalogue)).toBe(false);
    expect([footprintN(druide(), catalogue), battle!.combatants[1].pos]).toEqual([2, { x: 5, y: 5 }]);
    expect(chebyshev(druide().pos!, { x: 4, y: 4 })).toBe(1);
  });

  it('entre deux murs, il se serre', () => {
    const scene = emptyScene('couloir', 12, 12);
    scene.layers[0].tiles = scene.layers[0].tiles.map((t, i) => (Math.floor(i / 12) === 4 ? t : 'mur'));
    poser({ x: 9, y: 4 }, scene);
    devenir('grande');
    expect([druide().pos, footprintN(druide(), banc.getState().catalogue)]).toEqual([{ x: 4, y: 4, cote: 1 }, 1]);
  });
});
