/** LES FIGURANTS (MyEdO/game#7801) : ce qu'une page montre d'une troupe, et qui est chacun. */
import { expect, it } from 'vitest';
import { catalogueDu } from '../noyau';
import { figurant, figurantDId, foule } from './figurants';

it('une troupe se montre entière quand elle est petite, puis à un de plus par dizaine, jamais au-delà de six', () => {
  expect([0, 1, 3, 4, 10, 25, 500].map((n) => foule('soldat', n).length)).toEqual([0, 1, 3, 3, 4, 5, 6]);
});

it('un id rend toujours la même personne, deux rangs en rendent deux ; un homme sur deux va tête nue', () => {
  const cat = catalogueDu({}), [un, deux] = foule('sergent', 2).map((id) => figurantDId(id, cat)!);
  expect(figurantDId(un.id, cat)).toEqual(un);
  expect(un.id).not.toBe(deux.id);
  const casque = (c: typeof un) => c.items!.some((i) => i.equipped && i.locs?.length === 1 && i.locs[0] === 'tete');
  expect([casque(un), casque(deux)]).toEqual([true, false]);
  expect(figurantDId(figurant('carriere', 'marchand'), cat)?.career).toBe('marchand');
  expect(figurantDId('mira', cat)).toBeUndefined();
});
