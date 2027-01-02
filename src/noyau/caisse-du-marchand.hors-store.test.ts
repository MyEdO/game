/**
 * La caisse d'une échoppe (`caisseDuMarchand`, LDB 59 l.54) : remplie au réassort d'une part de ce que vaut son rayon, elle
 * paie ce qu'on lui vend et reçoit ce qu'on lui achète ou lui fait réparer.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { fromBrass, toBrass } from '../engine/money';
import type { ItemInstance } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { caisseAuReassort, refusDeLaCaisse } from './caisseDuMarchand';
import { etapeDuGenre } from './cargaison.testkit';
import { acheterAuPanier } from './marchand.testkit';
import { devisDeVente } from './merchantFlow';
import { emptyScene } from './monde/sceneNeuve';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { IdDArticle } from './designations';

let banc: Banc;
const get = () => banc.getState();
const ouvrir = (part?: number) => ouvrirLeBanc({ catalogue: catalogueDuBanc(part === undefined ? {} : { 'marche-fonds-part': part }) });
beforeEach(() => { banc = ouvrir(); });

const objet = (uid: string, id: string): ItemInstance => ({ ...itemFromTrappingById(id, () => uid, undefined, undefined, get().catalogue)!, uid });

/** Un héros aux objets `items` et à la bourse pleine devant l'armurier de la ville, ouvert. */
function chezLArmurier(items: ItemInstance[] = []): void {
  const scene = emptyScene('scene-test', 4, 4);
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
  const heros = withBourseMoney(combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items, conditions: [] }), fromBrass(20000), () => 'bourse', get().catalogue);
  banc.setState({ party: [heros], scene, mode: 'exploration', merchant: null, merchantStocks: {} });
  get().ouvrirLeMarchand('pnj');
}
const caisse = () => get().merchant!.caisse;
const caisseA = (sous: number) => banc.setState((s) => ({ merchant: { ...s.merchant!, caisse: sous }, merchantStocks: { pnj: { ...s.merchantStocks.pnj, caisse: sous } } }));
const bourse = () => toBrass(bourseOf(get().party[0]));

const devis = () => devisDeVente(get().merchant!, get(), objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue);

describe('la caisse au réassort', () => {
  const rayon = [{ id: 'a' as IdDArticle, qty: 3 }, { id: 'b' as IdDArticle, qty: 1 }] as never;
  const valeur = (id: IdDArticle) => (id === ('a' as IdDArticle) ? 10 : 71);

  it('tient sa part de ce que valent toutes les unités du rayon', () => {
    expect(caisseAuReassort(rayon, valeur, catalogueDuBanc({ 'marche-fonds-part': 50 }))).toBe(51);
    expect(caisseAuReassort(rayon, valeur, catalogueDuBanc({ 'marche-fonds-part': 100 }))).toBe(101);
  });

  it('n’a pas de limite à la part nulle, ni sans rayon', () => {
    expect(caisseAuReassort(rayon, valeur, catalogueDuBanc({ 'marche-fonds-part': 0 }))).toBeUndefined();
    expect(caisseAuReassort([], valeur, catalogueDuBanc({ 'marche-fonds-part': 50 }))).toBeUndefined();
    expect(refusDeLaCaisse({}, fromBrass(1e9))).toBeNull();
  });

  it('l’échoppe ouverte la tient, et la retrouve à la réouverture', () => {
    chezLArmurier();
    const tenue = caisse()!;
    expect(tenue).toBeGreaterThan(0);
    expect(get().merchantStocks.pnj.caisse).toBe(tenue);
    caisseA(7);
    get().fenetreFermer('marchand');
    get().ouvrirLeMarchand('pnj');
    expect(caisse()).toBe(7);
  });

  it('vide, elle est pleine de nouveau au réassort suivant', () => {
    chezLArmurier();
    caisseA(0);
    get().fenetreFermer('marchand');
    banc.setState((s) => ({ gameTime: s.gameTime + 60 * MINUTES_PER_DAY }));
    get().ouvrirLeMarchand('pnj');
    expect(caisse()).toBeGreaterThan(0);
  });
});

describe('ce que la caisse paie et reçoit', () => {
  it('la vente la vide de ce qu’elle paie', () => {
    chezLArmurier([objet('x', 'hallebarde')]);
    caisseA(100000);
    const avant = bourse();
    get().fenetreChoisir('marchand', 'ajouterALaVente', 'x');
    get().fenetreChoisir('marchand', 'vendre', true);
    const paye = bourse() - avant;
    expect(paye).toBeGreaterThan(0);
    expect(caisse()).toBe(100000 - paye);
    expect(get().merchantStocks.pnj.caisse).toBe(caisse());
  });

  it('trop courte d’un sou, elle refuse la vente, et l’objet reste', () => {
    chezLArmurier([objet('x', 'hallebarde')]);
    get().fenetreChoisir('marchand', 'ajouterALaVente', 'x');
    const prix = toBrass(devis().total);
    caisseA(prix - 1);
    const refus = { motif: 'marchandSansFonds', caisse: fromBrass(prix - 1), montant: fromBrass(prix) };
    expect(devis().refus).toEqual(refus);
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(get().party[0].items!.some((i) => i.uid === 'x')).toBe(true);
    caisseA(prix);
    expect(devis().refus).toBeNull();
  });

  it('l’achat la remplit de sa marge, la réparation de tout son prix', () => {
    chezLArmurier([{ ...objet('a', 'chemise-de-mailles'), usure: { corps: 2 } }]);
    caisseA(0);
    let avant = bourse();
    acheterAuPanier(get, get().merchant!.stock.find((l) => l.qty > 0)!.id);
    expect(avant - bourse()).toBeGreaterThan(0);
    expect(caisse()).toBe(Math.floor((avant - bourse()) * (1 - get().merchant!.resaleRate)));
    const apresLAchat = caisse()!;
    avant = bourse();
    get().fenetreChoisir('marchand', 'reparer', 'a');
    expect(etapeDuGenre(banc.getState, 'marchand-marchandage')).toBeUndefined();
    expect(avant - bourse()).toBeGreaterThan(0);
    expect(caisse()).toBe(apresLAchat + avant - bourse());
  });

  it('à la part nulle, rien ne la borne ni ne la compte', () => {
    banc = ouvrir(0);
    chezLArmurier([objet('x', 'hallebarde')]);
    expect(caisse()).toBeUndefined();
    get().fenetreChoisir('marchand', 'ajouterALaVente', 'x');
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(get().party[0].items!.some((i) => i.uid === 'x')).toBe(false);
    expect(caisse()).toBeUndefined();
  });
});
