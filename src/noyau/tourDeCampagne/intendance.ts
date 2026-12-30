import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { entreeDeNarration } from '../../engine/journal';
import { groupeDisponible, metiersAccueillis, postesSansTitulaire, recruesCherchees } from '../besoinsDeCompagnie';
import type { Besoin } from '../besoinsDeCompagnie';
import { aCourtDeVivres, vivresAssuresParmi } from '../../engine/provisions';
import { activitesDeVoyage } from '../../engine/activities';
import { maxBy } from '../../engine/pick';
import { dayIndex } from '../../engine/clock';
import { compagnieParId, designeLaCompagnie, membresDebout } from '../compagnies';
import { designeLeLieu, placeById, profilDeVoyageDeLaRoute } from '../worldMap';
import { nourrieAuLieu } from '../travailDesCompagnies';
import { cotisationDeLaCompagnie, refusDuMontant } from '../bourseFlow';
import { joursANourrir } from '../voyageursDuTrajet';
import { fromBrass, priceToMoney, toBrass } from '../../engine/money';
import { catalogEntryOf } from '../../engine/articles';
import { garanti } from '../../lib/garanti';
import { emplettesDesPreparatifs } from '../achatsALEtal';
import type { Preparatif } from '../preparatifs';
import {
  afficheDe,
  candidatEnVue,
  candidatsAuPoste,
  engagerLeCandidat,
  gagesOffertsAuPoste,
  metierDeLAffiche,
  lieuDeRecrutement,
  poserLAffiche,
  sonderLeLieu,
} from '../recrutement';
import { ravitaille } from '../previsionsDeTrajet';
import { besoinsDuConvoi } from '../convoi';
import { bateauxAQuai, bateauxDeLaRoute } from '../bateauDuVoyage';
import { activitesDuSite } from '../sites';
import { dire } from '../../i18n';
import type { MotifDeLIA } from './etat';
import { cheminVers, previsionsDeLIA, PART_DES_VIVRES } from './conduite';
import { tenuParUnHostile } from './presence';
import { joursDuTour, TRAVAILLER } from './reglage';
import { refusDOrdonner } from './ordres';

/** La compagnie `id` prend-elle la mer ou le fleuve sur son propre bateau (`bateauxDeLaRoute`) pour la première route de son chemin de `depuis` au lieu du
 *  motif `motif` ? PUR. MyEdO/game#8024 */
export function partAFlot(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depuis: IdDeLieu, motif: MotifDeLIA): boolean {
  const profil = compagnieParId(s, id)?.pilotage?.profil;
  if (!bateauxAQuai(s, id).length || motif.cible.lieu === depuis) return false;
  const [premier] = cheminVers(s, id, depuis, motif.cible.lieu, profil === undefined ? undefined : s.profilsDeCompagnie[profil]?.ordres?.heuresParJour);
  return !!premier && bateauxDeLaRoute(s, id, premier.route).some((p) => p.vehicleId === premier.mode);
}

/** Les postes que le profil de la compagnie `id` juge indispensables à sa marche vers le motif `motif` (`ordres.postes`), que
 *  son chemin ou le site qu'il explore (`activitesDuSite`) demande et que nul n'y tient (`postesSansTitulaire`) ; et d'abord ceux de son convoi (`besoinsDuConvoi`), à flot quand elle part sur son bateau (`partAFlot`), un par personne qui manque. PUR. MyEdO/game#5602 ;
 *  MyEdO/game#7616 ; MyEdO/game#7625 */
function postesAPourvoir(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depuis: IdDeLieu, motif: MotifDeLIA): Besoin[] {
  const c = compagnieParId(s, id);
  const ordres = c?.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres;
  const duConvoi = besoinsDuConvoi(s, id, partAFlot(s, id, depuis, motif)).flatMap(({ def, requis, qui }) => Array.from({ length: Math.max(0, requis - qui.length) }, (): Besoin => ({ poste: { activite: def.id } })));
  if (!ordres?.postes?.length) return duConvoi;
  const cat = s.catalogue;
  const aFouiller = motif.but === 'explorer' ? placeById(s.worldMap!, motif.cible.lieu) : undefined;
  const demandees = new Map([
    ...cheminVers(s, id, depuis, motif.cible.lieu, ordres.heuresParJour).flatMap(({ route }) => activitesDeVoyage([profilDeVoyageDeLaRoute(s.worldMap, route.id, cat)], cat)),
    ...(aFouiller ? activitesDuSite(s, aFouiller) : []),
  ].map((def) => [def.id, def] as const));
  return [...duConvoi, ...postesSansTitulaire(s, id).filter(({ poste }) => demandees.has(poste.activite))];
}

/** La compagnie `id` cherche à son lieu `depuis` (`lieuDeRecrutement`) ce qui lui manque : qui tiendrait les postes de sa
 *  route vers le motif `route` (`postesAPourvoir`), puis un homme de métier par tour pour ses rangs, quand elle ne le lève pas chez elle
 *  (`recruesCherchees`). Elle propose d'abord le besoin au groupe qui s'est dit prêt et y répond (`groupeDisponible`), comme les métiers qu'elle
 *  prend en plus sans les chercher (`metiersAccueillis`) ; sinon elle
 *  engage à gages le meilleur candidat à la valeur voulue, sa réserve (`ordres.reserve`) gardée (`engagerLeCandidat`), sinon pose
 *  une affiche aux plus hauts gages qu'elle peut payer ; rend si elle attend une réponse, un tour au plus. EDO 01 l.204-218 ;
 *  valeur maison MyEdO/game#5602 ; MyEdO/game#7781 */
export function recruter(get: Get, set: Set, id: IdDeCompagnie, depuis: IdDeLieu, route?: MotifDeLIA): boolean {
  const lieu = lieuDeRecrutement(get(), depuis);
  if (lieu === undefined) return false;
  let attend = false;
  const reserve = get().profilsDeCompagnie[compagnieParId(get(), id)!.pilotage!.profil]?.ordres?.reserve ?? 0;
  const paie = (gages: number) => refusDuMontant(get(), fromBrass(gages + reserve), cotisationDeLaCompagnie(get(), id)) === null;
  const besoins: (Besoin & { vers?: IdDeLieu; enPlus?: true })[] = [
    ...(route ? postesAPourvoir(get(), id, depuis, route).map((b) => ({ ...b, vers: route.cible.lieu })) : []),
    ...recruesCherchees(get(), id).slice(0, 1),
    ...metiersAccueillis(get(), id).map((b) => ({ ...b, enPlus: true as const })),
  ];
  for (const { enPlus, ...b } of besoins) {
    const s = get();
    const { poste, valeur = 0 } = b;
    const affiche = afficheDe(s, id, lieu, poste);
    const recente = affiche !== undefined && dayIndex(s.gameTime) - affiche.pose < joursDuTour(s);
    const gages = gagesOffertsAuPoste(poste, s.catalogue).filter(paie).pop();
    const poser = (propose?: IdDeCompagnie) => poserLAffiche(set, { compagnie: id, lieu, ...b, gages: garanti(gages, id, 'gages offerts'), ...(propose !== undefined && { propose }) });
    if (gages !== undefined && !affiche?.declinee && (!affiche?.propose || recente) && groupeDisponible(s, id, lieu, b)) {
      if (!affiche?.propose) {
        poser(s.compagnieDuGroupe);
        get().ecrireAuJournal(entreeDeNarration(dire('recrutement.propose', { compagnie: designeLaCompagnie(s, id).nom, metier: metierDeLAffiche(poste, gages, s.catalogue), lieu: designeLeLieu(s.worldMap, lieu).nom })));
      }
      attend = true;
      continue;
    }
    if (enPlus) continue;
    sonderLeLieu(get, set, lieu, poste);
    const candidat = maxBy(candidatsAuPoste(get(), id, lieu, poste).map((c) => candidatEnVue(get(), id, c))
      .filter((c) => c.refus === null && c.valeur >= valeur && paie(toBrass(c.avance))), (c) => c.valeur)?.item;
    if (candidat && engagerLeCandidat(get, set, candidat.id, id)) continue;
    if (!affiche && gages === undefined) continue;
    if (!affiche) poser();
    attend ||= !affiche || recente;
  }
  return attend;
}

/** Les lieux que la compagnie atteint, à leur distance, et ceux qu'elle a quittés ce tour-ci. */
interface CheminsDuRelais { distance: ReadonlyMap<IdDeLieu, number>; lieux: readonly IdDeLieu[]; quittes: readonly IdDeLieu[] }

/** Le lieu le plus proche de `depart` qui ravitaille la compagnie `id` (`ravitaille`) et que ne tient pas un hostile (`tenuParUnHostile`), à égalité le premier. PUR. MyEdO/game#7616 */
const relais = (s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depart: IdDeLieu, { distance, lieux }: CheminsDuRelais): IdDeLieu | undefined =>
  lieux.filter((l) => l !== depart && !tenuParUnHostile(s, compagnieParId(s, id)?.faction, l)).sort((a, b) => distance.get(a)! - distance.get(b)!).find((l) => ravitaille(s, id, l));

/** Le lieu où la compagnie `id` prend d'abord ses vivres avant de suivre le motif `motif`, quand ses sacs portent moins de
 *  `PART_DES_VIVRES` de ce que son trajet demande (`previsionsDeLIA`) : le plus proche qui en vend (`relais`), si sa
 *  cotisation y paie ce qui manque, ses frais de route gardés ; le sien, `depart`, où elle travaille, si elle ne peut les payer ni là ni
 *  à l'étal de son lieu (`emplettesDesPreparatifs`) et que l'ordre y est recevable (`refusDOrdonner`) ; `undefined` sinon,
 *  au repli, et quand le plus proche est de ceux qu'elle a `quittes` ce tour-ci. Valeur maison. PUR. MyEdO/game#7616 */
export function ravitaillement(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depart: IdDeLieu, motif: MotifDeLIA, chemins: CheminsDuRelais): IdDeLieu | undefined {
  if (motif.but === 'replier') return undefined;
  const previsions = previsionsDeLIA(s, id, motif);
  const vivres = previsions?.preparatifs.find((p) => p.sorte === 'vivres');
  const court = (p: Preparatif) => p.present < p.requis * PART_DES_VIVRES;
  if (!vivres || !court(vivres)) return undefined;
  const auTravail = () => (refusDOrdonner(s, id, TRAVAILLER) === null ? depart : undefined);
  if (ravitaille(s, id, depart)) {
    return emplettesDesPreparatifs(s, id, membresDebout(s, id).map((h) => h.id), [vivres], { reserve: previsions!.frais }).reste.some(court) ? auTravail() : undefined;
  }
  const prix = Math.min(...vivres.voies.map(([o]) => toBrass(priceToMoney(catalogEntryOf(o.id, s.catalogue)!.price))));
  if (refusDuMontant(s, fromBrass(prix * (vivres.requis - vivres.present) + previsions!.frais), cotisationDeLaCompagnie(s, id))) return auTravail();
  const etape = relais(s, id, depart, chemins);
  return etape !== undefined && chemins.quittes.includes(etape) ? undefined : etape;
}

/** Le lieu où la compagnie `id`, que son motif tient à son lieu `depart` et dont le profil se procure des vivres (`ordres.preparation`), va les refaire : le plus proche
 *  (`relais`), quand le sien ne la nourrit ni ne la ravitaille (`nourrieAuLieu`, `ravitaille`) et que ses sacs ne couvrent pas un tour
 *  de plus sur place et le chemin (`cheminVers`, `joursANourrir`, `aCourtDeVivres`) ; `undefined` sinon, et quand ce lieu est de ceux
 *  qu'elle a `quittes` ce tour-ci. PUR. MyEdO/game#7616 */
export function releveDesVivres(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depart: IdDeLieu, chemins: CheminsDuRelais): IdDeLieu | undefined {
  const preparation = s.profilsDeCompagnie[compagnieParId(s, id)!.pilotage!.profil]?.ordres?.preparation;
  if (!preparation?.includes('vivres') || ravitaille(s, id, depart) || nourrieAuLieu(s, id, garanti(placeById(s.worldMap!, depart), depart, 'lieu de la compagnie'))) return undefined;
  const etape = relais(s, id, depart, chemins);
  if (etape === undefined || chemins.quittes.includes(etape)) return undefined;
  const membres = membresDebout(s, id);
  const jours = joursANourrir(s, membres, cheminVers(s, id, depart, etape, undefined)) + (vivresAssuresParmi(membres) ? 0 : joursDuTour(s));
  return aCourtDeVivres(membres, jours, s.catalogue).length ? etape : undefined;
}
