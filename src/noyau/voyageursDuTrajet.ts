/**
 * LES VOYAGEURS D'UN TRAJET (MyEdO/game#7127) : le groupe hors tour, sur `travelPlan`, ou une compagnie du tour de campagne,
 * sur son trajet (`TourDeCampagne.trajets`) ; leur effectif, l'état de leurs Étapes, lu et écrit par une seule paire keyée
 * par eux, et leur nom au `meta` d'une étape de la chaîne d'Étape. EDOC 08 l.9 ; Lustria 83 l.9
 */
import { abriTrouve, activitesDEtape, stageAssignmentFromRoles } from '../engine/activities';
import { catalogueDu } from '../engine/catalogueDu';
import { MINUTES_PER_DAY } from '../engine/clock';
import { isOutOfAction } from '../engine/conditions';
import { aCourtDeVivres } from '../engine/provisions';
import { abriterDeLExposition, fixerLEcheanceDExposition } from '../engine/exposure';
import { temperatureDef, weatherCondition } from '../engine/travelStages';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { compagnieDeLaPlace, effectifDesVoyageurs, placeDuHeros, type VoyageursDuTrajet } from './compagnies';
import { cleDeMaladieDeVoyage } from './expositionAMaladie';
import { betesHorsRencontre } from './monde/combatants';
import type { Jeu } from './etat';
import { profilDeVoyageDeLaRoute } from './worldMap';
import type { PatchDeFlux, Set } from './flowTypes';
import type { CascadeStepMeta } from './pendings';

/** Ceux qui marchent du trajet des `voyageurs` : le groupe (`party`), ou les membres debout de l'effectif des voyageurs
 *  (`effectifDesVoyageurs`, `isOutOfAction`), qui portent ceux qui sont hors de combat (MyEdO/game#6081). */
export const marcheursDe = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): Combatant[] =>
  (voyageurs === 'groupe' ? s.party : effectifDesVoyageurs(s, voyageurs).filter((h) => !isOutOfAction(h, catalogueDu(s))));

/** L'état des Étapes d'un trajet, porté par `travelPlan` hors tour et par son `TrajetDuTour` au tour. EDOC 08 l.9, l.90 ;
 *  EDOC 09 l.21 */
export type EtatDEtape = Pick<NonNullable<Jeu['travelPlan']>, 'etapes' | 'etapesOuvertes' | 'postes' | 'stage' | 'extendedProgress' | 'diseasesAtStart' | 'vivresGates' | 'montureEnFuite'>;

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

/** Change de `n` le nombre d'Étapes du trajet des `voyageurs`, au minimum 1. Au tour de campagne, ses heures de marche
 *  suivent dans le même rapport, son rang d'Étape gardé, et son arrivée avec elles. EDOC 08 l.27 ; Lustria 83 l.17, l.122, l.127 */
export function changerLesEtapes(set: Set, voyageurs: VoyageursDuTrajet, n: number): void {
  set((s: Jeu) => {
    const etapes = garanti(trajetDEtape(s, voyageurs)?.etapes, 'etapes', 'Étapes du trajet');
    const apres = Math.max(1, etapes + n);
    const compte = avecLEtatDEtape(s, voyageurs, (e) => ({ ...e, etapes: apres }));
    if (voyageurs === 'groupe') return compte;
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

/** Le poste de chaque marcheur des `voyageurs` sur la route `route`, dont il reste `jours` jours, parmi les Activités de son
 *  profil (`stageAssignmentFromRoles`, `activitesDEtape`), ceux que leurs vivres n'y portent pas à nourrir
 *  (`aCourtDeVivres`), hors d'une route à auberges. EDOC 08 l.131 ; LDB 51 l.195 ; MyEdO/game#7616 */
export function postesDeLaRoute(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: string, jours: number): EtatDEtape['postes'] {
  const cat = catalogueDu(s);
  const marcheurs = marcheursDe(s, voyageurs);
  const auberges = s.worldMap?.routes.find((r) => r.id === route)?.inns;
  return stageAssignmentFromRoles(marcheurs, activitesDEtape(profilDeVoyageDeLaRoute(s.worldMap, route, cat), undefined, cat), cat, auberges ? 0 : aCourtDeVivres(marcheurs, jours, cat).length);
}

/** L'état initial des `etapes` Étapes, en `jours` jours, du trajet des `voyageurs` sur la route `route` : aucune ouverte, le
 *  poste de chaque marcheur (`postesDeLaRoute`) et les maladies au départ (`maladiesAuDepart`). Le constructeur des deux départs.
 *  EDOC 08 l.9, l.23 ; EDOC 09 l.21 */
export const etatInitialDEtape = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, route: string, etapes: number, jours: number): EtatDEtape =>
  ({ etapes, etapesOuvertes: 0, postes: postesDeLaRoute(s, voyageurs, route, jours), diseasesAtStart: maladiesAuDepart(s, voyageurs) });

/** L'horloge arrive à la minute `minute` : l'abri trouvé à une Étape ouverte, ni close ni interrompue, y vaut encore (`abriterDeLExposition`), et les
 *  pénalités d'une température tentée à son ouverture (`aLOuverture`) y pèsent encore (`fixerLEcheanceDExposition`).
 *  Lustria 83 l.40, l.72 */
export function tenirLExpositionDesEtapes(s: Jeu & CatalogueDeLaPartie, minute: number): void {
  const { catalogue } = s;
  const trajets: VoyageursDuTrajet[] = ['groupe', ...Object.keys(s.tourDeCampagne?.trajets ?? {}).map((compagnie) => ({ compagnie }))];
  for (const voyageurs of trajets) {
    const stage = trajetDEtape(s, voyageurs)?.stage;
    if (!stage || stage.close || (voyageurs === 'groupe' && s.travelPlan?.interrupted)) continue;
    const { temperature } = weatherCondition(stage.weather, catalogue);
    const pese = !!temperature && !!temperatureDef(temperature.id, catalogue)?.aLOuverture;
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
