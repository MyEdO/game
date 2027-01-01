/**
 * Un objet à recharge s'use, reste à son porteur et se refuse jusqu'à l'heure où son pouvoir revient ; un objet qui se
 * porte ne sert que porté. ADE II 21 l.463-466
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease } from '../engine/disease';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserLInventaire } from '../engine/items/pose';

type ObjetDuBanc = Extract<NonNullable<LivreDeTest['trappings.json']>[number], { categorie: 'trapping' }>;
const source = { book: 'livre-du-banc', page: 1 };
const base = livreDe(catalogueDuBanc());
const poux = idDeFixtureSousCatalogue('maladie', 'poux-fixture', undefined, catalogueDeTest({}));
const objet = (id: string, champs: Pick<ObjetDuBanc, 'recharge' | 'subType'>): ObjetDuBanc => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', availability: null, qualities: [], price: null, source, ...champs,
  consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'cureDisease', disease: { id: poux } }] } },
});
const catalogue = catalogueDeTest({
  ...base,
  'maladies.json': [...(base['maladies.json'] ?? []), {
    id: poux, type: 'maladies', label: poux, source, contractDifficulty: 'accessible', incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' }, duration: 'jusquAuTraitement', symptoms: [],
  }],
  'trappings.json': [
    ...(base['trappings.json'] ?? []),
    objet('breloque', { subType: null, recharge: { heures: 24, usages: 2 } }),
    objet('anneau', { subType: { id: 'vetements-et-accessoires' }, recharge: { heures: 24 } }),
  ],
});

/** Un banc dont le héros, plein de poux, a l'objet `trappingId` (uid `objet`), porté ou non. */
function avecLObjet(trappingId: string, equipped = false): Banc {
  const h = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe' });
  poserLInventaire(h, [{ ...itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, catalogue)!, uid: 'objet', equipped }]);
  return ouvrirLeBanc({ catalogue, etat: { party: [h] } });
}
/** Le héros reprend des poux et use de l'objet ; rend le motif du refus, `null` s'il s'est joué. */
function user(banc: Banc): unknown {
  banc.getState().party[0].diseases = [contractDisease(poux, { incubation: 'instant' }, catalogue)!];
  return ditParLeGeste(banc, () => banc.actions.utiliserLObjet('objet')).refus;
}

describe('recharge d’un objet', () => {
  it('s’use deux fois, reste à son porteur, puis se refuse jusqu’à l’heure de sa recharge', () => {
    const banc = avecLObjet('breloque');
    const t0 = banc.getState().gameTime;
    expect(user(banc)).toBeNull();
    banc.setState({ gameTime: t0 + 60 });
    expect(user(banc)).toBeNull();
    expect(user(banc)).toEqual({ motif: 'objetEnRecharge', objet: 'breloque', heures: 23 });
    expect(banc.getState().party[0].items?.map((i) => i.uid)).toEqual(['objet']);
    banc.setState({ gameTime: t0 + 24 * 60 });
    expect(user(banc)).toBeNull();
  });

  it('un objet qui se porte ne sert que porté', () => {
    expect(user(avecLObjet('anneau'))).toEqual({ motif: 'objetNonPorte', qui: 'Hans', objet: 'anneau' });
    expect(user(avecLObjet('anneau', true))).toBeNull();
  });
});
