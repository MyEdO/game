/**
 * LE LOGEMENT DE LA RÉSERVE (MyEdO/game#5302, MyEdO/game#5474) : un membre de la réserve se tient à l'établissement de la
 * carte de l'état où le projet le loge (`Logement`). Le temps qui passe lui joue l'entretien, le repas, la veille et la
 * nuit de cet établissement, dont il paie la note de sa bourse (`runDailyUpkeep`, MyEdO/game#5906) : son repos se lit dans
 * la `worldMap` de l'état, ses veilleurs dans la scène de l'établissement (`PlaceService.scene`).
 */
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { Jeu, Logement, MembreDeLaReserve, SejourDeLaReserve } from './etat';
import type { PendingRest, RestFood, RestLodging } from './restFlow';
import type { IdDeMembre } from './designations';
import { carteAvecLeNoeud, placeById, placeServices, refusDuNoeud, type ReposDAuberge, type ResolvedPlaceService, type WorldMap } from './worldMap';
import { couchagesDeLaNuit, partsDuRepos, pitancesDuLieu } from './restFlow';
import { avecLaCompagnie, reserveDuHeros } from './compagnies';
import { refuserGeste } from './refusVisible';
import { toBrass, type Money } from '../engine/money';
import { garanti } from '../lib/garanti';
import { aubeApresNuits, dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { t } from '../i18n';

/** L'établissement que désigne le logement `ref` sur la carte `carte`, résolu sans la scène de son lieu
 *  (`placeServices`) ; `undefined` : un lieu sans établissement, ou un nœud que la carte ne porte pas. */
function etablissementDuLogement(ref: RefDeLieu, carte: WorldMap | null, cat: Catalogue): ResolvedPlaceService | undefined {
  const lieu = ref.etablissement === undefined || !carte ? undefined : placeById(carte, ref.lieu);
  return lieu && placeServices(lieu, undefined, cat).find((sv) => sv.id === ref.etablissement);
}

/** L'id de la scène de l'établissement du logement `ref` (`PlaceService.scene`), où se tiennent ses veilleurs. */
export const sceneDuLogement = (ref: RefDeLieu, carte: WorldMap | null, cat: Catalogue): string | undefined =>
  etablissementDuLogement(ref, carte, cat)?.scene?.id;

/** Ce qu'un logement sert à un membre : la nuit qu'il offre, le couchage sous toit et la pitance que le membre y prend. */
export interface ServiceDuLieu {
  nuit: Pick<PendingRest, 'places' | 'offres' | 'quality'>;
  /** Le couchage sous toit le moins cher ; `null` : le logement n'offre aucun toit, le membre n'y dort pas. */
  couchage: RestLodging | null;
  /** Le repas d'une offre, sinon la table du logis ; `null` : le membre mange son sac. */
  pitance: Extract<RestFood, 'repas' | 'maison'> | null;
}

/** Ce que le membre vivant `h` paie pour la prise `prise` de la nuit `nuit` (`partsDuRepos`). LDB 66 l.12-16, l.28 */
export const noteDuService = (h: Combatant, nuit: ServiceDuLieu['nuit'], prise: PendingRest['perHero'][string], cat: Catalogue): Money =>
  garanti(partsDuRepos({ ...nuit, perHero: { [h.id]: prise }, days: 1 }, [h], cat)[h.id], h.id, 'note d’un membre vivant');

/** Ce que le logement `ref` de la carte `carte` sert au membre `h` : la nuit de l'établissement d'hébergement
 *  (`placeServices`), son couchage sous toit le moins cher (`noteDuService`) et la première pitance (`pitancesDuLieu`).
 *  LDB 66 l.12-16 */
export function serviceDuLieu(h: Combatant, ref: RefDeLieu, carte: WorldMap | null, cat: Catalogue = catalogueDuProcessus()): ServiceDuLieu {
  const nuit = nuitDuLogement(etablissementDuLogement(ref, carte, cat));
  const prix = (lodging: RestLodging) => toBrass(noteDuService(h, nuit, { lodging, food: 'rien' }, cat));
  const couchage = couchagesSousToit(nuit).reduce<RestLodging | null>((moins, id) => (moins === null || prix(id) < prix(moins) ? id : moins), null);
  return { nuit, couchage, pitance: pitancesDuLieu(nuit)[0] ?? null };
}

const NUIT_SANS_SERVICE: ServiceDuLieu['nuit'] = { places: {}, quality: 'normale', offres: [] };

const nuitDuLogement = (etablissement: ResolvedPlaceService | undefined): ServiceDuLieu['nuit'] => etablissement?.rest ?? NUIT_SANS_SERVICE;

/** Les couchages sous toit de la nuit `nuit` : ses chambres, sa salle commune, son logis. LDB 66 l.12-16, l.28 */
const couchagesSousToit = (nuit: ServiceDuLieu['nuit']): RestLodging[] => couchagesDeLaNuit({ ...nuit, perHero: {} }, [])
  .filter((c) => c.chambre !== null || c.id === 'commune' || c.id === 'maison').map((c) => c.id);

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

/** Le membre `m` dont le séjour `lieu` se clôt à la minute `fin`, avant la borne dont il ne paie pas la note : il quitte
 *  l'établissement. LDB 66 l.12-16 */
export function sejourClos(m: MembreDeLaReserve, lieu: Logement, fin: number): MembreDeLaReserve {
  const clos = { noeud: lieu.noeud, depuis: lieu.depuis, jusqua: fin };
  if (m.lieu === lieu) return { ...m, lieu: null, sejoursPasses: [...(m.sejoursPasses ?? []), clos] };
  return { ...m, sejoursPasses: m.sejoursPasses?.map((sejour) => (sejour === lieu ? clos : sejour)) };
}

type PorteeDeLInstallation = 'groupe' | 'toutes';

function refusDInstallerLeReserviste(
  s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'> & CatalogueDeLaPartie, membreId: string,
  logement: RefDeLieu | undefined, portee: PorteeDeLInstallation,
): string | null {
  const reserve = reserveDuHeros(s, membreId);
  if (!reserve || (portee === 'groupe' && reserve.compagnie !== s.compagnieDuGroupe)) return t('pf.horsDeLaReserve');
  return logement === undefined ? null : refusDuNoeud(s, logement);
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
    if (logement && m.lieu && cleDuNoeud(m.lieu.noeud) === cleDuNoeud(logement)) return m;
    const lieu = logement ? { noeud: logement, depuis: s.gameTime } : null;
    if (!m.lieu) return { ...m, lieu };
    const sejour = { ...m.lieu, jusqua: s.gameTime };
    const couchage = !m.heros.dead && serviceDuLieu(m.heros, m.lieu.noeud, s.worldMap, s.catalogue).couchage !== null;
    return sejourEnAttente(sejour, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, s.catalogue)
      ? { ...m, lieu, sejoursPasses: [...(m.sejoursPasses ?? []), sejour] }
      : { ...m, lieu };
  };
  set({ compagnies: avecLaCompagnie(s.compagnies, compagnie!, (c) => ({ ...c, reserve: c.reserve.map(changerDeLieu) })) });
  return null;
}

/** La carte de l'état où l'établissement `ref` porte le repos `rest`, ou le refus de l'y poser : un nœud que la carte ne
 *  porte pas, un établissement qui n'offre aucun toit, une borne d'entretien due d'un membre logé à ce nœud
 *  ou qui l'a quitté. LDB 09 l.265 ; LDB 66 l.12-16 */
export function preparerLeReposDeLEtablissement(
  s: Jeu & Partial<CatalogueDeLaPartie>, ref: Required<RefDeLieu>, rest: ReposDAuberge,
): { carte: WorldMap } | { refus: string } {
  const cat = catalogueDu(s);
  const carte = s.worldMap && carteAvecLeNoeud(s.worldMap, ref, (noeud) => ({ ...noeud, rest: structuredClone(rest) }));
  const etablissement = carte ? etablissementDuLogement(ref, carte, cat) : undefined;
  if (!carte || !etablissement) return { refus: t('carte.refus.lieuInconnu', { lieu: ref.etablissement }) };
  if (!couchagesSousToit(nuitDuLogement(etablissement)).length) return { refus: t('reserve.lieuACiel', { lieu: etablissement.label }) };
  const cle = cleDuNoeud(ref);
  for (const { reserve } of s.compagnies) for (const { heros, lieu, sejoursPasses } of reserve) {
    if (heros.dead) continue;
    const sejours = [...(sejoursPasses ?? []), ...(lieu ? [{ ...lieu, jusqua: s.gameTime }] : [])];
    for (const sejour of sejours) {
      if (cleDuNoeud(sejour.noeud) !== cle) continue;
      const couchage = serviceDuLieu(heros, sejour.noeud, s.worldMap, cat).couchage !== null;
      if (sejourEnAttente(sejour, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, cat)) return { refus: t('jet.ferme.etapesDues') };
    }
  }
  return { carte };
}
