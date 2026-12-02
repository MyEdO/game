/** La carte du monde de la partie chroniques : la page des pions (`Projection.monde`) et l'élément `carte/plan` que le
 *  pont Godot reçoit (`planDeLaCarte`) tiennent la même composition, chaque lieu à sa position. MyEdO/game#5628 */
import { afterAll, describe, expect, it } from 'vitest';
import { planDeLaCarte } from '../../../src/hote/ecran';
import { ouvrir, projeterLaPartie } from '../partie';

const o = ouvrir(1);
afterAll(() => o.partie.fermer());

describe('la carte du monde de chroniques, de la page au pont', () => {
  it('chaque lieu du plan des pions est un point du plan du pont : même id, même position, même symbole, même bandeau', () => {
    const monde = projeterLaPartie(o).monde!.plan;
    const plan = planDeLaCarte('carte/plan', monde, () => []);
    expect(plan.symbole).toBe(monde.symbole);
    expect(plan.points.map(({ id, x, y, symbole, bandeau }) => ({ id, x, y, symbole, bandeau })))
      .toEqual(monde.lieux.map(({ id, x, y, symbole, bandeau }) => ({ id, x, y, symbole, bandeau })));
    expect(plan.points.find((pt) => pt.id === 'altdorf')).toMatchObject({ symbole: 'lieu/capitale/1', bandeau: true });
  });
});
