import { beforeEach, describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { toBrass, type Money } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { biensALaVente, preferencesDuBien } from './comptoirEnVue';
import { sellGain, sellRefusal } from './merchantFlow';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const PLAQUE = 'plaque-sacree', HALLEBARDE = 'hallebarde';
/** Ce que le métier `acheteur` donne de la plaque, en fois sa Valeur. */
const facteur = (acheteur: string) => findTrappingById(PLAQUE)!.acheteursPreferes!.find((p) => p.acheteur === acheteur)!.facteur;
const VALEUR = toBrass(findTrappingById(PLAQUE)!.price as Money);

/** Le héros et ses objets devant un marchand d'archétype armurier, qui cherche ce que dit `acheteur`. */
function devant(acheteur?: { metiers: ('sorcier-imperial' | 'lanceur-de-sorts' | 'mage-elfe')[]; exclusif?: true }) {
  const objets = [PLAQUE, HALLEBARDE].map((id) => itemFromTrappingById(id, idsDeTest)!);
  const scene = emptyScene('essai', 4, 4);
  scene.entities.push({ id: 'preneur', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', ...(acheteur ? { acheteur } : {}) } });
  banc.setState({ party: [combattantDeTest({ id: 'h', items: objets })], scene, merchant: null, merchantStocks: {} });
  banc.getState().ouvrirLeMarchand('preneur');
  const s = banc.getState(), m = s.merchant!, cat = s.catalogue;
  const [plaque, hallebarde] = s.party[0].items!;
  return { s, m, cat, plaque, hallebarde, paie: (it: typeof plaque) => toBrass(sellGain(it, m, findTrappingById, s, cat)) };
}

describe('l’acheteur préféré d’une prise (Lustria 85 l.7, l.17-21 ; MyEdO/game#5399)', () => {
  it('un sorcier impérial paie une Plaque sacrée plusieurs fois sa Valeur, le premier venu sa Valeur', () => {
    const venu = devant();
    expect(venu.paie(venu.plaque)).toBe(VALEUR);
    const sorcier = devant({ metiers: ['sorcier-imperial'] });
    expect(sorcier.paie(sorcier.plaque)).toBe(facteur('sorcier-imperial') * VALEUR);
    expect(sorcier.paie(sorcier.hallebarde), 'une hallebarde ne l’intéresse pas plus qu’un autre').toBe(venu.paie(venu.hallebarde));
  });

  it('son métier le plus intéressé fait son prix, et l’objet nomme qui le paierait mieux', () => {
    const { s, m, cat, plaque, hallebarde, paie } = devant({ metiers: ['sorcier-imperial', 'mage-elfe'] });
    expect(paie(plaque)).toBe(facteur('mage-elfe') * VALEUR);
    expect(preferencesDuBien(s, m, plaque, cat)).toEqual({ ici: facteur('mage-elfe'), ailleurs: [] });
    expect(preferencesDuBien(s, m, hallebarde, cat)).toEqual({ ici: 1, ailleurs: [] });
    const venu = devant();
    expect(preferencesDuBien(venu.s, venu.m, venu.plaque, venu.cat).ailleurs.map((p) => p.facteur)).toEqual([facteur('sorcier-imperial'), facteur('mage-elfe')]);
  });

  it('un amateur exclusif ne prend que ce qu’il cherche', () => {
    const { s, m, cat, plaque, hallebarde } = devant({ metiers: ['sorcier-imperial'], exclusif: true });
    expect(sellRefusal(plaque, findTrappingById, { s, m }, cat)).toBeNull();
    expect(sellRefusal(hallebarde, findTrappingById, { s, m }, cat)).toMatchObject({ motif: 'preneurSansInteret' });
    expect(biensALaVente(s, m, cat).map((b) => b.objet.trappingId)).toEqual([PLAQUE]);
  });
});
