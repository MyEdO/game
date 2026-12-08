/**
 * LE LIEU OÙ SE TIENT LE GROUPE (#3534) : l'arrivée d'un trajet, qui pose le lieu et ouvre son écran sans entrer dans
 * sa scène ; « Explorer », la sortie de l'écran, qui entre dans la scène du lieu ; le geste qui rouvre l'écran ; et
 * l'entrée à un point d'intérêt du plan du lieu, qui mène à sa scène (#3611, `fenetreChoisir('ecranDuLieu', 'entrer', …)`) ;
 * l'op du monde `deplacerCompagnie`, qui pose la position d'une compagnie, celle du groupe par défaut (#5753), et le choix
 * d'une autre compagnie à jouer (`fenetreChoisir('ecranDuLieu', 'jouer', …)`, #5474).
 */
import type { IdDEtablissement } from '../lib/idDeLieu';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import {
  avecLaPosition,
  compagnieDeLOp,
  compagnieParId,
  compagnieTenante,
  positionDuGroupe,
  refusDeLaCompagnieDeLOp,
  refusDeLaTenue,
  refusEnRoute,
} from './compagnies';
import type { IdDeCompagnie } from './designations';
import { jouerLaCompagnie, refusDEntretienDu } from './partyFlow';
import {
  lieuDuGroupe,
  refusDuNoeud,
  nomDuPoi,
  placeServices,
  type EtatDuLieuDuGroupe,
  refusDAcces,
  type MapPlace,
  type PlacePoi,
  type ResolvedPlaceService,
  type ServiceDHebergement,
} from './worldMap';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { conditionCtxDe } from './bourseFlow';
import { enFonction } from '../engine/croissances';
import { refuserGeste } from './refusVisible';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { fenetreDuJeu } from './combatAuto';
import type { CorpsDesChoix } from './choixDesFenetres';
import { garanti } from '../lib/garanti';
import { reecrireFlow, walkFlow } from '../engine/flowCore';
import type { Offre } from '../data/schemas/grammaire/offre';
import { exigeLInterlude } from '../data/schemas/grammaire/mecanique';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { prendreUneOffre, refusDeLOffre } from './interactionsDExploration';
import { libelleDAction } from './monde/usable';
import { catalogueDu } from '../engine/catalogueDu';
import { t } from '../i18n';
import { nomDuSiege, siegeDeLaCompagnie, worldSeat } from './sieges';
import { idDEtablissementSchema, refDeLieuDe } from '../data/schemas/grammaire/lieu';
import type { OpDeDeplacement } from '../engine/ops';

/** Le groupe arrive au lieu `to` au bout d'un trajet ou d'un naufrage : l'état après l'op `deplacerCompagnie` qui l'y
 *  pose (`apresLeDeplacement`), et son écran tient la main. */
export function arriverAuLieu(get: Get, set: Set, to: MapPlace): void {
  set({ ...apresLeDeplacement({ op: 'deplacerCompagnie', vers: { lieu: { id: to.id } } }, get()), lieuOuvert: true });
}

/** Le patch du groupe qui quitte son lieu et sa scène pour la route : l'état après l'op `deplacerCompagnie` qui le sort
 *  des lieux (`apresLeDeplacement`). */
export const quitterLeLieu = (s: EtatDuDeplacement) => apresLeDeplacement({ op: 'deplacerCompagnie', vers: null }, s);

type EtatDuDeplacement = Pick<Jeu, 'travelPlan' | 'worldMap' | 'compagnies' | 'compagnieDuGroupe' | 'lieuOuvert' | 'enSceneDepuis'>;

/** Le refus pur de l'op `o` sur l'état `s` : une compagnie que la partie n'a pas, la compagnie du groupe en route (son
 *  trajet, `travelPlan`), ou un nœud absent de la carte de l'état ; `null` : elle se joue. */
export function refusDuDeplacement(o: OpDeDeplacement, s: Omit<EtatDuDeplacement, 'lieuOuvert' | 'enSceneDepuis'>): string | null {
  const compagnie = compagnieDeLOp(o, s);
  return refusDeLaCompagnieDeLOp(s, compagnie)
    ?? (compagnie === s.compagnieDuGroupe ? refusEnRoute(s) : null)
    ?? (o.vers === null ? null : refusDuNoeud(s, refDeLieuDe(o.vers)));
}

/** L'état où l'op `o` s'est jouée, seul état après d'un déplacement : la position de la compagnie qu'elle désigne
 *  (`avecLaPosition`) ; pour la compagnie du groupe, sa sortie des lieux ferme l'écran du lieu et la sort de sa scène
 *  (`enSceneDepuis`), son arrivée d'une route (`positionDuGroupe` nulle) ouvre l'écran du lieu ; une op refusée
 *  (`refusDuDeplacement`) le laisse tel quel. PUR. MyEdO/game#5221, plan du lot B § « Rencontre du groupe (G3) » */
function apresLeDeplacement(o: OpDeDeplacement, s: EtatDuDeplacement): Pick<Jeu, 'compagnies' | 'lieuOuvert' | 'enSceneDepuis'> {
  const { compagnies, lieuOuvert, enSceneDepuis } = s;
  if (refusDuDeplacement(o, s) !== null) return { compagnies, lieuOuvert, enSceneDepuis };
  const compagnie = compagnieDeLOp(o, s);
  const vers = o.vers === null ? null : refDeLieuDe(o.vers);
  const apres = avecLaPosition(s, vers, compagnie);
  if (compagnie !== s.compagnieDuGroupe) return { ...apres, lieuOuvert, enSceneDepuis };
  if (vers === null) return { ...apres, lieuOuvert: false, enSceneDepuis: null };
  return { ...apres, lieuOuvert: positionDuGroupe(s) === null || lieuOuvert, enSceneDepuis };
}

/** Joue l'op `o` sur l'état de la partie. */
export function jouerLeDeplacement(get: Get, set: Set, o: OpDeDeplacement): [] {
  set(apresLeDeplacement(o, get()));
  return [];
}

/** Les services du lieu où se tient la compagnie `compagnie`, par défaut celle du groupe (`placeServices`, à l'offre de
 *  repos de la scène du lieu) ; aucun hors de tout lieu. */
export function servicesDuLieu(s: EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>, compagnie?: IdDeCompagnie): ResolvedPlaceService[] {
  const ici = lieuDuGroupe(s, compagnie);
  return ici ? placeServices(ici, sceneDuRegistre(ici.scene.id), catalogueDu(s)) : [];
}

/** La raison de la fermeture du service `svc` du lieu à la compagnie `compagnie`, par défaut celle du groupe : établissement
 *  vacant (`enFonction`), puis son accès réservé (`refusDAcces`), sous la `conditionCtxDe` de la compagnie ; `null` : il
 *  lui est ouvert. MyEdO/game#5214 ; Lustria 86 l.30 */
export function refusDuService(s: Jeu, svc: ResolvedPlaceService, compagnie?: IdDeCompagnie): string | null {
  const ctx = conditionCtxDe(s, compagnie);
  const ici = lieuDuGroupe(s, compagnie);
  const etablissement = ici?.services?.find((e) => e.id === svc.id);
  if (ici && etablissement && ctx.monde && !enFonction(ici, etablissement, ctx.monde)) return t('lieu.serviceVacant', { service: svc.label });
  return svc.acces ? refusDAcces(svc.acces, ctx) : null;
}

/** La raison de la fermeture du service `id` du lieu (`refusDuService`), ou `null`. Un id qu'aucun service du lieu ne
 *  porte est laissé au geste, qui le refuse à sa façon. PUR. */
export function refusDuServiceFerme(s: Jeu, id: string | undefined): string | null {
  const svc = servicesDuLieu(s).find((x) => x.id === id);
  return svc ? refusDuService(s, svc) : null;
}

/** Un service à échoppe : il porte l'archétype de son marchand (`merchantArchetype`). */
export type Echoppe = ResolvedPlaceService & { id: IdDEtablissement; merchantArchetype: string };

/** Les échoppes du lieu où se tient la compagnie `compagnie`, par défaut celle du groupe : ce qu'ouvre
 *  `ouvrirLaBoutique`. MyEdO/game#5214 */
export function echoppesDuLieu(s: EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>, compagnie?: IdDeCompagnie): Echoppe[] {
  return servicesDuLieu(s, compagnie).filter((svc): svc is Echoppe => svc.merchantArchetype !== undefined);
}

/** Les établissements d'hébergement du lieu où se tient le groupe : où `ouvrirLeRepos` et `recueillirLesRumeurs` (l'offre
 *  `informations`) se jouent. */
export function hebergementsDuLieu(s: EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>): ServiceDHebergement[] {
  return servicesDuLieu(s).filter((svc): svc is ServiceDHebergement => svc.category === 'auberge');
}

/** Un point d'intérêt du plan du lieu qui mène à une scène, nommé. */
export interface EntreeDuLieu { id: string; label: string; sceneId: NonNullable<PlacePoi['sceneId']> }

/** Les points d'intérêt du plan du lieu où se tient le groupe qui mènent à une scène : la leur (`PlacePoi.sceneId`), ou
 *  celle de l'établissement qu'ils visent (`PlaceService.scene`), nommés par `nomDuPoi`. */
export function entreesDuLieu(s: EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>): EntreeDuLieu[] {
  const services = servicesDuLieu(s);
  return (lieuDuGroupe(s)?.poi ?? []).flatMap((poi): EntreeDuLieu[] => {
    const sceneId = poi.sceneId ?? services.find((svc) => svc.id === poi.service.id)?.scene;
    return sceneId ? [{ id: poi.id, label: nomDuPoi(poi, services), sceneId }] : [];
  });
}

/** Refus d'un choix de l'écran du lieu tant qu'une autre fenêtre tient la main : la raison, ou `null`. */
const refusHorsDeLEcran = (s: Jeu): string | null => (fenetreDuJeu(s)?.cle === 'ecranDuLieu' ? null : t('lieu.horsDeLEcran'));

/** Raison du refus de JOUER la compagnie `compagnie` : hors de l'écran du lieu (`refusHorsDeLEcran`), jeu sans réserve
 *  (le groupe engagé y passe), compagnie tenue par l'IA (`refusDeLaTenue`) ou par un autre siège que celui du monde
 *  (`siegeDeLaCompagnie`), entretien dû (`refusDEntretienDu`), compagnie à aucun lieu de la carte ; `null` si elle se
 *  joue. MyEdO/game#5474 ; MyEdO/game#5214 ; MyEdO/game#5221 */
export function refusDeJouerLaCompagnie(s: Jeu, compagnie: IdDeCompagnie): string | null {
  const c = compagnieParId(s, compagnie);
  const siege = siegeDeLaCompagnie(s, compagnie);
  return refusHorsDeLEcran(s)
    ?? (s.tientUneReserve ? null : t('pf.sansReserve'))
    ?? refusDeLaTenue(compagnieTenante(s, compagnie))
    ?? (siege === worldSeat(s) ? null : t('pf.compagnieDUnSiege', { nom: c?.label ?? compagnie, siege: nomDuSiege(s.net, siege) }))
    ?? refusDEntretienDu(s)
    ?? (c?.position ? null : t('pf.compagnieHorsDesLieux', { nom: c?.label ?? compagnie }));
}

/** Refus d'entrer au point d'intérêt `poi` du lieu : la raison, ou `null`. Hors de l'écran du lieu, ou vers une scène
 *  absente du registre. */
export function refusDEntrerAuPoint(s: Jeu, poi: EntreeDuLieu): string | null {
  return refusHorsDeLEcran(s) ?? (sceneDuRegistre(poi.sceneId.id) ? null : t('lieu.pointSansScene', { poi: poi.label }));
}

/** L'offre `offre` ouvre-t-elle l'écran `boutique` de son établissement : un effet `ouvrirLEtablissement` à l'écran
 *  `boutique`, en un nœud quelconque de son Flow (`walkFlow`). PUR. #5477 */
const ouvreLaBoutique = (offre: Offre): boolean =>
  !walkFlow(offre.flow, (n) => (n.kind === 'effet' && n.effet.type === 'ouvrirLEtablissement' && n.effet.ecran === 'boutique' ? 'stop' : undefined));

/** Une échoppe du lieu et son offre d'achat : la première de ses offres qui ouvre sa boutique (`ouvreLaBoutique`). */
export interface EchoppeAchetable { echoppe: Echoppe; offre: Offre }

/** Les échoppes du lieu où se tient la compagnie `compagnie` (`echoppesDuLieu`) qui ont une offre d'achat, et cette
 *  offre : les seules où l'on achète hors de l'écran du lieu (achats d'interlude, délégation). #5477 */
export function echoppesAchetables(s: EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>, compagnie?: IdDeCompagnie): EchoppeAchetable[] {
  return echoppesDuLieu(s, compagnie).flatMap((echoppe) => {
    const offre = echoppe.offres.find(ouvreLaBoutique);
    return offre ? [{ echoppe, offre }] : [];
  });
}

/** Une offre d'un établissement du lieu qui ne se prend qu'à l'interlude. */
export interface OffreDInterlude { etablissement: ResolvedPlaceService; offre: Offre }

/** Les offres des établissements du lieu où se tient la compagnie `compagnie`, par défaut celle du groupe, dont l'accès
 *  exige l'interlude (`exigeLInterlude`) : elles se prennent aux achats d'interlude. Lustria 86 l.34-40 */
export function offresDInterlude(s: EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>, compagnie?: IdDeCompagnie): OffreDInterlude[] {
  return servicesDuLieu(s, compagnie).flatMap((etablissement) =>
    etablissement.offres.filter((offre) => offre.when && exigeLInterlude(offre.when)).map((offre) => ({ etablissement, offre })));
}

/** Le Flow `flow` de l'offre d'un établissement, chaque effet `ouvrirLEtablissement` tourné vers l'établissement
 *  `etablissement` qui la porte, et vers la compagnie `compagnie` qui la prend quand elle est donnée. Immuable.
 *  `docs/plans/2026-12-01-lieu-unique.md` § 7.4 ; #5477 */
export function avecLEtablissement(flow: Flow, etablissement: string, compagnie?: IdDeCompagnie): Flow {
  return reecrireFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'ouvrirLEtablissement'
    ? { ...n, effet: { ...n.effet, etablissement: { id: idDEtablissementSchema.parse(etablissement) }, ...(compagnie === undefined ? {} : { compagnie: { id: compagnie } }) } }
    : n));
}

/** Pourquoi l'offre `offreId` de l'établissement `etablissement` du lieu où se tient la compagnie `compagnie` (par défaut
 *  celle du groupe) ne se prend pas, quelle que soit la fenêtre, dans l'ordre : l'établissement absent du lieu
 *  (`servicesDuLieu`) ou fermé (`refusDuService`), l'offre absente de ses offres, puis le refus de l'offre
 *  (`refusDeLOffre`) ; `null` : elle se prend. Le refus de l'offre que le verbe (`refusDePrendreLOffre`), les achats
 *  d'interlude et la délégation lisent, chacun sous sa fenêtre. PUR. #5477 */
export function refusDeLOffreDuService(s: Jeu, etablissement: string, offreId: string, compagnie?: IdDeCompagnie): string | null {
  const svc = servicesDuLieu(s, compagnie).find((x) => x.id === etablissement);
  if (!svc) return t('lieu.serviceInconnu', { service: etablissement });
  const ferme = refusDuService(s, svc, compagnie);
  if (ferme) return ferme;
  const offre = svc.offres.find((o) => o.id === offreId);
  return offre ? refusDeLOffre(s, offre, avecLEtablissement(offre.flow, svc.id, compagnie)) : t('jouerAction.refus.offreAbsente', { action: offreId });
}

/** L'offre `offreId` de l'établissement `etablissement` est-elle un achat d'interlude : la phase des achats tient la main
 *  et l'offre est celle d'achat d'une échoppe du lieu (`echoppesAchetables`) ou une offre d'interlude (`offresDInterlude`).
 *  PUR. #5477 */
const estUnAchatDInterlude = (s: Jeu, etablissement: string, offreId: string): boolean =>
  fenetreDuJeu(s)?.cle === 'interlude' && s.interlude?.phase === 'achats'
  && (echoppesAchetables(s).some((e) => e.echoppe.id === etablissement && e.offre.id === offreId)
    || offresDInterlude(s).some((e) => e.etablissement.id === etablissement && e.offre.id === offreId));

/** Pourquoi le verbe `prendreLOffre` ne prend pas l'offre `offreId` de l'établissement `etablissement` pour la compagnie
 *  `compagnie`, dans l'ordre : une autre fenêtre que l'écran du lieu tient la main, hors achat d'interlude
 *  (`estUnAchatDInterlude`), le combat, la décision de groupe d'un achat d'interlude (`refusDeDecisionDeGroupe`), puis le
 *  refus de l'offre (`refusDeLOffreDuService`) ; `null` : elle se prend. Verdict UNIQUE du verbe et de son geste
 *  (`lieuEnVue`). PUR. */
export function refusDePrendreLOffre(s: Jeu, etablissement: string, offreId: string, compagnie?: IdDeCompagnie): string | null {
  const fenetre = fenetreDuJeu(s);
  const achatDInterlude = estUnAchatDInterlude(s, etablissement, offreId);
  if (fenetre && fenetre.cle !== 'ecranDuLieu' && !achatDInterlude) return t('jouerAction.refus.mainTenue');
  if (s.battle || s.mode !== 'exploration') return t('jouerAction.refus.enCombat');
  return (achatDInterlude ? refusDeDecisionDeGroupe(s) : null) ?? refusDeLOffreDuService(s, etablissement, offreId, compagnie);
}

/** Rouvre l'écran du lieu où se tient le groupe, hors trajet ; prend l'offre d'un établissement du lieu
 *  (`prendreUneOffre`), refusée par `refusDePrendreLOffre`. */
export function creerActionsDuLieu(get: Get, set: Set) {
  return {
    ouvrirLeLieu: () => { if (lieuDuGroupe(get()) && !get().travelPlan) set({ lieuOuvert: true }); },
    prendreLOffre: (etablissement, offreId, compagnie) => {
      const refus = refusDePrendreLOffre(get(), etablissement, offreId, compagnie);
      if (refus) return void refuserGeste(get, set, refus);
      const svc = garanti(servicesDuLieu(get(), compagnie).find((x) => x.id === etablissement), etablissement, 'établissement du lieu');
      const offre = garanti(svc.offres.find((o) => o.id === offreId), offreId, 'offre de l’établissement');
      prendreUneOffre(get, set, { offre, flow: avecLEtablissement(offre.flow, svc.id, compagnie), nom: svc.label, libelle: libelleDAction(offre), clotures: [], compagnie });
    },
  } satisfies Partial<ActionsDuNoyau>;
}

/** Entre au point d'intérêt du lieu : l'écran se ferme sur la scène où il mène ; ou joue une autre compagnie
 *  (`jouerLaCompagnie`), l'écran ouvert sur son lieu. */
export function choixDuLieu(get: Get, set: Set) {
  return {
    ecranDuLieu: {
      entrer: (poi) => {
        const p = garanti(entreesDuLieu(get()).find((x) => x.id === poi), poi, 'entrée du lieu');
        set({ lieuOuvert: false });
        get().quitterLaScene(p.sceneId.id);
      },
      jouer: (compagnie) => jouerLaCompagnie(get, set, compagnie),
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** « Explorer » : l'écran se ferme sur la scène du lieu, où le groupe entre s'il n'y est pas, ou se tient de nouveau. */
export function sortiesDuLieu(get: Get, set: Set) {
  return {
    ecranDuLieu: () => {
      const ici = lieuDuGroupe(get());
      const resteIci = !!ici && get().scene?.id === ici.scene.id;
      set({ lieuOuvert: false, ...(resteIci ? { enSceneDepuis: get().enSceneDepuis ?? get().gameTime } : {}) });
      if (ici && !resteIci) get().quitterLaScene(ici.scene.id, ici.entry);
    },
  } satisfies Partial<SortiesDeFenetre>;
}
