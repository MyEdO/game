import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { runSetScan } from '../../scripts/guards/lib/setScan.mjs';

/**
 * Garde-fou « set() bruts des flows » (#321 lentille 3, cliquet baseline patron `scripts/guards/lib/`) :
 * fige l'AGRÉGAT des `set({...})` de `src/state/*.ts` (hors `store.ts`) et de `src/noyau/**` (hors `stateFields.ts`),
 * et celui des `set()` qui réinitialisent un champ `STATE_FIELDS` (pending*) DIRECTEMENT, hors `...resetFields(...)`.
 * MESURE globale, PAS un verrou par fichier : la majorité de ces sites sont des fermetures de modale LÉGITIMES (chaque
 * flow ferme sa propre pending) ; ce cliquet borne la CROISSANCE non revue.
 */
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
// `BASELINE` = la mesure de `runSetScan` (`scripts/guards/lib/setScan.mjs`) sur l'arbre : `totalCalls` compte les `set()`
// littéraux du périmètre, `totalAdHocResets` ceux qui remettent un champ `STATE_FIELDS` hors `resetFields`. Elle se
// tient à la mesure exacte, sans mou : un cliquet qui garde du mou ne borne rien.
const BASELINE = { totalCalls: 747, totalAdHocResets: 259 };

describe('garde-fou set() bruts des flows (agrégat)', () => {
  it("le nombre total de set() littéraux détectés dans src/state/*.ts et src/noyau/** ne dépasse pas la baseline", () => {
    const { totalCalls } = runSetScan(ROOT);
    expect(
      totalCalls,
      `Croissance des set() de src/state/*.ts et src/noyau/** (${BASELINE.totalCalls} → ${totalCalls}) — revoir le nouveau flux puis AJUSTER la baseline de ce test si légitime`,
    ).toBeLessThanOrEqual(BASELINE.totalCalls);
  });

  it("le nombre de set() qui réinitialisent un champ STATE_FIELDS hors resetFields(...) ne dépasse pas la baseline", () => {
    const { totalAdHocResets } = runSetScan(ROOT);
    expect(
      totalAdHocResets,
      `Croissance des resets ad hoc de champ pending* (${BASELINE.totalAdHocResets} → ${totalAdHocResets}) — un nouveau site direct hors resetFields(...) : envisager le helper partagé, sinon AJUSTER la baseline`,
    ).toBeLessThanOrEqual(BASELINE.totalAdHocResets);
  });
});
