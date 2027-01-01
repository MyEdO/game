/**
 * #273 dernier volet — stocks marchands routés par la porte du seam de jet : local sans MJ → tirage
 * INLINE inchangé (zéro friction) ; siège MJ (`net.gmSeat`) → tirage VISIBLE (le lot de dés
 * `reassort`, jamais silencieux). Le RNG SEEDÉ reste identique quelle que soit la surface.
 */
import { lotOuvert } from './cargaison.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { texteAuSiege } from '../hote/journal';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const hero = (): Combatant =>
  combattantDeTest({ id: 'h', label: 'H', items: [], characteristics: {}, wounds: blessuresDeBase(10), conditions: [], weapons: [] });

const merchantScene = () => {
  const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  return sc;
};

const baseState = () => ({ party: [hero()], scene: merchantScene(), money: { gold: 50, silver: 0, brass: 0 }, merchantStocks: {}, gameTime: 8 * 60 });

describe('#273 dernier volet — policy de la porte sur le stock marchand', () => {
  beforeEach(() => banc.getState().ensemencerLeTirage(4));

  it('local sans MJ : ouvrirLeMarchand tire et ouvre le panneau INLINE, aucune fenêtre posée', () => {
    banc.setState(baseState());
    banc.getState().ouvrirLeMarchand('pnj');
    const s = banc.getState();
    expect(s.merchant).not.toBeNull();
    expect(s.merchant!.stock.length).toBeGreaterThan(0);
    expect(lotOuvert(s)).toBeNull();
  });

  it('siège MJ : ouvrirLeMarchand NE tire PAS de stock silencieux — montre le lot de ses dés', () => {
    banc.setState({ ...baseState(), net: { ...banc.getState().net, gmSeat: 0 } });
    banc.getState().ouvrirLeMarchand('pnj');
    const s = banc.getState();
    expect(s.merchant).toBeNull(); // pas ouvert tant que le MJ n'a pas validé
    expect(lotOuvert(s)?.lot.cible).toBe('reassort');
    expect(lotOuvert(s)!.participants.length).toBeGreaterThan(0);
    expect(lotOuvert(s)!.participants.every((d) => d.auMJ), 'le stock ne se lit que du MJ').toBe(true);
  });

  it('sans MJ, l’option « Dés fixés » montre le lot, et le journal en dit les dés à tous', () => {
    banc = ouvrirLeBanc({ desFixes: true });
    banc.getState().ensemencerLeTirage(4);
    banc.setState(baseState());
    banc.getState().ouvrirLeMarchand('pnj');
    const des = lotOuvert(banc.getState())!.participants;
    expect(des.length).toBeGreaterThan(0);
    banc.getState().jetValider('cascade');
    const s = banc.getState();
    expect(s.merchant?.entityId).toBe('pnj');
    const dites = s.journal.filter((e) => e.sorte === 'lotDeDes');
    expect(dites).toEqual([expect.objectContaining({ des: des.map((d) => expect.objectContaining({ libelle: d.label, roll: d.value })) })]);
    expect(dites.every((e) => texteAuSiege(e, s) !== null)).toBe(true);
    expect(s.journal.some((e) => e.sorte === 'jet'), 'aucun dé dit deux fois').toBe(false);
  });

  it('siège MJ : le journal du lot ne se lit que de lui', () => {
    banc.setState({ ...baseState(), net: { ...banc.getState().net, gmSeat: 0 } });
    const avant = banc.getState().journal.length;
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().jetValider('cascade');
    const s = banc.getState();
    const neuves = s.journal.slice(avant);
    expect(neuves.map((e) => e.sorte)).toEqual(['lotDeDes']);
    expect(neuves.map((e) => texteAuSiege(e, { ...s, net: { ...s.net, mySeat: 1 } }))).toEqual([null]);
    expect(texteAuSiege(neuves[0], s)).toContain('Disponibilité');
  });

  it('siège MJ : la validation applique la MÊME persistance (merchantStocks) et ouvre le panneau', () => {
    banc.setState({ ...baseState(), net: { ...banc.getState().net, gmSeat: 0 } });
    banc.getState().ouvrirLeMarchand('pnj');
    expect(lotOuvert(banc.getState())).not.toBeNull();
    banc.getState().jetValider('cascade');
    const s = banc.getState();
    expect(lotOuvert(s)).toBeNull();
    expect(s.merchant).not.toBeNull();
    expect(s.merchant!.entityId).toBe('pnj');
    expect(s.merchantStocks['pnj']).toBeDefined();
    expect(s.merchant!.stock).toEqual(s.merchantStocks['pnj'].stock);
  });

  it('déterminisme : le tirage MJ (validé) == le tirage inline local, MÊME seed/état', () => {
    // Chemin local.
    banc.getState().ensemencerLeTirage(4);
    banc.setState(baseState());
    banc.getState().ouvrirLeMarchand('pnj');
    const inlineStock = banc.getState().merchant!.stock.map((l) => `${l.id}:${l.qty}`).sort().join('|');

    // Chemin MJ (même état de départ, même seed).
    banc.getState().ensemencerLeTirage(4);
    banc.setState({ ...baseState(), net: { ...banc.getState().net, gmSeat: 0 } });
    banc.getState().ouvrirLeMarchand('pnj');
    banc.getState().jetValider('cascade');
    const gmStock = banc.getState().merchant!.stock.map((l) => `${l.id}:${l.qty}`).sort().join('|');

    expect(gmStock).toEqual(inlineStock);
  });
});
