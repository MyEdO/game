import type { Compagnie, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { WorldMap, MapRoute } from '../worldMap';
import { noeudDe } from '../../engine/factions';
import { compagnieParId, effectifDeLaCompagnie } from '../compagnies';
import { arcsDesRoutes, distancesDepuis, otherEnd, routesCliquables, routesConnues } from '../routesDuPlan';
import { kmDeLaRoute } from '../mesureDesRoutes';
import { enVille, lieuDuGroupe, placeById, routeEnMer, estHabite } from '../worldMap';
import { retenueAuTravail, travailOffert } from '../travailDesCompagnies';
import { conditionCtxDe } from '../bourseFlow';
import { maxHoursPerDay } from '../devisDeTrajet';
import { minuteDeMarche } from '../voyageursDuTrajet';
import type { EtatDEtape } from '../voyageursDuTrajet';
import { refusDAcces } from '../../engine/flowCore';
import { garanti } from '../../lib/garanti';
import { surfaceTientLaMain } from '../modalArbiter';
import { catalogueDu } from '../../engine/catalogueDu';
import { surFichesFigees } from '../../engine/fichesFigees';
import { peutRejoindreSonLieu } from '../garde';
import { APPROCHES, refusDApprocher, seApproche } from '../approches';
import type { Approche } from '../approches';
import { accueille, campDe, lieuxAPortee, seParcourt } from '../camps';
import { peutAssaillir } from '../placeAssiegee';
import { refusSansPisteur, seSuit } from '../pistage';
import { bateauDuGuet } from '../bateauDuVoyage';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { OrdreDeCampagne, TrajetDuTour } from './etat';
import type { OrdreDuCamp } from './marche';
import { cheminVers } from './conduite';
import { devisDeMarche, marcheSurLeChamp, refusDeLaMarche, routesOuvertes, faconsDeLaCompagnie } from './marche';
import { TENIR, TRAVAILLER, REJOINDRE, ASSAILLIR } from './reglage';
import { aUnMembreVivant } from './presence';

export const quitteLeCamp = (ordre: OrdreDeCampagne): ordre is OrdreDuCamp => ordre.verbe === 'sortir' || ordre.verbe === 'camper';
export const faitMarcher = (ordre: OrdreDeCampagne): ordre is OrdreDuCamp | Extract<OrdreDeCampagne, { verbe: 'deplacer' }> => ordre.verbe === 'deplacer' || quitteLeCamp(ordre);

/** La marche que l'ordre `ordre` fait faire à la compagnie `id` : sa première route, son départ, son arrivée, son mode, son allure et son devis (`devisDeMarche`), et
 *  les routes qui la suivent (`PisteDuTrajet`) quand l'ordre mène à un lieu (`cheminVers`) ;
 *  `undefined` quand l'ordre ne la fait pas marcher (tenir, route absente de la carte, compagnie hors de tout lieu, aucun chemin). */
export function marcheOrdonnee(s: Jeu, id: IdDeCompagnie, ordre: OrdreDeCampagne) {
  const depuis = compagnieParId(s, id)?.position;
  if (!depuis || !faitMarcher(ordre)) return undefined;
  if (quitteLeCamp(ordre)) {
    const [premier, ...suite] = cheminVers(s, id, depuis.lieu, ordre.lieu, undefined);
    return premier && {
      route: premier.route, depuis, vers: { lieu: premier.vers }, mode: premier.mode, heuresParJour: undefined, devis: devisDeMarche(s, id, premier.route, depuis.lieu, premier.mode, undefined, undefined, premier.bateau),
      piste: suite.length ? { routes: suite.map((t) => t.route.id), apres: s.tourDeCampagne!.debut } : undefined,
    };
  }
  const { vers, mode, heuresParJour, bateau } = ordre;
  const route = s.worldMap?.routes.find((r) => r.id === ordre.route);
  return route && { route, depuis, vers, mode, heuresParJour, devis: devisDeMarche(s, id, route, depuis.lieu, mode, heuresParJour, undefined, bateau), piste: undefined };
}
export type MarcheOrdonnee = NonNullable<ReturnType<typeof marcheOrdonnee>>;

/** L'ordre `ordre` prend-il son tour à la compagnie `id` : ni tenir, ni marcher dans sa ville (`marcheSurLeChamp`). PUR. MyEdO/game#8024 */
export function prendLeTour(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, ordre: OrdreDeCampagne): boolean {
  if (ordre.verbe !== 'deplacer') return ordre.verbe !== 'tenir';
  const marche = marcheOrdonnee(s, id, ordre);
  return !marche || !marcheSurLeChamp(s, id, marche.route, ordre.vers.lieu);
}

/** La compagnie `id` peut-elle encore faire la marche de l'ordre `ordre` (`refusDeLaMarche`), l'horloge avancée depuis par les
 *  gestes des autres ; vrai d'un ordre qui ne la fait pas marcher. PUR. */
export function marcheTenable(s: Jeu, id: IdDeCompagnie, ordre: OrdreDeCampagne): boolean {
  if (!faitMarcher(ordre)) return true;
  const marche = marcheOrdonnee(s, id, ordre);
  return marche !== undefined && refusDeLaMarche(s, id, marche.route, marche.depuis.lieu, marche.mode, marche.heuresParJour, undefined, marche.devis.bateau?.uid) === null;
}

/** L'ordre de guetter. */
export type Guet = Extract<OrdreDeCampagne, { verbe: 'embusquer' }>;

/** Ce qu'un trajet dit de sa marche sur la route, sans l'état de ses Étapes ni le fait de son départ. */
export type MarcheDuTour = Omit<TrajetDuTour, keyof EtatDEtape | 'faitDuDepart'>;

/** Le trajet qu'ouvre la marche ordonnée `marche` de la compagnie `id` (`marcheOrdonnee`) : au début du tour, à
 *  l'heure qu'il est pour le groupe, qui a pu vivre une part du tour où il se tenait. PUR. MyEdO/game#7827 */
export function marcheDuTour(s: Jeu, id: IdDeCompagnie, { route, depuis, vers, mode, piste, devis: { plan, hours: H, contourne, bateau } }: MarcheOrdonnee): MarcheDuTour {
  const depart = id === s.compagnieDuGroupe ? s.gameTime : s.tourDeCampagne!.debut;
  const heures = garanti(plan, route.id, 'plan du trajet ordonné').travelMinutes / 60;
  return { route: route.id, mode, depuis, vers, depart, heures, H, arrivee: depart + minuteDeMarche(heures, H), aConfronterDepuis: depart, tranchesJugees: 0, ...(contourne ? { contourne } : {}), ...(piste ? { piste } : {}), ...(bateau ? { bateau: bateau.uid } : {}) };
}

/** Les marches du tour de `s` : chaque trajet en cours, et, le tour non révélé, celle de chaque ordre donné (`marcheDuTour`). PUR. */
export function marchesAnnoncees(s: Jeu): Record<IdDeCompagnie, MarcheDuTour | undefined> {
  const { ordres, trajets } = s.tourDeCampagne!;
  const annoncees = s.compagnies.flatMap(({ id }): [IdDeCompagnie, MarcheDuTour][] => {
    const ordre = ordres[id];
    const marche = ordre && marcheOrdonnee(s, id, ordre);
    return marche ? [[id, marcheDuTour(s, id, marche)]] : [];
  });
  return { ...Object.fromEntries(annoncees), ...trajets };
}

/** La route `route` se guette-t-elle : une route de terre, hors d'une ville (`enVille`), ou une route de mer, par la compagnie `c` qui a son bateau pour
 *  la guetter (`bateauDuGuet`). Valeur maison du tour. PUR. DSLF 099 l.7 ; MyEdO/game#8024 */
export const seGuette = (s: Jeu & Partial<CatalogueDeLaPartie>, c: Pick<Compagnie, 'id'> | undefined, route: MapRoute): boolean =>
  (routeEnMer(route, catalogueDu(s)) ? !!c && bateauDuGuet(s, c.id, route) !== undefined : !!route.modes?.some((m) => m === 'pied') && !enVille(s.worldMap, { route: route.id }, catalogueDu(s)));

type OrdreDApproche = Extract<OrdreDeCampagne, { verbe: Approche }>;
export const estUneApproche = (ordre: OrdreDeCampagne): ordre is OrdreDApproche => (APPROCHES as readonly string[]).includes(ordre.verbe);

/** Les ordres d'approcher (`APPROCHES`) que reçoit la compagnie `c` : repérer ou infiltrer chaque place au bout d'une de ses routes ouvertes `routes`, infiltrer celle qu'elle assiège (`seApproche`). PUR. ADE II 28 l.19, l.46 */
export function ordresDApprocher(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie, lieu: IdDeLieu, routes: readonly MapRoute[]): OrdreDeCampagne[] {
  const voisines = [...new Set(routes.map((r) => otherEnd(r, lieu)))].filter((l) => seApproche(s, c, l));
  return [...voisines.flatMap((l) => APPROCHES.map((verbe): OrdreDeCampagne => ({ verbe, lieu: l }))),
    ...(c.assiege !== undefined && seApproche(s, c, lieu) ? [{ verbe: 'infiltrer' as const, lieu }] : [])];
}

/** Les ordres que la compagnie `c` reçoit pour les lieux à portée de son camp (`lieuxAPortee`) : sortir à chacun de ceux où l'on sort (`seParcourt`), ou en guetter les abords, et porter
 *  son camp à chacun de ceux qui l'accueillent (`accueille`) ; aucun sans `ReglageDuTour.depuisLeCamp`. PUR. MyEdO/game#7875 */
export function ordresDuCamp(s: Jeu, c: Compagnie): OrdreDeCampagne[] {
  const portee = lieuxAPortee(s, c, conditionCtxDe(s, c.id));
  return [
    ...portee.filter(seParcourt).flatMap(({ id: lieu }): OrdreDeCampagne[] => [{ verbe: 'sortir', lieu }, { verbe: 'embusquer', lieu }]),
    ...portee.filter((p) => accueille(p, c)).map(({ id: lieu }): OrdreDeCampagne => ({ verbe: 'camper', lieu })),
  ];
}

/** Les ordres que la compagnie `compagnie` peut recevoir : tenir, travailler (`travailOffert`), rejoindre les hommes de son lieu (`peutRejoindreSonLieu`), guetter chaque route ouverte de son lieu qui
 *  se guette (`seGuette`), approcher une place (`ordresDApprocher`), pister chaque compagnie qu'elle peut suivre (`seSuit`), et voyager par chaque route ouverte de son
 *  lieu (`routesOuvertes`) de chaque façon (`faconsDeLaCompagnie`), l'allure absente ; d'un camp (`ReglageDuTour.depuisLeCamp`), à la place des ordres de la route, ceux de sa portée (`ordresDuCamp`), et tenir seul hors de lui. */
export function ordresPossibles(s: Jeu, compagnie: IdDeCompagnie): OrdreDeCampagne[] {
  const c = compagnieParId(s, compagnie);
  const lieu = c?.position?.lieu;
  if (lieu === undefined) return [TENIR];
  const pistes = s.compagnies.filter(seSuit(s, c!)).map((x): OrdreDeCampagne => ({ verbe: 'pister', proie: x.id }));
  const surPlace = [TENIR, ...(travailOffert(s, compagnie) ? [TRAVAILLER] : []), ...pistes, ...(peutRejoindreSonLieu(s, c!) ? [REJOINDRE] : []), ...(peutAssaillir(s, c!) ? [ASSAILLIR] : [])];
  const camp = campDe(s, c!);
  if (camp !== undefined) return camp === lieu ? [...surPlace, ...ordresDuCamp(s, c!)] : [TENIR];
  const routes = routesOuvertes(s, compagnie)(lieu);
  return [...surPlace, ...routes.filter((r) => seGuette(s, c, r)).map((r): OrdreDeCampagne => ({ verbe: 'embusquer', route: r.id })), ...ordresDApprocher(s, c!, lieu, routes), ...routes.flatMap((r) => faconsDeLaCompagnie(s, compagnie, r, lieu)
    .map((facon): OrdreDeCampagne => ({ verbe: 'deplacer', route: r.id, vers: { lieu: otherEnd(r, lieu) }, ...facon })))];
}

/** Les ordres `a` et `b` sont-ils le même : même verbe, pour un guet même route ou même lieu, pour une approche, une sortie ou un camp même lieu, pour une piste même proie, et pour une marche, même route vers le même lieu au même mode, sur le même bateau ;
 *  l'allure n'y entre pas (plan § 3.17, § 3.18). */
export const memeOrdre = (a: OrdreDeCampagne, b: OrdreDeCampagne): boolean =>
  'lieu' in a ? b.verbe === a.verbe && 'lieu' in b && a.lieu === b.lieu : a.verbe === 'embusquer' ? b.verbe === 'embusquer' && !('lieu' in b) && a.route === b.route : a.verbe === 'pister' ? b.verbe === 'pister' && a.proie === b.proie : a.verbe !== 'deplacer' ? b.verbe === a.verbe
    : b.verbe === 'deplacer' && a.route === b.route && a.mode === b.mode && a.bateau === b.bateau && a.vers.lieu === b.vers.lieu && a.vers.etablissement === b.vers.etablissement;

/** Le tour déclaré : un réglage et un tour ; sinon le refus. */
export const refusSansTour = (s: Jeu): RaisonDuRefus | null => (s.reglageDuTour && s.tourDeCampagne ? null : { motif: 'aucunTour' });

/** L'allure `heures` est-elle refusée sur la carte `carte` : un entier hors de [1, `maxHoursPerDay`]. LDB 51 l.195 */
export const allureRefusee = (heures: number, carte: WorldMap | null): boolean =>
  !Number.isInteger(heures) || heures < 1 || heures > maxHoursPerDay(carte);

/** Refus du verbe `ordonner` : aucun tour déclaré, en combat, sous une fenêtre autre que l'écran du lieu et la carte
 *  qui tient la main (`surfaceTientLaMain`, MyEdO/game#5221, plan du lot B § « Ronde 2 du juge », G11), tour révélé,
 *  compagnie inconnue, la compagnie du groupe tant que son site est ouvert, compagnie occupée ce tour par une offre
 *  (`OCCUPER_LE_TOUR`), en route (son trajet la mène), sans membre vivant, hors carte, travail hors d'un lieu habité
 *  (`estHabite`, Lustria 83 l.100, valeur maison MyEdO/game#6083) ou d'une compagnie qui assiège son lieu (`Compagnie.assiege`), tout autre ordre que travailler tant
 *  qu'elle est retenue au travail (`retenueAuTravail`), guet d'une vaincue (`Compagnie.vaincue`), approche déjà
 *  tentée ou sans éclaireur (`refusDApprocher`), piste sans pisteur (`refusSansPisteur`), allure refusée (`allureRefusee`), marche refusée par une route connue de son lieu (`routesCliquables`, son accès réservé d'abord, puis
 *  `refusDeLaMarche`, passage compris), sortie refusée par le premier pas vers son lieu (`refusDeSortir`), ou ordre hors de l'offre (`ordresPossibles`) ; `null` : l'ordre est donné. PUR. MyEdO/game#7147 */
export const refusDOrdonner = (s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, ordre: OrdreDeCampagne): RaisonDuRefus | null =>
  surFichesFigees(effectifDeLaCompagnie(s, compagnie), () => jugerLOrdre(s, compagnie, ordre));

function jugerLOrdre(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, ordre: OrdreDeCampagne): RaisonDuRefus | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (surfaceTientLaMain(s, 'ecranDuLieu', 'carteDuMonde', 'preparatifs')) return { motif: 'mainTenue' };
  if (s.tourDeCampagne!.rencontres.length) return { motif: 'tourRevele' };
  const c = compagnieParId(s, compagnie);
  if (!c) return { motif: 'compagnieHorsDeLaPartie' };
  if (s.site?.lieu && compagnie === s.compagnieDuGroupe) return { motif: 'siteDejaOuvert' };
  const recu = s.tourDeCampagne!.ordres[compagnie];
  if (recu?.verbe === 'tenir' && recu.occupee) return { motif: 'compagnieOccupee', compagnie: dataLabel(c.label) };
  if (s.tourDeCampagne!.trajets[compagnie]) return { motif: 'compagnieEnRoute', compagnie: dataLabel(c.label) };
  if (!aUnMembreVivant(s, compagnie)) return { motif: 'compagnieSansVivant', compagnie: dataLabel(c.label) };
  if (!c.position || !noeudDe(s.worldMap, c.position)) return { motif: 'compagnieHorsCarte', compagnie: dataLabel(c.label) };
  if (ordre.verbe === 'travailler' && !estHabite(s.worldMap, garanti(lieuDuGroupe(s, compagnie), compagnie, 'lieu de la compagnie'), catalogueDu(s))) return { motif: 'horsAgglomeration', compagnie: dataLabel(c.label) };
  if (ordre.verbe === 'travailler' && c.assiege !== undefined) return { motif: 'devantLaPlace', compagnie: dataLabel(c.label) };
  if (ordre.verbe !== 'travailler' && retenueAuTravail(s, compagnie)) return { motif: 'retenueAuTravail', compagnie: dataLabel(c.label) };
  if (ordre.verbe === 'embusquer' && c.vaincue) return { motif: 'compagnieVaincue', compagnie: dataLabel(c.label) };
  const approche = estUneApproche(ordre) && placeById(s.worldMap!, ordre.lieu) ? refusDApprocher(s, c, ordre.verbe, ordre.lieu) : null;
  if (approche) return approche;
  if (ordre.verbe === 'deplacer' && ordre.heuresParJour !== undefined && allureRefusee(ordre.heuresParJour, s.worldMap)) {
    return { motif: 'allureRefusee', heures: ordre.heuresParJour, max: maxHoursPerDay(s.worldMap) };
  }
  const sansPisteur = ordre.verbe === 'pister' ? refusSansPisteur(s, compagnie) : null;
  if (sansPisteur) return sansPisteur;
  const lieu = c.position.lieu;
  const ctx = conditionCtxDe(s, compagnie);
  const route = ordre.verbe === 'deplacer' && s.worldMap ? routesCliquables(s.worldMap, lieu, ctx).find((r) => r.route.id === ordre.route)?.route : undefined;
  const ferme = route && refusDAcces(route, ctx);
  if (ferme) return ferme;
  const refus = route && ordre.verbe === 'deplacer' ? refusDeLaMarche(s, compagnie, route, lieu, ordre.mode, ordre.heuresParJour, undefined, ordre.bateau) : null;
  if (refus) return refus;
  if (!ordresPossibles(s, compagnie).some((o) => memeOrdre(o, ordre))) return { motif: (campDe(s, c) ?? lieu) === lieu ? 'ordreNonOffert' : 'horsDuCamp' };
  return quitteLeCamp(ordre) ? refusDeSortir(s, compagnie, lieu, ordre.lieu) : null;
}

/** Le refus d'aller de `depuis` au lieu `vers` sur l'ordre de la compagnie `id` : aucun chemin ne lui est ouvert (`cheminVers`), et la marche de la première route
 *  qui y mène dit pourquoi (`refusDeLaMarche`) ; `null` : elle y va. PUR. MyEdO/game#7875 */
export function refusDeSortir(s: Jeu, id: IdDeCompagnie, depuis: IdDeLieu, vers: IdDeLieu): RaisonDuRefus | null {
  if (cheminVers(s, id, depuis, vers, undefined).length) return null;
  const ctx = conditionCtxDe(s, id);
  const pas = distancesDepuis(depuis, (l) => arcsDesRoutes(routesConnues(s.worldMap!, l, ctx), l, (r) => kmDeLaRoute(s.worldMap, r))).premierPas.get(vers);
  return (pas && refusDeLaMarche(s, id, pas, depuis, pas.modes[0])) ?? { motif: 'ordreNonOffert' };
}
