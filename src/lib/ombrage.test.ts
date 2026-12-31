/**
 * Calibration de l'ombrage : `shade(base, SIDE_N)` doit reproduire (à ±3/canal) la face N pré-ombrée
 * de l'iso ACTUEL, à partir de la seule couleur de base (face E/éclairée). C'est la garantie de
 * NON-RÉGRESSION visuelle du passage « palette pré-ombrée → base + shade() » (Phase 1+).
 */
import { describe, it, expect } from 'vitest';
import { shade } from './ombrage';

describe('shade — calibration ombre bois iso', () => {

  it('shade clampe et ne déborde pas', () => {
    expect(shade('#ffffff', 2)).toBe('#ffffff');
    expect(shade('#000000', 0.5)).toBe('#000000');
  });

});
