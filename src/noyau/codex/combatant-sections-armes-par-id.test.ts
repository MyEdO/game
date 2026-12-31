import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { combatantSections, categoryByKey } from './registry';
import type { CodexRow } from './fiche';
import { herosDeScenario } from '../../scenes/test-scenarios/_heros';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { weaponFromItem } from '../../engine/items/lots';
import { buildWeapon } from '../../engine/items/arme';
import { unarmedWeapon } from '../../engine/items/mainsNues';
import { hydratePoste, mannedPosteWeapon } from '../../engine/items/postes';
import type { Weapon } from '../../engine/types';

/** Rangées de la section « Armes » du statbloc d'un combattant portant `weapons`. */
function rangeesArmes(weapons: Weapon[]): CodexRow[] {
  const c = { ...herosDeScenario(idsDeTest, 'soldat'), weapons };
  return combatantSections(c).find((s) => s.title === 'Armes')?.rows ?? [];
}
const arme = (trappingId: string): Weapon => weaponFromItem(itemFromTrappingById(trappingId, idsDeTest)!);

describe('combatantSections — une arme se lie au Codex par son id de catalogue', () => {
  it.each(['gaffe-2', 'couteau-2'])('%s : lien par `trappingId`, jamais par son libellé homonyme', (id) => {
    const w = arme(id);
    expect(w.trappingId).toBe(id);
    expect(categoryByKey('trappings')!.items.find((i) => i.label === w.label)?.id, 'le libellé désigne un homonyme').not.toBe(id);
    const [row] = rangeesArmes([w]);
    expect(row).toMatchObject({ t: 'ref', category: 'trappings', id, show: w.label });
  });

  it.each(['baliste', 'baliste-ade2'] as const)('%s : la baliste servie ouvre sa propre fiche d’engin', (id) => {
    const chef = herosDeScenario(idsDeTest, 'soldat');
    const poste = { ...hydratePoste({ engin: { id: id } }, idsDeTest('it')), crewIds: [chef.id] };
    const w = mannedPosteWeapon(chef, poste)!;
    expect(w.trappingId).toBe(id);
    const [row] = rangeesArmes([w]);
    expect(row).toMatchObject({ t: 'ref', category: 'siegeEngines', id, show: w.label });
  });

  it('Mains nues : lien par son `builtinId` de catalogue', () => {
    const w = unarmedWeapon();
    expect(w.trappingId).toBeUndefined();
    const [row] = rangeesArmes([w]);
    expect(row).toMatchObject({ t: 'ref', category: 'trappings', id: w.builtinId });
  });

  it('arme sans id de catalogue : pastille nue, sans lien', () => {
    const w = buildWeapon({ label: 'Morsure', damage: { plusBF: true, flat: 2 }, natural: true, uid: 'morsure' });
    const [row] = rangeesArmes([w]);
    expect(row).toMatchObject({ t: 'chip', label: 'Morsure' });
  });
});
