import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';

describe('registre archétypes marchands (#2)', () => {
  it('charge les archétypes depuis defs/ (clé = name)', () => {
    expect(entreeDe('merchants', 'armurier', catalogueDuProcessus())).toMatchObject({ label: 'Armurier', resaleRate: 0.5, bargainSkill: 45 });
    expect(entreeDe('merchants', 'armurier', catalogueDuProcessus())?.categorie.categories).toContain('armor');
    expect(entreeDe('merchants', 'herboriste', catalogueDuProcessus())?.categorie.subTypes).toContain('herbes-et-potions'); // id de Groupe
  });
});
