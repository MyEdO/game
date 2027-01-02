import { describe, expect, it } from 'vitest';
import type { PoseDuPied } from './appuis.ts';
import { mesurerAncrage } from './ancrage.ts';

function cycle(): PoseDuPied[] {
  return [0, .1, 0].flatMap((x, t): PoseDuPied[] => [
    { t, clip: 'walk', pied: 'base', racine: [0, 0, 0], os: [0, .1, 0], sommets: [[0, 0, 0]] },
    { t, clip: 'walk', pied: 'bout', racine: [0, 0, 0], os: [x, 1, 0], sommets: [[x, 1.1, 0]] },
  ]);
}
function modifier(indice: number, patch: Partial<PoseDuPied>) {
  const poses = cycle();
  poses[indice] = { ...poses[indice], ...patch };
  return mesurerAncrage(poses).ecarts.map(e => e.code);
}

describe('extrémité libre d’un corps ancré', () => {
  it('mesure un mouvement sur place, au sol, avec retour de la peau à l’origine', () => {
    expect(mesurerAncrage(cycle())).toMatchObject({ ecarts: [], mesures: [{ vitesseAuSol: 0, pieds: [],
      ancrage: { os: 'base', extremite: 'bout', contactMax: 0, derive: 0, course: .1, raccord: 0 } }] });
  });
  it('écarte les déplacements du socle et toute perte de contact', () => {
    expect(modifier(2, { racine: [.01, 0, 0] })).toContain('ancrage-mobile');
    expect(modifier(2, { os: [.01, .1, 0] })).toContain('ancrage-mobile');
    expect(modifier(2, { sommets: [[.1, 0, 0]] })).toContain('ancrage-mobile');
    expect(modifier(2, { sommets: [[0, .1, 0]] })).toContain('souche-hors-sol');
  });
  it('exige un mouvement de l’os et des sommets et le raccord du geste', () => {
    expect(modifier(3, { sommets: [] })).toContain('ancrage-sans-surface');
    expect(modifier(3, { sommets: [[0, 1.1, 0]] })).toContain('extremite-immobile');
    expect(modifier(3, { os: [0, 1, 0] })).toContain('extremite-immobile');
    expect(modifier(5, { sommets: [[.1, 1.1, 0]] })).toContain('ancrage-discontinu');
  });
});
