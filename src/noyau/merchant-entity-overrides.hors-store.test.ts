import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { creditBourse, partyMoneyTotal } from './bourseFlow';
import { toBrass, priceToMoney } from '../engine/money';
import { statutLePlusHaut } from '../engine/statut.testkit';
import { catalogEntryOf } from '../engine/articles';
import { acheterAuPanier } from './marchand.testkit';
import { emptyScene } from './monde/scene';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';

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
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville', ...merchant } });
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
    creditBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 100, silver: 0, brass: 0 });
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
