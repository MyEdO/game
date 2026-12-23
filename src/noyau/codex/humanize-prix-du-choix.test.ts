import { describe, it, expect } from 'vitest';
import { humanizeFlow } from './humanize';
import type { Flow } from '../../engine/flowCore';

/** CONTRAT (MyEdO/game#5489, A1) : le Codex d'un nœud `choix` dit son prix, montant et payeur ; une valeur liée s'y lit
 *  par sa définition, jamais par le nom technique qui la lie. MDG 15 l.245-247 */
const choix = (brass: unknown, payeur: 'groupe' | 'heros'): Flow => ({ kind: 'choix', invite: 'Payer la rançon', options: [{ id: 'oui', label: 'Oui', prix: { montant: { brass }, payeur } as Extract<Flow, { kind: 'choix' }>['options'][number]['prix'] }, { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: -1, dice: { n: 4, sides: 10 } } }] } as never } }] });

describe('le Codex d’un `choix` à prix', () => {
  it('dit le montant d’une valeur liée par sa définition, et le payeur', () => {
    expect([
      humanizeFlow(choix({ tire: 'rancon', de: { times: { of: { dice: { n: 2, sides: 10 } }, factor: 240 } } }, 'groupe'), []),
      humanizeFlow(choix(36, 'heros'), []),
    ]).toEqual([
      'Au choix « Payer la rançon » : Oui contre 2d10 × 240 sou(s) de cuivre (payeur : Groupe) ; Non, Humeur de Manann −4d10',
      'Au choix « Payer la rançon » : Oui contre 36 sou(s) de cuivre (payeur : Héros) ; Non, Humeur de Manann −4d10',
    ]);
  });
});
