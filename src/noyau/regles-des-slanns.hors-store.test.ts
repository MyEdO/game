/** Les règles propres aux Slanns, portées par leurs Traits. Lustria 52 l.125-167 */
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import type { TraitCapabilities } from '../data/schemas/defs/creatures/traits';
import { absentDuMonde, projeterLesEtats } from '../engine/conditions';
import { spellOps } from '../engine/flowCore';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { commencerLeCombatDe } from './combat/entreeEnLice';
import { applyMiscast } from './combat/contrecoupDuSort';
import { attackEnv } from './combat/environnement';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { emitCombatEvent } from './combatEvents';
import { stacks } from '../engine/pionsDEtat';
import { evaluateCasting } from '../engine/testDeMagie';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
let H: Combatant;
let S: Combatant;
beforeEach(() => {
  banc = ouvrirLeBanc();
  const duel = heroFaceAUnEnnemi(banc, testScene());
  H = duel.H;
  S = duel.E;
  projeterLesEtats(S, []);
});
const traits = () => collectionDuCatalogue('traits', banc.getState().catalogue);
const aCapacite = (cap: keyof TraitCapabilities) => ({ id: garanti(traits().find((x) => x.capabilities?.[cap]), cap, 'Trait').id });
const aEffet = (trigger: string, op: GameOp['op']) =>
  ({ id: garanti(traits().find((x) => x.type === 'traits' && x.descRef?.ch === '52' && x.effects?.some((e) => e.trigger === trigger && spellOps(e.flow, 'target').some((o) => o.op === op))), op, 'Trait').id });
const emettre = (trigger: 'onTurnStart' | 'onHitTaken' | 'onWoundLoss') => {
  emitCombatEvent(trigger, { get: banc.getState, set: banc.setState, battle: banc.getState().battle, self: S, audience: [S], sink: () => {} });
  draineCascade(banc.getState);
};

it('le palanquin : un couvert imparfait contre un tir de face, total contre tout autre', () => {
  const arc: Weapon = { ...H.weapons[0], type: 'distance', range: 50, qualities: [] };
  H.pos = { x: 4, y: 10 };
  S.pos = { x: 10, y: 10 };
  const couvert = (facing: 'O' | 'E') => {
    banc.setState({ facing: { ...banc.getState().facing, [S.id]: facing } });
    return attackEnv(banc.getState, H, S, arc).env.find((l) => l.ref?.id === 'cible-sous-couverture');
  };
  expect([couvert('O'), couvert('E')]).toEqual([undefined, undefined]);
  S.traits = [aCapacite('couvertPorte')];
  expect([couvert('O'), couvert('E')]).toEqual([expect.objectContaining({ value: -10 }), expect.objectContaining({ value: -30 })]);
});

it('une Incantation réussie dont les unités font 0 est Critique à qui en a le don, non à un autre', () => {
  const cat = banc.getState().catalogue;
  const sort = garanti(collectionDuCatalogue('spells', cat).find((x) => x.famille === 'arcane' && !x.variants), 'arcane', 'Sort');
  const lance = (roll: number, success: boolean) => evaluateCasting(S, sort, { roll, success, isDouble: false, sl: success ? 3 : -3, target: 60 } as Parameters<typeof evaluateCasting>[2], false, {}, [], cat).isCritical;
  expect(lance(20, true)).toBe(false);
  S.traits = [aCapacite('critiqueAuZero')];
  expect([lance(20, true), lance(23, true), lance(90, false)]).toEqual([true, false, false]);
});

it('une Imparfaite Majeure ne lui vaut qu’une Mineure', () => {
  const table = () => {
    banc.setState({ pendingCascade: null });
    applyMiscast(banc.getState, banc.setState, S, 'majeure', { suppressReveal: true });
    return banc.getState().pendingCascade!.participants.find((e) => e.table)!.table!.tableId;
  };
  expect(table()).toBe('miscast-majeure');
  S.traits = [aCapacite('imparfaiteMajeureReduite')];
  expect(table()).toBe('miscast-mineure');
});

describe('la contemplation, au début du combat', () => {
  const ouvrir = (de: number) => {
    S.traits = [aEffet('onCombatStart', 'effetDurable')];
    S.characteristics.initiative = 50;
    imposerLesD100(de);
    commencerLeCombatDe(banc.getState, banc.setState, [S.id]);
    draineCascade(banc.getState);
  };
  const perdu = () => !!S.activeEffects?.some((e) => e.effectId === 'contemplation');

  it('alerte à +2 DR, distrait à 0 DR, dans le brouillard à −1 DR, perdu à −4 DR', () => {
    const lu = (de: number) => {
      S.activeEffects = [];
      projeterLesEtats(S, []);
      ouvrir(de);
      return [S.activeEffects?.some((e) => e.grantedTrait?.id === 'stupide') ?? false, stacks(S, 'extenue'), perdu()];
    };
    expect([lu(5), lu(39), lu(52), lu(95)]).toEqual([[false, 0, false], [true, 0, false], [false, 2, false], [false, 0, true]]);
  });

  it('perdu, il passe ses tours ; un coup reçu l’en tire à un Test réussi', () => {
    ouvrir(95);
    emettre('onTurnStart');
    expect([S.loseNextAction?.cause, !!S.loseNextMovement]).toEqual(['perdue', true]);
    imposerLesD100(99);
    emettre('onHitTaken');
    expect(perdu()).toBe(true);
    imposerLesD100(5);
    emettre('onHitTaken');
    expect(perdu()).toBe(false);
  });
});

it('à 10 Blessures ou moins, l’amulette l’emporte hors du combat si le Sort réussit', () => {
  S.traits = [aEffet('onWoundLoss', 'retirerDuJeu')];
  S.characteristics.intelligence = 90;
  const jouer = (reste: number, de: number) => {
    poserLesBlessures(S, blessuresDeBase(40, reste, S));
    imposerLesD100(de);
    emettre('onWoundLoss');
    return absentDuMonde(S);
  };
  expect([jouer(20, 5), jouer(10, 85), jouer(10, 5)]).toEqual([false, false, true]);
});
