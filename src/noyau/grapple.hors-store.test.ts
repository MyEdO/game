import { hitLocationByShape } from '../engine/localisationDuCoup';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { availableAttacks } from './effetsDeManoeuvre';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { areGrappling, setGrapple } from '../engine/grapple';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { reverseRoll } from '../engine/tests';
import { unarmedWeapon } from '../engine/items/mainsNues';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// Empoignade (Issue #42.1, LDB 14 l.157/159/167).

const hitRes: AttackResult = naitreLaTouche({
  attackerRoll: 40, netSL: 2, location: 'corps', damage: 8, woundsLost: 8,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee');
const missRes: AttackResult = {
  hit: false, attackerRoll: 80, netSL: 0, damage: 0, woundsLost: 0,
  critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST,
};

describe('Empoignade — store + funnel (LDB 14 l.157/159/167)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    return { H, enemies };
  }

  const live = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

  /** Place le tour sur H, Action libre, H Engagé avec `foe`. */
  function activate(H: Combatant, foe: Combatant) {
    H.engagedWith = [foe.id];
    foe.engagedWith = [H.id];
    const b = banc.getState().battle!;
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, action: null, movementUsed: 0, acted: false } });
  }

  // ── b. Initiation (déclarée avant le jet, « au lieu des Dégâts ») ──
  it('initiation : touche en mode Empoignade → les deux Empoignés, cible Empêtrée, ZÉRO Dégât', () => {
    const { H, enemies } = setup();
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true));
    activate(H, E);
    const h = live(H.id), e = live(E.id);
    const woundsBefore = e.wounds.current;
    // grapple=true (10ᵉ arg) : sur une touche, pose l'Empoignade au lieu de blesser.
    applyAttackResult(banc.getState, banc.setState, h, e, unarmedWeapon(), { ...hitRes }, { suite: { passe: PASSE, grapple: true } });
    expect(areGrappling(live(H.id), live(E.id))).toBe(true);
    expect(hasCondition(live(E.id), COND.empetre)).toBe(true);
    expect(live(E.id).wounds.current).toBe(woundsBefore); // pas de Dégâts sur l'initiation
  });

  it('initiation qui RATE → ni Empoignade ni Empêtré', () => {
    const { H, enemies } = setup();
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true));
    activate(H, E);
    applyAttackResult(banc.getState, banc.setState, live(H.id), live(E.id), unarmedWeapon(), { ...missRes }, { suite: { passe: PASSE, grapple: true } });
    expect(areGrappling(live(H.id), live(E.id))).toBe(false);
    expect(hasCondition(live(E.id), COND.empetre)).toBe(false);
  });

  it('NON-régression : une touche SANS Empoignade inflige toujours des Dégâts (et n’Empoigne pas)', () => {
    const { H, enemies } = setup();
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true));
    activate(H, E);
    const e0 = live(E.id);
    e0.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 } as never;
    poserLesBlessures(e0, blessuresDeBase(20, 20, e0));
    const before = live(E.id).wounds.current;
    applyAttackResult(banc.getState, banc.setState, live(H.id), live(E.id), unarmedWeapon(), { ...hitRes }, { suite: { passe: PASSE } }); // pas de grapple
    expect(live(E.id).wounds.current).toBeLessThan(before); // Dégâts appliqués
    expect(areGrappling(live(H.id), live(E.id))).toBe(false);
  });

  // ── c. Action « pendant l'Empoignade » ──
  it('availableAttacks expose « Empoignade » quand les deux sont Empoignés', () => {
    const { H, enemies } = setup();
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true));
    activate(H, E);
    setGrapple(live(H.id), live(E.id));
    const opts = availableAttacks(banc.getState().scene, live(H.id), banc.getState().battle!);
    expect(opts.some((o) => o.id === 'grapple' && o.targeting === 'grapple')).toBe(true);
  });
});

/**
 * Le tour d'un Empoigné, étapes de la cascade. LDB 14 l.159, l.206, l.217 ; LDB 12 l.160 ; LDB 16 l.64 ; CRB 036 l.225
 */
describe('le tour d’un Empoigné, en étapes de la cascade', () => {
  const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
  const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] };
  const NU = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

  function combattant(p: Partial<Combatant> & { id: string }): Combatant {
    return blessuresSurLeProfil({
      label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4,
      weapons: [], armour: NU, skills: [], talents: [], fortune: 0, resilience: 0, ...p,
    }) as Combatant;
  }

  /** Le héros `h` Empoigné avec l'ennemi `e`, à son tour, son Action libre. */
  function lutte(h: Partial<Combatant> = {}, e: Partial<Combatant> = {}): void {
    const H = combattant({ id: 'h', pos: { x: 2, y: 2 }, ...h });
    const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 3, y: 2 }, ...e });
    setGrapple(H, E);
    const order = ['h', 'e'];
    banc.setState({
      mode: 'battle', party: [H], scene: emptyScene('lutte'), pendingCascade: null,
      battle: { combatants: [H, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
    });
  }

  const g = () => banc.getState();
  const etape = (kind: string) => g().pendingCascade?.participants.find((x) => x.kind === kind);
  const vif = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
  /** Les faits que le journal de combat a reçus depuis son entrée `depuis`. */
  const faitsDepuis = (depuis: number) => g().battle!.log.slice(depuis).map((l) => l.entree).filter((e) => e.sorte === 'fait');
  const EMPOIGNADE = { entite: { kind: 'regle', id: 'empoignade' } };
  /** Ouvre le tour de `h` contre `e`, le jet figé de `e` à `adverse`, puis joue le Test de `h` à `meneur`. */
  function jeter(adverse: number, meneur: number): void {
    imposerLesD100(adverse);
    g().ouvrirLEmpoignade('e');
    avanceEtapeCascade(g, (x) => (x.kind === 'empoignade' ? meneur : undefined));
  }

  it('l’étape : Test de Force du héros, Avantage compris, opposé au jet figé de Force de l’adversaire, annulable avant le dé', () => {
    lutte({ advantage: elanFixe(1) }, { advantage: elanFixe(2) });
    imposerLesD100(37);
    g().ouvrirLEmpoignade('e');
    expect(etape('empoignade')).toMatchObject({
      actorId: 'h', result: null, target: 50, annulable: {},
      meta: { opposed: { attackerId: 'e', aT: { roll: 37, target: 60 }, defenderMustWin: true } },
    });
    expect(etape('ouvertureDEmpoignade')).toBeUndefined();
  });

  it('l’Avantage supérieur ouvre le choix, le Test par défaut ; briser libère les deux et l’Empêtré du héros, sans l’Action', () => {
    lutte({ advantage: elanFixe(2), conditions: [{ id: COND.empetre, value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'e' } }] }] });
    g().ouvrirLEmpoignade('e');
    const choix = etape('ouvertureDEmpoignade')!;
    expect([choix.options?.map((o) => o.key), choix.defaultChoice, choix.options?.[0].refus]).toEqual([['tester', 'briser'], 'tester', undefined]);
    draineCascade(g, 5, undefined, () => 'briser');
    expect([areGrappling(vif('h'), vif('e')), hasCondition(vif('h'), COND.empetre), g().battle!.acted, g().pendingCascade]).toEqual([false, false, false, null]);
  });

  /** MUTATION : `ouvrirLEtape` sur le choix de `startGrapple` (`noyau/combat/incantation.ts`) — rouge. */
  it('en cadence Rapide, le choix d’ouverture attend le joueur, le Test choisi se joue d’office (#7103)', () => {
    lutte({ advantage: elanFixe(2) });
    try {
      setCadence('rapide');
      g().ouvrirLEmpoignade('e');
      banc.reprendreLesEnAttente();
      const choix = etape('ouvertureDEmpoignade');
      expect([choix?.kind, choix?.chosen, willAutoResolve(g()), g().battle!.acted]).toEqual(['ouvertureDEmpoignade', undefined, false, false]);
      imposerLesD100(10, 99); // la Force de e figée à la construction du Test, puis celle de h
      g().jetRegler('cascade', 'choix', 'tester', choix!.id);
      g().jetValider('cascade');
      banc.jusquA((s) => !s.pendingCascade);
      expect([g().pendingCascade, g().battle!.acted, areGrappling(vif('h'), vif('e'))]).toEqual([null, true, true]);
    } finally { resetCadence(); }
  });

  it('en cadence Auto, le héros conduit par l’IA brise d’office au défaut du choix, sans l’Action (#7103)', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    lutte({ advantage: elanFixe(2), weapons: [ARC] });
    const dOffice: boolean[] = [];
    let actionAuBris: boolean | undefined;
    const fin = banc.subscribe((s) => {
      const choix = etape('ouvertureDEmpoignade');
      if (choix && !choix.chosen) dOffice.push(willAutoResolve(g()));
      if (actionAuBris === undefined && !areGrappling(vif('h'), vif('e'))) actionAuBris = s.battle!.acted;
    });
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((s) => actionAuBris !== undefined || s.battle!.turn !== 0);
    fin();
    banc.abandonner();
    expect(dOffice, 'le pilote tranche le choix ouvert').toContain(true);
    expect(dOffice).not.toContain(false);
    expect([areGrappling(vif('h'), vif('e')), actionAuBris]).toEqual([false, false]);
  });

  it('briser dit tout l’Empêtré du héros retiré (LDB 14 l.159)', () => {
    lutte({ advantage: elanFixe(2), conditions: [{ id: COND.empetre, value: 2, pionsLies: [{ rang: 1, entrave: { sourceId: 'e' } }, { rang: 2, entrave: { sourceId: 'e' } }] }] });
    const l0 = g().battle!.log.length;
    g().ouvrirLEmpoignade('e');
    draineCascade(g, 5, undefined, () => 'briser');
    expect(faitsDepuis(l0)).toEqual([{ sorte: 'fait', fait: { genre: 'etat', cible: 'h', camp: 'groupe', id: COND.empetre, valeur: -2, tous: true }, nom: 'h' }]);
  });

  it('l’Avantage supérieur et une arme à distance : briser par défaut', () => {
    lutte({ advantage: elanFixe(2), weapons: [ARC] });
    g().ouvrirLEmpoignade('e');
    expect(etape('ouvertureDEmpoignade')?.defaultChoice).toBe('briser');
  });

  it('l’Avantage supérieur, Sonné : le Test est refusé en le disant, briser par défaut', () => {
    lutte({ advantage: elanFixe(2), conditions: [{ id: COND.sonne, value: 1 }] });
    g().ouvrirLEmpoignade('e');
    const choix = etape('ouvertureDEmpoignade')!;
    expect([!!choix.options?.find((o) => o.key === 'tester')?.refus, choix.defaultChoice]).toEqual([true, 'briser']);
  });

  it('sous le cœur 5e, l’Avantage supérieur n’ouvre aucun choix : le Test s’ouvre seul', () => {
    banc.recomposer(catalogueDuJeu5e());
    lutte({ advantage: elanFixe(1) });
    g().ouvrirLEmpoignade('e');
    expect([etape('ouvertureDEmpoignade'), etape('empoignade')?.actorId]).toEqual([undefined, 'h']);
  });

  it('le héros l’emporte : l’étape de son choix suit, Dégâts par défaut ; l’Action est prise', () => {
    lutte();
    jeter(90, 10);
    const choix = etape('issueDEmpoignade')!;
    expect([choix.actorId, choix.options?.map((o) => o.key), choix.defaultChoice, g().battle!.acted]).toEqual(['h', ['degats', 'empetrer', 'liberer'], 'degats', true]);
  });

  it('Dégâts : BF + DR, les PA ignorés', () => {
    lutte({}, { armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 } });
    const avant = vif('e').wounds.current;
    jeter(50, 30);
    const depuis = g().battle!.log.length;
    draineCascade(g, 5, undefined, () => 'degats');
    expect(avant - vif('e').wounds.current).toBe(3);
    expect(faitsDepuis(depuis), 'la Localisation au lancer de Force, puis les Blessures (LDB 14 l.161)').toMatchObject([
      { sorte: 'fait', fait: { genre: 'localisation', cible: 'e', valeur: hitLocationByShape(reverseRoll(30), undefined) }, source: EMPOIGNADE },
      { sorte: 'fait', fait: { genre: 'blessures', cible: 'e', valeur: -3 }, source: EMPOIGNADE },
    ]);
  });

  it('Empêtrer : l’adversaire gagne l’État Empêtré', () => {
    lutte();
    jeter(90, 10);
    const depuis = g().battle!.log.length;
    draineCascade(g, 5, undefined, () => 'empetrer');
    expect(hasCondition(vif('e'), COND.empetre)).toBe(true);
    expect(faitsDepuis(depuis)).toMatchObject([{ sorte: 'fait', fait: { genre: 'etat', cible: 'e', id: COND.empetre, valeur: 1 }, source: EMPOIGNADE }]);
  });

  it('sous le cœur 5e, +3 DR : trois Empêtré posés, ou trois retirés (CRB 036 l.227-229)', () => {
    const parDR = { every: 1, amount: 1, apresLePremier: true } as const;
    const empetre = { id: { id: COND.empetre }, value: 1, valueParDR: parDR };
    const source = { book: 'core-rulebook-5e', page: 167 };
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogueDuJeu5e()), coeur: '5e', 'grapple.json': {
      id: 'grapple', type: 'grapple', label: 'Empoignade du banc', source, init: [{ op: 'condition', id: { id: COND.empetre }, value: 1, grapple: true }],
      win: { degats: [{ op: 'wounds', amount: 1, ignoreTB: false, ignoreAP: true }], empetrer: [{ op: 'condition', ...empetre }], liberer: [{ op: 'removeCondition', ...empetre }], etrangler: [], dissoudre: [] },
    } }));
    const empetres = (id: string) => vif(id).conditions.find((c) => c.id === COND.empetre)?.value ?? 0;
    lutte();
    jeter(50, 20);
    draineCascade(g, 5, undefined, () => 'empetrer');
    expect(empetres('e')).toBe(3);
    lutte();
    imposerLesD100(50);
    g().ouvrirLEmpoignade('e');
    projeterLesEtats(vif('h'), [{ id: COND.empetre, value: 4, pionsLies: [1, 2, 3, 4].map((rang) => ({ rang, entrave: { sourceId: 'e' } })) }]);
    avanceEtapeCascade(g, (x) => (x.kind === 'empoignade' ? 20 : undefined));
    draineCascade(g, 5, undefined, () => 'liberer');
    expect(empetres('h')).toBe(1);
  });

  it('Se libérer : un Empêtré de plus par DR', () => {
    lutte();
    imposerLesD100(40);
    g().ouvrirLEmpoignade('e');
    projeterLesEtats(vif('h'), [{ id: COND.empetre, value: 3, pionsLies: [{ rang: 1, entrave: { sourceId: 'e' } }, { rang: 2, entrave: { sourceId: 'e' } }, { rang: 3, entrave: { sourceId: 'e' } }] }]);
    avanceEtapeCascade(g, (x) => (x.kind === 'empoignade' ? 30 : undefined));
    const depuis = g().battle!.log.length;
    draineCascade(g, 5, undefined, () => 'liberer');
    expect(vif('h').conditions.find((c) => c.id === COND.empetre)?.value).toBe(1);
    expect(faitsDepuis(depuis)).toMatchObject([{ sorte: 'fait', fait: { genre: 'etat', cible: 'h', id: COND.empetre, valeur: -2 }, source: EMPOIGNADE }]);
  });

  it('le héros perd : l’adversaire gagne +1 Avantage, le héros perd les siens, l’Action est prise, sans choix', () => {
    lutte({ advantage: elanFixe(2) }, { advantage: elanFixe(3) });
    jeter(10, 90);
    expect([elanDe(vif('e')), elanDe(vif('h')), g().battle!.acted, g().pendingCascade]).toEqual([4, 0, true, null]);
  });

  it('égalité parfaite (même DR, même Force) : statu quo, l’Action est prise', () => {
    lutte();
    jeter(30, 30);
    expect([areGrappling(vif('h'), vif('e')), elanDe(vif('e')), g().battle!.acted, g().pendingCascade]).toEqual([true, 0, true, null]);
  });
});
