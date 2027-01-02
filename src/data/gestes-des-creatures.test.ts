/** Ce que la donnée des gestes de créature promet, son enjeu avec ses effets. LDB 85 l.405 ; MCLB 39 l.22 ; MCLB 40 l.16 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';

const geste = (id: string) => {
  const m = entreeDe('maneuvers', id, catalogueDuProcessus())!;
  return { m, effets: JSON.stringify(m.effects) };
};

describe('les gestes de créature', () => {
  it('Tentacules : la prise s’offre, elle ne s’impose pas', () => {
    const [effet] = entreeDe('maneuvers', 'tentacules', catalogueDuProcessus())!.effects!;
    const flow = effet.flow.kind === 'si' ? effet.flow.alors : effet.flow;
    expect(flow).toMatchObject({ kind: 'choix', options: [{ id: 'oui' }, { id: 'non' }] });
    expect(flow?.kind === 'choix' && flow.options[1].flow).toBeUndefined();
  });

  it.each(['forme-hybride-ulric', 'forme-humaine-ulric'])('%s : une Action, et la suivante perdue, dites à l’enjeu', (id) => {
    const { m, effets } = geste(id);
    expect([m.activation, effets.includes('"op":"loseTurn","what":"action"')]).toEqual(['action', true]);
    expect(m.stake).toContain('deux Actions');
  });

  it('Frisson paralysant n’est pas une Attaque magique', () => {
    expect(geste('frisson-paralysant').m.magic).toBeUndefined();
  });
});
