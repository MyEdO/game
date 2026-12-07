/**
 * Les Traits de fixture du retrait du jeu (op `banish`) : l'un bannit son porteur à 0 Point de Blessure quand il est mis
 * hors de combat (`onSlain`), l'autre le délite à 0 Point de Blessure en fin de Round (`onRoundEnd`, narration
 * `unravel`). Posés par le seam des datasets pour chaque test du fichier qui les appelle. LDB 85 l.98, l.199
 */
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { EffectTrigger } from '../engine/flowCore';

export const BANNI_A_ZERO = 'banni-a-zero-de-test';
export const DELITE_A_ZERO = 'delite-a-zero-de-test';

const aZero = (id: string, label: string, trigger: EffectTrigger, banish: { op: 'banish'; narration?: 'unravel' }) => ({
  id, type: 'traits', label, source: { book: 'LDB', page: 0 },
  effects: [{
    trigger, on: 'soi',
    flow: {
      kind: 'si', condition: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 },
      alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [banish] } },
    },
  }],
});

/** Pose les deux Traits de fixture dans le dataset `traits`, pour chaque test du fichier. */
export function poserLesTraitsDuBannissement(): void {
  poserLeDataset('traits', (livre) => [...livre,
    aZero(BANNI_A_ZERO, 'Banni à zéro de test', 'onSlain', { op: 'banish' }),
    aZero(DELITE_A_ZERO, 'Délité à zéro de test', 'onRoundEnd', { op: 'banish', narration: 'unravel' }),
  ] as never);
}
