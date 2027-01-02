import { describe, it, expect } from 'vitest';
import { readCorpus, sitesHorsFoyer } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { scanVesselWoundsWrite } from '../../scripts/guards/lib/vesselWoundsWrite.mjs';
import { porteeDeGarde } from '../../scripts/guards/lib/couches.mjs';

/**
 * Garde-fou « écriture de la coque hors seam » (#302, #296). SOURCE UNIQUE de `state.vessel.wounds` :
 * `voyageEnMer/coque.ts` (persistance `set({ vessel: { ...vessel, wounds } })`, via `setVesselHull`/`persistHullWounds`/
 * `damageVesselHull`/`healVesselHull`). BASELINE ZÉRO ailleurs dans `SCAN_DIRS`.
 *
 * `voyageEnMer/coque.ts` HORS SCAN : c'est le foyer, son implémentation EST le motif.
 */

const SCAN_DIRS = porteeDeGarde(['noyau']);
const GARDE = { foyer: 'src/noyau/voyageEnMer/coque.ts' };

describe('garde-fou « coque » — écriture de state.vessel.wounds hors seam (cliquet, #302/#296)', () => {
  it(`aucun fichier de ${SCAN_DIRS.join(', ')} (hors voyageEnMer/coque.ts) ne réécrit \`vessel.wounds\` en direct`, () => {
    const { fautes, foyersMuets } = sitesHorsFoyer(readCorpus(SCAN_DIRS), GARDE, scanVesselWoundsWrite);
    expect(
      fautes,
      `Nouvelle écriture de coque hors seam — router par setVesselHull/damageVesselHull/healVesselHull/persistHullWounds (src/noyau/voyageEnMer/coque.ts) :\n${fautes.join('\n')}`,
    ).toEqual([]);
    expect(foyersMuets, 'le foyer a bougé').toEqual([]);
  });

  it('fail-closed : le scanner détecte une écriture SYNTHÉTIQUE du motif', () => {
    const regressed = "set({ vessel: { ...vessel, wounds: { current: 3, max: 10 } } });";
    expect(scanVesselWoundsWrite('src/noyau/x.ts', regressed).length).toBe(1);
  });
});
