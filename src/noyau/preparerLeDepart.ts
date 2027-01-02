/**
 * PRÉPARER LE DÉPART (MyEdO/game#5602) : la fenêtre où le groupe lit, avant une route qui passe une nuit dehors, ce que son
 * trajet demande et ce qu'il en porte (`previsionsDeTrajet`), qui y tient quel poste, l'argent qu'il garde pour la route,
 * et d'où il achète ce qui manque aux étals de son lieu (`emplettesDesPreparatifs`), puis part. Elle se lit et se joue
 * comme les compagnies de l'IA s'équipent (`tourDeCampagne/`).
 */
import { modesDeLaRoute } from './carteEnVue';
import type { ModeDuTrajet } from './carteEnVue';
import { activityById } from '../engine/activities';
import { refusCandidatActivite, type ActivityDef } from '../engine/equipageDEtape';
import { activitesDeVoyage, activitesDuPoste } from '../engine/postesDEtape';
import { catalogEntryOf } from '../engine/articles';
import { refKey } from '../engine/careerSlots';
import { catalogueDu } from '../engine/catalogueDu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { distanceDeRoute, type Distance, type TravelMode } from '../engine/travel';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { IconId } from '../data/schemas/icons';
import type { NomDeDonnee } from '../i18n/playerText';
import { emplettesDesPreparatifs, faireLesEmplettes, type EmpletteALEtal } from './achatsALEtal';
import { conditionCtxDe, cotisationDeLaCompagnie, bourseDeLaCotisation } from './bourseFlow';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { VERBE_DE_CHOIX, type AxeDe, type ChoixDesFenetres, type CorpsDesChoix } from './choixDesFenetres';
import { voiesDuTestDeFlux } from '../engine/voiesDuTest';
import { avecLaCompagnie, avecLaPosition, compagnieParId, type VoyageursDuTrajet } from './compagnies';
import { transmettreLObjet } from './progressionDuHeros';
import { besoinsDuConvoi, cargaisonDe, donsDeLaCargaison } from './convoi';
import type { IdDActivite, IdDeModeDeVoyage, IdDePreparatif, IdDeRoute } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { etalsDuLieu, type EtalDuLieu } from './merchantFlow';
import {
  idDuPreparatif,
  SORTES_NECESSAIRES,
  testsAuDepart,
  type AideDuPreparatif,
  type ObjetDuPreparatif,
  type Preparatif,
  type SorteDePreparatif,
} from './preparatifs';
import { vaSurLEau } from '../engine/coque';
import { previsionsDeTrajet, sePrepare, type PrevisionsDeTrajet, type TronconPaye } from './previsionsDeTrajet';
import {
  afficheDe,
  afficheEnVue,
  candidatEnVue,
  candidatsAuPoste,
  engagerLeCandidat,
  gagesOffertsAuPoste,
  lieuDeRecrutement,
  type AfficheEnVue,
  poserLAffiche,
  retirerLAffiche,
  sonderLeLieu,
  type CandidatEnVue,
} from './recrutement';
import { refuserGeste } from './refusVisible';
import { chanceDeRencontre, type ChanceDeRencontre } from './rencontresDeVoyage';
import { testeurPrevu } from './jetDeGroupe';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import { refermer } from './stateFields';
import { cheminVers, routesDepuis } from './tourDeCampagne/conduite';
import { joursDuTour } from './tourDeCampagne/reglage';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import { type OrdreDeCampagne } from './tourDeCampagne/etat';
import { devisDeTrajet, type ConduiteDuDepart } from './devisDeTrajet';
import { refusDeDepart } from './travelFlow';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import { marcheursDe, postesDeLaRoute, profilDuTrajet } from './voyageursDuTrajet';
import { lieuDuGroupe, placeById, profilDeVoyageDeLaRoute, type MapRoute, lignee, regionDe, savoirsDesRegions } from './worldMap';
import { otherEnd, routesCliquables } from './routesDuPlan';
import { saisonDeLaRoute } from './meteoDeLaRoute';
import type { GestesDe } from './classesDesActions';

/** Le départ que le groupe prépare : sa première route, son mode de voyage, et le lieu où il mène au-delà d'elle ; absent :
 *  l'autre bout de la route ; `poste` : le poste à pourvoir qu'il y cherche, `gages` : ce que son affiche en offre, en sous de
 *  cuivre par semaine ; `conduite` : comment il mène son véhicule, ou le bateau qu'il prend. */
export interface DepartEnPreparation { route: IdDeRoute; mode: IdDeModeDeVoyage; vers?: IdDeLieu; poste?: IdDActivite; gages?: number; conduite?: ConduiteDuDepart }

type EtatDuDepart = Jeu & CatalogueDeLaPartie;

/** L'argent, en sous de cuivre, que la compagnie du groupe garde au cas où, tant qu'elle ne l'a pas réglé, et le pas de son
 *  réglage. Valeurs maison MyEdO/game#5602 */
const EPARGNE_DE_DEPART = 240;
const PAS_DE_L_EPARGNE = 60;

/** Le dessin de chaque sorte de préparatif ; une Activité montre le sien. */
const ICONE_DE_LA_SORTE: Record<SorteDePreparatif, IconId> = {
  vivres: 'ressource/vivres', pansement: 'journal/soin', vetement: 'objet/cape', abri: 'repos/campement', couchage: 'repos/lit',
  carte: 'expedition/cartographie', orientation: 'voyage/boussole', activite: 'expedition/cartographie',
};

/** Qui part : sous un tour de campagne, la compagnie du groupe à la marche de sa compagnie ; sinon le groupe. */
const quiPart = (s: Jeu): VoyageursDuTrajet => (s.tourDeCampagne ? { compagnie: s.compagnieDuGroupe } : 'groupe');

/** Le tronçon de la route `route` depuis `depuis` en `mode`, à son devis (`devisDeTrajet`) ; aucun sans plan. */
function tronconDe(s: EtatDuDepart, route: MapRoute, depuis: IdDeLieu, mode: TravelMode, opts: ConduiteDuDepart = {}): TronconPaye[] {
  const { plan, passage, peages, etapes, contourne } = devisDeTrajet(s, quiPart(s), route, depuis, mode, opts);
  return plan ? [{ route, mode, vers: otherEnd(route, depuis), jours: plan.days, passage: passage?.cost ? toBrass(passage.cost) : 0, billet: passage?.billet, peages, etapes, contourne }] : [];
}

/** Chaque façon de prendre la première route du départ en préparation (`modesDeLaRoute`) ; aucune sans lui. PUR. MyEdO/game#6516 */
export function modesDuDepart(s: EtatDuDepart): ModeDuTrajet[] {
  const ici = lieuDuGroupe(s);
  const route = s.worldMap?.routes.find((r) => r.id === s.preparation?.route);
  return ici && route ? modesDeLaRoute(s, route, ici.id) : [];
}

/** Celle que le groupe a choisie. PUR. */
export const modeChoisi = (s: EtatDuDepart, modes = modesDuDepart(s)): ModeDuTrajet | undefined => {
  const { mode, conduite } = s.preparation ?? {};
  return modes.find((m) => m.mode.id === mode && (['bateau', 'allure', 'rythme', 'propulsion'] as const).every((cle) => m.conduite?.[cle] === conduite?.[cle]));
};

/** Le départ en préparation, lu sur la carte : sa première route, le lieu qu'elle quitte, celui où le départ mène, par le
 *  chemin de sa compagnie au-delà d'elle (`cheminVers`), et ses prévisions, le retour compris quand il se reprend du bout, et ce que le groupe y paie d'avance en sous, passage et péages, rien sous un tour de campagne ; `null` sans préparation, ou quand le groupe n'en tient plus le
 *  départ. */
function departLu(s: EtatDuDepart): { route: MapRoute; mode: TravelMode; depuis: IdDeLieu; vers: IdDeLieu; contourne: boolean; voyageurs: VoyageursDuTrajet; aller: number; previsions: PrevisionsDeTrajet; davance: number } | null {
  const ici = lieuDuGroupe(s);
  const route = s.preparation && s.worldMap?.routes.find((r) => r.id === s.preparation!.route);
  if (!route || !ici || !routesCliquables(s.worldMap!, ici.id, conditionCtxDe(s)).some((r) => r.route.id === route.id)) return null;
  const mode = s.preparation!.mode as TravelMode;
  const bout = otherEnd(route, ici.id);
  const vers = s.preparation!.vers ?? bout;
  const { conduite } = s.preparation!;
  const premier = tronconDe(s, route, ici.id, mode, conduite);
  const suite = vers === bout ? [] : cheminVers(s, s.compagnieDuGroupe, bout, vers, undefined);
  if (!premier.length || (vers !== bout && !suite.length)) return null;
  const revient = routesCliquables(s.worldMap!, bout, conditionCtxDe(s)).some((r) => r.route.id === route.id);
  const retour = vers !== bout ? cheminVers(s, s.compagnieDuGroupe, vers, ici.id, undefined) : revient ? tronconDe(s, route, vers, mode, conduite) : [];
  const voyageurs = quiPart(s);
  return { route, mode, depuis: ici.id, vers, contourne: !!premier[0].contourne, voyageurs, aller: [...premier, ...suite].reduce((n, x) => n + x.jours, 0), previsions: previsionsDeTrajet(s, voyageurs, { aller: [...premier, ...suite], sejour: joursDuTour(s), retour }), davance: voyageurs === 'groupe' ? premier[0].passage + premier[0].peages : 0 };
}

/** Un lieu lointain que la compagnie du groupe peut gagner d'ici en préparant son départ : son nom, sa distance, les jours
 *  de l'aller, le geste qui en ouvre les préparatifs et ce qui le refuse. */
export interface ExpeditionEnVue { lieu: IdDeLieu; vers: string; distance: Distance; jours: number; geste: GesteDuNoyau; refus: RaisonDuRefus | null }

/** Les lieux au-delà des routes qui partent du lieu `ici`, dont la dernière route se prépare (`sePrepare`), au plus court
 *  par les routes de la compagnie du groupe (`cheminVers`), sous un tour de campagne ; le refus d'un premier pas se lit une
 *  fois pour tous les lieux où il mène. PUR. MyEdO/game#5602 ; MyEdO/game#5982 */
export function expeditionsDepuis(s: EtatDuDepart, ici: IdDeLieu): ExpeditionEnVue[] {
  const id = s.compagnieDuGroupe;
  if (!s.tourDeCampagne) return [];
  const { distance, precedent, premierPas, cheminVers: cheminDIci } = routesDepuis(s, id, ici);
  const refus = new Map<string, RaisonDuRefus | null>();
  const refusDuPas = ({ route, mode, bateau }: TronconPaye): RaisonDuRefus | null => {
    const pas = `${route.id}/${mode}/${bateau ?? ''}`;
    if (!refus.has(pas)) refus.set(pas, refusDePartir({ ...s, preparation: { route: route.id, mode, ...(bateau ? { conduite: { bateau } } : {}) } }));
    return refus.get(pas) ?? null;
  };
  return [...precedent].flatMap(([lieu, route]): ExpeditionEnVue[] => {
    if (premierPas.get(lieu) === route) return [];
    const chemin = cheminDIci(lieu);
    const { mode, jours } = garanti(chemin[chemin.length - 1], lieu, 'chemin du lieu atteint');
    if (!sePrepare(s, route, mode, jours)) return [];
    const [premier] = chemin;
    return [{
      lieu, vers: garanti(placeById(s.worldMap!, lieu), lieu, 'destination de l’expédition').label,
      distance: distanceDeRoute(garanti(distance.get(lieu), lieu, 'distance du lieu atteint'), false), jours: chemin.reduce((n, t) => n + t.jours, 0),
      geste: { verbe: 'ouvrirLesPreparatifs', args: premier.bateau ? [premier.route.id, premier.mode, lieu, { bateau: premier.bateau }] : [premier.route.id, premier.mode, lieu] },
      refus: refusDuPas(premier),
    }];
  });
}

/** Ce que la bourse commune de la compagnie du groupe porte, en sous de cuivre. */
const bourseDuGroupe = (s: Jeu): number => toBrass(bourseDeLaCotisation(s, cotisationDeLaCompagnie(s, s.compagnieDuGroupe)));

/** Ce que la compagnie du groupe garde au cas où, en sous de cuivre : son réglage (`Compagnie.epargne`), sinon
 *  `EPARGNE_DE_DEPART`, au plus ce que sa bourse porte. */
export const epargneDuGroupe = (s: Jeu): number => Math.min(compagnieParId(s, s.compagnieDuGroupe)?.epargne ?? EPARGNE_DE_DEPART, bourseDuGroupe(s));

/** Les bornes de ce que la compagnie du groupe garde au cas où, en sous de cuivre. */
export const bornesDeLEpargne = (s: Jeu): { min: number; max: number; pas: number } => ({ min: 0, max: bourseDuGroupe(s), pas: PAS_DE_L_EPARGNE });

/** L'achat de `preparatifs` aux `etals` du lieu, la bourse conservant l'argent de la route et la réserve du joueur. */
const achatDe = (s: EtatDuDepart, voyageurs: VoyageursDuTrajet, { passages, peages, auberges }: Pick<PrevisionsDeTrajet, 'passages' | 'peages' | 'auberges'>, preparatifs: readonly Preparatif[], etals: () => readonly EtalDuLieu[]) =>
  emplettesDesPreparatifs(s, s.compagnieDuGroupe, marcheursDe(s, voyageurs).filter((h) => !h.dead).map((h) => h.id), preparatifs, { reserve: Math.ceil(passages + peages + auberges + epargneDuGroupe(s)), etals });

const prixDes = (emplettes: readonly EmpletteALEtal[]): Money => fromBrass(emplettes.reduce((n, { prix }) => n + prix, 0));

/** Les clés d'étal de l'objet `o` d'une voie, une par sujet. PUR. */
const clesDe = (o: Preparatif['voies'][number][number]): string[] => o.sujets?.map((x) => refKey(o.id, x)) ?? [o.id];

/** Les étals de chaque autre lieu que `ici` où la compagnie du groupe pourrait acheter, sous le nom du lieu. PUR. MyEdO/game#7939 */
const etalsDAilleurs = (s: EtatDuDepart, ici: IdDeLieu): { lieu: NomDeDonnee; etals: EtalDuLieu[] }[] =>
  s.worldMap!.places.filter((p) => p.id !== ici && p.services?.length)
    .map((p) => ({ lieu: dataLabel(p.label), etals: etalsDuLieu({ ...s, ...avecLaPosition(s, { lieu: p.id }) }, s.compagnieDuGroupe) }));

/** Pourquoi le préparatif `p` ne s'achète pas au lieu : le premier des lieux `ailleurs` dont les étals tiennent une de ses voies, sinon aucun. PUR. */
function refusDesEtals(p: Preparatif, ailleurs: ReturnType<typeof etalsDAilleurs>): RaisonDuRefus {
  const la = ailleurs.find(({ etals }) => p.voies.some((voie) => voie.every((o) => clesDe(o).some((cle) => etals.some(({ lignes }) => lignes.some((l) => l.id === cle))))));
  return la ? { motif: 'enVenteAilleurs', lieu: la.lieu } : { motif: 'absentDesEtals' };
}

/** Un préparatif en vue : son id, sa sorte, l'Activité qu'il ouvre, son dessin (`ICONE_DE_LA_SORTE`), les noms de ses voies, s'il est nécessaire ou utile, ce
 *  qu'il en faut et ce que le groupe en porte, ce qu'il apporte au Test au départ ; les unités qui en manquent à l'étal et
 *  leur prix (`achat`), sinon pourquoi rien ne s'achète (`refus`), les deux `null` quand rien ne manque. */
export interface PreparatifEnVue {
  id: IdDePreparatif;
  sorte: SorteDePreparatif;
  activite: { id: string; nom: string } | null;
  icone: IconId;
  objets: string[];
  necessaire: boolean;
  requis: number;
  present: number;
  aide: AideDuPreparatif | null;
  achat: { unites: number; prix: Money; geste: GesteDuNoyau } | null;
  refus: RaisonDuRefus | null;
}

/** Un poste de la route : son Activité (`null` : trouver la route, au départ), qui le tient, et s'il ne le tient qu'une fois
 *  les vivres finis (`fauteDeVivres`) ; personne quand nul ne peut le tenter, et le geste qui cherche ici quelqu'un pour
 *  lui (`recruter`, `null` : personne ne s'y recrute) ; `requis`, ceux qu'il faut à un poste de convoi. */
interface PosteEnVue { activite: { id: string; nom: string } | null; qui: string[]; requis?: number; fauteDeVivres: boolean; recruter: GesteDuNoyau | null }

/** Le recrutement en vue pour le poste `poste` : ceux qui s'engagent ici, et l'affiche que la compagnie y poserait, ou y
 *  tient (`posee`) : le métier qu'elle nomme, ses gages d'un jour, à qui s'adresser, le geste qui en offre d'autres (`null` :
 *  il n'y en a pas) et celui qui la pose ou la retire. MyEdO/game#5602 */
export interface RecrutementEnVue {
  poste: string;
  candidats: (Pick<CandidatEnVue, 'id' | 'metier' | 'trait' | 'valeur' | 'gages' | 'refus'> & { nom: string; competence: string; geste: GesteDuNoyau })[];
  affiche: (AfficheEnVue & { posee: boolean; autresGages: GesteDuNoyau | null; geste: GesteDuNoyau }) | null;
  retour: GesteDuNoyau;
}

/** Le départ en préparation, tel qu'un hôte le montre. */
export interface DepartEnVue {
  vers: string;
  /** Les façons de prendre la première route, chacune au geste qui la choisit, celle du groupe, et le lieu où elle s'arrête quand le départ va plus loin (`null` : au bout). */
  voyage: { modes: ModeDuTrajet[]; choisi: ModeDuTrajet | undefined; jusqua: string | null };
  profil: string;
  saison: string;
  /** Les jours de l'aller, et ceux de tout le trajet, le séjour et le retour compris quand il se reprend du bout. */
  aller: number;
  jours: number;
  allerRetour: boolean;
  /** Ceux qui partent. */
  bouches: number;
  preparatifs: PreparatifEnVue[];
  postes: PosteEnVue[];
  /** Ce que la compagnie doit livrer : son Encombrement, sa valeur, où ; `null` : rien. MyEdO/game#7625 */
  cargaison: { enc: number; valeur: Money; vers: string[] } | null;
  /** Le poste à pourvoir que le groupe cherche ; `null` : il regarde le matériel. */
  recrutement: RecrutementEnVue | null;
  /** Les jours que couvrent les vivres portés, sur ceux qu'ils doivent couvrir ; `null` : assez. */
  vivres: { jours: number; sur: number } | null;
  /** `davance` : ce que le groupe paie en partant, aux parts réglées du passage (`reglerLaPart`). */
  argent: { bourse: Money; passages: Money; peages: Money; auberges: Money; epargne: Money; davance: Money };
  /** La chance qu'une rencontre survienne sur la première route (`chanceDeRencontre`) ; `null` : aucune. */
  rencontre: ChanceDeRencontre | null;
  /** Garder moins, ou plus, au cas où ; `null` : à sa borne. */
  epargner: { moins: GesteDuNoyau | null; plus: GesteDuNoyau | null };
  /** Tout ce qui manque et s'achète ici, d'un coup ; `null` : un achat au plus. */
  tout: { prix: Money; geste: GesteDuNoyau } | null;
  refus: RaisonDuRefus | null;
}

/** Le choix `axe` de la fenêtre à la valeur `valeur`. */
const choix = <A extends AxeDe<'preparatifs'>>(axe: A, valeur: ChoixDesFenetres['preparatifs'][A]): GesteDuNoyau => ({ verbe: VERBE_DE_CHOIX, args: ['preparatifs', axe, valeur] });

/** Le nom de l'objet `o` : celui de l'article à l'un de ses sujets qu'un étal du lieu vend, sinon au premier. */
function nomDeLObjet(o: ObjetDuPreparatif, etals: readonly EtalDuLieu[], cat: Catalogue): string {
  const cles = o.sujets?.map((sujet) => refKey(o.id, sujet)) ?? [o.id];
  const cle = cles.find((c) => etals.some(({ lignes }) => lignes.some((l) => l.id === c))) ?? o.id;
  return garanti(catalogEntryOf(cle, cat), cle, 'objet du préparatif').label;
}

/** Les voies d'un préparatif que son nom cite : celles d'un seul objet, sinon toutes. */
function voiesNommees(voies: Preparatif['voies']): Preparatif['voies'] {
  const simples = voies.filter((voie) => voie.length === 1);
  return simples.length ? simples : voies;
}

/** Les postes de la route `route`, prise à travers champs ou non (`contourne`) : trouver la route, ceux que tiennent les voyageurs (`postesDeLaRoute`), et ceux que tous
 *  ne peuvent pas tenter, l'objet exigé mis à part, avec ceux d'entre eux qui le peuvent, puis ceux de son convoi
 *  (`besoinsDuConvoi`), sa cale comprise `aFlot`. EDOC 050 l.9, EDOC 053 l.5 ; LDB 75 l.17-23 */
function postesEnVue(s: EtatDuDepart, voyageurs: VoyageursDuTrajet, route: MapRoute, contourne: boolean, aNourrir: number, aFlot: boolean): PosteEnVue[] {
  const cat = catalogueDu(s);
  const membres = marcheursDe(s, voyageurs).filter((h) => !h.dead);
  const profil = profilDuTrajet(s.worldMap, route.id, contourne, cat);
  const nomDe = (id: string) => garanti(membres.find((h) => h.id === id), id, 'voyageur du poste').label;
  const savoirs = savoirsDesRegions(lignee(s.worldMap, regionDe(s.worldMap, { route: route.id })));
  const guides = testsAuDepart(profil).map((test) => testeurPrevu({ membres }, voiesDuTestDeFlux(test, savoirs).map((voie) => ({ test: voie })), cat));
  const avecVivres = postesDeLaRoute(s, voyageurs, route.id, contourne, 0) ?? {};
  const postes = postesDeLaRoute(s, voyageurs, route.id, contourne, aNourrir) ?? {};
  const tient = (parmi: typeof postes, id: string, activite: string) => !!parmi[id] && activitesDuPoste(parmi[id]).some((p) => p.activityId === activite);
  const poste = (def: ActivityDef): PosteEnVue[] => {
    const qui = Object.keys(postes).filter((id) => tient(postes, id, def.id));
    const capables = membres.filter((h) => { const refus = refusCandidatActivite(h, def, cat); return refus === undefined || refus.motif === 'accesReserve'; });
    if (!qui.length && capables.length === membres.length) return [];
    return [{
      activite: { id: def.id, nom: def.label }, qui: qui.length ? qui.map(nomDe) : capables.map((h) => h.label), fauteDeVivres: qui.length > 0 && qui.every((id) => !tient(avecVivres, id, def.id)),
      recruter: capables.length || !seRecrute(s, def.id) ? null : choix('poste', def.id),
    }];
  };
  return [
    ...guides.map((g) => ({ activite: null, qui: g ? [nomDe(g.id)] : [], fauteDeVivres: false, recruter: null })),
    ...activitesDeVoyage([profil], cat).flatMap(poste),
    ...besoinsDuConvoi(s, s.compagnieDuGroupe, aFlot).map(({ def, requis, qui }) => ({
      activite: { id: def.id, nom: def.label }, qui: qui.map((h) => h.label), requis, fauteDeVivres: false, recruter: qui.length < requis && seRecrute(s, def.id) ? choix('poste', def.id) : null,
    })),
  ];
}

/** Où le groupe recrute à son lieu (`lieuDeRecrutement`). */
const recrutementDuGroupe = (s: EtatDuDepart): IdDeLieu | undefined => {
  const ici = lieuDuGroupe(s);
  return ici && lieuDeRecrutement(s, ici.id);
};

/** Le poste `poste` se pourvoit-il au lieu du groupe : on y recrute (`recrutementDuGroupe`), et un métier le tient. */
const seRecrute = (s: EtatDuDepart, poste: IdDActivite): boolean =>
  recrutementDuGroupe(s) !== undefined && gagesOffertsAuPoste({ activite: poste }, s.catalogue).length > 0;

/** Les postes que nul ne tient et qui se pourvoient au lieu du groupe. */
export const postesARecruter = (s: EtatDuDepart): { id: string; nom: string }[] =>
  (departEnVue(s)?.postes ?? []).flatMap((p) => (p.recruter && p.activite ? [p.activite] : []));

/** Ceux qui s'engagent ici au poste que le groupe cherche. */
export function candidatsDuDepart(s: EtatDuDepart): CandidatEnVue[] {
  const ici = recrutementDuGroupe(s);
  const poste = s.preparation?.poste;
  return ici !== undefined && poste !== undefined ? candidatsAuPoste(s, s.compagnieDuGroupe, ici, { activite: poste }).map((c) => candidatEnVue(s, s.compagnieDuGroupe, c)) : [];
}

/** L'affiche du poste cherché : ses gages, ceux qu'elle tient, sinon ceux que le groupe a choisis, sinon les moindres, et si
 *  elle est posée ; `null` sans poste cherché. */
export function afficheDuDepart(s: EtatDuDepart): { gages: number; offres: number[]; posee: boolean } | null {
  const ici = recrutementDuGroupe(s);
  const { poste, gages } = s.preparation ?? {};
  if (ici === undefined || poste === undefined) return null;
  const offres = gagesOffertsAuPoste({ activite: poste }, s.catalogue);
  const posee = afficheDe(s, s.compagnieDuGroupe, ici, { activite: poste });
  return offres.length ? { gages: posee?.gages ?? gages ?? offres[0], offres, posee: posee !== undefined } : null;
}

/** Le recrutement en vue au départ (`DepartEnPreparation.poste`), `null` quand le groupe regarde le matériel. */
function recrutementEnVue(s: EtatDuDepart, vers: IdDeLieu): RecrutementEnVue | null {
  const cat = catalogueDu(s);
  const poste = s.preparation?.poste;
  if (poste === undefined) return null;
  const affiche = afficheDuDepart(s);
  const suivants = affiche && affiche.offres[(affiche.offres.indexOf(affiche.gages) + 1) % affiche.offres.length];
  return {
    poste: garanti(entreeDe('activities', poste, cat), poste, 'poste cherché').label,
    candidats: candidatsDuDepart(s).map(({ id, heros, metier, trait, competence, valeur, gages, refus }) => ({
      id, nom: heros.label, metier, trait, competence: competence ? refLabel('skills', competence, undefined, cat) : '', valeur, gages, refus, geste: choix('engager', id),
    })),
    affiche: affiche && {
      ...afficheEnVue(s, { compagnie: s.compagnieDuGroupe, poste: { activite: poste }, vers, gages: affiche.gages }), posee: affiche.posee,
      autresGages: affiche.posee || suivants === null || suivants === affiche.gages ? null : choix('paie', suivants), geste: choix('epingler', !affiche.posee),
    },
    retour: choix('poste', null),
  };
}

/** Le départ en préparation du groupe (`Jeu.preparation`), `null` sans lui. PUR. MyEdO/game#5602 */
export function departEnVue(s: EtatDuDepart): DepartEnVue | null {
  const lu = departLu(s);
  if (!lu) return null;
  const { route, vers, mode, voyageurs, previsions } = lu;
  const [modes, bout] = [modesDuDepart(s).map((m) => ({ ...m, geste: choix('mode', m.id) })), otherEnd(route, lu.depuis)];
  const cat = catalogueDu(s);
  const aFlot = vaSurLEau(mode, cat);
  const etals = etalsDuLieu(s, s.compagnieDuGroupe);
  const ailleurs = etalsDAilleurs(s, lu.depuis);
  const manquants = previsions.preparatifs.filter((p) => p.present < p.requis);
  const enVue = (p: Preparatif): PreparatifEnVue => {
    const manque = p.present < p.requis;
    const def = p.activite === undefined ? undefined : garanti(activityById(p.activite, cat), p.activite, 'Activité de la route');
    const { emplettes, reste, refus } = manque ? achatDe(s, voyageurs, previsions, [p], () => etals) : { emplettes: [], reste: [p], refus: null };
    const vendues = p.voies.filter((voie) => voie.every((o) => clesDe(o).some((cle) => etals.some(({ lignes }) => lignes.some((l) => l.id === cle && l.refus === null)))));
    return {
      id: idDuPreparatif(p), sorte: p.sorte, activite: def ? { id: def.id, nom: def.label } : null, icone: def?.icon ?? ICONE_DE_LA_SORTE[p.sorte],
      objets: [...new Set(voiesNommees(vendues.length ? vendues : p.voies).map((voie) => voie.map((o) => nomDeLObjet(o, etals, cat)).join(' + ')))],
      necessaire: SORTES_NECESSAIRES.includes(p.sorte), requis: p.requis, present: p.present, aide: p.aide ?? null,
      achat: emplettes.length ? { unites: reste[0].present - p.present, prix: prixDes(emplettes), geste: choix('acheter', idDuPreparatif(p)) } : null,
      refus: manque && !emplettes.length ? refus ?? refusDesEtals(p, ailleurs) : null,
    };
  };
  const { emplettes } = achatDe(s, voyageurs, previsions, manquants, () => etals);
  const vivres = manquants.find((p) => p.sorte === 'vivres');
  const bouches = marcheursDe(s, voyageurs).filter((h) => !h.dead).length;
  const epargne = epargneDuGroupe(s);
  const cargaison = cargaisonDe(s, s.compagnieDuGroupe, aFlot);
  const { min, max, pas } = bornesDeLEpargne(s);
  return {
    vers: garanti(placeById(s.worldMap!, vers), vers, 'destination du départ').label,
    voyage: { modes, choisi: modeChoisi(s, modes), jusqua: bout === vers ? null : garanti(placeById(s.worldMap!, bout), bout, 'bout de la première route').label },
    profil: profilDeVoyageDeLaRoute(s.worldMap, route.id, cat).label, saison: saisonDeLaRoute(s, route.id, cat).label,
    aller: lu.aller, jours: previsions.jours, allerRetour: previsions.allerRetour, bouches,
    preparatifs: previsions.preparatifs.map(enVue),
    postes: postesEnVue(s, voyageurs, route, lu.contourne, previsions.aNourrir, aFlot),
    cargaison: cargaison && { enc: cargaison.enc, valeur: fromBrass(cargaison.valeur), vers: cargaison.vers.map((l) => garanti(placeById(s.worldMap!, l), l, 'lieu de la livraison').label) },
    recrutement: recrutementEnVue(s, vers),
    vivres: vivres ? { jours: Math.floor(vivres.present / bouches), sur: previsions.aNourrir } : null,
    argent: { bourse: fromBrass(bourseDuGroupe(s)), passages: fromBrass(previsions.passages), peages: fromBrass(previsions.peages), auberges: fromBrass(previsions.auberges), epargne: fromBrass(epargne), davance: fromBrass(lu.davance) },
    rencontre: chanceDeRencontre(s, voyageurs, route, lu.contourne || undefined),
    epargner: { moins: epargne > min ? choix('epargne', Math.max(min, epargne - pas)) : null, plus: epargne < max ? choix('epargne', Math.min(max, epargne + pas)) : null },
    tout: emplettes.length > 1 ? { prix: prixDes(emplettes), geste: choix('acheter', TOUT) } : null,
    refus: refusDePartir(s),
  };
}

/** Ce qui s'achète ici pour le départ en préparation : l'id de chaque préparatif dont une unité au moins s'y prend. */
export const preparatifsAAcheter = (s: EtatDuDepart): PreparatifEnVue[] => (departEnVue(s)?.preparatifs ?? []).filter((p) => p.achat !== null);

/** La valeur qui achète tout ce qui manque. */
export const TOUT = 'tout';

/** Ce que le choix `acheter` admet : l'id de chaque préparatif qui s'achète ici, et tous s'il y en a (`TOUT`). */
export function idsAAcheter(s: EtatDuDepart): IdDePreparatif[] {
  const ids = preparatifsAAcheter(s).map((p) => p.id);
  return ids.length ? [...ids, TOUT] : [];
}

/** Pourquoi le départ `preparation` ne part pas : sous un tour de campagne, l'ordre de marche de la compagnie du groupe
 *  (`refusDOrdonner`), sinon le voyage du groupe (`refusDeDepart`) ; `null` : il part. */
function refusDePartir(s: Jeu): RaisonDuRefus | null {
  if (!s.preparation) return { motif: 'fenetreFermee' };
  const marche = marcheDuDepart(s, s.preparation);
  return marche ? refusDOrdonner(s, s.compagnieDuGroupe, marche) : refusDeDepart(s, s.preparation.route, s.preparation.mode as TravelMode, s.preparation.conduite);
}

/** L'ordre de marche du départ `route` en `mode`, sous un tour de campagne ; `null` hors du tour. */
function marcheDuDepart(s: Jeu, { route: id, mode, conduite }: DepartEnPreparation): Extract<OrdreDeCampagne, { verbe: 'deplacer' }> | null {
  const ici = lieuDuGroupe(s);
  const route = s.worldMap?.routes.find((r) => r.id === id);
  return s.tourDeCampagne && ici && route ? { verbe: 'deplacer', route: id, vers: { lieu: otherEnd(route, ici.id) }, mode, ...(conduite?.bateau === undefined ? {} : { bateau: conduite.bateau }) } : null;
}

/** Les actions que `creerActionsDesPreparatifs` joue. */
export interface ActionsDesPreparatifs {
  /** Ouvre la fenêtre du départ par la route `route` en `modeDeVoyage`, jusqu'au lieu `vers` au-delà d'elle s'il est donné, à l'allure ou au rythme forcé de `conduite` (`Jeu.preparation`). MyEdO/game#5602 */
  ouvrirLesPreparatifs: (route: IdDeRoute, modeDeVoyage: IdDeModeDeVoyage, vers?: IdDeLieu, conduite?: ConduiteDuDepart) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLesPreparatifs: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDesPreparatifs>;

export function creerActionsDesPreparatifs(get: Get, set: Set) {
  return {
    ouvrirLesPreparatifs: (route, mode, vers, conduite) => {
      set({ ...refermer('partsReglees'), preparation: { route, mode, ...(vers && { vers }), ...(conduite && { conduite }) } });
      const refus = departLu(get()) ? refusDePartir(get()) : { motif: 'routeAbsente' as const };
      if (!refus) return;
      set({ preparation: null });
      refuserGeste(get, set, refus);
    },
  } satisfies FabriqueDuNoyau;
}

/** Le corps des choix du départ en préparation : comment prendre la route, acheter ce qui manque d'un préparatif, ou de tous, l'argent gardé au
 *  cas où, et le recrutement au poste que nul ne tient. */
export function choixDesPreparatifs(get: Get, set: Set) {
  return {
    preparatifs: {
      acheter: (valeur) => {
        const s = get();
        const lu = garanti(departLu(s), 'preparatifs', 'départ en préparation');
        const { preparation, compagnieDuGroupe } = s;
        const vises = lu.previsions.preparatifs.filter((p) => valeur === TOUT || idDuPreparatif(p) === valeur);
        const { emplettes } = achatDe(s, lu.voyageurs, lu.previsions, vises, () => etalsDuLieu(s, compagnieDuGroupe));
        set({ preparation: null });
        faireLesEmplettes(get(), get, compagnieDuGroupe, emplettes);
        set({ preparation });
      },
      mode: (id) => {
        const s = get();
        const { mode, conduite } = garanti(modesDuDepart(s).find((m) => m.id === id), id, 'mode du départ');
        set({ ...refermer('partsReglees'), preparation: { ...garanti(s.preparation, 'preparatifs', 'départ en préparation'), mode: mode.id, conduite: conduite ?? undefined } });
      },
      poste: (poste) => {
        if (poste !== null) sonderLeLieu(get, set, garanti(recrutementDuGroupe(get()), 'preparatifs', 'lieu de recrutement'), { activite: poste });
        set((s: Jeu) => ({ preparation: s.preparation && { ...s.preparation, poste: poste ?? undefined, gages: undefined } }));
      },
      engager: (id) => {
        const { preparation, compagnieDuGroupe } = get();
        set({ preparation: null });
        const engage = engagerLeCandidat(get, set, id, compagnieDuGroupe);
        set({ preparation: preparation && (engage ? { ...preparation, poste: undefined, gages: undefined } : preparation) });
      },
      paie: (gages) => set((s: Jeu) => ({ preparation: s.preparation && { ...s.preparation, gages } })),
      epingler: (epingler) => {
        const s = get();
        const { vers } = garanti(departLu(s), 'preparatifs', 'départ en préparation');
        const affiche = { compagnie: s.compagnieDuGroupe, lieu: garanti(recrutementDuGroupe(s), 'preparatifs', 'lieu de recrutement'), poste: { activite: garanti(s.preparation?.poste, 'preparatifs', 'poste cherché') } };
        if (epingler) poserLAffiche(set, { ...affiche, vers, gages: garanti(afficheDuDepart(s), affiche.poste.activite, 'affiche du poste').gages });
        else retirerLAffiche(set, affiche);
      },
      epargne: (epargne) => set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, s.compagnieDuGroupe, (c) => ({ ...c, epargne })) })),
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** Fermer la fenêtre renonce au départ. */
export function sortiesDesPreparatifs(_get: Get, set: Set) {
  return { preparatifs: () => set({ preparation: null, ...refermer('partsReglees') }) } satisfies Partial<SortiesDeFenetre>;
}

/** La valider répartit la cargaison (`donsDeLaCargaison`) et part : l'ordre de marche sous un tour de campagne, sinon le
 *  voyage. */
export function validationsDesPreparatifs(get: Get, set: Set) {
  return {
    preparatifs: () => {
      const refus = refusDePartir(get());
      if (refus) return void refuserGeste(get, set, refus);
      const depart = garanti(get().preparation, 'preparatifs', 'départ en préparation');
      const marche = marcheDuDepart(get(), depart);
      set({ preparation: null });
      for (const { uid, vers } of donsDeLaCargaison(get(), get().compagnieDuGroupe)) transmettreLObjet(get, set, uid, vers);
      if (marche) get().ordonner(get().compagnieDuGroupe, marche);
      else get().partirEnVoyage(depart.route, depart.mode as TravelMode, depart.conduite);
    },
  } satisfies Partial<ValidationsDeFenetre>;
}
