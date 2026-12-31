import { describe, it, expect } from 'vitest';
import { readCorpus, sitesHorsFoyer } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { scanTableLookup } from '../../scripts/guards/lib/tableLookup.mjs';

/**
 * Garde-fou « lookup [min,max] hors engine/tables.ts » (#302). `findTableEntry`/`findTableEntryIndex`
 * sont la SOURCE UNIQUE du motif `table.find((e) => roll >= e.min && roll <= e.max)` — toute
 * réinvention du motif (recherche d'une entrée de table par fourchette via `.find`/`.findIndex`)
 * ailleurs réinvente le foyer. BASELINE ZÉRO partout hors `engine/tables.ts` (son foyer).
 *
 * `engine/tables.ts` HORS SCAN : c'est le foyer de la primitive, son implémentation EST le motif.
 */

const GARDE = { foyer: 'src/engine/tables.ts' };

describe('garde-fou « table.ts » — lookup [min,max] par fourchette (cliquet, #302)', () => {
  it('aucun fichier hors engine/tables.ts ne réinvente `.find((e) => roll >= e.min && roll <= e.max)`', () => {
    const { fautes, foyersMuets } = sitesHorsFoyer(readCorpus(['src']), GARDE, scanTableLookup);
    expect(
      fautes,
      `Nouvelle réinvention du lookup de table — router par findTableEntry/findTableEntryIndex (src/engine/tables.ts) :\n${fautes.join('\n')}`,
    ).toEqual([]);
    expect(foyersMuets, 'le foyer a bougé').toEqual([]);
  });

  it('fail-closed : le scanner détecte une écriture SYNTHÉTIQUE du motif', () => {
    const regressed = "const band = TABLE.find((e) => roll >= e.min && roll <= e.max)!;";
    expect(scanTableLookup('src/engine/x.ts', regressed).length).toBe(1);
  });
});
