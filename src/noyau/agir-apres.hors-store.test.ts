/** La Chance du début du Round choisit le moment d'agir, pas seulement le premier. LDB 17 l.25 ; LDB 62 l.298 ; MyEdO/game#1332 */
import { expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { actAfterIds, actFirstIds } from './turnEconomy';
import { porteurEnVue } from './visionDuGroupe';

function alaPause() {
  const banc = ouvrirLeBanc({ graine: 777 });
  const [a, b] = ['A', 'B'].map((label, i) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: i + 1 }), fortune: 1 }));
  banc.setState({ party: [a, b] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  const s = banc.getState;
  return { banc, a, s, ordre: () => s().battle!.order, chance: (id: string) => s().battle!.combatants.find((c) => c.id === id)!.fortune };
}

it('le héros qui a payé choisit après qui il agit, autant de fois qu’il veut, pour un seul point', () => {
  const { a, s, ordre, chance } = alaPause();
  expect(actAfterIds(s()), 'nul n’a encore payé').toEqual([]);
  s().fenetreChoisir('debutDuRound', 'promouvoir', a.id);
  const autres = ordre().slice(1);
  expect([ordre()[0], chance(a.id), actAfterIds(s())]).toEqual([a.id, 0, autres]);
  s().fenetreChoisir('debutDuRound', 'agirApres', autres[0]!);
  expect(ordre().slice(0, 2)).toEqual([autres[0], a.id]);
  s().fenetreChoisir('debutDuRound', 'agirApres', autres.slice(-1)[0]);
  expect(ordre()).toEqual([...autres, a.id]);
  expect(actFirstIds(s()), 'il revient en tête sans payer de nouveau').toContain(a.id);
  s().fenetreChoisir('debutDuRound', 'promouvoir', a.id);
  expect([ordre()[0], chance(a.id)]).toEqual([a.id, 0]);
});

it('nul n’agit après un combattant que le groupe ne voit pas', () => {
  const { banc, a, s, ordre } = alaPause();
  s().fenetreChoisir('debutDuRound', 'promouvoir', a.id);
  const cache = s().battle!.combatants.find((c) => c.camp === 'ennemis')!;
  expect(actAfterIds(s())).toContain(cache.id);
  banc.setState({ battle: { ...s().battle!, combatants: s().battle!.combatants.map((c) => (c.id === cache.id ? { ...c, pos: { x: 500, y: 500 } } : c)) } });
  expect(actAfterIds(s())).toEqual(ordre().filter((id) => id !== a.id && id !== cache.id && porteurEnVue(s(), id)));
  expect(actAfterIds(s())).not.toContain(cache.id);
});
