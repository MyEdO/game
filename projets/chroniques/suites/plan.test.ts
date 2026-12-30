/** La carte du monde de la partie chroniques : la page des pions (`Projection.monde`) et l'élément `carte/plan` (`planDeLaCarte`) tiennent la même composition, chaque lieu à sa position ; ses noms posés sans
 *  chevauchement à chaque niveau de zoom, les villes et la capitale en cartouche. MyEdO/game#5628, MyEdO/game#5651,
 *  MyEdO/game#5652 */
import { afterAll, describe, expect, it } from 'vitest';
import { planDeLaCarte } from '../../../src/hote/ecran/carte';
import { marqueAuNiveau } from '../../../src/hote/formesDeLaProjection';
import { fautesDuPlan } from '../../../src/noyau/carteEnVue.testkit';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie, projeterLaPartie } from '../partie';

const o = ouvrirAuDepartRetenu(partie)(1);
afterAll(() => o.partie.fermer());

describe('la carte du monde de chroniques, de la page au pont', () => {
  it('chaque lieu du plan des pions est un point du plan du pont : même id, même position, même rang de cartouche, même symbole à son échelle au premier niveau (#5728)', () => {
    const monde = projeterLaPartie(o).monde!;
    const plan = planDeLaCarte('carte/plan', monde);
    expect(plan.symbole).toBe(monde.symbole);
    expect(plan.points.map(({ id, x, y, symbole, auNiveau, bandeau }) => ({ id, x, y, marque: symbole && { symbole, echelle: auNiveau![0].echelle }, bandeau })))
      .toEqual(monde.lieux.map((l) => ({ id: l.id, x: l.x, y: l.y, marque: marqueAuNiveau(monde, l, 0) ?? undefined, bandeau: l.bandeau })));
    expect(plan.points.find((pt) => pt.id === 'altdorf')).toMatchObject({ symbole: 'lieu/capitale/1', bandeau: 'capitale' });
  });

  it('à chaque niveau de zoom, aucun nom ni ruban ne coupe un autre nom, un autre ruban ni un symbole, chaque nom en cartouche tient dans son ruban, tout reste dans le cadre et l’emprise ; au plus fort, chaque lieu est nommé', () => {
    const monde = projeterLaPartie(o).monde!;
    expect(fautesDuPlan(monde)).toEqual([]);
    const nommes = monde.niveaux.map((_, n) => monde.lieux.filter((l) => l.apparition !== null && l.apparition <= n).length);
    expect(nommes.every((nb, n) => n === 0 || nb >= nommes[n - 1]!), `lieux nommés par niveau : ${nommes.join(', ')}`).toBe(true);
    expect(nommes[nommes.length - 1]).toBe(monde.lieux.length);
  });
});
