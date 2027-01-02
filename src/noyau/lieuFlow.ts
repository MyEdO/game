/**
 * LE LIEU OÙ SE TIENT LE GROUPE (#3534) : l'arrivée d'un trajet, qui pose le lieu et ouvre son écran sans entrer dans
 * sa scène ; « Explorer », la sortie de l'écran, qui entre dans la scène du lieu ; le geste qui rouvre l'écran ; et
 * l'entrée à un point d'intérêt du plan du lieu, qui mène à sa scène (#3611, `fenetreChoisir('ecranDuLieu', 'entrer', …)`) ;
 * l'op du monde `deplacerCompagnie`, qui pose la position d'une compagnie, celle du groupe par défaut (#5753), et le choix
 * d'une autre compagnie à jouer (`fenetreChoisir('ecranDuLieu', 'jouer', …)`, #5474) ; la prise d'une offre
 * d'établissement et le Marchandage de celle qui le déclare (`negoce`, Lustria 86 l.40).
 */
import { offresParCible, type EtatDesCibles } from './cibleDesignee';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Get, Set } from './flowTypes';
import { memeCleDObjectif } from './etatDeBataille';
import { type Compagnie, type Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { poserLeGroupe } from './marcheDuGroupe';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import {
  avecLaPosition,
  compagnieDeLOp,
  compagnieParId,
  compagnieQuiTientLeNoeud,
  compagnieTenante,
  effectifDeLaCompagnie,
  employeurDuGroupe,
  porteurDuFlow,
  positionDuGroupe,
  refusDeLaCompagnieDeLOp,
  refusDeLaTenue,
  refusDuLieuOccupe,
  refusEnRoute,
  seJoueAilleurs,
} from './compagnies';
import { refusDesEvites } from './accueil';
import { ecrireAuLieu, lieuAffame } from './etatsDesLieux';
import type { IdDeCompagnie, IdDeServiceDuLieu, IdDOffreDuService } from './designations';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { laisserLesBateauxAQuai } from './bateauDuVoyage';
import { eprouverLaRegion, retenirLaRegion } from './maladiesDeRegion';
import { controlerALEntree } from './controleDeCargaison';
import { avecLeSiteVu } from './rumeurs';
import { emettreLeDeplacement } from './combatPlacement';
import { meneurDuMonde } from './monde/combatants';
import { campDe } from './camps';
import { quitterLeTravail } from './travailDesCompagnies';
import { jouerLaCompagnie, refusDEntretienDu } from './compositionDuGroupe';
import { declinerLaProposition, quitterLaCompagnie, rejoindreLaCompagnie, repondreALAffiche, seDirePret } from './compagnieRejointe';
import { aLInterieur, entreeDansLaScene } from './sortiesDeLaScene';
import {
  lieuDuGroupe,
  refusDuNoeud,
  nomDuPoi,
  placeById,
  placeServices,
  type EtatDuLieuDuGroupe,
  type MapPlace,
  type PlacePoi,
  type ResolvedPlaceService,
  type ServiceDHebergement,
  estHebergement,
  type WorldMap,
} from './worldMap';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { conditionCtxDe, membresDeLaCotisation } from './bourseFlow';
import { enFonction } from '../engine/croissances';
import { tenantDe } from '../engine/factions';
import { refuserGeste } from './refusVisible';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { fenetreDuJeu } from './combatAuto';
import { surfaceTientLaMain } from './modalArbiter';
import type { CorpsDesChoix } from './choixDesFenetres';
import { garanti } from '../lib/garanti';
import { poserEnjeu, refusDAcces, walkFlow } from '../engine/flowCore';
import { reecrireFlow } from '../engine/marcheDuFlux';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import { exigeLInterlude } from '../data/schemas/grammaire/mecanique/conditions';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { conclureLaPrise, nomDeLOffreVisee, offreAuNegoce, refusDeLOffre, type PriseDOffre } from './interactionsDExploration';
import { acheterLaRumeur, cederLaRumeur, payerDUneFaveur } from './passageDesRumeurs';
import { OCCUPER_LE_TOUR } from './tourDeCampagne/reglage';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import type { SensDuPrix } from '../engine/bargain';
import { estJete } from '../engine/tests';
import { fromBrass, type Money } from '../engine/money';
import { horsDeLaScene } from '../engine/persistence';
import type { Applique } from '../engine/faits';
import type { PlayerText } from '../i18n/playerText';
import { ouvrirLeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import {
  appliqueDuChoixDeNegoce,
  entreesDuNegoce,
  etapeDAchat,
  etapeDeConclusion,
  etapeDeMarchandage,
  issueDuNegoce,
  issueFigee,
  entreesDuPrixTelQuel,
  oppositionDuMarchand,
  ouvrirLeChoixDeNegoce,
  porteurDuChoix,
  refusDuNegoce,
  sansMarchander,
  opposantMaritime,
  sansMarchandeur,
  type IssueDuNegoce,
  type PrixAu,
  marchandeurDuGroupe,
} from './negoceDeCargaison';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { BuiltCascadeStep } from './stepBrand';
import type { Combatant } from '../engine/types';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { libelleDAction } from './monde/usable';
import { catalogueDu } from '../engine/catalogueDu';
import { memoParIdentite } from '../lib/memoParIdentite';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dayIndex } from '../engine/clock';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomDuSiege, siegeDeLaCompagnie, worldSeat } from './sieges';
import { idDEtablissementSchema, refDeLieuDe } from '../data/schemas/grammaire/lieu';
import type { OpDeDeplacement } from '../engine/famillesDOps';
import { niveauxEffectifs } from './entreprises';
import { lieuxDesMandats, offresDesMandats, type EtatDesMandats } from './mandats';
import { entrepris } from './gardesDuTest';
import type { GestesDe } from './classesDesActions';

/** Le groupe arrive au lieu `to` au bout d'un trajet ou d'un naufrage : l'état après l'op `deplacerCompagnie` qui l'y
 *  pose (`apresLeDeplacement`), son écran tient la main, hors de la scène d'où il vient, il éprouve la région
 *  (`eprouverLaRegion`), le site qui s'y cache lui reste connu (`avecLeSiteVu`), et sa cargaison y entre (`controlerALEntree`). */
export function arriverAuLieu(get: Get, set: Set, to: MapPlace): void {
  set({ ...apresLeDeplacement({ op: 'deplacerCompagnie', vers: { lieu: { id: to.id } } }, get()), lieuOuvert: true, enSceneDepuis: null });
  eprouverLaRegion(get, set, get().compagnieDuGroupe);
  set((s: Jeu) => ({ rumeurs: avecLeSiteVu(s, s.compagnieDuGroupe, to.id) }));
  const meneur = meneurDuMonde(get(), get().catalogue);
  if (meneur) emettreLeDeplacement(get, set, meneur);
  controlerALEntree(get, set);
}

/** Le patch du groupe qui quitte son lieu et sa scène pour la route : l'état après l'op `deplacerCompagnie` qui le sort
 *  des lieux (`apresLeDeplacement`), la région qu'il quitte retenue (`retenirLaRegion`). */
export const quitterLeLieu = (s: EtatDuDeplacement & Pick<Jeu, 'tourDeCampagne'>) => apresLeDeplacement({ op: 'deplacerCompagnie', vers: null }, { ...s, compagnies: retenirLaRegion(s) });

type EtatDuDeplacement = Pick<Jeu, 'party' | 'travelPlan' | 'worldMap' | 'compagnies' | 'compagnieDuGroupe' | 'lieuOuvert' | 'enSceneDepuis'>;

/** Le refus pur de l'op `o` sur l'état `s` : une compagnie que la partie n'a pas, la compagnie du groupe en route (son
 *  trajet, `travelPlan`), ou un nœud absent de la carte de l'état ; `null` : elle se joue. */
export function refusDuDeplacement(o: OpDeDeplacement, s: Omit<EtatDuDeplacement, 'lieuOuvert' | 'enSceneDepuis'>): RaisonDuRefus | null {
  const compagnie = compagnieDeLOp(o, s);
  return refusDeLaCompagnieDeLOp(s, compagnie)
    ?? (compagnie === s.compagnieDuGroupe ? refusEnRoute(s) : null)
    ?? (o.vers === null ? null : refusDuNoeud(s, refDeLieuDe(o.vers)));
}

/** L'état où l'op `o` s'est jouée, seul état après d'un déplacement : la position de la compagnie qu'elle désigne
 *  (`avecLaPosition`) ; pour la compagnie du groupe, sa sortie des lieux ferme l'écran du lieu et la sort de sa scène
 *  (`enSceneDepuis`), son arrivée d'une route (`positionDuGroupe` nulle) ouvre l'écran du lieu ; celle qui l'emploie
 *  (`employeurDuGroupe`) l'emmène où elle va ; une op refusée
 *  (`refusDuDeplacement`) le laisse tel quel. PUR. MyEdO/game#5221, plan du lot B § « Rencontre du groupe (G3) » */
function apresLeDeplacement(o: OpDeDeplacement, s: EtatDuDeplacement): Pick<Jeu, 'compagnies' | 'lieuOuvert' | 'enSceneDepuis'> {
  const { compagnies, lieuOuvert, enSceneDepuis } = s;
  if (refusDuDeplacement(o, s) !== null) return { compagnies, lieuOuvert, enSceneDepuis };
  const compagnie = compagnieDeLOp(o, s);
  const vers = o.vers === null ? null : refDeLieuDe(o.vers);
  const apres = avecLaPosition(s, vers, compagnie);
  if (compagnie !== s.compagnieDuGroupe) {
    return employeurDuGroupe(s)?.id === compagnie ? apresLeDeplacement({ op: o.op, vers: o.vers }, { ...s, ...apres }) : { ...apres, lieuOuvert, enSceneDepuis };
  }
  if (vers === null) return { ...apres, lieuOuvert: false, enSceneDepuis: null };
  return { ...apres, lieuOuvert: positionDuGroupe(s) === null || lieuOuvert, enSceneDepuis };
}

/** Joue l'op `o` sur l'état de la partie, la région que la compagnie quitte puis celle où elle se pose relevées
 *  (`eprouverLaRegion`), ses bateaux laissés à quai (`laisserLesBateauxAQuai`) ; le groupe emmené loin du site qu'il visite en sort ; qui gagne un lieu garde en mémoire le site qui s'y cache (`avecLeSiteVu`) ; le groupe qui y gagne
 *  un lieu, par elle ou emmené par sa compagnie employeur, y entre avec sa cargaison (`controlerALEntree`). */
export function jouerLeDeplacement(get: Get, set: Set, o: OpDeDeplacement): [] {
  if (refusDuDeplacement(o, get()) !== null) return [];
  const compagnie = compagnieDeLOp(o, get());
  quitterLeTravail(get, set, compagnie);
  eprouverLaRegion(get, set, compagnie);
  laisserLesBateauxAQuai(get, set, compagnie);
  set(apresLeDeplacement(o, get()));
  const { site } = get();
  if (site?.lieu && positionDuGroupe(get())?.lieu !== site.lieu) set({ site: null });
  eprouverLaRegion(get, set, compagnie);
  const s = get();
  const emmeneLeGroupe = compagnie === s.compagnieDuGroupe || compagnie === employeurDuGroupe(s)?.id;
  for (const c of o.vers === null ? [] : [compagnie, ...(emmeneLeGroupe && compagnie !== s.compagnieDuGroupe ? [s.compagnieDuGroupe] : [])]) {
    set((etat: Jeu) => ({ rumeurs: avecLeSiteVu(etat, c, refDeLieuDe(o.vers!).lieu) }));
  }
  if (o.vers !== null && emmeneLeGroupe && positionDuGroupe(s)?.lieu === refDeLieuDe(o.vers).lieu) controlerALEntree(get, set);
  return [];
}

/** Ce que lisent les services du lieu : la place des compagnies, et les mandats qu'un tableau d'annonces affiche. */
type EtatDesServices = EtatDuLieuDuGroupe & EtatDesMandats & EtatDesCibles & Pick<Jeu, 'interlude'>;

/** Les services du lieu où se tient la compagnie `compagnie`, par défaut celle du groupe (`placeServices`, à l'offre de
 *  repos de la scène du lieu) ; aucun hors de tout lieu. */
export function servicesDuLieu(s: EtatDesServices & Partial<Pick<Jeu, 'entreprises'>>, compagnie?: IdDeCompagnie): ResolvedPlaceService[] {
  const ici = lieuDuGroupe(s, compagnie);
  return ici ? placeServices(ici, sceneDuRegistre(ici.scene.id), catalogueDu(s), {
    niveauxEffectifs: niveauxEffectifs({ ...s, entreprises: s.entreprises ?? {} }), affiches: () => offresDesMandats(s, ici.id, compagnie ?? s.compagnieDuGroupe),
    parCible: (offre) => offresParCible(s, ici.id, offre),
  }) : [];
}

/** La raison de la fermeture du service `svc` du lieu à la compagnie `compagnie`, par défaut celle du groupe : lieu qu'une
 *  autre bande joue (`refusDuLieuOccupe`) ; elle assiège ce lieu (`Compagnie.assiege`), ou, d'une auberge, il est affamé
 *  (`lieuAffame`) ; établissement
 *  vacant (`enFonction`), échoppe (`merchantArchetype`) tenue par une faction (`tenantDe`) sans compagnie qui la tienne
 *  au lieu (`compagnieQuiTientLeNoeud`), puis son accès réservé (`refusDAcces`), sous la `conditionCtxDe` de la
 *  compagnie, puis, d'une sorte que tient quelqu'un (`metier`), ses membres que tous évitent (`refusDesEvites`, VDM 78 l.117) ; `null` : il lui est ouvert. MyEdO/game#7708 ; MyEdO/game#5214 ; Lustria 86 l.30 ; MyEdO/game#7129 */
export function refusDuService(s: Jeu & Partial<CatalogueDeLaPartie>, svc: ResolvedPlaceService, compagnie?: IdDeCompagnie): RaisonDuRefus | null {
  const occupe = refusDuLieuOccupe(s, compagnie ?? s.compagnieDuGroupe);
  if (occupe) return occupe;
  const ctx = conditionCtxDe(s, compagnie);
  const ici = lieuDuGroupe(s, compagnie);
  const c = compagnieParId(s, compagnie ?? s.compagnieDuGroupe);
  if (c?.assiege !== undefined) return { motif: 'devantLaPlace', compagnie: dataLabel(c.label) };
  if (ici && estHebergement(svc) && lieuAffame(s, ici.id)) return { motif: 'placeAffamee' };
  const etablissement = ici?.services?.find((e) => e.id === svc.id);
  if (ici && etablissement && ctx.monde && !enFonction(ici, etablissement, ctx.monde)) return { motif: 'etablissementVacant', qui: dataLabel(svc.label) };
  const noeud = ici && etablissement && { lieu: ici.id, etablissement: etablissement.id };
  const tenant = noeud ? tenantDe(s, noeud) : null;
  if (noeud && svc.merchantArchetype !== undefined && tenant !== null && 'faction' in tenant && compagnieQuiTientLeNoeud(s, noeud) === undefined) {
    return { motif: 'echoppeFermee', qui: dataLabel(svc.label) };
  }
  const cat = catalogueDu(s);
  return (svc.acces ? refusDAcces(svc.acces, ctx) : null)
    ?? (entreeDe('lieuxServices', svc.kind, cat)?.metier !== undefined ? refusDesEvites(effectifDeLaCompagnie(s, compagnie ?? s.compagnieDuGroupe), dataLabel(svc.label), cat) : null);
}

/** Les établissements du lieu où se tient le groupe que quelqu'un tient dans l'intérieur d'un autre (`PlaceService.scene`), et
 *  si la porte de cet intérieur lui est ouverte (`refusDuService`). PUR. MyEdO/game#7875 */
export const tenusALInterieur = (s: Jeu): ReadonlyMap<string, boolean> => new Map(servicesDuLieu(s).flatMap((porte) =>
  (porte.scene ? sceneDuRegistre(porte.scene.id)?.entities ?? [] : []).flatMap(({ etablissement }) =>
    (etablissement && etablissement.id !== porte.id ? [[etablissement.id, refusDuService(s, porte) === null] as const] : []))));

/** La raison de la fermeture du service `id` du lieu (`refusDuService`), ou `null`. Un id qu'aucun service du lieu ne
 *  porte est laissé au geste, qui le refuse à sa façon. PUR. */
export function refusDuServiceFerme(s: Jeu, id: string | undefined): RaisonDuRefus | null {
  const svc = servicesDuLieu(s).find((x) => x.id === id);
  return svc ? refusDuService(s, svc) : null;
}

/** L'établissement du camp de la compagnie `c` (`campDe`), réservé et ouvert à elle, où elle a son intérieur (`PlaceService.scene`) ; `null` sans lui. PUR. MyEdO/game#7875 */
export function logisDuCamp(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): ResolvedPlaceService | null {
  const camp = campDe(s, c);
  const lieu = camp !== undefined && s.worldMap ? placeById(s.worldMap, camp) : undefined;
  if (!lieu) return null;
  const ctx = conditionCtxDe(s, c.id), cat = catalogueDu(s);
  return placeServices(lieu, sceneDuRegistre(lieu.scene.id), cat).find((x) => x.scene && x.acces?.when && refusDAcces(x.acces, ctx, cat) === null) ?? null;
}

/** Un service à échoppe : il porte l'archétype de son marchand (`merchantArchetype`). */
export type Echoppe = ResolvedPlaceService & { merchantArchetype: string };

/** Les échoppes du lieu où se tient la compagnie `compagnie`, par défaut celle du groupe : ce qu'ouvre
 *  `ouvrirLaBoutique`. MyEdO/game#5214 */
export function echoppesDuLieu(s: EtatDesServices, compagnie?: IdDeCompagnie): Echoppe[] {
  return servicesDuLieu(s, compagnie).filter((svc): svc is Echoppe => svc.merchantArchetype !== undefined);
}

/** Les établissements d'hébergement du lieu où se tient la compagnie `compagnie`, par défaut celle du groupe : où `ouvrirLeRepos` et `recueillirLesRumeurs` (l'offre
 *  `informations`) se jouent. */
export function hebergementsDuLieu(s: EtatDesServices, compagnie?: IdDeCompagnie): ServiceDHebergement[] {
  return servicesDuLieu(s, compagnie).filter(estHebergement);
}

/** Une entrée du lieu qui mène à une scène, nommée. */
export interface EntreeDuLieu { id: string; label: string; sceneId: NonNullable<PlacePoi['sceneId']> }

/** Les points d'intérêt du plan du lieu où se tient le groupe qui mènent à une scène : la leur (`PlacePoi.sceneId`), ou
 *  celle de l'établissement qu'ils visent (`PlaceService.scene`), nommés par `nomDuPoi` ; à l'intérieur de l'un de ses
 *  établissements (`aLInterieur`), la scène du lieu d'abord. MyEdO/game#7875 */
export function entreesDuLieu(s: EtatDesServices & Pick<Jeu, 'scene'>): EntreeDuLieu[] {
  const services = servicesDuLieu(s);
  const ici = lieuDuGroupe(s);
  return [
    ...(ici && aLInterieur(s) ? [{ id: ici.scene.id, label: ici.label, sceneId: ici.scene }] : []),
    ...(ici?.poi ?? []).flatMap((poi): EntreeDuLieu[] => {
      const sceneId = poi.sceneId ?? services.find((svc) => svc.id === poi.service.id)?.scene;
      return sceneId ? [{ id: poi.id, label: nomDuPoi(poi, services), sceneId }] : [];
    }),
  ];
}

/** Refus d'un choix de l'écran du lieu tant qu'une autre fenêtre tient la main : la raison, ou `null`. */
const refusHorsDeLEcran = (s: Jeu): RaisonDuRefus | null => (fenetreDuJeu(s)?.cle === 'ecranDuLieu' ? null : { motif: 'ecranDuLieuFerme' });

/** Raison du refus de JOUER la compagnie `compagnie` : hors de l'écran du lieu (`refusHorsDeLEcran`), compagnie tenue par l'IA (`refusDeLaTenue`) ou par un autre joueur (`seJoueAilleurs`,
 *  `siegeDeLaCompagnie`), entretien dû (`refusDEntretienDu`), site que le groupe visite, navire qu'il mène, compagnie à
 *  aucun lieu de la carte ; `null` si elle se joue. MyEdO/game#5474 ; MyEdO/game#5214 ; MyEdO/game#5221 ; MyEdO/game#5558 */
export function refusDeJouerLaCompagnie(s: Jeu, compagnie: IdDeCompagnie): RaisonDuRefus | null {
  const c = compagnieParId(s, compagnie);
  const siege = siegeDeLaCompagnie(s, compagnie);
  return refusHorsDeLEcran(s)
    ?? refusDeLaTenue(compagnieTenante(s, compagnie))
    ?? (seJoueAilleurs(s, compagnie) ? { motif: 'compagnieDUnJoueur' } : null)
    ?? (siege === worldSeat(s) ? null : { motif: 'compagnieDUnSiege', compagnie: dataLabel(c?.label, compagnie), siege: nomDuSiege(s.net, siege) })
    ?? refusDEntretienDu(s)
    ?? (s.site ? { motif: 'siteDejaOuvert' } : s.vessel ? { motif: 'navireArme' } : null)
    ?? (c?.position ? null : { motif: 'compagnieHorsDesLieux', compagnie: dataLabel(c?.label, compagnie) });
}

/** Refus de prendre l'entrée `poi` du lieu : la raison, ou `null`. Hors de l'écran du lieu, au lieu
 *  qu'une autre bande joue (`refusDuLieuOccupe`) sauf pour en regagner la scène, ou vers une scène absente du registre. */
export function refusDEntrerAuPoint(s: Jeu, poi: EntreeDuLieu): RaisonDuRefus | null {
  return refusHorsDeLEcran(s) ?? (poi.sceneId.id === lieuDuGroupe(s)?.scene.id ? null : refusDuLieuOccupe(s, s.compagnieDuGroupe)) ?? (sceneDuRegistre(poi.sceneId.id) ? null : { motif: 'pointSansScene', lieu: dataLabel(poi.label) });
}

/** L'offre `offre` ouvre-t-elle l'écran `boutique` de son établissement : un effet `ouvrirLEtablissement` à l'écran
 *  `boutique`, en un nœud quelconque de son Flow (`walkFlow`). PUR. #5477 */
const ouvreLaBoutique = (offre: OffreDEtablissement): boolean =>
  !walkFlow(offre.flow, (n) => (n.kind === 'effet' && n.effet.type === 'ouvrirLEtablissement' && n.effet.ecran === 'boutique' ? 'stop' : undefined));

/** Une échoppe du lieu et son offre d'achat : la première de ses offres qui ouvre sa boutique (`ouvreLaBoutique`). */
export interface EchoppeAchetable { echoppe: Echoppe; offre: OffreDEtablissement }

/** Les échoppes du lieu où se tient la compagnie `compagnie` (`echoppesDuLieu`) qui ont une offre d'achat, et cette
 *  offre : les seules où l'on achète hors de l'écran du lieu (achats d'interlude, délégation). #5477 */
export function echoppesAchetables(s: EtatDesServices, compagnie?: IdDeCompagnie): EchoppeAchetable[] {
  return echoppesDuLieu(s, compagnie).flatMap((echoppe) => {
    const offre = echoppe.offres.find(ouvreLaBoutique);
    return offre ? [{ echoppe, offre }] : [];
  });
}

/** Une offre d'un établissement du lieu qui ne se prend qu'à l'interlude. */
export interface OffreDInterlude { etablissement: ResolvedPlaceService; offre: OffreDEtablissement }

/** Les offres des établissements du lieu où se tient la compagnie `compagnie`, par défaut celle du groupe, dont l'accès
 *  exige l'interlude (`exigeLInterlude`) : elles se prennent aux achats d'interlude. Lustria 86 l.34-40 */
export function offresDInterlude(s: EtatDesServices, compagnie?: IdDeCompagnie): OffreDInterlude[] {
  return servicesDuLieu(s, compagnie).flatMap((etablissement) =>
    etablissement.offres.filter((offre) => offre.when && exigeLInterlude(offre.when)).map((offre) => ({ etablissement, offre })));
}

/** L'id du lieu dont la compagnie `compagnie`, celle du groupe par défaut, prend une offre. */
const lieuDeLaPrise = (s: EtatDesServices, compagnie: IdDeCompagnie | undefined): IdDeLieu =>
  garanti(lieuDuGroupe(s, compagnie), 'offre', 'lieu de l’établissement').id;

/** Le Flow `flow` de l'offre de l'établissement `etablissement` du lieu `lieu`, chaque effet `ouvrirLEtablissement`,
 *  `engagerAGages`, et `engendrer` à `relance` sans `lieu`, tourné vers lui, et les deux premiers vers la compagnie `compagnie`
 *  qui la prend quand elle est donnée ; chaque Test enjeué à la sorte de l'établissement. Immuable.
 *  #5477 ; MyEdO/game#7489 */
export function avecLEtablissement(flow: Flow, lieu: IdDeLieu, etablissement: { id: string; kind: string }, cat: Catalogue, compagnie?: IdDeCompagnie): Flow {
  const id = idDEtablissementSchema.parse(etablissement.id);
  const noeud = { lieu: { id: lieu }, etablissement: { id } };
  const preneuse = compagnie === undefined ? {} : { compagnie: { id: compagnie } };
  const enjeu = combatStakeRef('offre-test', { entryId: etablissement.kind }, cat);
  return reecrireFlow(flow, (n) => {
    if (n.kind === 'test') return { ...n, test: poserEnjeu(n.test, enjeu) };
    if (n.kind !== 'effet') return n;
    switch (n.effet.type) {
      case 'ouvrirLEtablissement': return { ...n, effet: { ...n.effet, etablissement: { id }, ...preneuse } };
      case 'engagerAGages': return { ...n, effet: { ...n.effet, lieu: noeud, ...preneuse } };
      case 'engendrer': return n.effet.relance && !n.effet.lieu ? { ...n, effet: { ...n.effet, lieu: noeud } } : n;
      default: return n;
    }
  });
}

/** Les ids des objectifs que pose le Flow de l'offre `offre` (Effet `setObjective`, ou `engendrer` à sortie « affaire ») : une offre qui en pose est un
 *  contrat. Lu par le refus d'une offre tenue (`refusDeLOffreDuService`) et par les contrats ouverts (`contratsOuverts`).
 *  PUR. MyEdO/game#7017 ; MyEdO/game#7018 */
export function objectifsDeLOffre(offre: Pick<OffreDEtablissement, 'flow'>, cat: Catalogue): ReadonlySet<string> {
  const ids = new Set<string>();
  walkFlow(offre.flow, (n) => {
    if (n.kind !== 'effet') return;
    if (n.effet.type === 'setObjective') ids.add(n.effet.id);
    if (n.effet.type === 'engendrer' && entreeDe('generateurs', n.effet.generateur.id, cat)?.sortie.genre === 'affaire') ids.add(n.effet.generateur.id);
  });
  return ids;
}

/** Le nom du contrat qu'est l'offre `offre` : le titre de l'objectif que son Flow pose, sinon son libellé. PUR. MyEdO/game#7018 */
export function nomDuContrat(offre: OffreDEtablissement): string {
  let titre: string | undefined;
  walkFlow(offre.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'setObjective') titre ??= n.effet.titre; });
  return titre ?? libelleDAction(offre);
}

/** L'offre `offre` est-elle un contrat : à `when`, son Flow pose un objectif (`objectifsDeLOffre`). MyEdO/game#7018 */
const estUnContrat = (offre: OffreDEtablissement, cat: Catalogue): boolean => offre.when !== undefined && objectifsDeLOffre(offre, cat).size > 0;

/** Les ids des objets que donne le Flow de l'offre `offre` (Effet `giveTrapping`) sans Test à passer : aucun d'un Flow
 *  qui en porte un. PUR. MyEdO/game#7312 */
function objetsDeLOffre(offre: Pick<OffreDEtablissement, 'flow'>): ReadonlySet<string> {
  const ids = new Set<string>();
  const sansTest = walkFlow(offre.flow, (n) => {
    if (n.kind === 'effet' && n.effet.type === 'giveTrapping' && n.effet.objet) ids.add(n.effet.objet.id);
    return n.kind === 'test' ? 'stop' : undefined;
  });
  return sansTest ? ids : new Set();
}

/** Les lieux de la carte dont un établissement déclaré (`placeServices`, sous le catalogue) offre un contrat
 *  (`estUnContrat`), et ceux dont une offre donne chaque objet (`objetsDeLOffre`) : lecture statique, une fois par carte
 *  et par catalogue. MyEdO/game#7018 ; MyEdO/game#7312 */
const lieuxDesOffres = memoParIdentite((carte: WorldMap) => memoParIdentite((cat: Catalogue) => {
  const contrats: IdDeLieu[] = [];
  const objets = new Map<string, IdDeLieu[]>();
  for (const p of carte.places) {
    const offres = placeServices(p, undefined, cat).flatMap((e) => e.offres);
    if (offres.some((o) => estUnContrat(o, cat))) contrats.push(p.id);
    for (const id of new Set(offres.flatMap((o) => [...objetsDeLOffre(o)]))) objets.set(id, [...objets.get(id) ?? [], p.id]);
  }
  return { contrats, objets };
}));

/** Les lieux de la carte de `s` où un contrat peut s'ouvrir : ceux des offres déclarées (`lieuxDesOffres`), puis ceux qui
 *  affichent une prime (`lieuxDesMandats`) ; aucun sans carte. Les seuls que jugent
 *  le fait `contrat-offert` et le but `servir`. MyEdO/game#7018 */
export const lieuxDesContrats = (s: Jeu & Partial<CatalogueDeLaPartie>): readonly IdDeLieu[] =>
  (s.worldMap ? [...new Set([...lieuxDesOffres(s.worldMap)(catalogueDu(s)).contrats, ...lieuxDesMandats(s)])] : []);

/** Les lieux de la carte de `s` dont une offre donne l'objet `objet` (`lieuxDesOffres`) ; aucun sans carte. Ceux que vise
 *  un objectif à l'objet détenu, au but `servir`. MyEdO/game#7312 */
export const lieuxDeLObjet = (s: Pick<Jeu, 'worldMap'> & Partial<CatalogueDeLaPartie>, objet: string): readonly IdDeLieu[] =>
  (s.worldMap ? lieuxDesOffres(s.worldMap)(catalogueDu(s)).objets.get(objet) ?? [] : []);

/** Les ids des objectifs que pose une offre `exclusif` déclarée de la carte `carte`, sous le catalogue. MyEdO/game#7025 */
export const objectifsExclusifs = memoParIdentite((carte: WorldMap) => memoParIdentite((cat: Catalogue): ReadonlySet<string> =>
  new Set(carte.places.flatMap((p) => placeServices(p, undefined, cat).flatMap((e) => e.offres.filter((o) => o.exclusif).flatMap((o) => [...objectifsDeLOffre(o, cat)]))))));

/** Une offre ouverte à une compagnie, à son lieu et son établissement. */
interface OffreOuverte { lieu: IdDeLieu; etablissement: ResolvedPlaceService; offre: OffreDEtablissement }

/** Les offres qu'admet `admet`, ouvertes au lieu `lieu` à la compagnie `compagnie` (par défaut celle du groupe), jugées
 *  comme si elle s'y tenait (`avecLaPosition`) : que le refus de l'offre (`refusDeLOffreDuService`) laisse prendre, dans
 *  l'ordre des établissements puis de leurs offres. PUR. */
function offresOuvertes(s: Jeu, lieu: IdDeLieu, compagnie: IdDeCompagnie | undefined, admet: (offre: OffreDEtablissement) => boolean): OffreOuverte[] {
  const la = { ...s, ...avecLaPosition(s, { lieu }, compagnie) };
  return servicesDuLieu(la, compagnie).flatMap((etablissement) => etablissement.offres
    .filter((offre) => admet(offre) && refusDeLOffreDuService(la, etablissement.id, offre.id, compagnie) === null)
    .map((offre) => ({ lieu, etablissement, offre })));
}

/** Les contrats (`estUnContrat`) ouverts au lieu `lieu` à la compagnie `compagnie` (`offresOuvertes`). Lu par le fait
 *  `contrat-offert`, le but `servir` et sa prise. PUR. MyEdO/game#7018 */
export const contratsOuverts = (s: Jeu & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu, compagnie?: IdDeCompagnie): OffreOuverte[] => offresOuvertes(s, lieu, compagnie, (offre) => estUnContrat(offre, catalogueDu(s)));

/** La clé d'un contrat ouvert `c` dans la mémoire du groupe (`Jeu.contratsOffertsAuGroupe`). PUR. */
export const cleDuContrat = (c: OffreOuverte): Jeu['contratsOffertsAuGroupe'][number] => ({ lieu: c.lieu, etablissement: c.etablissement.id, offre: c.offre.id });

/** Les offres ouvertes au lieu `lieu` à la compagnie `compagnie` (`offresOuvertes`) qui donnent un des objets `objets`
 *  (`objetsDeLOffre`). Lu par le but `servir` et sa prise. PUR. MyEdO/game#7312 */
export const offresDesObjets = (s: Jeu, lieu: IdDeLieu, compagnie: IdDeCompagnie, objets: readonly string[]): OffreOuverte[] =>
  offresOuvertes(s, lieu, compagnie, (offre) => [...objetsDeLOffre(offre)].some((id) => objets.includes(id)));

/** L'offre `offre` est-elle tenue : un objectif que pose son Flow (`objectifsDeLOffre`) est dans la pile, à tout porteur
 *  pour l'offre `exclusif`, qu'une autre bande peut aussi tenir hors de la partie (`Jeu.exclusifsTenus`), sinon au porteur de la prise par `preneur` (`porteurDuFlow`), par défaut le groupe. PUR.
 *  MyEdO/game#7017 ; MyEdO/game#7025 */
export function offreTenue(s: Jeu & Partial<CatalogueDeLaPartie>, offre: OffreDEtablissement, preneur?: Combatant): boolean {
  const ids = objectifsDeLOffre(offre, catalogueDu(s));
  const porteur = porteurDuFlow(s, preneur?.id);
  if (offre.exclusif && s.exclusifsTenus.some((id) => ids.has(id))) return true;
  return s.objectives.some((o) => ids.has(o.id) && (offre.exclusif || memeCleDObjectif(o, { id: o.id, ...(porteur ? { porteur } : {}) })));
}

/** Le tenant de l'établissement `svc` du lieu où se tient la compagnie `compagnie` quand sa sorte est le bien d'un héros :
 *  lui seul en prend les offres. PUR. Salzenmund 65 l.70-95 */
function tenantDuBien(s: Jeu & Partial<CatalogueDeLaPartie>, svc: ResolvedPlaceService, compagnie?: IdDeCompagnie): string | undefined {
  const ici = lieuDuGroupe(s, compagnie);
  const etablissement = ici?.services?.find((e) => e.id === svc.id);
  if (!ici || !etablissement || !entreeDe('lieuxServices', svc.kind, catalogueDu(s))?.bienDeHeros) return undefined;
  const tenant = tenantDe(s, { lieu: ici.id, etablissement: etablissement.id });
  return tenant && 'heros' in tenant ? tenant.heros.id : undefined;
}

/** Les membres vivants de la compagnie `compagnie`, par défaut celle du groupe, qui peuvent prendre une offre. */
const preneursDe = (s: Jeu, compagnie: IdDeCompagnie | undefined): Combatant[] =>
  membresDeLaCotisation(s, compagnie === undefined ? undefined : { compagnie }).filter((h) => !h.dead);

/** Pourquoi l'offre `offreId` de l'établissement `etablissement` du lieu où se tient la compagnie `compagnie` (par défaut
 *  celle du groupe) ne se prend pas, quelle que soit la fenêtre, à la variation `pct` de son Marchandage, par défaut celle
 *  que l'établissement a consignée (`variationConsignee`, `offreAuNegoce`), dans l'ordre : l'établissement absent du lieu (`servicesDuLieu`) ou fermé (`refusDuService`),
 *  le preneur désigné de l'offre (`OffreOfferte.preneur`) ou le tenant du bien d'un héros (`tenantDuBien`) absent de la compagnie,
 *  l'offre absente de ses offres ou tenue (`offreTenue`, prise par ce tenant, sinon par son premier membre vivant, le
 *  référent de `conclureLaPrise`), puis, quand elle prend le tour de la compagnie, le refus de l'y occuper
 *  (`refusDOrdonner`, `OCCUPER_LE_TOUR`), et le refus de l'offre (`refusDeLOffre`) ; `null` : elle se prend.
 *  MyEdO/game#7017 ; MyEdO/game#7467. Le refus de
 *  l'offre que le verbe (`refusDePrendreLOffre`), les achats d'interlude, la délégation et la conclusion de son
 *  Marchandage lisent, chacun sous sa fenêtre. PUR. #5477 */
export function refusDeLOffreDuService(s: Jeu & Partial<CatalogueDeLaPartie>, etablissement: string, offreId: string, compagnie?: IdDeCompagnie, pct?: number): RaisonDuRefus | null {
  const svc = servicesDuLieu(s, compagnie).find((x) => x.id === etablissement);
  if (!svc) return { motif: 'etablissementInconnu', id: etablissement };
  const ferme = refusDuService(s, svc, compagnie);
  if (ferme) return ferme;
  const offre = svc.offres.find((o) => o.id === offreId);
  const vivants = preneursDe(s, compagnie);
  const tenant = offre?.preneur ?? tenantDuBien(s, svc, compagnie);
  if (tenant !== undefined && !vivants.some((h) => h.id === tenant)) return { motif: 'tenantAbsent', qui: dataLabel(svc.label) };
  const preneur = tenant !== undefined ? vivants.find((h) => h.id === tenant) : compagnie === undefined ? undefined : vivants[0];
  if (!offre || offreTenue(s, offre, preneur)) return { motif: 'offreAbsente', action: nomDeLOffreVisee(svc.offres, offreId) };
  const prise = offreAuNegoce(offre, avecLEtablissement(offre.flow, lieuDeLaPrise(s, compagnie), svc, catalogueDu(s), compagnie), pct ?? variationConsignee(s, { etablissement, compagnie }, offre.negoce) ?? 0);
  return (offre.prendLeTour ? refusDOrdonner(s, compagnie ?? s.compagnieDuGroupe, OCCUPER_LE_TOUR) : null) ?? refusDeLOffre(s, prise.offre, prise.flow, preneur);
}

/** L'offre `offreId` de l'établissement `etablissement` est-elle un achat d'interlude : la phase des achats tient la main
 *  et l'offre est celle d'achat d'une échoppe du lieu (`echoppesAchetables`) ou une offre d'interlude (`offresDInterlude`).
 *  PUR. #5477 */
const estUnAchatDInterlude = (s: Jeu, etablissement: string, offreId: string): boolean =>
  fenetreDuJeu(s)?.cle === 'interlude' && s.interlude?.phase === 'achats'
  && (echoppesAchetables(s).some((e) => e.echoppe.id === etablissement && e.offre.id === offreId)
    || offresDInterlude(s).some((e) => e.etablissement.id === etablissement && e.offre.id === offreId));

/** Pourquoi la compagnie `compagnie` ne prend pas l'offre `offreId` de `etablissement`, quelle que soit la fenêtre : le refus de
 *  l'offre (`refusDeLOffreDuService`), puis aucun vivant pour la prendre (`preneursDe`) ; `null` : elle se prend. PUR. */
export const refusDeLaPrise = (s: Jeu, etablissement: string, offreId: string, compagnie?: IdDeCompagnie): RaisonDuRefus | null =>
  refusDeLOffreDuService(s, etablissement, offreId, compagnie) ?? (preneursDe(s, compagnie).length ? null : { motif: 'groupeVide' });

/** Pourquoi le verbe `prendreLOffre` ne prend pas l'offre `offreId` de l'établissement `etablissement` pour la compagnie
 *  `compagnie`, dans l'ordre : une autre surface que l'écran du lieu tient la main (`surfaceTientLaMain`), hors achat d'interlude
 *  (`estUnAchatDInterlude`), le combat, la décision de groupe d'un achat d'interlude (`refusDeDecisionDeGroupe`), puis le
 *  refus de la prise (`refusDeLaPrise`) ; `null` : elle se prend. Verdict UNIQUE du verbe et de son geste
 *  (`lieuEnVue`). PUR. */
export function refusDePrendreLOffre(s: Jeu, etablissement: string, offreId: string, compagnie?: IdDeCompagnie): RaisonDuRefus | null {
  const achatDInterlude = estUnAchatDInterlude(s, etablissement, offreId);
  if (!achatDInterlude && surfaceTientLaMain(s, 'ecranDuLieu')) return { motif: 'mainTenue' };
  if (s.battle || s.mode !== 'exploration') return { motif: 'actionDExploration' };
  return (achatDInterlude ? refusDeDecisionDeGroupe(s) : null) ?? refusDeLaPrise(s, etablissement, offreId, compagnie);
}

/** L'identité de la prise d'une offre d'établissement, que l'étape de son Marchandage porte et que sa conclusion
 *  résout de nouveau (`priseDuService`). */
export interface IdentiteDeLaPrise { etablissement: string; offre: string; compagnie?: IdDeCompagnie }

/** La prise de l'offre `id.offre` de l'établissement `id.etablissement` pour la compagnie `id.compagnie`, résolue sur
 *  l'état `s`, que `refusDeLOffreDuService` a laissée passer : l'offre, son Flow tourné vers l'établissement
 *  (`avecLEtablissement`), le nom de l'établissement, le libellé de l'offre et son preneur désigné, ou au bien d'un héros son tenant, qui la prend. */
function priseDuService(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdentiteDeLaPrise): PriseDOffre & { offre: OffreDEtablissement } {
  const svc = garanti(servicesDuLieu(s, id.compagnie).find((x) => x.id === id.etablissement), id.etablissement, 'établissement du lieu');
  const offre = garanti(svc.offres.find((o) => o.id === id.offre), id.offre, 'offre de l’établissement');
  const tenant = offre.preneur ?? tenantDuBien(s, svc, id.compagnie);
  return {
    offre, flow: avecLEtablissement(offre.flow, lieuDeLaPrise(s, id.compagnie), svc, catalogueDu(s), id.compagnie), nom: svc.label, libelle: libelleDAction(offre), clotures: [],
    ...(id.compagnie === undefined ? {} : { compagnie: id.compagnie }), ...(tenant === undefined ? {} : { preneur: { heroId: tenant } }),
  };
}

const OFFRE_ACHAT_CHOIX = 'offre-achat-choix';
const OFFRE_ACHAT_MARCHANDAGE = 'offre-achat-marchandage';
const OFFRE_VENTE_CHOIX = 'offre-vente-choix';
const OFFRE_VENTE_MARCHANDAGE = 'offre-vente-marchandage';
/** Le genre de l'étape de Marchandage d'une offre, par sens. */
const GENRE_DU_MARCHANDAGE = { achat: OFFRE_ACHAT_MARCHANDAGE, vente: OFFRE_VENTE_MARCHANDAGE } as const satisfies Record<SensDuPrix, string>;

/** L'identité de la prise que porte le `meta` d'une étape de choix ou de Marchandage. */
const identiteDuMeta = (meta: CascadeStepMeta | undefined): IdentiteDeLaPrise => ({
  etablissement: meta?.etablissement ?? '', offre: meta?.offre ?? '',
  ...(meta?.compagnie === undefined ? {} : { compagnie: meta.compagnie }),
});

/** Le montant que le Marchandage de la prise `prise` module, en sous de cuivre : le prix de l'achat, ou la somme des
 *  `money` positifs du Flow de la vente. PUR. */
function montantDuNegoce({ offre, flow }: Pick<PriseDOffre, 'offre' | 'flow'>): number {
  if (offre.negoce === 'achat') return Number(offre.price?.montant.brass ?? 0);
  let brass = 0;
  walkFlow(flow, (n) => {
    if (n.kind === 'effet' && n.effet.type === 'ops') for (const op of n.effet.ops) if (op.op === 'money' && typeof op.montant.brass === 'number' && op.montant.brass > 0) brass += op.montant.brass;
  });
  return brass;
}

/** Le prix que fait le Marchandage de la prise `prise` à chaque variation. */
const prixDeLaPrise = (prise: Pick<PriseDOffre, 'offre' | 'flow'>): PrixAu => (pct) => fromBrass(montantDuNegoce(offreAuNegoce(prise.offre, prise.flow, pct)));

/** L'issue du Marchandage de l'étape jetée `step`, dans le sens `sens`, contre le marchand de son `meta`. */
const issueDeLOffre = (s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, sens: SensDuPrix) => issueDuNegoce(s, step, sens, !!step.meta?.merchantNegotiator, catalogueDu(s));

/** L'issue du prix que le marchandeur de l'étape de choix `step` prend sans marchander : le prix écrit, ou celui du
 *  Marchandage consigné (`variationConsignee`). */
const sansMarchanderAuChoix = (s: Jeu, step: CascadeStep): IssueDuNegoce => ({ ...sansMarchander(porteurDuChoix(s, step)), pct: issueFigee(step).pct });

/** La variation, dans le sens `sens`, du Marchandage consigné à l'établissement `id.etablissement` du lieu où se tient la
 *  compagnie `id.compagnie` ; `undefined` : on peut y marchander, passé le délai maison `marche-marchandage-delai-jours`.
 *  CRB 028 l.182 */
function variationConsignee(s: Jeu & Partial<CatalogueDeLaPartie>, { etablissement, compagnie }: Pick<IdentiteDeLaPrise, 'etablissement' | 'compagnie'>, sens: SensDuPrix | undefined): number | undefined {
  const lieu = lieuDuGroupe(s, compagnie)?.id;
  const consigne = lieu === undefined ? undefined : s.marchandagesDesLieux[lieu]?.[etablissement];
  return sens && consigne && dayIndex(s.gameTime) < consigne.jour + Number(regle('marche-marchandage-delai-jours', catalogueDu(s))) ? consigne[sens] : undefined;
}

/** Consigne à l'établissement de la prise le Marchandage jeté `step`, conclu ou refusé. CRB 028 l.182 */
function consignerLeMarchandage(get: Get, set: Set, step: CascadeStep): void {
  const { etablissement, compagnie } = identiteDuMeta(step.meta);
  const lieu = garanti(lieuDuGroupe(get(), compagnie), etablissement, 'lieu de l’établissement').id;
  const [achat, vente] = (['achat', 'vente'] as const).map((sens) => issueDeLOffre(get(), step, sens).pct);
  ecrireAuLieu(get, set, 'marchandagesDesLieux', lieu, (consignes) => ({ ...consignes, [etablissement]: { jour: dayIndex(get().gameTime), achat, vente } }));
}

/** Le dénouement d'une prise : refusé, avec la raison que dit `refuserGeste` ; sinon la prise et son prix. */
type DecisionDeLaPrise = { applique: Applique } & ({ refus: true; raison: RaisonDuRefus } | { refus: false; prise: PriseDOffre; prix: Money });

/** Le dénouement de la prise `id` dans le sens `sens` à l'issue `issue` de son Marchandage, lu sur l'état `s` : la prise
 *  résolue de nouveau (`priseDuService`) et son refus rejugé à la variation de l'issue (`refusDeLOffreDuService`), son
 *  prix, le refus du prix tel quel faute de marchandeur et le fait de prix (`entreesDuNegoce`). SOURCE UNIQUE du choix, de l'annonce de
 *  l'étape de Marchandage, de leurs appliers et du chemin sans marchandeur. PUR. Lustria 86 l.40 ; LDB 59 l.43 */
function decisionDeLaPrise(
  s: Jeu & Partial<CatalogueDeLaPartie>, id: IdentiteDeLaPrise, sens: SensDuPrix, issue: IssueDuNegoce,
): DecisionDeLaPrise {
  const raison = refusDeLOffreDuService(s, id.etablissement, id.offre, id.compagnie, issue.pct);
  if (raison) return { ...refusDuNegoce(entreesDuPrixTelQuel(issue)), raison };
  const prise = priseDuService(s, id);
  const prixAu = prixDeLaPrise(prise);
  return { refus: false, prise, prix: prixAu(issue.pct), applique: [...entreesDuPrixTelQuel(issue), ...entreesDuNegoce(issue, sens, prixAu)] };
}

/** Conclut la prise `id` que `decisionDeLaPrise` laisse passer à l'issue `issue`, à sa variation (`conclureLaPrise`) ;
 *  son refus se dit (`refuserGeste`). */
function conclureAuNegoce(get: Get, set: Set, id: IdentiteDeLaPrise, sens: SensDuPrix, issue: IssueDuNegoce): Applique {
  const d = decisionDeLaPrise(get(), id, sens, issue);
  if (d.refus) refuserGeste(get, set, d.raison);
  else conclureLaPrise(get, set, d.prise, issue.pct);
  return d.applique;
}

/** Les héros de la compagnie qui prend la prise `id`, qui peuvent la marchander. Lustria 86 l.52 */
const marchandeursDe = (s: Jeu, id: IdentiteDeLaPrise): Combatant[] =>
  membresDeLaCotisation(s, id.compagnie === undefined ? undefined : { compagnie: id.compagnie });

/** L'étape de Marchandage dans le sens `sens`, sur la prise et l'opposition de `meta`, que le marchandeur `porteur` a
 *  choisie ; annulée, rien n'est acheté, et la vente se conclut au prix écrit (`etapeDeConclusion`). MDG 81 l.78 */
function marchandageDeLOffre(s: Jeu & Partial<CatalogueDeLaPartie>, sens: SensDuPrix, meta: CascadeStepMeta, porteur: Combatant): BuiltCascadeStep {
  const cat = catalogueDu(s);
  const genre = GENRE_DU_MARCHANDAGE[sens];
  const id = identiteDuMeta(meta);
  const issue = sansMarchander(porteur);
  const decision = decisionDeLaPrise(s, id, sens, issue);
  const annulable = sens === 'achat' ? {} : { remplacement: [etapeDeConclusion(s, OFFRE_VENTE_CHOIX, { ...id }, issue, garanti(decision.refus ? undefined : decision, id.offre, 'prise au prix écrit'), undefined, undefined, cat)] };
  return etapeDeMarchandage(s, marchandeursDe(s, id), genre, dataLabel(priseDuService(s, id).libelle), combatStakeRef(genre, undefined, cat), meta, annulable, cat);
}

// Le prix écrit de l’offre de l’établissement, avant le jet de Marchandage.
export function devisMarchandeDuLieu(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep) {
  if (step.kind !== OFFRE_ACHAT_MARCHANDAGE && step.kind !== OFFRE_VENTE_MARCHANDAGE) return;
  const sens: SensDuPrix = step.kind === OFFRE_ACHAT_MARCHANDAGE ? 'achat' : 'vente';
  const prise = priseDuService(s, identiteDuMeta(step.meta));
  return { sens, estimation: prixDeLaPrise(prise)(0) };
}

/** Prend l'offre d'établissement de la prise `id` : sans `negoce`, au prix écrit (`conclureLaPrise`) ; sans marchandeur
 *  parmi les héros de la compagnie qui la prend, au prix écrit, dit ; à un établissement où l'on a déjà marchandé, au
 *  prix consigné (`variationConsignee`), à prendre ou à laisser ; sinon par les dés d'un marchand de MDG
 *  (`genererLOffreDuLieu`). Lustria 86 l.40, l.52 ; CRB 028 l.182 */
export function prendreLOffreDuService(get: Get, set: Set, id: IdentiteDeLaPrise): void {
  const prise = priseDuService(get(), id);
  const sens = prise.offre.negoce;
  if (!sens) return conclureLaPrise(get, set, prise, 0);
  if (!marchandeurDeLaPrise(get(), id)) {
    const applique = conclureAuNegoce(get, set, id, sens, sansMarchandeur());
    if (applique.length) get().ecrireAuJournal(applique);
    return;
  }
  if (variationConsignee(get(), id, sens) !== undefined) return ouvrirLeNegoceDeLaPrise(get, set, id, sens);
  ouvrirLeLot(get, set, { cible: 'offreDuLieu', ...id }, libelleDuMarchand(sens));
}

const libelleDuMarchand = (sens: SensDuPrix): PlayerText => t(sens === 'achat' ? 'cargo.leMarchand' : 'cargo.lAcheteur');

/** Le héros de la compagnie qui marchande la prise `id` ; `undefined` : personne ne le peut. */
const marchandeurDeLaPrise = (s: EtatDeLEtal, id: IdentiteDeLaPrise): Combatant | undefined =>
  marchandeurDuGroupe(marchandeursDe(s, id), s.catalogue);

/** Les dés du marchand de l'offre `id`, puis le choix du marchandeur, qui marchande ou prend au prix écrit (`etapeDAchat` à
 *  l'achat, `etapeDeConclusion` à la vente). MDG 81 l.29, l.31, l.78 ; LDB 59 l.43 */
function genererLOffreDuLieu(s: EtatDeLEtal, { etablissement, offre, compagnie }: IdentiteDeLaPrise, tirer: TirerAuLot): RenduDuLot {
  const id: IdentiteDeLaPrise = { etablissement, offre, ...(compagnie === undefined ? {} : { compagnie }) };
  const sens = garanti(priseDuService(s, id).offre.negoce, offre, 'offre qui se marchande');
  const { label, jet, negociateur } = opposantMaritime(false, libelleDuMarchand(sens), tirer, s.catalogue);
  return { poser: (get, set) => ouvrirLeNegoceDeLaPrise(get, set, id, sens, { merchantNegotiator: negociateur, opposed: oppositionDuMarchand(jet, label) }) };
}

/** Ouvre le choix de négoce de la prise `id` (`ouvrirLeChoixDeNegoce`), dans le sens `sens` : avec l'`opposition` figée, au
 *  prix écrit ou à marchander ; sans elle, au prix consigné (`variationConsignee`). MyEdO/game#7103 */
function ouvrirLeNegoceDeLaPrise(get: Get, set: Set, id: IdentiteDeLaPrise, sens: SensDuPrix, opposition?: CascadeStepMeta): void {
  const prise = priseDuService(get(), id);
  const marchandeur = garanti(marchandeurDeLaPrise(get(), id), id.offre, 'marchandeur de la prise');
  const issue: IssueDuNegoce = { ...sansMarchander(marchandeur), pct: opposition ? 0 : garanti(variationConsignee(get(), id, sens), id.offre, 'Marchandage consigné') };
  const decision = decisionDeLaPrise(get(), id, sens, issue);
  const plein = garanti(decision.refus ? undefined : decision, id.offre, 'prise au prix écrit ou consigné');
  ouvrirLeChoixDeNegoce(get, set, sens === 'achat'
    ? etapeDAchat(OFFRE_ACHAT_CHOIX, marchandeur, { ...id, pct: issue.pct, ...opposition }, plein, !opposition)
    : etapeDeConclusion(get(), OFFRE_VENTE_CHOIX, { ...id }, issue, plein, opposition, undefined, get().catalogue), dataLabel(prise.libelle));
}

/** Les actions que `creerActionsDuLieu` joue. */
export interface ActionsDuLieu {
  /** Rouvre l'écran du lieu où se tient le groupe (`lieuFlow`). */
  ouvrirLeLieu: () => void;
  /** PREND l'offre `offre` de l'établissement `etablissement` du lieu où se tient la compagnie `compagnie`, par défaut
   *  celle du groupe (`conclureLaPrise`). Refus DIT par `refusDePrendreLOffre` (`lieuFlow.ts`), le verdict du geste de
   *  l'écran du lieu et des achats d'interlude. #5477 */
  prendreLOffre: (etablissement: IdDeServiceDuLieu, offre: IdDOffreDuService, compagnie?: IdDeCompagnie) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLeLieu: { classe: 'monde', sujets: [] },
  prendreLOffre: { classe: 'monde', sujets: [2] },
} as const satisfies GestesDe<ActionsDuLieu>;

/** Rouvre l'écran du lieu où se tient le groupe, hors trajet ; prend l'offre d'un établissement du lieu
 *  (`prendreLOffreDuService`), refusée par `refusDePrendreLOffre`. */
export function creerActionsDuLieu(get: Get, set: Set) {
  return {
    ouvrirLeLieu: () => { if (lieuDuGroupe(get()) && !get().travelPlan) set({ lieuOuvert: true }); },
    prendreLOffre: (etablissement, offreId, compagnie) => {
      const refus = refusDePrendreLOffre(get(), etablissement, offreId, compagnie);
      if (refus) return void refuserGeste(get, set, refus);
      prendreLOffreDuService(get, set, { etablissement, offre: offreId, ...(compagnie === undefined ? {} : { compagnie }) });
    },
  } satisfies Partial<ActionsDuNoyau>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [OFFRE_ACHAT_CHOIX, OFFRE_ACHAT_MARCHANDAGE, OFFRE_VENTE_CHOIX, OFFRE_VENTE_MARCHANDAGE] as const;

/** L'application du choix de négoce `step` dans le sens `sens` : l'option `cle` prend au prix écrit, « Marchander »
 *  insère l'étape de Marchandage (`appliqueDuChoixDeNegoce`). */
const appliqueDuChoix = (get: Get, set: Set, step: CascadeStep, sens: SensDuPrix, cle: 'acheter' | 'conclure') => appliqueDuChoixDeNegoce(step, cle,
  () => conclureAuNegoce(get, set, identiteDuMeta(step.meta), sens, sansMarchanderAuChoix(get(), step)),
  (meta) => marchandageDeLOffre(get(), sens, meta, porteurDuChoix(get(), step)));

/** L'application de l'étape de Marchandage jetée `step` dans le sens `sens` : son issue consignée
 *  (`consignerLeMarchandage`), et la prise conclue à cette issue, sauf le marché refusé (`step.chosen`). MDG 81 l.78 */
function appliqueDuMarchandage(get: Get, set: Set, step: CascadeStep, sens: SensDuPrix): { applique?: Applique } {
  if (!estJete(step.result)) return {};
  consignerLeMarchandage(get, set, step);
  return step.chosen === 'conclure' ? { applique: conclureAuNegoce(get, set, identiteDuMeta(step.meta), sens, issueDeLOffre(get(), step, sens)) } : {};
}

/** L'annonce de l'étape de Marchandage jetée `step` dans le sens `sens` : ce que sa conclusion écrira. */
const annonceDuMarchandage = (s: Jeu, step: CascadeStep, sens: SensDuPrix) => decisionDeLaPrise(s, identiteDuMeta(step.meta), sens, issueDeLOffre(s, step, sens)).applique;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [OFFRE_ACHAT_CHOIX]: (get, set, step) => appliqueDuChoix(get, set, step, 'achat', 'acheter'),
    [OFFRE_ACHAT_MARCHANDAGE]: entrepris((get, set, step) => appliqueDuMarchandage(get, set, step, 'achat')),
    [OFFRE_VENTE_CHOIX]: (get, set, step) => appliqueDuChoix(get, set, step, 'vente', 'conclure'),
    [OFFRE_VENTE_MARCHANDAGE]: entrepris((get, set, step) => appliqueDuMarchandage(get, set, step, 'vente')),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    [OFFRE_ACHAT_MARCHANDAGE]: (s, step) => annonceDuMarchandage(s, step, 'achat'),
    [OFFRE_VENTE_MARCHANDAGE]: (s, step) => annonceDuMarchandage(s, step, 'vente'),
  } satisfies PartDeTable<'annonces', readonly [typeof OFFRE_ACHAT_MARCHANDAGE, typeof OFFRE_VENTE_MARCHANDAGE]>,
  generateursDEtal: { offreDuLieu: { gen: genererLOffreDuLieu } },
} satisfies FragmentDeTables;

/** La case où le groupe entre dans la scène `id` de son lieu (`entreeDansLaScene`) ; `undefined` ailleurs. */
const entreeAuLieu = (s: Jeu, id: string) => {
  const cible = lieuDuGroupe(s)?.scene.id === id ? sceneDuRegistre(id) : undefined;
  return cible && entreeDansLaScene(s, cible);
};

/** Entre au point d'intérêt du lieu, ou en regagne la scène (`entreesDuLieu`) : l'écran se ferme sur la scène où il mène ; ou joue une autre compagnie
 *  (`jouerLaCompagnie`), l'écran ouvert sur son lieu ; ou part avec une compagnie du lieu, de lui-même ou en réponse à son affiche, qu'il peut décliner, se dit prêt à partir, et la quitte
 *  (`compagnieRejointe.ts`) ; ou achète et cède une rumeur (`passageDesRumeurs.ts`). */
export function choixDuLieu(get: Get, set: Set) {
  return {
    ecranDuLieu: {
      entrer: (poi) => {
        const p = garanti(entreesDuLieu(get()).find((x) => x.id === poi), poi, 'entrée du lieu');
        set({ lieuOuvert: false });
        get().quitterLaScene(p.sceneId.id, undefined, entreeAuLieu(get(), p.sceneId.id));
      },
      jouer: (compagnie) => jouerLaCompagnie(get, set, compagnie),
      rejoindre: (compagnie) => rejoindreLaCompagnie(get, set, compagnie),
      engager: (affiche) => repondreALAffiche(get, set, affiche),
      refuser: (affiche) => declinerLaProposition(get, set, affiche),
      offrir: (pret) => seDirePret(set, pret),
      quitter: (compagnie) => quitterLaCompagnie(get, set, compagnie),
      acheterLaRumeur: (compagnie) => acheterLaRumeur(get, set, compagnie),
      payerDUneFaveur: (compagnie, heros) => payerDUneFaveur(get, set, compagnie, heros),
      cederLaRumeur: (rumeur) => cederLaRumeur(get, set, rumeur),
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** « Explorer » : l'écran se ferme sur la scène du lieu, où le groupe entre s'il n'y est pas, au point que son lieu nomme
 *  (`MapPlace.entry`), sinon du côté d'où il vient (`entreeDansLaScene`), à son camp dans son logis (`logisDuCamp`), ou se tient de nouveau, là ou à l'intérieur
 *  d'un de ses établissements (`aLInterieur`). */
export function sortiesDuLieu(get: Get, set: Set) {
  return {
    ecranDuLieu: () => {
      const { scene } = get();
      const ici = lieuDuGroupe(get());
      const resteIci = !!ici && (scene?.id === ici.scene.id || aLInterieur(get()));
      const sortis: Applique = [];
      const { party, enSceneDepuis, gameTime, catalogue } = get();
      set({ lieuOuvert: false, ...(resteIci && enSceneDepuis === null ? { enSceneDepuis: gameTime, party: party.map((h) => horsDeLaScene(h, sortis, catalogue)) } : {}) });
      if (sortis.length) get().ecrireAuJournal(sortis);
      if (!ici || resteIci) return;
      const c = compagnieParId(get(), get().compagnieDuGroupe);
      const logis = c && campDe(get(), c) === ici.id ? logisDuCamp(get(), c)?.scene : undefined;
      if (logis) return get().quitterLaScene(logis.id);
      get().quitterLaScene(ici.scene.id, ici.entry, ici.entry === undefined ? entreeAuLieu(get(), ici.scene.id) : undefined);
      // Le groupe qui arrive se pose dans la scène du lieu et joue les déclencheurs de sa case, comme au départ de la partie.
      poserLeGroupe(get, set, get().partyPos);
    },
  } satisfies Partial<SortiesDeFenetre>;
}
