import { describe, it, expect } from 'vitest';
import { resolveVolley } from './volley';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import type { Combatant, ShipPoste } from './types';

const gunner = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, label: id, camp: 'neutre', skills: [], characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 }, conditions: [], wounds: blessuresDeBase(10), items: [], ...over })) as unknown as Combatant;

const poste = (crewIds: string[], flat = 14, qualities: { id: string; value?: number }[] = [], trappingId = 'canon-moyen'): ShipPoste =>
  ({ side: 'tribord', item: { uid: 'gun-' + crewIds.join('') + flat, trappingId, label: 'Canon', kind: 'distance', subType: 'armes-de-siege', damage: { flat, plusBF: false }, range: 75, qualities }, crewIds }) as unknown as ShipPoste;

const ship = (): Combatant => ({ id: 'ship', label: 'Navire', camp: 'neutre', bodyShape: 'vehicule', skills: [], conditions: [], weapons: [] }) as unknown as Combatant;

describe('resolveVolley — la bordée RÉUTILISE le pipeline de tir (MDG 73 l.73)', () => {
  it('le sous-effectif double la recharge et applique le malus du Défaut redoublé sous le même catalogue', () => {
    const base = {
      type: 'qualities', polarite: 'defaut', subType: 'arme', desc: '',
      source: { book: 'mer-des-griffes', page: 1 },
    } as const;
    const equipe = { ...base, id: 'arme-d-equipe', label: 'Arme d’équipe' };
    const recharge = { ...base, id: 'recharge', label: 'Recharge', capabilities: { aRecharger: true } };
    const a = catalogueDeTest({
      'qualities.json': [{ ...equipe, capabilities: { crewedTeam: -10 } }, recharge],
    });
    const b = catalogueDeTest({ 'qualities.json': [equipe, recharge] });
    const piece = poste(['a'], 14, [
      { id: 'arme-d-equipe', value: 3 }, { id: 'recharge', value: 2 }, { id: 'imprecise' },
    ]);
    const crew = [gunner('a')];
    const mesures = [a, b, a].map((cat) => {
      const [tir] = resolveVolley(ship(), [piece], 5, true, crew, undefined, cat);
      return [tir.reload, tir.weapon.crewedTohitPenalty ?? 0];
    });
    expect(mesures).toEqual([[4, -10], [2, 0], [4, -10]]);
  });
});
