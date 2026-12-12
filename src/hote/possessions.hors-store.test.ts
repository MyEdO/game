/** Les porteurs et le navire dans la fiche partagée du groupe. MyEdO/game#5236, #614, #267 */
import { expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { scenario } from '../scenes/test-scenarios/14-voyage-maritime';
import { zonesDeLEcran } from './ecran';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import type { Entite } from './elements';

it('les deux membres retrouvent la cogue commune, seul le propriétaire voit ses bêtes, véhicules et navires privés', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const [capitaine, timoniere] = getState().party;
  const bien = { ownerId: capitaine.id, location: { kind: 'avec-son-proprietaire' } as const, items: [] };
  actions.ajouterLaPossession({ ...bien, nature: 'bete', ref: { id: 'chien' }, label: 'Pistache' });
  actions.ajouterLaPossession({ ...bien, nature: 'vehicule', vehicleId: 'charrette' });
  actions.ajouterLaPossession({ ...bien, nature: 'navire', vehicleId: 'barque-fluviale', label: 'Bise',
    naval: { morale: { score: 60, lastMoraleWeek: 0, factors: [] } } });
  const biensDe = (porteur: string) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    const z = zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: { porteur } }, null, []);
    return z['fiche.sections'].find((x) => x.id === 'section/possessions')!.elements
      .filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('bien/'));
  };
  const auCapitaine = biensDe(capitaine.id);
  const aLaTimoniere = biensDe(timoniere.id);
  for (const nom of ['Pistache', 'Charrette', 'Bise']) {
    expect(auCapitaine.some((b) => b.nom === nom)).toBe(true);
    expect(aLaTimoniere.some((b) => b.nom === nom)).toBe(false);
  }
  for (const biens of [auCapitaine, aLaTimoniere]) {
    const cogue = biens.find((b) => b.id === 'bien/campagne')!;
    expect(cogue.nom).toBe('Cogue');
    expect(cogue.elements).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'blessures', valeur: '15 / 50' }),
      expect.objectContaining({ id: 'moral', valeur: '75' }),
      expect.objectContaining({ id: 'eau', valeur: '2900' }),
    ]));
  }
});
