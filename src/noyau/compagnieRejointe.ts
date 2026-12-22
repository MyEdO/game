/**
 * LA COMPAGNIE REJOINTE (MyEdO/game#7024, sur MyEdO/game#7018 et MyEdO/game#7015) : à l'écran du lieu, le groupe part avec
 * une compagnie au même lieu, chacun de ses héros vivants détaché auprès d'elle à la place qu'elle lui offre
 * (`placesOffertes`), et la quitte de même, chacun rappelé (`candidatsOfferts`) puis engagé au groupe. La partie suit alors
 * la compagnie qui les emploie (`employeurDuGroupe`).
 */
import type { RaisonDuRefus } from '../engine/journal';
import { compagnieParId, employeurDuGroupe, herosDuGroupeEmployes } from './compagnies';
import { candidatsOfferts, placesOffertes, type CandidatOffert } from './creation/engagement';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { engagerLeHeros, patchDeLaMiseEnReserve, refusDeMettreEnReserve, transfererLeReserviste } from './partyFlow';

/** Ce que joue le groupe à une compagnie de son lieu : partir avec elle, ou la quitter, et pourquoi il ne le peut pas. */
export interface GesteAupresDUneCompagnie { compagnie: IdDeCompagnie; axe: 'rejoindre' | 'quitter'; refus: RaisonDuRefus | null }

/** Les places de `offres` que chaque compagnie `id` offre aux héros `ids`, et le premier de leurs refus. */
const premierRefus = (offres: readonly CandidatOffert[], ids: readonly string[]): RaisonDuRefus | null =>
  offres.find((o) => o.refus && ids.includes(o.id))?.refus ?? null;

/** Ce que le groupe de `s` joue aux compagnies de son lieu : quitter celle qui l'emploie ; sinon rejoindre chacune de
 *  celles qui offrent une place à ses héros, qui y vont tous. Rien dans un jeu sans réserve (`tientUneReserve`). PUR. */
export function gestesAupresDesCompagnies(s: Jeu): GesteAupresDUneCompagnie[] {
  if (!s.tientUneReserve) return [];
  const employeur = employeurDuGroupe(s);
  if (employeur) {
    const ids = herosDuGroupeEmployes(s, employeur.id).map((h) => h.id);
    const rappels = candidatsOfferts(s).filter((o) => ids.includes(o.id));
    return rappels.length ? [{ compagnie: employeur.id, axe: 'quitter', refus: premierRefus(rappels, ids) }] : [];
  }
  const ids = s.party.flatMap((h) => (h.dead ? [] : [h.id]));
  if (!ids.length) return [];
  const refus = ids.reduce<RaisonDuRefus | null>((r, id) => r ?? refusDeMettreEnReserve(s, id), null);
  const places = placesOffertes({ ...s, ...patchDeLaMiseEnReserve(s, ids) }).filter((o) => ids.includes(o.id));
  return [...new Set(places.map((o) => o.engagement.args[1]))].map((compagnie) => ({
    compagnie, axe: 'rejoindre', refus: refus ?? premierRefus(places.filter((o) => o.engagement.args[1] === compagnie), ids),
  }));
}

/** Le groupe part avec la compagnie `compagnie` : ses héros vivants passent à sa réserve, puis se détachent auprès d'elle. */
export function rejoindreLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const ids = get().party.flatMap((h) => (h.dead ? [] : [h.id]));
  set(patchDeLaMiseEnReserve(get(), ids));
  for (const id of ids) transfererLeReserviste(get, set, id, compagnie, false, { aGages: true });
}

/** Les héros du groupe quittent la compagnie `compagnie`, qui les employait, et se rengagent au groupe. */
export function quitterLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const ids = compagnieParId(get(), compagnie) ? herosDuGroupeEmployes(get(), compagnie).map((h) => h.id) : [];
  for (const id of ids) {
    transfererLeReserviste(get, set, id, get().compagnieDuGroupe, false);
    engagerLeHeros(get, set, id);
  }
}
