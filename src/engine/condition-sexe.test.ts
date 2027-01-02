import { expect, it } from 'vitest';
import type { Condition } from './flowCore';
import { combattantDeTest } from './combattantDeTest.testkit';
import { evalCondition } from './conditionsDuFlux';

const de = (id: string, sex?: 'F' | 'M') => combattantDeTest({ id, camp: 'groupe', ...(sex ? { appearance: { sex } } : {}) } as never);
const tient = (party: readonly ReturnType<typeof de>[], who?: 'any' | 'all') =>
  evalCondition({ kind: 'sexe', sex: 'F', ...(who ? { who } : {}) } as Condition, { flags: {}, gameTime: 0, party });

it('le sexe d’un personnage se lit de son apparence, et celui du groupe de qui le porte (PDT 53 l.30 ; PDT 55 l.30 ; PDT 64 l.36)', () => {
  const [elle, lui, tu] = [de('elle', 'F'), de('lui', 'M'), de('tu')];
  expect([tient([elle]), tient([lui]), tient([tu])]).toEqual([true, false, false]);
  expect([tient([lui, elle]), tient([lui, elle], 'all')]).toEqual([true, false]);
});
