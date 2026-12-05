/**
 * LA FORME DE L'OP APPLIQUÉE (#4574) : `OpAppliquee` admet l'op que le moteur a posée, montants résolus, et refuse une
 * formule non résolue, une durée et une échelle de DR, que la pose a consommées.
 */
import { describe, expect, it } from 'vitest';
import type { OpAppliquee } from './faits';

const temoins: OpAppliquee[] = [
  { op: 'skillMod', skill: { id: 'calme' }, mod: 20 },
  { op: 'attrMod', attr: 'wounds', mod: 4 },
  { op: 'castWard', radius: 4, mod: -20 },
  { op: 'charMod', characteristic: 'agilite', mod: -10 },
  // @ts-expect-error — une formule non résolue
  { op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'force-mentale' } },
  // @ts-expect-error — une échelle de DR
  { op: 'castWard', radius: 4, mod: -20, perSL: { every: 2, radiusFormula: 1 } },
  // @ts-expect-error — une durée
  { op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 },
];

describe('l’op appliquée', () => {
  it('porte la charge de l’op posée', () => {
    expect(temoins.map((o) => o.op)).toEqual(['skillMod', 'attrMod', 'castWard', 'charMod', 'attrMod', 'castWard', 'charMod']);
  });
});
