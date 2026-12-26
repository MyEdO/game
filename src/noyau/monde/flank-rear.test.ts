import { describe, it, expect } from 'vitest';
import { isFlankOrRear } from './combatGeometry';
import { DIR8_DELTA, type Dir8 } from '../../geometry/dir8';

// Flanc/dos (LDB 14 l.62) : front = orientation du défenseur ±45° (3 dir. avant) ; flanc/dos = les 5 autres.
const vers = (d: Dir8) => ({ x: DIR8_DELTA[d].gx, y: DIR8_DELTA[d].gy });

describe('isFlankOrRear — attaque dans le dos ou sur les côtés (LDB 14 l.62)', () => {
  it('défenseur face au N : attaque depuis le N (front) → NON', () => {
    expect(isFlankOrRear('N', vers('N'))).toBe(false);
  });
  it('défenseur face au N : attaque depuis NE/NO (avant ±45°) → NON', () => {
    expect(isFlankOrRear('N', vers('NE'))).toBe(false);
    expect(isFlankOrRear('N', vers('NO'))).toBe(false);
  });
  it('défenseur face au N : attaque depuis E/O (flanc, écart 2) → OUI', () => {
    expect(isFlankOrRear('N', vers('E'))).toBe(true);
    expect(isFlankOrRear('N', vers('O'))).toBe(true);
  });
  it('défenseur face au N : attaque depuis S/SE/SO (dos) → OUI', () => {
    expect(isFlankOrRear('N', vers('S'))).toBe(true);
    expect(isFlankOrRear('N', vers('SE'))).toBe(true);
    expect(isFlankOrRear('N', vers('SO'))).toBe(true);
  });
  it('symétrique sur une autre orientation (E)', () => {
    expect(isFlankOrRear('E', vers('E'))).toBe(false); // front
    expect(isFlankOrRear('E', vers('NE'))).toBe(false); // avant
    expect(isFlankOrRear('E', vers('N'))).toBe(true); // flanc
    expect(isFlankOrRear('E', vers('O'))).toBe(true); // dos
  });
});
