import { describe, it, expect } from 'vitest';
import { readCorpus, sitesHorsFoyer } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { scanJournalWrite } from '../../scripts/guards/lib/journalWrite.mjs';
import { porteeDeGarde } from '../../scripts/guards/lib/couches.mjs';

/**
 * Garde-fou « composeur du journal » (#319). `….journal.slice(-40)` réinvente l'action canonique
 * `ecrireAuJournal` (`src/noyau/journal.ts`, action `ecrireAuJournal(msg)` : un texte, une entrée ou leur liste, source UNIQUE qui
 * pousse et plafonne à 40 lignes). Migration soldée (#319) : 18 sites → `get().ecrireAuJournal(...)`, BASELINE
 * ZÉRO partout — toute réapparition du motif hors `journal.ts` (son foyer) est une régression.
 *
 * `journal.ts` HORS SCAN : c'est le foyer de la primitive, son implémentation EST le motif.
 */

const SCAN_DIRS = porteeDeGarde(['noyau']);
const FOYER = 'src/noyau/journal.ts';

describe('garde-fou « log » — composition du journal (cliquet, #319)', () => {
  it(`aucun fichier de ${SCAN_DIRS.join(', ')} (hors journal.ts) ne réinvente \`.journal.slice(-40)\``, () => {
    const { fautes, foyersMuets } = sitesHorsFoyer(readCorpus(SCAN_DIRS), { foyer: FOYER }, scanJournalWrite);
    expect(
      fautes,
      `Nouvelle réinvention du composeur de journal — router par get().ecrireAuJournal(...) (${FOYER}) :\n${fautes.join('\n')}`,
    ).toEqual([]);
    expect(foyersMuets, 'le foyer a bougé').toEqual([]);
  });

  it('fail-closed : le scanner détecte une écriture SYNTHÉTIQUE du motif', () => {
    const regressed = "set({ journal: [...get().journal.slice(-40), 'ligne'] });";
    expect(scanJournalWrite('src/noyau/x.ts', regressed).length).toBe(1);
  });
});
