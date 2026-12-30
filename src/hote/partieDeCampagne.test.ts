import { expect, it } from 'vitest';
import { rencontresDuTour } from './partieDeCampagne';
import type { TourJoue } from './tour';

it('les rencontres d’un tour se disent dans l’ordre où il les révèle, jouées avec leur combat, résumées sans (MyEdO/game#5982)', () => {
  const nomme = (id: string) => ({ id, nom: id.toUpperCase() });
  const revelee = (ou: object, ...camps: string[][]) => ({ sorte: 'tour', fait: { genre: 'rencontre', numero: 1, ...ou, camps: camps.map((camp) => camp.map(nomme)) } });
  const combat = { issue: 'victoire' };
  const tour = {
    rencontres: [{ route: 'a-b', camps: [['guilde'], ['ligue']], combat }],
    journal: [
      revelee({ lieu: nomme('bourg'), minute: 0 }, ['guilde', 'bande', 'garde'], ['ligue']),
      { sorte: 'tour', fait: { genre: 'issue', numero: 1, lieu: nomme('bourg'), vainqueurs: null, origine: 0 } },
      revelee({ route: [nomme('a'), nomme('b')], idDeRoute: 'a-b', minute: 60 }, ['guilde'], ['ligue']),
    ],
  } as unknown as TourJoue;
  expect(rencontresDuTour(tour)).toEqual([
    { ou: { lieu: 'bourg' }, nom: 'BOURG', camps: 'GUILDE, BANDE et GARDE contre LIGUE', combat: null },
    { ou: { entre: ['a', 'b'], route: 'a-b' }, nom: 'A – B', camps: 'GUILDE contre LIGUE', combat },
  ]);
});
