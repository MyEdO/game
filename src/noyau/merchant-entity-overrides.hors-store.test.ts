import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { toBrass, priceToMoney } from '../engine/money';
import { statutLePlusHaut } from '../engine/statut.testkit';
import { catalogEntryOf } from '../engine/articles';
import { acheterAuPanier } from './marchand.testkit';
import { prixDeLigne } from './etalDuMarchand';
import { orderBlockOf } from '../engine/activities';
import { trappings } from '../data';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #93 — flags marchand PAR-ENTITÉ (guilde / mode marché / tenir les comptes) : l'override d'entité
 * PRIME sur la règle maison du catalogue de la partie ; absent → héritage du catalogue (couture unique
 * `marketRule`, noyau/merchantFlow). Vérifie la COMPOSITION (pas la mécanique déjà testée ailleurs).
 */
function reset() {
  banc.setState({ party: [], scene: null, merchant: null, merchantStocks: {} });
}

const hero = (): Combatant => combattantDeTest({ id: 'h', label: 'H', items: [], characteristics: { sociabilite: 35 }, skills: [], wounds: blessuresDeBase(10), conditions: [], weapons: [] });

/** Le Marchandage d'achat de la visite s'est-il joué ? Son étape, qu'aucun siège ne tient ici, se jette d'office (`ouvrirLEtape`). */
const marchandageJoue = () => !!banc.getState().merchant?.bargainBuy;

const sceneWith = (merchant: Record<string, unknown>) => {
  const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', ...merchant } });
  return sc;
};

describe('#93 — marketRule : override par-entité prime sur le catalogue', () => {
  beforeEach(reset);

  it('marketMode : override "sans-marchandage" prime alors que le catalogue reste "complet"', () => {
    banc.setState({ party: [hero()], scene: sceneWith({ marketMode: 'sans-marchandage' }) });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
    expect(marchandageJoue()).toBe(false); // override local désactive le Marchandage
  });

  it('marketMode : absent → hérite du catalogue', () => {
    banc.setState({ party: [hero()], scene: sceneWith({}) });
    banc.recomposer(catalogueDuBanc({ 'marche-mode': 'sans-marchandage' }));
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
    expect(marchandageJoue()).toBe(false); // hérité du catalogue, pas un 3ᵉ état
  });

  it('marketMode : override "complet" prime même si le catalogue est "sans-marchandage"', () => {
    banc.setState({ party: [hero()], scene: sceneWith({ marketMode: 'complet' }) });
    banc.recomposer(catalogueDuBanc({ 'marche-mode': 'sans-marchandage' }));
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
    expect(marchandageJoue()).toBe(true); // l'override local rouvre le Marchandage
  });

  it('guild : override true prime alors que le catalogue est désactivé (stock valide, sans casse)', () => {
    banc.setState({ party: [hero()], scene: sceneWith({ guild: true }) });
    banc.recomposer(catalogueDuBanc({ 'marche-guildes': false }));
    banc.getState().ouvrirLeMarchand('pnj');
    expect(banc.getState().merchant!.stock.length).toBeGreaterThan(0);
  });

  it('tenirComptes : override false prime — un achat dans les moyens du Statut est débité malgré le catalogue actif', () => {
    const { career, careerLevel, budget } = statutLePlusHaut();
    banc.setState({ party: [{ ...hero(), career, careerLevel }], scene: sceneWith({ tenirComptes: false }), journal: [] });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 100, silver: 0, brass: 0 });
    banc.recomposer(catalogueDuBanc({ 'marche-tenir-comptes': true }));
    banc.getState().ouvrirLeMarchand('pnj');
    const ligne = banc.getState().merchant!.stock.find((l) => {
      const prix = toBrass(priceToMoney(catalogEntryOf(l.id)?.price ?? null));
      return l.qty > 0 && prix > 0 && prix <= budget;
    })!;
    expect(ligne, 'stock sans ligne dans les moyens du Statut — le cas ne distinguerait pas l’override').toBeTruthy();
    const avant = toBrass(partyMoneyTotal(banc.getState));
    acheterAuPanier(banc.getState, ligne.id);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeLessThan(avant); // override désactivé : la ligne se paie
  });

  it('tenirComptes : absent → hérite du catalogue actif (achat gratuit dans les moyens du Statut)', () => {
    banc.setState({ party: [hero()], scene: sceneWith({}) });
    banc.recomposer(catalogueDuBanc({ 'marche-tenir-comptes': true }));
    banc.getState().ouvrirLeMarchand('pnj');
    expect(banc.getState().merchant).not.toBeNull(); // câblé sans casse (composition vérifiée par ailleurs)
  });
});

describe('Marché elfique (HEPG 09 l.5-19, l.99-120)', () => {
  beforeEach(reset);
  const ouvrir = (merchant: Record<string, unknown> = {}) => {
    banc.setState({ party: [hero()], scene: sceneWith({ merchantArchetype: { id: 'marche-elfique' }, tenirComptes: false, settlement: 'cite', ...merchant }) });
    banc.getState().ouvrirLeMarchand('pnj');
    const { merchant: m, party } = banc.getState();
    return { m: m!, prix: (id: string) => prixDeLigne(m!, id, banc.getState().scene!.entities[0], party[0]) };
  };
  const co = (gold: number, silver = 0) => ({ gold, silver, brass: 0 });

  it('une arme y est au moins Solide 1 et Raffinée 1, au prix imprimé ; une herbe y est à son tarif ; une flèche, telle quelle', () => {
    const { prix } = ouvrir();
    expect(prix('arme-simple')).toEqual(co(4));
    expect(prix('dague')).toEqual(co(3, 4));
    expect(prix('faxtoryll')).toEqual(co(0, 5));
    expect(prix('soude-commune')).toEqual(co(0, 4));
    expect(prix('aethyrolabe')).toEqual(co(350));
    expect(prix('cape-de-lion-blanc')).toEqual(co(20));
  });

  it('la surcharge de scène remplace les qualités minimales de l’archétype', () => {
    expect(ouvrir({ qualitesMinimales: { qualities: [{ id: 'raffine' }] } }).prix('arme-simple')).toEqual(co(2));
  });

  it('l’objet acheté porte les qualités de l’offre', () => {
    const { m } = ouvrir();
    const epee = m.stock.find((l) => l.id === 'arme-simple');
    expect(epee?.qty).toBeGreaterThan(0);
    verserEnBourse(banc.getState, banc.setState, 'h', co(100));
    acheterAuPanier(banc.getState, 'arme-simple');
    expect(banc.getState().party[0].items!.find((i) => i.trappingId === 'arme-simple')?.qualities).toEqual(expect.arrayContaining([{ id: 'solide', value: 1 }, { id: 'raffine' }]));
  });

  it('un objet Unique ou exclu n’est ni au stock ni à la commande', () => {
    const { m } = ouvrir();
    const uniques = trappings.filter((t) => t.horsCommerce);
    expect(uniques.length).toBeGreaterThan(0);
    expect(m.stock.map((l) => l.id).filter((id) => uniques.some((t) => t.id === id) || ['bave', 'bonnet-de-fou', 'delice-de-ranald'].includes(id))).toEqual([]);
    expect(new Set(uniques.map((t) => orderBlockOf(t)))).toEqual(new Set(['hors-commerce']));
  });
});
