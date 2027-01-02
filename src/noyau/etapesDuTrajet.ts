import { partyWalkSpeed, vehicleTravel, type TravelMode } from '../engine/travel';
import { partyMounts } from '../engine/mountTravel';
import { stageCount, type GroupeEnRoute } from '../engine/travelStages';
import { vaSurLeFleuve } from '../engine/coque';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { bateauEnLecture, type BateauPossede } from './bateauDuVoyage';
import type { Jeu } from './etat';
import { profilDeVoyageDeLaRoute, routeSansEtape } from './worldMap';

/** Le groupe en route pour le mode de voyage courant (`GroupeEnRoute`) : à pied, le Mouvement effectif le plus lent
 *  (`partyWalkSpeed`, ou `aPied` que l'appelant tient déjà) ; en selle, le M le plus faible des montures possédées sous leur charge ; en véhicule, le Déplacement du véhicule, la `marche` d'un véhicule possédé.
 *  Sur la rivière, le bateau qui les porte (`bateauEnLecture`), à eux (`bateau`) ou d'un passeur. `undefined` si non déterminable (mode `monture` sans aucune bête). EDOC 050 l.7 ; Lustria 83 l.15-16 */
function groupeEnRoute(party: Combatant[], possessions: Possession[], mode: TravelMode, cat: Catalogue, aPied?: number, marche?: number, bateau?: BateauPossede): GroupeEnRoute | undefined {
  if (mode === 'monture') {
    const mounts = partyMounts(party, possessions, cat);
    return mounts.length ? { mouvementMin: Math.min(...mounts.map((m) => m.mouvement)), enSelle: true } : undefined;
  }
  const mouvementMin = mode === 'pied' ? aPied ?? partyWalkSpeed(party) : marche ?? vehicleTravel(mode, cat)?.movement;
  return mouvementMin ? { mouvementMin, enSelle: false, ...(vaSurLeFleuve(mode, cat) ? { bateau: bateauEnLecture(mode, bateau, cat) } : {}) } : undefined;
}

/** Le nombre d'Étapes du `trajet` (`stageCount`) pour les `marcheurs` que l'appelant résout (le groupe, ou les membres
 *  debout d'une compagnie), sur la base de sa route (`MapRoute.etapes`) et le profil de voyage de sa région
 *  (`profilDeVoyageDeLaRoute`), lu au départ ; `undefined` sur une route sans Étape (`routeSansEtape`). EDOC 050 l.5,
 *  EDOC 050 l.7 ; MyEdO/game#7014 ; MyEdO/game#7525. `aPied` : la vitesse à pied de ces marcheurs, que l'appelant tient déjà ;
 *  `marche` : celle du véhicule ou du bateau possédé qu'ils mènent (`tractionDe`, `mouvementDuBateau`) ; `bateau` : ce bateau. */
export function etapesDuTrajet(s: Pick<Jeu, 'worldMap' | 'possessions'> & { catalogue: Catalogue }, trajet: Pick<NonNullable<Jeu['travelPlan']>, 'routeId' | 'km' | 'mode'>, marcheurs: Combatant[], aPied?: number, marche?: number, bateau?: BateauPossede): number | undefined {
  if (routeSansEtape(s.worldMap, trajet.routeId)) return undefined;
  const route = s.worldMap?.routes.find((r) => r.id === trajet.routeId);
  const profil = profilDeVoyageDeLaRoute(s.worldMap, trajet.routeId, s.catalogue);
  return stageCount({ km: trajet.km, etapes: route?.etapes }, groupeEnRoute(marcheurs, s.possessions, trajet.mode, s.catalogue, aPied, marche, bateau), profil, s.catalogue);
}

/** Le suffixe des ids des étapes de l'Étape de rang `index` : deux Étapes ouvertes le même jour partagent une séquence
 *  (`assertIdsUniques`), la première du trajet garde les ids nus. */
export const suffixeDEtape = (index: number | undefined): string => (index ? `-etape-${index + 1}` : '');
