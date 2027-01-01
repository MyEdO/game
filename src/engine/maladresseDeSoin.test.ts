import { auxDes } from './maladie.testkit';
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest } from './combattantDeTest.testkit';
import { aucunDe } from './dice.testkit';
import { resolveSoinDEtat, resolveWoundsHeal } from './healing';
import { poserLesBlessures } from './characteristics';

const livre = {
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': ['munition-logee', 'hemorragique', 'inconscient'].map((id) => ({
    id, type: 'etats' as const, label: id, marqueCouleur: '#6a6a90', source: { book: 'livre-de-base', page: 1 },
    ...(id === 'munition-logee' && { blessureRetenueParPion: true as const }),
    ...(id === 'hemorragique' && { retireParSoins: { label: 'Arrêter l’Hémorragie', difficulty: 'intermediaire' as const, intBonus: true as const, bandage: true as const } }),
  })),
} satisfies LivreDeTest;
const cat = composer(livre, { coeur: '5e', regles: {} });

describe.each(['guerison', 'soin-aux-animaux'] as const)('CRB 038 l.17+19+23+27 — %s', (test) => {
  it.each([[0, 0], [1, 1], [4, 1], [9, 4]])('maladresse à %i PB, reste %i', (avant, apres) => {
    const c = blesseDeTest(avant, { perteDePBDansLaRencontre: false });
    const r = resolveWoundsHeal(c, 4, -2, false, auxDes(aucunDe, cat), 0, { test, bandages: false, roll: 66 }, cat, 5);
    expect([r.healed, c.wounds.current]).toEqual([apres - avant, apres]);
    expect(c.soinRencontreUtilise).toBe(true);
    expect(c.perteDePBDansLaRencontre).toBe(false);
  });

  it('un échec sans double, même très large, consomme le jet sans perte ni infection', () => {
    const c = blesseDeTest(7);
    const r = resolveWoundsHeal(c, 1, -8, false, auxDes(aucunDe, cat), 0, { test, bandages: false, roll: 98 }, cat);
    expect([r.healed, c.wounds.current, c.soinRencontreUtilise]).toEqual([0, 7, true]);
  });

  it('Hémorragie seule, le Bandage retire un pion malgré le double raté et le droit au soin reste inchangé', () => {
    for (const utilise of [false, true]) {
      const c = blesseDeTest(6, { soinRencontreUtilise: utilise, conditions: [{ id: 'hemorragique', value: 3 }] });
      resolveSoinDEtat(c, 'hemorragique', -2, false, { test, bandages: true, roll: 100 }, cat, 3, auxDes(aucunDe, cat), 0, 3);
      expect([c.wounds.current, c.conditions[0].value, c.soinRencontreUtilise]).toEqual([3, 2, utilise]);
    }
  });

  it('un double réussi annonce seulement les PB rendus après plafond', () => {
    const c = blesseDeTest(6, { conditions: [{ id: 'munition-logee', value: 1 }] });
    poserLesBlessures(c, { ...c.wounds, current: c.wounds.max - 2 });
    const r = resolveWoundsHeal(c, 4, 2, true, auxDes(aucunDe, cat), 0, { test, bandages: false, roll: 11 }, cat);
    expect(r.healed).toBe(1);
  });
});

it('LDB 09 l.263 — le déficit BI + DR continue de blesser en 4e', () => {
  const c = blesseDeTest(6);
  const ldb = composer(livre, { coeur: '4e', regles: {} });
  const r = resolveWoundsHeal(c, 2, -3, false, auxDes(aucunDe, ldb), 0, { test: 'guerison', bandages: false, roll: 66 }, ldb);
  expect([r.healed, c.wounds.current]).toEqual([-1, 5]);
});
