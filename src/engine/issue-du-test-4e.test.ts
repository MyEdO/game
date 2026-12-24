/**
 * Socle de l'issue d'un Test, au cœur `4e` (#6162) : la Difficulté passe par la valeur testée (LDB 12 l.92-94), et un DR
 * ajouté à un jet posé (`bumpSL`, LDB 17 l.24) monte le DR sans toucher au verdict ni au double.
 */
import { describe, it, expect } from 'vitest';
import { bumpSL, cibleDuTest, clampTarget, DIFFICULTY_LADDER, evaluateTest, forcedTR, hydrateTR, jetPose } from './tests';
import { getTestPolicy, type TestPolicy } from './testPolicy';
import { modificateurDeDifficulte } from './types';
import { JET_DE_TEST } from './tests.testkit';

const P4: TestPolicy = getTestPolicy();

describe('bumpSL au 4e : le DR monte, le reste du jet posé est intact', () => {
  it('jet forcé (Résistance, DR imposé 3) puis Chance : DR 4, toujours réussi', () => {
    const force = forcedTR(JET_DE_TEST, 1, cibleDuTest(45, undefined, 0, P4), { impose: 3 }, 40, P4);
    const chance = bumpSL(force, 1, P4);
    expect(chance.sl).toBe(4);
    expect(chance.success).toBe(true);
  });

  it('jet réhydraté dont le DR stocké compte déjà 2 DR de modificateurs : DR 5', () => {
    const brut = evaluateTest(34, cibleDuTest(52, undefined, 0, P4), 40, P4);
    expect(brut.sl).toBe(2);
    const pose = hydrateTR(jetPose(bumpSL(brut, 2, P4)));
    expect(pose.sl).toBe(4);
    expect(bumpSL(pose, 1, P4).sl).toBe(5);
  });

  it('un double posé (Critique imposé) reste un double', () => {
    const f = { ...forcedTR(JET_DE_TEST, 12, cibleDuTest(60, undefined, 0, P4), { impose: 5 }, undefined, P4), isDouble: true };
    expect(bumpSL(f, 1, P4).isDouble).toBe(true);
  });
});

describe('Difficulté au 4e : la valeur testée, jamais le DR (LDB 12 l.92-94)', () => {
  it.each(DIFFICULTY_LADDER)('%s', (d) => {
    const cible = cibleDuTest(50, d, 0, P4);
    const sansDifficulte = cibleDuTest(50 + modificateurDeDifficulte(d, '4e'), 'intermediaire', 0, P4);
    expect(clampTarget(cible, P4)).toEqual(clampTarget(sansDifficulte, P4));
    expect(clampTarget(cible, P4).drComptes).toBeUndefined();
    for (let roll = 1; roll <= 100; roll++) {
      expect(evaluateTest(roll, cible, undefined, P4).sl, `dé ${roll}`).toBe(evaluateTest(roll, sansDifficulte, undefined, P4).sl);
    }
  });
});
