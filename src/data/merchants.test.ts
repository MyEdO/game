import { describe, it, expect } from 'vitest';
import { findMerchantArchetypeById } from '.';

describe('registre archétypes marchands (#2)', () => {
  it('charge les archétypes depuis defs/ (clé = name)', () => {
    expect(findMerchantArchetypeById('armurier')).toMatchObject({ label: 'Armurier', resaleRate: 0.5, bargainSkill: 45 });
    expect(findMerchantArchetypeById('armurier')?.categorie.categories).toContain('armor');
    expect(findMerchantArchetypeById('herboriste')?.categorie.subTypes).toContain('herbes-et-potions'); // id de Groupe
  });
});
