/**
 * La pièce magique au comptoir : ce qu'une échoppe fait de magique, ce que sa commande engage avant de se payer, puis les Activités que son
 * commanditaire lui doit et sa remise. MyEdO/game#7875 ; ADE II 04 l.79-115 ; CRB 048 l.121-123
 */
import { describe, expect, it } from 'vitest';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { ouvragesALEchoppe, pieceEnVue } from './pieceAuComptoir';

const PLAIES = 'de-plaies-atroces', OR = 240;
const membre = (id: string, or: number) => withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe', items: [], loadouts: [{ id: 'mains' }] }), fromBrass(or * OR), idsDeTest);

function echoppe({ or = 20000, commande = true, archetype = 'armurier' } = {}): Banc {
  const banc = ouvrirLeBanc({ graine: 11, desFixes: false, catalogue: catalogueDuJeu5e({ 'commande-au-comptoir': commande }) });
  banc.setState({
    party: [membre('anna', or), membre('bern', 0)],
    merchant: {
      entityId: 'forgeron', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype, settlement: 'ville', stock: [], buyMarkup: 1, resaleRate: 0.5, cart: [],
      pendingDistribution: null, bargainBuy: null, bargainSell: null, bargainLocked: false,
    },
  });
  return banc;
}
const choisir = (banc: Banc, axe: Parameters<ReturnType<Banc['getState']>['fenetreChoisir']>[1], valeur: unknown) => banc.getState().fenetreChoisir('marchand', axe as never, valeur as never);
const vue = (banc: Banc) => { const s = banc.getState(); return pieceEnVue(s, s.merchant!, s.catalogue); };
const ouvrages = (banc: Banc) => { const s = banc.getState(); return ouvragesALEchoppe(s, s.merchant!, s.catalogue); };
const capacites = (banc: Banc) => reglageDuChoixDeFenetre(banc.getState(), 'marchand', 'pieceCapacite', undefined, banc.getState().catalogue).valeurs!.map((v) => v.valeur);
const bourse = (banc: Banc) => banc.getState().party.reduce((n, h) => n + bourseBrass(h), 0);
const composer = (banc: Banc, qui: string | null = 'anna') => {
  choisir(banc, 'pieceOuvrage', 'epee');
  choisir(banc, 'pieceCapacite', PLAIES);
  if (qui) choisir(banc, 'destinataire', qui);
};
const semaine = (banc: Banc) => {
  banc.getState().ouvrirLInterlude(1);
  draineCascade(banc.getState);
  const prises = banc.getState().interlude!.perHero.anna.activitesPrises?.length ?? 0;
  banc.getState().fenetreValider('interlude');
  return prises;
};

describe('ce que l’échoppe fait de magique', () => {
  it('sous la règle seule, au marchand que tient le service de l’Activité', () => {
    expect([vue(echoppe({ commande: false })), vue(echoppe({ archetype: 'taverniere' })), vue(echoppe()) === null]).toEqual([null, null, false]);
  });

  it('ce qu’elle vend et les artefacts entiers, chacun à un prix ou à celui de son Sort ; rien d’un métal que l’artisan ne sait pas forger', () => {
    const offerts = ouvrages(echoppe());
    const prix = (id: string) => offerts.find((o) => o.trapping.id === id)?.prix;
    expect(offerts.map((o) => o.trapping.id)).toEqual(expect.arrayContaining(['epee', 'parchemin-de-sort', 'cape-elfique']));
    expect([prix('epee'), prix('parchemin-de-sort')]).toEqual([expect.any(Number), undefined]);
    expect(offerts.filter((o) => o.trapping.qualities.some((q) => ['ithilmar', 'armure-draconique'].includes(q.id)))).toEqual([]);
    expect(offerts.every((o) => o.prix === undefined || o.prix > 0)).toBe(true);
    const banc = echoppe();
    choisir(banc, 'pieceOuvrage', 'cotte-de-mailles');
    expect(capacites(banc).length).toBeGreaterThan(0);
    expect(capacites(banc).filter((id) => /gromril|ithilmar/.test(String(id)))).toEqual([]);
  });
});

describe('la commande', () => {
  it('dit son prix, ses délais, ses dettes et ses chances avant de se payer, et ce qui lui manque', () => {
    const banc = echoppe();
    expect(vue(banc)!.refus).toMatchObject({ motif: 'choixAFaire', choix: 'ouvrage' });
    choisir(banc, 'pieceOuvrage', 'epee');
    expect(vue(banc)).toMatchObject({ objet: null, prix: null, refus: { motif: 'choixAFaire', choix: 'capacite' } });
    choisir(banc, 'pieceCapacite', PLAIES);
    const { chances, ...reste } = vue(banc)!;
    expect(reste).toMatchObject({ semaines: 16, activites: 2, faveur: 'mineure', refus: { motif: 'commandeSansNom' }, objet: { trappingId: 'epee' } });
    expect(toBrass(reste.prix!)).toBe(ouvrages(banc).find((o) => o.trapping.id === 'epee')!.prix);
    expect(Object.values(chances).reduce((n, x) => n + x, 0)).toBeCloseTo(100);
    expect(Object.values(chances).every((x) => x > 0) && chances.reussie > chances.perdue).toBe(true);
    choisir(banc, 'destinataire', 'anna');
    expect(vue(banc)!.refus).toBeNull();
  });

  it('se refuse à une bourse trop courte, sans rien prendre', () => {
    const banc = echoppe({ or: 10 });
    composer(banc);
    const avant = bourse(banc);
    expect(vue(banc)!.refus).not.toBeNull();
    choisir(banc, 'commanderLaPiece', true);
    expect([bourse(banc), banc.getState().pendingOrders]).toEqual([avant, []]);
  });

  it('se paie aussitôt ; deux semaines de son commanditaire la soldent, puis elle attend son échéance et lui est remise', () => {
    const banc = echoppe();
    composer(banc);
    const { prix } = vue(banc)!, avant = bourse(banc), jour = Math.floor(banc.getState().gameTime / 1440);
    choisir(banc, 'commanderLaPiece', true);
    draineCascade(banc.getState);
    expect(avant - bourse(banc)).toBe(toBrass(prix!));
    expect(banc.getState().pendingOrders).toMatchObject([{ genre: 'ouvrage', heroId: 'anna', aSolder: 2, pretLe: jour + 16 * 8, objet: { trappingId: 'epee' } }]);
    expect(banc.getState().favors).toMatchObject([{ heroId: 'anna', niveau: 'mineure', sens: 'due' }]);
    expect(banc.getState().merchant!.piece).toBeUndefined();
    composer(banc);
    expect(vue(banc)!.refus).toMatchObject({ motif: 'commandeDejaPassee' });
    banc.setState({ merchant: null });
    expect([semaine(banc), banc.getState().pendingOrders[0]]).toMatchObject([1, { aSolder: 1 }]);
    expect(semaine(banc)).toBe(1);
    expect(banc.getState().pendingOrders[0]).not.toHaveProperty('aSolder');
    expect(semaine(banc)).toBe(0);
    banc.setState({ gameTime: (jour + 16 * 8) * 1440 });
    seedBattleRng(11);
    semaine(banc);
    expect(banc.getState().party[0].items!.some((i) => i.trappingId === 'epee' && i.qualities?.some((q) => q.id === PLAIES))).toBe(true);
    expect(banc.getState().pendingOrders).toEqual([]);
  });
});
