/** L'artillerie de conception d'un navire, au placement et à la bordée. HEPG 11 l.52-76 ; HEPG 13 l.13-17 ; TOS 23 l.9-17 */
import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { FireArc } from '../engine/types';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { avanceEtapeCascade } from './cascade.testkit';

const cat = catalogueAvec({ 'vehicles.json': [{ ...entreeDe('vehicles', 'cogue', catalogueDuProcessus())!, id: idDeFixture('vehicle', 'cogue-de-fixture'), postes: [{ engin: { id: 'canon-moyen' }, side: 'poupe', count: 2, munitions: { 'boulet-et-poudre': 3 } }] }] }, catalogueDuProcessus().composition);
const navire = (vehicule: string, opts?: Parameters<typeof spawnEnemy>[4]) => spawnEnemy({ vehicule }, 'nav', { x: 5, y: 5 }, sourceDeLaGraine, opts, cat);
const bords = (vehicule: string) => {
  const compte: Partial<Record<FireArc, number>> = {};
  for (const p of navire(vehicule).postes ?? []) compte[p.side!] = (compte[p.side!] ?? 0) + 1;
  return compte;
};

it.each([
  ['navire-dragon', { proue: 2, babord: 2, tribord: 2 }], ['navire-aigle', { babord: 3, tribord: 3 }], ['navire-epervier', { proue: 2 }], ['navire-faucon', { proue: 1 }],
  ['albatros', { proue: 1, babord: 2, tribord: 2 }], ['aigle-royal', { babord: 1, tribord: 1 }],
  ['navire-corbeau', { babord: 6, tribord: 6 }], ['barque-tempete', { babord: 9, tribord: 9 }], ['soute-epave', { proue: 1, poupe: 1 }],
  ['faucon-sanglant', { proue: 2 }], ['cogue-de-fixture', { poupe: 2 }], ['cogue', {}],
])('%s se pose avec ses pièces de série', (vehicule, attendu) => expect(bords(vehicule)).toEqual(attendu));

it('l’entité qui écrit ses postes garde les siens, même aucun', () => {
  expect(navire('navire-aigle', { postes: [] }).postes).toEqual([]);
  expect(navire('navire-aigle', { postes: [{ engin: { id: 'canon-moyen' }, side: 'proue' }] }).postes!.map((p) => p.item.trappingId)).toEqual(['canon-moyen']);
});

it.each([['navire-aigle', 'E', 3], ['cogue-de-fixture', 'O', 2]] as const)('la bordée du %s tire ses pièces de série', (vehicule, cap, tirees) => {
  const banc = ouvrirLeBanc({ catalogue: cat });
  seedBattleRng(7);
  const servir = [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir' as const, advances: 40 }, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir' as const, advances: 40 }];
  const marins = ['m1', 'm2'].map((id) => combattantDeTest({ id, label: id, camp: 'groupe', wounds: blessuresDeBase(12), skills: servir, pos: { x: 5, y: 5 } }));
  const nous = { ...navire(vehicule, { crewIds: ['m1', 'm2'] }), camp: 'groupe' as const };
  const eux = { ...spawnEnemy({ vehicule: 'knarr' }, 'cible', { x: vehicule === 'navire-aigle' ? 5 : 9, y: vehicule === 'navire-aigle' ? 9 : 5 }, sourceDeLaGraine, undefined, cat) };
  banc.setState({ battle: { combatants: [nous, ...marins, eux], order: ['nav'], turn: 0, round: 1, acted: false, log: [] } as never, party: marins, facing: { nav: cap }, scene: { ...testScene(), metresPerTile: 10 } });
  const munitions = () => nous.postes!.map((p) => p.ammo![0].qty!);
  const avant = munitions();
  banc.getState().ouvrirLaBordee('nav', 'cible');
  avanceEtapeCascade(banc.getState);
  expect(munitions().filter((n, i) => n === avant[i] - 1)).toHaveLength(tirees);
  expect(munitions().filter((n, i) => n === avant[i])).toHaveLength(avant.length - tirees);
});
