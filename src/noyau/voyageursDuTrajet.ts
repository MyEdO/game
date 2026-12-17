/**
 * LES VOYAGEURS D'UN TRAJET (MyEdO/game#7127) : le groupe hors tour, sur `travelPlan`, ou une compagnie du tour de campagne,
 * sur son trajet (`TourDeCampagne.trajets`) ; leur effectif, l'état de leurs Étapes, lu et écrit par une seule paire keyée
 * par eux, et leur nom au `meta` d'une étape de la chaîne d'Étape. EDOC 08 l.9 ; Lustria 83 l.9
 */
import { stageAssignmentFromRoles } from '../engine/activities';
import { catalogueDu } from '../engine/catalogueDu';
import { isOutOfAction } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { compagnieDeLaPlace, effectifDesVoyageurs, placeDuHeros, type VoyageursDuTrajet } from './compagnies';
import { cleDeMaladieDeVoyage } from './expositionAMaladie';
import { betesHorsRencontre } from './monde/combatants';
import type { Jeu } from './etat';
import type { PatchDeFlux, Set } from './flowTypes';
import type { CascadeStepMeta } from './pendings';

/** Ceux qui marchent du trajet des `voyageurs` : le groupe (`party`), ou les membres debout de l'effectif des voyageurs
 *  (`effectifDesVoyageurs`, `isOutOfAction`), qui portent ceux qui sont hors de combat (MyEdO/game#6081). */
export const marcheursDe = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): Combatant[] =>
  (voyageurs === 'groupe' ? s.party : effectifDesVoyageurs(s, voyageurs).filter((h) => !isOutOfAction(h, catalogueDu(s))));

/** L'état des Étapes d'un trajet, porté par `travelPlan` hors tour et par son `TrajetDuTour` au tour. EDOC 08 l.9, l.90 ;
 *  EDOC 09 l.21 */
export type EtatDEtape = Pick<NonNullable<Jeu['travelPlan']>, 'etapes' | 'etapesOuvertes' | 'postes' | 'stage' | 'extendedProgress' | 'diseasesAtStart'>;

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
export function voyageursDuHeros(s: Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne'>, heroId: string): VoyageursDuTrajet {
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

/** Clés `<idPorteur>|<idMaladie>` des maladies que portent les `voyageurs` et leurs bêtes (`betesHorsRencontre`) :
 *  l'empreinte de départ d'un trajet. EDOC 09 l.21 */
export const maladiesAuDepart = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): string[] =>
  [...effectifDesVoyageurs(s, voyageurs), ...betesHorsRencontre(s, voyageurs)].flatMap((h) => (h.diseases ?? []).map((d) => cleDeMaladieDeVoyage(h.id, d.id)));

/** L'état initial des `etapes` Étapes du trajet des `voyageurs` : aucune ouverte, le poste de chaque marcheur
 *  (`stageAssignmentFromRoles`) et les maladies au départ (`maladiesAuDepart`). Le constructeur des deux départs.
 *  EDOC 08 l.9, l.23 ; EDOC 09 l.21 */
export const etatInitialDEtape = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, etapes: number): EtatDEtape => ({
  etapes, etapesOuvertes: 0, postes: stageAssignmentFromRoles(marcheursDe(s, voyageurs), catalogueDu(s)), diseasesAtStart: maladiesAuDepart(s, voyageurs),
});

/** Le `meta` qui nomme les `voyageurs` d'une étape de la chaîne d'Étape : rien pour le groupe, sa compagnie sinon. */
export const metaDesVoyageurs = (voyageurs: VoyageursDuTrajet): CascadeStepMeta => (voyageurs === 'groupe' ? {} : { compagnie: voyageurs.compagnie });

/** Les voyageurs que nomme le `meta` d'une étape (`metaDesVoyageurs`). */
export const voyageursDuMeta = (meta: CascadeStepMeta | undefined): VoyageursDuTrajet =>
  (typeof meta?.compagnie === 'string' ? { compagnie: meta.compagnie } : 'groupe');
