/**
 * LA COMPAGNIE REJOINTE (MyEdO/game#7024, sur MyEdO/game#7018 et MyEdO/game#7015) : à l'écran du lieu, le groupe part avec
 * une compagnie au même lieu, chacun de ses héros vivants détaché auprès d'elle à la place qu'elle lui offre
 * (`placesOffertes`), et la quitte de même, chacun rappelé (`candidatsOfferts`) puis engagé au groupe. La partie suit alors
 * la compagnie qui les emploie (`employeurDuGroupe`). Il y part aussi en répondant à l'affiche d'une compagnie qui cherche
 * qui tiendrait un poste de sa route ou une place de ses rangs (`affichesLues`, MyEdO/game#5602), ou se dit prêt à partir et
 * attend qu'on le lui propose (`seDirePret`, MyEdO/game#7781).
 */
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { refusDeLaBande } from '../engine/factions';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { maxBy } from '../engine/pick';
import { cleDuPosteARecruter, litSesSignes, valeurAuPoste } from './besoinsDeCompagnie';
import {
  compagnieParId,
  effectifDeLaCompagnie,
  employeurDuGroupe,
  herosDuGroupeEmployes,
  avecLaCompagnie,
  refusAutreLieu,
} from './compagnies';
import { candidatsOfferts, placesOffertes, type CandidatOffert } from './creation/engagement';
import type { IdDAffiche, IdDeCompagnie, IdDeHeros } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { declinerLAffiche, lieuDeRecrutement, retirerLAffiche, type AfficheDeRecrutement } from './recrutement';
import { engagerLeHeros, patchDeLaMiseEnReserve, refusDeMettreEnReserve, transfererLeReserviste } from './compositionDuGroupe';
import { bandesDesJoueurs } from './sieges';

/** Ce que joue le groupe à une compagnie de son lieu : partir avec elle, ou la quitter, et pourquoi il ne le peut pas. */
export interface GesteAupresDUneCompagnie { compagnie: IdDeCompagnie; axe: 'rejoindre' | 'quitter'; refus: RaisonDuRefus | null }

/** Les places de `offres` que chaque compagnie `id` offre aux héros `ids`, et le premier de leurs refus. */
const premierRefus = (offres: readonly CandidatOffert[], ids: readonly string[]): RaisonDuRefus | null =>
  offres.find((o) => o.refus && ids.includes(o.id))?.refus ?? null;

/** Le refus de la faction de la compagnie `id` d'admettre ensemble les héros `heros` parmi ses membres (`refusDeLaBande`) ;
 *  `null` : elle les admet tous. MyEdO/game#5215 */
const refusDeLesAdmettre = (s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, heros: readonly Combatant[]): RaisonDuRefus | null =>
  refusDeLaBande(compagnieParId(s, id)?.faction, [...effectifDeLaCompagnie(s, id), ...heros], catalogueDu(s));

/** Le groupe de `s` part-il avec une autre compagnie : non au jeu qui l'exclut (`ReglageDuTour.sansLouage`), ni à la table où chaque joueur mène sa
 *  bande (`bandesDesJoueurs`), ni quand le tour lui rend la main où il arrive (`ReglageDuTour.rendLaMain`). PUR. MyEdO/game#5325 ; MyEdO/game#7875 ; MyEdO/game#7939 */
const seLoue = (s: Jeu): boolean => !s.reglageDuTour?.sansLouage && !s.reglageDuTour?.rendLaMain && bandesDesJoueurs(s).length < 2;

/** La compagnie `id` ne quitte-t-elle jamais son lieu : son profil n'y a d'autre but que de le défendre. PUR. */
function tientSaPlace(s: Jeu, id: IdDeCompagnie): boolean {
  const pilotage = compagnieParId(s, id)?.pilotage;
  const buts = Object.entries((pilotage && s.profilsDeCompagnie[pilotage.profil]?.ordres?.buts) ?? {}).filter(([, poids]) => (poids ?? 0) > 0);
  return buts.length > 0 && buts.every(([but]) => but === 'defendre');
}

/** Ce que le groupe de `s` joue aux compagnies de son lieu : quitter celle qui l'emploie ; sinon, s'il se loue (`seLoue`), rejoindre chacune de
 *  celles de son lieu, où ses héros vont tous, hors de celle qui garde son lieu (`tientSaPlace`) ou que le groupe paie (`Compagnie.sert`),
 *  refusée quand elle n'a nul besoin d'eux (`refusDeLaCompagnie`) ou ne les admet pas (`refusDeLesAdmettre`). PUR. */
export function gestesAupresDesCompagnies(s: Jeu & Partial<CatalogueDeLaPartie>): GesteAupresDUneCompagnie[] {
  const employeur = employeurDuGroupe(s);
  if (employeur) {
    const employes = herosDuGroupeEmployes(s, employeur.id);
    const refus = refusAutreLieu(s, s.compagnieDuGroupe, employeur.id) ?? premierRefus(candidatsOfferts(s), employes.map((h) => h.id));
    return [{ compagnie: employeur.id, axe: 'quitter', refus: refus ?? refusDeLesAdmettre(s, s.compagnieDuGroupe, employes) }];
  }
  const vivants = s.party.filter((h) => !h.dead);
  const ids = vivants.map((h) => h.id);
  if (!ids.length || !seLoue(s)) return [];
  const refus = ids.reduce<RaisonDuRefus | null>((r, id) => r ?? refusDeMettreEnReserve(s, id), null);
  const places = placesOffertes({ ...s, ...patchDeLaMiseEnReserve(s, ids) }, ids);
  return [...new Set(places.map((o) => o.engagement.args[1]))].filter((compagnie) => !tientSaPlace(s, compagnie) && compagnieParId(s, compagnie)?.sert !== s.compagnieDuGroupe).map((compagnie) => ({
    compagnie, axe: 'rejoindre',
    refus: refus ?? premierRefus(places.filter((o) => o.engagement.args[1] === compagnie), ids) ?? refusDeLesAdmettre(s, compagnie, vivants),
  }));
}

/** Une affiche que le groupe lit au lieu où il se tient, son id (`<compagnie>/<poste>`, `cleDuPosteARecruter`), celui de ses héros qui tiendrait le
 *  poste, et pourquoi le groupe n'y répond pas. */
export interface AfficheLue extends AfficheDeRecrutement { id: IdDAffiche; titulaire: IdDeHeros | undefined; refus: RaisonDuRefus | null }

/** Les affiches des autres compagnies au lieu du groupe, que ses héros vivants liraient pour partir avec elles
 *  (`gestesAupresDesCompagnies`), dites par des Signes secrets qu'un d'eux connaît (`litSesSignes`) ou proposées au groupe :
 *  le refus d'y répondre est celui d'un groupe où personne ne tient le poste (`valeurAuPoste`), puis celui de les rejoindre. Rien pour un groupe
 *  qu'une compagnie emploie. PUR. EDO 09 l.127-141 ; LDB 09 l.496-514 ; MyEdO/game#5602 ; MyEdO/game#7781 */
export function affichesLues(s: Jeu & Partial<CatalogueDeLaPartie>): AfficheLue[] {
  if (employeurDuGroupe(s)) return [];
  const ici = compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu;
  const vivants = s.party.filter((h) => !h.dead);
  const affiches = s.affiches.filter((a) => a.lieu === ici && a.compagnie !== s.compagnieDuGroupe
    && (a.propose === s.compagnieDuGroupe || vivants.some((h) => litSesSignes(s, compagnieParId(s, a.compagnie)?.faction, h))));
  if (!affiches.length) return [];
  const cat = catalogueDu(s);
  const gestes = gestesAupresDesCompagnies(s);
  return affiches.flatMap((a): AfficheLue[] => {
    const geste = gestes.find((g) => g.compagnie === a.compagnie);
    const ailleurs = refusAutreLieu(s, a.compagnie, s.compagnieDuGroupe);
    if (!geste && !ailleurs) return [];
    const titulaire = maxBy(vivants.flatMap((h) => {
      const valeur = valeurAuPoste(h, a, cat);
      return valeur === null ? [] : [{ id: h.id, valeur }];
    }), (h) => h.valeur)?.item.id;
    return [{ ...a, id: `${a.compagnie}/${cleDuPosteARecruter(a.poste)}`, titulaire, refus: ailleurs ?? (titulaire === undefined ? { motif: 'personneAuPoste' } : geste?.refus ?? null) }];
  });
}

/** Le groupe répond à l'affiche `id` : il part avec sa compagnie (`rejoindreLaCompagnie`), celui qui tient le poste aux gages
 *  qu'elle annonce, et l'affiche tombe. */
export function repondreALAffiche(get: Get, set: Set, id: IdDAffiche): void {
  const affiche = garanti(affichesLues(get()).find((a) => a.id === id), id, 'affiche lue');
  rejoindreLaCompagnie(get, set, affiche.compagnie, affiche);
  retirerLAffiche(set, affiche);
}

/** Le groupe décline la proposition de l'affiche `id`. */
export const declinerLaProposition = (get: Get, set: Set, id: IdDAffiche): void => declinerLAffiche(set, garanti(affichesLues(get()).find((a) => a.id === id), id, 'affiche lue'));

/** Le groupe peut-il se dire prêt à partir à gages (`Compagnie.disponible`) : le jeu a son tour, où l'IA recrute, le groupe se
 *  tient à un lieu où l'on recrute (`lieuDeRecrutement`), avec un héros vivant, nulle compagnie ne l'emploie, et il se loue (`seLoue`). PUR. MyEdO/game#7781 */
export function peutSOffrir(s: Jeu & Partial<CatalogueDeLaPartie>): boolean {
  const ici = compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu;
  return s.tourDeCampagne !== null && ici !== undefined && s.party.some((h) => !h.dead) && !employeurDuGroupe(s) && seLoue(s) && lieuDeRecrutement(s, ici) === ici;
}

/** Le groupe se dit prêt à partir à gages, ou ne l'est plus. */
export const seDirePret = (set: Set, pret: boolean): void =>
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, s.compagnieDuGroupe, ({ disponible: _disponible, ...c }) => ({ ...c, ...(pret && { disponible: true as const }) })) }));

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
