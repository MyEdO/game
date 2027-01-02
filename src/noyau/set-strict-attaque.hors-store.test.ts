/**
 * SET STRICT (#1348) — l'attaque passe par les armes du SET ACTIF, le joueur commute lui-même.
 * Contrats : (a) set de tir pur → aucune Mains nues dans `c.weapons`, et le tir REFUSÉ en étant *Engagé*
 * (`LDB 14 l.41`) avec sa raison au journal, sans fenêtre d'attaque ; (b) après commutation vers le set de
 * mêlée, l'attaque part ; (c) l'Atout Pistolet (`LDB 62 l.282-283`) tire Engagé sans commuter ; (d) set
 * SANS arme = combattant désarmé → Mains nues et frappe ; (e) statbloc sans loadout : arsenal intact.
 */
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { spawnEnemy } from './monde/spawn';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { loadWeapon } from '../engine/items/munitions';
import { firedAttackBlock } from './combat/environnement';
import { attackWeaponOf } from './combat/arme';
import { runEnemyAI } from './combat/tourDeLIA';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import type { Combatant, ItemInstance } from '../engine/types';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { poserLInventaire } from '../engine/items/pose';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const emptyScene = (w = 16, h = 12) =>
  ({ id: 's', dimensions: { w, h }, layers: [{ z: 0, tiles: new Array(w * h).fill('herbe') }],
     entities: [], dialogues: [], triggers: [], encounters: [] }) as never;

const take = (id: string, over: Partial<ItemInstance> = {}): ItemInstance => {
  const it = itemFromTrappingById(id, idsDeTest);
  if (!it) throw new Error(`trapping introuvable : ${id}`);
  return { ...it, uid: id, equipped: true, ...over };
};

/** Héros RÉEL (pré-tiré) porteur d'une arme à distance (set 1) et d'une épée (set 2), arme de tir CHARGÉE. */
function shooter(rangedId: string) {
  const h = tousLesHerosDeScenario(idsDeTest)[0];
  const ranged = take(rangedId);
  const epee = take('arme-simple');
  const ammo = take(rangedId === 'arbalete' ? 'carreau' : 'balle-et-poudre', { equipped: false });
  poserLInventaire(h, [ranged, epee, ammo]);
  h.loadouts = [{ id: 'lo-tir', main: ranged.uid }, { id: 'lo-melee', main: epee.uid }];
  h.activeLoadoutId = 'lo-tir';
  h.pos = { x: 3, y: 3 };
  recomputeLoadout(h);
  loadWeapon(findTrappingById, h, h.weapons.find((w) => w.type === 'distance')); // cycle de charge RÉEL (Recharge 1)
  return h;
}

/** Combat à DEUX cases de distance : héros actif, un bandit adjacent. `engaged` pose le lien symétrique. */
function battleWith(h: Combatant, engaged: boolean) {
  const e = spawnEnemy({ ref: 'humain' }, 'e1', { x: 4, y: 3 }, sourceDeLaGraine);
  if (engaged) { h.engagedWith = [e.id]; e.engagedWith = [h.id]; }
  const battle = {
    combatants: [h, e], order: [h.id, e.id], baseOrder: [h.id, e.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, loadoutSwapped: false, log: [], over: null,
  } as never;
  banc.setState({ battle, scene: emptyScene(), party: [h], mode: 'battle' });
  return e;
}

const live = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Arme que le moteur emploierait pour l'attaque PENDANTE — SOURCE UNIQUE (`attackWeaponOf`), jamais un champ deviné. */
const pendingWeaponLabel = (): string => {
  const pa = attaqueEnCours(banc.getState())!;
  const b = banc.getState().battle!;
  return attackWeaponOf(findTrappingById, banc.getState().scene, b, live(pa.attackerId), live(pa.targetId), pa).label;
};

beforeEach(() => {
  banc.getState().ensemencerLeTirage(11);
});

describe('set de TIR pur : aucune arme de mêlée fabriquée (#1348)', () => {
  it('l’arbalétrier n’a PAS « Mains nues » dans ses armes tenues', () => {
    const h = shooter('arbalete');
    expect(h.weapons.map((w) => w.label)).toEqual(['Arbalète']);
  });

  it('Engagé : le clic-ennemi est REFUSÉ (refus DIT), aucune fenêtre d’attaque, aucune Action consommée', () => {
    const h = shooter('arbalete');
    const e = battleWith(h, true);
    cliquerSurLeCombattant(banc.getState, e.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).toBeNull();
    expect(banc.getState().battle!.acted).toBe(false);
    // Le refus se dit au canal VISIBLE du combat (`state.refus`), pas au journal (spec § 2026-08-19).
    expect(banc.getState().refus?.raison).toEqual({ motif: 'engageSansPistolet', qui: 'Soldat', arme: 'Arbalète' });
  });

  it('après commutation vers le set de MÊLÉE (action gratuite), l’attaque PART', () => {
    const h = shooter('arbalete');
    const e = battleWith(h, true);
    banc.getState().prendreLaPanoplie(h.id, 'lo-melee');
    expect(live(h.id).weapons.map((w) => w.label)).toEqual(['Arme simple']);
    cliquerSurLeCombattant(banc.getState, e.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).not.toBeNull();
    expect(pendingWeaponLabel()).toBe('Arme simple');
  });
});

describe('tir en étant Engagé — Atout Pistolet (LDB 14 l.41)', () => {
  it('Pistolet : le tir PART sans commuter de set', () => {
    const h = shooter('pistolet');
    h.skills = [...h.skills, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 0 }];
    const e = battleWith(h, true);
    expect(firedAttackBlock(banc.getState, live(h.id), live(e.id))).toBeNull();
    cliquerSurLeCombattant(banc.getState, e.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).not.toBeNull();
    expect(pendingWeaponLabel()).toMatch(/Pistolet/);
  });

  it('Arbalète : le tir est refusé (motif `refusEngagePistolet`)', () => {
    const h = shooter('arbalete');
    const e = battleWith(h, true);
    expect(firedAttackBlock(banc.getState, live(h.id), live(e.id))).toMatchObject({ motif: 'engageSansPistolet' });
  });

  it('NON Engagé : la même arbalète tire sur la cible adjacente (bout portant reste légal)', () => {
    const h = shooter('arbalete');
    const e = battleWith(h, false);
    expect(firedAttackBlock(banc.getState, live(h.id), live(e.id))).toBeNull();
  });
});

describe('set réellement DÉSARMÉ : les Mains nues reviennent', () => {
  it('set vide → « Mains nues » tenue, et la frappe part au contact', () => {
    const h = shooter('arbalete');
    h.loadouts = [...h.loadouts!, { id: 'lo-nu' }];
    h.activeLoadoutId = 'lo-nu';
    recomputeLoadout(h);
    expect(h.weapons.map((w) => w.label)).toEqual(['Mains nues']);
    const e = battleWith(h, true);
    cliquerSurLeCombattant(banc.getState, e.id, { confirm: true });
    expect(pendingWeaponLabel()).toBe('Mains nues');
  });
});

describe('invariant « jamais sans arme » + statbloc', () => {
  it('sans objet NI loadout : `recomputeLoadout` rend Mains nues (aucun combattant sans arme)', () => {
    const c = combattantDeTest({ id: 'x', label: 'X', camp: 'groupe', items: [], characteristics: { force: 30, endurance: 30 } });
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });

  it('statbloc de créature : ses armes ne viennent PAS d’objets → aucun chemin runtime ne les re-dérive', () => {
    const e = spawnEnemy({ ref: 'humain' }, 'e-nu', { x: 1, y: 1 }, sourceDeLaGraine);
    expect(e.weapons.length).toBeGreaterThan(0);
    expect(e.items ?? []).toHaveLength(0); // les appels de recompute sont gardés par `items?.length`
    expect(e.loadouts ?? []).toHaveLength(0);
  });
});

describe('IA : tir pur Engagé (LDB 14 l.41)', () => {
  it('un PNJ IA au set de tir pur, Engagé, ne TIRE pas (il se replace) — plus de coup de poing automatique', () => {
    const h = tousLesHerosDeScenario(idsDeTest)[0];
    h.pos = { x: 3, y: 3 };
    // Un profil sans Trait Arme : celui d'un humain resterait à côté de l'arbalète (LDB 85, #3684).
    const e = spawnEnemy({ statblock: { type: 'statblock', label: 'Arbalétrier', char: { 'capacite-de-tir': 40, B: 12 } } }, 'e-tir', { x: 4, y: 3 }, sourceDeLaGraine);
    poserLInventaire(e, [take('arbalete'), take('carreau', { equipped: false })]);
    e.loadouts = [{ id: 'lo-tir', main: 'arbalete' }];
    e.activeLoadoutId = 'lo-tir';
    recomputeLoadout(e);
    loadWeapon(findTrappingById, e, e.weapons.find((w) => w.type === 'distance'));
    expect(e.weapons.map((w) => w.label)).toEqual(['Arbalète']); // pas de Mains nues fabriquées
    e.engagedWith = [h.id]; h.engagedWith = [e.id];
    (e as unknown as { aiDriven: boolean }).aiDriven = true;
    const battle = {
      combatants: [e, h], order: [e.id, h.id], baseOrder: [e.id, h.id],
      turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    banc.setState({ battle, scene: emptyScene(), party: [h], mode: 'battle' });
    clearAiTurnLog();
    runEnemyAI(banc.getState, banc.setState, e.id);
    expect(aiTurnLog()[aiTurnLog().length - 1]?.action ?? '').not.toMatch(/^shoot/);
  });
});
