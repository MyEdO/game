/** La fiche `chute` de fixture, sous chaque cœur. LDB 15 l.80, l.84 ; CRB 037 l.45 */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const terre = { op: 'condition', id: { id: 'a-terre' }, value: 1 } as const;
export const CHUTE_DE_TEST = {
  id: 'chute', type: 'regles', label: 'Chute', desc: 'Chute de fixture.', source: { book: 'livre-de-base', page: 166 },
  degatsDeChute: { parMetre: 3, typeDeDegats: { id: 'chute' }, de: { n: 1, sides: 10 }, auDelaDuBE: { ops: [terre] } },
  variants: [{
    when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 169 },
    degatsDeChute: { parMetre: 3, typeDeDegats: { id: 'chute' }, auDelaDuBE: { test: {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'sequence', etapes: [
        { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [terre, { op: 'blessureCritique', lieu: 'jambe' }] } },
        { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -5 },
          alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'blessureCritique', lieu: 'aleatoire' }] } } },
      ] },
    } } },
  }],
} as const satisfies NonNullable<LivreDeTest['regles.json']>[number];
