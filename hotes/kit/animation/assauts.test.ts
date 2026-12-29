// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import { ASSAUTS, assaut, CHUTE, duel, RAGE, RECEPTIONS, RELEVE, type NomDAssaut } from './assauts';

const noms = Object.keys(ASSAUTS) as NomDAssaut[], ou = { x: 100, sens: -1, echelle: 2 } as const;
const croissants = (temps: readonly (readonly [number, ...unknown[]])[]) => temps.every(([t], i) => i === 0 || t > temps[i - 1][0]);

describe('les assauts du studio', () => {
  it('se suivent dans l’ordre, partent de la garde et y reviennent', () => {
    for (const nom of noms) for (const role of ['porte', 'recoit'] as const) {
      const jeu = ASSAUTS[nom][role];
      expect([nom, role, croissants(jeu), jeu[0][2], jeu[jeu.length - 1][2]]).toEqual([nom, role, true, 'garde', 'garde']);
    }
    for (const jeu of [RAGE, CHUTE, RELEVE, ...Object.values(RECEPTIONS)]) expect(croissants(jeu)).toBe(true);
    expect([CHUTE[CHUTE.length - 1][2], RELEVE[0][2]]).toEqual(['surLeDos', 'surLeDos']);
  });

  it('touchent à l’instant du choc, avancés vers l’autre', () => {
    for (const nom of noms) {
      const au = assaut(nom, 'porte', 5000, ou).find(([ms]) => ms === 5000);
      expect(au, nom).toBeDefined();
      expect(au![1], nom).toBeLessThan(ou.x);
    }
  });

  it('en duel, l’un frappe pendant que l’autre reçoit, chacun son tour, et rien ne part trop tard pour finir', () => {
    const [a, b] = [duel(noms, true, [0, 6000], ou), duel(noms, false, [0, 6000], { ...ou, sens: 1 })];
    for (const jeu of [a, b]) expect([croissants(jeu), jeu[jeu.length - 1][0] < 6000]).toEqual([true, true]);
    const choc = assaut(noms[0], 'porte', 0, ou).find(([ms]) => ms === 0)![2];
    expect([a, b].map((jeu) => jeu.some(([ms, , posture]) => ms === 760 && posture === choc))).toEqual([true, false]);
    expect(duel(noms, true, [0, 1000], ou)).toEqual([]);
  });
});
