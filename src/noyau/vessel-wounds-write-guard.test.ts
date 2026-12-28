import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { scanVesselWoundsWrite } from '../../scripts/guards/lib/vesselWoundsWrite.mjs';
import { estFichierVitest, estKitDeTest } from '../../scripts/guards/lib/fichierVitest.mjs';
import { porteeDeGarde } from '../../scripts/guards/lib/couches.mjs';

/**
 * Garde-fou « écriture de la coque hors seam » (#302, #296). SOURCE UNIQUE de `state.vessel.wounds` :
 * `shipDamage.ts` (mutation du Combattant-coque) + `voyageEnMer/coque.ts` (persistance
 * `set({ vessel: { ...vessel, wounds } })`, via `setVesselHull`/`persistHullWounds`/
 * `damageVesselHull`/`healVesselHull`). BASELINE ZÉRO ailleurs dans `SCAN_DIRS`.
 *
 * `shipDamage.ts`/`voyageEnMer/coque.ts` HORS SCAN : ce sont les 2 foyers, leur implémentation EST le motif.
 */

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SCAN_DIRS = porteeDeGarde(['noyau']);
const FOYERS = new Set(['src/noyau/monde/shipDamage.ts', 'src/noyau/voyageEnMer/coque.ts']);
const EXCLUDED = (rel: string) => estFichierVitest(rel) || estKitDeTest(rel) || FOYERS.has(rel);

function countsByFile(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { rel, text } of readCorpus(SCAN_DIRS, { tests: true })) {
    if (EXCLUDED(rel)) continue;
    const n = scanVesselWoundsWrite(rel, text).length;
    if (n > 0) counts[rel] = n;
  }
  return counts;
}

describe('garde-fou « coque » — écriture de state.vessel.wounds hors seam (cliquet, #302/#296)', () => {
  it(`aucun fichier de ${SCAN_DIRS.join(', ')} (hors shipDamage.ts/voyageEnMer/coque.ts) ne réécrit \`vessel.wounds\` en direct`, () => {
    const counts = countsByFile();
    const offenders = Object.entries(counts).map(([rel, n]) => `${rel} : ${n} site(s)`);
    expect(
      offenders,
      `Nouvelle écriture de coque hors seam — router par setVesselHull/damageVesselHull/healVesselHull/persistHullWounds (src/noyau/voyageEnMer/coque.ts) :\n${offenders.join('\n')}`,
    ).toEqual([]);
  });

  it('fail-closed : le scanner détecte une écriture SYNTHÉTIQUE du motif', () => {
    const regressed = "set({ vessel: { ...vessel, wounds: { current: 3, max: 10 } } });";
    expect(scanVesselWoundsWrite('src/noyau/x.ts', regressed).length).toBe(1);
  });

  it('le foyer de persistance (voyageEnMer/coque.ts, hors scan) porte bien le motif — sinon le foyer a bougé', () => {
    // shipDamage.ts est l'AUTRE foyer (mutation du Combattant-coque via applyOps, jamais un
    // spread `vessel:` — motif structurellement différent, cf. sa docstring) : rien à vérifier ici.
    const src = readFileSync(join(ROOT, 'src/noyau/voyageEnMer/coque.ts'), 'utf8');
    expect(scanVesselWoundsWrite('src/noyau/voyageEnMer/coque.ts', src).length).toBeGreaterThan(0);
  });
});
