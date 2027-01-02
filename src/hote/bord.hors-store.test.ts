/** Les postes et les réglages de semaine se lisent sur le navire et les héros de la partie. MyEdO/game#5236. */
import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { estUnAeronef } from '../engine/airNavigation';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { heroDuDuel } from '../noyau/combatDeTest.testkit';
import { ficheDuPorteur } from '../noyau/ficheDuPorteur';
import { setBourseBrass } from '../engine/bourse';
import { PA_PER_CO } from '../engine/money';
import { garanti } from '../lib/garanti';
import { bord } from './bord';
import { zonesDeLaFiche } from './fiche';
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

it('les mises du commerce de la semaine se partagent sur la fiche du navire, et rien ne se partage sans mise', () => {
  const banc = ouvrirLeBanc();
  const [a, b] = [heroDuDuel(), heroDuDuel()];
  for (const h of [a, b]) setBourseBrass(h, 20 * PA_PER_CO, banc.getState().forgerUnId, banc.getState().catalogue);
  const semaine = (investGold: number) => {
    banc.setState({ party: [a, b], vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() }, pendingSeaActivities: {
      picks: { [a.id]: { activityId: 'commerce-opportunite', investGold }, [b.id]: { activityId: 'commerce-opportunite', investGold } }, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] },
    } });
    return bord(banc.getState(), true, 8)[0].elements.filter((e) => e.id === 'mises' || e.id.startsWith('part/'));
  };
  expect(semaine(0)).toEqual([]);
  expect(semaine(5)).toMatchObject([{ id: 'mises' }, { type: 'curseur', arguments: ['commerce', a.id] }, { type: 'curseur', arguments: ['commerce', b.id] }, { id: 'part/total', valeur: '10 CO' }]);
});

it('l’attelage ne se propose à aucun héros : ses bêtes le tiennent', () => {
  const banc = ouvrirLeBanc();
  banc.setState({ party: [heroDuDuel()], vessel: { uid: 'navire-1', vehicleId: 'avant-coureur', jauges: moralDeTest() } });
  const stations = bord(banc.getState(), false, 3)[1].elements.map((e) => e.id).filter((id) => id.startsWith('station/'));
  expect(stations).toContain('station/pont');
  expect(stations).not.toContain('station/attelage');
});

it('une bête du groupe s’attelle et se dételle par un geste, et la fiche du navire dit son état', () => {
  const banc = ouvrirLeBanc();
  const heros = heroDuDuel();
  banc.getState().fixerLeGroupe([heros]);
  banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'avant-coureur', jauges: moralDeTest() } });
  const uid = banc.getState().ajouterLaPossession({ nature: 'bete', ownerId: heros.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'jeune-drake-infernal' } });
  const zones = () => bord(banc.getState(), false, 3);
  const boutons = () => zones().find((z) => z.id === `bord/bete/${uid}`)?.elements.map((e) => (e.type === 'bouton' ? [e.id, e.presse] : []));
  const puce = () => zones()[0].elements.find((e) => e.id === `bete/${uid}`);
  expect([boutons(), puce()]).toEqual([[['station/attelage', false], ['station/libre', true]], undefined]);

  banc.getState().affecterALaStation(uid, 'attelage');
  expect(boutons()).toEqual([['station/attelage', true], ['station/libre', false]]);
  const [, max] = garanti(ficheDuPorteur(banc.getState(), uid), uid, 'fiche').blessures;
  expect(puce()).toMatchObject({ valeur: `${max} / ${max}`, detail: 'tire le navire', ton: 'neutre' });
  expect(zonesDeLaFiche(banc.getState(), { porteur: uid })['fiche.porteur'][0].elements).toContainEqual(expect.objectContaining({ id: 'tire', valeur: 'Avant-coureur' }));

  banc.setState({ possessions: banc.getState().possessions.map((p) => (p.nature === 'bete' ? { ...p, destroyed: true, corps: { ...p.corps, dead: true } } : p)) });
  expect([puce(), boutons()]).toMatchObject([{ valeur: 'Hors de combat', ton: 'alerte' }, undefined]);
});

it('à bord d’un aéronef, seules les stations se tiennent : ni rôle d’équipage, ni moral', () => {
  const banc = ouvrirLeBanc();
  const cat = catalogueDuProcessus();
  const aeronef = collectionDuCatalogue('vehicles', cat).find((v) => estUnAeronef(v.id, cat) && v.stations?.length)!;
  banc.setState({ party: [heroDuDuel()], vessel: { uid: 'navire-1', vehicleId: aeronef.id, jauges: moralDeTest() } });
  const [navire, heros] = bord(banc.getState(), false, 1);
  expect(navire.elements.map((e) => e.id)).toEqual(['jour', 'marins', 'coque']);
  expect(heros.elements.map((e) => e.id)).toEqual([...aeronef.stations!.filter((x) => !entreeDe('stations', x.station.id, cat)?.posee).map((x) => 'station/' + x.station.id), 'station/libre']);
});
