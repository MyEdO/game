import { beforeEach, describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc } from '../banc.testkit';
import { LIVRE_DES_EMPREINTES } from './sceneRulesCatalogue.testkit';
import { occupied } from './combatGeometry';
import { displaceSmaller } from '../combatPlacement';
import { occupiesTile, footprintN } from './footprint';
import type { BattleState } from '../etatDeBataille';
import type { Scene } from './scene';
import type { Combatant } from '../../engine/types';
import type { SizeCategory } from '../../engine/size';
import { combattantDeTest, blessuresDeBase } from '../../engine/combattantDeTest.testkit';

const CAT = catalogueDeTest(LIVRE_DES_EMPREINTES);
// Les lecteurs du flux de combat consultent le catalogue tenu par la partie.
beforeEach(() => { ouvrirLeBanc({ catalogue: CAT, etat: { gameTime: 0 } }); });

const flatScene = (w: number, h: number): Scene =>
  ({ id: 's', label: 's', dimensions: { w, h }, ambiance: 'exterieur', layers: [{ z: 0, tiles: new Array(w * h).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} }) as unknown as Scene;

// occupied() = tuiles bloquant le déplacement d'un mover : empreinte (LDB 15 l.12) de chaque autre
// combattant, SAUF ceux de Taille strictement inférieure (« dégagés du chemin », LDB 85 l.374).
const mk = (id: string, x: number, y: number, size?: SizeCategory): Combatant =>
  combattantDeTest({ id, label: id, pos: { x, y }, size, wounds: blessuresDeBase(10), conditions: [] });
const battle = (cs: Combatant[]): BattleState => ({ combatants: cs, order: [], turn: 0 }) as unknown as BattleState;

describe('occupied — empreinte + relativité de Taille au déplacement', () => {
  it('un mover plus GRAND ignore les combattants plus petits (dégagés du chemin, LDB 85 l.374)', () => {
    const big = mk('big', 0, 0, 'grande');
    const small = mk('small', 5, 5, 'moyenne');
    expect(occupied(null, battle([big, small]), big, CAT).has('5,5')).toBe(false);
  });

  it('un mover plus PETIT est bloqué par TOUTE l’empreinte d’un plus grand (2×2)', () => {
    const big = mk('big', 5, 5, 'grande'); // occupe 5..6 × 5..6
    const small = mk('small', 0, 0, 'moyenne');
    const blocked = occupied(null, battle([big, small]), small, CAT);
    expect(blocked.has('5,5')).toBe(true);
    expect(blocked.has('6,5')).toBe(true);
    expect(blocked.has('5,6')).toBe(true);
    expect(blocked.has('6,6')).toBe(true);
  });

  it('Taille égale : les combattants se bloquent mutuellement', () => {
    const a = mk('a', 0, 0, 'moyenne');
    const z = mk('z', 5, 5, 'moyenne');
    expect(occupied(null, battle([a, z]), a, CAT).has('5,5')).toBe(true);
  });

  it('argument id (legacy/tests) : aucun filtrage de Taille — tout bloque', () => {
    const big = mk('big', 0, 0, 'grande');
    const small = mk('small', 5, 5, 'moyenne');
    expect(occupied(null, battle([big, small]), 'big', CAT).has('5,5')).toBe(true);
  });
});

describe('displaceSmaller — un grand dégage les plus petits de son empreinte (LDB 85 l.374)', () => {
  it('pousse une créature plus petite sous l’empreinte vers une case libre hors-empreinte', () => {
    const big = mk('big', 5, 5, 'grande'); // occupe 5..6 × 5..6
    const small = mk('small', 6, 6, 'moyenne'); // SOUS l’empreinte du grand
    const b = battle([big, small]);
    const get = (() => ({ battle: b, scene: flatScene(12, 12), party: [], possessions: [] })) as unknown as () => GameStateLike;
    expect(displaceSmaller(get as never, (() => {}) as never, big)).toBe(true);
    expect(occupiesTile(big.pos!, footprintN(big, CAT), small.pos!.x, small.pos!.y)).toBe(false); // plus sous le grand
  });
  it('ne touche pas une créature de Taille égale/supérieure', () => {
    const big = mk('big', 5, 5, 'grande');
    const peer = mk('peer', 6, 6, 'grande');
    const b = battle([big, peer]);
    const get = (() => ({ battle: b, scene: flatScene(12, 12), party: [], possessions: [] })) as unknown as () => GameStateLike;
    displaceSmaller(get as never, (() => {}) as never, big);
    expect(peer.pos).toEqual({ x: 6, y: 6 }); // inchangé
  });
});

type GameStateLike = { battle: BattleState; scene: Scene };
