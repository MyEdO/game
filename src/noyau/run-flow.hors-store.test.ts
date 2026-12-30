/**
 * runFlow — exécution de la logique authorée (Flow) : séquence d'effets, branche `si` sur l'état
 * VIVANT, et nœud `test` (ouvre la modale, SUSPEND, reprend branche + continuation à `jetValider('test')`).
 */
import { catalogueDeTest, ENJEU_DU_TEST_SIMPLE, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { verdictFixe } from '../engine/tests.testkit';
import { testAvec, testOuvert } from './testDeScene.testkit';

const cat = catalogueDeTest({
  'stakes.json': ENJEU_DU_TEST_SIMPLE,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': LIVRE_DES_COMPETENCES['regles.json'],
});
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

const setFlag = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag } });

describe('runFlow — séquence + branche if (état vivant)', () => {
  it('seq de do : applique les effets dans l’ordre', () => {
    runFlow(banc.getState, banc.setState, { kind: 'sequence', etapes: [setFlag('a'), setFlag('b')] });
    expect(banc.getState().flags).toMatchObject({ a: true, b: true });
  });

  it('if : la condition est évaluée APRÈS les effets déjà émis (état vivant)', () => {
    // do(setFlag porte) PUIS if(flag porte) → la branche `alors` doit être prise (la condition voit l'effet).
    const flow: Flow = {
      kind: 'sequence',
      etapes: [
        setFlag('porte'),
        { kind: 'si', condition: { kind: 'flag', expr: 'porte' }, alors: setFlag('ouvert'), sinon: setFlag('ferme') },
      ],
    };
    runFlow(banc.getState, banc.setState, flow);
    expect(banc.getState().flags.ouvert).toBe(true);
    expect(banc.getState().flags.ferme).toBeUndefined();
  });

  it('if sans else, condition fausse → rien', () => {
    runFlow(banc.getState, banc.setState, { kind: 'si', condition: { kind: 'flag', expr: 'jamais' }, alors: setFlag('x') });
    expect(banc.getState().flags.x).toBeUndefined();
  });
});

describe('runFlow — nœud test (suspension + continuation)', () => {
  const hero = () => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe' });

  it('ouvre le Test de scène ; jetValider@cascade joue la branche RÉUSSITE puis la continuation', () => {
    banc.setState({ party: [hero()] });
    const flow: Flow = {
      kind: 'sequence',
      etapes: [
        setFlag('avant'),
        { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: setFlag('gagne'), echec: setFlag('perd') },
        setFlag('apres'), // CONTINUATION : doit s'exécuter APRÈS la branche
      ],
    };
    runFlow(banc.getState, banc.setState, flow);
    // L'effet avant le test est appliqué ; le test suspend ; la continuation attend.
    expect(banc.getState().flags.avant).toBe(true);
    expect(banc.getState().flags.apres).toBeUndefined();
    expect(testOuvert(banc.getState())).toBeTruthy();

    // Force une réussite et acquitte → branche `reussite` + continuation.
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 5, success: verdictFixe(true) }) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().flags.gagne).toBe(true);
    expect(banc.getState().flags.perd).toBeUndefined();
    expect(banc.getState().flags.apres).toBe(true); // continuation exécutée
    expect(testOuvert(banc.getState())).toBeNull();
  });

  it('jetValider@test joue la branche ÉCHEC sur un Test raté', () => {
    banc.setState({ party: [hero()] });
    const flow: Flow = { kind: 'test', test: { characteristic: 'force' }, reussite: setFlag('gagne'), echec: setFlag('perd') };
    runFlow(banc.getState, banc.setState, flow);
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 99, success: verdictFixe(false) }) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().flags.perd).toBe(true);
    expect(banc.getState().flags.gagne).toBeUndefined();
  });
});
