/** Le marchand et les règles de marché au banc du noyau. */
import { entreeDeGeste } from '../engine/journal';
import { degatsSubis } from '../engine/repair';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { acheterAuPanier } from './marchand.testkit';
import type { Combatant } from '../engine/types';
import { toBrass, type Money } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { withBourseMoney } from '../engine/bourse';
import { applyEffects } from './effets/effets';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { etapeDuGenre, marchanderChezLeMarchand, validerLeMarchandage } from './cargaison.testkit';
import { banc, jeterLEvaluation, reset, poserLeBancDeJeu } from './boucleDeJeu.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeJeu();

/** Seede la Bourse d'un héros (défaut 'h', bénéficiaire des tests marchand) — la monnaie est portée par
 *  chaque héros (SOCLE POSSESSIONS §8, #531), donc un montant de test s'installe via `verserEnBourse`. */
function seedBourse(m: Money, id = 'h') {
  verserEnBourse(banc.getState, banc.setState, id, m);
}

describe('Marchand — ouvrirLeMarchand / achat et vente au panier (#2)', () => {
  const hero = (): Combatant => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [], characteristics: {}, wounds: blessuresDeBase(10), conditions: [], weapons: [] });
  const merchantScene = () => {
    const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
    sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
    return sc;
  };

  it('ouvrirLeMarchand : crée un stock (Commune toujours présente) + état merchant', () => {
    banc.setState({ party: [hero()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    const m = banc.getState().merchant!;
    expect(m.entityId).toBe('pnj');
    expect(m.stock.length).toBeGreaterThan(0); // au moins les Communes de la catégorie
    expect(m.resaleRate).toBe(0.5); // base ½ du prix listé (LDB 59 l.54)
  });

  it('achat au panier : débite la Bourse, donne l’objet à stats au héros, décrémente la qty', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 5, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const line = banc.getState().merchant!.stock[0];
    const before = toBrass(partyMoneyTotal(banc.getState));
    acheterAuPanier(banc.getState, line.id);
    const st = banc.getState();
    expect(st.party[0].items!.some((i) => i.trappingId === line.id)).toBe(true);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeLessThan(before);
    expect(st.merchant!.stock.find((l) => l.id === line.id)?.qty ?? 0).toBe(line.qty - 1);
  });

  it('achat au panier refusé si Bourse insuffisante (objet inchangé)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    const line = banc.getState().merchant!.stock[0];
    acheterAuPanier(banc.getState, line.id);
    expect(banc.getState().party[0].items!.length).toBe(0);
  });

  it('panier : ajouterAuPanier → payer débite le total + met en attente de répartition → confirm distribue', () => {
    banc.setState({ party: [hero(), combattantDeTest({ id: 'autre', label: 'Autre', camp: 'groupe', items: [] })], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    expect(banc.getState().merchant!.cart).toEqual([{ id, qty: 2 }]);
    const before = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    const st = banc.getState();
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeLessThan(before); // total débité
    expect(st.merchant!.cart).toEqual([]); // panier vidé
    expect(st.merchant!.pendingDistribution).toHaveLength(2); // 2 objets en attente de répartition
    st.fenetreChoisir('marchand', 'repartition', st.merchant!.pendingDistribution![0].uid, 'h');
    st.fenetreChoisir('marchand', 'repartition', st.merchant!.pendingDistribution![1].uid, 'h');
    st.fenetreValider('marchand');
    const st2 = banc.getState();
    expect(st2.merchant!.pendingDistribution).toBeNull();
    expect(st2.party[0].items!.filter((i) => i.trappingId === id)).toHaveLength(2);
  });

  it('panier : après Marchandage, AJOUT bloqué mais RETRAIT permis (« j’en prends un de moins »)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty >= 2)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id); // qty 2
    banc.setState((s) => ({ merchant: { ...s.merchant!, bargainBuy: { won: true, drNet: 2, negotiator: false } } })); // négocié
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id); // bloqué
    expect(banc.getState().merchant!.cart.find((c) => c.id === id)!.qty).toBe(2);
    banc.getState().fenetreChoisir('marchand', 'oterDuPanier', id); // retrait OK
    expect(banc.getState().merchant!.cart.find((c) => c.id === id)!.qty).toBe(1);
  });

  it('Marchandage NON conclu : quitter sans payer → bloqué jusqu’au réassort, PERSISTE à la réouverture', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.setState((s) => ({ merchant: { ...s.merchant!, bargainBuy: { won: true, drNet: 2, negotiator: false } } })); // négocié
    banc.getState().fenetreFermer('marchand'); // quitte SANS payer
    expect(banc.getState().journal.filter((e) => e.sorte === 'geste')).toEqual([entreeDeGeste(null, { verbe: 'renierLeMarche' })]);
    banc.getState().ouvrirLeMarchand('pnj'); // réouverture (même réassort)
    expect(banc.getState().merchant!.bargainLocked).toBe(true); // l'info est gardée
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined(); // le marchand refuse de marchander
  });

  it('marchand.refuser buy : vide le panier, annule la remise, VERROU PARTAGÉ (bloque achat ET vente), persiste', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.setState((s) => ({ merchant: { ...s.merchant!, bargainBuy: { won: true, drNet: 2, negotiator: false } } })); // négocié
    banc.getState().fenetreChoisir('marchand', 'refuser', 'achat');
    const st = banc.getState();
    expect(banc.getState().journal.filter((e) => e.sorte === 'geste')).toEqual([entreeDeGeste(null, { verbe: 'refuserLeMarche' })]);
    expect(st.merchant!.cart).toEqual([]);
    expect(st.merchant!.bargainBuy ?? null).toBeNull(); // remise annulée
    expect(st.merchant!.bargainLocked).toBe(true);
    // verrou PARTAGÉ : la VENTE est aussi bloquée
    banc.getState().fenetreChoisir('marchand', 'marchander', 'vente');
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined();
    banc.getState().fenetreFermer('marchand');
    banc.getState().ouvrirLeMarchand('pnj');
    expect(banc.getState().merchant!.bargainLocked).toBe(true); // persiste
  });

  it('marchand.refuser sell : annule l’offre + VERROU PARTAGÉ (bloque l’ACHAT aussi)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.setState((s) => ({ merchant: { ...s.merchant!, bargainSell: { won: true, drNet: 2, negotiator: false } } })); // vente négociée
    banc.getState().fenetreChoisir('marchand', 'refuser', 'vente');
    const st = banc.getState();
    expect(st.merchant!.bargainSell ?? null).toBeNull();
    expect(st.merchant!.bargainLocked).toBe(true);
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat'); // achat aussi bloqué
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined();
  });

  it('vente négociée puis quittée SANS rien vendre → bloqué (vente non honorée)', () => {
    banc.setState({ party: [{ ...hero(), items: [{ uid: 'd', label: 'Dague', kind: 'melee', qualities: [], enc: 0, equipped: false }] } as any], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.setState((s) => ({ merchant: { ...s.merchant!, bargainSell: { won: true, drNet: 2, negotiator: false } } }));
    banc.getState().fenetreFermer('marchand'); // quitte sans vendre
    banc.getState().ouvrirLeMarchand('pnj');
    expect(banc.getState().merchant!.bargainLocked).toBe(true);
  });

  it('Marchandage CONCLU (payé) : pas de blocage à la réouverture', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.setState((s) => ({ merchant: { ...s.merchant!, bargainBuy: { won: true, drNet: 2, negotiator: false } } }));
    banc.getState().fenetreChoisir('marchand', 'payer', true); // scelle le deal (paie)
    banc.getState().fenetreFermer('marchand');
    banc.getState().ouvrirLeMarchand('pnj');
    expect(banc.getState().merchant!.bargainLocked).toBe(false); // pas de pénalité
  });

  it('panier : ajouterAuPanier plafonne à la quantité en stock', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const line = banc.getState().merchant!.stock.find((l) => l.qty > 0)!;
    for (let i = 0; i < line.qty + 5; i++) banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', line.id);
    expect(banc.getState().merchant!.cart.find((c) => c.id === line.id)!.qty).toBe(line.qty);
  });

  it('ajouterAuPanier : refuse une unité que la Bourse ne couvre pas (panier vide)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 0, silver: 0, brass: 1 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    expect(banc.getState().merchant!.cart).toHaveLength(0);
  });

  it('marchand.payer : refuse si Bourse insuffisante (panier intact, rien en répartition)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.setState({ party: [withBourseMoney(banc.getState().party[0], { gold: 0, silver: 0, brass: 1 }, idsDeTest)] }); // la bourse fond entre le panier et le paiement
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    const st = banc.getState();
    expect(st.merchant!.pendingDistribution ?? null).toBeNull();
    expect(st.merchant!.cart).toHaveLength(1);
  });

  it('la sortie du marchand valide une répartition en attente (objets non perdus, par défaut au 1er héros)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    banc.getState().fenetreFermer('marchand'); // ferme sans confirmer → flush au sac du 1er héros
    expect(banc.getState().party[0].items!.some((i) => i.trappingId === id)).toBe(true);
  });

  it('vente (panier) : crédite resaleRate × prix et retire l’objet du héros', () => {
    const h = hero(); poserLInventaire(h, [{ uid: 'x', trappingId: 'hallebarde', label: 'Hallebarde', kind: 'melee', qualities: [], enc: 3, equipped: false }] as any);
    banc.setState({ party: [h], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().fenetreChoisir('marchand', 'ajouterALaVente', 'x');
    banc.getState().fenetreChoisir('marchand', 'vendre', true);
    const st = banc.getState();
    expect(st.party[0].items!.find((i) => i.uid === 'x')).toBeUndefined();
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeGreaterThan(0); // Hallebarde 2 CO × 10 %
  });

  it('marchand.reparer : remet en état contre 10 %/PA, débite la Bourse (#2d)', () => {
    const h = hero(); poserLInventaire(h, [{ uid: 'a', trappingId: 'chemise-de-mailles', label: 'Chemise de mailles', kind: 'armor', pa: 3, locs: ['corps'], usure: { corps: 2 }, qualities: [], enc: 1, equipped: true } as any]);
    banc.setState({ party: [h], scene: merchantScene() }); seedBourse({ gold: 5, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const before = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreChoisir('marchand', 'reparer', 'a');
    const st = banc.getState();
    expect(degatsSubis(st.party[0].items!.find((i) => i.uid === 'a')!)).toBe(0); // réparé
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeLessThan(before); // débité
  });

  it('marchand.reparer : refuse une armure intacte — pas de débit', () => {
    const h = hero(); poserLInventaire(h, [{ uid: 'b', label: 'Chemise de mailles', kind: 'armor', pa: 3, qualities: [], enc: 1, equipped: true } as any]);
    banc.setState({ party: [h], scene: merchantScene() }); seedBourse({ gold: 5, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const before = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreChoisir('marchand', 'reparer', 'b');
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(before); // rien à réparer
  });

  it('marchand.reparer : répare une ARME endommagée à 10 %/point (LDB 62 l.133)', () => {
    const h = hero(); poserLInventaire(h, [{ uid: 'w', trappingId: 'dague', label: 'Dague', kind: 'melee', damage: { plusBF: true, flat: 2 }, damageTaken: 1, qualities: [], enc: 0, equipped: true } as any]);
    banc.setState({ party: [h], scene: merchantScene() }); seedBourse({ gold: 5, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const before = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreChoisir('marchand', 'reparer', 'w');
    const st = banc.getState();
    expect(degatsSubis(st.party[0].items!.find((i) => i.uid === 'w')!)).toBe(0); // réparée
    expect(toBrass(partyMoneyTotal(banc.getState))).toBeLessThan(before); // débité
  });

  const negotiator = (): Combatant => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [], characteristics: { sociabilite: 40 }, skills: [], talents: [], wounds: blessuresDeBase(10), conditions: [], weapons: [] });

  it('marchand.marchander : ouvre l’étape de Marchandage du négociateur, opposée au bargainSkill de l’archétype (#2c ; LDB 59 l.43)', () => {
    banc.setState({ party: [negotiator()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    const etape = marchanderChezLeMarchand(banc.getState, 'achat', 50);
    expect(etape).toMatchObject({ kind: 'marchand-marchandage', actorId: 'h', meta: { mode: 'achat', opposed: { aT: { base: 45, target: 45, roll: 50 } } } }); // armurier.bargainSkill
  });

  it('le Marchandage validé verrouille le MODE achat ; 2ᵉ achat no-op mais la vente reste possible (B, #2c)', () => {
    banc.setState({ party: [negotiator()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    marchanderChezLeMarchand(banc.getState, 'achat', 80); // le marchand : 80 contre 45, DR −4
    validerLeMarchandage(banc.getState, () => {}, 10); // le négociateur : 10 contre 40, DR +3
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined();
    expect(banc.getState().merchant!.bargainBuy).toEqual({ won: true, drNet: 7, negotiator: false });
    expect(banc.getState().merchant!.soured).toBeFalsy(); // gagné → pas de méfiance
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat'); // achat déjà négocié → no-op
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined();
    banc.getState().fenetreChoisir('marchand', 'marchander', 'vente'); // la vente est une négociation DISTINCTE → s'ouvre
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')?.meta?.mode).toBe('vente');
  });

  it('le Marchandage validé : un échec « de beaucoup » (net DR ≥ 6) rend le marchand méfiant → plus de marchandage (C, #2c)', () => {
    banc.setState({ party: [negotiator()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    marchanderChezLeMarchand(banc.getState, 'achat', 10); // le marchand : 10 contre 45, DR +3
    validerLeMarchandage(banc.getState, () => {}, 90); // le négociateur : 90 contre 40, DR −5
    expect(banc.getState().merchant!.soured).toBe(true);
    banc.getState().fenetreChoisir('marchand', 'marchander', 'vente'); // marchand méfiant → toute négociation bloquée
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined();
  });

  it('achat au panier : applique le facteur de Marchandage verrouillé (−20 % < plein) (#2c)', () => {
    const buyWith = (bargain: { won: boolean; drNet: number; negotiator: boolean } | null): number => {
      reset();
      banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
      banc.getState().ouvrirLeMarchand('pnj');
      const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
      banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id); // le Marchandage porte sur le panier déjà composé (LDB 59 l.43)
      banc.setState({ merchant: { ...banc.getState().merchant!, bargainBuy: bargain } });
      const before = toBrass(partyMoneyTotal(banc.getState));
      banc.getState().fenetreChoisir('marchand', 'payer', true);
      return before - toBrass(partyMoneyTotal(banc.getState));
    };
    const full = buyWith(null);
    const discounted = buyWith({ won: true, drNet: 6, negotiator: false }); // ×0.8
    expect(full).toBeGreaterThan(0);
    expect(discounted).toBeLessThan(full);
  });

  it('vente (panier), LDB 59 l.54 + arbitrage #2547 : défaut/perdu = ¼, GAGNÉ = ½, gagné + Négociateur = ½ × 1,1', () => {
    const sellWith = (bargainSell: { won: boolean; drNet: number; negotiator: boolean } | null): number => {
      const h = hero(); poserLInventaire(h, [{ uid: 'x', trappingId: 'hallebarde', label: 'Hallebarde', kind: 'melee', qualities: [], enc: 3, equipped: false }] as any);
      reset();
      banc.setState({ party: [h], scene: merchantScene() });
      banc.getState().ouvrirLeMarchand('pnj');
      const m = banc.getState().merchant!;
      banc.setState({ merchant: { ...m, bargainSell } });
      banc.getState().fenetreChoisir('marchand', 'ajouterALaVente', 'x');
      banc.getState().fenetreChoisir('marchand', 'vendre', true);
      return toBrass(partyMoneyTotal(banc.getState));
    };
    const lowball = sellWith(null); // ¼ par défaut (le marchand lowballe)
    const won = sellWith({ won: true, drNet: 2, negotiator: false }); // ½ (on a tenu notre prix)
    const lost = sellWith({ won: false, drNet: 0, negotiator: false }); // ¼ (rabaissé)
    const wonNegotiator = sellWith({ won: true, drNet: 2, negotiator: true });
    const lostNegotiator = sellWith({ won: false, drNet: 1, negotiator: true });
    expect(won).toBe(2 * lowball); // gagner le marchandage double le gain
    expect(wonNegotiator).toBe(Math.round(won * 1.1)); // Négociateur : +10 % (LDB 10 l.814)
    expect(lost).toBe(lowball); // perdre = ne pas négocier = ¼
    expect(lostNegotiator).toBe(lowball);
  });

  it('achat au panier : applique la majoration d’achat paramétrable (buyMarkup) — marchand plus cher (#2)', () => {
    const buyAt = (markup: number): number => {
      reset();
      banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 50, silver: 0, brass: 0 });
      banc.getState().ouvrirLeMarchand('pnj');
      const m = banc.getState().merchant!;
      banc.setState({ merchant: { ...m, buyMarkup: markup } });
      const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
      const before = toBrass(partyMoneyTotal(banc.getState));
      acheterAuPanier(banc.getState, id);
      return before - toBrass(partyMoneyTotal(banc.getState));
    };
    expect(buyAt(1.5)).toBeGreaterThan(buyAt(1)); // +50 % → coûte plus cher
  });

  const appraiser = (): Combatant => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', characteristics: { intelligence: 30 }, skills: [{ id: 'evaluation', characteristic: 'intelligence', advances: 10 }], talents: [], items: [{ uid: 'm', label: 'Épée', kind: 'melee', qualities: [{ id: 'de-plaies-atroces' }], enc: 1, equipped: false, identified: false }], wounds: blessuresDeBase(10), conditions: [], weapons: [] });

  it('evaluerLObjet : ouvre l’étape d’Évaluation de l’objet non identifié (#2e)', () => {
    banc.setState({ party: [appraiser()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().evaluerLObjet('m');
    const etape = etapeDuGenre(banc.getState, 'marchand-evaluation')!;
    expect(etape.meta?.aEvaluer).toBe('m');
    expect(etape.target).toBe(40); // Int 30 + Évaluation 10, Intermédiaire +0
  });

  it('evaluerLObjet : personne qui puisse tenter l’Évaluation (LDB 09 l.30) → refus NOMMÉ, aucune fenêtre', () => {
    const profane = { ...appraiser(), skills: [] } as Combatant;
    banc.setState({ party: [profane], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().evaluerLObjet('m');
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')).toBeUndefined();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'nonTentable', qui: null, quoi: { skill: { id: 'evaluation' } } });
  });

  it('l’Évaluation réussie identifie l’objet : le champ `identified` disparaît (LDB 59 l.41 ; #4880)', () => {
    banc.setState({ party: [appraiser()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().evaluerLObjet('m');
    jeterLEvaluation(10);
    expect(banc.getState().party[0].items!.find((i) => i.uid === 'm')!).not.toHaveProperty('identified');
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')).toBeUndefined();
  });

  it('l’Évaluation manquée : l’objet reste non identifié (#2e)', () => {
    banc.setState({ party: [appraiser()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().evaluerLObjet('m');
    jeterLEvaluation(90);
    expect(banc.getState().party[0].items!.find((i) => i.uid === 'm')!.identified).toBe(false);
  });

  it('Effet openMerchant : ouvre la boutique d’une entité depuis un dialogue (#2)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() });
    applyEffects(banc.getState, banc.setState, [{ type: 'openMerchant', entityId: { id: 'pnj' } }]);
    expect(banc.getState().merchant?.entityId).toBe('pnj');
  });

  it('re-stock : la déplétion PERSISTE entre visites sans temps écoulé (#T3)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 5, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    const q0 = banc.getState().merchant!.stock.find((l) => l.id === id)!.qty;
    acheterAuPanier(banc.getState, id);
    banc.getState().fenetreFermer('marchand');
    banc.getState().ouvrirLeMarchand('pnj'); // ré-ouverture immédiate → stock déplété conservé
    expect(banc.getState().merchant!.stock.find((l) => l.id === id)!.qty).toBe(q0 - 1);
  });

  it('re-stock : après ≥ restockDays (1 j), le stock est re-tiré frais (#T3)', () => {
    const t0 = banc.getState().gameTime;
    banc.setState({ party: [hero()], scene: merchantScene() }); seedBourse({ gold: 5, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const rolled0 = banc.getState().merchantStocks['pnj'].rolledAt;
    const id = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    acheterAuPanier(banc.getState, id);
    banc.getState().fenetreFermer('marchand');
    banc.setState({ gameTime: t0 + 2 * 24 * 60 }); // +2 jours (≥ restockDays défaut 1)
    banc.getState().ouvrirLeMarchand('pnj');
    const rolled1 = banc.getState().merchantStocks['pnj'].rolledAt;
    expect(rolled1).toBeGreaterThan(rolled0); // re-tiré au nouveau temps (stock frais)
    expect(rolled1).toBe(t0 + 2 * 24 * 60);
  });
});

describe('Marché — règles optionnelles (marche-mode / marche-guildes)', () => {
  const hero = (): Combatant => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [], characteristics: { sociabilite: 35 }, skills: [], wounds: blessuresDeBase(10), conditions: [], weapons: [] });
  const merchantScene = () => {
    const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
    sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
    return sc;
  };

  it("marche-mode 'sans-disponibilite' : le stock est un superset du mode complet (tout le catalogue, pas de Test)", () => {
    banc.setState({ party: [hero()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    const complet = banc.getState().merchant!.stock.length;
    banc.setState({ merchant: null, merchantStocks: {} });
    banc.recomposer(catalogueDuBanc({ 'marche-mode': 'sans-disponibilite' }));
    banc.getState().ouvrirLeMarchand('pnj');
    const sansDispo = banc.getState().merchant!.stock.length;
    expect(sansDispo).toBeGreaterThan(0);
    expect(sansDispo).toBeGreaterThanOrEqual(complet);
  });

  it("marche-mode 'sans-marchandage' : marchander ne propose plus de Marchandage", () => {
    banc.setState({ party: [hero()], scene: merchantScene() });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeDefined(); // complet : Marchandage proposé
    banc.setState({ pendingCascade: null });
    banc.recomposer(catalogueDuBanc({ 'marche-mode': 'sans-marchandage' }));
    banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined(); // désactivé
  });

  it('marche-guildes : ouvrirLeMarchand produit un stock valide (Guildes câblées sans casse)', () => {
    banc.setState({ party: [hero()], scene: merchantScene() });
    banc.recomposer(catalogueDuBanc({ 'marche-guildes': true }));
    banc.getState().ouvrirLeMarchand('pnj');
    expect(banc.getState().merchant!.stock.length).toBeGreaterThan(0);
  });
});
