import { chargeDuNavireDeCampagne } from '../carriers';
import { propulsionEnJeu, type EtatDuVent, effectifDuNavire } from '../conseilDeBord';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { premiereVoie, procedureDeLaVoie, profilNavalDe } from '../../engine/coque';
import { estUnAeronef } from '../../engine/airNavigation';
import { refusDesReparations } from '../reparationEnRoute';
import { navigationMaritime } from '../../engine/seaNavigation';
import { cargoOverload } from '../../engine/seaVoyage';
import { navalMoveMod, navalTraitsDe, contenanceDuNavire } from '../../engine/navalTraits';
import { mApresAvarie, propulsionAvarieeDuNavire, obeitALaBarre } from '../../engine/shipCritical';
import type { Combatant } from '../../engine/types';
import type { Get } from '../flowTypes';
import type { CorpsDuNavire } from '../../engine/corpsDuNavire';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { NavireEnRoute } from './coque';
import { voyageShip } from './coque';

/** M de CROISIÈRE du navire sur la voie `voie` (sans elle, la première du navire) : M de sa propulsion + `navalMoveMod` de
 *  ses Traits et Améliorations, après avarie. Socle du M du jour (`effectiveSeaM`), de la traversée rapide, des jours
 *  restants et de l'estimation de la carte du monde (#3059). MDG 54 l.71-76, MDG 56 l.97 ; MDG 60 l.7-9, MDG 70 l.58-66, l.97-102. PUR. */
export function mDeCroisiere({ vehicleId, upgrades, criticals, conditions = [] }: NavireEnRoute, voie?: string, cat: Catalogue = catalogueDuProcessus()): number {
  const { m, avarie } = garanti(propulsionAvarieeDuNavire(vehicleId, upgrades, voie ?? premiereVoie(vehicleId, cat), { critEntriesSuffered: criticals, conditions }, undefined, cat), vehicleId, 'propulsion du navire');
  return mApresAvarie(m + navalMoveMod(navalTraitsDe(vehicleId, upgrades, criticals, cat), cat), avarie);
}

/** Le navire `ship` vogue-t-il de nuit : ses installations (`mer-voguer-de-nuit`), et assez de bras pour relayer son minimum requis
 *  (`bordeesDeNuit`), au plus sa Caractéristique Équipage. MDG 54 l.21, l.41-43 ; MDG 78 l.75 */
export function vogueDeNuit(get: Get, ship: Combatant): boolean {
  const { catalogue } = get();
  if (!regle('mer-voguer-de-nuit', catalogue)) return false;
  const { minimum, presents } = effectifDuNavire(get, ship, []);
  return presents >= Math.min(minimum * navigationMaritime(catalogue).longsVoyages.bordeesDeNuit, profilNavalDe(ship, catalogue)?.crew ?? minimum);
}

/** Refus d'appareiller du navire sous sa `charge`, sur la voie `voie` (`null` : en état) : aucun Mouvement de croisière (MDG 78 l.56-69), barre brisée (MDG 70 l.74), ou
 *  cale chargée au-delà du plafond dur (MDG 54 l.71-76). Source unique du départ en mer (`buildSeaPlan`)
 *  et de l'écran de la carte du monde (#3059). PUR. */
export function refusDAppareiller(navire: NavireEnRoute, charge: number, voie?: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (mDeCroisiere(navire, voie, cat) <= 0) return { motif: 'immobile' };
  if (!obeitALaBarre({ conditions: navire.conditions ?? [] }, cat)) return { motif: 'virageSansBarre' };
  const cale = cargoOverload(charge, contenanceDuNavire(navire.vehicleId, navire.upgrades, cat), procedureDeLaVoie(voie ?? premiereVoie(navire.vehicleId, cat), cat), cat);
  return cale.canSail ? null : { motif: 'caleSurchargee', pct: cale.ratioPct };
}

/** Blessures de coque d'un navire de campagne : maximum, courantes, à restaurer. SOURCE UNIQUE du devis de
 *  chantier et des réparations. PUR. */
export function blessuresDeCoqueARestaurer(vessel: Pick<CorpsDuNavire, 'wounds' | 'vehicleId'>, cat: Catalogue = catalogueDuProcessus()): { max: number; current: number; missing: number } {
  const max = vessel.wounds?.max ?? entreeDe('vehicles', vessel.vehicleId, cat)?.hull?.char.B ?? 0;
  const current = vessel.wounds?.current ?? max;
  return { max, current, missing: max - current };
}

/** Refus d'un départ en mer sur la voie `voie` (`null` : le navire de campagne appareille) — les cas où `buildSeaPlan` rend
 *  `null`, une avarie dite par ce qui empêche de la réparer (`refusDesReparations`, MDG 70 l.41). Lu par `refusDeDepart` (`travelFlow`) et par l'estimation de la carte du monde (#3059). */
export function refusDuDepartEnMer(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, voie?: string): RaisonDuRefus | null {
  const ship = voyageShip(get, voie);
  const cat = catalogueDu(get());
  if (!ship || estUnAeronef(ship.vessel.vehicleId, cat)) return { motif: 'aucunNavireEnEtat' };
  const refus = refusDAppareiller(ship.vessel, chargeDuNavireDeCampagne(get(), cat), voie, cat);
  return refus?.motif === 'immobile' || refus?.motif === 'virageSansBarre' ? refusDesReparations(get())[0] ?? refus : refus;
}

/** Le nom de l'avarie qui immobilise la coque `hull`, aucune propulsion ne la mouvant ; `null` : elle avance.
 *  MDG 70 l.63-66, l.97-102 */
export const avarieImmobilisante = (get: () => Pick<Jeu, 'vessel'> & EtatDuVent, hull: Combatant): string | null =>
  propulsionEnJeu(get, hull).avarie.arret;
