/** Le banc des équipes d'un repaire (MyEdO/game#7728) : le tour de campagne d'un jeu ouvert au lieu du groupe, un tour
 *  joué jusqu'au suivant, et les équipes en campagne. */
import { expect } from 'vitest';
import type { Banc } from './banc.testkit';
import type { IdDeLieu } from '../lib/idDeLieu';
import { avecLaPosition } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { draineCascade, poseSansEffet } from './cascade.testkit';
import { premierTour } from './tourDeCampagne/reglage';
import { type ReglageDuTour } from './tourDeCampagne/etat';

/** Ouvre le tour de campagne sous `reglage`, ses levées de faction ôtées et ses rencontres résumées. */
export function ouvrirLeTour(banc: Banc, reglage: ReglageDuTour): void {
  banc.setState((s) => ({ reglageDuTour: { ...reglage, levees: {}, rencontres: 'resumees' }, tourDeCampagne: premierTour(s.gameTime, 7728), lieuOuvert: true }));
}

/** Draine la séquence ouverte de `banc` (`draineCascade`), puis ce que la suite du tour rouvre, jusqu'au repos. */
export function draineLeTourDuBanc(banc: Banc, max?: number, poser?: Parameters<typeof draineCascade>[2]): void {
  do {
    draineCascade(banc.getState, max, poser);
    banc.reprendreTout();
  } while (banc.getState().pendingCascade);
}

/** Joue le tour, ses dés posés sans effet, jusqu'au suivant. */
export function passerLeTour(banc: Banc): void {
  const { numero } = banc.getState().tourDeCampagne!;
  banc.actions.resoudreLeTour();
  draineLeTourDuBanc(banc, 100, poseSansEffet);
  expect([banc.getState().tourDeCampagne!.numero, banc.getState().refus]).toEqual([numero + 1, null]);
}

/** Pose au lieu `lieu` une compagnie de l'IA sous le profil `profil`, d'un seul homme ; rend son id. */
export function poserFace(banc: Banc, profil: string, lieu: IdDeLieu): string {
  banc.actions.creerLaCompagnie(profil, profil);
  const { compagnies } = banc.getState();
  const { id } = compagnies[compagnies.length - 1];
  banc.actions.recruterLeHeros(engage(`${profil}-1`), id);
  banc.setState((s) => avecLaPosition(s, { lieu }, id));
  return id;
}

/** Les équipes en campagne : la faction, les hommes vivants et le lieu de chacune. */
export const equipesEnCampagne = (banc: Banc) => banc.getState().compagnies.filter((c) => c.pilotage?.equipe)
  .map((c) => [c.faction, c.reserve.filter((m) => !m.heros.dead).length, c.position?.lieu]);

/** Les délits et les embuscades des tours joués. */
export const mefaits = (banc: Banc) => banc.getState().faitsDuTour.map(({ fait }) => fait.genre).filter((genre) => genre === 'delit' || genre === 'embuscade');
