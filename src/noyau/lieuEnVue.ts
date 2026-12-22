/**
 * LE LIEU EN VUE (#3534) — ce qu'un hôte montre de l'écran du lieu qui tient la main : le nom du lieu, sa description
 * dite aux identités en vigueur (`nommer`), sa place sur le plan de la carte (`planDepuis`) et le geste qui l'ouvre,
 * chacun de ses services (`servicesDuLieu`), son icône, son fond,
 * le boniment de son hôte et ce qu'on y fait, ses offres, écrites en verbe du noyau avec ce qui les ferme maintenant, les points
 * d'intérêt de son plan qui mènent à une scène et le choix d'y entrer (`entreesDuLieu`, #3611), puis les trajets qui en partent
 * (`trajetsDepuis`). Lecteur PUR, lu par les hôtes du noyau
 * (`hote/ecran.ts`, `hotes/texte/vue.ts`).
 */
import type { Jeu } from './etat';
import type { GesteDuNoyau } from './actionsDuNoyau';
import {
  cadreDe,
  lieuDuGroupe,
  otherEnd,
  placeById,
  placeServices,
  routesCliquables,
  serviceIcon,
  type MapPlace,
  type ResolvedPlaceService,
} from './worldMap';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { distanceDeRoute } from '../engine/travel';
import { condCtx } from './bourseFlow';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { wallApp } from './monde/volume/structures';
import type { RecitEnVue } from './recitEnVue';
import { marcheursEnVue, type MarcheurEnVue } from './travelPostes';
import { ECRAN_DU_PLAN_DU_LIEU, planDepuis, trajetsDepuis, type PlanMisEnPage, type TrajetEnVue } from './carteEnVue';
import { offresDeLaCaleSeche } from './seaVoyageFlow';
import { entreesDuLieu, offreTenue, refusDEntrerAuPoint, refusDePrendreLOffre, servicesDuLieu } from './lieuFlow';
import { libelleDAction } from './monde/usable';
import { identitesResolues, nommer } from './monde/identites';
import { fenetreDuJeu } from './combatAuto';
import { VERBE_DE_CHOIX } from './choixDesFenetres';
import { t } from '../i18n';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { montantAuSoldeDeLObjectif } from './combatEffects';
import { referentDeScene } from './navireOps';
import { ambitionDuNarratif } from './monde/resolveursDuNarratif';
import { walkFlow } from '../engine/flowCore';
import { garanti } from '../lib/garanti';
import type { Designe, RaisonDuRefus } from '../engine/journal';
import type { Flow } from '../data/schemas/defs-scenes/effets';

/** Ce qu'une offre engage, lu sur l'effet de son Flow : l'objectif que pose `setObjective`, son récit (`desc`), la faction de son poseur
 *  désignée, son délai en jours (`afterDays`) et son montant au solde en sous (`montantAuSoldeDeLObjectif`) ; ou
 *  l'Ambition que pose `poserAmbition`, désignée comme au carnet (`carnetEnVue`). MyEdO/game#7024 */
export type EngagementDeLOffre =
  | { nature: 'objectif'; recit?: string; poseur?: Designe; delaiJours?: number; montantAuSolde?: number }
  | { nature: 'ambition'; ambition: Designe };

/** Ce qu'on fait à un service : son nom, son verbe, pourquoi il ne se joue pas maintenant (`null` : il se joue), et ce
 *  qu'il engage le groupe à tenir quand c'est une offre qui pose un objectif ou une Ambition. */
export interface GesteDuService { id: string; libelle: string; geste: GesteDuNoyau; refus: RaisonDuRefus | null; engage?: EngagementDeLOffre }

/** Un service du lieu et ce qu'on y fait ; l'id de son icône (`serviceIcon`), celui de son fond d'ambiance et le
 *  boniment de son hôte, quand il en a. */
export interface ServiceEnVue { id: string; nom: string; icone: string; fond: string | null; accueil: string | null; gestes: GesteDuService[] }

/** Un point d'intérêt du plan du lieu qui mène à une scène, et le geste d'y entrer. */
export interface PointDInteretEnVue { id: string; nom: string; geste: GesteDuService }

/** L'écran du lieu : son nom, sa description (`descriptionDuLieu`), le plan de la carte vu d'ici et le geste qui ouvre
 *  la carte, ses services, ses points d'intérêt, ses trajets, et le rôle de marche de chaque membre du groupe
 *  (`marcheursEnVue`), sous un tour de campagne, quand l'un d'eux prend des jours (`TrajetEnVue`). */
export interface LieuEnVue { nom: string; prose: string | null; plan: PlanMisEnPage; carte: GesteDuService; services: ServiceEnVue[]; pointsDInteret: PointDInteretEnVue[]; trajets: TrajetEnVue[]; marcheurs: MarcheurEnVue[] }

/** La description du lieu `ici` : sa prose, ou à défaut le dirigeant du port qu'il référence (`naval-ports.json`),
 *  nommée pour la partie `s`. MyEdO/game#7031 */
function descriptionDuLieu(s: Jeu, ici: MapPlace, cat: Catalogue): string | null {
  const prose = ici.prose ?? (ici.port?.ref && entreeDe('navalPorts', ici.port.ref, cat)?.dirigeant);
  return prose ? nommer(prose, identitesResolues(s)) : null;
}

/** Aperçu du lieu pendant le récit, avant que ses commandes soient ouvertes (#4411).
 * La silhouette de la cour se lit sur les murs de la scène de destination. La pierre fortifiée
 * prime sur une clôture de bois. Sans mur déclaré, la route est ouverte. */
export function accueilDeLArrivee(s: Jeu & Partial<CatalogueDeLaPartie>, r: RecitEnVue) {
  const map = s.worldMap;
  const ici = map && r.issue === 'arrivee' && placeById(map, r.arrivee);
  if (!map || !ici || ici.site) return null;
  const cat = catalogueDu(s);
  const scene = s.scene?.id === ici.scene.id ? s.scene : sceneDuRegistre(ici.scene.id);
  let enceinte: 'rempart' | 'palissade' | 'aucune' = 'aucune';
  for (const mur of scene?.walls ?? []) {
    if (!mur.structure) continue;
    const ouvrage = entreeDe('structures', mur.structure, cat);
    if (ouvrage?.fortified) { enceinte = 'rempart'; break; }
    if (ouvrage?.kind === 'mur' && wallApp(mur, cat).kit === 'cloture') enceinte = 'palissade';
  }
  const services = placeServices(ici, scene, cat).map((svc) => ({
    id: svc.id, nom: svc.label, icone: serviceIcon(svc), accueil: svc.hostLine,
  }));
  const routes = routesCliquables(map, ici.id, condCtx(() => s)).flatMap(({ route, ouverte }) => {
    const destination = ouverte && placeById(map, otherEnd(route, ici.id));
    return destination ? [{ id: route.id, vers: destination.label, distance: distanceDeRoute(route.km, route.sea) }] : [];
  });
  return {
    enceinte, services, routes, prose: descriptionDuLieu(s, ici, cat),
    plan: planDepuis(s, map, ici, ECRAN_DU_PLAN_DU_LIEU, cadreDe(map, { lieu: ici.id }), [r.depart, r.arrivee]),
  };
}

/** Ce qu'engage le Flow `flow` d'une offre prise par le groupe : le premier objectif (`setObjective`) ou la première
 *  Ambition (`poserAmbition`) qu'il pose ; `undefined` : il n'en pose aucun. Le montant se lit comme le lit l'Effet pris
 *  sans preneur (`conclureLaPrise`), sur le référent de la scène : sans personne pour le lire, l'offre le tait. PUR.
 *  MyEdO/game#7024 */
function engagementDuFlow(s: Jeu & Partial<CatalogueDeLaPartie>, flow: Flow): EngagementDeLOffre | undefined {
  let engage: EngagementDeLOffre | undefined;
  walkFlow(flow, (n) => {
    if (engage || n.kind !== 'effet') return;
    const e = n.effet;
    if (e.type === 'setObjective') {
      const montantAuSolde = referentDeScene(s) && montantAuSoldeDeLObjectif(s, e, undefined);
      engage = {
        nature: 'objectif',
        ...(e.desc ? { recit: e.desc } : {}),
        ...(e.poseur ? { poseur: { id: e.poseur.faction.id, nom: garanti(entreeDe('factions', e.poseur.faction.id, catalogueDu(s)), e.poseur.faction.id, 'faction du poseur').label } } : {}),
        ...(e.afterDays === undefined ? {} : { delaiJours: e.afterDays }),
        ...(montantAuSolde === undefined ? {} : { montantAuSolde }),
      };
    } else if (e.type === 'poserAmbition') {
      const ambition = s.campaignNarratif && ambitionDuNarratif(s.campaignNarratif)(e.ambitionId);
      engage = { nature: 'ambition', ambition: { id: e.ambitionId, nom: ambition?.desc ?? e.ambitionId } };
    }
  });
  return engage;
}

/** Ce qu'on fait au service `svc` du lieu : chacune de ses offres (`ResolvedPlaceService.offres`) encore à prendre
 *  (`offreTenue`), prise par `prendreLOffre`, refusée par la raison de son verbe (`refusDePrendreLOffre`), et ce
 *  qu'elle engage (`engagementDuFlow`). MyEdO/game#7025 */
function gestesDuService(s: Jeu & Partial<CatalogueDeLaPartie>, svc: ResolvedPlaceService): GesteDuService[] {
  return svc.offres.filter((offre) => !offreTenue(s, offre)).map((offre) => {
    const engage = engagementDuFlow(s, offre.flow);
    return { id: offre.id, libelle: libelleDAction(offre), geste: { verbe: 'prendreLOffre', args: [svc.id, offre.id] }, refus: refusDePrendreLOffre(s, svc.id, offre.id), ...(engage ? { engage } : {}) };
  });
}

/** L'écran du lieu qui tient la main (`fenetreDuJeu`) ; `null` : il ne tient pas la main. PUR. */
export function lieuEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): LieuEnVue | null {
  const ici = fenetreDuJeu(s)?.cle === 'ecranDuLieu' ? lieuDuGroupe(s) : undefined;
  if (!s.worldMap || !ici) return null;
  const services = servicesDuLieu(s)
    .map((svc): ServiceEnVue => ({
      id: svc.id, nom: svc.label, icone: serviceIcon(svc), fond: svc.backdrop ?? null, accueil: svc.hostLine ?? null,
      gestes: gestesDuService(s, svc),
    }))
    .filter((svc) => svc.gestes.length > 0);
  const offres = offresDeLaCaleSeche(s, catalogueDu(s));
  if (offres.length) services.push({
    id: 'cale-seche', nom: t('fleuve.caleSeche'), icone: 'voyage/reparer', fond: null, accueil: null,
    gestes: offres.map(({ voie, refus }): GesteDuService => (voie === 'constructeur'
      ? { id: voie, libelle: t('fleuve.reparerParLeConstructeur'), geste: { verbe: 'reparerLeNavire', args: [] }, refus }
      : { id: voie, libelle: t('fleuve.reparerParLeGroupe'), geste: { verbe: 'reparerParLeGroupe', args: [] }, refus })),
  });
  const pointsDInteret = entreesDuLieu(s).map((p): PointDInteretEnVue => ({
    id: p.id, nom: p.label,
    geste: { id: 'entrer', libelle: t('usable.entrer'), geste: { verbe: VERBE_DE_CHOIX, args: ['ecranDuLieu', 'entrer', p.id] }, refus: refusDEntrerAuPoint(s, p) },
  }));
  const carte: GesteDuService = { id: 'carte', libelle: t('lieu.carte'), geste: { verbe: 'ouvrirLaCarte', args: [] }, refus: null };
  const trajets = trajetsDepuis(s, s.worldMap, ici);
  const prose = descriptionDuLieu(s, ici, catalogueDu(s));
  return { nom: ici.label, prose, plan: planDepuis(s, s.worldMap, ici, ECRAN_DU_PLAN_DU_LIEU, cadreDe(s.worldMap, { lieu: ici.id })), carte, services, pointsDInteret, trajets, marcheurs: s.tourDeCampagne && trajets.some((tr) => tr.modes.some((m) => m.jours !== null)) ? marcheursEnVue(s) : [] };
}
