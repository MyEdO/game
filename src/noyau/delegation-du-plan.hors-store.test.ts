/**
 * LA DÉLÉGATION DU PLAN (MyEdO/game#5214 D2, #5601) : `suivreLePlanDuHeros` fait suivre au héros son plan par le canal du
 * noyau (`canalDuNoyau`), les verbes du joueur seuls : l'objet du plan à l'étal du lieu de sa compagnie, puis ses PX.
 * Le joueur qui délègue et le pilote IA jouent le même verbe ; un refus arrête le plan, l'étal ne reste jamais ouvert.
 *
 * Carte, scènes, échoppe, article et plan DÉCLARÉS par le banc du plan (`delegationDuPlan.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, type Banc } from './banc.testkit';
import { ARTICLE, ECHOPPE, ETAL, LIBELLE_DE_L_OFFRE, OFFRE_D_ACHAT, REF_DE_L_ARTICLE, ouvrirLeBancDuPlan, type BancDuPlan } from './delegationDuPlan.testkit';
import { engage } from './creation/engagement.testkit';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { ecrireActeur } from './monde/combatants';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { jouerPourLIA } from './piloteDeCascade';
import { acheterLesObjetsDuPlan, canalDuNoyau } from './delegationDuPlan';
import { echoppesDInterlude } from './interlude/evenement';
import { nomDe } from '../engine/nom';
import { toMoney } from '../engine/money';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { validerLeLotDeDes, lotOuvert } from './cargaison.testkit';

let banc: Banc;
let lu: BancDuPlan;
const g = () => banc.getState();
const heros = (id: string) => lu.heros(id);
const bourse = (id: string) => lu.bourse(id);
const unites = (id: string) => lu.unites(id);
const enStock = () => lu.enStock();
const stockTire = () => lu.stockTire();
/** Les entrées écrites au journal depuis `avant` : il ne garde que ses dernières, sa longueur ne les compte pas. */
const ecritesDepuis = (avant: ReturnType<typeof g>['journal']) => g().journal.filter((e) => !avant.includes(e));

/** Le geste du héros `a1`, premier vivant de la compagnie qui prend l'offre d'achat de l'échoppe. */
const PRISE_DE_L_OFFRE = { sorte: 'geste', acteur: { id: 'a1', nom: 'Héros a1' }, geste: { verbe: 'accepterLOffre', offre: LIBELLE_DE_L_OFFRE, lieu: 'L’échoppe' } };

/** Le banc du plan (`ouvrirLeBancDuPlan`), son échoppe sans offre de boutique si `sansBoutique`. */
function ouvrir(xp: number, groupeAilleurs: boolean, sansBoutique = false): void {
  lu = ouvrirLeBancDuPlan(xp, groupeAilleurs, sansBoutique);
  banc = lu.banc;
}

describe('le joueur délègue le plan de son héros (MyEdO/game#5601)', () => {
  it('le héros achète l’objet manquant à l’étal de son lieu, puis dépense ses PX', () => {
    ouvrir(1000, false);
    const stock = stockTire();
    expect(stock, 'article en stock').toBeGreaterThan(0);
    const [bourseAvant, journalAvant] = [bourse('a1'), g().journal];
    g().suivreLePlanDuHeros('a1');
    expect(unites('a1'), 'l’objet du plan va au héros').toBe(1);
    expect(enStock(), 'le stock s’épuise de 1').toBe(stock - 1);
    expect(bourse('a1'), 'sa bourse paie').toBeLessThan(bourseAvant);
    expect(heros('a1').xp, 'ses PX se dépensent').toBeLessThan(1000);
    expect(g().merchant, 'l’étal est fermé').toBeNull();
    expect(ecritesDepuis(journalAvant).length).toBeGreaterThan(0);
  });

  it('sans PX ni objet à acheter, le refus qui arrête le plan se dit, sans effet ni étal ouvert', () => {
    ouvrir(0, false);
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    const avant = heros('a1');
    g().suivreLePlanDuHeros('a1');
    expect(heros('a1').xp).toBe(avant.xp);
    expect(unites('a1')).toBe(0);
    expect(g().merchant).toBeNull();
    expect(g().refus?.raison, 'le refus se dit au joueur').toEqual({ motif: 'pxInsuffisantsDuHeros', qui: 'Héros a1', cout: 25 });
  });

  it('l’objet hors stock est sauté, les PX se dépensent, et la boucle se termine', () => {
    ouvrir(1000, false);
    stockTire();
    banc.setState((s) => ({ merchantStocks: { ...s.merchantStocks, [ETAL]: { ...s.merchantStocks[ETAL], stock: s.merchantStocks[ETAL].stock.map((l) => ({ ...l, qty: 0 })) } } }));
    g().suivreLePlanDuHeros('a1');
    expect(unites('a1')).toBe(0);
    expect(heros('a1').xp).toBeLessThan(1000);
    expect(g().merchant).toBeNull();
  });
});

describe('une seule source de ce qu’un établissement offre : l’offre qui ouvre sa boutique (#5477)', () => {
  it('la délégation prend l’offre d’achat de l’échoppe, quel que soit son id, que le journal nomme, et y achète', () => {
    ouvrir(1000, false);
    stockTire();
    const entrees = capterLesEntrees(banc);
    g().suivreLePlanDuHeros('a1');
    expect(entrees).toContainEqual(PRISE_DE_L_OFFRE);
    expect(unites('a1')).toBe(1);
  });

  it('l’échoppe dont aucune offre n’ouvre la boutique n’est proposée ni à l’intermède ni à la délégation', () => {
    ouvrir(1000, false);
    expect(echoppesDInterlude(g()).map((e) => e.geste), 'l’échoppe achetable : son offre de boutique').toEqual([{ verbe: 'prendreLOffre', args: [ECHOPPE, OFFRE_D_ACHAT] }]);
    ouvrir(1000, false, true);
    expect(echoppesDInterlude(g()), 'son offre `entrer` ouvre le port : aucune échoppe').toEqual([]);
    g().suivreLePlanDuHeros('a1');
    expect([unites('a1'), g().merchant]).toEqual([0, null]);
  });
});

describe('la délégation respecte la main et les sièges (MyEdO/game#5214 D1, D2)', () => {
  it('l’objet acheté se porte (`equiperLObjet`)', () => {
    ouvrir(1000, false);
    stockTire();
    g().suivreLePlanDuHeros('a1');
    expect((heros('a1').items ?? []).filter((i) => i.trappingId === ARTICLE).map((i) => !!i.equipped)).toEqual([true]);
  });

  it('sous un étal ouvert, la délégation est refusée et le panier reste intact', () => {
    ouvrir(1000, false);
    g().ouvrirLaBoutique(ECHOPPE);
    validerLeLotDeDes(g);
    g().fenetreChoisir('marchand', 'ajouterAuPanier', ARTICLE);
    g().fenetreChoisir('marchand', 'ajouterAuPanier', ARTICLE);
    const panier = g().merchant?.cart;
    expect(panier?.length, 'deux articles au panier').toBeGreaterThan(0);
    g().suivreLePlanDuHeros('a1');
    expect(g().merchant?.cart).toEqual(panier);
    expect(heros('a1').xp, 'aucun PX dépensé').toBe(1000);
    expect(g().refus?.raison).toEqual({ motif: 'mainTenue' });
  });

  it('en combat, la délégation est refusée et rien n’est acheté', () => {
    ouvrir(1000, false);
    stockTire();
    banc.setState((s) => ({ scene: s.scene && { ...s.scene, encounters: [{ id: 'escarmouche' }] } }));
    g().lancerLeCombat('escarmouche', undefined, { noSurprise: true });
    expect(g().battle, 'le combat est lancé').not.toBeNull();
    const [bourseAvant, stock] = [bourse('a1'), enStock()];
    g().suivreLePlanDuHeros('a1');
    expect(g().refus?.raison).toEqual({ motif: 'planEnCombat' });
    expect([heros('a1').xp, bourse('a1'), unites('a1'), enStock()]).toEqual([1000, bourseAvant, 0, stock]);
  });

  it('l’invité qui délègue n’ouvre pas l’étal du monde, et achète ses PX', () => {
    ouvrir(1000, false);
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, roomCode: 'ABCDEF', seatNames: { 0: 'Hôte', 1: 'Invité' }, connection: 'connecte', ownership: { a1: 1 }, slots: [1, 1, 0, 0] } });
    const ouvertures: boolean[] = [];
    const stop = banc.subscribe((s, p) => { if (!!s.merchant !== !!p.merchant) ouvertures.push(!!s.merchant); });
    const refus: RaisonDuRefus[] = [];
    const issue = appliquerLIntentionDUnSiege(g, 1, 'suivreLePlanDuHeros', ['a1'], (x) => refus.push(x));
    stop();
    expect(issue).toBe('appliquee');
    expect(refus, 'les PX achetés, le refus de l’objet se dit au siège').toEqual([{ motif: 'decideParUnAutreSiege', siege: 'Hôte' }]);
    expect(ouvertures, 'l’étal ne s’ouvre jamais').toEqual([]);
    expect(g().merchantStocks[ETAL], 'aucun stock tiré ni persisté').toBeUndefined();
    expect(unites('a1')).toBe(0);
    expect(heros('a1').xp, 'ses PX se dépensent').toBeLessThan(1000);
  });

  it('un siège MJ présent : le tirage de l’étal ouvre sa fenêtre de lot, le canal le dit, rien d’acheté', () => {
    ouvrir(1000, false);
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 2 } }));
    const refus = canalDuNoyau(g(), g, 'a1').acheter({ genre: 'objet', ref: REF_DE_L_ARTICLE });
    expect(refus).toEqual({ motif: 'tirageEnAttente' });
    expect(lotOuvert(g()), 'la fenêtre du lot attend').not.toBeNull();
    expect(unites('a1')).toBe(0);
  });

  it('le héros que le choix du payeur refuse ne fait payer personne d’autre', () => {
    ouvrir(1000, false);
    g().recruterLeHeros(engage('h0'));
    stockTire();
    banc.setState((s) => ecrireActeur(s, ['a1', 'h0'], (h) => withBourseMoney(h, { gold: h.id === 'h0' ? 100 : 0, silver: 0, brass: 0 }, idsDeTest)));
    const bourseH0 = bourse('h0');
    const refus = canalDuNoyau(g(), g, 'a1').acheter({ genre: 'objet', ref: REF_DE_L_ARTICLE });
    expect(refus).toEqual({ motif: 'bourseDuPayeurInsuffisante', qui: nomDe(heros('a1')), cout: { gold: 0, silver: 1, brass: 0 } });
    expect(bourse('h0'), 'la bourse de h0 est intacte').toBe(bourseH0);
    expect([unites('a1'), unites('h0')]).toEqual([0, 0]);
    expect(g().merchant).toBeNull();
  });
});

describe('le canal du noyau (MyEdO/game#5214 D2)', () => {
  it('un objet que l’étal ne porte pas rend un refus, sans effet ni étal ouvert : jamais « accepté sans effet »', () => {
    ouvrir(1000, false);
    stockTire();
    banc.setState((s) => ({ merchantStocks: { ...s.merchantStocks, [ETAL]: { ...s.merchantStocks[ETAL], stock: s.merchantStocks[ETAL].stock.map((l) => ({ ...l, qty: 0 })) } } }));
    const [bourseAvant, xp] = [bourse('a1'), heros('a1').xp];
    const refus = canalDuNoyau(g(), g, 'a1').acheter({ genre: 'objet', ref: REF_DE_L_ARTICLE });
    expect(refus).toEqual({ motif: 'achatSansEffet', qui: nomDe(heros('a1')) });
    expect([bourse('a1'), heros('a1').xp, unites('a1')]).toEqual([bourseAvant, xp, 0]);
    expect(g().merchant).toBeNull();
  });

  it('l’article que la bourse ne paie pas rend son refus, sans le dire au journal ni payer', () => {
    ouvrir(1000, false);
    stockTire();
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    const { journal } = g();
    const refus = canalDuNoyau(g(), g, 'a1').acheter({ genre: 'objet', ref: REF_DE_L_ARTICLE });
    expect(refus).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ silver: 1 }) });
    expect(ecritesDepuis(journal), 'le refus revient au canal ; le journal ne dit que la prise de l’offre d’achat (#5477)')
      .toEqual([PRISE_DE_L_OFFRE]);
    expect([unites('a1'), g().merchant]).toEqual([0, null]);
  });
});

describe('le pilote IA suit le plan d’un héros de compagnie hors du groupe (MyEdO/game#5214)', () => {
  it('l’unique fenêtre `merchant` s’ouvre et se referme dans l’appel, l’objet et les PX achetés', () => {
    ouvrir(1000, true);
    const stock = lu.stockTire(g().compagnies[g().compagnies.length - 1].id);
    expect(stock).toBeGreaterThan(0);
    const ouvertures: boolean[] = [];
    const stop = banc.subscribe((s, p) => { if (!!s.merchant !== !!p.merchant) ouvertures.push(!!s.merchant); });
    const refus = jouerPourLIA(g, 'b1', (a) => a.suivreLePlanDuHeros('b1'));
    stop();
    expect(refus).toBeNull();
    expect(ouvertures, 'une ouverture, une fermeture').toEqual([true, false]);
    expect(g().merchant).toBeNull();
    expect(unites('b1')).toBe(1);
    expect(enStock()).toBe(stock - 1);
    expect(heros('b1').xp).toBeLessThan(1000);
  });

  it('un héros sans PX achète les seuls objets de son plan, sans refus', () => {
    ouvrir(0, true);
    const refus = jouerPourLIA(g, 'b1', () => acheterLesObjetsDuPlan(g, banc.setState, 'b1'));
    expect([refus, unites('b1'), g().merchant]).toEqual([null, 1, null]);
  });

  it('le refus qui arrête le plan revient au pilote, rien d’acheté', () => {
    ouvrir(0, true);
    banc.setState((s) => ecrireActeur(s, 'b1', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    const { journal } = g();
    const refus = jouerPourLIA(g, 'b1', (a) => a.suivreLePlanDuHeros('b1'));
    expect(refus).toEqual({ motif: 'pxInsuffisantsDuHeros', qui: 'Héros b1', cout: 25 });
    expect(ecritesDepuis(journal), 'le refus ne va pas au journal').toEqual([]);
    expect(g().merchant).toBeNull();
  });
});
