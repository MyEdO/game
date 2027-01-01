/**
 * Les opérations du noyau qu'emploie l'Atelier des villes pour tracer le bâti d'une ville et en régler les valeurs : le
 * projet les lit à la porte du noyau et les passe à la porte de l'hôte (`hotes/pions/pageDAtelierDeVille.ts`), qui en
 * tire ses types par leurs signatures.
 */
import type * as Noyau from '../noyau/index';

/** Les opérations du tracé, sous leurs noms et leurs signatures du noyau. */
export type OperationsDuTrace = Pick<typeof Noyau,
  | 'estFormeDeTete' | 'formeDeTeteSchema' | 'libelleDe' | 'libelleDeValeur' | 'lireLesHorairesDeVille' | 'lireLesPlacesDeVille' | 'pieceRacine'
  | 'axeDuPortail' | 'completerParallelogramme' | 'couperEmprise' | 'creerEmprise' | 'guiderPoint' | 'modifierContour' | 'modifierTourelle'
  | 'segmentsDeToit' | 'toitAPenteEgale' | 'toitAutomatique' | 'tracerPans' | 'tracerToit' | 'trajetDeVis' | 'verifierLargeurDesPortes' | 'maisonsConfondues' | 'cloisonnerLesNiveaux' | 'meublerLesNiveauxVides' | 'rangerLesMeubles' | 'TRAINS_DE_VIE'
  | 'encombrementDHabillage' | 'estHabillageDeMur' | 'MODELES_DE_PORTAIL' | 'MODELES_DE_PORTE' | 'MODELES_DE_VITRAIL' | 'fichierEnseigneSchema' | 'verifierLesTraces' | 'lireEmprises' | 'hauteurAuxNiveaux'
  | 'contourDuMeuble' | 'fixerEnFacade' | 'poseAdossee' | 'poseDuMeuble' | 'poserLeMeuble' | 'remplacerLesMeubles' | 'retirerLeMeuble' | 'surelevationMaximale'
  | 'dansLeContour' | 'interieurDuTrace' | 'memeDedans' | 'vignetteDuTrace' | 'batimentsDeLEmpriseRenommee' | 'batimentsSansLEmprise' | 'sansAjoutsAvales' | 'habillerLesMaisons' | 'refaireLeDevant' | 'maconnerLesMaisons' | 'mettreLesToitsDeNiveau' | 'decorsHorsDesMurs' | 'decorsSansRaison' | 'DISPOSITIONS' | 'planterLeSol'>;

/** Le formulaire tiré du schéma d'une emprise : ses champs, l'écriture d'une valeur, la montée d'un élément de liste, et l'emprise neuve ; celui d'un bâtiment habité. */
export type FormulaireDuTrace = Pick<typeof Noyau, 'formulaireDEmprise' | 'ecritureDEmprise' | 'monteeDEmprise' | 'empriseNeuve' | 'libellesDesAjouts' | 'formulaireDeBatiment' | 'ecritureDeBatiment'>;
