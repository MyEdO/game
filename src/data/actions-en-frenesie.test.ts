import { describe, expect, it } from 'vitest';
import actions from './actions.json';

/** Les Actions qu'un frénétique garde : l'attaque, et ce qui le rend libre d'atteindre l'ennemi. LDB 21 l.33 ; CRB 041 l.33 */
const POUR_ATTEINDRE_L_ENNEMI = ['attaque', 'roulade', 'liberation', 'degagement-de-l-etrier', 'sangle-tranchee', 'frenesie'];

describe('Frénésie (LDB 21 l.33 ; CRB 041 l.33)', () => {
  it('toute autre Action payée se ferme : elle porte `action-libre-hors-frenesie`', () => {
    const ouvertes = (actions as { id: string; gate: string | string[]; variants?: { gate?: string | string[] }[] }[])
      .filter((a) => [a.gate, ...(a.variants ?? []).map((v) => v.gate ?? [])].some((g) => [g].flat().includes('action-libre')));
    expect(ouvertes.map((a) => a.id).sort()).toEqual([...POUR_ATTEINDRE_L_ENNEMI].sort());
  });
});
