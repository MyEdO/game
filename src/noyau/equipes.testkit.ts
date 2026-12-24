/** Le banc des équipes d'un repaire (MyEdO/game#7728) : le tour de campagne d'un jeu ouvert au lieu du groupe, un tour
 *  joué jusqu'au suivant, et les équipes en campagne. */
import { expect } from 'vitest';
import type { Banc } from './banc.testkit';
import { draineCascade, poseSansEffet } from './cascade.testkit';
import { premierTour, type ReglageDuTour } from './tourDeCampagne';

/** Ouvre le tour de campagne sous `reglage`, ses levées de faction ôtées et ses rencontres résumées. */
export function ouvrirLeTour(banc: Banc, reglage: ReglageDuTour): void {
  banc.setState((s) => ({ reglageDuTour: { ...reglage, levees: {}, rencontres: 'resumees' }, tourDeCampagne: premierTour(s.gameTime, 7728), lieuOuvert: true }));
}

/** Joue le tour, ses dés posés sans effet, jusqu'au suivant. */
export function passerLeTour(banc: Banc): void {
  const { numero } = banc.getState().tourDeCampagne!;
  banc.actions.resoudreLeTour();
  draineCascade(banc.getState, 100, poseSansEffet);
  expect([banc.getState().tourDeCampagne!.numero, banc.getState().refus]).toEqual([numero + 1, null]);
}

/** Les équipes en campagne : la faction, les hommes vivants et le lieu de chacune. */
export const equipesEnCampagne = (banc: Banc) => banc.getState().compagnies.filter((c) => c.pilotage?.equipe)
  .map((c) => [c.faction, c.reserve.filter((m) => !m.heros.dead).length, c.position?.lieu]);

/** Les délits et les embuscades des tours joués. */
export const mefaits = (banc: Banc) => banc.getState().faitsDuTour.map(({ fait }) => fait.genre).filter((genre) => genre === 'delit' || genre === 'embuscade');
