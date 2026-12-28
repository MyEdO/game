/**
 * LE GABARIT DE ZONE SOUS LE CURSEUR au noyau (#3059) : `zoneSousLeCurseur` rend les cases et la validité de la pose —
 * zone EN POSE (`placingZoneOf`) ou aperçu du sort de ZdE sélectionné — que le gabarit du plateau peint.
 * Portée et Ligne de Vue : LDB 46 l.121.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { zoneSousLeCurseur } from './combat/incantation';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { spawnEnemy } from './monde/spawn';
import type { Combatant } from '../engine/types';
import { clampZoneTiles, discTiles } from './monde/zones';
import type { Scene } from './monde/scene';
import { PROJECTILE_DE_ZONE, poserLesSorts } from './sortDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { incantationPosee } from './incantation.testkit';

poserLesSorts(PROJECTILE_DE_ZONE);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Arène 20×8, MUR vertical en x=10 percé d'une brèche en y=0 (gabarit de `cast-los.hors-store.test.ts`). */
function wallScene() {
  const w = 20, h = 8;
  const tiles: string[] = new Array(w * h).fill('herbe');
  for (let y = 1; y < h; y++) tiles[y * w + 10] = 'mur';
  return { id: 's', dimensions: { w, h }, layers: [{ z: 0, tiles }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene;
}

/** Lanceuse en (2,0), Force Mentale `fm`, au tour de jeu ; `PROJECTILE_DE_ZONE` sélectionné, sans modale. */
function poser(fm: number, battle: Record<string, unknown> = {}): Combatant {
  const w = herosDeScenario(idsDeTest, 'sorcier');
  w.pos = { x: 2, y: 0 };
  w.characteristics['force-mentale'] = fm;
  const e = spawnEnemy({ ref: 'humain' }, 'e-1', { x: 16, y: 0 }, sourceDeLaGraine);
  banc.setState({
    mode: 'battle', scene: wallScene(), party: [], pendingCascade: null, pendingSiegeAim: null,
    battle: {
      combatants: [w, e], order: [w.id, 'e-1'], baseOrder: [w.id, 'e-1'], turn: 0, round: 1,
      action: 'incantation', selectedSpellId: PROJECTILE_DE_ZONE.id, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      ...battle,
    } as never,
  });
  return w;
}

/** Les cases du disque qui tombent dans l'arène. */
const disqueEnScene = (centre: { x: number; y: number }, rayon: number) => clampZoneTiles(discTiles(centre, rayon), wallScene().dimensions);
const sous = (x: number, y: number) => zoneSousLeCurseur(banc.getState, { x, y });

describe('zoneSousLeCurseur — zone en pose (pilonnage)', () => {
  it('portée chiffrée depuis le servant : en deçà valide, au-delà invalide', () => {
    const w = poser(40, { action: null, selectedSpellId: null });
    banc.setState({ pendingSiegeAim: { gunnerId: w.id, weaponUid: 'canon', radius: 2, rangeTiles: 5 } });
    expect(sous(7, 0)).toEqual({ cases: disqueEnScene({ x: 7, y: 0 }, 2), valide: true });
    expect(sous(8, 0)).toEqual({ cases: disqueEnScene({ x: 8, y: 0 }, 2), valide: false });
  });

  it('sans cap de portée, tout point vaut, même hors de vue (AA 10 l.169 ; DPG 27 l.38)', () => {
    const w = poser(40, { action: null, selectedSpellId: null });
    banc.setState({ pendingSiegeAim: { gunnerId: w.id, weaponUid: 'canon', radius: 1, rangeTiles: null } });
    expect(sous(16, 0)).toEqual({ cases: disqueEnScene({ x: 16, y: 0 }, 1), valide: true });
    expect(sous(16, 4)).toEqual({ cases: disqueEnScene({ x: 16, y: 4 }, 1), valide: true });
  });
});

describe('zoneSousLeCurseur — aperçu du sort de ZdE sélectionné', () => {
  it('à portée et en vue : valide ; derrière le mur : invalide', () => {
    poser(40);
    expect(sous(16, 0)).toEqual({ cases: disqueEnScene({ x: 16, y: 0 }, 1), valide: true });
    expect(sous(16, 4)).toEqual({ cases: disqueEnScene({ x: 16, y: 4 }, 1), valide: false });
  });

  it('hors de portée (Force Mentale 20) : invalide', () => {
    poser(20);
    expect(sous(12, 0)).toEqual({ cases: disqueEnScene({ x: 12, y: 0 }, 0), valide: true });
    expect(sous(13, 0)).toEqual({ cases: disqueEnScene({ x: 13, y: 0 }, 0), valide: false });
  });

  it('aucun gabarit : modale ouverte, hors combat, autre action, ou tour d’un non-héros', () => {
    poser(40);
    banc.setState({ ...incantationPosee({} as never) });
    expect(sous(4, 0)).toBeNull();
    poser(40);
    banc.setState({ mode: 'exploration' });
    expect(sous(4, 0)).toBeNull();
    poser(40, { action: 'attack' });
    expect(sous(4, 0)).toBeNull();
    poser(40, { turn: 1 });
    expect(sous(4, 0)).toBeNull();
  });
});
