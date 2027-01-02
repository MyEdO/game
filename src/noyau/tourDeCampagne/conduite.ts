import type { Compagnie, Jeu } from '../etat';
import { enceinteDuLieu } from '../constructionsDuLieu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { ButDeCampagne } from '../../engine/butsDeCampagne';
import type { ConditionCondCtx } from '../../data/schemas/grammaire/campagne';
import { ciblesDuGrief, griefsDuMonde, leseDuSite } from '../griefs';
import { surFichesFigees } from '../../engine/fichesFigees';
import { compagnieParId, effectifDeLaCompagnie, hommesDebout, membresDebout, menaceDe } from '../compagnies';
import { valeurDeLaBande } from '../valeurDuCombattant';
import { lieuPretendu } from '../pretentions';
import { arcsDesRoutes, distancesDepuis, otherEnd, routesFrom } from '../routesDuPlan';
import { kmDeLaRoute } from '../mesureDesRoutes';
import { placeById, profilDeVoyageDeLaRoute } from '../worldMap';
import { saisonDeLaRoute } from '../meteoDeLaRoute';
import type { MapRoute } from '../worldMap';
import { vitesseAPied } from '../devisDeTrajet';
import { minuteDeMarche } from '../voyageursDuTrajet';
import { toBrass } from '../../engine/money';
import { unitesDuTrapping } from '../../engine/items/inventaire';
import { garanti } from '../../lib/garanti';
import type { CheminDuNegoce } from '../negoceDesCompagnies';
import { lieuxDeLObjet } from '../lieuFlow';
import type { Preparatif } from '../preparatifs';
import { previsionsDeTrajet } from '../previsionsDeTrajet';
import type { TronconPaye } from '../previsionsDeTrajet';
import { livraisonDe } from '../convoi';
import { gagesAVenir } from '../gages';
import { objectifsEnCours } from '../partyFlow';
import { impunite, lieuxAPatrouiller } from '../justiceDuTour';
import { chassesDe, lieuxDeLaCible } from '../mandats';
import { refDeLieuDe } from '../../data/schemas/grammaire/lieu';
import { poidsDerriereLesMurs } from '../placeAssiegee';
import { regardDe } from '../vueDesBandes';
import type { ForcesHostiles } from './forces';
import { aSaPlaceAuLieu } from './presence';
import { faconsDeLaCompagnie, devisDeMarche, routesOuvertes, marcheSurLeChamp, type FaconDeMarcher } from './marche';
import { joursDuTour } from './reglage';
import { memoParIdentite, memoParValeur } from '../../lib/memoParIdentite';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Le chemin de la compagnie `c`, à l'allure de son profil, d'un lieu à un autre (`routesDe`), ses passages et ses péages prévus
 *  (`previsionsDeTrajet`), chaque trajet lu une fois. PUR. MyEdO/game#7625 */
export function cheminDuNegoce(s: Jeu & CatalogueDeLaPartie, c: Compagnie): CheminDuNegoce {
  const heures = c.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres?.heuresParJour;
  const routes = routesDe(s, c.id, heures);
  const chemins = memoParValeur((depuis: IdDeLieu) => {
    const { cheminVers } = routes(depuis);
    return memoParValeur((vers: IdDeLieu) => {
      const aller = cheminVers(vers);
      const { passages, peages } = previsionsDeTrajet(s, { compagnie: c.id }, { aller, sejour: 0, retour: [] });
      return { cout: passages + peages, routes: aller.map(({ route }) => route) };
    });
  });
  return (depuis, vers) => chemins(depuis)(vers);
}

/** Les lieux des recherchés que chasse la compagnie `id` (`lieuxDeLaCible`). PUR. MyEdO/game#7467 */
export const lieuxDesChasses = (s: Jeu, id: IdDeCompagnie): IdDeLieu[] => chassesDe(s, id).flatMap(({ objectif }) => lieuxDeLaCible(s, objectif) ?? []);

/** Les ids des objets que cherche la compagnie `id` : ceux que ses objectifs en cours lui demandent de détenir (Condition
 *  `hasItem`). PUR. MyEdO/game#7312 */
export const objetsCherches = (s: Jeu, id: IdDeCompagnie): string[] =>
  objectifsEnCours(s, { compagnie: id }).flatMap(({ objectif: { when: quand } }) => (quand?.kind === 'hasItem' && quand.objet ? [quand.objet.id] : []));

/** La conduite que dérive la Condition `quand` d'un objectif sans conduite d'auteur : `grief` détenu, `explorer` les lieux
 *  de la carte dont la prise lèse sa faction (`leseDuSite`) ; `position`, `defendre` son lieu, où elle marche et reste ;
 *  `hasItem`, `servir` aux lieux dont une offre donne l'objet (`lieuxDeLObjet`) ; une livraison (`livraisonDe`), celle de
 *  l'objet tant que la compagnie `id` ne le porte pas, puis celle du lieu ; `undefined` pour tout autre. PUR.
 *  MyEdO/game#7113 ; MyEdO/game#7216 ; MyEdO/game#7312 */
export function conduiteDuQuand(s: Jeu, id: IdDeCompagnie, quand: ConditionCondCtx | undefined, cat: Catalogue = catalogueDuProcessus()): { but: ButDeCampagne; lieux: IdDeLieu[] } | undefined {
  const livraison = livraisonDe(quand);
  if (livraison) {
    const porte = unitesDuTrapping(effectifDeLaCompagnie(s, id), livraison.objet, cat) >= livraison.nombre;
    return porte ? { but: 'defendre', lieux: [livraison.vers] } : { but: 'servir', lieux: [...lieuxDeLObjet(s, livraison.objet)] };
  }
  if (quand?.kind === 'grief' && quand.detenu) return { but: 'explorer', lieux: s.worldMap!.places.map((p) => p.id).filter((l) => leseDuSite(s, l) === quand.lese.id) };
  if (quand?.kind === 'position') return { but: 'defendre', lieux: [refDeLieuDe(quand.lieu).lieu] };
  if (quand?.kind === 'hasItem' && quand.objet) return { but: 'servir', lieux: [...lieuxDeLObjet(s, quand.objet.id)] };
  return undefined;
}

/** Les hommes que vaut la compagnie `d` devant la compagnie `c` : ses membres debout (`hommesDebout`) ; d'une menace (`menaceDe`), au moins autant
 *  d'hommes de `c` qu'en fait sa valeur (`valeurDeLaBande`). Valeur maison du tour. PUR. MyEdO/game#5215 */
export function hommesFaceA(s: Jeu & CatalogueDeLaPartie, c: Compagnie, d: Compagnie): number {
  const siens = hommesDebout(s, c.id), hommes = hommesDebout(s, d.id);
  if (menaceDe(s, d) === undefined || siens === 0) return hommes;
  const valeur = (id: IdDeCompagnie) => valeurDeLaBande(membresDebout(s, id), s.catalogue);
  return Math.max(hommes, siens * valeur(d.id) / valeur(c.id));
}

/** Le rapport de forces de la compagnie `c` au lieu `lieu` : ses membres debout (`membresDebout`) sur la
 *  force hostile du lieu (`forcesHostiles`), garde comprise, comptée à son poids derrière ses murs (`poidsDerriereLesMurs`) à un lieu clos (`enceinteDuLieu`) où
 *  `c` n'a pas sa place (`aSaPlaceAuLieu`) ; infini sans force
 *  hostile. Valeur maison du tour. PUR. MyEdO/game#5956 ; MyEdO/game#7566 ; MyEdO/game#7632 */
export const rapportDesHommes = (s: Jeu & CatalogueDeLaPartie, c: Compagnie, forces: ForcesHostiles, lieu: IdDeLieu): number => {
  const adverse = (forces.compagnies.get(lieu) ?? 0) + (forces.gardes.get(lieu) ?? 0);
  if (adverse === 0) return Infinity;
  const clos = enceinteDuLieu(s, placeById(s.worldMap!, lieu)) !== undefined && !aSaPlaceAuLieu(s, c, lieu);
  return hommesDebout(s, c.id) / (clos ? adverse * poidsDerriereLesMurs(s, [c.id], lieu) : adverse);
};

/** Le rapport de forces de la compagnie `c` au lieu `lieu` (`rapportDesHommes`), borné à 1. PUR. MyEdO/game#5956 */
export const rapportDeForces = (s: Jeu & CatalogueDeLaPartie, c: Compagnie, forces: ForcesHostiles, lieu: IdDeLieu): number =>
  Math.min(1, rapportDesHommes(s, c, forces, lieu));

/** Le lieu `lieu` se gagne-t-il en saison pour la compagnie `c` : elle s'y tient, ou l'une au moins de ses routes a son
 *  profil de voyage à l'une de ses saisons propices (`saisonsPropices`), ou n'en compte pas. PUR. Lustria 83 l.21 */
const enSaison = (s: Jeu & CatalogueDeLaPartie, c: Compagnie, lieu: IdDeLieu): boolean => c.position?.lieu === lieu || routesFrom(s.worldMap!, lieu).some((r) => {
  const profil = profilDeVoyageDeLaRoute(s.worldMap, r.id, s.catalogue);
  return profil.saisonsPropices?.some((id) => id === saisonDeLaRoute(s, r.id, s.catalogue).id) ?? true;
});

/** La valeur d'un lieu candidat pour chaque but : `conquerir` et `chasser`, le rapport de forces (`rapportDeForces`) ;
 *  `defendre`, 2 à un lieu où se trouve, ou vers lequel marche, une force hostile (`forcesHostiles`), 1 sinon ;
 *  `chasser` sans force hostile, 1 au lieu d'un recherché (`lieuxDesChasses`), sinon l'éveil du Guet (`lieuxAPatrouiller`) ; `explorer`, 1 en saison (`enSaison`), 0 sinon ; `commercer`, `servir`, `detrousser`,
 *  `patrouiller` et `replier`, 1 ; `sevir`, l'impunité du lieu (`impunite`). Valeurs maison du tour.
 *  MyEdO/game#5956, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7129 */
export const VALEURS: Record<ButDeCampagne, (s: Jeu & CatalogueDeLaPartie, c: Compagnie, forces: ForcesHostiles, lieu: IdDeLieu) => number> = {
  conquerir: rapportDeForces,
  defendre: (_s, _c, forces, lieu) => (forces.compagnies.has(lieu) ? 2 : 1),
  chasser: (s, c, forces, lieu) => (forces.compagnies.has(lieu) ? rapportDeForces(s, c, forces, lieu) : lieuxDesChasses(s, c.id).includes(lieu) ? 1
    : garanti(lieuxAPatrouiller(s, c, [lieu]).get(lieu), lieu, 'délit récent du lieu')),
  explorer: (s, c, _forces, lieu) => (enSaison(s, c, lieu) ? 1 : 0),
  commercer: () => 1,
  servir: () => 1,
  sevir: (s, _c, _forces, lieu) => impunite(s, lieu),
  detrousser: () => 1,
  patrouiller: () => 1,
  replier: () => 1,
};

/** Les lieux que vise la compagnie `c` levée pour un grief (`Compagnie.pilotage.grief`) : pour chaque compagnie que le
 *  grief poursuit (`ciblesDuGrief` : qui le détient, qui l'a pris, chacune dans sa portée), celui où elle se tient, ou le
 *  bout de son trajet (comme `forcesHostiles`, à ce que `c` voit ou se rappelle), tant que le grief vit, détenu, et désigne lésée la faction de `c` ;
 *  `undefined` : aucun motif actif. PUR. Lustria 85 l.27, l.39, l.45, l.51 ; MyEdO/game#6501 ; MyEdO/game#7023 */
export function lieuxDuGrief(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): IdDeLieu[] | undefined {
  const uid = c.pilotage?.grief?.objet;
  const g = uid === undefined ? undefined : griefsDuMonde(s).find((x) => x.objet.uid === uid);
  const cibles = g && g.grief.lese === c.faction ? ciblesDuGrief(s, g) : [];
  if (!cibles.length) return undefined;
  const regard = regardDe(s, c);
  return [...new Set(cibles.flatMap((id) => {
    const cible = compagnieParId(s, id);
    const r = cible && regard(cible);
    return r && !r.vue ? [r.partie ? undefined : r.souvenir?.lieu] : [cible?.position?.lieu, s.tourDeCampagne?.trajets[id]?.vers.lieu];
  }))].filter((x): x is IdDeLieu => x !== undefined);
}

/** Le foyer de la mission qui a levé la compagnie `c`, un grief (`pilotage.grief`) ou une prétention (`pilotage.pretention`) ; `undefined` : aucune. PUR. */
export const foyerDeLaMission = ({ pilotage }: Compagnie): IdDeLieu | undefined => pilotage?.grief?.site ?? pilotage?.pretention?.site;

/** Les lieux que vise la mission de la compagnie `c` : ceux de son grief (`lieuxDuGrief`), ou celui qu'elle vient prendre ou garde (`lieuPretendu`) ;
 *  `undefined` : aucune mission active. PUR. */
export function lieuxDeLaMission(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): IdDeLieu[] | undefined {
  const pretendu = lieuPretendu(s, c);
  return lieuxDuGrief(s, c) ?? (pretendu === undefined ? undefined : [pretendu]);
}

/** La mission de la compagnie `c` est-elle finie : plus un lieu à viser (`lieuxDeLaMission`). PUR. */
export const missionFinie = (s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): boolean => foyerDeLaMission(c) !== undefined && lieuxDeLaMission(s, c) === undefined;

/** Le mode où l'IA fait voyager la compagnie `id` par la route `route` depuis `depart`, à l'allure `heuresParJour` : parmi
 *  ses modes et sur ses bateaux (`faconsDeLaCompagnie`), l'arrivée la plus tôt (`minuteDeMarche` au plan du devis, `devisDeMarche`), puis le passage
 *  le moins cher, puis l'ordre des modes. Plan § 3.18 ; aucun dé. PUR. */
export function faconDeLIA(s: Jeu, id: IdDeCompagnie, route: MapRoute, depart: IdDeLieu, heuresParJour: number | undefined, aPied: number): FaconDeMarcher {
  const cles = faconsDeLaCompagnie(s, id, route, depart, heuresParJour, aPied).map((facon) => {
    const { plan, hours, passage } = devisDeMarche(s, id, route, depart, facon.mode, heuresParJour, aPied, facon.bateau);
    return { facon, arrivee: minuteDeMarche(garanti(plan, route.id, 'plan du mode ouvert').travelMinutes / 60, hours), prix: passage?.cost ? toBrass(passage.cost) : 0 };
  });
  const [meilleur] = cles.sort((a, b) => a.arrivee - b.arrivee || a.prix - b.prix);
  return garanti(meilleur, route.id, 'mode de la route ouverte').facon;
}

/** Pour chaque lieu `depuis`, les distances en kilomètres de la compagnie `id` depuis lui par ses routes ouvertes (`routesOuvertes`,
 *  `distancesDepuis`), et `cheminVers` : son chemin jusqu'à un lieu, au plus court, chaque route aux jours et au prix du
 *  passage de sa marche au mode de l'IA (`faconDeLIA`), aucun jour à celle qu'elle fait sur-le-champ (`marcheSurLeChamp`) ;
 *  vide sans chemin. Une route partagée par deux chemins, d'où qu'ils partent, se devise une fois. PUR. MyEdO/game#5982 */
export function routesDe(s: Jeu, id: IdDeCompagnie, heuresParJour?: number) {
  const aPied = vitesseAPied(s, { compagnie: id });
  const ouvertes = routesOuvertes(s, id, aPied);
  const tronconDepuis = memoParValeur((ici: IdDeLieu) => memoParIdentite((route: MapRoute): TronconPaye => {
    const vers = otherEnd(route, ici);
    const { mode, bateau } = faconDeLIA(s, id, route, ici, heuresParJour, aPied);
    const { plan, passage, peages, etapes, contourne } = devisDeMarche(s, id, route, ici, mode, heuresParJour, aPied, bateau);
    return { route, mode, ...(bateau ? { bateau } : {}), vers, jours: marcheSurLeChamp(s, id, route, vers) ? 0 : garanti(plan, route.id, 'plan de la route ouverte').days, passage: passage?.cost ? toBrass(passage.cost) : 0, billet: passage?.billet, peages, etapes, contourne };
  }));
  return (depuis: IdDeLieu, arrivee?: IdDeLieu) => {
    const atteints = distancesDepuis(depuis, (l) => arcsDesRoutes(ouvertes(l), l, (r) => kmDeLaRoute(s.worldMap, r)), undefined, arrivee);
    const cheminVers = (cible: IdDeLieu): TronconPaye[] => {
      const chemin: TronconPaye[] = [];
      for (let ici = cible; ici !== depuis;) {
        const route = atteints.precedent.get(ici);
        if (!route) return [];
        ici = otherEnd(route, ici);
        chemin.unshift(tronconDepuis(ici)(route));
      }
      return chemin;
    };
    return { ...atteints, cheminVers };
  };
}

/** Les routes de la compagnie `id` depuis le seul lieu `depuis` (`routesDe`). */
export const routesDepuis = (s: Jeu, id: IdDeCompagnie, depuis: IdDeLieu, heuresParJour?: number) => routesDe(s, id, heuresParJour)(depuis);

/** Le chemin de la compagnie `id` depuis `depuis` jusqu'au lieu `cible` (`routesDe`), sans chercher au-delà. */
export const cheminVers = (s: Jeu, id: IdDeCompagnie, depuis: IdDeLieu, cible: IdDeLieu, heuresParJour: number | undefined): TronconPaye[] =>
  routesDe(s, id, heuresParJour)(depuis, cible).cheminVers(cible);

/** La part de ses vivres sous laquelle une compagnie se ravitaille avant de partir. Valeur maison MyEdO/game#7616 */
export const PART_DES_VIVRES = 1 / 2;

/** Ce que la compagnie `id` prévoit avant de marcher vers le motif `motif`, le sien par défaut : les prévisions
 *  (`previsionsDeTrajet`) du chemin du lieu du motif (`cheminVers`), d'un tour sur place et, hors repli, du retour ; l'argent
 *  qu'elle garde (`frais`), ses passages, ses péages, les gages de ses gens d'ici à son arrivée, un tour au moins (`gagesAVenir`), et la réserve de son profil (`ordres.reserve`), et les notes de ses haltes
 *  (`auberges`) ; et des
 *  sortes que son profil juge indispensables (`ordres.preparation`), dans son ordre, leurs `preparatifs`. `undefined` sans
 *  profil qui en juge. PUR. MyEdO/game#5602 */
export function previsionsDeLIA(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, motif = compagnieParId(s, id)?.pilotage?.motif): { preparatifs: Preparatif[]; frais: number; auberges: number } | undefined {
  const c = compagnieParId(s, id);
  const depuis = c?.position?.lieu;
  const ordres = c?.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres;
  if (depuis === undefined || !motif || !ordres?.preparation?.length) return undefined;
  const preparation = ordres.preparation;
  const gens = effectifDeLaCompagnie(s, id);
  return surFichesFigees(gens, () => {
    const { jours, preparatifs, passages, peages, auberges } = previsionsDeTrajet(s, { compagnie: id }, {
      aller: cheminVers(s, id, depuis, motif.cible.lieu, ordres.heuresParJour), sejour: joursDuTour(s),
      retour: motif.but === 'replier' ? [] : cheminVers(s, id, motif.cible.lieu, depuis, ordres.heuresParJour),
    });
    const { total } = gagesAVenir({ party: gens, gameTime: s.gameTime, catalogue: s.catalogue }, Math.max(jours, joursDuTour(s)));
    return { preparatifs: preparation.flatMap((sorte) => preparatifs.filter((p) => p.sorte === sorte)), frais: Math.ceil(passages + peages + toBrass(total) + (ordres.reserve ?? 0)), auberges: Math.ceil(auberges) };
  });
}

/** Les buts qu'une bande de l'IA ne sert que chez elle, sous `ReglageDuTour.depuisLeCamp`. Valeur maison. MyEdO/game#7875 */
export const BUTS_DU_CAMP: readonly ButDeCampagne[] = ['commercer', 'servir', 'sevir', 'replier'];
