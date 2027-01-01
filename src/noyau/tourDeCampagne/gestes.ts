import type { Compagnie, Jeu } from '../etat';
import type { GesteDuNoyau, GesteFermable } from '../actionsDuNoyau';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { compagnieParId } from '../compagnies';
import { lieuDuGroupe } from '../worldMap';
import { otherEnd, routesCliquables } from '../routesDuPlan';
import type { MapRoute } from '../worldMap';
import { conditionCtxDe } from '../bourseFlow';
import { baseHoursPerDay, vitesseAPied, vivresDuTrajet } from '../devisDeTrajet';
import { refusDeDepart } from '../travelFlow';
import type { OptionsDeDepart } from '../devisDeTrajet';
import type { TravelMode } from '../../engine/travel';
import { toBrass } from '../../engine/money';
import { possessionLabel } from '../../engine/possession';
import { garanti } from '../../lib/garanti';
import { sePrepare } from '../previsionsDeTrajet';
import { prixDesPassages } from '../billetFlow';
import type { TronconPaye } from '../previsionsDeTrajet';
import type { Approche } from '../approches';
import { seSuit } from '../pistage';
import type { OrdreDeCampagne } from './etat';
import { ordresPossibles, refusDOrdonner, memeOrdre, seGuette, ordresDApprocher, estUneApproche, ordresDuCamp } from './ordres';
import { TENIR } from './reglage';
import { marcheSurLeChamp, devisDeMarche } from './marche';
import { cheminVers } from './conduite';

/** L'offre d'ordres de la compagnie `compagnie` : chaque ordre possible (`ordresPossibles`) que `refusDOrdonner` admet ;
 *  vide quand elle n'en reçoit aucun. PUR. MyEdO/game#5221 */
export const offreDOrdres = (s: Jeu, compagnie: IdDeCompagnie): OrdreDeCampagne[] =>
  ordresPossibles(s, compagnie).filter((o) => refusDOrdonner(s, compagnie, o) === null);

/** L'offre de marcher de la compagnie `compagnie` par la route `route` depuis `lieu` au mode `mode`, sur le bateau que nomme `conduite` : son ordre
 *  (`ordonner`), l'ordre déjà reçu (`donne`), celui de tenir, qui le retire (`TENIR`), et son refus (`refusDOrdonner`) ;
 *  `surLeChamp` : la marche ne prend pas le tour (`marcheSurLeChamp`) ; sans tour de campagne, le départ en voyage du groupe, sous la conduite `conduite`, et son
 *  refus (`refusDeDepart`). PUR. MyEdO/game#7024 ; MyEdO/game#5004 */
export function gesteDeMarcher(s: Jeu, compagnie: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode, conduite?: OptionsDeDepart): GesteFermable & { donne: boolean; surLeChamp: boolean } {
  if (!s.tourDeCampagne) return { geste: { verbe: 'partirEnVoyage', args: conduite ? [route.id, mode, conduite] : [route.id, mode] }, refus: refusDeDepart(s, route.id, mode, conduite), donne: false, surLeChamp: false };
  const vers = otherEnd(route, lieu);
  const marche: OrdreDeCampagne = { verbe: 'deplacer', route: route.id, vers: { lieu: vers }, mode, ...(conduite?.bateau === undefined ? {} : { bateau: conduite.bateau }) };
  const recu = s.tourDeCampagne.ordres[compagnie];
  const donne = recu !== undefined && memeOrdre(recu, marche);
  const ordre = donne ? TENIR : marche;
  return { geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre), donne, surLeChamp: marcheSurLeChamp(s, compagnie, route, vers) };
}

/** L'offre des ordres qui se donnent au bout d'une route sans la prendre, à la compagnie `compagnie` qui se tient à `lieu` : guetter la route `route` (`seGuette`), repérer ou infiltrer la place où elle mène
 *  (`ordresDApprocher`) ; chacun son ordre (`ordonner`), l'ordre déjà reçu (`donne`), celui de tenir, qui le retire (`TENIR`), et son refus (`refusDOrdonner`). PUR. DSLF 099 l.7 ;
 *  ADE II 28 l.19, l.46 ; MyEdO/game#7467 ; MyEdO/game#7710 */
export function gestesDeLaRoute(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu): (GesteFermable & { ordre: 'embusquer' | Approche; donne: boolean })[] {
  const c = compagnieParId(s, compagnie);
  const offerts: OrdreDeCampagne[] = [...(seGuette(s, c, route) ? [{ verbe: 'embusquer' as const, route: route.id }] : []), ...(c ? ordresDApprocher(s, { ...c, assiege: undefined }, lieu, [route]) : [])];
  return offerts.flatMap((offert) => {
    if (offert.verbe !== 'embusquer' && !estUneApproche(offert)) return [];
    const recu = s.tourDeCampagne?.ordres[compagnie];
    const donne = recu !== undefined && memeOrdre(recu, offert);
    const ordre = donne ? TENIR : offert;
    const refus = refusDOrdonner(s, compagnie, ordre);
    return refus?.motif === 'ordreNonOffert' ? [] : [{ ordre: offert.verbe, geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus, donne }];
  });
}

/** L'offre de pister la compagnie `proie` pour la compagnie `compagnie` : son ordre (`ordonner`), l'ordre déjà reçu (`donne`),
 *  celui de tenir, qui le retire (`TENIR`), et son refus (`refusDOrdonner`) ; `null` quand elle ne se suit pas (`seSuit`). PUR. MyEdO/game#7875 */
export function gesteDePister(s: Jeu, compagnie: IdDeCompagnie, proie: Compagnie): (GesteFermable & { donne: boolean }) | null {
  const c = compagnieParId(s, compagnie);
  if (!c || !seSuit(s, c)(proie)) return null;
  const piste: OrdreDeCampagne = { verbe: 'pister', proie: proie.id };
  const recu = s.tourDeCampagne?.ordres[compagnie];
  const donne = recu !== undefined && memeOrdre(recu, piste);
  const ordre = donne ? TENIR : piste;
  return { geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre), donne };
}

/** Un ordre du camp : sortir au lieu `lieu`, en guetter les abords ou y porter son camp. MyEdO/game#7875 */
export interface GesteDuCamp extends GesteFermable { ordre: 'sortir' | 'embusquer' | 'camper'; lieu: IdDeLieu }

/** L'ordre `ordre` de la compagnie `compagnie`, et son refus (`refusDOrdonner`). */
const gesteDOrdonner = (s: Jeu, compagnie: IdDeCompagnie, ordre: OrdreDeCampagne): GesteFermable => ({ geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre) });

/** L'offre de passer le tour où la compagnie `compagnie` se tient. PUR. */
export const gesteDeTenir = (s: Jeu, compagnie: IdDeCompagnie): GesteFermable => gesteDOrdonner(s, compagnie, TENIR);

/** L'offre des ordres du camp de la compagnie `compagnie` (`ordresDuCamp`), chacun à son lieu. PUR. MyEdO/game#7875 */
export function gestesDuCamp(s: Jeu, compagnie: IdDeCompagnie): GesteDuCamp[] {
  const c = compagnieParId(s, compagnie);
  return c ? ordresDuCamp(s, c).flatMap((o) => ('lieu' in o && (o.verbe === 'sortir' || o.verbe === 'embusquer' || o.verbe === 'camper') ? [{ ordre: o.verbe, lieu: o.lieu, ...gesteDOrdonner(s, compagnie, o) }] : [])) : [];
}

/** Le départ du groupe vers le lieu `cible`, au plus court (`cheminVers`) : le lieu que gagne sa première marche et l'offre
 *  de la faire (`gesteDeMarcher`), ou d'ouvrir les préparatifs d'un chemin qui se prépare (`sePrepare`), les jours et le prix de tout
 *  le chemin, et s'il en mange sur ses sacs (`surSesSacs`, `vivresDuTrajet`) ; sur le bateau du groupe quand il y mène (`bateau`) ; vers un voisin dont la route est fermée ou le passage hors de sa bourse, l'offre et son refus ; `null` sans chemin, hors de tout lieu, au lieu
 *  même, ou depuis un camp (`ReglageDuTour.depuisLeCamp`). PUR. MyEdO/game#7827 ; MyEdO/game#7888 ; MyEdO/game#8024 */
export function departVers(s: Jeu & CatalogueDeLaPartie, cible: IdDeLieu): (GesteFermable & { par: IdDeLieu; surLeChamp: boolean; jours: number; prix: number; surSesSacs: boolean; bateau: string | null }) | null {
  const ici = lieuDuGroupe(s)?.id;
  if (ici === undefined || ici === cible || s.reglageDuTour?.depuisLeCamp) return null;
  const surSesSacs = (t: Pick<TronconPaye, 'route' | 'jours' | 'mode' | 'etapes'>) => vivresDuTrajet(s, { compagnie: s.compagnieDuGroupe }, t, t.mode, baseHoursPerDay(s.worldMap!)) !== null;
  const chemin = cheminVers(s, s.compagnieDuGroupe, ici, cible, undefined);
  if (!chemin.length) {
    const fermee = routesCliquables(s.worldMap!, ici, conditionCtxDe(s)).find(({ route }) => otherEnd(route, ici) === cible)?.route;
    if (!fermee) return null;
    const { geste, refus, surLeChamp } = gesteDeMarcher(s, s.compagnieDuGroupe, fermee, ici, fermee.modes[0]);
    const { plan, passage } = devisDeMarche(s, s.compagnieDuGroupe, fermee, ici, fermee.modes[0], undefined, vitesseAPied(s, { compagnie: s.compagnieDuGroupe }));
    const jours = surLeChamp ? 0 : plan?.days ?? 0;
    return { geste, refus, par: cible, surLeChamp, jours, prix: passage?.cost ? toBrass(passage.cost) : 0, surSesSacs: surSesSacs({ route: fermee, mode: fermee.modes[0], jours }), bateau: null };
  }
  const [{ route, mode, vers, bateau }] = chemin;
  const conduite = bateau ? { bateau } : undefined;
  const { geste: marcher, refus, surLeChamp } = gesteDeMarcher(s, s.compagnieDuGroupe, route, ici, mode, conduite);
  const geste: GesteDuNoyau = !surLeChamp && chemin.some((x) => sePrepare(s, x.route, x.mode, x.jours)) ? { verbe: 'ouvrirLesPreparatifs', args: conduite ? [route.id, mode, cible, conduite] : [route.id, mode, cible] } : marcher;
  const somme = (f: (t: TronconPaye) => number) => chemin.reduce((n, t) => n + f(t), 0);
  return { geste, refus, par: vers, surLeChamp, jours: somme((t) => t.jours), prix: prixDesPassages(chemin), surSesSacs: chemin.some(surSesSacs), bateau: bateau ? possessionLabel(garanti(s.possessions.find((p) => p.uid === bateau), bateau, 'bateau du groupe'), s.catalogue) : null };
}
