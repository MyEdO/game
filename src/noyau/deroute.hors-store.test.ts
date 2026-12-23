/**
 * La déroute d'une bande (MyEdO/game#5539) : au quart des pertes (tués ou réduits à 0 Blessure), puis à chaque perte et à
 * chaque sort qui la vise, le chef teste son Commandement Facile ; l'échec, ou plus de la moitié tuée ou hors de combat,
 * la fait fuir, et elle perd la rencontre. L'immunisé à la Psychologie reste.
 * MSRC 14 l.163-165 ; AU1 10 l.387 ; LDB 13 l.19 ; LDB 85 l.179
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { applyAttackResult, applyCast } from './combatFlow';
import { inBattleId } from './monde/combatants';
import { draineCascade, naitreDOffice } from './cascade.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { testScene } from '../scenes/test-fixture';
import { campOf } from '../engine/relations';
import { isOutOfAction } from '../engine/conditions';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { SpellData } from '../data';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import type { CascadeStep } from './pendings';
import { drFixe } from '../engine/tests.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';

const GRIFFES = { label: 'Griffes', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
const EXPLOSION = 'explosion-de-test';
const BOMBE = { label: 'Bombe', type: 'distance', damage: { flat: 30 }, qualities: [{ id: EXPLOSION, value: 30 }] } as unknown as Weapon;
/** Un sort sans effet : seul compte qu'il vise. */
const SORT = { id: 'sort-de-test', label: 'Sort de test', cn: 0, range: 'Toucher', target: '1', duration: 'Instantanée', effects: [] } as unknown as SpellData;
/** La Mort subite d'Aux Armes : un figurant à 0 Blessure est hors de combat. AA 07 */
const MORT_SUBITE: Composition['regles'] = { 'combat-aa-blessures': 'aa' };

/** Le groupe `heros` contre les trois Mutants de la scène de banc, sous les règles `regles`, le combat ouvert. */
function rencontre(regles: Composition['regles'] = {}, heros = ['b1', 'b2', 'b3', 'b4']): Banc {
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: catalogueAvec({ 'qualities.json': [qualiteDeFixture(EXPLOSION, { explosion: 'radius' })] as never }, { regles }), etat: { tailleDuGroupe: heros.length } });
  banc.getState().lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  for (const id of heros) banc.getState().recruterLeHeros(engage(id));
  banc.getState().lancerLeCombat('enc-mutants');
  return banc;
}

const combattant = (banc: Banc, id: string): Combatant => inBattleId(banc.getState().battle, id)!;
const mutants = (banc: Banc): string[] => banc.getState().battle!.combatants.filter((c) => c.kind === 'ennemi').map((c) => c.id);
const adversaireDebout = (banc: Banc, c: Combatant): Combatant =>
  banc.getState().battle!.combatants.find((x) => campOf(x) !== campOf(c) && !isOutOfAction(x))!;

/** Une touche réelle qui ôte à `id` toutes ses Blessures, portée par un adversaire debout. */
function abattre(banc: Banc, id: string): void {
  const cible = combattant(banc, id);
  const n = cible.wounds!.current;
  applyAttackResult(banc.getState, banc.setState, adversaireDebout(banc, cible), cible, GRIFFES, {
    hit: true, attackerRoll: 30, netSL: 0, location: 'corps', damage: n, woundsLost: n, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  });
}

/** Une touche réelle sur `id` qui ne lui ôte aucune Blessure : la résolution franchit `checkBattleOver`. */
function frolerSansPerte(banc: Banc, id: string): void {
  const cible = combattant(banc, id);
  applyAttackResult(banc.getState, banc.setState, adversaireDebout(banc, cible), cible, GRIFFES, {
    hit: true, attackerRoll: 30, netSL: 0, location: 'corps', damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  });
}

/** Un sort lancé par un adversaire de `id` sur lui, réussi ou raté selon `lance`. */
function ensorceler(banc: Banc, id: string, lance = true): void {
  const cible = combattant(banc, id);
  applyCast(banc.getState, banc.setState, adversaireDebout(banc, cible), [cible], SORT, { cast: lance, roll: lance ? 44 : 87, target: 60, sl: drFixe(lance ? 0 : -4), isCritical: false, isFumble: false }, false);
}

/** L'étape de déroute qui attend sa validation, ouverte ou suspendue. */
const etapeDeDeroute = (banc: Banc): CascadeStep | undefined =>
  [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].flatMap((c) => c?.participants.slice(c.cursor) ?? []).find((e) => e.kind === 'deroute');

/** Joue au dé `de` le Test de déroute ouvert, qui doit être Facile. */
function jouerLaDeroute(banc: Banc, de: number): CascadeStep {
  const etape = etapeDeDeroute(banc)!;
  expect(etape).toMatchObject({ difficulty: 'facile', teste: { skill: { id: 'commandement' } } });
  if (!etape.result) banc.getState().jetLancer('cascade', etape.id);
  banc.getState().jetImposerLeResultat('cascade', de, etape.id);
  banc.getState().jetValider('cascade');
  return etape;
}

const fuyards = (banc: Banc): string[] => banc.getState().battle!.combatants.filter((c) => c.exitReason === 'fuite').map((c) => c.id);
const retraits = (banc: Banc) => faitsDuJournal(banc.getState().battle!.log, 'presence');

describe('la déroute d’une bande adverse (MSRC 14 l.163-165 ; AU1 10 l.387)', () => {
  it('un quart tombé, Test raté : la bande fuit, à 0 Blessure comprise, et perd', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual(ids);
    expect(retraits(banc).map((r) => r.fait), 'un retrait par fuyard').toEqual(ids.map((cible) => ({ genre: 'presence', cible, camp: 'hostile', raison: 'fuite', valeur: -1 })));
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over).toBe('victoire');
  });

  it('Test réussi : la bande reste', () => {
    const banc = rencontre();
    abattre(banc, mutants(banc)[0]!);
    jouerLaDeroute(banc, 1);
    expect(fuyards(banc)).toEqual([]);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over).toBeNull();
  });

  it('plus de la moitié hors de combat : les membres debout fuient sans Test', () => {
    const banc = rencontre(MORT_SUBITE);
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 1);
    abattre(banc, ids[1]!);
    expect(etapeDeDeroute(banc)).toBeUndefined();
    expect(fuyards(banc)).toEqual([ids[2]]);
    expect(retraits(banc), 'le retrait du fuyard, au kind fuite').toEqual([{ kind: 'fuite', fait: { genre: 'presence', cible: ids[2], camp: 'hostile', raison: 'fuite', valeur: -1 } }]);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over).toBe('victoire');
  });

  it('le chef hors de combat est remplacé par le membre debout au meilleur Commandement', () => {
    const banc = rencontre(MORT_SUBITE);
    const ids = mutants(banc);
    ids.forEach((id, i) => combattant(banc, id).skills.push({ id: 'commandement', characteristic: 'sociabilite', advances: [40, 0, 20][i]! }));
    abattre(banc, ids[0]!);
    expect(etapeDeDeroute(banc)).toMatchObject({ actorId: ids[2] });
  });

  it('l’éclat d’une Explosion qui met des membres à 0 Blessure fait tester chaque bande qu’il atteint, celle du lanceur comprise', () => {
    const banc = rencontre();
    const [m0] = mutants(banc);
    applyAttackResult(banc.getState, banc.setState, combattant(banc, 'b1'), combattant(banc, m0!), BOMBE, {
      hit: true, attackerRoll: 30, netSL: 0, location: 'corps', damage: 40, woundsLost: 1, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
    });
    expect(combattant(banc, m0!).wounds!.current).toBeGreaterThan(0);
    const bandes = [banc.getState().pendingCascade, ...banc.getState().suspendedCascades]
      .flatMap((c) => c?.participants.slice(c.cursor) ?? []).filter((e) => e.kind === 'deroute').map((e) => e.meta?.bande);
    expect(bandes).toEqual(['groupe', 'hostile']);
  });

  it('un sort qui vise un membre, le quart tombé, fait refaire le Test', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 1);
    ensorceler(banc, ids[1]!);
    expect(etapeDeDeroute(banc)).toMatchObject({ meta: { bande: 'hostile' } });
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual(ids);
  });

  it('un sort raté, le quart tombé, ne fait aucun Test', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 1);
    ensorceler(banc, ids[1]!, false);
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('un sort avant le quart ne fait aucun Test', () => {
    const banc = rencontre();
    ensorceler(banc, mutants(banc)[0]!);
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('l’immunisé à la Psychologie reste quand sa bande fuit (LDB 85 l.179)', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    combattant(banc, ids[2]!).psychImmune = true;
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual([ids[0], ids[1]]);
  });
});

describe('la bande du groupe', () => {
  it('un membre à 0 Blessure resté conscient est une perte : le meneur teste', () => {
    const banc = rencontre();
    banc.setState({ meneurChoisi: 'b3' });
    abattre(banc, 'b2');
    expect(isOutOfAction(combattant(banc, 'b2'))).toBe(false);
    expect(etapeDeDeroute(banc)).toMatchObject({ actorId: 'b3', meta: { bande: 'groupe' } });
  });

  it('un membre déjà à 0 Blessure à l’ouverture n’est pas une perte neuve : un coup sans perte ne fait aucun Test', () => {
    const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: catalogueDuBanc(), etat: { tailleDuGroupe: 4 } });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    for (const id of ['b1', 'b2', 'b3', 'b4']) banc.getState().recruterLeHeros(engage(id));
    banc.getState().party.find((h) => h.id === 'b2')!.wounds!.current = 0;
    banc.getState().lancerLeCombat('enc-mutants');
    frolerSansPerte(banc, 'b1');
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('la moitié tuée, sans plus : la bande teste et ne fuit pas', () => {
    const banc = rencontre();
    combattant(banc, 'b1').dead = true;
    frolerSansPerte(banc, 'b3');
    jouerLaDeroute(banc, 1);
    combattant(banc, 'b2').dead = true;
    frolerSansPerte(banc, 'b3');
    expect(fuyards(banc)).toEqual([]);
    expect(etapeDeDeroute(banc)).toMatchObject({ meta: { bande: 'groupe' } });
  });

  it('une perte sur cinq, sous le quart : aucun Test', () => {
    const banc = rencontre({}, ['b1', 'b2', 'b3', 'b4', 'b5']);
    abattre(banc, 'b2');
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('Test raté : le groupe fuit, devant des adversaires qui ne courent pas', () => {
    const banc = rencontre();
    for (const id of mutants(banc)) combattant(banc, id).movement = 0;
    abattre(banc, 'b2');
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual(['b1', 'b2', 'b3', 'b4']);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over).toBe('fuite');
  });
});
