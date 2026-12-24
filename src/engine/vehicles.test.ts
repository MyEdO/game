import { describe, it, expect } from 'vitest';
import { travelVehicles, travelModeLabels, vehicleTravel, travelModeIcon } from './travel';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-voyage-du-temoin', page: 1 };
const classe = (id: string, brassPerKm: number) => ({ id, label: `Classe ${id}`, brassPerKm });

/** Un transport payant à pictogramme, un transport payant sans pictogramme et une coque sans passage (LDB 51 l.180-189). */
const cat = catalogueDeTest({
  'vehicles.json': [
    { id: 'voiture-temoin', type: 'vehicles', label: 'Voiture témoin', source, voies: [{ voie: { id: 'terrestre' } }], icon: 'voyage/barge',
      travel: { movement: 6, classes: [classe('dedans', 2), classe('dehors', 1)] } },
    { id: 'coche-temoin', type: 'vehicles', label: 'Coche témoin', source, voies: [{ voie: { id: 'terrestre' } }], travel: { movement: 8, classes: [classe('pont', 5)] } },
    { id: 'coque-temoin', type: 'vehicles', label: 'Coque témoin', source, hull: { char: { endurance: 30, B: 10 }, bodyShape: 'vehicule' }, voies: [{ voie: { id: 'terrestre' } }] },
  ],
});

/**
 * Le véhicule à coque (`vehicles.json`), FOYER UNIQUE des transports payants : le voyage lit sa facette `travel`, son
 * libellé et son pictogramme par l'id du mode (aucun `id` de véhicule codé en dur côté moteur).
 */
describe('transports payants (data-driven)', () => {
  it('les transports payants sont les véhicules à facette `travel`', () => {
    expect(travelVehicles(cat).map((v) => v.id)).toEqual(['voiture-temoin', 'coche-temoin']);
  });

  it('vehicleTravel lit la facette du véhicule du mode ; le pied et une coque sans passage n’en ont pas', () => {
    expect(vehicleTravel('voiture-temoin', cat)).toEqual({ movement: 6, classes: [classe('dedans', 2), classe('dehors', 1)] });
    expect(vehicleTravel('pied', cat)).toBeUndefined();
    expect(vehicleTravel('coque-temoin', cat)).toBeUndefined();
  });

  it('libellés : les modes réservés, puis chaque véhicule sous son libellé', () => {
    expect(travelModeLabels(cat)).toMatchObject({ pied: 'À pied', 'voiture-temoin': 'Voiture témoin', 'coque-temoin': 'Coque témoin' });
  });

  it('pictogrammes : fixes des modes réservés, de la donnée du véhicule, ou celui de la diligence par défaut', () => {
    expect(travelModeIcon('pied', cat)).toBe('voyage/a-pied');
    expect(travelModeIcon('voiture-temoin', cat)).toBe('voyage/barge');
    expect(travelModeIcon('coche-temoin', cat)).toBe('voyage/diligence');
  });
});
