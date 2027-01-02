/** LDB 18 l.200, l.231-284 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { schema } from './traumas';
import { critEscalationSchema } from './criticals';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';

const LIVRE = { id: 'livre-des-sequelles', type: 'books', label: 'Livre des séquelles', abbr: 'LDS', langue: null, folder: null } as const;
const SOURCE = { book: LIVRE.id, page: 1 };
const SANS_KIND = { id: 'sequelle-sans-kind', type: 'traumas', label: 'Séquelle sans convalescence', desc: 'Témoin.', source: SOURCE } as const;
const A_KIND = { id: 'sequelle-a-kind', type: 'traumas', label: 'Séquelle à convalescence', kind: 'fracture', gravite: 'mineur', difficulteDeGuerison: 'accessible', desc: 'Témoin.', source: SOURCE } as const;
const cat = catalogueDeTest({ 'books.json': [LIVRE], 'traumas.json': [SANS_KIND, A_KIND] });

const accepte = (s: z.ZodType, valeur: unknown): boolean => parserSousCatalogue(s, valeur, cat).success;
const escalade = (versTraumaId: string) => ({ ...SANS_KIND, id: 'sequelle-cumulative', cumul: { portee: 'porteur', escalade: { atLeast: 2, versTraumaId, mode: 'remplace' } } });

/** Les références qui instancient une séquelle SANS convalescence (`traumaById`) refusent une fiche à `kind`. */
const REFERENCES: [string, z.ZodType, (id: string) => unknown][] = [
  ['op `amputer` › sequels', opsExecutees(), (id) => [{ op: 'amputer', sequels: [id] }]],
  ['escalade › perRound', critEscalationSchema, (id) => ({ perRound: { versTraumaId: id } })],
  ['escalade › apresDelai', critEscalationSchema, (id) => ({ apresDelai: { jours: 3, versTraumaId: id } })],
  ['escalade › onHealGrant.scar', critEscalationSchema, (id) => ({ onHealGrant: { scar: id, whenClear: [] } })],
  ['traumas › cumul.escalade', schema, (id) => [SANS_KIND, A_KIND, escalade(id)]],
];

describe('traumas.json — une séquelle à convalescence ne s’instancie jamais sans elle', () => {
  it('le livre témoin passe', () => {
    expect(accepte(schema, [SANS_KIND, A_KIND])).toBe(true);
  });

  for (const [site, s, poser] of REFERENCES)
    it(`${site} : la fiche sans \`kind\` passe, la fiche à \`kind\` est refusée`, () => {
      expect([accepte(s, poser(SANS_KIND.id)), accepte(s, poser(A_KIND.id))]).toEqual([true, false]);
    });

  it('une fracture porte la Difficulté de ses Tests, aucune autre séquelle', () => {
    const { difficulteDeGuerison: _, ...sans } = A_KIND;
    expect([accepte(schema, [A_KIND]), accepte(schema, [sans]), accepte(schema, [{ ...A_KIND, kind: 'dechirure' }]), accepte(schema, [{ ...sans, kind: 'dechirure' }])])
      .toEqual([true, false, false, true]);
  });

  it('une fiche à `kind` qui porte un `cumul` est refusée, en la nommant', () => {
    const r = parserSousCatalogue(schema, [SANS_KIND, { ...A_KIND, cumul: { portee: 'porteur' } }], cat);
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toEqual([expect.stringContaining('« sequelle-a-kind » a une convalescence')]);
  });
});
