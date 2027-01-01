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
import { tomberLesDes } from './cascade.testkit';
import { setDesFixes } from '../engine/fixedDie';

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

describe('runFlow — un dé tiré choisit la branche (`compare` sur une valeur liée)', () => {
  const de = (auPlus: number, premier = false) => ({ kind: 'compare', subject: { tire: 'rencontre', ...(premier ? { de: { dice: { n: 1, sides: 100 } } } : {}) }, op: '<=', value: auPlus }) as const;
  const TABLE: Flow = { kind: 'si', condition: de(20, true), alors: setFlag('mendiant'), sinon: { kind: 'si', condition: de(60), alors: setFlag('patrouille'), sinon: setFlag('vendeur') } };

  it.each([[20, 'mendiant'], [21, 'patrouille'], [61, 'vendeur']] as const)('le d100 à %i, lancé une seule fois à la porte des dés, mène à « %s »', (total, attendu) => {
    banc.setState({ party: [combattantDeTest({ id: 'h', label: 'H', camp: 'groupe' })] });
    runFlow(banc.getState, banc.setState, { kind: 'sequence', etapes: [TABLE, setFlag('apres')] });
    expect(banc.getState().pendingCascade?.participants).toHaveLength(1);
    expect(banc.getState().flags).toEqual({});
    let poses = 0;
    tomberLesDes(banc.getState, () => { poses++; return total; });
    expect(poses).toBe(1);
    expect(banc.getState().flags).toEqual({ [attendu]: true, apres: true });
  });

  it('un dé que le meneur seul lit tombe sans fenêtre, sauf sous « Dés fixés »', () => {
    const SECRET: Flow = { kind: 'si', condition: { kind: 'compare', subject: { tire: 'secret', de: { dice: { n: 1, sides: 100 } }, auMJ: true }, op: '<=', value: 100 }, alors: setFlag('tombe') };
    banc.setState({ party: [combattantDeTest({ id: 'h', label: 'H', camp: 'groupe' })] });
    runFlow(banc.getState, banc.setState, SECRET);
    expect([banc.getState().pendingCascade ?? null, banc.getState().flags]).toEqual([null, { tombe: true }]);
    setDesFixes(true);
    banc.setState({ flags: {} });
    runFlow(banc.getState, banc.setState, SECRET);
    expect([banc.getState().pendingCascade?.participants[0].de?.auMJ, banc.getState().flags]).toEqual([true, {}]);
  });

  it('un `si` de tête lié ne tire son dé qu’une fois', () => {
    banc.setState({ party: [combattantDeTest({ id: 'h', label: 'H', camp: 'groupe' })] });
    runFlow(banc.getState, banc.setState, TABLE);
    tomberLesDes(banc.getState, () => 100);
    expect(banc.getState().flags).toEqual({ vendeur: true });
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
