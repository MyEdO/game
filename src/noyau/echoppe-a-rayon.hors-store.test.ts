/** L'échoppe à rayon et son payeur désigné (#5219) : le rayon d'une entité marchande est tout son stock, au prix de
 *  `prixDAchat` à sa majoration ; le héros désigné paie seul le panier, la cotisation reste celle du groupe, la vente
 *  crédite le porteur, et la sauvegarde relue rend bourses, objets et stock. LDB 59 l.43-60 */
import { describe, expect, it } from 'vitest';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { tableTotale } from '../lib/tableTotale';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { MAJORATION_DU_COLPORTEUR, RAYON_DU_COLPORTEUR, groupeDuColporteur, sceneDuColporteur } from './marchand.testkit';
import { marchandEnVue } from './marchandEnVue';
import { prixDAchat } from './etalDuMarchand';
import { emptyNarratif } from './monde/campaignNarratif';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

/** Le groupe du colporteur sur un banc, l'échoppe ouverte par l'offre `commercer`. */
function ouvrir(): Banc {
  const banc = ouvrirLeBanc();
  const scene = sceneDuColporteur();
  banc.setState({ party: groupeDuColporteur(idsDeTest) });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: scene.id, narratif: emptyNarratif(), projet: null });
  banc.getState().jouerAction('colporteur', 'commercer');
  return banc;
}

/** La bourse de chaque héros, en sous de cuivre. */
const bourses = (banc: Banc) => Object.fromEntries(banc.getState().party.map((h) => [h.id, toBrass(bourseOf(h))]));
const lanterne = () => toBrass(prixDAchat('lanterne', MAJORATION_DU_COLPORTEUR)!);

describe('l’échoppe à rayon (#5219)', () => {
  it('le rayon est tout l’étal, au prix de `prixDAchat` à la majoration du marchand', () => {
    const banc = ouvrir();
    const vue = marchandEnVue(banc.getState())!;
    const etal = vue.etal.flatMap((f) => f.articles.map((a) => [a.id, a.prix]));
    expect(etal.map(([id]) => id).sort(), 'exactement le rayon').toEqual([...RAYON_DU_COLPORTEUR].sort());
    expect(Object.fromEntries(etal)).toEqual(tableTotale(RAYON_DU_COLPORTEUR, (id) => prixDAchat(id, MAJORATION_DU_COLPORTEUR)));
    expect(lanterne(), 'la lanterne, 12 pistoles listées, au double').toBe(288);
  });

  it('le payeur désigné paie seul ; la vente crédite le porteur ; la save relue rend bourses, objets et stock', () => {
    const banc = ouvrir();
    const avant = bourses(banc);
    banc.getState().fenetreChoisir('marchand', 'payeur', 'b');
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', 'lanterne');
    expect(marchandEnVue(banc.getState())!.panier.payer.refus).toBeNull();
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    banc.getState().fenetreValider('marchand');
    expect(bourses(banc), 'seule la bourse de b paie').toEqual({ ...avant, b: avant.b - lanterne() });

    const dague = banc.getState().party[0].items!.find((i) => i.trappingId === 'dague')!;
    const gain = marchandEnVue(banc.getState())!.vente.heros[0].possessions.find((p) => p.uid === dague.uid)!.gain;
    banc.getState().fenetreChoisir('marchand', 'ajouterALaVente', dague.uid);
    banc.getState().fenetreChoisir('marchand', 'vendre', true);
    const apres = bourses(banc);
    expect(apres, 'le gain va au porteur de la dague').toEqual({ ...avant, a: avant.a + toBrass(gain), b: avant.b - lanterne() });

    const objets = banc.getState().party.map((h) => (h.items ?? []).map((i) => i.trappingId).sort());
    const stock = banc.getState().merchantStocks.colporteur.stock;
    expect(stock.find((l) => l.id === 'lanterne')!.qty, 'la lanterne quitte le stock').toBe(banc.getState().merchant!.stock.find((l) => l.id === 'lanterne')!.qty);
    const texte = sauverLeBanc(banc);
    banc.setState({ party: [], merchantStocks: {} });
    chargerSurLeBanc(banc, texte);
    expect(bourses(banc)).toEqual(apres);
    expect(banc.getState().party.map((h) => (h.items ?? []).map((i) => i.trappingId).sort())).toEqual(objets);
    expect(banc.getState().merchantStocks.colporteur.stock).toEqual(stock);
  });

  it('un payeur que sa bourse ne couvre pas se refuse, sans rien changer', () => {
    const banc = ouvrir();
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', 'lanterne');
    const avant = banc.getState();
    banc.getState().fenetreChoisir('marchand', 'payeur', 'c');
    expect(banc.getState().merchant, 'l’échoppe inchangée').toEqual(avant.merchant);
    expect(banc.getState().party).toEqual(avant.party);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'bourseDuPayeurInsuffisante', qui: 'C', cout: { gold: 1, silver: 4, brass: 0 } });
  });

  it('le panier se juge contre la bourse du payeur : a ne couvre pas la lanterne, le groupe si', () => {
    const banc = ouvrir();
    const ajouter = () => marchandEnVue(banc.getState())!.etal.flatMap((f) => f.articles).find((a) => a.id === 'lanterne')!.ajouter.refus;
    expect(ajouter(), 'la cotisation').toBeNull();
    banc.getState().fenetreChoisir('marchand', 'payeur', 'a');
    expect(ajouter(), 'la bourse de a').toEqual({ motif: 'bourseDuPayeurInsuffisante', qui: 'A', cout: { gold: 1, silver: 4, brass: 0 } });
  });

  it('sans payeur, le groupe se cotise par tête, chacun à hauteur de sa bourse', () => {
    const banc = ouvrir();
    const avant = bourses(banc);
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', 'lanterne');
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    const tete = lanterne() / 3;
    expect([Number.isInteger(tete), avant.c < tete], 'prémisse : c ne couvre pas sa part').toEqual([true, true]);
    expect(bourses(banc), 'a couvre ce que c ne peut pas payer').toEqual({ a: avant.a - tete - (tete - avant.c), b: avant.b - tete, c: 0 });
  });

  it('le payeur qui quitte le groupe rend le panier à la cotisation, l’échoppe reste jouable', () => {
    const banc = ouvrir();
    banc.getState().fenetreChoisir('marchand', 'payeur', 'b');
    banc.getState().renvoyerLeHeros('b');
    expect(banc.getState().merchant!.payeur).toBeUndefined();
    expect(() => marchandEnVue(banc.getState())).not.toThrow();
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', 'lanterne');
    expect(banc.getState().merchant!.cart).toEqual([{ id: 'lanterne', qty: 1 }]);
  });
});
