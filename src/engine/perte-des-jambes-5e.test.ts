import { expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desDuTest } from './dice.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { removeSurgicalTrauma, surgeryTraumas } from './trauma';

const source = { book: 'core-rulebook-5e', page: 175 };
const catalogue = catalogueDeTest({
  'traumas.json': [
    { id: 'amputation-plaie', type: 'traumas', label: 'Plaie', desc: 'Plaie témoin.', needsSurgery: true, amputation: true, source },
    { id: 'membre-du-temoin', type: 'traumas', label: 'Membre', desc: 'Membre témoin.', amputation: true, source },
  ],
});
const sequels = [idDeFixtureSousCatalogue('trauma', 'membre-du-temoin', undefined, catalogue)];
const contexte = { catalogue, auteurId: null, idNeuf: idsDeTest, rng: desDuTest };

/** CRB 038 l.171+276+284 */
it('la perte bilatérale laisse une seule plaie au Corps, distincte des séquelles des jambes', () => {
  const c = combattantDeTest();
  applyOps(c, [{ op: 'amputer', sequels, loc: 'corps', partieDeJambe: 'jambe', deuxJambes: true }], contexte);
  expect(c.traumas?.filter((t) => t.needsSurgery)).toMatchObject([{ location: 'corps' }]);
  removeSurgicalTrauma(c, surgeryTraumas(c)[0].uid);
  expect(c.traumas).toMatchObject([{ location: 'jambeG', partieDeJambe: 'jambe' }, { location: 'jambeD', partieDeJambe: 'jambe' }]);
});

/** CRB 038 l.196-197 */
it('la perte du pied se distingue de celle de la jambe au même endroit', () => {
  for (const partieDeJambe of ['pied', 'jambe'] as const) {
    const c = combattantDeTest();
    applyOps(c, [{ op: 'amputer', sequels, loc: 'jambeG', partieDeJambe }], contexte);
    removeSurgicalTrauma(c, surgeryTraumas(c)[0].uid);
    expect(c.traumas).toMatchObject([{ location: 'jambeG', partieDeJambe }]);
  }
});
