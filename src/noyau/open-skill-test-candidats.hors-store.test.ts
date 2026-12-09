import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { previsualiserLeTest, runFlow } from './combatEffects';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Candidats d'un Test de scène (`openSkillTest`) : seul qui peut tenter le Test s'y porte (LDB 09 l.30,
 *  LDB 16 l.113). */

const CHARS = {
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30,
  agilite: 40, dexterite: 40, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
};

function hero(id: string, agilite: number, over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, name: id, label: id, kind: 'heros',
    characteristics: { ...CHARS, agilite },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }], talents: [], items: [], psychState: [], engagedWith: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as unknown as Combatant;
}

describe('openSkillTest — candidats', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingTest: null, pendingCascade: null, travelPlan: null, scene: null, flags: {} });
  });

  it('un Inconscient ne se porte pas candidat (LDB 16 l.113)', () => {
    const ko = hero('ko', 70, { conditions: [{ id: 'inconscient', value: 1 }] } as unknown as Partial<Combatant>);
    banc.setState({ party: [ko, hero('a', 50), hero('b', 40)] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, difficulty: 'intermediaire', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    expect(pt.actorId).toBe('a');
    expect(candidatsDuTest(banc.getState()).map((c) => c.id), 'l’Inconscient n’est pas candidat').toEqual(['a', 'b']);
  });
});

describe('previsualiserLeTest — la voie visée ; LDB 12 l.193 ; EDOC 08 l.27', () => {
  it('la visée nomme ce que jette son jeteur : la voie retenue d’un Test « de X ou de Y », ou la seule', () => {
    banc.setState({ battle: null, pendingTest: null, pendingCascade: null, travelPlan: null, scene: null, flags: {}, party: [hero('a', 50)] });
    const test = { skill: { id: 'athletisme' }, difficulty: 'intermediaire' as const, requireSL: 0 };
    const visee = (t: typeof test & { ou?: { skill: { id: string } }[] }) => previsualiserLeTest(banc.getState(), ['a'], { test: t })?.teste;
    expect([visee({ ...test, ou: [{ skill: { id: 'esquive' } }] }), visee({ ...test, skill: { id: 'esquive' } })])
      .toEqual([{ skill: { id: 'athletisme' } }, { skill: { id: 'esquive' } }]);
  });
});
