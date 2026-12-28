import { describe, expect, it } from 'vitest';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { catalogueDesCritiquesHauts } from './catalogueDesCritiquesHauts.testkit';
import { casesDeMain } from './items/lots';
import { partieDuBrasInutilisable } from './bras';
import { tickDurations } from './conditions';

const cat = catalogueDesCritiquesHauts('5e');

describe('Main et bras inutilisables (CRB 038 l.130+135+146-147)', () => {
  it('ne déplace pas la main valide et restaure le membre à son échéance', () => {
    const c = combattantDeTest();
    applyOps(c, [{ op: 'maxWeaponHands', hands: 1, durationRounds: 1, membreInutilisable: 'bras' }],
      { catalogue: cat, auteurId: null, idNeuf: idsDeTest, location: 'brasD' });
    expect(partieDuBrasInutilisable(c, 'main')).toBe('bras');
    expect(casesDeMain(c)).toEqual({ main: false, secondaire: true });
    tickDurations(c, cat);
    expect(casesDeMain(c)).toEqual({ main: true, secondaire: true });
  });
  it('distingue deux pertes permanentes indépendantes', () => {
    const c = combattantDeTest();
    applyOps(c, [
      { op: 'amputer', sequels: ['main-bras-ampute'], partieDuBras: 'main', localisation: 'brasG' },
      { op: 'amputer', sequels: ['main-bras-ampute'], partieDuBras: 'bras', localisation: 'brasD' },
    ], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
    expect(partieDuBrasInutilisable(c, 'secondaire')).toBe('main');
    expect(partieDuBrasInutilisable(c, 'main')).toBe('bras');
    expect(casesDeMain(c)).toEqual({ main: false, secondaire: false });
  });
});
