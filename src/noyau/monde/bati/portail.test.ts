import { describe, expect, it } from 'vitest';
import { atelierDeBati } from './atelier';
import { poserPortail } from './portail';

describe('le dormant d’un portail', () => {
  const faces = (modele: Parameters<typeof poserPortail>[1]['modele'], pierre: number) => {
    const a = atelierDeBati();
    poserPortail(a, { type: 'portail', modele, cote: 0, x: 0, largeurM: 2.6, hauteurM: 2.7, teinte: '#6a4930' }, 4, pierre);
    return a.pieces.flatMap((p) => p.faces);
  };
  /** Le nombre de faces que le changement de pierre éclaircit. */
  const changees = (modele: Parameters<typeof faces>[0]) => {
    const claire = faces(modele, 0xe0e0e0), sombre = faces(modele, 0x303030);
    return claire.filter((f, i) => Math.max(...f.lin) > 1.5 * Math.max(...sombre[i].lin)).length;
  };
  it.each(['panneaux', 'ferree'] as const)('%s : prend la pierre de sa maison', (modele) => {
    expect(changees(modele)).toBeGreaterThan(0);
    expect(changees(modele)).toBe(faces(modele, 0x808080).length);
  });
  it('lames : reste de bois', () => {
    expect(faces('lames', 0x808080).length).toBeGreaterThan(0);
    expect(changees('lames')).toBe(0);
  });
});
