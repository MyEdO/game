/** Les secours d'un groupe à terre (`releverLeGroupe`) : ce que ses morts portaient d'utile et leur bourse passent à ses vivants, et ses
 *  gains ne vont plus aux morts (`partsDuGain`). MyEdO/game#7967 */
import { expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { BANDAGES } from '../engine/healing';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { partsDuGain } from './bourseFlow';
import { engage } from './creation/engagement.testkit';
import { CATALOGUE, ouvrirLeBancDuPlan } from './delegationDuPlan.testkit';
import type { EtatDeJeu } from './etat';
import { ecrireActeur } from './monde/combatants';
import { secoursDu } from './secours';
import { REGLAGE } from './tourDeCampagne.testkit';

it('le mort laisse ses bandages et sa bourse aux siens, et n’a plus de part à un gain', () => {
  const { banc, heros } = ouvrirLeBancDuPlan(0, false, false, CATALOGUE);
  const { getState: g, setState } = banc;
  setState({ tailleDuGroupe: 2, reglageDuTour: { ...REGLAGE, secours: { lieux: [], ailleurs: { kind: 'sequence', etapes: [] } } } as EtatDeJeu['reglageDuTour'] } as never);
  g().recruterLeHeros(engage('a2'));
  const bandages = garanti(itemFromTrappingById(BANDAGES, idsDeTest, undefined, undefined, CATALOGUE), BANDAGES, 'objet');
  const bourse = (brass: number) => ({ gold: 0, silver: 0, brass });
  setState((s) => ecrireActeur(s, ['a1', 'a2'], (h) => ({ ...withBourseMoney({ ...h, items: [] }, bourse(0), idsDeTest), wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] }) as never));
  setState((s) => ecrireActeur(s, ['a2'], (h) => { const riche = withBourseMoney(h, bourse(9), idsDeTest); return { ...riche, dead: true, items: [...riche.items ?? [], { ...bandages, uid: 'b' }] }; }));
  expect(partsDuGain(g(), bourse(10))).toEqual({ a1: expect.objectContaining({}) });
  g().releverLeGroupe();
  expect(['a1', 'a2'].map((id) => [toBrass(bourseOf(heros(id))), (heros(id).items ?? []).some((i) => i.uid === 'b')])).toEqual([[9, true], [0, false]]);
});

it('un mourant choisit son Destin avant qu’on vienne', () => {
  const { banc: { getState: g, setState } } = ouvrirLeBancDuPlan(0, false, false, CATALOGUE);
  const venir = { lieux: [], ailleurs: { kind: 'sequence', etapes: [] } };
  setState({ reglageDuTour: { ...REGLAGE, secours: venir } as EtatDeJeu['reglageDuTour'], party: g().party.slice(0, 1).map((h) => ({ ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] })) } as never);
  expect(secoursDu(g())).toEqual(venir.ailleurs);
  setState((s) => ({ party: s.party.map((h) => ({ ...h, mortEnSuspens: { cause: { genre: 'effet' }, auteur: null } })) }) as never);
  expect(secoursDu(g())).toBeNull();
});
