import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import type { IdDeCompagnie } from '../designations';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { compagnieParId, menaceDe } from '../compagnies';
import { placeById } from '../worldMap';
import { garanti } from '../../lib/garanti';
import { sansLeSite } from '../sites';
import { rencontreAuxDesDuMonde, type PartageDeLIssue } from './rencontre';
import type { RencontreDuTour } from './etat';
import { aUnMembreDebout } from './presence';
import { avecLeTour } from './journal';

/** La visite de la compagnie `id` se joue-t-elle hors scène (`resumerLaRencontre`) : celle du groupe quand l'IA la mène
 *  (`Compagnie.pilotage`), toute autre sans siège qui la tient (`rencontreAuxDesDuMonde`). PUR. MyEdO/game#5274 */
export const visiteAuxDesDuMonde = (s: Jeu, id: IdDeCompagnie): boolean =>
  (id === s.compagnieDuGroupe ? !!compagnieParId(s, id)?.pilotage : rencontreAuxDesDuMonde(s, [id]));

/** Le lieu `lieu` porte-t-il un site que le réglage ouvre à la bataille (`ReglageDuTour.fouille`). PUR. MyEdO/game#5274 */
export const seFouilleALaBataille = (s: Jeu, lieu: IdDeLieu): boolean =>
  !!s.reglageDuTour!.fouille && placeById(garanti(s.worldMap, lieu, 'carte du tour'), lieu)?.site !== undefined;

/** Les compagnies que l'issue de la rencontre `r`, de camps vainqueurs `partage` (`null` : une impasse), laisse fouiller sous le réglage `fouille` (`ReglageDuTour`), sur
 *  un lieu à site, le vainqueur d'abord : la première de chaque camp, hors des menaces (`menaceDe`), à membre debout (`aUnMembreDebout`) à cette issue ;
 *  `undefined` : elle n'ouvre aucun site. PUR. MyEdO/game#5215 */
export function fouillesDeLIssue(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>, partage: PartageDeLIssue | null): IdDeCompagnie[] | undefined {
  if (!('lieu' in r) || !seFouilleALaBataille(s, r.lieu.lieu)) return undefined;
  const camps = partage ? [...partage.gagnants, ...partage.battus].map((rang) => r.camps[rang]) : r.camps;
  return [...camps, ...r.vaincus ?? []].flatMap((camp) => camp.find((id) => !menaceDe(s, compagnieParId(s, id)) && aUnMembreDebout(s, id)) ?? []);
}

/** Ouvre les fouilles `fouilles` (`fouillesDeLIssue`) d'une rencontre au lieu `ou`, d'issue au rang `fait` : la visite
 *  passée du lieu effacée (`sitesVisites`), chacune a la sienne, tenue par un siège ou non, jouée d'office avant les affaires
 *  suivantes (`resumerLaRencontre`). MyEdO/game#5274 ; MyEdO/game#5215 ; MyEdO/game#7875 */
export function ouvrirLaFouille(get: Get, set: Set, ou: RefDeLieu, fouilles: readonly IdDeCompagnie[], fait: number): void {
  const s = get();
  set({ sitesVisites: sansLeSite(ou.lieu, s.sitesVisites) });
  avecLeTour(set, (tour) => ({ ...tour, rencontres: [...fouilles.map((visite) => ({ visite, lieu: ou, minute: s.gameTime, fait })), ...tour.rencontres] }));
}

/** La visite `r` suit-elle une bataille de lieu, ou un croisement (`ouvrirLaFouille`) : son fait est l'une ou l'autre. PUR. */
export const suitUneBataille = (s: Jeu, r: Extract<RencontreDuTour, { visite: unknown }>): boolean =>
  s.faitsDuTour.some(({ rang, fait }) => rang === r.fait && (fait.genre === 'issue' || fait.genre === 'croisement'));
