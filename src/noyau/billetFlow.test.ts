/**
 * #2534 — l'issue d'un Marchandage de billet ne vaut que pour CE billet d'auteur (EDO 09 l.65) : la clé
 * `cleDeBillet` porte le lieu de départ, et l'offre ne joint une issue qu'à un billet d'auteur.
 */
import { describe, it, expect } from 'vitest';
import { offreDePassage, prixDesPassages } from './billetFlow';
import { billetImplicite, transportCost } from '../engine/travel';
import { cleDeBillet, type MapRoute, type WorldMap } from './worldMap';
import { toBrass } from '../engine/money';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const CAT = catalogueDuProcessus();

const route: MapRoute = {
  id: 'r', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 100, modes: ['diligence'],
  billets: {
    diligence: {
      price: { exterieur: 48, interieur: 96 }, depuis: { id: lieuDeTest('A') }, maison: 'test',
      marchandage: { presetId: 'vendeur', paliers: [{ seuil: 0, price: { exterieur: 36, interieur: 72 } }] },
    },
  },
};
const carte: WorldMap = {
  id: 'm', label: 'Carte',
  places: [{ id: lieuDeTest('A'), label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'a' } }, { id: lieuDeTest('B'), label: 'B', pos: { x: 9, y: 0 }, scene: { id: 'b' } }],
  routes: [route],
};
/** L'état que la validation du Marchandage du billet (`acquitterLeMarchandage`) écrit, gagné au départ de A. */
const gagneDepuisA = { marchandagesDeBillet: { [cleDeBillet('r', 'diligence', 'A')]: { won: true, drNet: 6, negotiator: true } } };

describe('#2534 M1 — route à double sens, billet d’auteur au départ de A, marchandé et gagné', () => {
  it('au départ de A : le billet d’auteur porte l’issue (palier marchandé)', () => {
    const offre = offreDePassage(carte, route, 'diligence', lieuDeTest('A'), gagneDepuisA);
    if (!offre || offre.couvert) throw new Error('aucune offre au départ de A');
    expect(toBrass(transportCost(offre.tarif, 'exterieur', [100], CAT, offre.issue)), 'palier 3/- × 0,9 (Négociateur, LDB 10 l.814)').toBe(33);
  });
  it('au départ de B : billet implicite au km, prix PLEIN — l’issue de A ne s’y applique pas', () => {
    const offre = offreDePassage(carte, route, 'diligence', lieuDeTest('B'), gagneDepuisA);
    if (!offre || offre.couvert) throw new Error('aucune offre au départ de B');
    expect(offre.issue).toBeUndefined();
    expect(offre.vendeurPresetId).toBeUndefined();
    const plein = toBrass(transportCost(billetImplicite(100, 'diligence')!, 'exterieur', [100], CAT));
    expect(toBrass(transportCost(offre.tarif, 'exterieur', [100], CAT, offre.issue))).toBe(plein);
  });
});

describe('les passages d’un chemin prévu (MyEdO/game#6406)', () => {
  it('la suite d’un billet pris en route ne coûte rien ; au-delà d’elle, ou dans un autre mode, le tronçon se paie', () => {
    const billet = { routeId: 'a', vehicule: 'diligence', classeId: 'exterieur', routesRestantes: ['b'] };
    const troncon = (id: string, passage: number, mode = 'diligence') => ({ route: { id }, mode, passage });
    expect(prixDesPassages([{ ...troncon('a', 10), billet }, troncon('b', 7), troncon('c', 5)])).toBe(15);
    expect(prixDesPassages([{ ...troncon('a', 10), billet }, troncon('b', 7, 'coche')])).toBe(17);
    expect(prixDesPassages([{ ...troncon('a', 10), billet }, troncon('c', 5), troncon('b', 7)])).toBe(22);
  });
});
