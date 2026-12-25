/**
 * LA COMPAGNIE REJOINTE (MyEdO/game#7024, sur MyEdO/game#7018 et MyEdO/game#7015) : à l'écran du lieu, le groupe part avec
 * une compagnie au même lieu, chacun de ses héros vivants détaché auprès d'elle à la place qu'elle lui offre
 * (`placesOffertes`), et la quitte de même, chacun rappelé (`candidatsOfferts`) puis engagé au groupe. La partie suit alors
 * la compagnie qui les emploie (`employeurDuGroupe`). Il y part aussi en répondant à l'affiche d'une compagnie qui cherche
 * qui tiendrait un poste de sa route (`affichesLues`, MyEdO/game#5602).
 */
import type { RaisonDuRefus } from '../engine/journal';
import { catalogueDu } from '../engine/catalogueDu';
import { travelActivitySpec } from '../engine/activities';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { maxBy } from '../engine/pick';
import { compagnieParId, employeurDuGroupe, herosDuGroupeEmployes, refusAutreLieu } from './compagnies';
import { candidatsOfferts, placesOffertes, type CandidatOffert } from './creation/engagement';
import type { IdDAffiche, IdDeCompagnie, IdDeHeros } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { retirerLAffiche, type AfficheDeRecrutement } from './recrutement';
import { engagerLeHeros, patchDeLaMiseEnReserve, refusDeMettreEnReserve, transfererLeReserviste } from './partyFlow';

/** Ce que joue le groupe à une compagnie de son lieu : partir avec elle, ou la quitter, et pourquoi il ne le peut pas. */
export interface GesteAupresDUneCompagnie { compagnie: IdDeCompagnie; axe: 'rejoindre' | 'quitter'; refus: RaisonDuRefus | null }

/** Les places de `offres` que chaque compagnie `id` offre aux héros `ids`, et le premier de leurs refus. */
const premierRefus = (offres: readonly CandidatOffert[], ids: readonly string[]): RaisonDuRefus | null =>
  offres.find((o) => o.refus && ids.includes(o.id))?.refus ?? null;

/** La compagnie `id` ne quitte-t-elle jamais son lieu : son profil n'y a d'autre but que de le défendre. PUR. */
function tientSaPlace(s: Jeu, id: IdDeCompagnie): boolean {
  const pilotage = compagnieParId(s, id)?.pilotage;
  const buts = Object.entries((pilotage && s.profilsDeCompagnie[pilotage.profil]?.ordres?.buts) ?? {}).filter(([, poids]) => (poids ?? 0) > 0);
  return buts.length > 0 && buts.every(([but]) => but === 'defendre');
}

/** Ce que le groupe de `s` joue aux compagnies de son lieu : quitter celle qui l'emploie ; sinon rejoindre chacune de
 *  celles qui offrent une place à ses héros, qui y vont tous, hors de celle qui garde son lieu (`tientSaPlace`). Rien dans un jeu sans réserve (`tientUneReserve`). PUR. */
export function gestesAupresDesCompagnies(s: Jeu): GesteAupresDUneCompagnie[] {
  if (!s.tientUneReserve) return [];
  const employeur = employeurDuGroupe(s);
  if (employeur) {
    const ids = herosDuGroupeEmployes(s, employeur.id).map((h) => h.id);
    return [{ compagnie: employeur.id, axe: 'quitter', refus: refusAutreLieu(s, s.compagnieDuGroupe, employeur.id) ?? premierRefus(candidatsOfferts(s), ids) }];
  }
  const ids = s.party.flatMap((h) => (h.dead ? [] : [h.id]));
  if (!ids.length) return [];
  const refus = ids.reduce<RaisonDuRefus | null>((r, id) => r ?? refusDeMettreEnReserve(s, id), null);
  const places = placesOffertes({ ...s, ...patchDeLaMiseEnReserve(s, ids) }).filter((o) => ids.includes(o.id));
  return [...new Set(places.map((o) => o.engagement.args[1]))].filter((compagnie) => !tientSaPlace(s, compagnie)).map((compagnie) => ({
    compagnie, axe: 'rejoindre', refus: refus ?? premierRefus(places.filter((o) => o.engagement.args[1] === compagnie), ids),
  }));
}

/** Une affiche que le groupe lit au lieu où il se tient, son id (`<compagnie>/<poste>`), celui de ses héros qui tiendrait le
 *  poste, et pourquoi le groupe n'y répond pas. */
export interface AfficheLue extends AfficheDeRecrutement { id: IdDAffiche; titulaire: IdDeHeros | undefined; refus: RaisonDuRefus | null }

/** Les affiches des autres compagnies au lieu du groupe, que ses héros vivants liraient pour partir avec elles
 *  (`gestesAupresDesCompagnies`) : le refus d'y répondre est celui de les rejoindre, puis celui d'un groupe où personne ne
 *  tient le poste. Rien pour un groupe qu'une compagnie emploie. PUR. EDO 01 l.204-218 ; MyEdO/game#5602 */
export function affichesLues(s: Jeu & Partial<CatalogueDeLaPartie>): AfficheLue[] {
  if (!s.tientUneReserve || employeurDuGroupe(s)) return [];
  const ici = compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu;
  const affiches = s.affiches.filter((a) => a.lieu === ici && a.compagnie !== s.compagnieDuGroupe);
  if (!affiches.length) return [];
  const cat = catalogueDu(s);
  const gestes = gestesAupresDesCompagnies(s);
  return affiches.flatMap((a): AfficheLue[] => {
    const geste = gestes.find((g) => g.compagnie === a.compagnie);
    const ailleurs = refusAutreLieu(s, a.compagnie, s.compagnieDuGroupe);
    if (!geste && !ailleurs) return [];
    const def = garanti(entreeDe('activities', a.poste, cat), a.poste, 'Activité du poste');
    const titulaire = maxBy(s.party.flatMap((h) => {
      const spec = h.dead ? null : travelActivitySpec(h, def, {}, cat);
      return spec && !spec.refus ? [{ id: h.id, cible: spec.target ?? 0 }] : [];
    }), (h) => h.cible)?.item.id;
    return [{ ...a, id: `${a.compagnie}/${a.poste}`, titulaire, refus: ailleurs ?? geste?.refus ?? (titulaire === undefined ? { motif: 'personneAuPoste' } : null) }];
  });
}

/** Le groupe répond à l'affiche `id` : il part avec sa compagnie (`rejoindreLaCompagnie`), celui qui tient le poste aux gages
 *  qu'elle annonce, et l'affiche tombe. */
export function repondreALAffiche(get: Get, set: Set, id: IdDAffiche): void {
  const affiche = garanti(affichesLues(get()).find((a) => a.id === id), id, 'affiche lue');
  rejoindreLaCompagnie(get, set, affiche.compagnie, affiche);
  retirerLAffiche(set, affiche);
}

/** Le groupe part avec la compagnie `compagnie` : ses héros vivants passent à sa réserve, puis se détachent auprès d'elle, le
 *  `titulaire` d'une affiche aux `gages` qu'elle annonce. */
export function rejoindreLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie, affiche?: Pick<AfficheLue, 'titulaire' | 'gages'>): void {
  const ids = get().party.flatMap((h) => (h.dead ? [] : [h.id]));
  set(patchDeLaMiseEnReserve(get(), ids));
  for (const id of ids) transfererLeReserviste(get, set, id, compagnie, false, { aGages: true, ...(affiche && id === affiche.titulaire && { promis: affiche.gages }) });
}

/** Les héros du groupe quittent la compagnie `compagnie`, qui les employait, et se rengagent au groupe. */
export function quitterLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const ids = compagnieParId(get(), compagnie) ? herosDuGroupeEmployes(get(), compagnie).map((h) => h.id) : [];
  for (const id of ids) {
    transfererLeReserviste(get, set, id, get().compagnieDuGroupe, false);
    engagerLeHeros(get, set, id);
  }
}
