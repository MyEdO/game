/**
 * LES VOYAGEURS D'UN TRAJET (MyEdO/game#7127) : le groupe hors tour, sur `travelPlan`, ou une compagnie du tour de campagne,
 * sur son trajet (`TourDeCampagne.trajets`) ; leur effectif, l'état de leurs Étapes, lu et écrit par une seule paire keyée
 * par eux, et leur nom au `meta` d'une étape de la chaîne d'Étape. EDOC 08 l.9 ; Lustria 83 l.9
 */
import { activitesDeVoyage, stageAssignmentFromRoles } from '../engine/activities';
import { catalogueDu } from '../engine/catalogueDu';
import { MINUTES_PER_DAY } from '../engine/clock';
import { isOutOfAction } from '../engine/conditions';
import type { PassiveMod } from '../engine/ops';
import { weatherCondition, weatherRef, type Weather } from '../engine/travelStages';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { compagnieDeLaPlace, effectifDesVoyageurs, placeDuHeros, type VoyageursDuTrajet } from './compagnies';
import { cleDeMaladieDeVoyage } from './expositionAMaladie';
import { profilDeVoyageDeLaRoute } from './worldMap';
import { betesHorsRencontre } from './monde/combatants';
import type { EtatDeJeu, Jeu } from './etat';
import type { PatchDeFlux, Set } from './flowTypes';
import type { CascadeStepMeta } from './pendings';

/** Ceux qui marchent du trajet des `voyageurs` : le groupe (`party`), ou les membres debout de l'effectif des voyageurs
 *  (`effectifDesVoyageurs`, `isOutOfAction`), qui portent ceux qui sont hors de combat (MyEdO/game#6081). */
export const marcheursDe = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): Combatant[] =>
  (voyageurs === 'groupe' ? s.party : effectifDesVoyageurs(s, voyageurs).filter((h) => !isOutOfAction(h, catalogueDu(s))));

/** L'état des Étapes d'un trajet, porté par `travelPlan` hors tour et par son `TrajetDuTour` au tour. EDOC 08 l.9, l.90 ;
 *  EDOC 09 l.21 */
export type EtatDEtape = Pick<NonNullable<Jeu['travelPlan']>, 'etapes' | 'etapesOuvertes' | 'postes' | 'stage' | 'extendedProgress' | 'diseasesAtStart' | 'vivresGates'>;

/** Le trajet d'Étapes des voyageurs : l'état de ses Étapes, sa route (`routeId`) et sa longueur (`km`), celles du plan hors
 *  tour, dérivées de la route du `TrajetDuTour` au tour. */
export type TrajetDEtape = EtatDEtape & Pick<NonNullable<Jeu['travelPlan']>, 'routeId' | 'km'>;

/** Le trajet d'Étapes des `voyageurs` (`TrajetDEtape`) ; `undefined` sans trajet. */
export function trajetDEtape(s: Pick<Jeu, 'travelPlan' | 'tourDeCampagne' | 'worldMap'>, voyageurs: VoyageursDuTrajet): TrajetDEtape | undefined {
  if (voyageurs === 'groupe') return s.travelPlan ?? undefined;
  const tr = s.tourDeCampagne?.trajets[voyageurs.compagnie];
  const route = tr && s.worldMap?.routes.find((r) => r.id === tr.route);
  return tr && route ? { ...tr, routeId: tr.route, km: route.km } : undefined;
}

/** Les voyageurs dont est le héros `heroId` : hors tour, le groupe ; au tour de campagne, la compagnie de sa place
 *  (`compagnieDeLaPlace`). MyEdO/game#7127 */
export function voyageursDuHeros(s: Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tourDeCampagne'>, heroId: string): VoyageursDuTrajet {
  const place = s.tourDeCampagne ? placeDuHeros(s, heroId) : undefined;
  return place ? { compagnie: compagnieDeLaPlace(s, place) } : 'groupe';
}

/** Les passifs que leur voyage projette sur chaque voyageur, par id : ceux du profil de voyage de sa route du départ à
 *  l'arrivée, et ceux du temps de l'Étape ouverte jusqu'à la suivante, le groupe et chaque compagnie en marche au tour.
 *  LSS 35 l.55 ; LSS 36 l.9 */
export function passifsDuVoyage(s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Map<string, PassiveMod[]> {
  const cat = catalogueDu(s);
  const parHeros = new Map<string, PassiveMod[]>();
  const enMarche: VoyageursDuTrajet[] = s.tourDeCampagne ? s.compagnies.map(({ id }) => ({ compagnie: id })) : ['groupe'];
  for (const voyageurs of enMarche) {
    const trajet = trajetDEtape(s, voyageurs);
    if (!trajet?.etapes) continue;
    const profil = profilDeVoyageDeLaRoute(s.worldMap, trajet.routeId, cat);
    const temps = trajet.stage && weatherCondition(trajet.stage.weather, cat);
    const passifs: PassiveMod[] = [
      ...(profil.passive ?? []).map((op) => ({ op, src: { category: 'profilsDeVoyage', id: profil.id } as const, label: profil.label })),
      ...(temps ? (temps.passive ?? []).map((op) => ({ op, src: weatherRef(temps.id as Weather), label: temps.label })) : []),
    ];
    if (passifs.length) for (const h of effectifDesVoyageurs(s, voyageurs)) parHeros.set(h.id, structuredClone(passifs));
  }
  return parHeros;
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

/** La minute, comptée du départ, où les heures marchées (`heuresMarchees`, `noyau/tourDeCampagne.ts`) à `H` heures par jour
 *  atteignent `heures` : l'arrivée d'un départ, d'un trajet au nombre d'Étapes changé et du vaincu qui rebrousse chemin. PUR. */
export function minuteDeMarche(heures: number, H: number): number {
  const jours = Math.max(0, Math.ceil(heures / H - 1e-9) - 1);
  return jours * MINUTES_PER_DAY + Math.round((heures - jours * H) * 60);
}

/** Le trajet des `voyageurs` dure-t-il ce que durent ses Étapes, leur nombre changé en route : au tour de campagne, ou sous
 *  un profil de voyage qui donne sa durée à l'Étape (`joursParEtape`). LSS 34 l.7 */
export const dureParSesEtapes = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): boolean =>
  voyageurs !== 'groupe' || (!!s.travelPlan && profilDeVoyageDeLaRoute(s.worldMap, s.travelPlan.routeId, catalogueDu(s)).joursParEtape !== undefined);

/** Change de `n` le nombre d'Étapes du trajet des `voyageurs`, au minimum 1. Quand le trajet dure ce que durent ses Étapes
 *  (`dureParSesEtapes`), son rang d'Étape est gardé : au tour de campagne, ses heures de marche suivent dans le même
 *  rapport, et son arrivée avec elles ; hors tour, ses km parcourus.
 *  EDOC 08 l.27 ; Lustria 83 l.17, l.122, l.127 ; LSS 37 l.18, l.22, l.25, l.27 */
export function changerLesEtapes(set: Set, voyageurs: VoyageursDuTrajet, n: number): void {
  set((s: Jeu) => {
    const etapes = garanti(trajetDEtape(s, voyageurs)?.etapes, 'etapes', 'Étapes du trajet');
    const apres = Math.max(1, etapes + n);
    const compte = avecLEtatDEtape(s, voyageurs, (e) => ({ ...e, etapes: apres }));
    if (voyageurs === 'groupe') {
      const plan = garanti(compte.travelPlan ?? undefined, 'travelPlan', 'trajet en cours');
      return dureParSesEtapes(s, voyageurs) ? { travelPlan: { ...plan, kmDone: Math.min(plan.km, (plan.kmDone * etapes) / apres) } } : compte;
    }
    const tour = garanti(compte.tourDeCampagne ?? undefined, voyageurs.compagnie, 'tour de campagne');
    const tr = garanti(tour.trajets[voyageurs.compagnie], voyageurs.compagnie, 'trajet de la compagnie');
    const heures = (tr.heures * apres) / etapes;
    return { tourDeCampagne: { ...tour, trajets: { ...tour.trajets, [voyageurs.compagnie]: { ...tr, heures, arrivee: tr.depart + minuteDeMarche(heures, tr.H) } } } };
  });
}

/** Clés `<idPorteur>|<idMaladie>` des maladies que portent les `voyageurs` et leurs bêtes (`betesHorsRencontre`) :
 *  l'empreinte de départ d'un trajet. EDOC 09 l.21 */
export const maladiesAuDepart = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): string[] =>
  [...effectifDesVoyageurs(s, voyageurs), ...betesHorsRencontre(s, voyageurs)].flatMap((h) => (h.diseases ?? []).map((d) => cleDeMaladieDeVoyage(h.id, d.id)));

/** L'état initial des `etapes` Étapes du trajet des `voyageurs` sur la route `route` : aucune ouverte, le poste de chaque
 *  marcheur (`stageAssignmentFromRoles`) parmi les Activités de son profil de voyage (`activitesDeVoyage`) et les maladies au départ (`maladiesAuDepart`). Le constructeur des deux départs.
 *  EDOC 08 l.9, l.23 ; EDOC 09 l.21 */
export const etatInitialDEtape = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: string, etapes: number): EtatDEtape => ({
  etapes, etapesOuvertes: 0,
  postes: stageAssignmentFromRoles(marcheursDe(s, voyageurs), catalogueDu(s), activitesDeVoyage([profilDeVoyageDeLaRoute(s.worldMap, route, catalogueDu(s))], catalogueDu(s))),
  diseasesAtStart: maladiesAuDepart(s, voyageurs),
});

/** Le `meta` qui nomme les `voyageurs` d'une étape de la chaîne d'Étape : rien pour le groupe, sa compagnie sinon. */
export const metaDesVoyageurs = (voyageurs: VoyageursDuTrajet): CascadeStepMeta => (voyageurs === 'groupe' ? {} : { compagnie: voyageurs.compagnie });

/** Les voyageurs que nomme le `meta` d'une étape (`metaDesVoyageurs`). */
export const voyageursDuMeta = (meta: CascadeStepMeta | undefined): VoyageursDuTrajet =>
  (typeof meta?.compagnie === 'string' ? { compagnie: meta.compagnie } : 'groupe');
