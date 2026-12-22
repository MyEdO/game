/** La façade du noyau de l'Atelier des villes (`construire.mjs`) : les opérations du tracé et le formulaire d'une
 *  emprise, lus à la porte du noyau, que la page passe à la porte de l'hôte. Un outil sans partie : son état durable est
 *  la ville qu'il trace. */
import type { FormulaireDuTrace, OperationsDuTrace } from '../../src/hote/traceDeVille';
import {
  axeDuPortail, completerParallelogramme, creerEmprise, ecritureDEmprise, empriseNeuve, fichierEnseigneSchema, formulaireDEmprise, guiderPoint, libellesDesAjouts, monteeDEmprise,
  hauteurAuxNiveaux, lireEmprises, modifierContour, modifierTourelle, segmentsDeToit, toitAutomatique, tracerPans, tracerToit, trajetDeVis,
  verifierLargeurDesPortes,
} from '../../src/noyau';

export const trace: OperationsDuTrace = {
  axeDuPortail, completerParallelogramme, creerEmprise, fichierEnseigneSchema, guiderPoint, hauteurAuxNiveaux, lireEmprises, modifierContour,
  modifierTourelle, segmentsDeToit, toitAutomatique, tracerPans, tracerToit, trajetDeVis, verifierLargeurDesPortes,
};

export const formulaire: FormulaireDuTrace = { formulaireDEmprise, ecritureDEmprise, monteeDEmprise, empriseNeuve, libellesDesAjouts };
