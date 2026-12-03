import { idsDeTest } from '../engine/idsDeTest.testkit';
import { expect, it, vi } from 'vitest';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { applyStructureCriticalToTarget } from './combatFlow';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE } from '../engine/structureCritical';

it('le chemin de combat tire le dé de structure authoré', () => {
  const banc = ouvrirLeBanc();
  const avant = banc.getState().catalogue;
  const doc = avant['structure-criticals.json']!;
  banc.recomposer(catalogueDeTest({
    ...livreDe(avant),
    'structure-criticals.json': { ...doc, die: { n: 1, sides: 6 } },
  }));
  const target = { ...tousLesHerosDeScenario(idsDeTest)[0], kind: 'ennemi' as const, id: 'mur' };
  const int = vi.spyOn(battleRng(), 'int').mockReturnValue(3);
  const critique = applyStructureCriticalToTarget(banc.getState, banc.setState, target, {}, []);
  expect(int).toHaveBeenCalledExactlyOnceWith(1, 6);
  expect(critique.critique.rangee).toEqual({ category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: 'ebrechee' });
});
