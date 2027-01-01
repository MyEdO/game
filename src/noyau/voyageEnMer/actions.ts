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

/** Les choix du port (`CorpsDesChoix`, MDG 79 l.164) : la relâche à terre. */
export function choixDuVoyageEnMer(get: Get, set: Set) {
  return {
    relacheATerre: { accorder: (accorder) => trancherLaRelache(get, set, accorder) },
  } satisfies Partial<CorpsDesChoix>;
}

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
