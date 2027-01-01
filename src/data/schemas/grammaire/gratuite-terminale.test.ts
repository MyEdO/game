/**
 * Gratuite TERMINALE (#4011) : la porte par fichier (`validateDataset`, save du Compendium et contrat CI)
 * refuse un Flow d'effet déclenché où quelque chose suit une `grantFreeAttack` (`refuserLaGratuiteNonTerminale`,
 * `grammaire/mecanique/fabrique.ts`). Le corpus livré est jugé par `schema-contract.test.ts`.
 */
import { describe, it, expect } from 'vitest';
import { validateDataset } from '../validate';
import { SOURCE_DE_TEST } from '../catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

const gratuite = { op: 'grantFreeAttack', weapon: 'held', when: 'immediate' };
const autreOp = { op: 'bonusMod', characteristic: 'force', amount: 1 };
const feuille = (ops: unknown[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops } });

/** Un `talents.json` d'un seul Talent, dont l'effet `onHit` joue `flow`. */
const talentAuFlow = (flow: unknown) => [{ id: 'talent-de-test', type: 'talents', label: 'Talent de test', max: null, source: SOURCE_DE_TEST, rendu: null, effects: [{ trigger: 'onHit', on: 'soi', flow }] }];
const refusDe = (flow: unknown): string | null => validateDataset('talents.json', talentAuFlow(flow), catalogueDuProcessus());

describe('une attaque gratuite est le dernier geste de son Flow (#4011)', () => {
  it('feuille [gratuite] : admise', () => {
    expect(refusDe(feuille([gratuite]))).toBeNull();
  });

  it('feuille [gratuite, op] : refusée, à l’op', () => {
    const dit = refusDe(feuille([gratuite, autreOp]));
    expect(dit).toContain('attaque gratuite suivie d’une opération');
  });

  it('séquence [gratuite, nœud] : refusée, même si la gratuite est au bout d’une branche', () => {
    const branche = { kind: 'si', condition: { kind: 'always' }, alors: feuille([gratuite]) };
    for (const tete of [feuille([gratuite]), branche]) {
      const dit = refusDe({ kind: 'sequence', etapes: [tete, feuille([autreOp])] });
      expect(dit).toContain('attaque gratuite suivie d’une étape');
    }
  });

  it('séquence [nœud, gratuite] : admise', () => {
    expect(refusDe({ kind: 'sequence', etapes: [feuille([autreOp]), feuille([gratuite])] })).toBeNull();
  });
});
