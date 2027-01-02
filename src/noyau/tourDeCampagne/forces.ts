import type { Compagnie, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { BUTS_DE_CAMPAGNE } from '../../engine/butsDeCampagne';
import type { ButDeCampagne } from '../../engine/butsDeCampagne';
import { cranEntre, memeVille, relationsDe } from '../../engine/factions';
import { compagnieParId, effectifDeLaCompagnie, enLice, herosPlaces, estUnLieuDeSaFaction, hommesDebout, membresARefaire } from '../compagnies';
import { arcsDesRoutes, distancesDepuis, otherEnd } from '../routesDuPlan';
import { kmDeLaRoute } from '../mesureDesRoutes';
import { placeById, villeDuLieu } from '../worldMap';
import type { MapRoute } from '../worldMap';
import { nourrieAuLieu, retenueAuTravail, sansLeSou } from '../travailDesCompagnies';
import { conditionCtxDe, prixHorsChoix } from '../bourseFlow';
import { vitesseAPied } from '../devisDeTrajet';
import type { Conduite } from '../../data/schemas/grammaire/campagne';
import { toBrass } from '../../engine/money';
import { walkFlow } from '../../engine/flowCore';
import { gabaritDObjet } from '../../engine/items/gabarit';
import { trappingDuCatalogue } from '../../engine/items/naissance';
import type { OffreDEtablissement } from '../../data/schemas/grammaire/offre';
import { garanti } from '../../lib/garanti';
import { surFichesFigees } from '../../engine/fichesFigees';
import { tableTotale } from '../../lib/tableTotale';
import { montantAuSoldeDeLObjectif } from '../effets/objectifs';
import { debouchesDesPrises } from '../merchantFlow';
import { lieuxDuNegoce } from '../negoceDesCompagnies';
import { contratsOuverts, lieuxDeLObjet, lieuxDesContrats, offresDesObjets } from '../lieuFlow';
import { lieuDeRecrutement } from '../recrutement';
import { placeDansLesSacs } from '../convoi';
import { objectifsEnCours } from '../partyFlow';
import { delitsDe, lieuxAPatrouiller } from '../justiceDuTour';
import { attacheDeLEquipe } from '../equipes';
import { lieuxDeLaCible } from '../mandats';
import { siteAFouiller } from '../sites';
import { presenceDuGuet } from '../../engine/effectifs';
import { comblerait, enseigneDeLaGarde } from '../garde';
import { estLibre } from '../franches';
import { APPROCHES } from '../approches';
import { gardesSues, observatrice } from '../renseignement';
import { aFaireAuCamp } from '../affairesDuCamp';
import { campDe, lieuxAPortee, seParcourt } from '../camps';
import { seBattent } from '../hostilites';
import { conduiteDuSiege, peutSortir, pourraitAffamer } from '../placeAssiegee';
import { mondeVuPar, regardDe } from '../vueDesBandes';
import { seRallie, guetATenir, proieDuGrief } from './croisements';
import {
  tenanteDuLieu,
  aPrendre,
  aSaPlaceAuLieu,
  aUnMembreDebout,
  enRepit,
  tenuParUnHostile,
} from './presence';
import {
  lieuxDesChasses,
  cheminDuNegoce,
  objetsCherches,
  faconDeLIA,
  foyerDeLaMission,
  lieuxDeLaMission,
  missionFinie,
  conduiteDuQuand,
  BUTS_DU_CAMP,
  hommesFaceA,
  rapportDeForces,
  VALEURS,
} from './conduite';
import type { OrdreDeCampagne, MotifDeLIA } from './etat';
import { butsDe, choixDePolitiqueDe } from '../profilsDeCompagnie';
import { TENIR, TRAVAILLER, ASSAILLIR, REJOINDRE } from './reglage';
import { refusDOrdonner } from './ordres';
import { routesOuvertes } from './marche';
import { releveDesVivres, ravitaillement } from './intendance';
import { seFouilleALaBataille } from './visite';

/** Les hommes hostiles à une compagnie, lieu par lieu : ceux des compagnies, et ceux des gardes (`forcesHostiles`). */
export interface ForcesHostiles { readonly compagnies: ReadonlyMap<IdDeLieu, number>; readonly gardes: ReadonlyMap<IdDeLieu, number> }

/** La force hostile de chaque lieu pour la compagnie `c`. `compagnies` : les hommes (`hommesFaceA`) des compagnies en lice
 *  (`enLice`) qui se trouvent à ce lieu, ou y marchent (le bout de la route de leur trajet, `TrajetDuTour.vers`), et qui
 *  s'y battent avec elle (`seBattent`). Un lieu absent n'en a aucune. À un lieu qui en a une s'ajoutent les membres
 *  debout des compagnies en lice qui s'y trouvent ou y marchent, qui ne s'y battent pas avec `c`, et qui se rallient
 *  (`seRallie`) aux compagnies hostiles du lieu contre `c`. `gardes` : les hommes qu'elle sait (`gardesSues`) à chaque lieu dont la garde (`enseigneDeLaGarde`)
 *  s'y battrait avec elle, qui n'en sortent pas. Des compagnies, celles que `c` voit, et celles dont elle se souvient où elle les a vues (`regardDe`, MyEdO/game#7875). PUR. MyEdO/game#5956 ; MyEdO/game#7129 ; MyEdO/game#7191 ; MyEdO/game#7672 */
export function forcesHostiles(s: Jeu & CatalogueDeLaPartie, c: Compagnie): ForcesHostiles {
  const battent = seBattent(s);
  const { trajets } = s.tourDeCampagne!;
  const regard = regardDe(s, c);
  const enJeu = s.compagnies.flatMap((x): { h: Compagnie; debout: number; lieux: ReadonlySet<IdDeLieu> }[] => {
    if (x.id === c.id) return [];
    const r = regard(x);
    if (!r.vue) return r.souvenir && r.souvenir.effectif > 0 && !r.partie ? [{ h: x, debout: r.souvenir.effectif, lieux: new Set([r.souvenir.lieu]) }] : [];
    return enLice(s, x) ? [{ h: x, debout: hommesFaceA(s, c, x), lieux: new Set([x.position?.lieu, trajets[x.id]?.vers.lieu].filter((l): l is IdDeLieu => l !== undefined)) }] : [];
  });
  const forces = new Map<IdDeLieu, number>();
  const adverses = new Map<IdDeLieu, Compagnie[]>();
  for (const { h, debout, lieux } of enJeu) {
    for (const l of lieux) {
      if (!battent(c, h, { lieu: l })) continue;
      forces.set(l, (forces.get(l) ?? 0) + debout);
      adverses.set(l, [...adverses.get(l) ?? [], h]);
    }
  }
  for (const { h: a, debout, lieux } of enJeu) {
    for (const l of lieux) {
      const auLieu = (x: Compagnie, y: Compagnie) => battent(x, y, { lieu: l });
      if (adverses.has(l) && !auLieu(c, a) && seRallie(s, auLieu)(a, adverses.get(l)!, [c])) forces.set(l, forces.get(l)! + debout);
    }
  }
  const sait = gardesSues(s, observatrice(s, c.id));
  const gardes = new Map((s.worldMap?.places ?? []).flatMap(({ id: lieu }): [IdDeLieu, number][] => {
    const garde = enseigneDeLaGarde(s, lieu);
    const hommes = garde && battent(c, garde, { lieu }) ? sait(lieu)?.hommes ?? 0 : 0;
    return hommes ? [[lieu, hommes]] : [];
  }));
  return { compagnies: forces, gardes };
}

/** La compagnie `id` porte-t-elle ce que l'offre `offre` du lieu `lieu` lui confie : l'Encombrement donné tient dans ses sacs
 *  (`placeDansLesSacs`), ou elle recrute là de quoi le porter (`lieuDeRecrutement`). PUR. LDB 61 l.5 ; MyEdO/game#7625 */
function convoiTenable(s: Jeu & CatalogueDeLaPartie, lieu: IdDeLieu, id: IdDeCompagnie, offre: OffreDEtablissement): boolean {
  const donnes: { objet: string; qty: number }[] = [];
  walkFlow(offre.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'giveTrapping' && n.effet.objet) donnes.push({ objet: n.effet.objet.id, qty: n.effet.count ?? 1 }); });
  const enc = donnes.reduce((n, { objet, qty }) => n + qty * (gabaritDObjet(objet, trappingDuCatalogue(s.catalogue), undefined, s.catalogue)?.enc ?? 0), 0);
  return enc <= placeDansLesSacs(s, id) || lieuDeRecrutement(s, lieu) !== undefined;
}

/** Les contrats ouverts au lieu `lieu` que l'IA prend pour la compagnie `c` (`contratsOuverts`) : ceux dont le solde vaut au
 *  moins le `contratMin` de son profil, le prix de l'offre déduit, tous sans lui ; un contrat sans montant ne vaut rien ; un convoi, ceux dont ses sacs
 *  portent la cargaison, ou des bras recrutés au lieu (`convoiTenable`). MyEdO/game#7018 ; MyEdO/game#7625 ; DSLF 105 l.43 */
export function contratsRetenus(s: Jeu & CatalogueDeLaPartie, lieu: IdDeLieu, c: Compagnie): ReturnType<typeof contratsOuverts> {
  const min = c.pilotage && s.profilsDeCompagnie[c.pilotage.profil]?.ordres?.contratMin;
  const ouverts = contratsOuverts(s, lieu, c.id).filter(({ offre }) => convoiTenable(s, lieu, c.id, offre));
  if (min === undefined || !ouverts.length) return ouverts;
  const porteur = effectifDeLaCompagnie(s, c.id).find((h) => !h.dead)?.id;
  return ouverts.filter(({ offre }) => !walkFlow(offre.flow, (n) =>
    (n.kind === 'effet' && n.effet.type === 'setObjective' && (montantAuSoldeDeLObjectif(s, n.effet, porteur) ?? 0) - (offre.price ? toBrass(prixHorsChoix(s, offre.price, porteur).montant) : 0) >= min ? 'stop' : undefined)));
}

/** Un contrat que la compagnie `c` retient au lieu `lieu` (`contratsRetenus`) l'y attend-il : tous comptent, sauf l'exclusif qu'une
 *  autre, ordonnée avant elle ce tour-ci au même motif `servir`, y prend la première (`prendreUneOffre`). PUR. MyEdO/game#7625 */
function contratAPrendre(s: Jeu & CatalogueDeLaPartie, lieu: IdDeLieu, c: Compagnie): boolean {
  const devant = s.compagnies.filter((d) => d.id !== c.id && s.tourDeCampagne?.ordres[d.id] && d.pilotage?.motif?.but === 'servir' && d.pilotage.motif.cible.lieu === lieu);
  const pris = devant.flatMap((d) => contratsRetenus(s, lieu, d).slice(0, 1));
  return contratsRetenus(s, lieu, c).some(({ etablissement, offre }) => !offre.exclusif || !pris.some((p) => p.etablissement.id === etablissement.id && p.offre.id === offre.id));
}

/** Les lieux candidats de chaque but de la compagnie `c` parmi les lieux `lieux`, sous les forces hostiles `forces`
 *  (`forcesHostiles`) et les lieux `tenus` que visent ses objectifs en cours au but `defendre` : `conquerir`, ceux
 *  qu'elle peut prendre (`aPrendre`), sous `ordres.conquetesDeGuerre` ceux de qui est en guerre avec elle ; `defendre`, ceux qu'elle tient pour un objectif, et ceux qui portent une de ses
 *  places (`aSaPlaceAuLieu`) où se trouve, ou vers lesquels marche, une compagnie hostile, et, en dernier `recours`,
 *  toutes ses places ; `chasser`, ceux où se trouve, ou vers lesquels marche, une
 *  compagnie hostile, ceux d'un recherché qu'elle chasse (`lieuxDesChasses`), et, pour une faction de justice, ceux d'un délit récent (`lieuxAPatrouiller`) ; `explorer`, ceux dont le site offre encore une fouille (`siteAFouiller`) ; quand
 *  la fouille suit la bataille (`ReglageDuTour.fouille`), ceux où nulle force hostile ne se voit et que fouille qui sort de son camp (`fouillerSansCombat`), aucun sans camp ; `commercer`, ceux où elle négocierait (`lieuxDuNegoce`) ou vendrait ses prises (`debouchesDesPrises`), hors de son camp, où elle les vend quel que soit son ordre (`vendreSesPrises`) ; `servir`, ceux où un contrat l'attend (`lieuxDesContrats`, `contratAPrendre`), ou une
 *  offre qui donne un objet qu'elle cherche (`objetsCherches`, `offresDesObjets`) ;
 *  `sevir`, pour une faction à délits (`factions.delits`), ceux où le Guet veille (`presenceDuGuet`) ; `detrousser`, son lieu, quand elle y a un guet à tenir (`guetATenir`) ;
 *  `patrouiller`, des autres lieux de sa faction (`estUnLieuDeSaFaction`), la cible de sa patrouille en cours, sinon ceux où elle n'est jamais arrivée, sinon celui où elle est arrivée il y a le plus longtemps
 *  (faits `arrivee`), aucun sans le sou (`sansLeSou`), ni, hors d'une patrouille en cours, où elle comblerait un poste (`comblerait`) ;
 *  `replier`, son foyer, le lieu de la levée d'une réponse ou d'un prétendant (`foyerDeLaMission`), les lieux de
 *  sa faction (`estUnLieuDeSaFaction`), et, à membres à refaire (`membresARefaire`), ceux où elle sera nourrie
 *  (`nourrieAuLieu`).
 *  MyEdO/game#5956, MyEdO/game#5959, MyEdO/game#6112, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7129,
 *  MyEdO/game#7216, MyEdO/game#7224, MyEdO/game#7312, MyEdO/game#6335 */
const CANDIDATS: Record<ButDeCampagne, (s: Jeu & CatalogueDeLaPartie, c: Compagnie, lieux: readonly IdDeLieu[], forces: ForcesHostiles, recours: boolean, tenus: readonly IdDeLieu[]) => IdDeLieu[]> = {
  conquerir: (s, c, lieux) => {
    const guerre = s.profilsDeCompagnie[c.pilotage!.profil]?.ordres?.conquetesDeGuerre;
    const relations = guerre ? relationsDe(s) : undefined;
    const enGuerre = (l: IdDeLieu) => {
      const tenante = tenanteDuLieu(s, l);
      return tenante !== undefined && cranEntre(relations!, c, tenante) === 'guerre';
    };
    return lieux.filter((l) => aPrendre(s, c.faction, l) && (!guerre || enGuerre(l)));
  },
  defendre: (s, c, lieux, forces, recours, tenus) => lieux.filter((l) => tenus.includes(l) || ((recours || forces.compagnies.has(l)) && aSaPlaceAuLieu(s, c, l))),
  chasser: (s, c, lieux, forces) => {
    const appels = lieuxAPatrouiller(s, c, lieux);
    const chasses = lieuxDesChasses(s, c.id);
    return lieux.filter((l) => forces.compagnies.has(l) || appels.has(l) || chasses.includes(l));
  },
  explorer: (s, c, lieux, forces) => (s.reglageDuTour?.fouille ? (campDe(s, c) === undefined ? [] : lieux.filter((l) => l !== c.position?.lieu && !forces.compagnies.has(l) && !forces.gardes.has(l) && seFouilleALaBataille(s, l)))
    : lieux.filter((l) => siteAFouiller(s, garanti(placeById(s.worldMap!, l), l, 'lieu candidat')))),
  commercer: (s, c, lieux) => {
    const negoce = c.position ? lieuxDuNegoce(s, c.id, c.position.lieu, lieux, cheminDuNegoce(s, c)) : [];
    const debouches = debouchesDesPrises(s, c.id, lieux.filter((l) => l !== campDe(s, c)));
    return lieux.filter((l) => negoce.includes(l) || debouches.includes(l));
  },
  servir: (s, c, lieux) => {
    const aContrats = lieuxDesContrats(s);
    const cherches = objetsCherches(s, c.id);
    return lieux.filter((l) => (aContrats.includes(l) && contratAPrendre(s, l, c))
      || (cherches.some((o) => lieuxDeLObjet(s, o).includes(l)) && offresDesObjets(s, l, c.id, cherches).length > 0));
  },
  sevir: (s, c, lieux) => (delitsDe(s, c) ? lieux.filter((l) => presenceDuGuet(placeById(s.worldMap!, l), s.catalogue) !== undefined) : []),
  detrousser: (s, c, lieux) => lieux.filter((l) => l === c.position?.lieu && guetATenir(s, c) !== undefined),
  patrouiller: (s, c, lieux) => {
    const cible = c.pilotage!.motif?.but === 'patrouiller' ? c.pilotage!.motif.cible.lieu : undefined;
    if (sansLeSou(s, c.id) || (cible === undefined && comblerait(s, c))) return [];
    const siens = lieux.filter((l) => l !== c.position?.lieu && estUnLieuDeSaFaction(s, c, l));
    if (cible !== undefined && siens.includes(cible)) return [cible];
    const passages = new Map<string, number>(s.faitsDuTour.flatMap(({ rang, fait }) => (fait.genre === 'arrivee' && fait.compagnie.id === c.id ? [[fait.lieu.id, rang] as const] : [])));
    const dernier = (l: IdDeLieu) => passages.get(l) ?? -1;
    const plusAncien = Math.min(...siens.map(dernier));
    return siens.filter((l) => dernier(l) === plusAncien);
  },
  replier: (s, c, lieux) => {
    const aRefaire = membresARefaire(s, c.id).length > 0;
    return lieux.filter((l) => l === foyerDeLaMission(c) || estUnLieuDeSaFaction(s, c, l)
      || (aRefaire && nourrieAuLieu(s, c.id, garanti(placeById(s.worldMap!, l), l, 'lieu candidat'))));
  },
};

/** L'ordre que l'IA donne à la compagnie `id` sous son profil, et son motif : une compagnie franche libre (`estLibre`) et non vaincue tient ; au service d'un joueur (`Compagnie.sert`) et non vaincue, le sien, où elle se tient avec lui, sinon marcher vers lui, sans motif (MyEdO/game#7860) ; sans `ordres`, hors carte ou sans membre
 *  debout (`aUnMembreDebout`), ou cachée (`Compagnie.cachee`), tenir, sans motif ; retenue au travail (`retenueAuTravail`) sans être vaincue,
 *  travailler, sans motif ; sinon chaque lieu candidat d'un but (`CANDIDATS`) atteint par les routes ouvertes (`distancesDepuis`) vaut
 *  `poids × valeur ÷ (1 + km ÷ portee)`, sa valeur celle du but à ce lieu (`VALEURS`), et la plus grande utilité
 *  positive, égalité par l'ordre des buts (`BUTS_DE_CAMPAGNE`) puis par id du lieu, est son motif : marcher par la
 *  route du premier pas vers son lieu, à l'allure du profil (`ordres.heuresParJour`), ou, sur ce lieu même, guetter (`guetATenir`) au motif `detrousser` et tenir à tout autre ; sans
 *  utilité positive, tenir, sans motif. Ses membres debout sous `⌈effectif × ordres.seuilDeRepli⌉` (`depart` de son profil, à défaut `effectif`), ou à membres à
 *  refaire (`aRefaire`, `membresARefaire`), les poids sont `{ replier: 1 }`, et ses buts (`butsDe`) seulement sans
 *  refuge atteint ; d'un camp, la première, sans membre à refaire, sort d'abord fouiller à son poids d'`explorer` là où nul hostile ne se voit (MyEdO/game#7875). Vaincue à son lieu (`Compagnie.vaincue`), valeur maison du tour, plan § 3.13 étendu au lieu : son lieu
 *  sort de ses candidats, et elle se replie vers un refuge (`replier`), sinon vers l'abri le plus proche que ne tient pas
 *  un hostile (`tenuParUnHostile`), égalité par id, motif `replier`, sinon selon ses buts. Hors repli, elle n'entre dans aucun lieu dont la garde la surpasse sous
 *  `ordres.rapportMin`, et ses buts sont
 *  d'abord ceux des conduites de ses objectifs en cours (`objectifsEnCours`), d'auteur, `chasser` au lieu de leur recherché (`lieuxDeLaCible`), ou dérivée de leur Condition
 *  (`conduiteDuQuand`), au poids 1 chacun, les candidats d'un but restreints aux lieux que visent ses objectifs de ce but,
 *  si chacun en vise, ceux que visent ses objectifs au but `defendre` candidats de ce but sans place ni menace
 *  (`CANDIDATS`) ; sans motif de leur part, ceux de son profil
 *  (`butsDe`) ; sans motif d'eux non plus, le dernier `recours` de `defendre` à son poids de profil, ses places sans
 *  menace comprises (`CANDIDATS`). Un repli n'entre dans aucun lieu
 *  à compagnie hostile (`forcesHostiles`), de compagnie ou de garde, ni en chemin ni au bout ; le mode du premier pas est celui de `faconDeLIA`. Le
 *  motif gardé de la compagnie (`Compagnie.pilotage.motif`) entre au choix comme le candidat déjà choisi : à poids positif,
 *  sa cible encore candidate de son but et autre que son lieu, il est son motif, hors de `patrouiller`, qui cède à tout but plus utile (MyEdO/game#6335) ; d'un camp, la sortie finit avec le tour et le choix se refait (MyEdO/game#5215). Son expédition visitée
 *  (`Compagnie.pilotage.expedition`) la replie comme une vaincue, son site sorti de ses candidats. L'équipe attachée à une ville (`attacheDeLEquipe`) n'a de candidats que là. Levée pour un grief au
 *  motif actif (`lieuxDuGrief`), ses candidats de `chasser` et de `conquerir` ne sont que les lieux qu'il vise ; sans
 *  motif actif, elle rentre : repliée comme une vaincue, son lieu gardé, et sans repli ni abri, tenir. Tenir
 *  devient travailler, s'il est recevable (`refusDOrdonner`), pour une compagnie au travail ou sans le sou (`sansLeSou`),
 *  hors une compagnie sans travail que son motif `commercer`, `servir` ou `sevir` tient à son lieu. Sous un
 *  `ordres.rapportMin`, un lieu où son rapport de forces (`rapportDeForces`) est moindre sort de ses candidats de
 *  `chasser` et de `conquerir` (MyEdO/game#7566), sauf, à `conquerir`, une place qu'elle affamerait (`pourraitAffamer`). Devant une place, elle fait ce que veut son siège
 *  (`conduiteDuSiege`) : levé, elle part comme une vaincue ; prise dans la place, elle sort si elle le peut (`peutSortir`) (MyEdO/game#7708) ; qui attend y cherche un complice. Sans autre motif, elle fait repérer la voisine la moins forte de celles que son
 *  `rapportMin` lui interdit (MyEdO/game#7710). À court de vivres pour son chemin, elle travaille à son
 *  lieu pour les payer, ou son premier pas est celui de son ravitaillement (`ravitaillement`), ou, tenue à son lieu, celui de la relève de ses vivres (`releveDesVivres`), hors des
 *  lieux `quittes` ce tour-ci, son motif gardé. D'un camp (`campDe`), ses candidats sont lui et les lieux à sa portée où l'on sort (`lieuxAPortee`, `BUTS_DU_CAMP`), et elle y sort d'un trait, à moins que ses hommes n'aient à faire au camp (`aFaireAuCamp`, MyEdO/game#5215). Aucun dé.
 *  PUR. MyEdO/game#5956, MyEdO/game#5959, MyEdO/game#6081, MyEdO/game#6112, MyEdO/game#7013, MyEdO/game#7014,
 *  MyEdO/game#6501, MyEdO/game#7020, MyEdO/game#7113, MyEdO/game#7129, MyEdO/game#7147, MyEdO/game#7216, MyEdO/game#7224 */
export const ordreDeLIA = (monde: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, quittes: readonly IdDeLieu[] = []): { ordre: OrdreDeCampagne; motif?: MotifDeLIA } =>
  surFichesFigees(herosPlaces(monde), () => choisirLOrdre(monde, id, quittes));

function choisirLOrdre(monde: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, quittes: readonly IdDeLieu[]): { ordre: OrdreDeCampagne; motif?: MotifDeLIA } {
  const s = mondeVuPar(monde, id);
  const c = compagnieParId(s, id);
  const profil = c?.pilotage ? s.profilsDeCompagnie[c.pilotage.profil] : undefined;
  const ordres = profil?.ordres, siens = butsDe(s, c) ?? {};
  const depart = c?.position?.lieu;
  if (depart === undefined || c!.cachee || !aUnMembreDebout(s, id)) return { ordre: TENIR };
  /** Travailler, si l'ordre est recevable (`refusDOrdonner`) ; sinon tenir. */
  const auTravail = (motif?: MotifDeLIA): { ordre: OrdreDeCampagne; motif?: MotifDeLIA } =>
    ({ ordre: refusDOrdonner(s, id, TRAVAILLER) === null ? TRAVAILLER : TENIR, ...(motif ? { motif } : {}) });
  /** Tenir au motif `motif` : au travail, ou sans le sou (`sansLeSou`), travailler (`auTravail`), hors d'une compagnie
   *  sans travail que son motif `commercer`, `servir` ou `sevir` retient à son lieu ce tour-ci. MyEdO/game#7147 */
  const tenir = (motif?: MotifDeLIA): { ordre: OrdreDeCampagne; motif?: MotifDeLIA } => {
    const affaire = !c!.travail && motif?.cible.lieu === depart && (motif.but === 'commercer' || motif.but === 'servir' || motif.but === 'sevir');
    return (c!.travail || sansLeSou(s, id)) && !affaire ? auTravail(motif) : { ordre: TENIR, ...(motif ? { motif } : {}) };
  };
  if (!c!.vaincue && retenueAuTravail(s, id)) return auTravail();
  if (!ordres || (estLibre(c!) && !c!.vaincue)) return tenir();
  const suit = c!.sert !== undefined && !c!.vaincue;
  const siege = c!.vaincue || suit ? undefined : conduiteDuSiege(s, c!, ordres.rapportMin ?? 0);
  const leve = siege === 'lever';
  if (siege === 'assaillir' || (!suit && peutSortir(s, c!))) return { ordre: ASSAILLIR, ...(c!.pilotage!.motif ? { motif: c!.pilotage!.motif } : {}) };
  if (siege === 'tenir') return { ordre: refusDOrdonner(s, id, { verbe: 'infiltrer', lieu: depart }) === null ? { verbe: 'infiltrer', lieu: depart } : TENIR, ...(c!.pilotage!.motif ? { motif: c!.pilotage!.motif } : {}) };
  const part = c!.vaincue || leve;
  const expedition = c!.pilotage!.expedition;
  const visitee = expedition?.visitee === true;
  const aPied = vitesseAPied(s, { compagnie: id });
  const ouvertes = routesOuvertes(s, id, aPied);
  const arcs = (l: IdDeLieu) => arcsDesRoutes(ouvertes(l), l, (r) => kmDeLaRoute(s.worldMap, r));
  const attache = attacheDeLEquipe(s, c!);
  const villes = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(s.worldMap, l) };
  if (!part && !visitee && campDe(s, c!) !== undefined && aFaireAuCamp(s, id)) return { ordre: TENIR };
  const portee = campDe(s, c!) === undefined ? undefined : new Set([depart, ...lieuxAPortee(s, c!, conditionCtxDe(s, id)).filter(seParcourt).map((p) => p.id)]);
  const chemins = (evites?: ReadonlySet<IdDeLieu>) => {
    const { distance, premierPas } = distancesDepuis(depart, arcs, evites);
    return { distance, premierPas, lieux: [...distance.keys()].filter((l) => (portee?.has(l) ?? true) && !(part && l === depart) && !(visitee && l === expedition!.site) && (l === depart || !enRepit(monde, l)) && (attache === undefined || memeVille(villes, attache, l))).sort() };
  };
  type Chemins = ReturnType<typeof chemins>;
  const marcher = (pas: MapRoute, vers: IdDeLieu): OrdreDeCampagne => (portee ? { verbe: 'sortir', lieu: vers }
    : { verbe: 'deplacer', route: pas.id, vers: { lieu: otherEnd(pas, depart) }, ...faconDeLIA(s, id, pas, depart, ordres.heuresParJour, aPied), ...(ordres.heuresParJour === undefined ? {} : { heuresParJour: ordres.heuresParJour }) });
  if (c!.sert !== undefined && suit) {
    const ou = monde.tourDeCampagne?.trajets[c!.sert]?.vers.lieu ?? compagnieParId(monde, c!.sert)?.position?.lieu;
    const sien = ou === depart ? monde.tourDeCampagne?.ordres[c!.sert] : undefined;
    const vers = sien?.verbe === 'deplacer' ? sien.vers.lieu : ou;
    const pas = vers === undefined ? undefined : chemins().premierPas.get(vers);
    if (vers !== undefined && pas) return { ordre: marcher(pas, vers) };
    return { ordre: sien && !['deplacer', 'travailler', 'rejoindre', ...APPROCHES].includes(sien.verbe) && refusDOrdonner(s, id, sien) === null ? sien : TENIR };
  }
  const forces = forcesHostiles(monde, c!);
  const affamable = (l: IdDeLieu) => pourraitAffamer(s, c!, l, forces.gardes.get(l) ?? 0, (forces.compagnies.get(l) ?? 0) + (forces.gardes.get(l) ?? 0));
  const garde = c!.pilotage!.motif;
  const vises = lieuxDeLaMission(monde, c!);
  const rentre = missionFinie(monde, c!);
  const lue = ({ but, lieu }: Conduite): { but: ButDeCampagne; lieux?: IdDeLieu[] } => ({ but, ...(lieu ? { lieux: [lieu.id] } : {}) });
  const politique = choixDePolitiqueDe(s, c!)?.conduite;
  const conduites = [...(politique ? [lue(politique)] : []), ...objectifsEnCours(s, { compagnie: id }).flatMap(({ objectif, conduite }) => {
    const cible = lieuxDeLaCible(s, objectif);
    const d = conduite ? lue(conduite) : cible ? { but: 'chasser' as const, lieux: cible } : conduiteDuQuand(s, id, objectif.when, s.catalogue);
    return d ? [d] : [];
  })];
  const butsDesObjectifs = tableTotale(conduites.map(({ but }) => but), () => 1);
  /** Les lieux que visent les objectifs en cours au but `but` : l'union de leurs `lieux` ; `undefined` sans objectif de ce
   *  but, ou si l'un n'en vise aucun. */
  const visesDesObjectifs = (but: ButDeCampagne): IdDeLieu[] | undefined => {
    const lieux = conduites.filter((d) => d.but === but).map((d) => d.lieux);
    return lieux.length > 0 && lieux.every((l) => l !== undefined) ? lieux.flat() : undefined;
  };
  const tenus = conduites.flatMap((d) => (d.but === 'defendre' ? d.lieux ?? [] : []));
  type Visees = (but: ButDeCampagne) => readonly IdDeLieu[] | undefined;
  const candidats = (but: ButDeCampagne, lieux: readonly IdDeLieu[], visees: Visees, recours: boolean): IdDeLieu[] => {
    const restreints = [vises && (but === 'chasser' || but === 'conquerir') ? vises : undefined, visees(but), portee && BUTS_DU_CAMP.includes(but) ? [depart] : undefined].filter((v) => v !== undefined);
    const lus = CANDIDATS[but](s, c!, lieux.filter((l) => restreints.every((v) => v.includes(l))), forces, recours, tenus);
    return ordres.rapportMin === undefined || (but !== 'chasser' && but !== 'conquerir') ? lus
      : lus.filter((l) => rapportDeForces(s, c!, forces, l) >= ordres.rapportMin! || (but === 'conquerir' && affamable(l)));
  };
  const choisir = ({ distance, lieux }: Chemins, buts: Partial<Record<ButDeCampagne, number>>, visees: Visees = () => undefined, recours = false) => {
    if (garde && !portee && garde.but !== 'patrouiller' && (buts[garde.but] ?? 0) > 0 && garde.cible.lieu !== depart && candidats(garde.but, lieux, visees, recours).includes(garde.cible.lieu)) return { motif: garde };
    let meilleur: { utilite: number; motif: MotifDeLIA } | undefined;
    for (const but of BUTS_DE_CAMPAGNE) {
      const poids = buts[but] ?? 0;
      if (poids <= 0) continue;
      for (const lieu of candidats(but, lieux, visees, recours)) {
        const utilite = poids * VALEURS[but](s, c!, forces, lieu) / (1 + distance.get(lieu)! / ordres.portee);
        if (utilite > (meilleur?.utilite ?? 0)) meilleur = { utilite, motif: { but, cible: { lieu } } };
      }
    }
    return meilleur;
  };
  const abri = ({ distance, lieux }: Chemins): { motif: MotifDeLIA } | undefined => {
    const [lieu] = lieux.filter((l) => !tenuParUnHostile(s, c!.faction, l)).sort((a, b) => distance.get(a)! - distance.get(b)!);
    return lieu === undefined ? undefined : { motif: { but: 'replier', cible: { lieu } } };
  };
  const debout = hommesDebout(s, id);
  const sousLeSeuil = ordres.seuilDeRepli !== undefined && debout < Math.ceil((profil!.depart ?? profil!.effectif) * ordres.seuilDeRepli);
  const aRefaire = membresARefaire(s, id).length > 0;
  const aLAbri = chemins(new Set([...forces.compagnies.keys(), ...forces.gardes.keys()]));
  const partout = chemins(new Set([...forces.gardes.keys()].filter((l) => rapportDeForces(s, c!, forces, l) < (ordres.rapportMin ?? 0) && !affamable(l))));
  const glane = sousLeSeuil && portee && !part && !aRefaire && !visitee && !rentre ? choisir(aLAbri, { explorer: siens.explorer }) : undefined;
  const repli = glane ?? (sousLeSeuil || part || aRefaire || visitee || rentre ? choisir(aLAbri, { replier: 1 }) : undefined) ?? (part || rentre ? abri(aLAbri) : undefined);
  if (!repli && rentre) return tenir();
  const [meilleur, par] = repli ? [repli, aLAbri]
    : [choisir(partout, butsDesObjectifs, visesDesObjectifs) ?? choisir(partout, siens) ?? choisir(partout, { defendre: siens.defendre }, undefined, true), partout];
  if (!meilleur && comblerait(s, c!)) return { ordre: REJOINDRE };
  if (!meilleur) {
    const trop = (siens.chasser ?? 0) + (siens.conquerir ?? 0) > 0 && !c!.travail && !sansLeSou(s, id) ? [...new Set(ouvertes(depart).map((r) => otherEnd(r, depart)))]
      .filter((l) => forces.gardes.has(l) && refusDOrdonner(s, id, { verbe: 'reperer', lieu: l }) === null) : [];
    const [visee] = trop.sort((a, b) => rapportDeForces(s, c!, forces, b) - rapportDeForces(s, c!, forces, a));
    return visee === undefined ? tenir() : { ordre: { verbe: 'reperer', lieu: visee } };
  }
  const { motif } = meilleur;
  const chemin = { ...par, quittes };
  const proie = motif.but === 'chasser' ? proieDuGrief(s, c!, motif.cible.lieu) : undefined;
  if (proie) return { ordre: proie, motif };
  const vivres = motif.cible.lieu === depart ? releveDesVivres(s, id, depart, chemin) : ravitaillement(s, id, depart, motif, chemin);
  if (vivres === depart) return { ordre: TRAVAILLER, motif };
  const vers = portee ? motif.cible.lieu : vivres ?? motif.cible.lieu;
  const pas = par.premierPas.get(vers);
  if (!pas && motif.but === 'detrousser') return { ordre: garanti(guetATenir(s, c!), id, 'guet à tenir'), motif };
  if (!pas) return motif.but === 'defendre' && comblerait(s, c!) ? { ordre: REJOINDRE, motif } : tenir(motif);
  return { ordre: marcher(pas, vers), motif };
}
