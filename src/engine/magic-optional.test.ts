import { describe, it, expect } from 'vitest';
import { domainEnvironmentBonus } from './domainAttributes';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';

const CATALOGUE = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  'domains.json': [
    { id: 'vie-temoin', label: 'Vie', type: 'domains', environmentBonus: { environments: ['rural', 'sauvage'], mod: 10 } },
  ],
});

describe('Attributs de Domaine data-driven (LDB 48/49)', () => {
  it('Vie/Ghyran : +10 en environnement rural ou sauvage (LDB 48 l.690)', () => {
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'rural', 'incantation', CATALOGUE)).toBe(10);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'sauvage', 'incantation', CATALOGUE)).toBe(10);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'urbain', 'incantation', CATALOGUE)).toBe(0);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, undefined, 'incantation', CATALOGUE)).toBe(0);
  });
  it('un Domaine sans attribut d’environnement → 0', () => {
    expect(domainEnvironmentBonus({ domainId: { id: 'feu' } }, 'rural', 'incantation', CATALOGUE)).toBe(0);
    expect(domainEnvironmentBonus({}, 'rural', 'incantation', CATALOGUE)).toBe(0);
  });
});
