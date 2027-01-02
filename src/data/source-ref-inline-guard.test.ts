import { describe, it, expect } from 'vitest';
import { readCorpus, sitesHorsFoyer } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { hasInlineSourceRef } from '../../scripts/guards/lib/sourceRefInline.mjs';

/**
 * Garde-fou « réf de source `{book,page}` réinventée » (#281, F20/V10 du programme structurel
 * #276). `z.strictObject({ book: z.string(), page: z.number() })` réinvente `sourceRefSchema`
 * (`src/data/schemas/grammaire/valeurs/source.ts`) — importer `sourceRefSchema` à la place. Tolérance ZÉRO
 * (bloquant) : le Lot 3 a migré les 4 seules defs qui la réinventaient.
 *
 * `grammaire/valeurs/source.ts` HORS SCAN : c'est le foyer de la primitive, sa définition EST le motif.
 */

const SCAN_DIR = 'src/data/schemas';
const GARDE = { foyer: 'src/data/schemas/grammaire/valeurs/source.ts' };

describe('garde-fou « sourceRefSchema » — réf de source `{book,page}` réinventée (#281)', () => {
  it('aucune def zod hors `grammaire/valeurs/source.ts` ne réinvente `{book:string, page:number}`', () => {
    const { fautes, foyersMuets } = sitesHorsFoyer(readCorpus([SCAN_DIR], { tests: true }), GARDE, (rel, text) => (hasInlineSourceRef(rel, text) ? [{}] : []));
    expect(
      fautes,
      `Réf de source {book,page} réinventée inline — importer sourceRefSchema (src/data/schemas/grammaire/valeurs/source.ts) :\n${fautes.join('\n')}`,
    ).toEqual([]);
    expect(foyersMuets, 'le foyer a bougé').toEqual([]);
  });
  it('mord sur chaque graphie du livre, et sur elles seules', () => {
    for (const livre of ['z.string()', "idDe('book', undefined, { nue: true })", "ref('book')"])
      expect(hasInlineSourceRef('x.ts', `z.strictObject({ book: ${livre},\n  page: z.number().int().optional() })`), livre).toBe(true);
    expect(hasInlineSourceRef('x.ts', "z.strictObject({ book: idDe('book'), ch: z.string() })")).toBe(false);
  });
});
