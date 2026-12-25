/**
 * L'ATTELAGE : les bêtes qui tirent un véhicule possédé (`Possession.atteleeA`) ou loué (`TravelPlan.attelage`), ce qu'elles
 * portent et tirent, et le véhicule que le groupe mène sur la route. Lu par le trajet, la course, la conduite en combat et
 * les écrans. EDOC 07 l.140-146, l.229-249 ; SWC 05 l.11-13, l.161 ; #6875 ; #7491
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { isOutOfAction } from '../engine/conditions';
import { estVoieTerrestre } from '../engine/coque';
import { totalEncumbrance } from '../engine/items';
import type { RaisonDuRefus } from '../engine/journal';
import {
  attelageCharge,
  mountProfileById,
  mouvementDeLAttelage,
  profilDeRoute,
  vitesseDeLAttelage,
  type Allure,
  type BeteDeTrait,
} from '../engine/mountTravel';
import { possessionLabel, possessionLoadEnc, possessionRideable, type Possession } from '../engine/possession';
import { vehicleTravel, type TravelMode } from '../engine/travel';
import type { Combatant } from '../engine/types';
import { vehicleCombatant, type CombatantEnVoie } from '../engine/vehicle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { partyLandPossessions } from './carriers';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { laBeteEnJeu, possessionEnJeu } from './monde/combatants';
import { spawnEnemy } from './monde/spawn';
import { vehiculeHorsDUsage } from './problemeDeVehicule';
import { sourceSansDe } from './rollSeam';
import type { MapRoute } from './worldMap';

export type BetePossedee = Possession & { nature: 'bete' };
export type VehiculePossede = Possession & { nature: 'vehicule' };
type EtatDuConvoi = Pick<Jeu, 'party' | 'possessions' | 'battle'> & Partial<CatalogueDeLaPartie>;

/** Les propulsions de la fiche `vehicleId` qui la meuvent sur la route ; aucune hors d'elle. EDOC 07 l.231-249 ; DPG 28 l.29-33 */
const propulsionsDeRoute = (vehicleId: string, cat: Catalogue) => {
  const fiche = entreeDe('vehicles', vehicleId, cat);
  return fiche?.voies.some((v) => estVoieTerrestre(v.voie.id, cat)) ? fiche.propulsions ?? [] : [];
};

/** Combien de bêtes tirent la fiche `vehicleId` sur la route ; `undefined` pour un véhicule sans attelage. EDOC 07 l.233-243 */
export const betesDemandees = (vehicleId: string, cat: Catalogue): { min: number; max: number } | undefined =>
  propulsionsDeRoute(vehicleId, cat).flatMap((p) => ('betes' in p ? [p.betes] : []))[0];

/** Les bêtes attelées au véhicule `uid`, avec le groupe comme lui. SWC 05 l.161 */
export const betesAttelees = (s: Pick<Jeu, 'party' | 'possessions'>, uid: string): BetePossedee[] =>
  partyLandPossessions(s).filter((p): p is BetePossedee => p.nature === 'bete' && p.atteleeA === uid);

/** Les véhicules possédés avec le groupe qui roulent sur la route, attelés ou à moteur. */
export const vehiculesDeRoute = (s: Pick<Jeu, 'party' | 'possessions'>, cat: Catalogue): VehiculePossede[] =>
  partyLandPossessions(s).filter((p): p is VehiculePossede => p.nature === 'vehicule' && propulsionsDeRoute(p.vehicleId, cat).length > 0);

/** Les `betes` à l'attelage du véhicule `coque`, chacune sous ce qu'elle porte et sa part de ce qu'il pèse avec ses `gens`. SWC 05 l.11-13 */
export function chargerLAttelage(possessions: Possession[], coque: { id: string; vehicleId: string }, betes: readonly Combatant[], gens: readonly Combatant[], cat: Catalogue): BeteDeTrait[] {
  const fiche = garanti(entreeDe('vehicles', coque.vehicleId, cat), coque.vehicleId, 'véhicule attelé');
  const vehicule = possessionEnJeu({ possessions }, coque.id);
  return attelageCharge(betes.map((bete) => {
    const p = possessionEnJeu({ possessions }, bete.id);
    return {
      bete, profile: profilDeRoute(bete, cat), portee: p ? possessionLoadEnc(p, possessions, cat) : totalEncumbrance(bete, cat),
      ...(p?.nature === 'bete' && p.mountInjury ? { sequelle: p.mountInjury } : {}),
    };
  }), { enc: fiche.enc ?? 0, chargement: vehicule ? possessionLoadEnc(vehicule, possessions, cat) : 0, gens, part: fiche.traction?.part ?? 0 }, cat);
}

const aBord = (s: Pick<Jeu, 'party'>): Combatant[] => s.party.filter((h) => !h.dead && !h.outOfRencontre);

/** Ce qui meut un véhicule sur la route : son `attelage`, vide sans bêtes, et le Mouvement de sa `marche`. */
export interface Traction { attelage: BeteDeTrait[]; marche: number }

/** Ce qui meut le véhicule possédé `p` : ses bêtes en état sous leur charge, sinon son moteur. EDOC 07 l.140 ; DPG 28 l.29-33 */
export function tractionDe(s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue = catalogueDu(s)): Traction {
  const attelage = betesDemandees(p.vehicleId, cat) ? chargerLAttelage(s.possessions, { id: p.uid, vehicleId: p.vehicleId }, betesAttelees(s, p.uid).map((b) => laBeteEnJeu(s, b)), aBord(s), cat) : [];
  if (attelage.length) return { attelage, marche: mouvementDeLAttelage(attelage, cat) };
  return { attelage, marche: propulsionsDeRoute(p.vehicleId, cat).flatMap((x) => ('m' in x ? [x.m] : []))[0] ?? 0 };
}

/** La coque du trajet du véhicule possédé `p`, à ses Blessures. */
export function coqueDuVehicule(p: VehiculePossede, cat: Catalogue): CombatantEnVoie | undefined {
  const fiche = entreeDe('vehicles', p.vehicleId, cat);
  const coque = fiche && vehicleCombatant(fiche, p.uid, undefined, cat);
  return coque && { ...coque, label: possessionLabel(p, cat), ...(p.wounds ? { wounds: { ...coque.wounds, current: p.wounds.current } } : {}) };
}

/** Pourquoi le véhicule possédé `p` ne prend pas la route : hors d'usage, sous son attelage ou son équipage minimum, une bête
 *  hors d'état, ou trop chargé ; `null` : il roule. SWC 05 l.161 ; EDOC 07 l.159, l.268 ; DPG 28 l.29-33 */
export function refusDeRouler(s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue = catalogueDu(s)): RaisonDuRefus | null {
  if (vehiculeHorsDUsage(coqueDuVehicule(p, cat), cat)) return { motif: 'vehiculeHorsDUsage' };
  const demandees = betesDemandees(p.vehicleId, cat);
  if (demandees) {
    const betes = betesAttelees(s, p.uid);
    const inapte = betes.find((b) => !possessionRideable(b, cat) || isOutOfAction(laBeteEnJeu(s, b), cat));
    if (inapte) return { motif: 'beteHorsDEtat', bete: dataLabel(possessionLabel(inapte, cat)) };
    if (betes.length < demandees.min) return { motif: 'attelageSousLeMinimum', vehicule: dataLabel(possessionLabel(p, cat)), n: betes.length, minimum: demandees.min };
    return tractionDe(s, p, cat).marche > 0 ? null : { motif: 'attelageTropCharge', vehicule: dataLabel(possessionLabel(p, cat)) };
  }
  const minimum = propulsionsDeRoute(p.vehicleId, cat).flatMap((x) => ('crew' in x ? [x.crew] : []))[0] ?? 0;
  const n = aBord(s).filter((h) => !isOutOfAction(h, cat)).length;
  return n < minimum ? { motif: 'equipageSousLeMinimum', n, minimum } : null;
}

/** Le véhicule possédé que le groupe mènerait en `mode` sur `route` : le premier de ce modèle qui roule (`refusDeRouler`), sur
 *  toute route ouverte à pied ; sans un qui roule, le premier, sauf là où la route vend ce passage. */
export function vehiculeSurLaRoute(s: EtatDuConvoi, route: Pick<MapRoute, 'modes'>, mode: TravelMode, cat: Catalogue = catalogueDu(s)): VehiculePossede | undefined {
  if (!route.modes.includes('pied')) return undefined;
  const siens = vehiculesDeRoute(s, cat).filter((p) => p.vehicleId === mode);
  return siens.find((p) => refusDeRouler(s, p, cat) === null) ?? (route.modes.includes(mode) ? undefined : siens[0]);
}

/** Le véhicule possédé qui fait le trajet en cours ; `undefined` à pied, en selle, ou pour un passage payé. */
export function vehiculeDuGroupeEnRoute(s: Pick<Jeu, 'travelPlan' | 'possessions'>): VehiculePossede | undefined {
  const { travelPlan: plan } = s;
  const p = plan?.vehicle && plan.mode !== 'pied' ? possessionEnJeu(s, plan.vehicle.id) : undefined;
  return p?.nature === 'vehicule' ? p : undefined;
}

/** L'attelage du trajet en cours : celui du véhicule possédé, sous sa charge, ou celui du passage payé. */
export function attelageDuTrajet(s: EtatDuConvoi & Pick<Jeu, 'travelPlan'>, cat: Catalogue = catalogueDu(s)): BeteDeTrait[] {
  const possede = vehiculeDuGroupeEnRoute(s);
  if (possede) return tractionDe(s, possede, cat).attelage;
  return attelageLoue(s.travelPlan?.attelage ?? [], cat);
}

/** Les bêtes d'un passage payé, sans charge que la règle leur compte. LDB 51 l.178-189 */
export const attelageLoue = (betes: readonly Combatant[], cat: Catalogue): BeteDeTrait[] => betes.map((bete) => ({ bete, profile: profilDeRoute(bete, cat) }));

/** L'attelage qui naît d'un passage payé en `mode`, au transporteur : une bête du catalogue par bête de sa facette `travel`. EDOC 07 l.233 */
export function naitreLAttelageLoue(mode: TravelMode, cat: Catalogue): Combatant[] {
  const trait = vehicleTravel(mode, cat)?.draft;
  if (!trait) return [];
  const ref = garanti(mountProfileById(trait.montureId, cat)?.creatureIds[0], trait.montureId, 'bête de trait');
  return Array.from({ length: trait.count }, (_, i) => {
    const bete = spawnEnemy({ ref }, `attelage-${i + 1}`, undefined, sourceSansDe, undefined, cat);
    return { ...bete, kind: 'heros' as const, label: trait.count > 1 ? t('attelage.beteNumerotee', { bete: dataLabel(bete.label), n: i + 1 }) : bete.label };
  });
}

/** La vitesse (km/h) de la `traction` à l'`allure` choisie ; sans allure, ou sans bête, celle de sa marche. LDB 51 l.193 ; EDOC 07 l.140 */
export const vitesseEnRoute = (traction: Traction, allure: Allure | undefined, cat: Catalogue): number =>
  (allure && traction.attelage.length ? vitesseDeLAttelage(traction.attelage, allure, cat) : traction.marche);
