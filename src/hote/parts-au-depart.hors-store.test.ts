/** Ce que chaque héros paie en partant, passage et péages, et la chance d'une rencontre, à l'écran du départ. MyEdO/game#3004, #261 */
import { beforeEach, describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { prendreLePassage } from '../noyau/billetFlow';
import { avecLaPosition } from '../noyau/compagnies';
import { payerLesPeages } from '../noyau/travelFlow';
import type { WorldMap } from '../noyau/worldMap';
import { preparatifsEnScene } from './preparatifsEnScene';
import { devisDeTrajet } from '../noyau/devisDeTrajet';

const [A, B] = [lieuDeTest('a'), lieuDeTest('b')];
const PEAGE = { id: 'barriere-de-fixture', type: 'reseau-routier', label: 'Barrière', kind: 'peage', espacementKmMin: 20, espacementKmMax: 30, tarifBrassMin: 1, tarifBrassMax: 3, source: { book: 'livre-de-base', page: 1 } };
const carte = (route: object): WorldMap => ({
  id: 'carte', label: 'Carte',
  places: [A, B].map((id, i) => ({ id, label: id, pos: { x: 20 * i, y: 50 }, scene: { id } })),
  routes: [{ id: 'r', a: { id: A }, b: { id: B }, km: 100, modes: ['pied'], ...route }],
} as unknown as WorldMap);

let banc: Banc;
const poser = (route: object = { peage: { id: PEAGE.id } }, heros = ['a', 'b']) => {
  banc.setState({
    party: heros.map((id) => withBourseMoney(combattantDeTest({ id, camp: 'groupe' }), fromBrass(100), idsDeTest)), worldMap: carte(route), gameTime: 8 * 60,
  });
  banc.setState(avecLaPosition(banc.getState(), { lieu: A }));
};
const bourses = () => banc.getState().party.map((h) => toBrass(bourseOf(h)));
const ecran = () => preparatifsEnScene(banc.getState())!;
const reglees = () => ecran().parts.map((p) => (p.type === 'curseur' ? [p.verbe, ...p.arguments, p.valeur, p.min, p.max] : null));

beforeEach(() => {
  banc = ouvrirLeBanc();
  const { regles, ...livre } = livreDe(banc.getState().catalogue);
  (banc.setState as (patch: object) => void)({ catalogue: composer({ ...livre, 'reseau-routier.json': [PEAGE] } as never, { regles: regles ?? {} }) });
  poser();
});

describe('Chacun paie le départ', () => {
  it('les péages dus en partant se règlent par héros, et la route les débite ainsi', () => {
    banc.getState().ouvrirLesPreparatifs('r', 'pied');
    const du = devisDeTrajet(banc.getState(), 'groupe', banc.getState().worldMap!.routes[0], A, 'pied').peages;
    expect(reglees()).toEqual(['a', 'b'].map((id) => ['reglerLaPart', 'passage', id, du / 2, 0, du]));
    banc.getState().reglerLaPart('passage', 'a', 2);
    expect(reglees().map((p) => p?.[3])).toEqual([2, du - 2]);
    banc.getState().fenetreValider('preparatifs');
    expect(bourses()).toEqual([98, 100 - (du - 2)]);
    expect(banc.getState().partsReglees).toBeNull();
  });

  it('les parts réglées couvrent les péages, puis le passage', () => {
    const { getState: get, setState: set } = banc;
    get().reglerLaPart('passage', 'a', 25);
    const passage = { cost: fromBrass(20) } as never;
    payerLesPeages(get, set, { peages: 10, passage });
    expect(bourses()).toEqual([90, 100]);
    prendreLePassage(get, set, 'groupe', 'diligence' as never, passage);
    expect(bourses()).toEqual([75, 95]);
    expect(get().partsReglees).toBeNull();
  });

  it('une route libre et un héros seul n’ont rien à répartir ; renoncer éteint le réglage', () => {
    poser({});
    banc.getState().ouvrirLesPreparatifs('r', 'pied');
    expect(ecran().parts).toEqual([]);
    poser(undefined, ['a']);
    banc.getState().ouvrirLesPreparatifs('r', 'pied');
    expect(ecran().parts).toEqual([]);
    poser();
    banc.getState().ouvrirLesPreparatifs('r', 'pied');
    banc.getState().reglerLaPart('passage', 'a', 2);
    banc.getState().fenetreFermer('preparatifs');
    expect(banc.getState().partsReglees).toBeNull();
  });
});

it.each([[{}, '1 chance sur 10 de rencontre par jour'], [{ perilDie: 0 }, undefined]])('l’écran dit la chance d’une rencontre en route : %j', (route, dit) => {
  poser(route);
  banc.getState().ouvrirLesPreparatifs('r', 'pied');
  expect(ecran().sous.find((x) => x.includes('rencontre'))).toBe(dit);
});
