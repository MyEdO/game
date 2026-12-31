import { describe, it, expect } from 'vitest';
import { maniementDeLaForme } from '../engine/items/maniement';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Id } from '../data/schemas/grammaire/ref';
import type { RACINE_D_APPARENCE } from '../data/schemas/grammaire/sousListes';

const RACINE = 'animation-temoin-racine' as Id<'apparence', typeof RACINE_D_APPARENCE>;
const VARIANTE = 'animation-temoin-variante';
const FORME_MUETTE = 'animation-temoin-sans-maniement';

const apparences: NonNullable<LivreDeTest['apparences.json']> = [
  { type: 'apparences', id: RACINE, label: 'Forme témoin', maniement: 'hampe' },
  { type: 'apparences', id: VARIANTE, label: 'Variante témoin', shape: { id: RACINE } },
  { type: 'apparences', id: FORME_MUETTE, label: 'Forme sans maniement' },
];

const cat = catalogueDeTest({ 'apparences.json': apparences });

describe('maniementDeLaForme', () => {
  it('résout la racine d’une variante sous chaque catalogue', () => {
    const autre = catalogueDeTest({
      'apparences.json': [{ type: 'apparences', id: RACINE, label: 'Autre racine', maniement: 'lourde2m' }, apparences[1]],
    });
    expect(maniementDeLaForme(RACINE, cat)).toBe('hampe');
    expect(maniementDeLaForme(VARIANTE, autre)).toBe('lourde2m');
    expect(maniementDeLaForme(VARIANTE, cat)).toBe('hampe');
    expect(maniementDeLaForme(FORME_MUETTE, cat)).toBeUndefined();
    expect(maniementDeLaForme('animation-inconnue', cat)).toBeUndefined();
  });
});
