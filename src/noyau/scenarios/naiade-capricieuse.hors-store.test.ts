/** Scénario `naiade-capricieuse` : l'humeur de la naïade se tire avant chacun des trois Tests, et change leur DR. MSRC 52 l.19-29 */
import { expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/naiade-capricieuse';
import { lancerLeScenario } from '../lancementDeScenario';

/** La réplique `choix` jouée, chaque humeur au d10 `humeur` : le genre des étapes de Test et les DR que l'humeur y pose. */
function parler(choix: string, humeur: number) {
  const cat = catalogueDuBanc();
  const { getState: s, setState } = ouvrirLeBanc({ catalogue: cat });
  lancerLeScenario(s, setState, lancementDuScenario(scenario, idsDeTest, cat));
  draineCascade(s);
  let etapes: ReturnType<typeof draineEtapes> = [];
  lesDesA(humeur, 20, () => {
    s().jouerAction('naiade', 'parler');
    s().fenetreChoisir('dialogue', 'reponse', choix);
    etapes = draineEtapes(s, 20);
  });
  expect(s().dialogue).toBeNull();
  const tests = etapes.filter((e) => e.target != null || e.participants);
  return tests.map((e) => [e.kind, (e.participants ?? [e]).map((r) => r.modsDR?.map((l) => l.dr) ?? [])]);
}

it.each([['flatter', 'testDeScene', 1], ['saluer', 'testDeChacun', 2], ['ceder', 'testOppose', 1]] as const)('« %s » : l’humeur entre dans le jet', (choix, kind, testeurs) => {
  const rangees = (dr: number[]) => [[kind, Array.from({ length: testeurs }, () => dr)]];
  expect([parler(choix, 1), parler(choix, 5), parler(choix, 10)]).toEqual([rangees([-2]), rangees([]), rangees([2])]);
});
