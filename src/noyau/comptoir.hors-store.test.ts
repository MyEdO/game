/**
 * Le comptoir : un achat nomme d'avance qui le reçoit, qui le porte aussitôt s'il y gagne ; ce qui n'est pas en rayon se commande au nom d'un
 * membre, dont la semaine paie la fabrication ; une recherche par semaine. MyEdO/game#7875 ; LDB 23 l.176-182 ; CRB 048 l.78-84
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { unitIdsOfKind } from '../engine/articles';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { groupsFor } from '../engine/groups';
import { totalEncumbrance } from '../engine/items/charge';
import { fromBrass, toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { essaisDeLArticle, objetAuComptoir, uniteAuComptoir } from './comptoirEnVue';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { interludeEnVue } from './interludeEnVue';
import { lignesDAchat, type MerchantState, destinatairesDesAchats } from './etalDuMarchand';

const FUSIL = 'long-fusil-d-hochland';
const etal = (stock: MerchantState['stock']): MerchantState => ({
  entityId: 'forgeron', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', stock, buyMarkup: 1, resaleRate: 0.5, cart: [],
  pendingDistribution: null, bargainBuy: null, bargainSell: null, bargainLocked: false,
});
const membre = (id: string) => withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe', items: [], loadouts: [{ id: 'mains' }] }), fromBrass(100000), idsDeTest);
function comptoir(stock: MerchantState['stock'], commande = true): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'commande-au-comptoir': commande }) });
  banc.setState({ party: [membre('anna'), membre('bern')], merchant: etal(stock) });
  return banc;
}
const lui = (banc: Banc, id: string) => banc.getState().party.find((h) => h.id === id)!;
const prendre = (banc: Banc, qui: string | null, article: string) => {
  banc.getState().fenetreChoisir('marchand', 'destinataire', qui);
  banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', article);
};
const payer = (banc: Banc) => banc.getState().fenetreChoisir('marchand', 'payer', true);
const ligne = (banc: Banc, id: string) => { const s = banc.getState(); return lignesDAchat(s, s.merchant!, s.catalogue).find((l) => l.id === id); };

describe('un achat nommé', () => {
  it('va à qui il est destiné, qui le prend en main ou le porte, sans répartition', () => {
    const banc = comptoir([{ id: 'epee', qty: 2 }, { id: 'heaume-ouvert', qty: 1 }]);
    prendre(banc, 'bern', 'epee');
    prendre(banc, 'anna', 'heaume-ouvert');
    payer(banc);
    expect(banc.getState().merchant!.pendingDistribution ?? null).toBeNull();
    const epee = lui(banc, 'bern').items!.find((i) => i.trappingId === 'epee')!;
    expect(lui(banc, 'bern').loadouts!.some((l) => l.main === epee.uid)).toBe(true);
    expect(lui(banc, 'anna').items!.find((i) => i.trappingId === 'heaume-ouvert')!.equipped).toBe(true);
    expect(banc.getState().merchant!.stock).toEqual([{ id: 'epee', qty: 1 }, { id: 'heaume-ouvert', qty: 0 }]);
  });

  it('ne se destine pas à un animal de la bande', () => {
    const banc = comptoir([{ id: 'heaume-ouvert', qty: 1 }]);
    banc.setState((s) => ({ party: [...s.party, { ...membre('fidele'), groups: groupsFor({ creature: garanti(entreeDe('creatures', 'chien', banc.getState().catalogue), 'chien', 'créature') }, banc.getState().catalogue) }] }));
    const s = banc.getState();
    expect(destinatairesDesAchats(s, s.merchant!, s.catalogue).map((h) => h.id)).toEqual(['anna', 'bern']);
  });

  it('sans destinataire, reste à répartir', () => {
    const banc = comptoir([{ id: 'epee', qty: 1 }]);
    prendre(banc, null, 'epee');
    payer(banc);
    expect(banc.getState().merchant!.pendingDistribution).toHaveLength(1);
  });

  it('sans destinataire, va aussitôt à qui est seul dans la bande', () => {
    const banc = comptoir([{ id: 'epee', qty: 1 }]);
    banc.setState({ party: [lui(banc, 'anna')] });
    prendre(banc, null, 'epee');
    payer(banc);
    expect(banc.getState().merchant!.pendingDistribution ?? null).toBeNull();
    expect(lui(banc, 'anna').items!.some((i) => i.trappingId === 'epee')).toBe(true);
  });

  it('une unité ôtée du panier emporte son destinataire', () => {
    const banc = comptoir([{ id: 'epee', qty: 2 }]);
    prendre(banc, 'anna', 'epee');
    prendre(banc, 'bern', 'epee');
    banc.getState().fenetreChoisir('marchand', 'oterDuPanier', 'epee');
    expect(banc.getState().merchant!.cart).toEqual([{ id: 'epee', qty: 1, pour: ['anna'] }]);
  });
});

describe('une commande au comptoir', () => {
  it('se passe sous sa règle seule, au nom d’un membre, pour ce qui n’est pas en rayon', () => {
    expect(ligne(comptoir([], false), FUSIL)).toBeUndefined();
    const banc = comptoir([{ id: 'epee', qty: 1 }, { id: 'heaume-ouvert', qty: 0 }]);
    expect([ligne(banc, FUSIL)?.surCommande, ligne(banc, 'heaume-ouvert')?.surCommande, ligne(banc, 'epee')?.surCommande]).toEqual(['jamaisEnRayon', 'epuise', undefined]);
    expect(ligne(banc, FUSIL)?.refus).toEqual({ motif: 'commandeSansNom' });
  });

  it('se paie aussitôt, une par membre et par semaine, et n’entre pas au sac', () => {
    const banc = comptoir([]);
    const bourse = () => banc.getState().party.reduce((n, h) => n + bourseBrass(h), 0);
    const avant = bourse();
    prendre(banc, 'anna', FUSIL);
    const prix = toBrass(ligne(banc, FUSIL)!.prix!);
    payer(banc);
    expect(avant - bourse()).toBe(prix);
    expect(banc.getState().pendingOrders).toEqual([{ genre: 'commande', heroId: 'anna', articleId: FUSIL, aSolder: 1 }]);
    expect(lui(banc, 'anna').items!.some((i) => i.trappingId === FUSIL)).toBe(false);
    expect(ligne(banc, FUSIL)!.refus).toMatchObject({ motif: 'commandeDejaPassee' });
    banc.getState().fenetreChoisir('marchand', 'destinataire', 'bern');
    expect(ligne(banc, FUSIL)!.refus).toBeNull();
  });

  it('prend une Activité à l’interlude qui suit, et se livre à celui d’après', () => {
    const banc = comptoir([]);
    prendre(banc, 'anna', FUSIL);
    payer(banc);
    banc.setState({ merchant: null });
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState);
    const { perHero } = banc.getState().interlude!;
    expect(interludeEnVue(banc.getState())!.heros.flatMap((h) => h.activites.filter((a) => a.id === 'order')), 'la semaine n’en offre plus').toEqual([]);
    expect([perHero.anna.activitesPrises?.length, perHero.bern.activitesPrises?.length ?? 0]).toEqual([1, 0]);
    expect(banc.getState().pendingOrders).toEqual([{ genre: 'commande', heroId: 'anna', articleId: FUSIL }]);
    banc.getState().fenetreValider('interlude');
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState);
    expect(lui(banc, 'anna').items!.some((i) => i.trappingId === FUSIL)).toBe(true);
    expect(banc.getState().pendingOrders).toEqual([]);
  });
});

describe('ce qu’une unité montre d’elle avant l’achat', () => {
  const cat = catalogueDuProcessus();

  it('un navire, son équipage, sa coque et ce que porte sa cale', () => {
    const id = unitIdsOfKind('navire', cat).find((x) => !entreeDe('vehicles', x, cat)!.ship!.traits.length)!;
    const { ship, hull } = entreeDe('vehicles', id, cat)!;
    expect(uniteAuComptoir(id, cat)).toMatchObject({ nature: 'navire', navire: { crew: ship!.crew }, coque: hull!.char, capacite: ship!.capacity });
  });

  it('une bête, son Mouvement et son port ; un engin, sa pièce ; un objet, rien', () => {
    const monture = collectionDuCatalogue('montures', cat).find((m) => m.creatureIds.some((c) => entreeDe('creatures', c, cat)?.purchase))!;
    const bete = monture.creatureIds.find((c) => entreeDe('creatures', c, cat)?.purchase)!;
    expect(uniteAuComptoir(bete, cat)).toEqual({ nature: 'bete', mouvement: monture.m, capacite: monture.encPortee });
    const [engin] = unitIdsOfKind('engin', cat);
    expect(uniteAuComptoir(engin, cat)).toMatchObject({ nature: 'engin', piece: { trappingId: engin } });
    expect(uniteAuComptoir('epee', cat)).toBeNull();
  });
});

describe('ce qu’un article vaut pour un membre', () => {
  it('compte ce que le panier lui tient déjà dans sa charge, et ce que l’arme lui fait gagner', () => {
    const banc = comptoir([{ id: 'epee', qty: 2 }, { id: 'heaume', qty: 1 }]);
    const s = () => banc.getState();
    const essai = (article: string, qui: string) => essaisDeLArticle(s(), s().merchant!, article, s().catalogue).find((e) => e.id === qui)!;
    const porte = (qui: string) => totalEncumbrance(essai('epee', qui).charge, s().catalogue);
    const nue = porte('anna');
    prendre(banc, 'anna', 'epee');
    expect(porte('anna')).toBeGreaterThan(nue);
    expect(porte('bern')).toBe(nue);
    expect(essai('epee', 'anna').auPanier).toBe(1);
    expect(essai('heaume', 'anna').armure).toEqual([0, 2]);
  });

  it('dit qui le manie : une arme par sa Spécialisation, une munition par l’arme qu’elle charge', () => {
    const banc = comptoir([{ id: 'arc', qty: 1 }, { id: 'fleche', qty: 1 }]);
    const s = () => banc.getState();
    const manie = (id: string) => objetAuComptoir(s(), s().merchant!, id, s().catalogue)?.manie;
    expect([manie('arc'), manie('fleche')]).toEqual([false, false]);
    banc.setState({ party: [{ ...lui(banc, 'anna'), skills: [{ id: 'projectiles', spec: 'arc', advances: 5, characteristic: 'ct' }] as never }, lui(banc, 'bern')] });
    expect(manie('arc')).toBe(true);
    prendre(banc, 'anna', 'arc');
    payer(banc);
    expect(manie('fleche')).toBe(true);
  });
});
