import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { mesurerSuspension, type PoseSuspendue } from './suspension.ts';

function cycle(): PoseSuspendue[] {
  return [0, .1, 0].map((x, t) => ({
    t, versLaRacine: new Matrix4().makeTranslation(0, -x, -t), clip: 'walk', pied: 'pan', racine: [0, x, t], os: [x, 1 + x, t], sommets: [[x, .5 + x, t]],
  }));
}
function modifier(i: number, patch: Partial<PoseSuspendue>) {
  const poses = cycle();
  poses[i] = { ...poses[i], ...patch };
  return mesurerSuspension(poses, 1, .2).ecarts.map(e => e.code);
}

describe('suspension', () => {
  it('mesure la course du pan sans compter l’élévation du corps', () => {
    const { mesures, ecarts } = mesurerSuspension(cycle(), 1, .2);
    expect(ecarts).toEqual([]);
    expect(mesures[0].suspension).toMatchObject({ garde: .2, course: .1, raccord: 0 });
  });
  it('refuse une simple oscillation portée par la racine ou un os sans peau', () => {
    expect(modifier(1, { os: [0, 1.1, 1], sommets: [[0, .6, 1]] })).toContain('suspension-rigide');
    expect(modifier(1, { sommets: [[0, .6, 1]] })).toContain('suspension-rigide');
    expect(modifier(1, { os: [0, 1.1, 1] })).toContain('suspension-rigide');
    expect(modifier(1, { sommets: [] })).toContain('suspension-sans-surface');
  });
  it('contrôle le corps entier au-dessus du sol, la vitesse et les trois raccords', () => {
    const codes = mesurerSuspension(cycle(), 2, 0).ecarts.map(e => e.code);
    expect(codes).toEqual(expect.arrayContaining(['suspension-au-sol', 'vitesse-declaree']));
    expect(modifier(2, { sommets: [[0, .51, 2]] })).toContain('suspension-discontinue');
    expect(modifier(2, { os: [.1, 1, 2] })).toContain('suspension-discontinue');
    expect(modifier(2, { racine: [0, .1, 2] })).toContain('suspension-discontinue');
  });
});
