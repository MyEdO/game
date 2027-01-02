/**
 * L'achat chez le marchand à la Taille de qui le reçoit : le devis chiffre la version du premier destinataire, la
 * répartition règle l'écart de prix quand la version change avec le destinataire, et l'objet naît à la Taille de qui le
 * reçoit. ADE II 12 l.106 ; CRB 087 l.56 ; arbitrage #4091 (2026-12-20)
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { fromBrass, toBrass } from '../engine/money';
import type { SizeCategory } from '../engine/size';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { sellGain } from './merchantFlow';
import { type MerchantState } from './etalDuMarchand';
import { prixDeLaCommande } from './verdictsDInterlude/inventions';
import { barterQuote } from './troc';

const EPEE = 'epee-de-la-taille-temoin';
const PRIX = 120;
const source = { book: 'archives-de-l-empire-2', page: 31 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Tailles = NonNullable<LivreDeTest['sizes.json']>;

function catalogueDeLaTaille(): Catalogue {
  const socle = catalogueDuBanc();
  const biblio = bibliothequeDe(socle) as { 'trappings.json': Objet[]; 'sizes.json': Tailles };
  const epee = {
    id: EPEE, type: 'trappings', label: 'Épée du témoin', accord: 'feminin', categorie: 'melee', subType: { id: 'base' }, reach: 'Moyenne',
    damage: { plusBF: true, flat: 4 }, qualities: [], availability: 'commune', price: { gold: 0, silver: 0, brass: PRIX }, enc: 1, source,
  } as Objet;
  return composer({
    ...biblio,
    'trappings.json': [...biblio['trappings.json'], epee],
    'sizes.json': { ...biblio['sizes.json'], versionDePossession: { facteurs: { grande: { enc: 2, price: 2 } }, sauf: [], armureParCran: { enc: 1, price: 2 }, impossiblesHorsDeTaille: [], groupesImpossiblesTropPetits: [] } },
  }, socle.composition);
}

const heros = (id: string, size: SizeCategory, sous: number) =>
  withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe', size, items: [] }), fromBrass(sous), idsDeTest);
const marchand = (): MerchantState => ({
  entityId: 'vendeur', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', stock: [{ id: EPEE, qty: 3 }],
  buyMarkup: 1, resaleRate: 0.5, cart: [{ id: EPEE, qty: 1 }],
  pendingDistribution: null, bargainBuy: null, bargainSell: null, bargainLocked: false,
});
const bourse = (banc: Banc, id: string) => bourseBrass(banc.getState().party.find((h) => h.id === id)!);
const recu = (banc: Banc, id: string) => banc.getState().party.find((h) => h.id === id)!.items?.find((i) => i.trappingId === EPEE);

function payer(party: ReturnType<typeof heros>[]): { banc: Banc; uid: string } {
  const banc = ouvrirLeBanc({ catalogue: catalogueDeLaTaille() });
  banc.setState({ party, merchant: marchand() });
  banc.getState().fenetreChoisir('marchand', 'payer', true);
  return { banc, uid: banc.getState().merchant!.pendingDistribution![0].uid };
}

describe('achat à la Taille de qui le reçoit (ADE II 12 l.106)', () => {
  it('le devis chiffre la version du premier destinataire : l’ogre paie le double, et l’objet naît à sa Taille', () => {
    const { banc } = payer([heros('ogre', 'grande', 1000), heros('humain', 'moyenne', 1000)]);
    expect(2000 - bourse(banc, 'ogre') - bourse(banc, 'humain')).toBe(2 * PRIX);
    banc.getState().fenetreValider('marchand');
    expect(recu(banc, 'ogre')?.sizeFor).toBe('grande');
  });

  it('donner l’achat de l’ogre à un humain lui rend l’écart, et l’objet naît ordinaire', () => {
    const { banc, uid } = payer([heros('ogre', 'grande', 1000), heros('humain', 'moyenne', 1000)]);
    const avant = bourse(banc, 'humain');
    banc.getState().fenetreChoisir('marchand', 'repartition', uid, 'humain');
    expect(bourse(banc, 'humain') - avant).toBe(PRIX);
    banc.getState().fenetreValider('marchand');
    expect(recu(banc, 'humain')).toBeDefined();
    expect(recu(banc, 'humain')?.sizeFor).toBeUndefined();
  });

  it('donner l’achat d’un humain à l’ogre fait payer l’écart, refusé quand la bourse n’y suffit pas', () => {
    const pauvre = payer([heros('humain', 'moyenne', PRIX), heros('ogre', 'grande', 0)]);
    pauvre.banc.getState().fenetreChoisir('marchand', 'repartition', pauvre.uid, 'ogre');
    expect(pauvre.banc.getState().merchant!.pendingDistribution![0].heroId).not.toBe('ogre');

    const { banc, uid } = payer([heros('humain', 'moyenne', 1000), heros('ogre', 'grande', 0)]);
    const avant = bourse(banc, 'humain') + bourse(banc, 'ogre');
    banc.getState().fenetreChoisir('marchand', 'repartition', uid, 'ogre');
    expect(avant - bourse(banc, 'humain') - bourse(banc, 'ogre')).toBe(PRIX);
    banc.getState().fenetreValider('marchand');
    expect(recu(banc, 'ogre')?.sizeFor).toBe('grande');
  });

  it('le Troc et la Commande cotent la version où naît l’objet chez qui le reçoit', () => {
    const cat = catalogueDeLaTaille();
    const epee = entreeDe('trappings', EPEE, cat);
    const aCeder = (tailles: { donne: number; recu: number }) => barterQuote(epee, epee, 1, undefined, cat, tailles)?.giveCount;
    expect([aCeder({ donne: 1, recu: 1 }), aCeder({ donne: 1, recu: 2 }), aCeder({ donne: 2, recu: 2 })]).toEqual([1, 2, 1]);
    expect(prixDeLaCommande(heros('ogre', 'grande', 0), EPEE, cat)).toBe(2 * PRIX);
    expect(prixDeLaCommande(heros('humain', 'moyenne', 0), EPEE, cat)).toBe(PRIX);
  });

  it('la revente cote la version de l’objet', () => {
    const cat = catalogueDeLaTaille();
    const m = marchand();
    const vendre = (taille: SizeCategory) => toBrass(sellGain(itemFromTrappingById(EPEE, idsDeTest, undefined, { taille }, cat)!, m, trappingDuCatalogue(cat), undefined, cat));
    expect(vendre('grande')).toBe(2 * vendre('moyenne'));
  });
});
