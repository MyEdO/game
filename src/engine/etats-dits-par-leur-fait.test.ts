import { describe, it, expect } from 'vitest';
import { tickDurations } from './conditions';
import { resolveSoinDEtat } from './healing';
import { combattantDeTest, blesseDeTest } from './combattantDeTest.testkit';
import { entreeDeFait } from './faits';
import { campOf } from './relations';
import type { Combatant } from './types';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
/** La suite de sortie que déclarent l'Hémorragique et le Sonné (`aLaSortie`). */
const extenue = (c: Combatant) => entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: 'extenue', valeur: 1 });

/** #4574 G1 : un État posé ou retiré se dit par son fait, jamais par une ligne qui le redit. */
describe('un État échu ou soigné se dit par son fait', () => {
  it('un État de sort à son dernier Round sort tout entier, dit par son fait, puis sa suite de sortie (LDB 47 l.311 ; LDB 16 l.129)', () => {
    const c = combattantDeTest({ label: 'X', conditions: [{ id: 'sonne', value: 2, roundsLeft: 1 }] });
    const dits = tickDurations(c, cat).journal.filter((e) => e.sorte === 'fait' || e.sorte === 'ligne');
    expect(dits).toEqual([
      entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: 'sonne', valeur: -2, tous: true }),
      extenue(c),
    ]);
  });

  it('le soin d’Hémorragie réussi au DR 2 retire trois pions, dits par leur fait (LDB 09 l.260)', () => {
    const c = blesseDeTest(5, { conditions: [{ id: 'hemorragique', value: 3 }] });
    expect(resolveSoinDEtat(c, 'hemorragique', 2, true, { test: 'guerison', bandages: false, roll: 20 }, cat, 3))
      .toEqual([entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: 'hemorragique', valeur: -3 }), extenue(c)]);
  });

  it('le soin d’Hémorragie raté sans Bandages ne dit rien : la fenêtre du soin montre l’issue', () => {
    const c = blesseDeTest(5, { conditions: [{ id: 'hemorragique', value: 3 }] });
    expect(resolveSoinDEtat(c, 'hemorragique', -1, false, { test: 'guerison', bandages: false, roll: 70 }, cat, 3)).toEqual([]);
  });
});
