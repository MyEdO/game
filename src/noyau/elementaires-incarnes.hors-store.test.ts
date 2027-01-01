/** Les trois élémentaires incarnés jouent leur profil. VDM 80 l.18-97, VDM 81 l.3 ; VDM 12 l.299 */
import { poserLInventaire } from '../engine/items/pose';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { composerLeJeu } from '../hote/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { selfManeuversOf } from '../engine/creatureAttacks';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { runEnemyAI } from './combat/tourDeLIA';
import { franchirLeRound } from './ouvertureDuTour.testkit';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';

const CAT = composerLeJeu({ coeur: '4e', regles: SANS_DEROUTE });
const FEU = 'elementaire-incarne-du-feu', MORT = 'elementaire-incarne-de-la-mort', BETE = 'elementaire-incarne-de-la-bete';
const BROUILLARD = 'brouillard-d-amethyste', SABLIER = 'sablier-de-shyish';

let banc: Banc;
const g = () => banc.getState();
const vif = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const etat = (id: string, cond: string) => vif(id).conditions.find((c) => c.id === cond)?.value ?? 0;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
afterEach(() => { vi.restoreAllMocks(); });

const incarne = (ref: string, x: number, y: number, over: Partial<Combatant> = {}): Combatant =>
  Object.assign(spawnEnemy({ ref }, 'e', { x, y }, sourceDeLaGraine, {}, CAT), over);
const heros = (id: string, x: number, y: number, over: object = {}): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', pos: { x, y }, wounds: blessuresDeBase(60), engagedWith: [],
  characteristics: { 'capacite-de-combat': 40, force: 30, endurance: 30, agilite: 30, 'force-mentale': 30, initiative: 30 }, ...over,
} as never);
const sac = (...ids: string[]) => ({ items: ids.map((id) => garanti(itemFromTrappingById(id, idsDeTest), id, 'objet')) });
function poser(...combatants: Combatant[]): void {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: combatants.filter((c) => c.camp === 'groupe'), scene: emptyScene('incarnes'), pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
}
/** Franchit un Round, chaque d10 à `d10`, chaque d100 à `d100`. */
const round = (d10: number, d100: number) => lesDesA(d10, d100, () => { franchirLeRound(banc, ['e']); draineCascade(g, 60, (e) => (e.target != null ? d100 : undefined)); if (g().pendingRoundStart) g().fenetreValider('debutDuRound'); draineCascade(g, 60, (e) => (e.target != null ? d100 : undefined)); });
const malEnPoint = (): Combatant => { const e = incarne(MORT, 6, 6, { camp: 'groupe' }); poserLesBlessures(e, { ...e.wounds, current: 48 }); return e; };
const engages = (ref: string, over: Partial<Combatant> = {}, h: object = {}) =>
  poser(incarne(ref, 6, 6, { engagedWith: ['h'], ...over }), heros('h', 5, 6, { engagedWith: ['e'], ...h }));

describe('l’élémentaire incarné de la Bête (VDM 80 l.74-97, VDM 81 l.3)', () => {
  it('le Rituel l’appelle, et non le gardien ; tué, il ne revient pas (VDM 12 l.299)', () => {
    expect(JSON.stringify(entreeDe('spells', 'invocation-du-predateur-sanglant', CAT))).toContain(`"${BETE}"`);
    const programmes = [BETE, 'predateur-sanglant'].map((ref) => {
      poser(incarne(ref, 6, 6), heros('h', 1, 1));
      Object.assign(vif('e'), { dead: true, misHorsDeCombatPar: 'h' });
      poserLesBlessures(vif('e'), { ...vif('e').wounds, current: 0 });
      checkBattleOver(g, banc.setState);
      draineCascade(g);
      const n = g().scheduledEffects.length;
      banc = ouvrirLeBanc({ catalogue: CAT });
      return n;
    });
    expect(programmes).toEqual([0, 1]);
  });
});

describe('l’élémentaire incarné du Feu (VDM 80 l.18-28)', () => {
  it('connaît le Blizzard ardent d’Ygethmor (VDM 80 l.28)', () => {
    expect(incarne(FEU, 6, 6).spells).toContain('blizzard-ardent-d-ygethmor');
  });

  it('Descendre en cendres : Calme raté, −20 au Corps à corps ; réussi, rien ; à distance, rien (VDM 80 l.22)', () => {
    const malus = (de: number, engage = true) => {
      if (engage) engages(FEU, { meleeThisRound: ['h'] }); else poser(incarne(FEU, 6, 6), heros('h', 1, 1));
      round(1, de);
      return (vif('h').activeEffects ?? []).flatMap((e) => e.passive ?? []).flatMap((o) => (o.op === 'testMod' ? [o.amount] : []));
    };
    expect([malus(99), malus(1), malus(99, false)]).toEqual([[-20], [], []]);
  });

  it('Don du feu : sur 10, le porteur de torche a un Round pour la poser, sinon il prend feu (VDM 80 l.24)', () => {
    const flammes = (d10: number, pose: boolean) => {
      poser(incarne(FEU, 6, 6), heros('h', 1, 1, sac('torche')));
      round(d10, 50);
      const avant = etat('h', 'en-flammes');
      if (pose) poserLInventaire(vif('h'), []);
      round(1, 50);
      return [avant, etat('h', 'en-flammes') > 0];
    };
    expect([flammes(10, false), flammes(10, true), flammes(9, false)]).toEqual([[0, true], [0, false], [0, false]]);
  });

  it('Don du feu : sur 10, la poudre explose sur son porteur et ses voisins, et se perd ; un tonnelet le tue (VDM 80 l.26)', () => {
    const sauter = (objet: string, d10: number) => {
      poser(incarne(FEU, 6, 6), heros('h', 1, 1, sac(objet)), heros('voisin', 2, 1), heros('loin', 14, 14));
      round(d10, 50);
      return [['h', 'voisin', 'loin'].map((id) => !!vif(id).dead || vif(id).wounds.current < 60), !!vif('h').dead, vif('h').items!.filter((i) => !i.destroyed).length];
    };
    expect(sauter('balle-et-poudre', 9)).toEqual([[false, false, false], false, 1]);
    expect(sauter('balle-et-poudre', 10)).toEqual([[true, true, false], false, 0]);
    expect(sauter('tonnelet-de-poudre-noire', 10).slice(0, 2)).toEqual([[true, true, false], true]);
  });
});

describe('l’élémentaire incarné de la Mort (VDM 80 l.47-70)', () => {
  it('Dévoreur de vie : 1d10 Blessures par tranche de 10 de la victime, au-delà de son maximum (VDM 80 l.55)', () => {
    const gagne = (max: number) => {
      poser(incarne(MORT, 6, 6), heros('h', 5, 6, { wounds: { ...blessuresDeBase(max), current: 0 }, misHorsDeCombatPar: 'e', dead: true }), heros('autre', 1, 1));
      const avant = { ...vif('e').wounds };
      lesDesA(4, 50, () => { checkBattleOver(g, banc.setState); draineCascade(g, 20, (e) => (e.target == null ? 4 : undefined)); });
      return [vif('e').wounds.max - avant.max, vif('e').wounds.current - avant.current];
    };
    expect([gagne(9), gagne(27)]).toEqual([[0, 0], [8, 8]]);
  });

  it('Brouillard d’Améthyste : raté, autant d’Empoisonné que de DR négatifs, immunisé compris (VDM 80 l.57)', () => {
    const empoisonne = (de: number, h: object = {}) => {
      engages(MORT, { camp: 'groupe' }, { camp: 'ennemis', ...h });
      lesDesA(5, de, () => { g().manoeuvrerSurSoi(BROUILLARD); draineCascade(g, 20, (e) => (e.target != null ? de : undefined)); });
      return etat('h', 'empoisonne');
    };
    const immunise = { traits: [{ id: 'immunite', arg: 'poison' }], activeEffects: [{ label: 'Garde', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'conditionWard', etats: ['empoisonne'] }] }] };
    expect([empoisonne(1), empoisonne(45), empoisonne(45, immunise)]).toEqual([0, 3, 3]);
  });

  it('Sablier de Shyish : 30 mètres, amis et ennemis, puis 6d10 Blessures moins son Bonus d’Endurance ; une seule fois (VDM 80 l.59-61)', () => {
    poser(malEnPoint(), heros('h', 14, 6, { camp: 'ennemis' }), heros('ami', 6, 14), heros('loin', 6, 25));
    const avant = vif('e').wounds.current;
    lesDesA(5, 45, () => { g().manoeuvrerSurSoi(SABLIER); draineCascade(g, 40, (e) => (e.target != null ? 45 : undefined)); });
    expect(['h', 'ami', 'loin', 'e'].map((id) => etat(id, 'empoisonne'))).toEqual([3, 3, 0, 0]);
    expect(avant - vif('e').wounds.current).toBe(30 - 6);
    banc.setState({ battle: { ...g().battle!, acted: false } });
    g().manoeuvrerSurSoi(SABLIER);
    expect(avant - vif('e').wounds.current).toBe(30 - 6);
    expect(g().pendingCascade).toBeNull();
  });

  it('Silencieux : +2 DR en Discrétion (VDM 80 l.63)', () => {
    const dr = (id: string) => skillDRBonus(incarne(MORT, 6, 6), { id }, {}, CAT);
    expect([dr('discretion'), dr('calme')]).toEqual([2, 0]);
  });

  it('l’IA joue le Brouillard contre qui l’entoure, et le Sablier quand elle est mal en point', () => {
    const jouees = (blessures: number) => {
      const autour = [[5, 6], [5, 5], [6, 5], [5, 7]].map(([x, y], i) => heros(`h${i}`, x!, y!, { engagedWith: ['e'] }));
      const e = incarne(MORT, 6, 6, { engagedWith: autour.map((h) => h.id) });
      poserLesBlessures(e, { ...e.wounds, current: blessures });
      poser(e, ...autour, ...[0, 1, 2].map((i) => heros(`l${i}`, 12, 4 + i)));
      expect(selfManeuversOf(e, CAT).map((m) => m.id)).toEqual(expect.arrayContaining([BROUILLARD, SABLIER]));
      const verbe = g().manoeuvrerSurSoi, ids: string[] = [];
      banc.setState({ manoeuvrerSurSoi: (id) => { ids.push(id); verbe(id); } });
      runEnemyAI(banc.getState, banc.setState, 'e');
      banc.setState({ manoeuvrerSurSoi: verbe });
      return ids;
    };
    expect(jouees(96)).toEqual([BROUILLARD]);
    expect(jouees(10)).toEqual([SABLIER]);
  });
});
