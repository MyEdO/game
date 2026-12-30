/**
 * Monter sur un véhicule ennemi : les places nues de son bord ouvert, le Test, la chute ; frapper l'équipage par la trappe que nul ne
 * garde plus ; l'IA, l'écran, la reprise et la table à plusieurs. EW 16 l.11-15 ; EW 19 l.13-15, l.116 ; EDOC 07 l.326-330 ; #7491
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Combatant } from '../engine/types';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { MELEE } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { firedAttackBlock } from './combat/environnement';
import { apaiser, corpsDuBanc, homme, lancerLEngin, poserLesEngins, tourDe, type Mise } from './enginQuiEperonne.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { placeAPrendre, stationsAPrendre } from './stationABord';

poserLesEngins();

afterEach(() => { vi.restoreAllMocks(); });

/** `h0`, à pied au contact de l'engin ennemi, sans Peur, à son tour. */
function auPied(mise: Mise = {}): Banc {
  const banc = lancerLEngin({ camp: 'ennemis', heros: [undefined], gens: [homme('pilote', 5, 10, 'locomotion')], ...mise });
  draineCascade(banc.getState);
  apaiser(banc);
  for (const c of banc.getState().battle!.combatants) if (!c.station && c.id !== 'char') c.weapons = [MELEE];
  corpsDuBanc(banc, 'h0').pos = { x: 4, y: 10 };
  tourDe(banc, 'h0');
  return banc;
}
/** `h0` monte au toit, tous les d100 à `de` ; les genres d'étape joués. */
function grimper(banc: Banc, de: number, station = 'toit'): string[] {
  banc.getState().prendreLaStation('char', station);
  const kinds: string[] = [];
  lesDesA(5, de, () => { kinds.push(...draineEtapes(banc.getState).map((e) => e.kind)); });
  return kinds;
}
const etat = (banc: Banc, id = 'h0') => { const { station, pos, wounds } = corpsDuBanc(banc, id); return { station, pos, indemne: wounds.current === wounds.max, aBord: corpsDuBanc(banc, 'char').crewIds?.includes(id) }; };
const offertes = (banc: Banc, id = 'h0') => { const { battle, scene, catalogue } = banc.getState(); return stationsAPrendre(battle!, scene, corpsDuBanc(banc, id), catalogue).map((s) => s.station.id); };
const boutons = (banc: Banc) => boutonsDuVerbe(banc.getState(), 'prendreLaStation').map((b) => [b.libelle, b.refus]);
const enMarche = (banc: Banc): void => { corpsDuBanc(banc, 'char').conduite = { allure: 0, avanceAuRound: banc.getState().battle!.round }; };

describe('monter sur un engin ennemi (EW 19 l.13, l.116)', () => {
  it('seule la place nue du bord ouvert s’offre, avec son Test', () => {
    const banc = auPied();
    expect([offertes(banc), boutons(banc)]).toEqual([['toit'], [['Toit — Athlétisme Intermédiaire (+0), sinon reste au sol', null]]]);
  });
  it('réussi : il est à bord, sans servir l’adversaire, son Mouvement pris', () => {
    const banc = auPied();
    grimper(banc, 5);
    expect([etat(banc), banc.getState().battle!.movementUsed > 0, banc.getState().battle!.acted]).toEqual([{ station: 'toit', pos: { x: 5, y: 10 }, indemne: true, aBord: true }, true, false]);
    tourDe(banc, 'h0');
    expect(offertes(banc), 'ni la chaudière, ni la trappe, ni le tir').toEqual([]);
  });
  it('manqué à l’arrêt : il reste où il était, sans une égratignure', () => {
    const banc = auPied();
    expect(grimper(banc, 95)).not.toContain('chuteDe');
    expect(etat(banc)).toEqual({ station: undefined, pos: { x: 4, y: 10 }, indemne: true, aBord: false });
  });
  it('manqué en marche : le même Test, et la chute', () => {
    const banc = auPied();
    enMarche(banc);
    expect(boutons(banc)).toEqual([['Toit — en marche : Athlétisme Intermédiaire (+0), sinon chute de 2 m', null]]);
    expect(grimper(banc, 95)).toContain('chuteDe');
    expect(etat(banc)).toMatchObject({ station: undefined, indemne: false, aBord: false });
  });
  it('les places comptent, amis et ennemis ensemble', () => {
    const banc = auPied({ gens: [homme('pilote', 5, 10, 'locomotion'), homme('g1', 5, 10, 'toit'), homme('g2', 5, 10, 'toit')] });
    const { battle, scene, catalogue } = banc.getState(), h0 = corpsDuBanc(banc, 'h0');
    expect(stationsAPrendre(battle!, scene, h0, catalogue).map((s) => placeAPrendre({ possessions: [] }, battle!, scene, h0, s, catalogue))).toEqual([{ refus: { motif: 'sansPlaceLibre' } }]);
    grimper(banc, 5);
    expect(etat(banc).station).toBeUndefined();
  });
  it('un allié y monte sans Test', () => {
    const banc = auPied({ camp: 'groupe', heros: [undefined], gens: [] });
    expect(offertes(banc)).toEqual(expect.arrayContaining(['toit', 'locomotion', 'trappe']));
    expect([grimper(banc, 95), etat(banc).station]).toEqual([[], 'toit']);
  });
  it('un char ennemi : sauter en marche s’il roule, rien à l’arrêt', () => {
    const roule = auPied({ type: 'char-ouvert-de-test', gens: [homme('cocher', 5, 10, 'conduite')] });
    expect(boutons(roule)).toEqual([['Toit', null]]);
    corpsDuBanc(roule, 'char').conduite = { allure: 4 };
    expect(boutons(roule)).toEqual([['Toit — en marche : Athlétisme Difficile (−20), sinon chute de 2 m', null]]);
  });
  it('une charrette ennemie, sans bord, s’aborde à sa place de passager, jamais aux rênes', () => {
    const banc = auPied({ type: 'charrette', gens: [] });
    expect(offertes(banc)).toEqual(['passager']);
    grimper(banc, 5, 'passager');
    expect(etat(banc).station).toBe('passager');
  });
});

describe('frapper dedans par la trappe laissée ouverte (EW 19 l.13-15)', () => {
  const TROIS = [homme('pilote', 5, 10, 'locomotion'), homme('guetteur', 5, 10, 'trappe'), homme('second', 5, 10, 'tir')];
  /** Ceux de l'engin que `h0` peut frapper. */
  const frappables = (banc: Banc): string[] => ['pilote', 'guetteur', 'second'].filter((id) => !!corpsDuBanc(banc, id) && firedAttackBlock(banc.getState, corpsDuBanc(banc, 'h0'), corpsDuBanc(banc, id))?.motif !== 'bordFerme');
  const monte = (gens = TROIS): Banc => { const banc = auPied({ gens }); grimper(banc, 5); tourDe(banc, 'h0'); return banc; };
  it('gardée ou jamais ouverte, elle ferme l’équipage ; le garde hors de combat, qui est dessus l’atteint', () => {
    const banc = monte();
    expect(frappables(banc)).toEqual(['guetteur']);
    corpsDuBanc(banc, 'guetteur').dead = true;
    expect(frappables(banc)).toEqual(['pilote', 'guetteur', 'second']);
    expect(frappables(monte([TROIS[0], TROIS[2]]))).toEqual([]);
  });
  it('au sol, elle ne sert à rien ; du dedans, on frappe qui est dessus', () => {
    const banc = auPied({ gens: TROIS });
    corpsDuBanc(banc, 'guetteur').dead = true;
    expect(frappables(banc)).toEqual(['guetteur']);
    grimper(banc, 5);
    const vus = (): string[] => buildAiInput(corpsDuBanc(banc, 'second'), banc.getState).heroes.map((h) => h.id);
    expect(vus()).toContain('h0');
    corpsDuBanc(banc, 'guetteur').dead = false;
    expect(vus()).not.toContain('h0');
  });
  it('un autre la reprend et la garde ; rentré, il l’a refermée sur le mort', () => {
    const banc = auPied({ camp: 'groupe', heros: ['locomotion', 'trappe', 'tir'], gens: [homme('p1', 5, 10, 'toit')] });
    const ouverts = (): string[] => ['h0', 'h1', 'h2'].filter((id) => firedAttackBlock(banc.getState, corpsDuBanc(banc, 'p1'), corpsDuBanc(banc, id))?.motif !== 'bordFerme');
    corpsDuBanc(banc, 'h0').pos = { x: 5, y: 10 };
    corpsDuBanc(banc, 'p1').weapons = [MELEE];
    corpsDuBanc(banc, 'h1').dead = true;
    expect(ouverts()).toEqual(['h0', 'h1', 'h2']);
    const bouger = (station: string): (string | undefined)[] => { tourDe(banc, 'h2'); banc.getState().prendreLaStation('char', station); return ['h1', 'h2'].map((id) => corpsDuBanc(banc, id).station); };
    expect([bouger('trappe'), ouverts()]).toEqual([['trappe', 'trappe'], ['h1', 'h2']]);
    expect([bouger('tir'), ouverts()]).toEqual([['tir', 'tir'], []]);
  });
});

describe('la machine aborde (EW 19 l.13, l.116)', () => {
  const tour = (athletisme: number, arme: Combatant['weapons'][number] = MELEE): string | undefined => {
    const banc = lancerLEngin({ gens: [homme('p1', 4, 10)] });
    draineCascade(banc.getState);
    apaiser(banc);
    const p1 = corpsDuBanc(banc, 'p1');
    p1.weapons = [arme];
    p1.characteristics.agilite = athletisme;
    p1.characteristics.force = 80;
    lesDesA(5, 5, () => jouerLeTourDeLIA(banc, 'h0', 'p1'));
    return corpsDuBanc(banc, 'p1').station;
  };
  it('au contact, quand son arme blesse l’engin et que le Test est à sa portée', () => {
    expect([tour(70), tour(20)]).toEqual(['toit', undefined]);
  });
});

describe('reprise et table à plusieurs', () => {
  it('relue avant le Test, la montée finit à l’identique', () => {
    const banc = auPied();
    banc.getState().prendreLaStation('char', 'toit');
    const relu = ouvrirLeBanc({ catalogue: banc.getState().catalogue });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    for (const b of [banc, relu]) lesDesA(5, 95, () => { draineCascade(b.getState); });
    expect(etat(relu)).toEqual(etat(banc));
    expect(etat(relu).station).toBeUndefined();
  });
  it('le siège de l’actif grimpe, et lui seul', () => {
    const banc = auPied();
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { h0: 1 }, ownership: { h0: 1 } } }));
    expect([2, 1].map((siege) => appliquerLIntentionDUnSiege(banc.getState, siege, 'prendreLaStation', ['char', 'toit']))).toEqual(['refusee', 'appliquee']);
  });
});
