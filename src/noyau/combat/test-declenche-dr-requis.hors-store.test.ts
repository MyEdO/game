import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { heroFaceAUnEnnemi } from '../combatDeTest.testkit';
import { testScene } from '../../scenes/test-fixture';
import { resolveFlowTest } from './triggeredTest';
import { EMPTY_FLOW, type FlowTest } from '../../engine/flowCore';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { hasCondition } from '../../engine/conditions';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** L'étape `testDeclenche` de la cascade ouverte. */
const etape = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'testDeclenche');

/** La branche `echec` du Test : elle pose un État Sonné sur son porteur. */
const ECHEC = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } as Flow;

describe('Test de donnée à DR exigé (`FlowTest.requireSL`) : la branche suit le verdict au seuil (LDB 12 l.92-94)', () => {
  it('une étape réussie au d100 SOUS le DR exigé prend la branche échec', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.characteristics.force = 80;
    const test: FlowTest = { characteristic: 'force', requireSL: 3, stake: { from: { kind: 'etat', id: 'sonne' } } };
    resolveFlowTest({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'DR exigé' }, { kind: 'test', test, reussite: EMPTY_FLOW, echec: ECHEC }, EMPTY_FLOW);
    expect(etape()?.requireSL, 'l’étape porte le DR exigé de la donnée').toBe(3);
    banc.getState().jetLancer('cascade', etape()!.id);
    banc.getState().jetImposerLeResultat('cascade', 75, etape()!.id); // Force 80 : réussite à DR +1
    expect(etape()!.result).toMatchObject({ success: true, sl: 1 });
    banc.getState().jetValider('cascade');
    expect(hasCondition(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, 'sonne'), 'branche échec jouée').toBe(true);
  });
});
