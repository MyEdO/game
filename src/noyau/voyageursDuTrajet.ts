/**
 * LES VOYAGEURS D'UN TRAJET (MyEdO/game#7127) : le groupe hors tour, sur `travelPlan`, ou une compagnie du tour de campagne,
 * sur son trajet (`TourDeCampagne.trajets`) ; leur effectif, l'état de leurs Étapes, lu et écrit par une seule paire keyée
 * par eux, et leur nom au `meta` d'une étape de la chaîne d'Étape. EDOC 048 l.9 ; Lustria 83 l.9
 */
import type { DevisDeTrajet } from './devisDeTrajet';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { Difficulty } from '../engine/difficultes';
import type { TravelActivityResult } from '../engine/equipageDEtape';
import { abriTrouve, activitesDeVoyage, stageAssignmentFromRoles, aggregateActivityOutcomes } from '../engine/postesDEtape';
import { degreDuCiel, refDuDegre } from '../engine/ciel';
import { catalogueDu } from '../engine/catalogueDu';
import { MINUTES_PER_DAY } from '../engine/clock';
import { terrainDuMilieu } from '../engine/milieux';
import { heuresMarchees, type TravelMode } from '../engine/travel';
import { premiereVoie, estVoieTerrestre } from '../engine/coque';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { PassiveMod } from '../engine/ops/passifs';
import { aCourtDeVivres, etapesAssurees } from '../engine/provisions';
import { abriterDeLExposition, fixerLEcheanceDExposition } from '../engine/exposure';
import { type Weather } from '../engine/travelStages';
import type { Combatant, ContexteDeTest, ReverseQuery } from '../engine/types';
import { entreeDe, type Catalogue, collectionDuCatalogue, type EntreeDuDataset, regle } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { vaSurLeFleuve } from '../engine/coque';
import { bateauDeLaCompagnie, passifsDuBateau, passifsDuModele } from './bateauDuVoyage';
import { compagnieDeLaPlace, compagnieDeLaPossession, effectifDesVoyageurs, placeDuHeros, type VoyageursDuTrajet } from './compagnies';
import { testConcerneLaCible } from './cibleDesignee';
import { cleDeMaladieDeVoyage } from './expositionAMaladie';
import { ouEnChemin, terrainDuSite, dureeEnEtapes } from './milieuxDeLaCarte';
import { kmDeLaRoute } from './mesureDesRoutes';
import {
  etapeResumee,
  profilDeVoyageDeLaRoute,
  profilDeVoyageIci,
  routeEnMer,
  type MapRoute,
  type WorldMap,
} from './worldMap';
import { betesHorsRencontre } from './monde/combatants';
import type { EtatDeJeu, Jeu, EtatObserve } from './etat';
import type { IdDeCompagnie } from './designations';
import type { TrajetDuTour } from './tourDeCampagne/etat';
import type { PatchDeFlux, Set } from './flowTypes';
import type { CascadeStepMeta } from './pendings/etape';

/** Ceux qui marchent du trajet des `voyageurs` : le groupe (`party`), ou les membres debout de l'effectif des voyageurs
 *  (`effectifDesVoyageurs`, `isOutOfAction`), qui portent ceux qui sont hors de combat (MyEdO/game#6081). */
export const marcheursDe = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): Combatant[] =>
  (voyageurs === 'groupe' ? s.party : effectifDesVoyageurs(s, voyageurs).filter((h) => !isOutOfAction(h, catalogueDu(s))));

/** L'état des Étapes d'un trajet, porté par `travelPlan` hors tour et par son `TrajetDuTour` au tour. EDOC 048 l.9, EDOC 052 l.43 ;
 *  EDOC 055 l.13 */
export type EtatDEtape = Pick<NonNullable<Jeu['travelPlan']>, 'etapes' | 'etapesOuvertes' | 'postes' | 'stage' | 'etapesDeMarche' | 'evenementDu' | 'extendedProgress' | 'moindreDR' | 'auteurs' | 'diseasesAtStart' | 'vivresGates' | 'etapeDesBetes' | 'montureEnFuite'>;

/** Le trajet d'Étapes des voyageurs : l'état de ses Étapes, sa route (`routeId`), prise à travers champs ou non (`contourne`), et
 *  sa longueur (`km`), celles du plan hors tour, dérivées de la route du `TrajetDuTour` au tour. */
export type TrajetDEtape = EtatDEtape & Pick<NonNullable<Jeu['travelPlan']>, 'routeId' | 'km' | 'contourne' | 'mode'>;

/** Le trajet d'Étapes des `voyageurs` (`TrajetDEtape`) ; `undefined` sans trajet. */
export function trajetDEtape(s: Pick<EtatObserve, 'travelPlan' | 'tourDeCampagne' | 'worldMap'>, voyageurs: VoyageursDuTrajet): TrajetDEtape | undefined {
  if (voyageurs === 'groupe') return s.travelPlan ?? undefined;
  const tr = s.tourDeCampagne?.trajets[voyageurs.compagnie];
  const route = tr && s.worldMap?.routes.find((r) => r.id === tr.route);
  return tr && route ? { ...tr, routeId: tr.route, km: kmDeLaRoute(s.worldMap, route) } : undefined;
}

/** La Difficulté du Test de récupération de qui dort dehors, après les issues `results` de l'Étape : celle d'une Activité qui
 *  la donne (`ActivityDef.recuperationAuCamp`), hors d'un camp reposant. PUR. DSLF 119 l.33 */
export const recuperationAuCamp = (results: TravelActivityResult[], cat: Catalogue): Difficulty | undefined =>
  (aggregateActivityOutcomes(results).gates.includes('campReposant')
    ? undefined : collectionDuCatalogue('activities', cat).find((a) => a.recuperationAuCamp)?.recuperationAuCamp);

/** Les voyageurs dont est le héros `heroId` : hors tour, le groupe ; au tour de campagne, la compagnie de sa place
 *  (`compagnieDeLaPlace`). MyEdO/game#7127 */
export function voyageursDuHeros(s: Pick<EtatObserve, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tourDeCampagne'>, heroId: string): VoyageursDuTrajet {
  const place = s.tourDeCampagne ? placeDuHeros(s, heroId) : undefined;
  return place ? { compagnie: compagnieDeLaPlace(s, place) } : 'groupe';
}

/** Ce que le profil de voyage de la route `route` joue hors des routes (`enPleineNature`), prise à travers champs ou non
 *  (`contourne`), sous la règle optionnelle `voyage-en-pleine-nature` ; `undefined` sur une route tracée. PUR. DSLF 108 l.11 */
export function enPleineNature(carte: WorldMap | null | undefined, route: string, contourne: boolean | undefined, cat: Catalogue): EntreeDuDataset<'profilsDeVoyage'>['enPleineNature'] {
  if (!regle('voyage-en-pleine-nature', cat) || !(contourne || carte?.routes.find((r) => r.id === route)?.horsPiste)) return undefined;
  return profilDeVoyageDeLaRoute(carte, route, cat).enPleineNature;
}

/** Le profil de voyage `profil` hors des routes : ses Activités (`enPleineNature`), sans le Test au départ, ni la rencontre de
 *  l'Étape, que remplace le dé du jour (`deEnPleineNature`). DSLF 113 l.5 */
const profilHorsDesRoutes = memoParIdentite((profil: EntreeDuDataset<'profilsDeVoyage'>): EntreeDuDataset<'profilsDeVoyage'> => {
  const activites = profil.enPleineNature?.activites;
  return { ...profil, orientation: undefined, cadence: undefined, tablesDEtape: undefined, ...(activites ? { activites: activites.route } : {}) };
});

/** Le profil de voyage d'un trajet sur la route `route`, prise à travers champs ou non (`contourne`) : celui de la route, ou ce
 *  qu'il joue hors des routes (`enPleineNature`, `profilHorsDesRoutes`). PUR. DSLF 108 l.5 ; DSLF 118 l.23 */
export function profilDuTrajet(carte: WorldMap | null | undefined, route: string, contourne: boolean | undefined, cat: Catalogue): EntreeDuDataset<'profilsDeVoyage'> {
  const profil = profilDeVoyageDeLaRoute(carte, route, cat);
  return enPleineNature(carte, route, contourne, cat) ? profilHorsDesRoutes(profil) : profil;
}

/** Les compagnons de route du héros `heroId`, lui compris (`voyageursDuHeros`) ; aucun à qui n'en est pas. */
function alliesDuTesteur(s: EtatDeJeu, heroId: string): readonly Combatant[] {
  const siens = effectifDesVoyageurs(s, voyageursDuHeros(s, heroId));
  return siens.some((h) => h.id === heroId) ? siens : [];
}

/** Le Test de `heroId` au `contexte` naît-il d'une rencontre d'expédition : hors combat, sur une route qui résume ses
 *  Étapes (`etapeResumee`), celui de l'Empoisonnement, ou la Contraction (`maladieDeFinDeCombat`) qui suit, dans la cascade
 *  ouverte, le tirage d'une table de rencontre. Lustria 83 l.118, l.125, l.129 ; Lustria 88 l.60 */
function suitUneRencontre(s: EtatDeJeu & Partial<CatalogueDeLaPartie>, heroId: string, contexte: ContexteDeTest | undefined): boolean {
  if (s.battle || (contexte !== 'contraction' && contexte !== 'poison')) return false;
  const cat = catalogueDu(s);
  const trajet = trajetDEtape(s, voyageursDuHeros(s, heroId));
  if (!trajet || !etapeResumee(s.worldMap, trajet.routeId, cat)) return false;
  const { pendingCascade: p } = s;
  return contexte === 'poison' || (p?.participants[p.cursor]?.kind === 'maladieDeFinDeCombat' && p.participants.slice(0, p.cursor)
    .some((st) => st.table?.result && entreeDe('effectTables', st.table.tableId, cat)?.nature === 'rencontre'));
}

/** Ce que l'état dit d'un Test de `heroId` au `contexte` à ses jetons d'inversion : ses compagnons (`alliesDuTesteur`), s'il
 *  suit une rencontre (`suitUneRencontre`), et les cibles qu'il concerne (`testConcerneLaCible`). Lustria 88 l.60 ;
 *  LDB 23 l.216 ; CRB 048 l.212 */
export const requeteDuTesteur = (s: EtatDeJeu & Partial<CatalogueDeLaPartie>, heroId: string, contexte: ContexteDeTest | undefined): Pick<ReverseQuery, 'allies' | 'suiteDeRencontre' | 'concerne'> => ({
  allies: () => alliesDuTesteur(s, heroId), concerne: (c) => testConcerneLaCible(s, heroId, c), ...(suitUneRencontre(s, heroId, contexte) ? { suiteDeRencontre: true } : {}),
});

/** Les passifs que leur voyage projette sur chaque voyageur, par id : ceux du profil de voyage de sa route du départ à
 *  l'arrivée, ou du lieu à explorer où il se tient (`profilDeVoyageIci`), ceux du temps de l'Étape ouverte jusqu'à la
 *  suivante, ceux du terrain hors des routes (`terrainDuSite`, `ouEnChemin`), et ceux du bateau qu'il mène (`passifsDuBateau`) ou qui le passe
 *  (`passifsDuModele`), le groupe et chaque compagnie au tour ; une copie à chaque lecture. LSS 35 l.55 ; LSS 36 l.9 ; Lustria 83 l.66, l.140-142 */
export function passifsDuVoyage(s: EtatObserve & Partial<CatalogueDeLaPartie>): Pick<ReadonlyMap<string, PassiveMod[]>, 'get'> {
  const cat = catalogueDu(s);
  const parHeros = new Map<string, PassiveMod[]>();
  const suivis: VoyageursDuTrajet[] = s.tourDeCampagne ? s.compagnies.map(({ id }) => ({ compagnie: id })) : ['groupe'];
  for (const voyageurs of suivis) {
    const trajet = trajetDEtape(s, voyageurs);
    const profil = profilDeVoyageIci(s, cat, voyageurs === 'groupe' ? undefined : voyageurs.compagnie);
    const temps = trajet?.etapes && trajet.stage ? degreDuCiel('temps', trajet.stage.weather, cat) : undefined;
    const bateau = trajet && voyageurs !== 'groupe' ? bateauDeLaCompagnie(s, voyageurs.compagnie) : undefined;
    const terrain = terrainDuMilieu(terrainDuSite(s.worldMap, ouEnChemin(s, voyageurs === 'groupe' ? undefined : voyageurs.compagnie), cat), cat);
    const passifs: PassiveMod[] = [
      ...(profil?.passive ?? []).map((op) => ({ op, src: { category: 'profilsDeVoyage', id: profil!.id } as const, label: profil!.label })),
      ...(terrain?.passive ?? []).map((op) => ({ op, src: { category: 'milieux', id: terrain!.id } as const, label: terrain!.label })),
      ...(temps ? (temps.passive ?? []).map((op) => ({ op, src: refDuDegre('temps', temps.id as Weather), label: temps.label })) : []),
      ...(bateau ? passifsDuBateau(bateau, cat) : trajet && vaSurLeFleuve(trajet.mode, cat) && voyageurs !== 'groupe' ? passifsDuModele(trajet.mode, cat) : []),
    ];
    if (passifs.length) for (const h of effectifDesVoyageurs(s, voyageurs)) parHeros.set(h.id, passifs);
  }
  return { get: (id) => structuredClone(parHeros.get(id)) };
}

/** Le patch qui passe l'état des Étapes des `voyageurs` par `changer`, sur `travelPlan` ou sur leur `TrajetDuTour`. */
function avecLEtatDEtape(s: Jeu, voyageurs: VoyageursDuTrajet, changer: (e: EtatDEtape) => EtatDEtape): PatchDeFlux {
  if (voyageurs === 'groupe') {
    const plan = garanti(s.travelPlan, 'travelPlan', 'trajet en cours');
    return { travelPlan: { ...plan, ...changer(plan) } };
  }
  const tour = garanti(s.tourDeCampagne, voyageurs.compagnie, 'tour de campagne');
  const tr = garanti(tour.trajets[voyageurs.compagnie], voyageurs.compagnie, 'trajet de la compagnie');
  return { tourDeCampagne: { ...tour, trajets: { ...tour.trajets, [voyageurs.compagnie]: { ...tr, ...changer(tr) } } } };
}

/** Écrit l'état des Étapes des `voyageurs`, passé par `changer` : l'écrivain unique de la chaîne d'Étape. */
export const ecrireLEtatDEtape = (set: Set, voyageurs: VoyageursDuTrajet, changer: (e: EtatDEtape) => EtatDEtape): void =>
  set((s: Jeu) => avecLEtatDEtape(s, voyageurs, changer));

/** Une tranche de 24 h d'un trajet : son rang (`rang`, son jour de marche compté de 0 depuis le départ), ses heures
 *  marchées et la minute où sa marche finit (`fin`, à la fin de ses heures ou à l'arrivée). */
export interface TrancheDeMarche { rang: number; heures: number; fin: number }

/** Les tranches du trajet `tr` (loi de `heuresMarchees`, comptée de son départ) dont la marche finit dans la fenêtre
 *  ]`debut`, `fin`]. PUR. */
export function tranchesFinissantEntre(tr: TrajetDuTour, debut: number, fin: number): TrancheDeMarche[] {
  const total = heuresMarchees(tr.arrivee - tr.depart, tr.H);
  const tranches: TrancheDeMarche[] = [];
  for (let rang = 0; rang * tr.H < total - 1e-9; rang++) {
    const heures = Math.min(tr.H, total - rang * tr.H);
    const finDeMarche = Math.min(tr.depart + rang * MINUTES_PER_DAY + Math.round(heures * 60), tr.arrivee);
    if (finDeMarche > debut && finDeMarche <= fin) tranches.push({ rang, heures, fin: finDeMarche });
  }
  return tranches;
}

/** Un jour de trajet en `mode` fatigue-t-il ses voyageurs (`applyTravelFatigue`, marche forcée) : par la route, à pied, en
 *  selle ou en véhicule ; à bord d'une embarcation ou d'un aéronef, non (valeur maison, MyEdO/game#6409). LDB 61 l.33,
 *  l.48 ; LDB 51 l.166, l.195 ; LDB 10 l.927 */
export const fatigueSesVoyageurs = (mode: TravelMode, cat: Catalogue): boolean => mode !== 'mer' && estVoieTerrestre(premiereVoie(mode, cat), cat);

/** Les heures de route du trajet `tr` au jour `jour` : celles de sa plus longue tranche dont la marche finit ce jour-là
 *  (`tranchesFinissantEntre`), 0 dans un mode qui ne fatigue pas (`fatigueSesVoyageurs`). PUR. LDB 51 l.195 */
export const heuresDuJour = (tr: TrajetDuTour, jour: number, cat: Catalogue): number => (!fatigueSesVoyageurs(tr.mode, cat) ? 0
  : Math.max(0, ...tranchesFinissantEntre(tr, jour * MINUTES_PER_DAY, (jour + 1) * MINUTES_PER_DAY).map((x) => x.heures)));

/** La minute, comptée du départ, où les heures marchées (`heuresMarchees`) à `H` heures par jour
 *  atteignent `heures` : l'arrivée d'un départ, d'un trajet au nombre d'Étapes changé et du vaincu qui rebrousse chemin. PUR. */
export function minuteDeMarche(heures: number, H: number): number {
  const jours = Math.max(0, Math.ceil(heures / H - 1e-9) - 1);
  return jours * MINUTES_PER_DAY + Math.round((heures - jours * H) * 60);
}

/** Le trajet `tr` rebroussé à la minute `m` : ses deux bouts échangés, sans sa piste (`piste`), il garde `depart`, `heures`, `H` et
 *  `tranchesJugees`, arrive à la minute où ses heures marchées (`heuresMarchees`) atteignent le double de celles marchées jusqu'à `m`
 *  (`minuteDeMarche`), et reste à confronter depuis `m` (`aConfronterDepuis`). Valeur maison du tour, plan § 3.13. PUR. */
export function rebrousse({ piste: _perdue, ...tr }: TrajetDuTour, m: number): TrajetDuTour {
  const w = heuresMarchees(m - tr.depart, tr.H);
  return { ...tr, depuis: tr.vers, vers: tr.depuis, arrivee: tr.depart + minuteDeMarche(2 * w, tr.H), aConfronterDepuis: m };
}

/** Le trajet des `voyageurs` dure-t-il ce que durent ses Étapes, leur nombre changé en route : au tour de campagne, là où une
 *  Étape est une marche (`etapesDeMarche`), ou sous un profil de voyage qui donne sa durée à l'Étape (`joursParEtape`).
 *  LSS 34 l.7 ; DSLF 108 l.5 */
export const dureParSesEtapes = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): boolean =>
  voyageurs !== 'groupe' || (!!s.travelPlan && (s.travelPlan.etapesDeMarche !== undefined || profilDeVoyageDeLaRoute(s.worldMap, s.travelPlan.routeId, catalogueDu(s)).joursParEtape !== undefined));

/** Change de `n` le nombre d'Étapes du trajet des `voyageurs`, au minimum 1. Quand le trajet dure ce que durent ses Étapes
 *  (`dureParSesEtapes`), son rang d'Étape est gardé : au tour de campagne, ses heures de marche suivent dans le même
 *  rapport, et son arrivée du même écart, sur le retour comme à l'aller ; hors tour, ses km parcourus. Une descente gagne ou perd la
 *  longueur de ses Étapes. EDOC 050 l.9 ; Lustria 83 l.17, l.122, l.127, l.139 ; LSS 37 l.18, l.22, l.25, l.27 ;
 *  DSLF 118 l.48-49 */
export function changerLesEtapes(set: Set, voyageurs: VoyageursDuTrajet, n: number): void {
  set((s: Jeu) => {
    const { etapes: avant, etapesDeMarche } = garanti(trajetDEtape(s, voyageurs), 'etapes', 'trajet en cours');
    const etapes = garanti(avant, 'etapes', 'Étapes du trajet');
    const apres = Math.max(1, etapes + n);
    const rapport = dureeEnEtapes({ etapes: apres, etapesDeMarche }) / dureeEnEtapes({ etapes, etapesDeMarche });
    const compte = avecLEtatDEtape(s, voyageurs, (e) => ({ ...e, etapes: apres }));
    if (voyageurs === 'groupe') {
      const plan = garanti(compte.travelPlan ?? undefined, 'travelPlan', 'trajet en cours');
      if (plan.river) return { travelPlan: { ...plan, km: plan.km * rapport } };
      return dureParSesEtapes(s, voyageurs) ? { travelPlan: { ...plan, kmDone: Math.min(plan.km, plan.kmDone / rapport) } } : compte;
    }
    const tour = garanti(compte.tourDeCampagne ?? undefined, voyageurs.compagnie, 'tour de campagne');
    const tr = garanti(tour.trajets[voyageurs.compagnie], voyageurs.compagnie, 'trajet de la compagnie');
    const heures = tr.heures * rapport;
    return { tourDeCampagne: { ...tour, trajets: { ...tour.trajets, [voyageurs.compagnie]: { ...tr, heures, arrivee: tr.arrivee + minuteDeMarche(heures, tr.H) - minuteDeMarche(tr.heures, tr.H) } } } };
  });
}

/** Le trajet `trajet` sur la route `route`, le bateau qui le portait perdu : en mer, à bord du premier navire qui passe ; sur l'eau d'un fleuve, à pied,
 *  le long de la rive. PUR. Lustria 83 l.133 */
export const trajetSansBateau = ({ bateau: _perdu, ...trajet }: TrajetDuTour, route: MapRoute, cat: Catalogue): TrajetDuTour =>
  ({ ...trajet, mode: routeEnMer(route, cat) ? route.modes[0] : 'pied' });

/** Le bateau `uid` n'est-il plus à la compagnie `id`. PUR. */
export function bateauPerdu(s: Pick<EtatObserve, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, id: IdDeCompagnie, uid: string): boolean {
  const bateau = s.possessions.find((p) => p.uid === uid && !p.destroyed);
  return !bateau || compagnieDeLaPossession(s, bateau) !== id;
}

/** Le trajet de la compagnie `compagnie` au tour prend un jour de retard : une journée d'heures de marche de plus, son arrivée
 *  avec elles (`minuteDeMarche`), et la part de route déjà faite (`partFaite`) gardée. LDB 51 l.215 ; DSLF 113 l.18 */
export function retarderLeTrajetDuTour(set: Set, compagnie: IdDeCompagnie): void {
  set((s: Jeu) => {
    const tour = garanti(s.tourDeCampagne, compagnie, 'tour de campagne');
    const tr = garanti(tour.trajets[compagnie], compagnie, 'trajet de la compagnie');
    const total = heuresMarchees(tr.arrivee - tr.depart, tr.H);
    const reste = Math.max(1 / 60, total - heuresMarchees(s.gameTime - tr.depart, tr.H));
    return { tourDeCampagne: { ...tour, trajets: { ...tour.trajets, [compagnie]: { ...tr, heures: (tr.heures * (reste + tr.H)) / reste, arrivee: tr.depart + minuteDeMarche(total + tr.H, tr.H) } } } };
  });
}

/** Clés `<idPorteur>|<idMaladie>` des maladies que portent les `voyageurs` et leurs bêtes et serviteurs (`betesHorsRencontre`) :
 *  l'empreinte de départ d'un trajet. EDOC 055 l.13 */
export const maladiesAuDepart = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): string[] =>
  [...effectifDesVoyageurs(s, voyageurs), ...betesHorsRencontre(s, voyageurs)].flatMap((h) => (h.diseases ?? []).map((d) => cleDeMaladieDeVoyage(h.id, d.id)));

/** Les jours du chemin `troncons` que les sacs des `membres` nourrissent, hors de ceux que leurs vivres assurés couvrent : en
 *  expédition (`etapeResumee`), tant d'Étapes (`etapesAssurees`) ; ailleurs, tous. PUR. Lustria 88 l.68 */
export function joursANourrir(s: Pick<Jeu, 'worldMap'> & Partial<CatalogueDeLaPartie>, membres: readonly Combatant[], troncons: readonly { route: Pick<MapRoute, 'id'>; jours: number; etapes?: number }[]): number {
  const cat = catalogueDu(s);
  let assurees = etapesAssurees(membres);
  return Math.ceil(troncons.reduce((n, { route, jours, etapes }) => {
    if (assurees <= 0) return n + jours;
    const enExpedition = etapes !== undefined && etapeResumee(s.worldMap, route.id, cat);
    if (!enExpedition || assurees >= etapes) {
      if (enExpedition) assurees -= etapes;
      return n;
    }
    const aDecouvert = etapes - assurees;
    assurees = 0;
    return n + (jours * aDecouvert) / etapes;
  }, 0));
}

/** Le poste de chaque marcheur des `voyageurs` sur la route `route`, prise à travers champs ou non (`contourne`), dont il reste `aNourrir` jours à nourrir (`joursANourrir`), parmi les Activités de son
 *  profil (`profilDuTrajet`, `stageAssignmentFromRoles`, `activitesDeVoyage`), ceux que leurs vivres n'y portent pas à nourrir
 *  (`aCourtDeVivres`), hors d'une route à auberges. EDOC 053 l.5 ; LDB 51 l.195 ; MyEdO/game#7616 */
export function postesDeLaRoute(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: string, contourne: boolean | undefined, aNourrir: number): EtatDEtape['postes'] {
  const cat = catalogueDu(s);
  const marcheurs = marcheursDe(s, voyageurs);
  const auberges = s.worldMap?.routes.find((r) => r.id === route)?.inns;
  return stageAssignmentFromRoles(marcheurs, activitesDeVoyage([profilDuTrajet(s.worldMap, route, contourne, cat)], cat), cat, auberges ? 0 : aCourtDeVivres(marcheurs, aNourrir, cat).length);
}

/** Ce que l'état initial des Étapes lit du devis. */
type DevisDesEtapes = Pick<DevisDeTrajet,
  | 'etapes' | 'etapesDeMarche' | 'contourne' | 'plan'
>;

/** L'état initial des Étapes du `devis` du trajet des `voyageurs` sur la route `route`, vide sans elles : aucune ouverte, et le
 *  poste de chaque marcheur (`postesDeLaRoute`). Le constructeur des deux départs.
 *  EDOC 048 l.9, EDOC 050 l.5 ; EDOC 055 l.13 */
export const etatInitialDEtape = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: string, { etapes, etapesDeMarche, contourne, plan }: DevisDesEtapes): Omit<EtatDEtape, 'diseasesAtStart'> => (etapes === undefined ? {} : {
  etapes, ...(etapesDeMarche === undefined ? {} : { etapesDeMarche }), etapesOuvertes: 0,
  postes: postesDeLaRoute(s, voyageurs, route, contourne, joursANourrir(s, marcheursDe(s, voyageurs), [{ route: { id: route }, jours: garanti(plan, route, 'plan du trajet').days, etapes }])),
});

/** L'horloge arrive à la minute `minute` : l'abri trouvé à une Étape ouverte, ni close ni interrompue, y vaut encore (`abriterDeLExposition`), et les
 *  pénalités d'une température tentée à son ouverture (`aLOuverture`) y pèsent encore (`fixerLEcheanceDExposition`).
 *  Lustria 83 l.40, l.72 */
export function tenirLExpositionDesEtapes(s: Jeu & CatalogueDeLaPartie, minute: number): void {
  const { catalogue } = s;
  const trajets: VoyageursDuTrajet[] = ['groupe', ...Object.keys(s.tourDeCampagne?.trajets ?? {}).map((compagnie) => ({ compagnie }))];
  for (const voyageurs of trajets) {
    const stage = trajetDEtape(s, voyageurs)?.stage;
    if (!stage || stage.close || (voyageurs === 'groupe' && s.travelPlan?.interrupted)) continue;
    const { temperature } = degreDuCiel('temps', stage.weather, catalogue);
    const pese = !!temperature && !!degreDuCiel('temperature', temperature.id, catalogue)?.aLOuverture;
    const abrite = abriTrouve(stage.results);
    for (const h of effectifDesVoyageurs(s, voyageurs)) {
      if (pese) fixerLEcheanceDExposition(h, minute, catalogue);
      if (abrite) abriterDeLExposition(h, minute, catalogue);
    }
  }
}

/** Le `meta` qui nomme les `voyageurs` d'une étape de la chaîne d'Étape : rien pour le groupe, sa compagnie sinon. */
export const metaDesVoyageurs = (voyageurs: VoyageursDuTrajet): CascadeStepMeta => (voyageurs === 'groupe' ? {} : { compagnie: voyageurs.compagnie });

/** Les voyageurs que nomme le `meta` d'une étape (`metaDesVoyageurs`). */
export const voyageursDuMeta = (meta: CascadeStepMeta | undefined): VoyageursDuTrajet =>
  (typeof meta?.compagnie === 'string' ? { compagnie: meta.compagnie } : 'groupe');

/** Les Étapes du trajet `plan`, ou `etapes` d'elles, en durée (`dureeEnEtapes`). */
export const dureeDuPlan = (plan: TrajetDEtape, etapes: number = garanti(plan.etapes, plan.routeId, 'Étapes du trajet')): number =>
  dureeEnEtapes({ etapes, etapesDeMarche: plan.etapesDeMarche });

/** La part du trajet `plan` après laquelle s'ouvre l'Étape de rang `index` : l'Étape k couvre les km de k·km/N à
 *  (k+1)·km/N, N sa durée en Étapes (`dureeDuPlan`). EDOC 048 l.9 ; DSLF 108 l.5 */
export const seuilDEtape = (plan: TrajetDEtape, index: number): number => (index * plan.km) / dureeDuPlan(plan);

/** La distance `faite` passe-t-elle `seuil`, à l'arrondi du calcul près ? La seule comparaison d'un seuil de route : ce qui
 *  ouvre un pas et ce qui le joue la lisent toutes deux. */
export const seuilPasse = (seuil: number, faite: number): boolean => faite - seuil > 1e-9;

/** L'Étape de rang `index + 1` du trajet `plan` s'ouvre-t-elle avant `kmFin` km parcourus ? EDOC 048 l.9 */
export const etapeSuivanteAtteinte = (plan: TrajetDEtape, index: number, kmFin: number): boolean =>
  index + 1 < garanti(plan.etapes, plan.routeId, 'Étapes du trajet') && seuilPasse(seuilDEtape(plan, index + 1), kmFin);

/** L'Étape de rang `index` du trajet `plan` finit-elle avant `kmFin` km parcourus : la suivante s'ouvre, ou l'arrivée clôt
 *  la dernière ? EDOC 048 l.9, EDOC 052 l.43 */
export const finDEtapeAtteinte = (plan: TrajetDEtape, index: number, kmFin: number): boolean =>
  etapeSuivanteAtteinte(plan, index, kmFin) || (index + 1 === plan.etapes && plan.km - kmFin < 1e-9);
