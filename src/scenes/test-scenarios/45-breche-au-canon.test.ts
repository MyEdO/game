/**
 * La batterie de `breche-au-canon` se lit au catalogue que reçoit sa fabrique (#5081) : sous un catalogue de test dont
 * le seul canon porte Équipe 2 et un autre Groupe que celui de la base, chaque affût compte deux servants qualifiés à ce
 * Groupe.
 */
import { describe, it, expect } from 'vitest';
import { spec } from './45-breche-au-canon';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';

const GROUPE = 'arbalete';
const CANON: EntreeDuDataset<'siegeEngines'> = {
  id: 'canon-grand', type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Canon (grand)', categorie: 'distance', subType: { id: 'armes-de-siege' },
  weaponGroup: { id: GROUPE }, rendu: { id: 'canon' }, munitions: [], enc: 75, availability: 'exotique', reach: null, range: 150,
  damage: { plusBF: false, flat: 16 }, qualities: [{ id: 'arme-d-equipe', value: 2 }], price: { gold: 250, silver: 0, brass: 0 },
  source: { book: 'aux-armes', page: 122 }, siegeFootprint: 2,
};
const ARME_D_EQUIPE: EntreeDuDataset<'qualities'> = {
  id: 'arme-d-equipe', type: 'qualities', label: 'Arme d’équipe', polarite: 'defaut', subType: 'arme', desc: '',
  source: { book: 'aux-armes', page: 124 }, capabilities: { crewedTeam: -10 },
};
const CAT = catalogueDeTest({ 'siege-engines.json': [CANON], 'qualities.json': [ARME_D_EQUIPE] });

describe('breche-au-canon — la batterie sous le catalogue reçu', () => {
  it('chaque affût a l’équipe du canon de ce catalogue, et ses servants la Projectiles de son Groupe', () => {
    const enemies = spec(CAT).encounters!.flatMap((e) => e.enemies ?? []);
    const affuts = enemies.filter((e) => e.engin?.id === 'canon-grand');
    expect(affuts.map((a) => a.postes?.[0]?.servants?.length)).toEqual([2, 2, 2]);
    const servants = enemies.filter((e) => e.creature?.id === 'wolfgard-hohmann');
    expect(servants).toHaveLength(6);
    for (const s of servants) expect(s.skills).toEqual([{ id: 'projectiles', spec: GROUPE, value: 40 }]);
  });
});
