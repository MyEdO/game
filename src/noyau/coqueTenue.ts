/**
 * LA COQUE QUE LE GROUPE RÉPARE hors du combat, et ce qui la garde : le navire de campagne, ou, son `uid` donné, un véhicule
 * possédé. Lu par la réparation en route (`reparationEnRoute.ts`) et au chantier (`voyageEnMer/reparationPermanente.ts`).
 * EDOC 047 l.42-46 ; EW 19 l.135-139 ; DPG 28 l.25 ; #7491
 */
import { catalogueDu } from '../engine/catalogueDu';
import type { Applique } from '../engine/faits';
import { poserLesEtatsDesCritiques } from '../engine/shipCritical';
import type { Combatant } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { coqueQuiRoule, type VehiculePossede } from './attelage';
import { partyLandPossessions } from './carriers';
import type { CampaignVessel, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { garderLaCoque } from './monde/coqueDeCampagne';
import { damageHull, healHull } from './monde/shipDamage';
import { appliquerAuNavire, navireVise } from './navireOps';
import { fixerLesCritiquesDeLaCoque, fixerLesCritiquesDuNavire, persistHullWounds } from './voyageEnMer/coque';

type EtatDeLaCoque = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'une coque garde d'une réparation à l'autre. */
export type PorteurDeCoque = Pick<CampaignVessel, 'uid' | 'vehicleId' | 'wounds' | 'conditions' | 'criticals' | 'upgrades' | 'blessuresRafistolees'>;

/** Le véhicule possédé `uid` est-il avec le groupe, à sa portée ? */
export const vehiculeAPortee = (s: Pick<Jeu, 'party' | 'possessions'>, uid: string): boolean => partyLandPossessions(s).some((p) => p.uid === uid && p.nature === 'vehicule');

/** La coque du navire de campagne, ou du véhicule possédé `uid`, et ce qui la garde ; `undefined` sans elle. PUR. */
export function coqueTenue(s: EtatDeLaCoque, uid?: string): { coque: Combatant; porteur: PorteurDeCoque; vehicule?: VehiculePossede } | undefined {
  if (uid === undefined || uid === s.vessel?.uid) {
    const coque = navireVise(s)?.coque;
    return coque && s.vessel ? { coque, porteur: s.vessel } : undefined;
  }
  const vehicule = s.possessions.find((p): p is VehiculePossede => p.uid === uid && p.nature === 'vehicule' && !p.destroyed);
  const tenue = vehicule && coqueQuiRoule(s, vehicule, catalogueDu(s));
  if (!vehicule || !tenue) return undefined;
  const coque = structuredClone(tenue);
  return { vehicule, coque, porteur: {
    uid, vehicleId: vehicule.vehicleId, wounds: coque.wounds, conditions: coque.conditions, criticals: coque.critEntriesSuffered, blessuresRafistolees: vehicule.blessuresRafistolees,
  } };
}

/** Écrit la coque `coque` du véhicule possédé, et ce que `garde` ajoute, au registre et au trajet qu'il fait. */
export function garderLeVehicule(get: Get, set: Set, coque: Combatant, garde: Pick<VehiculePossede, 'blessuresRafistolees'> = {}): void {
  const { travelPlan: plan, possessions, catalogue } = get();
  set({
    possessions: possessions.map((p) => (p.uid === coque.id && p.nature === 'vehicule' ? garderLaCoque({ ...p, ...garde }, coque, catalogue) : p)),
    ...(plan?.vehicle?.id === coque.id ? { travelPlan: { ...plan, vehicle: { ...plan.vehicle, ...coque } } } : {}),
  });
}

/** Écrit la coque `coque` à ce qui la garde : le véhicule possédé `vehicule`, sinon le navire de campagne, et le trajet qu'il fait. */
export function garderLaCoqueTenue(get: Get, set: Set, { coque, vehicule }: Pick<NonNullable<ReturnType<typeof coqueTenue>>, 'coque' | 'vehicule'>): void {
  if (vehicule) return garderLeVehicule(get, set, coque);
  persistHullWounds(get, set, coque);
}

/** Rend `amount` Blessures à la coque tenue, sous le libellé `label`. EDOC 047 l.44 */
export function soignerLaCoque(get: Get, set: Set, uid: string | undefined, amount: number, label: PlayerText): Applique {
  const tenue = garanti(coqueTenue(get(), uid), uid ?? 'navire', 'coque réparée');
  if (!tenue.vehicule) return appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount }] }, { idNeuf: get().forgerUnId, auteurId: null, label });
  const applique = healHull(tenue.coque, amount, { idNeuf: get().forgerUnId, label });
  garderLeVehicule(get, set, tenue.coque);
  return applique;
}

/** Le registre des Critiques de la coque tenue devient ce qu'en fait `suite`, ses Blessures rafistolées `blessuresRafistolees`. DPG 28 l.25 */
export function ecrireLeRegistre(
  get: Get, set: Set, uid: string | undefined, suite: (cles: readonly string[]) => string[], blessuresRafistolees: number | undefined,
): Applique {
  const { porteur, vehicule, coque } = garanti(coqueTenue(get(), uid), uid ?? 'navire', 'coque réparée');
  const criticals = suite(porteur.criticals ?? []);
  if (!vehicule) return fixerLesCritiquesDuNavire(get, set, { ...garanti(get().vessel, 'navire', 'navire réparé'), blessuresRafistolees }, criticals);
  const leves = fixerLesCritiquesDeLaCoque(get, set, coque, criticals);
  garderLeVehicule(get, set, coque, { blessuresRafistolees });
  return leves;
}

/** `perdues` Blessures rafistolées de la coque tenue sont de nouveau perdues, et ses Critiques `revenus` posent leurs États. DPG 28 l.25 */
export function perdreLeRafistolage(get: Get, set: Set, uid: string | undefined, perdues: number, revenus: readonly string[], label: PlayerText): Applique {
  const tenue = garanti(coqueTenue(get(), uid), uid ?? 'navire', 'coque rafistolée');
  const { coque } = tenue;
  const faits: Applique = damageHull(coque, Math.min(perdues, coque.wounds.current), { label, sansDeduction: true, idNeuf: get().forgerUnId });
  faits.push(...poserLesEtatsDesCritiques(coque, revenus, get().catalogue));
  garderLaCoqueTenue(get, set, tenue);
  return faits;
}
