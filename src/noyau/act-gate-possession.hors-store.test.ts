/**
 * #1262 V1 lot 1 — POSSESSION du gate d'Action par Round (op `testDAgir`, Racine de mandragore,
 * `LDB 71 l.35`). Sonde B du juge de design : le prédicat du site est `surfaceOf`, jamais `humanControlled`
 * (affordance LOCALE — « qui a la main devant CET écran »). Chez l'hôte, le gate d'un héros possédé par
 * un INVITÉ ouvre sa fenêtre au siège du porteur : aucun d100 jeté en silence, aucun `out.loseMovement`
 * sans fenêtre — la décision « Action OU Mouvement » que le RAW lui laisse reste la sienne.
 *
 * `surfaceOf` (`rollSeam`) est SEAT-AGNOSTIQUE : le porteur d'un autre siège surface aussi.
 * En SOLO les deux prédicats coïncident (`ownsLocal` vrai pour tous) — d'où le harnais à deux
 * sièges de `roll-seam-socle.hors-store.test.ts` (#1262 B7) : sans lui la régression est invisible.
 */
import { elanFixe } from '../engine/elan.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { initialNet, type BattleState } from './etat';
import { resolveActGates } from './combat/turnHooks';
import { applierDe } from './cascade';
import { surfaceOf } from './rollSeam';
import { modalOwnerOf } from './modalArbiter';
import { ownsLocal, humanControlled } from './netOwnership';
import { seatOwns } from './sieges';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/test-fixture';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const NET0 = initialNet();

const chars = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 20, sociabilite: 30 };

/** Un porteur de Racine de mandragore : gate de Force Mentale par Round. */
const mk = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, label: id, camp: 'groupe', characteristics: { ...chars },
    conditions: [], engagedWith: [], skills: [], talents: [], weapons: [],
    advantage: elanFixe(0), size: 'moyenne', pos: { x: 0, y: 0 }, wounds: blessuresDeBase(12),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4,
    activeEffects: [{ label: 'Racine de mandragore', source: { kind: 'objet', id: 'racine-de-mandragore' }, bonus: 0, duration: { scale: 'clock', until: 99999 }, testDAgir: { test: { characteristic: 'force-mentale', difficulty: 'intermediaire' } } }],
    ...over,
  })) as unknown as Combatant;

const g = () => banc.getState();
const etapes = (): CascadeStep[] => g().pendingCascade?.participants ?? [];

/** Monte une arène d'un seul combattant, actif, et pose les sièges. */
function setup(hero: Combatant, net: Record<string, unknown>): Combatant {
  seedBattleRng(3);
  const battle: BattleState = {
    combatants: [hero], order: [hero.id], baseOrder: [hero.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), party: [hero],
    pendingCascade: null, suspendedCascades: [],
    net: { ...NET0, ...net },
  } as never);
  return hero;
}

/** HÔTE au siège 0 ; le porteur `H1` appartient au siège 1 (l'invité) — harnais B7. */
const COOP = { mode: 'hote', mySeat: 0, ownership: { H1: 1 }, slots: [0, 1, 0, 0] };
const SOLO = { mode: 'local', mySeat: 0, ownership: {}, slots: [0, 0, 0, 0] };

/** Les jets que le journal du combat a écrits. */
const jets = () => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'jet' ? [entree] : []));

describe('#1262 — sonde B : le gate d’Action d’un héros d’INVITÉ ne se roule pas chez l’hôte', () => {
  it('COOP — la fenêtre s’ouvre au siège du porteur, et son Mouvement reste intact', () => {
    const hero = setup(mk('H1'), COOP);
    // L'ÉNONCÉ du fix, figé sur le harnais coop : les deux prédicats DIVERGENT ici, et c'est la seule
    // configuration où ils le font (en solo `ownsLocal` est vrai pour tous, donc ils coïncident).
    expect({
      ownsLocal: ownsLocal(g(), 'H1'),
      humanControlled: humanControlled(g(), hero),
      surfaceOf: surfaceOf(g, hero.id),
    }).toEqual({ ownsLocal: false, humanControlled: false, surfaceOf: true });

    resolveActGates(g, banc.setState, hero);
    expect(jets(), 'le dé n’a pas été jeté en silence chez l’hôte').toEqual([]);
    expect(g().battle!.movementUsed, 'le Mouvement de l’invité ne se perd pas sans qu’il ait été consulté').toBe(0);

    const [st] = etapes();
    expect(st, 'une étape de cascade INFLUENÇABLE est ouverte').toBeTruthy();
    expect(st.kind).toBe('testDAgir');
    expect(st.actorId, 'le mint NOMME le porteur → l’arbitre rend son id, et la fenêtre part à SON siège').toBe('H1');
    expect(st.result, 'le dé n’est pas tombé : c’est la fenêtre qui le jette').toBeNull();
    expect(st.target, 'FM 20, Difficulté intermédiaire +0').toBe(20);
    expect(st.base).toBe(20);
    expect(st.rollLabel).toBe('Force Mentale');
    expect(st.difficulty).toBe('intermediaire');
    expect(st.stake, 'l’enjeu (#1117) descend à l’entité qui exige le gate').toBeTruthy();

    // Assertion COOP (#1262 B7) : la fenêtre atteint le siège 1, jamais l'hôte.
    expect(modalOwnerOf(g())).toBe('H1');
    expect(seatOwns(g(), 1, 'H1'), 'elle est au siège 1, qui possède le porteur').toBe(true);
  });

  it('SOLO — inchangé : le héros manuel garde SA fenêtre (le fix est inobservable ici)', () => {
    const hero = setup(mk('H1'), SOLO);
    resolveActGates(g, banc.setState, hero);
    expect(jets()).toEqual([]);
    expect(etapes()[0]?.actorId).toBe('H1');
  });

  it('porteur qu’AUCUN siège ne tient (héros conduit par l’IA) → son jet tombe sur place, aucune fenêtre', () => {
    const hero = setup(mk('H1', { aiControlled: true } as Partial<Combatant>), COOP);
    expect(surfaceOf(g, hero.id)).toBe(false);
    resolveActGates(g, banc.setState, hero);
    expect(jets(), 'le seul jet').toMatchObject([{ sorte: 'jet', reussi: false, camp: { nom: 'H1', sujet: { teste: { characteristic: 'force-mentale' } }, cible: 20 } }]);
    expect(g().battle!.movementUsed, 'FM 20, graine 3 : le Test échoue, le Mouvement est perdu').toBeGreaterThan(0);
    expect(g().battle!.acted, 'et l’Action avec lui').toBe(true);
    expect(g().pendingCascade, 'aucune fenêtre pour un porteur que personne ne tient').toBeNull();
  });
});

describe('#1262 — l’étape de CHOIX insérée par l’applier naît du mint (`choiceStep`)', () => {
  /** Le Test du gate, tombé sur `roll`. */
  const testDuGate = (roll: number, sl: number): CascadeStep => ({
    id: 'testDAgir-H1-force-mentale', kind: 'testDAgir', label: fixtureText('Garder ses moyens'), rollLabel: 'Force Mentale',
    teste: { characteristic: 'force-mentale' }, difficulty: 'intermediaire', target: 20,
    meta: { echec: { ops: [{ op: 'loseTurn' }], source: { kind: 'objet', id: 'racine-de-mandragore' } }, unSeulDesDeux: true },
    result: { roll, target: 20, sl: drFixe(sl), success: verdictFixe(sl > 0) },
  });
  it('succès du gate → choix `choixDAgir` PORTÉ par le héros, jamais partagé', () => {
    const hero = setup(mk('H1'), COOP);
    const step = testDuGate(5, 1);
    const res = applierDe('testDAgir')!(banc.getState, banc.setState, step, hero, { steps: [step], index: 0 });
    const [choix] = res!.insert!;
    expect(choix.kind).toBe('choixDAgir');
    expect(choix.actorId, 'le choix porte SON porteur : l’hôte ne tranche pas la voie de l’invité').toBe('H1');
    expect(choix.groupOwner, '`options` + `groupOwner` = n’importe quel siège tranche pour autrui').toBeUndefined();
    expect(choix.defaultChoice).toBe('action');
    expect(choix.options!.map((o) => o.key)).toEqual(['action', 'mouvement']);
  });

  it('échec du gate → aucune insertion, ni Action ni Mouvement', () => {
    const hero = setup(mk('H1'), COOP);
    const step = testDuGate(90, -7);
    const res = applierDe('testDAgir')!(banc.getState, banc.setState, step, hero, { steps: [step], index: 0 });
    expect(res!.insert).toBeUndefined();
    expect([g().battle!.acted, g().battle!.movementUsed > 0]).toEqual([true, true]);
  });
});
