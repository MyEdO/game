import { describe, expect, it } from 'vitest';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { catalogueDuBanc } from '../banc.testkit';
import { effetEnClair } from './effetEnClair';

const cat = catalogueDuBanc();
const ops = (...o: GameOp[]) => ({ ops: o });

describe('l’effet d’une entrée en clair (MyEdO/game#7875)', () => {
  it('dit les États d’un trait, puis les Blessures, et tait ce que le livre raconte', () => {
    expect(effetEnClair(ops({ op: 'condition', id: { id: 'hemorragique' } }, { op: 'narrative', texte: 'A scar.' }, { op: 'condition', id: { id: 'aveugle' }, value: 2 }, { op: 'wounds', amount: 3 }), cat))
      .toBe('Gagne Hémorragique et Aveuglé 2, perd 3 Blessures.');
  });
  it('un Test qui ne coûte qu’à l’échec dit cet échec, sa Difficulté tue quand elle est ordinaire', () => {
    const test = (difficulty?: 'difficile') => ({ test: {
      kind: 'test' as const, test: { skill: { id: 'resistance' }, ...(difficulty ? { difficulty } : {}) },
      reussite: { kind: 'sequence' as const, etapes: [] }, echec: { kind: 'effet' as const, effet: { type: 'ops' as const, ops: [{ op: 'condition' as const, id: { id: 'sonne' } }] } },
    } });
    expect(effetEnClair(test(), cat)).toBe('Si le jet de Résistance échoue, gagne Sonné.');
    expect(effetEnClair(test('difficile'), cat)).toMatch(/^Si le jet de Résistance Difficile .*échoue, gagne Sonné\.$/);
  });
  it('une rangée de table dit ce que sa conséquence entraîne', () => {
    const consequence = { kind: 'effet' as const, effet: { type: 'ops' as const, ops: [{ op: 'condition' as const, id: { id: 'sonne' } }] } };
    expect(effetEnClair({ ops: [], consequence }, cat)).toBe('Gagne Sonné.');
  });
  it('un nœud sans mécanique ne dit rien', () => expect(effetEnClair({}, cat)).toBe(''));
});
