/** La façade du noyau de l'Atelier des villes (`construire.mjs`) : les opérations du tracé et les formulaires d'une
 *  emprise et d'un bâtiment, lus à la porte du noyau, que la page passe à la porte de l'hôte. Un outil sans partie : son état durable est
 *  la ville qu'il trace. */
import type { FormulaireDuTrace, OperationsDuTrace } from '../../src/hote/traceDeVille';
import {
  libelleDe, estFormeDeTete, formeDeTeteSchema, libelleDeValeur, lireLesHorairesDeVille, lireLesPlacesDeVille, pieceRacine,
  axeDuPortail, batimentsDeLEmpriseRenommee, batimentsSansLEmprise, completerParallelogramme, contourDuMeuble, couperEmprise, creerEmprise, dansLeContour, ecritureDEmprise, ecritureDeBatiment, empriseNeuve, encombrementDHabillage, estHabillageDeMur, fichierEnseigneSchema,
  formulaireDEmprise, formulaireDeBatiment, guiderPoint, interieurDuTrace, memeDedans, libellesDesAjouts, monteeDEmprise, hauteurAuxNiveaux, verifierLesTraces, lireEmprises, MODELES_DE_PORTAIL, MODELES_DE_PORTE, MODELES_DE_VITRAIL, modifierContour, modifierTourelle, segmentsDeToit, toitAPenteEgale, toitAutomatique, fixerEnFacade, poseAdossee, poseDuMeuble, poserLeMeuble, remplacerLesMeubles, retirerLeMeuble, sansAjoutsAvales, habillerLesMaisons, maconnerLesMaisons, mettreLesToitsDeNiveau, decorsHorsDesMurs, decorsSansRaison, refaireLeDevant, DISPOSITIONS, planterLeSol, surelevationMaximale, tracerPans, tracerToit, trajetDeVis,
  verifierLargeurDesPortes, maisonsConfondues, cloisonnerLesNiveaux, meublerLesNiveauxVides, rangerLesMeubles, TRAINS_DE_VIE, vignetteDuTrace,
} from '../../src/noyau';

export const trace: OperationsDuTrace = {
  libelleDe, estFormeDeTete, formeDeTeteSchema, libelleDeValeur, lireLesHorairesDeVille, lireLesPlacesDeVille, pieceRacine,
  axeDuPortail, batimentsDeLEmpriseRenommee, batimentsSansLEmprise, completerParallelogramme, contourDuMeuble, couperEmprise, creerEmprise, dansLeContour, encombrementDHabillage, estHabillageDeMur, fichierEnseigneSchema, guiderPoint, hauteurAuxNiveaux, interieurDuTrace, memeDedans, verifierLesTraces, lireEmprises, modifierContour,
  MODELES_DE_PORTAIL, MODELES_DE_PORTE, MODELES_DE_VITRAIL, modifierTourelle, segmentsDeToit, toitAPenteEgale, toitAutomatique, fixerEnFacade, poseAdossee, poseDuMeuble, poserLeMeuble, remplacerLesMeubles, retirerLeMeuble, sansAjoutsAvales, habillerLesMaisons, maconnerLesMaisons, mettreLesToitsDeNiveau, decorsHorsDesMurs, decorsSansRaison, refaireLeDevant, DISPOSITIONS, planterLeSol, surelevationMaximale, tracerPans, tracerToit, trajetDeVis, verifierLargeurDesPortes, maisonsConfondues, cloisonnerLesNiveaux, meublerLesNiveauxVides, rangerLesMeubles, TRAINS_DE_VIE, vignetteDuTrace,
};

export const formulaire: FormulaireDuTrace = { formulaireDEmprise, ecritureDEmprise, monteeDEmprise, empriseNeuve, libellesDesAjouts, formulaireDeBatiment, ecritureDeBatiment };
