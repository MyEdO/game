/** La Distance où un navire sème son Poursuivant au large. MDG 65 l.13-19 */
import { describe, expect, it } from 'vitest';
import { echappementAuLarge } from '../engine/seaNavigation';
import { degresDeLAxe } from '../engine/ciel';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const CAT = catalogueDuProcessus();
const sous = (visibilite: string, vent: string): number =>
  echappementAuLarge({ precipitations: 'aucune', temperature: 'mediane', visibilite, vent } as Parameters<typeof echappementAuLarge>[0], CAT);

describe('Distance d’échappement au large', () => {
  it.each([
    ['degage', 'calme-plat', 100],
    ['degage', 'legere-brise', 70],
    ['degage', 'violente-tempete', 70],
    ['brume', 'calme-plat', 50],
    ['brouillard', 'legere-brise', 10],
    ['puree-de-pois', 'vent-violent', 10],
  ])('visibilité %s, vent %s : %i', (visibilite, vent, distance) => {
    expect(sous(visibilite, vent)).toBe(distance);
  });

  it('chaque ciel du large a sa rangée', () => {
    for (const { id: visibilite } of degresDeLAxe('visibilite', CAT)) for (const { id: vent } of degresDeLAxe('vent', CAT)) expect(sous(visibilite, vent), `${visibilite}, ${vent}`).toBeGreaterThan(0);
  });
});
