/**
 * UNE EXPÉDITION FINANCÉE (Sponsoring an Expedition, MyEdO/game#5480 lot E-b) : la mise se choisit entre les bornes de
 * l'op, se paie de la bourse du héros, attend la période suivante (`pendingOrders`, sauvegardé), puis s'y résout par
 * 1d100 + mise sur la table de l'op, le total au-delà de 100 lu sur la dernière rangée, la rangée payant ×2 ou ×10 la
 * mise. Lustria 88 l.70-87
 */
import { describe, expect, it } from 'vitest';
import { colon, colonieDeBanc, FINANCEMENT, SIEGE, TABLE } from './colonie-lustrienne.testkit';
import { clore, pratiquer } from './interlude.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { draineCascade, poseSansEffet } from './cascade.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { premierTour } from './tourDeCampagne/reglage';
import { capterLesEntrees, type Banc } from './banc.testkit';
import { faitDArgent, faitsDe } from '../engine/faits';

const bourse = (banc: Banc) => toBrass(bourseOf(banc.getState().party[0]));

/** Le banc où le colon a financé l'expédition de mise `mise`, l'interlude clos. */
function finance(mise: number): Banc {
  const banc = colonieDeBanc({ sortes: [SIEGE], interlude: true });
  pratiquer(banc.getState, 'colon', FINANCEMENT, { montant: mise });
  clore(banc);
  return banc;
}

/** Ouvre l'interlude suivant, le d100 de l'expédition posé à `de`, les autres sans effet ; rend la bourse gagnée. */
function resoudre(banc: Banc, de: number): number {
  const avant = bourse(banc);
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(1);
  draineCascade(banc.getState, 200, (e) => (e.kind === 'expeditionFinancee' && !e.table?.result ? de : poseSansEffet(e)));
  return bourse(banc) - avant;
}

describe('Financer une expédition (Lustria 88 l.70-87)', () => {
  it('le montant se règle de 1 à 20 couronnes', () => {
    const banc = colonieDeBanc({ sortes: [SIEGE], interlude: true });
    banc.actions.fenetreChoisir('interlude', 'activite', FINANCEMENT, 'colon');
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'montant', 'colon').bornes).toEqual({ min: 1, max: 20, pas: 1 });
  });

  it('la mise se paie de la bourse du héros et attend l’interlude suivant', () => {
    const banc = colonieDeBanc({ sortes: [SIEGE], interlude: true });
    const avant = bourse(banc);
    const entrees = capterLesEntrees(banc);
    pratiquer(banc.getState, 'colon', FINANCEMENT, { montant: 5 });
    expect([avant - bourse(banc), banc.getState().pendingOrders]).toEqual([1200, [{ genre: 'expedition', heroId: 'colon', table: TABLE, mise: 5 }]]);
    expect(faitsDe(entrees), 'la mise payée dit l’expédition financée').toEqual([faitDArgent(banc.getState().party[0], -1200)]);
  });

  it('une mise hors des bornes ne se pratique pas', () => {
    const banc = colonieDeBanc({ sortes: [SIEGE], interlude: true });
    pratiquer(banc.getState, 'colon', FINANCEMENT, { montant: 0 });
    expect(banc.getState().pendingOrders).toEqual([]);
  });

  it('l’expédition en attente survit à la sauvegarde', () => {
    const banc = finance(5);
    const texte = sauverLeBanc(banc);
    const relu = colonieDeBanc({ party: [colon('colon')] });
    chargerSurLeBanc(relu, texte);
    expect(relu.getState().pendingOrders).toEqual([{ genre: 'expedition', heroId: 'colon', table: TABLE, mise: 5 }]);
  });

  it('se résout à l’ouverture suivante sur 1d100 + mise : rien, rien, ×2, ×10, et 96+ atteint par la mise', () => {
    const temoin = resoudre(finance(5), 1);
    expect([
      resoudre(finance(5), 50) - temoin,
      resoudre(finance(5), 75) - temoin,
      resoudre(finance(5), 80) - temoin,
      resoudre(finance(5), 95) - temoin,
      resoudre(finance(20), 90) - resoudre(finance(20), 1),
    ]).toEqual([0, 0, 5 * 480, 5 * 2400, 20 * 2400]);
  });

  it('au tour de campagne, se résout à l’ouverture de la période suivante, pas de la semaine suivante (Lustria 88 l.78)', () => {
    const banc = finance(5);
    banc.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 1) }));
    const enAttente = [1, 2, 3].map(() => { resoudre(banc, 95); clore(banc); return banc.getState().pendingOrders.length; });
    expect(enAttente).toEqual([1, 1, 0]);
  });

  it('l’expédition résolue ne reste pas en attente', () => {
    const banc = finance(5);
    resoudre(banc, 50);
    expect(banc.getState().pendingOrders).toEqual([]);
  });
});
