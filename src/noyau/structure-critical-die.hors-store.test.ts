import { idsDeTest } from '../engine/idsDeTest.testkit';
import { expect, it, vi } from 'vitest';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { ouvrirLeCritiqueDeStructure } from './combat/critiqueDeStructure';
import { avanceEtapeCascade } from './cascade.testkit';
import { findTableEntry } from '../engine/tables';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';

it('le chemin de combat tire le dé de structure authoré', () => {
  const banc = ouvrirLeBanc();
  const avant = banc.getState().catalogue;
  const doc = avant['structure-criticals.json']!;
  banc.recomposer(catalogueDeTest({
    ...livreDe(avant),
    'structure-criticals.json': { ...doc, die: { n: 1, sides: 6 } },
  }));
  const [heros] = tousLesHerosDeScenario(idsDeTest);
  banc.setState({ party: [heros], battle: null });
  const int = vi.spyOn(battleRng(), 'int').mockReturnValue(3);
  ouvrirLeCritiqueDeStructure(banc.getState, banc.setState, heros, 0);
  const etape = () => banc.getState().pendingCascade!.participants[0];
  expect(etape().table!.result, 'le dé attend à la porte').toBeUndefined();
  banc.getState().jetLancer('cascadeTirage', etape().id);
  expect(int).toHaveBeenCalledExactlyOnceWith(1, 6);
  expect(etape().table!.result).toMatchObject({ roll: 3, die: 3, id: findTableEntry(tableDesCritiquesDeStructure(banc.getState().catalogue), 3).id });
  avanceEtapeCascade(banc.getState);
  expect(int).toHaveBeenCalledOnce();
});
