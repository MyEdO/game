/** Scénario « Voyage en Sylvanie » : chaque trajet tire la table de son lieu, le coffre donne ses Masques et les quatre
 *  pièges leur Test. SYL 09 l.51-55, l.130 ; SYL 10 l.25 ; SYL 11 l.29 ; Salzenmund 24 l.23-29 ; Salzenmund 67 l.87-91 */
import { beforeEach, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/sylvanie';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { runFlow } from '../combatEffects';
import { lancerLeScenario } from '../lancementDeScenario';
import { tableDuJourDuProfil } from '../rencontresDeVoyage';

let banc: Banc;
const get = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc();
  lancerLeScenario(get, banc.setState, lancementDuScenario(scenario, idsDeTest, get().catalogue));
  draineCascade(get);
});

/** L'usage du décor `id` par le premier héros. */
const user = (id: string) => {
  const { usable } = garanti(get().scene!.entities.find((e) => e.id === id), id, 'décor');
  runFlow(get, banc.setState, garanti(usable?.actions?.[0]?.flow, id, 'usage'), undefined, { heroId: get().party[0].id });
};

it.each([
  ['r-route', 'rencontres-de-route-de-sylvanie', 1],
  ['r-fleuve', 'rencontres-de-riviere-de-sylvanie', 1],
  ['r-foret', 'rencontres-des-forets-de-sylvanie', 2],
  ['r-marais', 'rencontres-des-marais-de-sylvanie', 2],
])('le trajet %s tire la table %s, %i fois par jour', (route, table, tirages) => {
  const r = garanti(get().worldMap!.routes.find((x) => x.id === route), route, 'trajet');
  expect(tableDuJourDuProfil(get().worldMap, r, get().catalogue)).toMatchObject({ table: { id: table }, tirages });
});

it('le coffre donne un Masque enchanté tiré au sort', () => {
  const avant = get().party[0].items!.length;
  user('coffre-aux-masques');
  draineEtapes(get);
  expect(get().party[0].items!.slice(avant).map((i) => i.trappingId)).toEqual([expect.stringMatching(/^masque-de-/)]);
});

it.each([1, 2, 3, 4])('le piège %i s’ouvre sur la Perception de qui le déclenche', (n) => {
  user(`piege-${n}`);
  expect(get().pendingCascade?.participants[0]).toMatchObject({ actorId: get().party[0].id });
});
