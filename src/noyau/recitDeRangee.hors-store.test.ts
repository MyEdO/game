/** Le récit que la campagne donne à une rangée tirée (`narratif.recits`). MyEdO/game#7827 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tableStepDef } from './tableDEtape';
import { emptyNarratif } from './monde/campaignNarratif';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Une table d'opérations que le jeu tire, et ses deux premières rangées. */
function tableTiree() {
  const { catalogue } = banc.getState();
  for (const { id } of collectionDuCatalogue('effectTables', catalogue)) {
    const def = tableStepDef(id, catalogue);
    if (def?.entryCategory === 'effectTableRows' && def.rows.length > 1) return def;
  }
  throw new Error('aucune table d’opérations tirable');
}

describe('le récit d’une rangée tirée', () => {
  it('se dit à la place de la prose de la table, sur sa seule rangée', () => {
    const def = tableTiree();
    const [racontee, muette] = def.rows;
    const ids = rangeesNommees(banc.getState().catalogue).map(({ rangee }) => rangee.id);
    expect(ids).toContain(racontee.id);
    const sansRecit = def.lines(racontee.min, { get: banc.getState });
    banc.setState({ campaignNarratif: { ...emptyNarratif(), recits: [{ rangee: racontee.id, prose: 'Le sol tremble.' }] } });
    expect(sansRecit).not.toEqual(['Le sol tremble.']);
    expect(def.lines(racontee.min, { get: banc.getState })).toEqual(['Le sol tremble.']);
    expect(def.lines(muette.min, { get: banc.getState })).toEqual(def.lines(muette.min));
  });
});
