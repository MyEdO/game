/**
 * LE LOGEMENT DE LA RÉSERVE (MyEdO/game#5302, MyEdO/game#5474) : un membre de la réserve se tient à l'établissement de la
 * carte de l'état où le projet le loge (`Logement`). Le temps qui passe lui joue l'entretien, le repas, la veille et la
 * nuit de cet établissement (`runDailyUpkeep`) : son repos se lit dans la `worldMap` de l'état, ses veilleurs dans la
 * scène de l'établissement (`PlaceService.scene`).
 */
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { Jeu, Logement, MembreDeLaReserve, SejourDeLaReserve } from './etat';
import type { PendingRest, RestFood, RestLodging } from './restFlow';
import type { IdDeMembre } from './designations';
import { carteAvecLeNoeud, placeById, placeServices, type ReposDAuberge, type ResolvedPlaceService, type WorldMap } from './worldMap';
import { appariementEnChambres, chambreDeTroupe, lodgingOptions, pitancesDuLieu, prixDeLOffre } from './restFlow';
import { reserveDuHeros } from './compagnies';
import { refuserGeste } from './refusVisible';
import { toBrass } from '../engine/money';
import { aubeApresNuits, dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import { noeudDe } from '../engine/factions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { t } from '../i18n';

/** L'établissement que désigne le logement `ref` sur la carte `carte`, résolu sans la scène de son lieu
 *  (`placeServices`) ; `undefined` : un lieu sans établissement, ou un nœud que la carte ne porte pas. */
export function etablissementDuLogement(ref: RefDeLieu, carte: WorldMap | null, cat: Catalogue): ResolvedPlaceService | undefined {
  const lieu = ref.etablissement === undefined || !carte ? undefined : placeById(carte, ref.lieu);
  return lieu && placeServices(lieu, undefined, cat).find((sv) => sv.id === ref.etablissement);
}

/** L'id de la scène de l'établissement du logement `ref` (`PlaceService.scene`), où se tiennent ses veilleurs. */
export const sceneDuLogement = (ref: RefDeLieu, carte: WorldMap | null, cat: Catalogue): string | undefined =>
  etablissementDuLogement(ref, carte, cat)?.scene?.id;

/** Ce qu'un logement sert à un membre : la nuit qu'il offre, le couchage sous toit et la pitance que le membre y prend. */
export interface ServiceDuLieu {
  nuit: Pick<PendingRest, 'places' | 'offres' | 'quality'>;
  /** La chambre de troupe, sinon la salle commune ou le logis ; `null` : le logement n'offre aucun toit, le membre n'y
   *  dort pas. */
  couchage: RestLodging | null;
  /** Le repas d'une offre, sinon la table du logis ; `null` : le membre mange son sac. */
  pitance: Extract<RestFood, 'repas' | 'maison'> | null;
}

/** Ce que le logement `ref` de la carte `carte` sert au membre `h`, aux défauts du repos du groupe (`ouvrirLeRepos`) : la
 *  nuit de l'établissement d'hébergement (`placeServices`), la chambre de troupe, sinon le premier couchage sous toit, et
 *  la première pitance (`pitancesDuLieu`). LDB 66 */
export function serviceDuLieu(h: Combatant, ref: RefDeLieu, carte: WorldMap | null, cat: Catalogue = catalogueDuProcessus()): ServiceDuLieu {
  const { nuit, chambre, autreCouchage, pitance } = offresDuLogement(etablissementDuLogement(ref, carte, cat));
  const couchage = chambre ? appariementEnChambres([h], chambre)[h.id] : autreCouchage;
  return { nuit, couchage, pitance };
}

const NUIT_SANS_SERVICE: ServiceDuLieu['nuit'] = { places: {}, quality: 'normale', offres: [] };

function offresDuLogement(etablissement: ResolvedPlaceService | undefined) {
  const nuit = etablissement?.rest ?? NUIT_SANS_SERVICE;
  const chambre = chambreDeTroupe(nuit);
  const autreCouchage = lodgingOptions(nuit).find((l) => l === 'commune' || l === 'maison') ?? null;
  return { nuit, chambre, autreCouchage, pitance: pitancesDuLieu(nuit)[0] ?? null };
}

/** Le logement qui porte la borne `minute`. Un déplacement à la borne vient après son entretien. */
export function lieuALaBorne(membre: MembreDeLaReserve, minute: number): Logement | null {
  if (membre.lieu && membre.lieu.depuis < minute) return membre.lieu;
  return membre.sejoursPasses?.find((sejour) => sejour.depuis < minute && minute <= sejour.jusqua) ?? null;
}

/** Un séjour porte-t-il encore un minuit ou une aube à régler ? */
export function sejourEnAttente(
  sejour: SejourDeLaReserve, dernierJour: number, derniereAube: number, couchage: boolean, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const prochainMinuit = (Math.max(dernierJour, dayIndex(sejour.depuis)) + 1) * MINUTES_PER_DAY;
  if (prochainMinuit <= sejour.jusqua) return true;
  if (!couchage) return false;
  const prochaineAube = Math.max(aubeApresNuits(sejour.depuis, 1, cat), (derniereAube + 1) * MINUTES_PER_DAY + dawnMinute(cat));
  return prochaineAube <= sejour.jusqua;
}

/** LDB 66 l.12-16 */
function refusDuLogement(etablissement: ResolvedPlaceService, sousToitRequis: boolean, cat: Catalogue): string | null {
  const { nuit, chambre, autreCouchage, pitance } = offresDuLogement(etablissement);
  const prises = [chambre ?? (autreCouchage === 'commune' ? 'commune' : undefined), pitance === 'repas' ? 'repas' : undefined];
  const prix = nuit.offres.filter((o) => prises.includes(o.id)).reduce((n, o) => n + toBrass(prixDeLOffre(o, nuit.quality, 1, cat)), 0);
  if (prix > 0) return t('reserve.lieuPayant', { lieu: etablissement.label });
  return sousToitRequis && !chambre && !autreCouchage ? t('reserve.lieuACiel', { lieu: etablissement.label }) : null;
}

/** Le refus du nœud `ref` : la carte de l'état ne le porte pas. */
const refusDuNoeud = (s: Pick<Jeu, 'worldMap'>, ref: RefDeLieu): string | null =>
  (noeudDe(s.worldMap, ref) ? null : t('reserve.lieuInconnu', { lieu: ref.etablissement ?? ref.lieu }));

type PorteeDeLInstallation = 'groupe' | 'toutes';

function refusDInstallerLeReserviste(
  s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'> & CatalogueDeLaPartie, membreId: string,
  logement: RefDeLieu | undefined, portee: PorteeDeLInstallation,
): string | null {
  const reserve = reserveDuHeros(s, membreId);
  if (!reserve || (portee === 'groupe' && reserve.compagnie !== s.compagnieDuGroupe)) return t('pf.horsDeLaReserve');
  if (logement === undefined) return null;
  const etablissement = etablissementDuLogement(logement, s.worldMap, s.catalogue);
  return refusDuNoeud(s, logement) ?? (etablissement ? refusDuLogement(etablissement, false, s.catalogue) : null);
}

/** Loge le membre `membreId` de la réserve de la compagnie du groupe au nœud `logement` de la carte de l'état, depuis la
 *  minute de jeu courante (ou depuis son arrivée s'il s'y tient déjà, LDB 09 l.265), ou sans logement sans lui ; refusé
 *  par `refusDInstallerLeReserviste`. */
export function installerLeMembre(get: Get, set: Set, membreId: IdDeMembre, logement?: RefDeLieu): void {
  const refus = installerLeReserviste(get, set, membreId, logement, 'groupe');
  if (refus) refuserGeste(get, set, refus);
}

/** LDB 09 l.265 ; LDB 66 l.12-16 */
export function installerLeReserviste(get: Get, set: Set, membreId: string, logement: RefDeLieu | undefined, portee: PorteeDeLInstallation): string | null {
  const s = get();
  const refus = refusDInstallerLeReserviste(s, membreId, logement, portee);
  if (refus) return refus;
  const compagnie = reserveDuHeros(s, membreId)?.compagnie;
  const changerDeLieu = (m: MembreDeLaReserve): MembreDeLaReserve => {
    if (m.heros.id !== membreId) return m;
    if (logement && m.lieu && cleDuNoeud(m.lieu.ref) === cleDuNoeud(logement)) return m;
    const lieu = logement ? { ref: logement, depuis: s.gameTime } : null;
    if (!m.lieu) return { ...m, lieu };
    const sejour = { ...m.lieu, jusqua: s.gameTime };
    const couchage = !m.heros.dead && serviceDuLieu(m.heros, m.lieu.ref, s.worldMap, s.catalogue).couchage !== null;
    return sejourEnAttente(sejour, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, s.catalogue)
      ? { ...m, lieu, sejoursPasses: [...(m.sejoursPasses ?? []), sejour] }
      : { ...m, lieu };
  };
  set({ compagnies: s.compagnies.map((c) => (c.id === compagnie ? { ...c, reserve: c.reserve.map(changerDeLieu) } : c)) });
  return null;
}

/** La carte de l'état où l'établissement `ref` porte le repos `rest`, ou le refus de l'y poser : un nœud que la carte ne
 *  porte pas, un établissement qui n'offre aucun toit ou fait payer, une borne d'entretien due d'un membre logé à ce nœud
 *  ou qui l'a quitté. LDB 09 l.265 ; LDB 66 l.12-16 */
export function preparerLeReposDeLEtablissement(
  s: Jeu & Partial<CatalogueDeLaPartie>, ref: Required<RefDeLieu>, rest: ReposDAuberge,
): { carte: WorldMap } | { refus: string } {
  const cat = catalogueDu(s);
  const carte = s.worldMap && carteAvecLeNoeud(s.worldMap, ref, (noeud) => ({ ...noeud, rest: structuredClone(rest) }));
  const etablissement = carte ? etablissementDuLogement(ref, carte, cat) : undefined;
  if (!carte || !etablissement) return { refus: t('reserve.lieuInconnu', { lieu: ref.etablissement }) };
  const refus = refusDuLogement(etablissement, true, cat);
  if (refus) return { refus };
  const cle = cleDuNoeud(ref);
  for (const { reserve } of s.compagnies) for (const { heros, lieu, sejoursPasses } of reserve) {
    if (heros.dead) continue;
    const sejours = [...(sejoursPasses ?? []), ...(lieu ? [{ ...lieu, jusqua: s.gameTime }] : [])];
    for (const sejour of sejours) {
      if (cleDuNoeud(sejour.ref) !== cle) continue;
      const couchage = serviceDuLieu(heros, sejour.ref, s.worldMap, cat).couchage !== null;
      if (sejourEnAttente(sejour, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, cat)) return { refus: t('jet.ferme.etapesDues') };
    }
  }
  return { carte };
}

/** LDB 09 l.265 */
export function poserLeReposDeLEtablissement(set: Set, { carte }: { carte: WorldMap }): void {
  set({ worldMap: carte });
}
