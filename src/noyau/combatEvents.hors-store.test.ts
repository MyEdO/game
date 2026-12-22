import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { emitCombatEvent } from './combatEvents';
import { avecLesTables } from './noyau.testkit';
import type { Combatant } from '../engine/types';
import { entreeDeNarration } from '../engine/journal';
import { desDuTest } from '../engine/dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { fixtureText } from '../i18n/fixtureText';

/** Combattant nu (aucun effet de données) — pour vérifier que la diffusion data est INERTE sans donnée. */
const bare = (): Combatant => (blessuresSurLeProfil({
  id: 'x', name: 'X', kind: 'ennemi', characteristics: {}, skills: [], talents: [], traits: [],
  conditions: [], activeEffects: [], liveTraits: [], weapons: [], armour: [],
  wounds: blessuresDeBase(10), advantage: elanFixe(0),
})) as unknown as Combatant;

beforeEach(() => { ouvrirLeBanc(); });

describe('emitCombatEvent — bus unique (machinerie PUIS données)', () => {
  it('joue les hooks MACHINERIE de l’événement via le bus', () => {
    const log: string[] = [];
    avecLesTables({ crochetsDeCombat: [{ id: 'evt-test-hook', phase: 'onMiscast', run: ({ sink }) => sink(entreeDeNarration(fixtureText('machinerie'))) }] });
    emitCombatEvent('onMiscast', { triggerCtx: { rng: desDuTest },
      get: (() => ({ battle: undefined })) as never, set: (() => {}) as never,
      battle: {} as never, sink: (e) => log.push(texteRedige(e)),
    });
    expect(log).toEqual(['machinerie']);
  });

  it('diffuse à `audience` ; une entité SANS effet ne produit AUCUNE ligne (inerte)', () => {
    const log: string[] = [];
    const c = bare();
    emitCombatEvent('onCombatStart', { triggerCtx: { rng: desDuTest },
      get: (() => ({ battle: { combatants: [c] } })) as never, set: (() => {}) as never,
      battle: { combatants: [c] } as never, sink: (e) => log.push(texteRedige(e)), audience: [c],
    });
    expect(log).toEqual([]); // crochet onCombatStart inerte hors rencontre dangereuse + pas d'effet de données → no-op
  });

  it('sans audience ni self : no-op total', () => {
    let n = 0;
    emitCombatEvent('onTurnEnd', { triggerCtx: { rng: desDuTest },
      get: (() => ({})) as never, set: (() => {}) as never, battle: {} as never, sink: () => { n += 1; },
    });
    expect(n).toBe(0);
  });
});
