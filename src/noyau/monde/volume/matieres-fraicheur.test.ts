import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { couleurDeMatiere, matieresDeDecor, propMaterial, reliefMaterial, roofMaterial } from './matieres';
import { MISSING_ID, MISSING_TONE } from './missing';

const catalogue = (color: string, pente: string, face: string) => catalogueDeTest({
  'materials.json': [
    { type: 'materials', id: 'toit-du-banc', label: 'Couverture du banc', domain: 'roof', N: pente },
    { type: 'materials', id: 'relief-du-banc', label: 'Relief du banc', domain: 'relief', face },
    { type: 'materials', id: 'decor-du-banc', label: 'Décor du banc', domain: 'prop', couleur: color, roughness: 0.5, metalness: 0 },
  ],
});

describe('matières de rendu', () => {
  it('résout les trois domaines sous le catalogue reçu à chaque lecture', () => {
    const a = catalogue('#001100', '#002200', '#003300');
    const b = catalogue('#110000', '#220000', '#330000');

    for (const [cat, decor, couverture, relief] of [
      [a, '#001100', '#002200', '#003300'],
      [b, '#110000', '#220000', '#330000'],
      [a, '#001100', '#002200', '#003300'],
    ] as const) {
      expect(propMaterial('decor-du-banc', cat).couleur).toBe(decor);
      expect(roofMaterial('toit-du-banc', cat).N).toBe(couverture);
      expect(reliefMaterial('relief-du-banc', cat).face).toBe(relief);
      expect(couleurDeMatiere({ domain: 'roof', id: 'toit-du-banc', part: 'soffite' }, cat)).toBe(couverture);
      expect(matieresDeDecor(cat)).toEqual(['prop--decor-du-banc']);
    }
  });

  it('résout la matière dans le domaine demandé et garde le repli visible', () => {
    const cat = catalogue('#001100', '#002200', '#003300');
    expect(propMaterial('toit-du-banc', cat).id).toBe(MISSING_ID);
    const inconnue = roofMaterial('toit-du-banc', catalogueDeTest({}));
    expect(inconnue.id).toBe(MISSING_ID);
    expect([inconnue.N, inconnue.E, inconnue.S, inconnue.O]).toEqual(Array(4).fill(MISSING_TONE));
  });
});
