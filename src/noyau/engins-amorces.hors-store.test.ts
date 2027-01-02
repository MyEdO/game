/** La mèche d'un engin : réglée au chargement ou au lancer, elle éclate à la fin du Round où elle s'éteint, tirée ou non. AA 64 l.9-15 ;
 *  LRCC 21 l.121 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { chargerLesArmesDuCombattant, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { loadedAmmo, mecheAuPlus, setReloadProgress, weaponWithAmmo } from '../engine/items/munitions';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { loadRegister, weaponLoaded } from '../engine/weaponLoad';
import { garanti } from '../lib/garanti';
import { lancerLAttaque } from './attaque.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { appliquerLeTirRapide } from './combat/coupAuJet';
import { PASSE } from './laissezPasser.testkit';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { malDuTrajet, zonesEnVue } from './monde/ai/perils';
import type { Tour } from './monde/ai/etapes';
import { zoneHorsCombat } from './monde/zones';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { finalizeBattle } from './combat/victoire';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const cat = () => banc.getState().catalogue;
const combat = () => banc.getState().battle!;
const qui = (id: string): Combatant => combat().combatants.find((c) => c.id === id)!;
const perdues = (id: string) => qui(id).wounds.max - qui(id).wounds.current;
const engins = () => (combat().zones ?? []).filter((z) => z.engin);

/** Une munition à mèche qui inflige des Dégâts et l'arme qui la nomme ; l'arme de jet qui se règle. */
const fiches = () => {
  const objets = collectionDuCatalogue('trappings', cat()), blesse = (id: string) => { const d = objets.find((o) => o.id === id)?.damage; return !!d && 'flat' in d; };
  const bombe = garanti(objets.find((o) => o.categorie === 'ammunition' && mecheAuPlus({ trappingId: o.id }, cat()) && blesse(o.id)), 'bombe', 'munition à mèche').id;
  return {
    bombe, tube: garanti(objets.find((o) => o.munitions?.some((m) => m === bombe)), bombe, 'arme qui la tire').id,
    jet: garanti(objets.find((o) => o.categorie === 'distance' && mecheAuPlus({ trappingId: o.id }, cat())), 'jet', 'arme de jet à mèche').id,
  };
};
const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat()), id, 'objet'), ...plus });
const corps = (id: string, camp: Combatant['camp'], x: number, items: ItemInstance[] = []): Combatant => {
  const c = combattantDeTest({
    id, label: id, camp, pos: { x, y: 5 }, wounds: blessuresDeBase(90, 90), items, movement: 4,
    characteristics: { 'capacite-de-tir': 60, dexterite: 60, force: 30, endurance: 30, agilite: 5 },
    skills: ['poudre-noire', 'lancer', 'explosifs', 'ingenierie'].map((spec) => ({ id: 'projectiles', spec, characteristic: 'capacite-de-tir' as const, advances: 20 })),
  });
  if (items.length) {
    c.loadouts = [{ id: 'set-1', main: items[0].uid }];
    c.activeLoadoutId = 'set-1';
    recomputeLoadout(c, cat());
  }
  return c;
};

/** Le tireur `h` et `arme`, sa cible à dix mètres, un voisin de la cible et un voisin du tireur. */
function auCombat(items: ItemInstance[], cible = 12): void {
  const combatants = [corps('h', 'groupe', 2, items), corps('cible', 'ennemis', cible), corps('voisin', 'ennemis', cible + 2), corps('proche', 'ennemis', 2)];
  combatants[3].pos = { x: 2, y: 9 };
  const order = combatants.map((c) => c.id);
  banc.setState({
    party: [combatants[0]], mode: 'battle', scene: { ...emptyScene('s', 40, 20), metresPerTile: 1 }, pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [] } as unknown as BattleState,
  });
}
const aNouveau = () => banc.setState({ battle: { ...combat(), turn: 0, acted: false, action: null } });
/** Charge l'arme, la mèche choisie à `rounds`, ou laissée à son défaut. */
function charger(rounds?: number): string[] {
  setReloadProgress(qui('h'), qui('h').weapons[0], 1);
  let genres: string[] = [];
  lesDesA(1, 1, () => {
    banc.getState().rechargerLArme();
    if (banc.getState().pendingCascade) genres = draineCascade(banc.getState, 20, undefined, (e) => (e.kind === 'mecheDuChargement' && rounds ? String(rounds) : undefined));
  });
  return genres;
}
/** Attaque la cible, chaque d100 à `de`, l'arme de jet réglée à `retard`. */
function attaquer(de: number, retard?: number): string[] {
  aNouveau();
  let genres: string[] = [];
  lesDesA(3, de, () => {
    cliquerSurLeCombattant(banc.getState, 'cible', { confirm: true });
    lancerLAttaque(banc.getState());
    genres = draineCascade(banc.getState, 40, undefined, (e) => (e.kind === 'retardDuCoup' && retard !== undefined ? String(retard) : undefined));
  });
  return genres;
}
const finDuRound = () => lesDesA(5, 50, () => { franchirLeRound(banc, ['h', 'cible', 'voisin', 'proche']); lancerLeRoundDu(banc); });
const meche = () => loadRegister(qui('h'), qui('h').weapons[0]).meche;

describe('la bombe d’un tube (AA 64 l.9-15)', () => {
  const armer = () => { const { bombe, tube } = fiches(); auCombat([objet(tube), objet(bombe, { uid: 'bombes', qty: 3 })]); };
  const bombes = () => qui('h').items?.find((i) => i.uid === 'bombes')?.qty ?? 0;

  it('se charge mèche allumée, de deux Rounds à défaut, d’un au choix', () => {
    armer();
    expect(charger()).toContain('mecheDuChargement');
    expect([weaponLoaded(qui('h'), qui('h').weapons[0]), meche()]).toEqual([true, 2]);
    armer();
    charger(1);
    expect(meche()).toBe(1);
  });

  it('ne se charge pas d’avance, l’arme entrant au combat vide (AA 64 l.13)', () => {
    armer();
    chargerLesArmesDuCombattant(objetDuNarratif(banc.getState().campaignNarratif, cat()), qui('h'), cat());
    expect([weaponLoaded(qui('h'), qui('h').weapons[0]), meche()]).toEqual([false, undefined]);
  });

  it('éclate aux mains de qui ne l’a pas tirée, à la fin du Round de sa mèche', () => {
    armer();
    charger(2);
    finDuRound();
    expect([meche(), perdues('h'), bombes()]).toEqual([1, 0, 3]);
    finDuRound();
    expect(perdues('h')).toBeGreaterThan(0);
    expect(perdues('proche'), 'à 4 m').toBeGreaterThan(0);
    expect([meche(), perdues('cible'), bombes(), weaponLoaded(qui('h'), qui('h').weapons[0])]).toEqual([undefined, 0, 2, false]);
  });

  it('tirée, fume au pied de sa cible et n’éclate qu’au terme de sa mèche', () => {
    armer();
    charger(2);
    finDuRound();
    attaquer(5);
    expect([perdues('cible'), engins().map((z) => [z.engin!.centre.x, z.duration]), bombes(), meche()]).toEqual([0, [[12, { scale: 'rounds', left: 1 }]], 2, undefined]);
    qui('cible').pos = { x: 25, y: 5 };
    finDuRound();
    expect([engins(), perdues('cible'), perdues('h')], 'la cible a fui').toEqual([[], 0, 0]);
    expect(perdues('voisin')).toBeGreaterThan(0);
  });

  it('tirée en Tir rapide, elle attend de même', () => {
    armer();
    charger(2);
    const h = qui('h'), bombe = loadedAmmo(objetDuNarratif(banc.getState().campaignNarratif, cat()), h, h.weapons[0], cat())!;
    const res = naitreLaTouche({ attackerRoll: 40, netSL: 2, location: 'corps', damage: 14, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
    h.talents = [{ talentId: 'tir-rapide', times: 1 }];
    appliquerLeTirRapide(banc.getState, banc.setState, h, 'cible', { arme: weaponWithAmmo(h.weapons[0], bombe, cat()), res, victimeId: 'cible', passe: PASSE });
    expect([engins().map((z) => z.duration), perdues('cible'), bombes()]).toEqual([[{ scale: 'rounds', left: 2 }], 0, 2]);
  });

  it('manquée, elle se disperse et fume où elle tombe', () => {
    armer();
    charger(1);
    attaquer(95);
    expect(engins()).toHaveLength(1);
    expect(engins()[0].engin!.centre).not.toMatchObject({ x: 12, y: 5 });
  });

  it('se jette au loin quand le combat finit, et l’engin à terre n’y survit pas', () => {
    armer();
    charger(2);
    finalizeBattle(banc.getState, banc.setState);
    expect([bombes(), meche()]).toEqual([2, undefined]);
    armer();
    charger(2);
    attaquer(5);
    expect(zoneHorsCombat(engins()[0], 0)).toEqual([]);
  });

  it('l’adversaire fuit l’engin qui va éclater, non celui qui fume encore', () => {
    armer();
    charger(2);
    attaquer(5);
    const mal = (left: number) => {
      const zones = [{ ...engins()[0], duration: { scale: 'rounds' as const, left } }], enemy = qui('voisin');
      const ia = { input: { zones }, enemy, combattants: combat().combatants, scene: banc.getState().scene, cat: cat() } as unknown as Tour;
      return [zonesEnVue(ia).length, malDuTrajet(ia, zones, [enemy.pos!], enemy.pos!).round > 0, malDuTrajet(ia, zones, [enemy.pos!], { x: 30, y: 5 }).round > 0];
    };
    expect([mal(1), mal(2)]).toEqual([[1, true, false], [1, false, false]]);
  });
});

describe('l’engin réglé au lancer (LRCC 21 l.121)', () => {
  const armer = () => auCombat([objet(fiches().jet, { uid: 'jet' })], 4);

  it('éclate à l’impact à défaut', () => {
    armer();
    expect(attaquer(5)).toContain('retardDuCoup');
    expect(engins()).toEqual([]);
    expect(perdues('cible')).toBeGreaterThan(0);
  });

  it('attend les Rounds choisis, quitte la main de son lanceur, et le prend s’il est resté', () => {
    armer();
    attaquer(5, 3);
    expect([perdues('cible'), engins().map((z) => z.duration), qui('h').items?.some((i) => i.uid === 'jet')]).toEqual([0, [{ scale: 'rounds', left: 3 }], false]);
    finDuRound();
    finDuRound();
    expect(perdues('cible')).toBe(0);
    finDuRound();
    expect([engins(), perdues('cible') > 0, perdues('h') > 0]).toEqual([[], true, true]);
  });
});
