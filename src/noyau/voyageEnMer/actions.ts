import { accosteEnToutLieu } from '../worldMap';
import { applyVesselCrewLoss } from '../shipCrew';
import { postesPerdus } from '../registresDuBord';
import { reparerEnRoute } from '../reparationEnRoute';
import { jouerFlowEntier } from '../effets/marche';
import { runFlow } from '../effets/effets';
import type { Get, Set } from '../flowTypes';
import type { CorpsDesChoix } from '../choixDesFenetres';
import type { FabriqueDuNoyau } from '../machinerieDuNoyau';
import type { Applique } from '../../engine/faits';
import { trancherLaRelache } from './journee';
import { reparerPourDeBon } from './reparationPermanente';
import { reparerAuPort } from './reparationAuPort';
import { reparerParLeGroupe, reparerAvecLEquipage, portCareenVessel, installerLAmelioration } from './chantier';
import type { IdDePossession, IdDeTraitNaval, IdDeVehicule } from '../designations';
import type { GestesDe } from '../classesDesActions';

/** Les choix du port (`CorpsDesChoix`, MDG 79 l.164) : la relâche à terre. */
export function choixDuVoyageEnMer(get: Get, set: Set) {
  return {
    relacheATerre: { accorder: (accorder) => trancherLaRelache(get, set, accorder) },
  } satisfies Partial<CorpsDesChoix>;
}

/** Les actions que `creerActionsDuVoyageEnMer` joue. */
export interface ActionsDuVoyageEnMer {
  /** Confie la coque du navire de campagne, ou du véhicule possédé `vehiculeUid`, au chantier du lieu. MDG 69 l.7 ; MSRC 30 l.7 ; EDOC 047 l.42-46 */
  reparerLeNavire: (vehiculeUid?: IdDePossession) => void;
  /** Le groupe répare lui-même la coque du navire de campagne, ou du véhicule possédé `vehiculeUid`, au chantier du lieu, par un Test de Métier. MDG 69 l.5-7 ; MSRC 30 l.5-7 ; EDOC 047 l.42-46 */
  reparerParLeGroupe: (vehiculeUid?: IdDePossession) => void;
  /** L'équipage répare la coque du navire de campagne au chantier du port, par un Test d'équipage d'Entretien. MDG 73 l.61-67 */
  reparerAvecLEquipage: () => void;
  /** Le groupe répare son appareil avec les moyens du bord, ou les avaries du véhicule possédé `vehiculeUid`. EER 014 l.115 ; DPG 28 l.25 ; EDOC 044 l.72-105, EDOC 047 l.46 */
  reparerEnRoute: (vehiculeUid?: IdDePossession) => void;
  /** Carène en cale sèche (Salissures, MDG 62 l.40-49). */
  carenerLeNavire: () => void;
  /** Installe une Amélioration au navire de campagne, ou au véhicule possédé `vehicule`, par l'artisan ou (`parLeGroupe`) au Test étendu du groupe. MDG 56 l.3-170 ; EW 20 */
  installerLAmelioration: (traitId: IdDeTraitNaval, units?: number, modele?: IdDeVehicule, vehicule?: IdDePossession, parLeGroupe?: boolean) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  reparerLeNavire: { classe: 'monde', sujets: [] },
  reparerParLeGroupe: { classe: 'monde', sujets: [] },
  reparerAvecLEquipage: { classe: 'monde', sujets: [] },
  reparerEnRoute: { classe: 'monde', sujets: [] },
  carenerLeNavire: { classe: 'monde', sujets: [] },
  installerLAmelioration: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDuVoyageEnMer>;

export function creerActionsDuVoyageEnMer(get: Get, set: Set) {
  return {
    reparerLeNavire: (vehiculeUid) => {
      if (vehiculeUid !== undefined) return reparerPourDeBon(get, set, 'constructeur', vehiculeUid);
      const vessel = get().vessel;
      if (vessel && accosteEnToutLieu(vessel, get().catalogue)) reparerPourDeBon(get, set, 'constructeur');
      else reparerAuPort(get, set);
    },
    reparerParLeGroupe: (vehiculeUid) => (vehiculeUid === undefined ? reparerParLeGroupe(get, set) : reparerPourDeBon(get, set, 'groupe', vehiculeUid)),
    reparerAvecLEquipage: () => reparerAvecLEquipage(get, set),
    reparerEnRoute: (vehiculeUid) => reparerEnRoute(get, set, vehiculeUid),
    carenerLeNavire: () => portCareenVessel(get, set).forEach((l) => get().ecrireAuJournal(l)),
    installerLAmelioration: (traitId, units, modele, vehicule, parLeGroupe) => installerLAmelioration(get, set, traitId, units, modele, vehicule, parLeGroupe),
  } satisfies FabriqueDuNoyau;
}

/** Livre au navire hostile le marin que désigne la `face` (`postesPerdus`), puis joue ce que joue le tribut livré
 *  (`SeaBoarding.tributLivre`). A5.3 #327 */
export function livrerLeTribut(get: Get, set: Set, face: number | undefined): Applique {
  const { applique } = applyVesselCrewLoss(get, set, 1, { postes: postesPerdus(get(), 1, face) }, 'tribut');
  const tribut = get().travelPlan?.sea?.boarding;
  if (tribut?.tributLivre) jouerFlowEntier(runFlow(get, set, tribut.tributLivre, tribut.label));
  return applique;
}
