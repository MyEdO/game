/**
 * L'IA SE SERT DE CHAQUE SORT du cœur 4e (#5042) : seul offert à la décision d’un lanceur armé, il pèse dans sa décision (un candidat le
 * lance ou le focalise, d'une utilité au-dessus de 0) dans une situation de combat au moins, ou
 * figure au stock (`STOCK`), qui ne peut que baisser.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { surUnBancHorsTest } from './banc.testkit';
import { ACCORD, catalogueDeLaPasse, ecartsAuStock, sortsDuCombat, sortsNonServis, sortsServis } from './iaDuContenu.testkit';

const COEUR = '4e';
const CAT = catalogueDeLaPasse(COEUR, false);
const SORTS = sortsDuCombat(CAT);
const TRANCHES = 4;
/** La tranche d'un sort : son rang au catalogue ; un id qui n'y est plus tombe dans la première. */
const trancheDe = (id: string) => Math.max(0, SORTS.findIndex((s) => s.id === id)) % TRANCHES;

describe.each(Array.from({ length: TRANCHES }, (_, n) => n))('les sorts, tranche %i', (n) => {
  let releve: ReturnType<typeof sortsNonServis>;
  beforeAll(() => { releve = surUnBancHorsTest((banc) => { banc.recomposer(CAT); return sortsNonServis(banc, SORTS.filter((s) => trancheDe(s.id) === n)); }); }, 120_000);

  it('chacun est servi, ou au stock', () => {
    expect(ecartsAuStock(releve.nonServis, COEUR, 'sorts', (id) => trancheDe(id) === n)).toEqual(ACCORD);
  });
  it('aucune décision ne change l’état du jeu', () => { expect(releve.ecarts).toEqual([]); });
  it('aucune décision ne lève', () => { expect(releve.leves).toEqual([]); });
});

it('ceux que l’IA sert le sont encore, toutes les règles optionnelles actives', () => {
  const cat = catalogueDeLaPasse(COEUR, true);
  const { nonServis } = surUnBancHorsTest((banc) => { banc.recomposer(cat); return sortsNonServis(banc, sortsServis(sortsDuCombat(cat), COEUR)); });
  expect(nonServis).toEqual([]);
}, 120_000);
