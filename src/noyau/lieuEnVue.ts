/**
 * LE LIEU EN VUE (#3534) — ce qu'un hôte montre de l'écran du lieu qui tient la main : le nom du lieu, sa description
 * dite aux identités en vigueur (`nommer`), sa place sur le plan de la carte (`planDepuis`) et le geste qui l'ouvre,
 * chacun de ses services (`servicesDuLieu`), son icône, son fond,
 * le boniment de son hôte, l'accueil qu'il réserve à chaque héros (`visiteursEnVue`, #7489) et ce qu'on y fait, ses offres, écrites en verbe du noyau avec ce qui les ferme maintenant, les points
 * d'intérêt de son plan qui mènent à une scène et le choix d'y entrer (`entreesDuLieu`, #3611), puis les trajets qui en partent
 * (`trajetsDepuis`). Lecteur PUR, lu par les hôtes du noyau
 * (`hote/ecran/`, `hotes/texte/vue.ts`).
 */
import { refusDeReparerEnRoute, seRepareEnRoute } from './reparationEnRoute';
import { visiteursEnVue, type VisiteurEnVue } from './accueil';
import type { Compagnie, Jeu } from './etat';
import { butsDe } from './profilsDeCompagnie';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { kmDeLaRoute } from './mesureDesRoutes';
import {
  cadreDe,
  designeLeLieu,
  lieuDuGroupe,
  placeById,
  placeServices,
  serviceIcon,
  type MapPlace,
  type PlaceService,
  type ResolvedPlaceService,
  routeEnMer,
} from './worldMap';
import { otherEnd, routesCliquables } from './routesDuPlan';
import { documentsDe, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { distanceDeRoute } from '../engine/travel';
import { formatMoney, fromBrass, toBrass, type Money } from '../engine/money';
import { condCtx, prixHorsChoix } from './bourseFlow';
import { testAnnonce, type TestAnnonce } from './dialogue';
import type { IdDeCompagnie } from './designations';
import { sceneDuRegistre } from './monde/registreDesScenes';
import type { Scene } from './monde/scene';
import { wallApp } from './monde/volume/structures';
import type { RecitEnVue } from './recitEnVue';
import { marcheursEnVue, type MarcheurEnVue } from './rolesDeMarche';
import { expeditionsDepuis, type ExpeditionEnVue } from './preparerLeDepart';
import { ECRAN_DU_PLAN_DU_LIEU, type PlanMisEnPage } from './miseEnPageDuPlan';
import { planDepuis, trajetsDepuis, type TrajetEnVue } from './carteEnVue';
import { chantierEnVue } from './voyageEnMer/reparationPermanente';
import { entreesDuLieu, offreTenue, refusDEntrerAuPoint, refusDePrendreLOffre, servicesDuLieu } from './lieuFlow';
import { libelleDAction } from './monde/usable';
import { codexLookupById } from './codex/registry';
import { rangeesDuTirage } from './engendrer';
import { identitesResolues, nommer } from './monde/identites';
import { fenetreDuJeu } from './combatAuto';
import { VERBE_DE_CHOIX } from './choixDesFenetres';
import { nomEtNombre, t } from '../i18n';
import { nomEnVue } from './visionDuGroupe';
import { catalogueDu } from '../engine/catalogueDu';
import { enceinteDuLieu } from './constructionsDuLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { montantAuSoldeDeLObjectif } from './effets/objectifs';
import { gagesDeLaPersonne } from './creation/engagement';
import { referentDeScene } from './navireOps';
import { fermeALaFaction, walkFlow } from '../engine/flowCore';
import { conditionCtxDe } from './bourseFlow';
import { garanti } from '../lib/garanti';
import { type Designe } from '../engine/journal';
import { BUTS_DE_CAMPAGNE, type ButDeCampagne } from '../engine/butsDeCampagne';
import { compagnieParId, compagnieTenante } from './compagnies';
import { affichesLues, gestesAupresDesCompagnies, peutSOffrir } from './compagnieRejointe';
import { gestesDeRumeur, type GesteDeRumeur } from './passageDesRumeurs';
import { accordAvecLeChef, gestesEnversLeChef, porteParoleAuLieu, type PorteParole } from './porteParole';
import { cleDeLaRumeur } from './rumeurs';
import { etablissementDuLieu } from './justiceFlow';
import { afficheEnVue, type AfficheEnVue } from './recrutement';
import { siteDuLieuEnVue } from './sites';
import { poursuitesEnVue, siteEnVue } from './siteEnVue';
import { libelleDuChoix } from './libelles';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Flow } from '../data/schemas/defs-scenes/effets';

/** Ce qu'une offre engage, lu sur l'effet de son Flow : l'objectif que pose `setObjective`, son récit (`desc`), la faction de son poseur
 *  désignée, son délai en jours (`afterDays`) et son montant au solde en sous (`montantAuSoldeDeLObjectif`) ; les gages
 *  hebdomadaires, en sous, de la personne qu'engage `engagerAGages`. MyEdO/game#7024 ; MyEdO/game#7489 */
export interface EngagementDeLOffre { recit?: string; poseur?: Designe; delaiJours?: number; montantAuSolde?: number; gages?: number }

/** Ce qu'on fait à un service : son nom, son verbe, pourquoi il ne se joue pas maintenant (`null` : il se joue), le
 *  prix et le Test de l'offre qu'il prend, ce qu'il engage le groupe à tenir quand c'est une offre qui pose un objectif ou engage à gages, ou l'affiche à laquelle il répond et,
 *  quand elle lui est proposée, le geste qui la décline ; `note` : ce que ce geste engage ; `nomPropre` : son nom est celui que l'offre se donne ; `jamais` : la faction du groupe n'y a pas accès (`fermeALaFaction`). */
export interface GesteDuService { id: string; libelle: string; geste: GesteDuNoyau; refus: RaisonDuRefus | null; note?: string; prix?: Money; test?: TestAnnonce; engage?: EngagementDeLOffre; affiche?: AfficheEnVue; decliner?: Pick<GesteDuService, 'libelle' | 'geste'>; jamais?: true; nomPropre?: true }

/** La rangée tirée d'une étape que le générateur d'un établissement montre (`vues`) : l'étape, son libellé, celui de la
 *  rangée et sa prose, `null` sans elle. MyEdO/game#7489 */
export interface RangeeVue { etape: string; libelle: string; rangee: string; texte: string | null }

/** Un service du lieu et ce qu'on y fait ; l'id de son icône (`serviceIcon`), celui de son fond d'ambiance et le
 *  boniment de son hôte, quand il en a, ce que l'on voit de son tirage (`rangeesVues`), et l'accueil qu'il réserve aux
 *  héros selon leur Statut (`visiteursEnVue`). */
export interface ServiceEnVue { id: string; nom: string; icone: string; fond: string | null; accueil: string | null; vues: RangeeVue[]; visiteurs: VisiteurEnVue[]; gestes: GesteDuService[] }

/** Un point d'intérêt du plan du lieu qui mène à une scène, et le geste d'y entrer. */
export interface PointDInteretEnVue { id: string; nom: string; geste: GesteDuService }

/** Une compagnie du lieu auprès de qui le groupe joue : son nom, ce qu'elle fait d'abord (`premierBut`), `null` si elle ne suit
 *  aucun ordre, ce qui la lie au groupe (`accordAvecLeChef`), et ses gestes, la rejoindre ou la quitter (`gestesAupresDesCompagnies`), lui acheter ou lui céder une rumeur
 *  (`gestesDeRumeur`), traiter avec son chef (`gestesEnversLeChef`). MyEdO/game#7024 ; MyEdO/game#7128 ; MyEdO/game#7712 */
export interface CompagnieAuLieu { id: IdDeCompagnie; nom: string; but: Exclude<ButDeCampagne, 'replier'> | null; accord: string | null; gestes: GesteDuService[] }

/** Le site où se tient le groupe : son nom, ses fouilles ou la poursuite qui les précède, un geste par héros que l'IA ne
 *  tient pas, et l'entrée ou la sortie (`siteDuLieuEnVue`). Lustria 84 l.9-51 ; MyEdO/game#7024 */
export interface SiteAuLieu { nom: string; gestes: GesteDuService[] }

/** L'écran du lieu : son nom, sa description (`descriptionDuLieu`), le plan de la carte vu d'ici et le geste qui ouvre
 *  la carte, ses services, ses points d'intérêt, les compagnies qu'on y rejoint, son site, ses trajets et les lieux lointains où l'on part en expédition (`expeditionsDepuis`), aucun quand l'IA mène la compagnie du groupe, et le rôle de marche de chaque membre du groupe
 *  (`marcheursEnVue`), sous un tour de campagne, quand l'un d'eux prend des jours (`TrajetEnVue`). */
export interface LieuEnVue { nom: string; prose: string | null; plan: PlanMisEnPage; carte: GesteDuService; services: ServiceEnVue[]; pointsDInteret: PointDInteretEnVue[]; trajets: TrajetEnVue[]; expeditions: ExpeditionEnVue[]; marcheurs: MarcheurEnVue[]; compagnies: CompagnieAuLieu[]; porteParole: PorteParole[]; site: SiteAuLieu | null }

/** La description du lieu `ici` : sa prose, ou à défaut le dirigeant du port qu'il référence (`naval-ports.json`),
 *  nommée pour la partie `s`. MyEdO/game#7031 */
function descriptionDuLieu(s: Jeu, ici: MapPlace, cat: Catalogue): string | null {
  const prose = ici.prose ?? (ici.port?.navalPort && entreeDe('navalPorts', ici.port.navalPort.id, cat)?.dirigeant);
  return prose ? nommer(prose, identitesResolues(s)) : null;
}

/** Ce qui clôt le lieu `ici` : ce que son auteur en dit (`MapPlace.enceinte`), sinon ce qu'en montrent les murs de sa `scene`
 *  et de celle où se défend son enceinte (`enceinteDuLieu`), la pierre fortifiée avant une clôture de bois. #4411 ; #4277 */
function enceinteEnVue(s: Jeu, ici: MapPlace, scene: Scene | undefined, cat: Catalogue): NonNullable<MapPlace['enceinte']> | 'aucune' {
  const defendue = enceinteDuLieu(s, ici);
  const ouvrages = [scene, defendue && sceneDuRegistre(defendue.id)].flatMap((x) => x?.walls ?? []).flatMap((mur) => {
    const ouvrage = mur.structure && entreeDe('structures', mur.structure, cat);
    return ouvrage ? [{ mur, ouvrage }] : [];
  });
  return ici.enceinte
    ?? (ouvrages.some(({ ouvrage }) => ouvrage.fortified) ? 'rempart'
      : ouvrages.some(({ mur, ouvrage }) => ouvrage.kind === 'mur' && wallApp(mur, cat).kit === 'cloture') ? 'palissade' : 'aucune');
}

/** Aperçu du lieu pendant le récit, avant que ses commandes soient ouvertes (#4411). */
export function accueilDeLArrivee(s: Jeu & Partial<CatalogueDeLaPartie>, r: RecitEnVue) {
  const map = s.worldMap;
  const ici = map && r.issue === 'arrivee' && placeById(map, r.arrivee);
  if (!map || !ici) return null;
  const cat = catalogueDu(s);
  const scene = s.scene?.id === ici.scene.id ? s.scene : sceneDuRegistre(ici.scene.id);
  const services = placeServices(ici, scene, cat).map((svc) => ({
    id: svc.id, nom: svc.label, icone: serviceIcon(svc), accueil: svc.hostLine,
  }));
  const routes = routesCliquables(map, ici.id, condCtx(() => s)).flatMap(({ route, ouverte }) => {
    const destination = ouverte && placeById(map, otherEnd(route, ici.id));
    return destination ? [{ id: route.id, vers: destination.label, distance: distanceDeRoute(kmDeLaRoute(map, route), routeEnMer(route, cat)) }] : [];
  });
  return {
    enceinte: enceinteEnVue(s, ici, scene, cat), services, routes, prose: descriptionDuLieu(s, ici, cat),
    plan: planDepuis(s, map, ici, ECRAN_DU_PLAN_DU_LIEU, cadreDe(map, { lieu: ici.id }), [r.depart, r.arrivee]),
  };
}

/** Ce qu'engage le Flow `flow` d'une offre prise par le groupe : le premier objectif (`setObjective`) qu'il pose, ou les
 *  gages de la première personne qu'il engage (`engagerAGages`), ceux de son avance ; `undefined` : ni l'un ni l'autre. Le montant se lit comme le lit l'Effet pris
 *  sans preneur (`conclureLaPrise`), sur le référent de la scène : sans personne pour le lire, l'offre le tait. PUR.
 *  MyEdO/game#7024 */
function engagementDuFlow(s: Jeu & Partial<CatalogueDeLaPartie>, flow: Flow): EngagementDeLOffre | undefined {
  let engage: EngagementDeLOffre | undefined;
  walkFlow(flow, (n) => {
    if (engage || n.kind !== 'effet') return;
    const e = n.effet;
    if (e.type === 'engagerAGages' && e.personne !== 'expert' && 'profil' in e.personne && !e.personne.sansGages) engage = { gages: toBrass(gagesDeLaPersonne(e.personne, catalogueDu(s))) };
    if (e.type === 'setObjective') {
      const montantAuSolde = referentDeScene(s) && montantAuSoldeDeLObjectif(s, e, undefined);
      engage = {
        ...(e.desc ? { recit: e.desc } : {}),
        ...(e.poseur ? { poseur: { id: e.poseur.faction.id, nom: garanti(entreeDe('factions', e.poseur.faction.id, catalogueDu(s)), e.poseur.faction.id, 'faction du poseur').label } } : {}),
        ...(e.afterDays === undefined ? {} : { delaiJours: e.afterDays }),
        ...(montantAuSolde === undefined ? {} : { montantAuSolde }),
      };
    }
  });
  return engage;
}

/** Ce qu'on fait au service `svc` du lieu : chacune de ses offres (`ResolvedPlaceService.offres`) encore à prendre
 *  (`offreTenue`), prise par `prendreLOffre`, refusée par la raison de son verbe (`refusDePrendreLOffre`), et ce
 *  qu'elle engage (`engagementDuFlow`) ; puis le recrutement (`recrutementAuService`).
 *  MyEdO/game#7025 ; MyEdO/game#5602 */
function gestesDuService(s: Jeu & Partial<CatalogueDeLaPartie>, svc: ResolvedPlaceService): GesteDuService[] {
  const ctx = conditionCtxDe(s), ferme = fermeALaFaction(svc.acces ?? {}, ctx, catalogueDu(s));
  const offres = svc.offres.filter((offre) => !offreTenue(s, offre)).map((offre): GesteDuService => {
    const engage = engagementDuFlow(s, offre.flow);
    const test = testAnnonce(offre.flow, { cc: condCtx(() => s), groupe: s.party, catalogue: catalogueDu(s) });
    return { id: offre.id, libelle: libelleDAction(offre), ...(offre.label !== undefined && { nomPropre: true as const }), geste: { verbe: 'prendreLOffre', args: [svc.id, offre.id] }, refus: refusDePrendreLOffre(s, svc.id, offre.id), ...(offre.price ? { prix: prixHorsChoix(s, offre.price).montant } : {}), ...(test ? { test } : {}), ...(engage ? { engage } : {}), ...(ferme || fermeALaFaction(offre, ctx, catalogueDu(s)) ? { jamais: true } : {}) };
  });
  return [...offres, ...recrutementAuService(s, svc)];
}

/** Ce que le groupe fait du recrutement au service `svc`, le tableau d'annonces de son lieu, sinon son auberge : répondre aux
 *  affiches qu'il lit (`affichesLues`), ou décliner celle qu'on lui propose, et se dire prêt à partir à gages, ou ne plus
 *  l'être (`peutSOffrir`). EDO 09 l.125-139 ; DSLF 102 l.9 ; MyEdO/game#5602 ; MyEdO/game#7781 */
function recrutementAuService(s: Jeu & Partial<CatalogueDeLaPartie>, svc: ResolvedPlaceService): GesteDuService[] {
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  const lieu = groupe?.position?.lieu;
  if (lieu === undefined) return [];
  const mur = etablissementDuLieu(s, lieu, (sorte) => sorte.affiche === true) ?? etablissementDuLieu(s, lieu, (sorte) => sorte.hebergement === true);
  if (mur?.etablissement !== svc.id) return [];
  const choix = (axe: 'engager' | 'refuser' | 'offrir', valeur: string | boolean): GesteDuNoyau => ({ verbe: VERBE_DE_CHOIX, args: ['ecranDuLieu', axe, valeur] });
  return [
    ...affichesLues(s).map((a): GesteDuService => {
      const affiche = afficheEnVue(s, a);
      return {
        id: `affiche/${a.id}`, libelle: libelleDuChoix('ecranDuLieu', 'engager'), geste: choix('engager', a.id), refus: a.refus, affiche,
        ...(affiche.proposee && { decliner: { libelle: libelleDuChoix('ecranDuLieu', 'refuser'), geste: choix('refuser', a.id) } }),
      };
    }),
    ...(peutSOffrir(s) ? [{ id: 'offrir', libelle: groupe?.disponible ? t('lieu.nePlusSOffrir') : libelleDuChoix('ecranDuLieu', 'offrir'), geste: choix('offrir', !groupe?.disponible), refus: null, ...(!groupe?.disponible && { note: t('lieu.sOffrir') }) }] : []),
  ];
}

/** Le but au plus fort poids de la compagnie `c` (`butsDe`), à égalité le premier de
 *  `BUTS_DE_CAMPAGNE` ; d'une compagnie franche, ses contrats ; `null` : elle n'en suit aucun. */
function premierBut(s: Jeu, c: Compagnie): Exclude<ButDeCampagne, 'replier'> | null {
  if (c.franche) return 'servir';
  const buts = butsDe(s, c) ?? {};
  return BUTS_DE_CAMPAGNE.reduce<Exclude<ButDeCampagne, 'replier'> | null>((m, b) => (b !== 'replier' && (buts[b] ?? 0) > (m ? buts[m] ?? 0 : 0) ? b : m), null);
}

/** Ce que dit le bouton du geste de rumeur `g` : à l'achat, le genre de la rumeur seul ; à la vente, son sujet. */
function libelleDeLaRumeur(s: Jeu, { axe, heros, rumeur, prix }: GesteDeRumeur): string {
  if (axe === 'payerDUneFaveur') return t('lieu.rumeur.faveur', { heros: nomEnVue(s, heros!) ?? heros! });
  const montant = prix === null ? '' : formatMoney(fromBrass(prix));
  if (axe === 'acheterLaRumeur') return t('lieu.rumeur.acheter', { genre: t(`lieu.rumeur.genre.${rumeur.genre}`), prix: montant });
  const { nom: lieu } = designeLeLieu(s.worldMap, rumeur.lieu);
  const sujet = rumeur.genre === 'site' ? lieu : rumeur.genre === 'garnison' ? t('lieu.rumeur.garnison', { lieu }) : rumeur.objet.nom;
  return prix === null ? t('lieu.rumeur.donner', { sujet }) : t('lieu.rumeur.vendre', { sujet, prix: montant });
}

/** L'identité à l'écran du geste `g`, qui ne dit rien de la rumeur avant qu'elle ne soit achetée. */
const idDuGesteDeRumeur = (g: GesteDeRumeur): string =>
  [g.axe, ...(g.axe === 'cederLaRumeur' ? [cleDeLaRumeur(g.rumeur)] : g.heros === undefined ? [] : [g.heros])].join('/');

/** Les compagnies du lieu où le groupe joue un geste (`gestesAupresDesCompagnies`, `gestesDeRumeur`, `gestesEnversLeChef`). */
export function compagniesAuLieu(s: Jeu & Partial<CatalogueDeLaPartie>): CompagnieAuLieu[] {
  const gestes = [
    ...gestesAupresDesCompagnies(s).map(({ compagnie, axe, refus }) => ({
      compagnie, geste: { id: axe, libelle: libelleDuChoix('ecranDuLieu', axe), geste: { verbe: VERBE_DE_CHOIX, args: ['ecranDuLieu', axe, compagnie] }, refus } satisfies GesteDuService,
    })),
    ...gestesDeRumeur(s).map((g) => ({
      compagnie: g.compagnie,
      geste: { id: idDuGesteDeRumeur(g), libelle: libelleDeLaRumeur(s, g), geste: { verbe: VERBE_DE_CHOIX, args: ['ecranDuLieu', g.axe, g.valeur, ...(g.heros === undefined ? [] : [g.heros])] }, refus: g.refus } satisfies GesteDuService,
    })),
  ];
  const enJeu = { ...s, catalogue: catalogueDu(s) };
  return s.compagnies.flatMap((c) => {
    const siens = [...gestes.filter((g) => g.compagnie === c.id).map((g) => g.geste), ...gestesEnversLeChef(enJeu, c)];
    const but = premierBut(s, c);
    return siens.length ? [{ id: c.id, nom: c.label, but, accord: accordAvecLeChef(enJeu, c), gestes: siens }] : [];
  });
}

/** Le site du lieu (`SiteAuLieu`) ; `null` : le lieu n'en a pas, et rien ne poursuit le groupe. */
function siteAuLieu(s: Jeu): SiteAuLieu | null {
  const acces = siteDuLieuEnVue(s);
  const site = siteEnVue(s);
  const poursuites = poursuitesEnVue(s);
  const fouilles = (poursuites.length ? poursuites : site?.fouilles ?? []).flatMap((f): GesteDuService[] => [
    ...f.gestes.filter((g) => !compagnieTenante(s, g.heros)).map((g) => {
      const heros = nomEnVue(s, g.heros) ?? g.heros;
      return {
        id: `${f.activite}/${g.heros}`, geste: g.geste, refus: g.refus,
        libelle: f.jours ? t('site.fouilleDuree', { nom: f.nom, heros, jours: f.jours }) : t('site.fouille', { nom: f.nom, heros }),
      };
    }),
    ...(f.combat ? [{
      id: `${f.activite}/combat`, geste: f.combat.geste, refus: f.combat.refus,
      libelle: t('site.affronter', { engages: f.combat.engages, adversaires: f.combat.adversaires.map(nomEtNombre).join(', ') }),
    }] : []),
  ]);
  const gestes = [...fouilles, ...(acces ? [{ id: acces.geste.verbe, libelle: acces.nom, geste: acces.geste, refus: acces.refus }] : [])];
  return gestes.length ? { nom: site?.rangee.nom ?? t('ecran.lieu.site'), gestes } : null;
}

/** Ce que l'écran montre du tirage de l'établissement `lieu` : la rangée de chaque étape tirée que son générateur
 *  déclare vue, relue de ses dés sous `cat` ; rien d'autre. PUR. TAV 09 ; MyEdO/game#7489 */
function rangeesVues({ tirage }: PlaceService, cat: Catalogue): RangeeVue[] {
  const gen = tirage && entreeDe('generateurs', tirage.generateur.id, cat);
  if (!gen || gen.sortie.genre !== 'etablissement') return [];
  const vues = new Set<string>(gen.sortie.vues);
  return rangeesDuTirage(gen, tirage, (etape) => vues.has(etape), cat).map(({ etape, cible, libelle }) => ({
    etape: etape.id, libelle: etape.label, rangee: libelle, texte: codexLookupById(cible.category, cible.id, documentsDe(cat), cat)?.desc ?? null,
  }));
}

/** L'écran du lieu qui tient la main (`fenetreDuJeu`) ; `null` : il ne tient pas la main. PUR. */
export function lieuEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): LieuEnVue | null {
  const ici = fenetreDuJeu(s)?.cle === 'ecranDuLieu' ? lieuDuGroupe(s) : undefined;
  if (!s.worldMap || !ici) return null;
  const services = servicesDuLieu(s)
    .map((svc): ServiceEnVue => {
      const lieu = ici.services?.find((sv) => sv.id === svc.id);
      return {
        id: svc.id, nom: svc.label, icone: serviceIcon(svc), fond: svc.backdrop ?? null, accueil: svc.hostLine ?? null,
        vues: lieu ? rangeesVues(lieu, catalogueDu(s)) : [], visiteurs: lieu ? visiteursEnVue(s, lieu) : [], gestes: gestesDuService(s, svc),
      };
    })
    .filter((svc) => svc.gestes.length || svc.visiteurs.length);
  const chantier = chantierEnVue(s, catalogueDu(s));
  if (chantier?.offres.length) services.push({
    id: 'chantier', nom: chantier.nom, icone: 'voyage/reparer', fond: null, accueil: null, vues: [], visiteurs: [],
    gestes: chantier.offres.map(({ voie, libelle, refus }): GesteDuService => ({
      id: voie, libelle, geste: { verbe: voie === 'constructeur' ? 'reparerLeNavire' : 'reparerParLeGroupe', args: [] }, refus,
    })),
  });
  if (s.vessel?.escale === ici.id && seRepareEnRoute(s)) services.push({
    id: 'reparation-en-route', nom: t('step.reparation'), icone: 'voyage/reparer', fond: null, accueil: null, vues: [], visiteurs: [],
    gestes: [{ id: 'groupe', libelle: t('reparation.enRoute'), geste: { verbe: 'reparerEnRoute', args: [] }, refus: refusDeReparerEnRoute(s) }],
  });
  const pointsDInteret = entreesDuLieu(s).map((p): PointDInteretEnVue => ({
    id: p.id, nom: p.label,
    geste: { id: 'entrer', libelle: t('usable.entrer'), geste: { verbe: VERBE_DE_CHOIX, args: ['ecranDuLieu', 'entrer', p.id] }, refus: refusDEntrerAuPoint(s, p) },
  }));
  const carte: GesteDuService = { id: 'carte', libelle: t('lieu.carte'), geste: { verbe: 'ouvrirLaCarte', args: [] }, refus: null };
  const mene = compagnieTenante(s, s.compagnieDuGroupe);
  const trajets = mene ? [] : trajetsDepuis(s, s.worldMap, ici);
  const expeditions = mene ? [] : expeditionsDepuis({ ...s, catalogue: catalogueDu(s) }, ici.id);
  const prose = descriptionDuLieu(s, ici, catalogueDu(s));
  return { nom: ici.label, prose, plan: planDepuis(s, s.worldMap, ici, ECRAN_DU_PLAN_DU_LIEU, cadreDe(s.worldMap, { lieu: ici.id })), carte, services, pointsDInteret, compagnies: compagniesAuLieu(s), porteParole: porteParoleAuLieu({ ...s, catalogue: catalogueDu(s) }), site: siteAuLieu(s), trajets, expeditions, marcheurs: s.tourDeCampagne && trajets.some((tr) => tr.modes.some((m) => m.jours !== null)) ? marcheursEnVue(s) : [] };
}
