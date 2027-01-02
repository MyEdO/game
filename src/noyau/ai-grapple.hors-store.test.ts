import { poserLElan } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { chooseEnemyAction } from './monde/ai';
import { EnemyTurnInput } from './monde/ai/contrat';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runEnemyAI } from './combat/tourDeLIA';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import { spawnEnemy } from './monde/spawn';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { areGrappling } from '../engine/grapple';
import { stacks } from '../engine/pionsDEtat';
import { projeterLesEtats } from '../engine/conditions';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// IA — versant Empoignade (LDB 14 l.159) : « Si vous commencez votre tour Empoigné, vous pouvez BRISER
// l'Empoignade si vous disposez d'un Avantage SUPÉRIEUR ; autrement, vous devez effectuer un Test opposé de
// Force pour votre Action. » L'Empoigné est donc VERROUILLÉ sur la lutte (ni tir/cast/mêlée normale) — la
// décision est PURE ; le résolveur impur (`runEnemyAI`) exécute « break » (re-décision) ou le Test opposé.

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const BOW: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] };

function mk(id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp, pos,
    wounds: blessuresDeBase(10), weapons: [MELEE], characteristics: {} as never,
    advantage: elanFixe(0), conditions: [], armour: {} as never, skills: [], talents: [], movement: 4,
    ...opts,
  }) as Combatant;
}
const scene = emptyScene('scene-test', 12, 12);
function input(enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput {
  return { enemy, heroes, scene, env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) }, movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [], ...extra };
}

/** Empoigné = `grapplingWith` + État *Empêtré* (les DEUX posés ensemble par `GRAPPLE.init`, LDB 14 l.157). */
function grappled(e: Combatant, hId: string): void {
  e.grapplingWith = [hId];
  projeterLesEtats(e, [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: hId } }] }]);
}

describe('IA — Empoignade : agir quand on est Empoigné (LDB 14 l.159)', () => {
  it('Empoigné → Action « grapple » (Test opposé de Force), JAMAIS la libération de l’Empêtré', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }); grappled(e, 'h');
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(0)}); // adjacent → mêlée possible, mais la lutte préempte
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a).toEqual({ kind: 'empoignade', targetId: 'h', resolution: 'test' });
  });

  it('mêleeur avec Avantage SUPÉRIEUR → reste en lutte (resolution:test) : il GAGNE à rester Empoigné', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { advantage: elanFixe(3)}); grappled(e, 'h');
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(0)});
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a).toEqual({ kind: 'empoignade', targetId: 'h', resolution: 'test' });
  });

  it('tireur avec Avantage SUPÉRIEUR → BRISE pour regagner sa distance (resolution:break)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { advantage: elanFixe(3), weapons: [BOW] }); grappled(e, 'h');
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(0)});
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a).toEqual({ kind: 'empoignade', targetId: 'h', resolution: 'briser' });
  });

  it('tireur SANS Avantage supérieur (égalité) → ne PEUT pas briser → Test opposé (resolution:test)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { advantage: elanFixe(1), weapons: [BOW] }); grappled(e, 'h');
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(1)}); // égalité : pas STRICTEMENT supérieur
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a).toEqual({ kind: 'empoignade', targetId: 'h', resolution: 'test' });
  });

  it('Empêtré SANS lien d’Empoignade (filet/sort) → aucune lutte : la garde ne capture QUE `grapplingWith`', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'h' } }] }] }); // pas de grapplingWith
    const h = mk('h', 'groupe', { x: 9, y: 9 });
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a.kind).toBe('fin');
  });
});

const arenaScene = () =>
  ({ id: 's', label: '', dimensions: { w: 12, h: 12 }, layers: [{ z: 0, tiles: Array(144).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never);

describe('IA Empoignade — dispatch (runEnemyAI) : l’Empoigné LUTTE, le tireur supérieur BRISE puis agit', () => {
  beforeEach(() => { clearAiTurnLog(); });

  /** Arène à 2 combattants adjacents (e Engagé/Empoigné avec h), tour sur `e`. */
  function arena(): { e: Combatant; h: Combatant } {
    const e = spawnEnemy({ ref: 'humain' }, 'e', { x: 5, y: 5 }, sourceDeLaGraine);
    e.camp = 'ennemis'; e.movement = 4; e.engagedWith = ['h'];
    e.grapplingWith = ['h'];
    projeterLesEtats(e, [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'h' } }] }]);
    const h = herosDeScenario(idsDeTest, 'sorcier');
    h.id = 'h'; h.pos = { x: 6, y: 5 }; h.engagedWith = ['e']; poserLElan(h, 0);
    h.grapplingWith = ['e']; poserLesBlessures(h, blessuresDeBase(30, 30, h));
    const battle = {
      combatants: [e, h], order: ['e', 'h'], baseOrder: ['e', 'h'], turn: 0, round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    banc.setState({ battle, scene: arenaScene(), party: [], partyPos: { x: 0, y: 0 } });
    return { e, h };
  }

  it('mêleeur Empoigné (Avantage non supérieur) → Action « grapple » dispatchée (PAS la libération), Action consommée', () => {
    const { e } = arena();
    poserLElan(e, 0); // pas d'Avantage supérieur → Test opposé de Force
    runEnemyAI(banc.getState, banc.setState, e.id);
    const log = aiTurnLog();
    const last = log[log.length - 1];
    expect(last?.action.startsWith('empoignade')).toBe(true); // a LUTTÉ
    const [adverse] = banc.getState().pendingCascade!.participants;
    expect([adverse.kind, adverse.actorId, adverse.result, banc.getState().battle!.acted], 'le tour attend la Force du héros').toEqual(['adverseDuTestOppose', 'h', null, false]);
    banc.getState().jetLancer('cascade', adverse.id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.acted).toBe(true); // le Test opposé EST l'Action (l.159)
  });

  it('tireur Empoigné + Avantage SUPÉRIEUR → BRISE : `grapplingWith` purgé + Empêtré retiré, puis VRAIE action', () => {
    const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] };
    const { e } = arena();
    e.weapons = [bow]; poserLElan(e, 3); // tireur, Avantage strictement supérieur (h = 0)
    runEnemyAI(banc.getState, banc.setState, e.id);
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'e')!;
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(areGrappling(after, h)).toBe(false); // Brisé : lien dénoué DES DEUX côtés (synchrone)
    expect(stacks(after, 'empetre')).toBe(0);   // Empêtré lié retiré (gratuit, par le Mouvement)
    const log = aiTurnLog();
    expect(log[log.length - 1]?.action.startsWith('empoignade')).toBe(false); // a re-décidé une vraie action le MÊME tour
  });
});
