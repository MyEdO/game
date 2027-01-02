/**
 * L'ATTELAGE : les bêtes qui tirent un véhicule possédé (`Possession.atteleeA`) ou loué (`TravelPlan.attelage`), ce qu'elles
 * portent et tirent, et le véhicule que le groupe mène sur la route. Lu par le trajet, la course, la conduite en combat et
 * les écrans. EDOC 043 l.5-11, EDOC 044 l.48-68 ; SWC 05 l.11-13, l.161 ; #6875 ; #7491
 */
import { fichePossedee, navalMoveMult } from '../engine/navalTraits';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { isOutOfAction } from '../engine/conditions';
import { estVoieTerrestre } from '../engine/coque';
import { totalEncumbrance } from '../engine/items/charge';
import type { RaisonDuRefus } from '../engine/journal';
import {
  attelageCharge,
  availableAllures,
  mouvementDeLAttelage,
  profilDeRoute,
  vitesseDeLAttelage,
  type Allure,
  type BeteDeTrait,
} from '../engine/mountTravel';
import { mountProfileById } from '../engine/profilsDeMonture';
import { etatAZeroTenu, reparationsDeLaCoque } from '../engine/shipBuild';
import { possessionCapacity, possessionLabel, possessionLoadEnc, possessionRideable, type Possession } from '../engine/possession';
import { hasSkillAdvance, peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { passiveMoveMod } from '../engine/trauma';
import { vehicleTravel, type TravelMode } from '../engine/travel';
import type { Combatant, Difficulty } from '../engine/types';
import { vehicleCombatant, type CombatantEnVoie } from '../engine/vehicle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { partyLandPossessions } from './carriers';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { laBeteEnJeu, possessionEnJeu } from './monde/combatants';
import { reprendreLaCoque } from './monde/coqueDeCampagne';
import { projeterLaBete, spawnEnemy } from './monde/spawn';
import { vehiculeHorsDUsage } from './problemeDeVehicule';
import { sourceSansDe } from './rollSeam';
import type { MapRoute } from './worldMap';

export type BetePossedee = Possession & { nature: 'bete' };
export type VehiculePossede = Possession & { nature: 'vehicule' };
type EtatDuConvoi = Pick<Jeu, 'party' | 'possessions' | 'battle'> & Partial<Pick<Jeu, 'travelPlan'> & CatalogueDeLaPartie>;

/** Les propulsions de la fiche `vehicleId` qui la meuvent sur la route ; aucune hors d'elle. EDOC 044 l.50-68 ; DPG 28 l.29-33 */
const propulsionsDeRoute = (vehicleId: string, cat: Catalogue) => {
  const fiche = entreeDe('vehicles', vehicleId, cat);
  return fiche?.voies.some((v) => estVoieTerrestre(v.voie.id, cat)) ? fiche.propulsions ?? [] : [];
};

/** Combien de bêtes tirent la fiche `vehicleId` sur la route ; `undefined` pour un véhicule sans attelage. EDOC 044 l.52-62 */
export const betesDemandees = (vehicleId: string, cat: Catalogue): { min: number; max: number } | undefined =>
  propulsionsDeRoute(vehicleId, cat).flatMap((p) => ('betes' in p ? [p.betes] : []))[0];

/** Ce qui remorque le véhicule possédé `p` : le Mode de sa table de coque, tant qu'il est une épave. EW 19 l.139 */
function remorquageDe(s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue) {
  const coque = coqueQuiRoule(s, p, cat);
  return coque && etatAZeroTenu(coque, cat) ? reparationsDeLaCoque(coque, cat)?.remorquage : undefined;
}

/** Combien de bêtes s'attellent au véhicule possédé `p` : pour le tirer, ou le remorquer. EDOC 044 l.52-62 ; EW 19 l.139 */
export const betesAdmises = (s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue): { min: number; max: number } | undefined =>
  betesDemandees(p.vehicleId, cat) ?? remorquageDe(s, p, cat);

/** Le véhicule possédé `p` reste-t-il sur place : il ne se conduit plus, et aucun attelage ne le remorque. EDOC 044 l.93, EDOC 047 l.34 ; EW 19 l.139 */
export function resteSurPlace(s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue): boolean {
  if (!vehiculeHorsDUsage(coqueQuiRoule(s, p, cat), cat)) return false;
  const remorquage = remorquageDe(s, p, cat);
  return !remorquage || betesAttelees(s, p.uid).length < remorquage.min || tractionDe(s, p, cat).marche <= 0;
}

/** Les bêtes attelées au véhicule `uid`, avec le groupe comme lui. SWC 05 l.161 */
export const betesAttelees = (s: Pick<Jeu, 'party' | 'possessions'>, uid: string): BetePossedee[] =>
  partyLandPossessions(s).filter((p): p is BetePossedee => p.nature === 'bete' && p.atteleeA === uid);

/** Les véhicules possédés avec le groupe qui roulent sur la route, attelés ou à moteur. */
export const vehiculesDeRoute = (s: Pick<Jeu, 'party' | 'possessions'>, cat: Catalogue): VehiculePossede[] =>
  partyLandPossessions(s).filter((p): p is VehiculePossede => p.nature === 'vehicule' && propulsionsDeRoute(p.vehicleId, cat).length > 0);

/** Les `betes` à l'attelage du véhicule `coque`, chacune sous ce qu'elle porte et sa part de ce qu'il pèse avec ses `gens`, celle de sa
 *  fiche ou `part`. SWC 05 l.11-13 */
export function chargerLAttelage(possessions: Possession[], coque: { id: string; vehicleId: string }, betes: readonly Combatant[], gens: readonly Combatant[], cat: Catalogue, part?: number): BeteDeTrait[] {
  const fiche = garanti(entreeDe('vehicles', coque.vehicleId, cat), coque.vehicleId, 'véhicule attelé');
  const vehicule = possessionEnJeu({ possessions }, coque.id);
  return attelageCharge(betes.map((bete) => {
    const p = possessionEnJeu({ possessions }, bete.id);
    return {
      bete, profile: profilDeRoute(bete, cat), portee: p ? possessionLoadEnc(p, possessions, cat) : totalEncumbrance(bete, cat),
      ...(p?.nature === 'bete' ? { possession: p } : {}),
    };
  }), { enc: fiche.enc ?? 0, chargement: vehicule ? possessionLoadEnc(vehicule, possessions, cat) : 0, gens, part: part ?? fiche.traction?.part ?? 0 }, cat);
}

const aBord = (s: Pick<Jeu, 'party'>): Combatant[] => s.party.filter((h) => !h.dead && !h.outOfRencontre);

/** La propulsion qui meut la fiche `vehicleId` sur la route ; `undefined` hors d'elle. EDOC 044 l.50-68 ; EW 16 l.35-39 */
export const propulsionDeRoute = (vehicleId: string, cat: Catalogue): EntreeDuDataset<'propulsions'> | undefined =>
  propulsionsDeRoute(vehicleId, cat).flatMap((p) => entreeDe('propulsions', p.propulsion.id, cat) ?? [])[0];

/** La machine que sert un machiniste, sur la route, dans la fiche `vehicleId` : sa propulsion ; `undefined` sans elle. EW 16 l.35-39 */
export function machineDeRoute(vehicleId: string, cat: Catalogue): (EntreeDuDataset<'propulsions'> & { machiniste: object }) | undefined {
  const propulsion = propulsionDeRoute(vehicleId, cat);
  return propulsion?.machiniste ? { ...propulsion, machiniste: propulsion.machiniste } : undefined;
}

/** Qui sert la `machine` et qui conduit, parmi le groupe : ses machinistes, qui ont des Augmentations dans sa Compétence, ses
 *  conducteurs, et s'il n'y a pour les deux qu'un même personnage (`seul`). EW 16 l.35-39 */
export function equipeDeLaMachine(s: Pick<Jeu, 'party'>, machine: NonNullable<ReturnType<typeof machineDeRoute>>, cat: Catalogue): { machinistes: Combatant[]; conducteurs: Combatant[]; seul: boolean } {
  const { skill: competence } = machine.machiniste;
  const machinistes = aBord(s).filter((h) => hasSkillAdvance(h, competence, cat) && peutTenter(h, { skill: competence }, cat));
  const conducteurs = aBord(s).filter((h) => peutTenter(h, { skill: machine.skill }, cat));
  return { machinistes, conducteurs, seul: !machinistes.some((m) => conducteurs.some((c) => c !== m)) };
}

/** Les rythmes forcés que l'équipe présente tient sur le véhicule `vehicleId`, et leur Test d'une heure ; aucun sans machiniste. EW 16 l.37-39 */
export function rythmesDeRoute(s: Pick<Jeu, 'party'>, vehicleId: string, cat: Catalogue): NonNullable<EntreeDuDataset<'propulsions'>['forcerLeRythme']> {
  const machine = machineDeRoute(vehicleId, cat);
  if (!machine) return [];
  const { machinistes, seul } = equipeDeLaMachine(s, machine, cat);
  return (machinistes.length && (seul ? machine.machiniste.seul : machine.forcerLeRythme)) || [];
}

/** Ce qui meut un véhicule sur la route : son `attelage`, vide sans bêtes, et le Mouvement de sa `marche`. */
export interface Traction { attelage: BeteDeTrait[]; marche: number }

/** Le véhicule possédé `p` tel qu'il roule : la coque du trajet en cours, sinon celle du registre. */
export const coqueQuiRoule = (s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue): CombatantEnVoie | undefined =>
  (s.travelPlan?.vehicle?.id === p.uid ? s.travelPlan.vehicle : coqueDuVehicule(p, cat));

/** Ce qui meut le véhicule possédé `p` : ses bêtes en état sous leur charge, sinon son moteur, sous les États de sa coque et poussé
 *  de `rythme`. EDOC 043 l.5 ; DPG 28 l.29-33 ; EW 16 l.35-37 ; EW 17 l.24, l.28 */
export function tractionDe(s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue = catalogueDu(s), rythme = 0): Traction {
  const remorquage = remorquageDe(s, p, cat);
  const attelage = betesAdmises(s, p, cat)
    ? chargerLAttelage(s.possessions, { id: p.uid, vehicleId: p.vehicleId }, betesAttelees(s, p.uid).map((b) => laBeteEnJeu(s, b)), remorquage ? [] : aBord(s), cat, remorquage?.part) : [];
  if (attelage.length) return { attelage, marche: mouvementDeLAttelage(attelage, cat) };
  const m = propulsionsDeRoute(p.vehicleId, cat).flatMap((x) => x.m ?? [])[0] ?? 0;
  const coque = coqueQuiRoule(s, p, cat);
  const { num, den } = navalMoveMult(coque, cat);
  return { attelage, marche: m && Math.max(0, ((m + rythme + (coque ? passiveMoveMod(coque, cat) : 0)) * num) / den) };
}

/** Une façon de mener un véhicule possédé : l'`allure` de son attelage ou le `rythme` forcé de sa machine, sa vitesse (km/h), et le
 *  Test que la machine demande au bout de chaque suite d'`heures`. */
export interface ConduiteDeRoute {
  allure?: Allure;
  rythme?: number;
  kmh: number;
  epreuve?: { competence: NonNullable<ReturnType<typeof machineDeRoute>>['skill']; difficulty: Difficulty; heures: number };
}

/** Les façons de mener le véhicule possédé `p`, la plus lente d'abord. EDOC 043 l.5-9 ; EW 16 l.35-39 */
export function conduitesDeRoute(s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue = catalogueDu(s)): ConduiteDeRoute[] {
  const traction = tractionDe(s, p, cat);
  const allures = regle('voyage-allures', cat) ? availableAllures(traction.attelage.map((b) => b.profile)) : [];
  if (allures.length) return allures.map((allure) => ({ allure, kmh: vitesseEnRoute(traction, allure, cat) }));
  const machine = machineDeRoute(p.vehicleId, cat);
  if (!machine) return [{ kmh: traction.marche }];
  const { skill: competence, difficulty } = machine.machiniste;
  return [
    { kmh: traction.marche, epreuve: { competence, difficulty, heures: garanti(machine.periodeDeTravail, machine.id, 'période de travail de la machine') } },
    ...rythmesDeRoute(s, p.vehicleId, cat).map((r) => ({ rythme: r.bonusM, kmh: tractionDe(s, p, cat, r.bonusM).marche, epreuve: { competence, difficulty: r.difficulty, heures: 1 } })),
  ];
}

/** La coque du trajet du véhicule possédé `p`, dans l'état où il la garde (`reprendreLaCoque`). */
export function coqueDuVehicule(p: VehiculePossede, cat: Catalogue): CombatantEnVoie | undefined {
  const fiche = fichePossedee(p, cat);
  const coque = fiche && vehicleCombatant(fiche, p.uid, undefined, cat);
  if (!coque) return undefined;
  if (p.upgrades) coque.upgrades = structuredClone(p.upgrades);
  reprendreLaCoque(coque, p, cat);
  return { ...coque, label: possessionLabel(p, cat) };
}

/** Le véhicule du trajet tel qu'il entre en rencontre, à la case du premier de `heros` qui y tient une station, eux tous à bord, et ses
 *  `betes` à son attelage, chacune sous l'uid de sa possession ; `undefined` quand nul n'y tient de station. EW 17 ; SWC 05 l.161 ; #7491 */
export function vehiculeEnRencontre(s: Pick<Jeu, 'travelPlan' | 'possessions' | 'party'>, heros: readonly Combatant[], cat: Catalogue): { coque: Combatant; betes: Combatant[] } | undefined {
  const possede = vehiculeDuGroupeEnRoute(s);
  const stations = possede && fichePossedee(possede, cat)?.stations;
  const aBordDeLui = heros.filter((h) => stations?.some((x) => x.station.id === h.station));
  const coque = possede && aBordDeLui.length ? coqueDuVehicule(possede, cat) : undefined;
  if (!possede || !coque) return undefined;
  const { pos } = aBordDeLui[0], station = propulsionDeRoute(possede.vehicleId, cat)?.station?.id;
  const betes = station ? betesAttelees(s, possede.uid).map((p): Combatant => ({ ...projeterLaBete(p, pos && { ...pos }, cat), station })) : [];
  return { coque: { ...coque, camp: 'groupe', pos: pos && { ...pos }, crewIds: [...aBordDeLui, ...betes].map((c) => c.id) }, betes };
}

/** Pourquoi le véhicule possédé `p` ne prend pas la route : hors d'usage, sous son attelage ou son équipage minimum, une bête
 *  hors d'état, trop chargé, ou sans personne à sa machine ou à sa conduite ; `null` : il roule. SWC 05 l.161 ; EDOC 043 l.24, EDOC 044 l.87 ;
 *  DPG 28 l.29-33 ; EW 16 l.17, l.35 */
export function refusDeRouler(s: EtatDuConvoi, p: VehiculePossede, cat: Catalogue = catalogueDu(s)): RaisonDuRefus | null {
  if (vehiculeHorsDUsage(coqueQuiRoule(s, p, cat), cat)) return { motif: 'vehiculeHorsDUsage' };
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
  if (n < minimum) return { motif: 'equipageSousLeMinimum', n, minimum };
  const capacite = possessionCapacity(p, cat);
  if (capacite !== undefined && possessionLoadEnc(p, s.possessions, cat) > capacite) return { motif: 'vehiculeTropCharge', vehicule: dataLabel(possessionLabel(p, cat)) };
  const machine = machineDeRoute(p.vehicleId, cat);
  if (!machine) return null;
  const { machinistes, conducteurs } = equipeDeLaMachine(s, machine, cat);
  if (!machinistes.length) return refusPersonneNePeutTenter({ skill: machine.machiniste.skill });
  if (!conducteurs.length) return refusPersonneNePeutTenter({ skill: machine.skill });
  return tractionDe(s, p, cat).marche > 0 ? null : { motif: 'vehiculeHorsDUsage' };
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

/** Le véhicule que le groupe a quitté en route, dès qu'il roule de nouveau. EDOC 044 l.93, EDOC 047 l.34, l.46 */
export function vehiculeDeNouveauEnRoute(s: EtatDuConvoi & Pick<Jeu, 'travelPlan'>, cat: Catalogue = catalogueDu(s)): VehiculePossede | undefined {
  const { travelPlan: plan } = s;
  return plan?.vehicle && plan.mode === 'pied' ? vehiculesDeRoute(s, cat).find((p) => p.uid === plan.vehicle?.id && refusDeRouler(s, p, cat) === null) : undefined;
}

/** L'attelage du trajet en cours : celui du véhicule possédé, sous sa charge, ou celui du passage payé. */
export function attelageDuTrajet(s: EtatDuConvoi & Pick<Jeu, 'travelPlan'>, cat: Catalogue = catalogueDu(s)): BeteDeTrait[] {
  const possede = vehiculeDuGroupeEnRoute(s);
  if (possede) return tractionDe(s, possede, cat).attelage;
  return attelageLoue(s.travelPlan?.attelage ?? [], cat);
}

/** Les bêtes d'un passage payé, sans charge que la règle leur compte. LDB 51 l.178-189 */
export const attelageLoue = (betes: readonly Combatant[], cat: Catalogue): BeteDeTrait[] => betes.map((bete) => ({ bete, profile: profilDeRoute(bete, cat) }));

/** L'attelage qui naît d'un passage payé en `mode`, au transporteur : une bête du catalogue par bête de sa facette `travel`. EDOC 044 l.52 */
export function naitreLAttelageLoue(mode: TravelMode, cat: Catalogue): Combatant[] {
  const trait = vehicleTravel(mode, cat)?.draft;
  if (!trait) return [];
  const ref = garanti(mountProfileById(trait.montureId, cat)?.creatureIds[0], trait.montureId, 'bête de trait');
  return Array.from({ length: trait.count }, (_, i) => {
    const bete = spawnEnemy({ ref }, `attelage-${i + 1}`, undefined, sourceSansDe, undefined, cat);
    return { ...bete, camp: 'groupe' as const, label: trait.count > 1 ? t('attelage.beteNumerotee', { bete: dataLabel(bete.label), n: i + 1 }) : bete.label };
  });
}

/** La vitesse (km/h) de la `traction` à l'`allure` choisie ; sans allure, ou sans bête, celle de sa marche. LDB 51 l.193 ; EDOC 043 l.5 */
export const vitesseEnRoute = (traction: Traction, allure: Allure | undefined, cat: Catalogue): number =>
  (allure && traction.attelage.length ? vitesseDeLAttelage(traction.attelage, allure, cat) : traction.marche);
