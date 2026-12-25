/** Les postes et les réglages de semaine se lisent sur le navire et les héros de la partie. MyEdO/game#5236. */
import { expect, it } from 'vitest';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { heroDuDuel } from '../noyau/combatDeTest.testkit';
import { bord } from './bord';
import { moralDeTest } from '../engine/moralDeTest.testkit';

it('les stations suivent la pose au chantier et la mise reste individuelle', () => {
  const banc = ouvrirLeBanc();
  const a = heroDuDuel();
  const b = heroDuDuel();
  const vessel = { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), waterLitres: 290 };
  banc.setState({ party: [a, b], vessel });
  const postes = () => bord(banc.getState(), false, 3)[1].elements;
  expect(postes().some((e) => e.id === 'station/nid-de-pie')).toBe(false);
  banc.setState({ vessel: { ...vessel, upgrades: [{ id: 'nid-de-pie' }] } });
  expect(postes().find((e) => e.id === 'station/nid-de-pie')).toMatchObject({
    jeu: { type: 'affecterALaStation', args: [a.id, 'nid-de-pie'] },
  });
  banc.getState().affecterALaStation(a.id, 'nid-de-pie');
  banc.getState().affecterAuRoleABord(a.id, 'repos');
  expect(postes().filter((e) => e.type === 'bouton' && e.presse).map((e) => e.id)).toEqual(['poste/repos', 'station/nid-de-pie']);
  banc.setState({ pendingSeaActivities: {
    picks: { [b.id]: { activityId: 'commerce-opportunite' } },
    day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] },
  } });
  const [, premier, second] = bord(banc.getState(), true, 8);
  expect(premier.elements.some((e) => e.type === 'formulaire')).toBe(false);
  expect(second.elements.find((e) => e.type === 'formulaire')).toMatchObject({
    verbe: 'fenetreChoisir', champs: [
      { valeur: 'activitesEnMer' }, { valeur: 'investir' }, { type: 'saisieNombre', min: 0 }, { valeur: b.id },
    ],
  });
});

it('l’attelage ne se propose à aucun héros : ses bêtes le tiennent', () => {
  const banc = ouvrirLeBanc();
  banc.setState({ party: [heroDuDuel()], vessel: { uid: 'navire-1', vehicleId: 'avant-coureur', jauges: moralDeTest() } });
  const stations = bord(banc.getState(), false, 3)[1].elements.map((e) => e.id).filter((id) => id.startsWith('station/'));
  expect(stations).toContain('station/pont');
  expect(stations).not.toContain('station/attelage');
});
