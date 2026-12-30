/**
 * Dérivation ÉQUIPAGE → RÔLES pour un Test d'équipage (MDG 14) — couche STATE (lit l'équipage du navire + son
 * Moral de campagne). PUR (sauf `shipMoraleScore` qui lit le store). La pièce manquante : personne ne construisait le
 * `CrewAssignment[]` que la manœuvre attend. Partagé par TOUS les Tests d'équipage (manœuvre,
 * batterie, perception…) — un seul endroit assigne les marins aux postes.
 */
import { cielAlentour, tempsSubiPar } from './meteoDuLieu';
import {
  entreeDeGeste,
  entreeDeRefus,
  entreeDeSansObjet,
  entreeDeCompte,
  type EntreeDuJournal,
  type RaisonDuRefus,
  type SourceDuFait,
} from '../engine/journal';
import { accorderLaStation } from './stationABord';
import { journaliser } from './combatLog';
import type { Combatant } from '../engine/types';
import { navigationMaritime } from '../engine/seaNavigation';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import {
  crewRoleValue,
  competencesDuRole,
  estCompetenceDePropulsion,
  undercrewPenalty,
  weeklyCrewWageBrass,
  ajouterAuRoster,
  payChoiceCostBrass,
  payChoices,
  isPayChoice,
  isFreePayChoice,
  freePayChoiceId,
  recommendedPayChoiceId,
  facteursDeLEncadrement,
  facteursDuConstat,
  jaugeDuMoral,
  scoreDuMoral,
  maladieFaitRage,
  type ConstatDuBord,
  type CrewAssignment,
  type CrewHireATerme,
  type UndercrewPenalty,
} from '../engine/crewMorale';
import { fromBrass } from '../engine/money';
import { payerLesGages, porteursDeLaCotisation, refusDesPorteurs, refusDuMontant } from './bourseFlow';
import { navireVise } from './navireOps';
import { tonDuFait } from './recapLine';
import { cadenceAutoCombat } from '../engine/cadence';
import type {
  DiceSpec,
  SourceDeDes,
} from '../engine/dice';
import type { PorteurDeFiche } from '../engine/statblock';
import {
  REGISTRES_DU_BORD,
  type BattleState,
  type CampaignVessel,
  type Compagnie,
  type EtatDeJeu,
  type EtatObserve,
  type Jeu,
  type PosteDInscrit,
  type PosteDuBord,
  type RegistreDuBord,
} from './etat';
import { perdreUnHomme } from './garde';
import { avecLeBlesse, nombreDHommes, POSTES_DU_LIEU, troupesDe } from '../engine/effectifs';
import type { NightEntry } from './restFlow';
import type { PendingBase } from './fluxDeJet/contrat';
import { applyOps } from '../engine/ops';
import type { PairedSense } from '../engine/ops/contexte';
import type { PassiveMod } from '../engine/ops/passifs';
import { dataLabel } from '../data/schemas/dataLabel';
import { SHIP_SIZE_ORDER, estNavire, hullShipSize, voieEnVigueur, profilNavalDe } from '../engine/coque';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { espacesDEquipageOccupes, postesRecrutables, type CarrierStateSlice } from './carriers';
import { exposedCrew, occupantsExposes, propulsionAvarieeDuNavire, remorqueDuBord, tireLaCoque, type PropulsionEnVigueur } from '../engine/shipCritical';
import { propulsionsDuNavire, type PropulsionDuNavire } from '../engine/shipBuild';
import { autonomieDeLaCale, estUnAeronef } from '../engine/airNavigation';
import { windAspect, windEffect, windForces, type WindAspect, type WindDirection, type WindEffectCell } from '../engine/seaWeather';
import { brasDeLEquipage, knownShanties } from '../engine/combatFeatures/dispatch';
import { peutTenter, type SujetContextualise } from '../engine/skills';
import { augmenterLaCompetence } from '../engine/character';
import { maxBy } from '../engine/pick';
import { MINUTES_PER_DAY } from '../engine/clock';
import {
  echeancesDeLaJauge,
  etatDeLaJauge,
  facteurDeLaJauge,
  noterLeFacteur,
  passifsDesJauges,
  passifsDesRoles,
  recalculer,
  reglerLesJauges,
  varier,
  type Jauge,
  type RecalculDeJauge,
  jaugesDuPorteur,
} from '../engine/jauges';
import { desDuRecalcul, ouvrirLeRecalculDuNavire, type DeDuRecalcul } from './jaugesALaPorte';
import { faitDuDeplacement, faitsDuRecalcul } from '../engine/faitsDeJauge';
import { drDuTypeDeTest, hullNavalTraits, navalPassiveOps, navalTestTypeDR, shipHasNavalTrait } from '../engine/navalTraits';
import { catalogueDu } from '../engine/catalogueDu';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { applyRecoveryDay } from '../engine/rest';
import { finDEffet, removeActiveEffects, isOutOfAction, sortirDeLaRencontre } from '../engine/conditions';
import { t } from '../i18n';
import type { Get, Set as SetFn } from './flowTypes';
import type { CorpsDesChoix } from './choixDesFenetres';
import { actorIn, betesALEntretien, betesEntretenues, equipageApte, ecrireActeur, ecrireLePorteur, inBattleId } from './monde/combatants';
import { touchActors } from './combatOrParty';
import { changerLaCompagnie, compagnieParId, navireAmarreAilleurs, reserveSoumiseALEntretien } from './compagnies';
import { garanti } from '../lib/garanti';
import type { SeaVoyageState } from './voyageEnMer/etat';
import type { Dir8 } from '../geometry/dir8';
import { capEnCombat, provenanceDesNavires } from './planDeNavire';
import { choisirLaMunition } from '../engine/items/munitions';
import type { CatalogueDeLaPartie, FabriqueDuNoyau, JeuDuNoyau } from './machinerieDuNoyau';
import type { Scene } from './monde/scene';
import { pnjSansCase, spawnEnemy } from './monde/spawn';
import { dechargerApresUsage, posteDeLaBataille, poserLAltitude } from './monde/shipPostes';
import { freeTilesNear, inscrireEnBataille } from './summonFlow';
import { faireEntrerLaReserve } from './entreeDesHeros';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import { avecLesDus } from './maladiesALaPorte';
import { applyContraction, type PorteurDeMaladies } from '../engine/disease';
import { expositionSansObjet } from '../engine/expositionDeMaladie';
import { ligneDeContraction } from './contraction';
import { inscritAuRole, WORLD_STEP_OWNER, type BatchParticipant, type CascadeStep } from './pendings/cascade';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import {
  entreeDeFait,
  faitDEquipage,
  faitDeGages,
  type Applique,
  type RaisonDEquipage,
  entreeEnPresence,
} from '../engine/faits';
import { nomDe } from '../engine/nom';
import { sourceDeLaGraine, sourceSansDe, type BandPorteur } from './rollSeam';

/** Marqueur « au repos » : valeur de `shipRole` qui dit « ce marin ne tient AUCUN rôle ». Épinglée comme un
 *  poste (ligne « Repos » du roster, `noyau/poste.reposAsPoste`), elle est respectée telle quelle par
 *  `shipDefaultRoles` — donc exclue de tout Test d'équipage. */
export const BENCHED = 'repos';

/** Un marin est-il FORMÉ pour un rôle à bord (`competencesDuRole`) : il porte une de ses Compétences ET
 *  peut en tenter le Test (`peutTenter`) — LDB 09 l.30. PUR. */
function trainedForRole(c: Combatant, roleId: string, navigation: RefDesignee, cat: Catalogue): boolean {
  const role = entreeDe('crewRoles', roleId, cat);
  return !!role && competencesDuRole(role, navigation, cat).some((s) =>
    (c.skills ?? []).some((k) => refCouvre(s, k)) && peutTenter(c, { skill: s }, cat));
}

/**
 * Assignation par DÉFAUT de l'équipage aux rôles d'un Test (MDG 14) — GLOBALE (pas marin par marin), pour que le
 * défaut soit BON : on remplit d'abord le rôle ESSENTIEL puis les autres rôles SPÉCIFIQUES avec le MEILLEUR marin
 * FORMÉ encore libre (un titulaire par poste → on ÉTALE l'équipage au lieu d'entasser 2 PJ sur le même) ; le reste
 * tombe **Mousse** (rôle par défaut, l.15) s'il sait Voile/Ramer. Les rôles ÉPINGLÉS (`shipRole`) sont respectés —
 * et un poste épinglé PEUT avoir plusieurs titulaires (l.9). Seul l'équipage APTE (`equipageApte`) tient un rôle, à 0
 * Blessure compris (LDB 18 l.15). Renvoie `crewId → roleId`. PUR. */
export function shipDefaultRoles(crew: Combatant[], testTypeId: string, navigation: RefDesignee, cat: Catalogue = catalogueDuProcessus()): Map<string, string> {
  const out = new Map<string, string>();
  const testType = entreeDe('crewTestTypes', testTypeId, cat);
  if (!testType) return out;
  const apte = equipageApte(crew);
  const free = new Set<string>();
  for (const c of apte) { if (c.shipRole) out.set(c.id, c.shipRole); else free.add(c.id); } // épinglés respectés (dont 'repos')
  const parDefaut = roleParDefaut(cat)?.id;
  // Rôles SPÉCIFIQUES (hors rôle par défaut), ESSENTIEL d'abord : UN titulaire chacun = le meilleur marin FORMÉ encore libre.
  const specific = testType.roles.filter((r) => r !== parDefaut)
    .sort((a, b) => (a === testType.essential.id ? -1 : b === testType.essential.id ? 1 : 0));
  for (const roleId of specific) {
    if ([...out.values()].includes(roleId)) continue; // déjà tenu (épinglé)
    const role = entreeDe('crewRoles', roleId, cat)!;
    // Meilleur marin FORMÉ encore libre, au premier maximum de `crewRoleValue` dans l'ordre d'`apte`.
    const candidates = apte.filter((c) => free.has(c.id) && trainedForRole(c, roleId, navigation, cat));
    const winner = maxBy(candidates, (c) => crewRoleValue(c, role, navigation, undefined, cat).value ?? -Infinity)?.item;
    if (winner) { out.set(winner.id, roleId); free.delete(winner.id); }
  }
  // Le reste → rôle par défaut (MDG 14 l.15) s'il en a la formation.
  if (parDefaut && testType.roles.some((r) => r === parDefaut)) for (const id of free) {
    const c = apte.find((x) => x.id === id)!;
    if (peutTenter(c, undefined, cat) && trainedForRole(c, parDefaut, navigation, cat)) out.set(id, parDefaut);
  }
  return out;
}

/** Rôle d'équipage à Compétence de propulsion (`crew-roles.json` ; MDG 14 l.24-32, l.69). PUR. */
function roleDePropulsion(roleId: string | undefined, cat: Catalogue): boolean {
  const role = entreeDe('crewRoles', roleId, cat);
  return !!role?.skills.some((s) => estCompetenceDePropulsion(s, cat));
}

/** Membres d'équipage IMPLIQUÉS dans le maniement des voiles ou des avirons (MDG 13 l.111) : les aptes
 *  dont le poste de Progression (`shipDefaultRoles`) est un rôle de propulsion, plus les `manieurs` du
 *  jour (MDG 13 l.22-24, l.111). PUR. */
export function equipageImplique(party: readonly Combatant[], manieurs: readonly string[], navigation: RefDesignee, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const apte = equipageApte(party);
  const postes = shipDefaultRoles(apte, 'progression', navigation, cat);
  return apte.filter((c) => manieurs.includes(c.id) || roleDePropulsion(postes.get(c.id), cat));
}

/** L'effet du vent du jour sur la coque `hull` du trajet au cap `heading`, à son gréement. MDG 13 l.261-285 ; MDG 12 l.248-266 ;
 *  MSRC 12 l.137. PUR. */
export function effetDuVentDuJour(hull: Combatant, { heading, weather, windFrom }: Required<Pick<SeaVoyageState, 'heading' | 'windFrom' | 'weather'>>, cat: Catalogue): WindEffectCell {
  return effetDuVentSur(hull, weather.vent, windAspect(heading, windFrom), cat);
}

/** L'effet d'un vent de force `duJour` et d'allure `aspect` sur la coque `hull`, à son gréement et sous ses effets actifs (op `vent`) :
 *  les crans changent la force du jour, une force imposée la remplace, un vent favorable ne retranche rien.
 *  MDG 13 l.261-285 ; MDG 11 l.225 ; LDB 42 l.60. PUR. */
function effetDuVentSur(hull: Combatant, duJour: string | undefined, aspect: WindAspect, cat: Catalogue): WindEffectCell {
  const traits = hullNavalTraits(hull, cat);
  const rigging = shipHasNavalTrait(traits, 'greement-de-course') ? 'greement' : shipHasNavalTrait(traits, 'clinfoc') ? 'clinfoc' : 'none';
  const vents = ventsDesEffets(hull, cat);
  const forces = windForces(cat);
  const crans = vents.reduce((n, o) => n + (o.cran ?? 0), 0);
  const force = vents.reduce<string | undefined>((id, o) => o.force?.id ?? id, undefined)
    ?? (duJour === undefined ? undefined : forces[Math.min(forces.length - 1, Math.max(0, forces.indexOf(duJour) + crans))]);
  const cell = force === undefined ? {} : windEffect(force, aspect, rigging, cat);
  return vents.some((o) => o.favorable) ? { pctSail: Math.max(0, cell.pctSail ?? 0), pctOther: Math.max(0, cell.pctOther ?? 0) } : cell;
}

const ventsDesEffets = (hull: Combatant, cat: Catalogue) => navalPassiveOps(hull, cat).flatMap((o) => (o.op === 'vent' ? [o] : []));

/** Le cap de la rencontre dans la rose des vents ; oblique, il n'y figure pas. MDG 13 l.261-269 */
const CAP_AU_VENT: Partial<Record<Dir8, WindDirection>> = { N: 'nord', S: 'sud', E: 'est', O: 'ouest' };

/** Le vent que subit la coque `ship` (`effetDuVentSur`) : celui du jour de mer autour d'elle (`cielAlentour`), à son cap de la rencontre ou du trajet, un cap
 *  oblique le prenant de côté (valeur maison) ; sans jour de mer, celui que ses effets actifs lui donnent, `undefined`
 *  sans eux. MDG 13 l.261-285 ; HEPG 46 l.135. PUR. */
export function ventSurLaCoque(s: EtatDuVent, ship: Combatant): WindEffectCell | undefined {
  const { travelPlan, catalogue: cat } = s;
  const { weather: duJour, windFrom, heading } = travelPlan?.sea ?? {};
  if (!duJour || !windFrom || !heading) return ventsDesEffets(ship, cat).length ? effetDuVentSur(ship, undefined, 'arriere', cat) : undefined;
  const weather = { ...duJour, vent: cielAlentour(s, ship, 'vent', duJour.vent) };
  if (!inBattleId(s.battle ?? null, ship.id)) return effetDuVentDuJour(ship, { heading, weather, windFrom }, cat);
  const cap = capEnCombat(s, ship.id);
  const auVent = cap ? CAP_AU_VENT[cap] : heading;
  return effetDuVentSur(ship, weather.vent, auVent ? windAspect(auVent, windFrom) : 'lateral', cat);
}

type EtatDuVent = Pick<JeuDuNoyau, 'travelPlan' | 'catalogue'> & Partial<Pick<JeuDuNoyau, 'battle' | 'scene' | 'facing'>>;

/** La propulsion en vigueur de la coque `ship` sur sa voie (`voieEnVigueur`), que le schéma de véhicule garantit à un
 *  navire. Le navire de campagne en mer garde celle du jour (`modeToday`), en vol celle qui marche (`AirVoyageState.propulsion`)
 *  tant que sa cale la nourrit ; encalminé (`ventSurLaCoque`) ou la soute vide, il passe à sa propulsion suivante, et encalminé sans
 *  autre qu'à voiles, à sa remorque (`remorqueDuBord`). MSRC 07 l.11-17 ; MDG 13 l.17-24,
 *  l.296-298, l.715-718, l.751-756 ; EER 014 l.43 */
export function propulsionEnJeu(get: () => Pick<JeuDuNoyau, 'vessel'> & EtatDuVent, ship: Combatant): PropulsionEnVigueur {
  const { travelPlan, vessel, catalogue: cat } = get();
  const enTrajet = travelPlan && (travelPlan.vehicle === ship || estLeNavireDeCampagne(ship, vessel)) ? travelPlan : undefined;
  const { sea, air } = enTrajet ?? {};
  const aSec = ({ carburant }: PropulsionDuNavire) => !!air && !!carburant?.cargo && autonomieDeLaCale(carburant, air.minutesDeMarche, vessel?.cargo) < 1;
  const enMarche = propulsionsDuNavire(ship.creatureId, ship.upgrades, voieEnVigueur(ship, travelPlan, cat), cat).find((p) => p.propulsion.id === air?.propulsion);
  const vent = ventSurLaCoque(get(), ship);
  const enVigueur = garanti(
    propulsionAvarieeDuNavire(ship.creatureId, ship.upgrades, voieEnVigueur(ship, travelPlan, cat), ship, sea?.modeToday ?? (enMarche && !aSec(enMarche) ? enMarche.propulsion.id : undefined), cat,
      (p) => (!!vent?.encalmine && p.propulsion.vent === 'voiles') || aSec(p)),
    ship.creatureId, 'propulsion du navire',
  );
  const remorque = remorqueDuBord(ship, enVigueur, vent, cat);
  return remorque ? { ...enVigueur, competence: remorque.competence, remorque } : enVigueur;
}

/** Compétence de Navigation de la coque `ship` (`propulsionEnJeu`). MSRC 07 l.11-17 ; MDG 13 l.18-19. */
export const navigationDuNavire = (get: () => Pick<JeuDuNoyau, 'vessel'> & EtatDuVent, ship: Combatant): RefDesignee => propulsionEnJeu(get, ship).competence;

/**
 * Assignation de l'équipage APTE d'un navire aux rôles qui contribuent à `testTypeId` (MDG 14). Chaque marin tient
 * son rôle ÉPINGLÉ (`shipRole`) ; à défaut, c'est CE module qui l'affecte pour le Test (`shipDefaultRoles`),
 * filtré aux rôles du type de Test (`crew-test-types.json`) — l'inférence vit ICI, et nulle part ailleurs.
 * Au plus UN marin par rôle : en cas de collision, le MEILLEUR pour ce rôle (`crewRoleValue`). PUR.
 */
export function shipCrewAssignments(ship: Combatant, combatants: Combatant[], testTypeId: string, navigation: RefDesignee, cat: Catalogue = catalogueDuProcessus()): CrewAssignment[] {
  const roleSet = new Set<string>(entreeDe('crewTestTypes', testTypeId, cat)?.roles ?? []);
  const crew = (ship.crewIds ?? [])
    .map((id) => combatants.find((c) => c.id === id))
    .filter((c): c is Combatant => !!c && !tireLaCoque(c, cat));
  // Une entrée PAR titulaire de rôle (le rôle vient du défaut GLOBAL `shipDefaultRoles` : essentiel rempli + PJ étalés).
  // Filtré aux rôles de CE Test (exclut 'repos' et les rôles d'un autre Test). MULTI possible si épinglé (MDG 14 l.9).
  const roles = shipDefaultRoles(crew, testTypeId, navigation, cat);
  const out: CrewAssignment[] = [];
  for (const c of crew) {
    const roleId = roles.get(c.id);
    if (roleId && roleSet.has(roleId)) out.push({ crew: c, roleId });
  }
  return out;
}

/**
 * Contributeurs d'un Test d'équipage (MDG 14) — UN jet par POSTE, pas par marin. Par rôle tenu : TOUS les PJ du
 * poste lancent (l.9 « plusieurs Personnages peuvent contribuer ») ; sinon UN seul marin REPRÉSENTANT (le meilleur),
 * car « la performance des Personnages représente celle de tout l'équipage » (l.39) — les PNJ ne testent que pour un
 * rôle qu'AUCUN PJ n'occupe (l.41). PARTAGÉ par la manœuvre ET la bordée (`testTypeId`). `partyIds` = les PJ.
 * `sense` (Test à sens dominant, ex. Vigie visuelle, #149) écarte la pénalité sensorielle hors-sujet du RANKING
 * du marin représentant — parité avec la valeur de Test (#158). PUR. */
export function crewTestContributors(ship: Combatant, combatants: Combatant[], testTypeId: string, partyIds: Set<string>, navigation: RefDesignee, sense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): CrewAssignment[] {
  const roleVal = (a: CrewAssignment) => {
    const role = entreeDe('crewRoles', a.roleId, cat);
    return role ? crewRoleValue(a.crew, role, navigation, sense, cat).value ?? -Infinity : 0;
  };
  const byRole = new Map<string, CrewAssignment[]>();
  for (const a of shipCrewAssignments(ship, combatants, testTypeId, navigation, cat)) (byRole.get(a.roleId) ?? byRole.set(a.roleId, []).get(a.roleId)!).push(a);
  const out: CrewAssignment[] = [];
  for (const group of byRole.values()) {
    const pjs = group.filter((a) => partyIds.has(a.crew.id));
    if (pjs.length) out.push(...pjs); // chaque PJ du poste lance (l.9)
    else out.push(maxBy(group, roleVal)!.item); // sinon UN marin représentant (l.39/41) — first-max = earlier item, `group` non-vide (else)
  }
  return out;
}

/** Un inscrit valide du navire de campagne à chaque rôle du Test `testTypeId` qu'aucun des `titulaires` ne tient, s'il peut le tenter et y vaut la règle
 *  `mer-inscrits-aux-roles-libres` : le premier que le Round n'a pas engagé (`crewActed`), le dernier sinon. MDG 14 l.15, l.41, l.53 */
function inscritsAuxRolesLibres(get: Get, ship: Combatant, testTypeId: string, titulaires: readonly CrewAssignment[], sense?: PairedSense): CrewAssignment[] {
  const s = get();
  const { vessel, catalogue: cat } = s;
  if (!vessel || !estLeNavireDeCampagne(ship, vessel)) return [];
  const navigation = navigationDuNavire(get, ship);
  const engages = s.battle?.crewActed?.[ship.id] ?? [];
  return (entreeDe('crewTestTypes', testTypeId, cat)?.roles ?? []).flatMap((roleId): CrewAssignment[] => {
    const valides = titulaires.some((a) => a.roleId === roleId) ? []
      : membresSansFiche(s).filter((p) => 'role' in p && p.role === roleId && (s.battle ? p.blessure !== 0 : p.blessure === undefined));
    if (!valides.length) return [];
    const rang = Math.min(valides.findIndex((_, i) => !engages.includes(inscritAuRole(roleId, i))) >>> 0, valides.length - 1);
    const crew = membreDuBord(s, valides[rang], inscritAuRole(roleId, rang), sourceDeLaGraine);
    const { value } = crewRoleValue(crew, garanti(entreeDe('crewRoles', roleId, cat), roleId, 'rôle d’équipage'), navigation, sense, cat);
    return value === undefined || value < regle('mer-inscrits-aux-roles-libres', cat) ? [] : [{ crew, roleId }];
  });
}

/** Qui jette le Test d'équipage `testTypeId` de `ship` : les titulaires parmi `combatants` (`crewTestContributors`), puis les inscrits du bord
 *  aux rôles laissés libres. MDG 14 l.9, l.39-43 */
export function titulairesDuTestDEquipage(get: Get, ship: Combatant, combatants: Combatant[], testTypeId: string, sense?: PairedSense): CrewAssignment[] {
  const { party, catalogue } = get();
  const titulaires = crewTestContributors(ship, combatants, testTypeId, new Set(party.map((h) => h.id)), navigationDuNavire(get, ship), sense, catalogue);
  return [...titulaires, ...inscritsAuxRolesLibres(get, ship, testTypeId, titulaires, sense)];
}

/** Ajoute des marins à la liste « ayant agi ce Round » d'un navire (Manque de bras / cumul, MDG 14 l.53). PUR
 *  (renvoie un nouveau `crewActed`). Dédupliqué : un marin déjà listé n'y figure qu'une fois. */
export function withCrewActed(crewActed: Record<string, string[]> | undefined, shipId: string, ids: string[]): Record<string, string[]> {
  return { ...(crewActed ?? {}), [shipId]: [...new Set([...(crewActed?.[shipId] ?? []), ...ids])] };
}

/** Le score de Moral du navire `ship` : celui que tient le navire de campagne s'il en est la coque, sinon la base. MDG 14 l.141 */
export function shipMoraleScore(get: Get, ship: Combatant): number {
  const { vessel, catalogue } = get();
  return scoreDuMoral(vessel && estLeNavireDeCampagne(ship, vessel) ? vessel.jauges : undefined, catalogue);
}

/** Les DR plats du navire `ship` à tout Test d'équipage de type `testTypeId` : le sabotage (MDG 14 l.45-47), ses Traits et
 *  Améliorations (#221), et les paliers des jauges que tient le navire de campagne s'il en est la coque (MDG 14 l.187-202). */
export function drPlatsDEquipage(get: Get, ship: Combatant, testTypeId: string): number {
  const { vessel, catalogue } = get();
  const jauges = vessel && estLeNavireDeCampagne(ship, vessel) ? passifsDesJauges('navire', vessel.jauges, catalogue) : [];
  return shipSaboteurDR(ship) + navalTestTypeDR(ship, testTypeId, catalogue) + drDuTypeDeTest(jauges, testTypeId);
}

/** Les hommes en nombre de la compagnie du groupe (`Compagnie.effectif`), qui embarquent avec lui. MyEdO/game#7672 */
const troupeDuGroupe = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>): Compagnie['effectif'] => compagnieParId(s, s.compagnieDuGroupe)?.effectif;

/** Les gens à bord du navire de campagne : les héros vivants, les inscrits aux registres du bord (`nombreDInscrits`), et la
 *  troupe du groupe (`troupeDuGroupe`), qui y prend place, mange et prête ses bras sans être inscrite. L'équipage et la troupe
 *  mangent la cale le jour (`consumeCrewProvisions`), les héros à leur entretien (`runDailyUpkeep`). PUR.
 *  MDG 12 l.21 ; MDG 14 l.11, l.238, l.287, l.293-302 */
export function shipboardSouls(s: Pick<JeuDuNoyau, 'party' | 'vessel' | 'compagnies' | 'compagnieDuGroupe'>): { heroes: number; crew: number; troupe: number; total: number } {
  const heroes = s.party.filter((h) => !h.dead).length;
  const crew = s.vessel ? nombreDInscrits(s.vessel) : 0;
  const troupe = s.vessel ? nombreDHommes(troupeDuGroupe(s)) : 0;
  return { heroes, crew, troupe, total: heroes + crew + troupe };
}

/** La Caractéristique Équipage du navire `vessel`, 0 sans navire. MDG 12 l.21 */
export const effectifNominal = (vessel: Jeu['vessel'], cat: Catalogue): number =>
  vessel ? entreeDe('vehicles', vessel.vehicleId, cat)?.ship?.crew ?? 0 : 0;

/** Un porteur de maladies à bord (`porteursABord`). */
export interface PorteurABord {
  /** L'id de sa rangée de bande (`BandPorteur`) : le héros, ou `WORLD_STEP_OWNER` pour l'équipage collectif. */
  id: string;
  /** Ce que le moteur maladie lit et mute ; une COPIE pour l'équipage collectif, à écrire par `ecrire`. */
  porteur: PorteurDeMaladies;
  /** Sa rangée de Test de Résistance. */
  rangee: BandPorteur;
  /** Sa rangée de Test de Contraction contre `diseaseId` (au `sujet` tiré, sinon celui qu'elle déclare), taguée de la menace `maladie` : celle du PJ porte en lignes
   *  nommées sur la cible les bonus d'effet scopés à cette maladie (`diseaseTestModLines`). LDB 10 l.1016-1020 ; LDB 20 l.25 */
  contraction: (diseaseId: string, sujet?: SujetContextualise) => BandPorteur;
  /** Écrit l'état muté de `porteur` dans le jeu. */
  ecrire: () => void;
}

const RESISTANCE: SujetDuJet = { skill: { id: 'resistance' }, characteristic: 'endurance' };
/** La rangée `r` en Test de Contraction, qui résiste à la menace maladie. LDB 10 l.1016-1020 */
const enContraction = (r: BandPorteur): BandPorteur => ({ ...r, menace: 'maladie' });

/** Le navire `vessel` qui porte `equipage` comme équipage collectif ; sans maladie ni régime, le champ tombe. */
function avecLEquipage(vessel: CampaignVessel, equipage: CampaignVessel['porteurDeLEquipage']): CampaignVessel {
  const { porteurDeLEquipage: _ancien, ...reste } = vessel;
  const diseases = equipage?.diseases?.length ? equipage.diseases : undefined;
  const maladiesSurvecues = equipage?.maladiesSurvecues?.length ? equipage.maladiesSurvecues : undefined;
  const regimeDeBord = equipage?.regimeDeBord;
  if (!diseases && !maladiesSurvecues && !regimeDeBord) return reste;
  return {
    ...reste,
    porteurDeLEquipage: {
      ...(diseases ? { diseases } : {}),
      ...(maladiesSurvecues ? { maladiesSurvecues } : {}),
      ...(regimeDeBord ? { regimeDeBord } : {}),
    },
  };
}

/** Le porteur vivant `h` à sa propre fiche (héros, bête), sous le temps qu'il subit dans `s` (`tempsSubiPar`) : sa rangée de Résistance, sa Contraction, l'écriture de son état. */
const porteurAFiche = (h: Combatant, ecrire: () => void, s: Jeu & CatalogueDeLaPartie): PorteurABord => ({
  id: h.id,
  porteur: h,
  rangee: { actor: h, ligne: { test: RESISTANCE } },
  contraction: (diseaseId, sujet) => enContraction({ actor: h, ligne: ligneDeContraction(h, diseaseId, tempsSubiPar(s, h.id), s.catalogue, sujet) }),
  ecrire,
});

/** Les porteurs qu'une Contraction connaît : ceux à bord (`porteursABord`), les bêtes et serviteurs que l'entretien suit
 *  (`betesEntretenues`), puis les réservistes vivants suivis, que le repas de leur lieu expose (`runDailyUpkeep`).
 *  LDB 66 l.5 ; MyEdO/game#5302 ; #6306 */
export function porteursDeMaladies(get: Get, set: SetFn): PorteurABord[] {
  const s = get();
  const reserve = reserveSoumiseALEntretien(s).map((m) => actorIn(s, m.heros.id) ?? m.heros).filter((h) => !h.dead)
    .map((heros) => porteurAFiche(heros, () => set(ecrireActeur(get(), heros.id, (h) => h)), s));
  return [...porteursABord(get, set), ...betesEntretenues(s).filter(({ heros }) => !heros.dead).map(({ heros }) => porteurDeLaBete(get, set, heros)), ...reserve];
}

/** La bête ou le serviteur `b` en porteur de maladies ; hors de la bataille, `touchActors` l'écrit dans sa possession. #6306 */
const porteurDeLaBete = (get: Get, set: SetFn, b: Combatant): PorteurABord => porteurAFiche(b, () => set(touchActors(get())), get());

/** Les bêtes et serviteurs vivants qui suivent le groupe (`betesALEntretien`) en porteurs de maladies, chacun sur sa copie en bataille.
 *  LDB 20 l.206 ; #6306 */
export const porteursDesBetes = (get: Get, set: SetFn): PorteurABord[] =>
  betesALEntretien(get()).filter((b) => !b.dead).map((b) => porteurDeLaBete(get, set, b));

/**
 * Les PORTEURS DE MALADIES à bord du navire de campagne : les PJ vivants, chacun sur sa copie en jeu (`actorIn`), puis l'équipage PNJ collectif
 * (`CampaignVessel.porteurDeLEquipage`), troupe du groupe comprise, tant que son effectif présent (`shipboardSouls`) n'est pas nul. Chacun dit sa
 * rangée de Test et écrit son état : le collectif teste à la valeur maison `mer-resistance-de-l-equipage`, en rangée de
 * monde. MDG 14 l.172, l.208-209, l.230 ; #4243
 */
export function porteursABord(get: Get, set: SetFn): PorteurABord[] {
  const s = get();
  const ecrire = (equipage?: PorteurDeMaladies) => () => set((e) => ({
    party: [...e.party],
    ...(equipage && e.vessel ? { vessel: avecLEquipage(e.vessel, equipage) } : {}),
  }));
  const pjs = s.party.map((h) => actorIn(s, h.id) ?? h).filter((h) => !h.dead).map((h) => porteurAFiche(h, ecrire(), s));
  const { crew, troupe } = shipboardSouls(s);
  if (!s.vessel || !(crew + troupe)) return pjs;
  const equipage: PorteurDeMaladies = { id: WORLD_STEP_OWNER, label: t('crew.lEquipage'), kind: 'heros', ...structuredClone(s.vessel.porteurDeLEquipage ?? {}) };
  const rangee: BandPorteur = { monde: t('crew.lEquipage'), ligne: { test: RESISTANCE, valeur: regle('mer-resistance-de-l-equipage', s.catalogue) } };
  return [...pjs, {
    id: WORLD_STEP_OWNER,
    porteur: equipage,
    rangee,
    contraction: () => enContraction(rangee),
    ecrire: ecrire(equipage),
  }];
}

/** Le verdict de la rangée `row` d'une bande de Contraction contre `diseaseId`, exposée le jour `jour` : sans objet
 *  quand le porteur (`porteursDeMaladies`) ne la doit plus (`expositionSansObjet`), sinon il contracte sur échec ; puis
 *  son état s'écrit. Rend la contraction ; rien sans porteur ni dé. LDB 20 l.25 ; MDG 14 l.208-209 ; CRB 039 l.29, l.201 */
export function contracterABord(
  get: Get, set: SetFn, row: BatchParticipant, diseaseId: string, jour: number, { retenue, ...opts }: { instant?: boolean; retenue?: boolean } = {},
): Applique {
  const aLui = porteursDeMaladies(get, set).find((p) => p.id === row.id);
  if (!aLui || !row.result) return [];
  const sans = expositionSansObjet(aLui.porteur, diseaseId, jour, get().catalogue, retenue);
  if (sans) return [entreeDeSansObjet(nomDe(aLui.porteur), sans)];
  const { success } = row.result;
  return avecLesDus(get, set, (ouvrir) => {
    const contraction = applyContraction(aLui.porteur, diseaseId, success, ouvrir, jour, opts, get().catalogue);
    aLui.ecrire();
    return contraction;
  });
}

/** Le minimum requis (É) de la propulsion du jour du navire `ship` et ses présents : le navire de campagne compte ses
 *  héros aptes, lus dans leur état en jeu (`actorIn`), ses inscrits et la troupe du groupe, moins ceux à 0 Blessure en bataille et,
 *  valeur maison, tout blessé en route, au repos jusqu'à sa guérison, une autre coque sa Caractéristique Équipage
 *  moins ses `crewIds` hors d'état (`exposedCrew`, #2853 lecture 4). MDG 12 l.43 ; MDG 13 l.77 ; MDG 14 l.39, l.55 */
function effectifDuNavire(get: Get, ship: Combatant, combatants: Combatant[]): { minimum: number; presents: number } {
  const etat = get();
  const { vessel, party, catalogue } = etat;
  const campagne = vessel && estLeNavireDeCampagne(ship, vessel) ? vessel : undefined;
  const minimum = propulsionEnJeu(get, ship).crew;
  const voie = voieEnVigueur(ship, etat.travelPlan, catalogue);
  if (campagne) return { minimum, presents: brasDeLEquipage(equipageApte(party.map((h) => actorIn(etat, h.id) ?? h)), voie, catalogue) + shipboardSouls(etat).crew + shipboardSouls(etat).troupe - blessuresDuBord(etat).filter((reste) => !etat.battle || reste === 0).length };
  const nominal = profilNavalDe(ship, catalogue)?.crew ?? 0;
  const named = (ship.crewIds ?? []).map((id) => combatants.find((c) => c.id === id)).filter((c): c is Combatant => !!c && !tireLaCoque(c, catalogue));
  const valides = exposedCrew(named);
  return { minimum, presents: Math.max(0, nominal - (named.length - valides.length)) + brasDeLEquipage(valides, voie, catalogue) - valides.length };
}

/** Le navire `ship` vogue-t-il de nuit : ses installations (`mer-voguer-de-nuit`), et assez de bras pour relayer son minimum requis
 *  (`bordeesDeNuit`), au plus sa Caractéristique Équipage. MDG 12 l.21, l.41-43 ; MDG 15 l.76 */
export function vogueDeNuit(get: Get, ship: Combatant): boolean {
  const { catalogue } = get();
  if (!regle('mer-voguer-de-nuit', catalogue)) return false;
  const { minimum, presents } = effectifDuNavire(get, ship, []);
  return presents >= Math.min(minimum * navigationMaritime(catalogue).longsVoyages.bordeesDeNuit, profilNavalDe(ship, catalogue)?.crew ?? minimum);
}

/** Les marins que la Caractéristique Équipage de `ship` compte en plus de ceux `aFiche` qui ne le tirent pas (`tireLaCoque`).
 *  MDG 12 l.43 ; #2853 lecture 4. PUR. */
export const anonymesDuNavire = (ship: Combatant, aFiche: readonly Combatant[], cat: Catalogue): number =>
  Math.max(0, (profilNavalDe(ship, cat)?.crew ?? 0) - aFiche.filter((c) => !tireLaCoque(c, cat)).length);

/** Le navire `ship` a-t-il un grand équipage : au-dessus de la Taille Moyenne (#2853 lecture 1). MDG 14 l.55, l.116. PUR. */
export const estUnGrandNavire = (ship: Combatant, cat: Catalogue): boolean => {
  const taille = hullShipSize(ship, cat);
  return taille !== undefined && SHIP_SIZE_ORDER[taille] > SHIP_SIZE_ORDER.moyenne;
};

/** Manque de bras du navire `ship` (`effectifDuNavire`), petit équipage ou grand navire par sa Taille (#2853 lecture 1).
 *  MDG 12 l.303 ; MDG 14 l.55 */
export function shipUndercrew(get: Get, ship: Combatant, combatants: Combatant[]): UndercrewPenalty {
  const { minimum, presents } = effectifDuNavire(get, ship, combatants);
  return undercrewPenalty(minimum, presents, estUnGrandNavire(ship, get().catalogue));
}

/** MDG 14 l.45-47 : « de -1 à -5 DR sur le Test d'équipage ». PUR. */
export function clampSaboteurDR(dr: number): number {
  return Math.max(-5, Math.min(0, dr));
}

/** SABOTAGE des Tests d'équipage d'une coque — lit `Combatant.saboteurDR` (authoré par le scénario)
 *  CLAMPÉ à la fourchette RAW [-5, 0]. PUR. */
export function shipSaboteurDR(ship: Combatant): number {
  return clampSaboteurDR(ship.saboteurDR ?? 0);
}

/** QUART de veille (MDG 09 l.40 : « Une seule chanson de marin peut être chantée lors de chaque quart ») —
 *  le RAW ne chiffre pas le quart ; on prend le quart de veille naval STANDARD de 4 heures (240 min). */
export const QUART_MINUTES = 240;
export const quartIndex = (gameTime: number): number => Math.floor(gameTime / QUART_MINUTES);

/** Le quart en cours a-t-il déjà eu la chanson de ce navire ? MDG 09 l.40. */
export const quartChante = (ship: Combatant, gameTime: number): boolean => ship.lastShantyQuart === quartIndex(gameTime);

/** Qui entend un chant du bord : l'équipage exposé, et ceux de ses membres qui tiennent un rôle d'autorité. MDG 09 l.246-252 */
export function auditoireDuChant(get: Get, ship: Combatant): { equipage: Combatant[]; officiers: Combatant[] } {
  const combatants = get().battle?.combatants ?? get().party;
  const equipage = occupantsExposes((ship.crewIds ?? []).map((id) => combatants.find((c) => c.id === id)).filter((c): c is Combatant => !!c), get().catalogue);
  return { equipage, officiers: [...new Set(rolesDAutorite(get().catalogue).flatMap((role) => titulaireDuRole(get, ship, equipage, role) ?? []))] };
}

/** Le CHANTEUR du navire (`occupantsExposes`, `knownShanties`, `singingShanty`), lu par le gate `chanteur-disponible`
 *  et `chanterLaChanson`. MDG 09 l.32-38. */
export function chanteurDuNavire(ship: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const crew = occupantsExposes((ship.crewIds ?? []).map((id) => inBattleId(battle, id)).filter((c): c is Combatant => !!c), cat);
  return crew.filter((c) => knownShanties(c, cat).length > 0 && !c.singingShanty)
    .sort((a, b) => knownShanties(b, cat).length - knownShanties(a, cat).length)[0];
}

/** Préfixe d'identité des effets de chanson (retrait ciblé à l'interruption — MDG 09 l.38). */
const SHANTY_LABEL = (label: string): string => t('crew.shantyLabel', { label });

/** MDG 09 l.36. */
export const TEST_DE_CHANSON = { skill: { id: 'divertissement', spec: 'chant' } } as const;

/** Durée en minutes de l'effet d'une Chanson de marin au DR `sl` — MDG 09 l.38. */
export function dureeDeChanson(sl: number): number {
  return 3 + Math.max(0, sl);
}

/** LE titulaire du rôle `roleId` parmi l'équipage `crew` du navire `ship`, hors de tout Test : le meilleur (`crewRoleValue`)
 *  de ceux qui le tiennent (`shipDefaultRoles`) au type de Test dont il est le rôle essentiel, à défaut au premier type
 *  qui l'admet. MDG 14 l.11, l.17-32 */
export function titulaireDuRole(get: Get<Pick<EtatDeJeu, 'travelPlan' | 'vessel'> & CatalogueDeLaPartie>, ship: Combatant, crew: Combatant[], roleId: string): Combatant | undefined {
  const { catalogue } = get();
  const role = entreeDe('crewRoles', roleId, catalogue);
  const types = collectionDuCatalogue('crewTestTypes', catalogue);
  const type = types.find((x) => x.essential.id === roleId) ?? types.find((x) => x.roles.some((r) => r === roleId));
  if (!role || !type) return undefined;
  const navigation = navigationDuNavire(get, ship);
  const postes = shipDefaultRoles(crew, type.id, navigation, catalogue);
  return maxBy(crew.filter((c) => postes.get(c.id) === roleId), (c) => crewRoleValue(c, role, navigation, undefined, catalogue).value ?? -Infinity)?.item;
}

/** Les rôles des figures d'autorité à bord : ceux qu'un officier tient, sous le profil du Capitaine. MDG 09 l.252 ;
 *  MDG 14 l.342 */
function rolesDAutorite(cat: Catalogue): string[] {
  const profil = entreeDe('crewRoles', 'capitaine', cat)?.profil.id;
  return collectionDuCatalogue('crewRoles', cat).filter((r) => r.profil.id === profil).map((r) => r.id);
}

/** Les passifs que les paliers des jauges du navire de campagne donnent aux titulaires de ses rôles, par id de marin : ceux de
 *  l'équipage de sa coque en combat, sinon ceux du groupe s'il est avec le navire (`navireAmarreAilleurs`). MDG 14 l.181,
 *  l.187-202 */
export function passifsDesRolesABord(s: EtatObserve & Partial<CatalogueDeLaPartie>): Map<string, PassiveMod[]> {
  const { vessel, battle } = s;
  const catalogue = catalogueDu(s);
  const parRole = passifsDesRoles('navire', vessel?.jauges, catalogue);
  const parMarin = new Map<string, PassiveMod[]>();
  if (!vessel || !parRole.size) return parMarin;
  const enBataille = battle?.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  const coque = enBataille ?? navireVise(s)?.coque;
  if (!coque || (!enBataille && navireAmarreAilleurs(s))) return parMarin;
  const equipage = enBataille ? battle!.combatants.filter((c) => enBataille.crewIds?.includes(c.id) && !tireLaCoque(c, catalogue)) : s.party;
  for (const [role, passifs] of parRole) {
    const marin = titulaireDuRole(() => ({ ...s, catalogue }), coque, equipage, role);
    if (marin) parMarin.set(marin.id, [...(parMarin.get(marin.id) ?? []), ...passifs]);
  }
  return parMarin;
}

/** Ce que les Traits navals de chaque coque de `combatants` changent aux Tests contre elle et contre ceux qu'elle porte, par
 *  id. DPG 29 l.66 */
export function passifsDesCoques(combatants: readonly Combatant[], cat: Catalogue): Map<string, PassiveMod[]> {
  const parCorps = new Map<string, PassiveMod[]>();
  for (const coque of combatants.filter((c) => estNavire(c, cat))) {
    const passifs = hullNavalTraits(coque, cat).flatMap((trait) => navalPassiveOps([trait], cat)
      .flatMap((op): PassiveMod[] => (op.op === 'incomingTestMod' ? [{ op: structuredClone(op), src: { category: 'navalTraits', id: trait.id } }] : [])));
    if (passifs.length) for (const id of [coque.id, ...coque.crewIds ?? []]) parCorps.set(id, passifs);
  }
  return parCorps;
}

/**
 * APPLIQUE une chanson de marin RÉUSSIE (MDG 09 l.36-40 + l.218-248) : ses `crewOps` sur CHAQUE membre
 * d'équipage APTE (« Une chanson de marin affecte un équipage entier », l.36) et ses `captainOps` sur les
 * figures d'autorité à bord (`rolesDAutorite`, l.246-252). Durée : « trois minutes plus un
 * nombre de minutes égal au DR » (l.38) → effets d'HORLOGE (`defaultUntilTime`). Pose l'identité de chant
 * sur le chanteur (interruption sur Dégâts, l.38). Renvoie le journal.
 */
export function applyShantyToCrew(get: Get, ship: Combatant, singer: Combatant, shantyId: string, sl: number): EntreeDuJournal[] {
  const { catalogue } = get();
  const shanty = entreeDe('seaShanties', shantyId, catalogue);
  if (!shanty) return [];
  const label = SHANTY_LABEL(shanty.label);
  const minutes = dureeDeChanson(sl);
  const until = get().gameTime + minutes;
  const { equipage, officiers } = auditoireDuChant(get, ship);
  const lines: EntreeDuJournal[] = [entreeDeGeste({ id: singer.id, nom: nomDe(singer) }, { verbe: 'entonner', chanson: { category: 'seaShanties', id: shantyId } })];
  for (const c of equipage) if (shanty.crewOps?.length) lines.push(...applyOps(c, shanty.crewOps, { idNeuf: get().forgerUnId, auteurId: null, label, effectId: shantyId, defaultUntilTime: until, catalogue }));
  if (shanty.captainOps?.length) {
    for (const c of officiers) lines.push(...applyOps(c, shanty.captainOps, { idNeuf: get().forgerUnId, auteurId: null, label, effectId: shantyId, defaultUntilTime: until, catalogue }));
    if (!officiers.length) lines.push(entreeDeSansObjet(dataLabel(shanty.label), { motif: 'roleSansTitulaire', role: 'capitaine' }));
  }
  singer.singingShanty = { shantyId, label };
  return lines;
}

/** FIN DE CHANT (MDG 09 l.38 : « Si le Personnage subit des Dégâts ou rate un Test opposé, sa Chanson de
 *  marin prend fin ») : retire l'effet de la chanson de TOUS les combattants (retrait par IDENTITÉ
 *  d'`effectId` = `shantyId` stable, ≠ libellé FR ; même chemin que l'expiration — `removeActiveEffects`).
 *  Rend, par porteur, la fin de chaque effet de chant puis ses États portés. */
export function endShanty(get: Get, singer: Combatant): EntreeDuJournal[] {
  const song = singer.singingShanty;
  if (!song) return [];
  delete singer.singingShanty;
  const sortie: EntreeDuJournal[] = [];
  for (const c of get().battle?.combatants ?? get().party) {
    const local: Applique = [];
    const echus = removeActiveEffects(c, (e) => e.effectId === song.shantyId, local, get().catalogue);
    sortie.push(...echus.map((e) => finDEffet(c, e)), ...local);
  }
  return sortie;
}

/**
 * Résolution d'un NAVIRE comme UNITÉ DE COMBAT — abordage & naufrage (MDG 13-14). Un navire au combat =
 * sa COQUE (`estNavire`, à PV) + son ÉQUIPAGE (`crewIds`, de vrais combattants exposés). L'unité
 * sort du combat dès qu'UNE des deux issues RAW est atteinte — dans les DEUX sens, pour que la victoire
 * navale soit gagnable par CHAQUE voie :
 *  - **NAUFRAGE** — la coque coule (`isOutOfAction` : Indice d'Inondation égal à l'Endurance, MDG 13 l.672 ;
 *    à 0 Blessure elle reste en jeu, MDG 13 l.654). L'équipage encore en
 *    état passe par-dessus bord : il QUITTE la rencontre (`outOfRencontre`). Sans ça, couler le navire ne
 *    suffirait pas (l'équipage flotterait, or il est quasi inentamable en mêlée — table des Tailles ch.13
 *    l.618-637), et la voie « naufrage » ne conclurait jamais.
 *  - **PRISE À L'ABORDAGE** — tout l'équipage exposé est hors de combat (MDG 13 l.419 : « un abordage
 *    déterminé »). Sans personne à bord pour la défendre ou la manœuvrer, la coque sort du combat
 *    (`outOfRencontre`). Sans ça, vaincre l'équipage ne conclurait jamais (la coque, inentamable en mêlée,
 *    resterait un ennemi « vivant »).
 * Qui tire la coque (`tireLaCoque`) n'est pas à son bord : il ne sombre ni n'est pris avec elle, ni ne la garde. TOS 24 l.9.
 * KIND-AGNOSTIQUE (coque amie ou ennemie) mais ne s'active QUE sur une coque à équipage DÉCLARÉ
 * (`crewIds.length`) : une coque SANS équipage n'est jamais déclarée prise (l'ensemble vide serait vacuément
 * vaincu), et ne tient pas son camp dans l'issue du combat (`tientSonCamp`, MDG 13 l.119 ; MDG 14 l.128). Une
 * coque écrasée laisse son équipage au sol (`ecrasement.ts`, EER 014 l.109). Mute EN PLACE, renvoie le
 * journal ; idempotent (une unité déjà résolue reste `outOfRencontre`). Appelé par `checkBattleOver`.
 */
export function resolveShipUnits(combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): Applique {
  const lines: Applique = [];
  for (const hull of combatants) {
    if (!estNavire(hull, cat) || !hull.crewIds?.length || !hull.wounds || (estUnAeronef(hull.creatureId, cat) && isOutOfAction(hull, cat))) continue;
    const crew = hull.crewIds
      .map((id) => combatants.find((c) => c.id === id))
      .filter((c): c is Combatant => !!c && !tireLaCoque(c, cat));
    if (isOutOfAction(hull)) {
      // Naufrage : l'équipage encore en état sombre avec le navire (sort de la rencontre).
      for (const c of exposedCrew(crew).filter((m) => !isOutOfAction(m))) sortirDeLaRencontre(c, 'naufrage', null, lines, cat);
    } else if (crew.length && crew.every((c) => isOutOfAction(c))) {
      // Plus personne à bord : la coque, sans équipage pour la défendre ni la manœuvrer, quitte le combat.
      sortirDeLaRencontre(hull, 'prise', null, lines, cat);
    }
  }
  return lines;
}

/** Fait entrer les renforts de la bataille : les vagues d'abordage (`monterLesVagues`), puis la réserve du scénario
 *  (`faireEntrerLaReserve`), à partir de son Round. Appelé par `checkBattleOver`. */
export const faireEntrerLesRenforts = (get: Get, battle: BattleState, scene: Scene): EntreeDuJournal[] =>
  [...monterLesVagues(battle, scene, get().catalogue), ...(battle.round >= (battle.scenario?.reserve?.auRound ?? Infinity) ? faireEntrerLaReserve(get, battle) : [])];

/**
 * VAGUES D'ABORDAGE : une coque dont tout l'équipage exposé (`crewIds`) est hors de combat et qui garde des
 * marins en RÉSERVE (`reserveDAbordage`) en fait monter une vague neuve, placée près d'elle (`freeTilesNear`), sur ses
 * ponts quand la scène les pose (`provenanceDesNavires`), inscrite à l'initiative après elle et rattachée à son
 * équipage. Passe AVANT `resolveShipUnits`, qui sinon déclarerait la coque prise. Mute EN PLACE, renvoie le journal.
 * MDG 15 l.141, l.147
 */
function monterLesVagues(battle: BattleState, scene: Scene, cat: Catalogue): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  const { cases: ponts } = provenanceDesNavires(scene, cat);
  for (const hull of [...battle.combatants]) {
    const r = hull.reserveDAbordage;
    if (!r?.restant || !hull.pos || !hull.crewIds?.length || isOutOfAction(hull)) continue;
    if (!hull.crewIds.every((id) => { const c = inBattleId(battle, id); return !c || isOutOfAction(c) || tireLaCoque(c, cat); })) continue;
    const base = battle.combatants.length;
    const marin = (i: number): Combatant => {
      const c = spawnEnemy({ ref: r.ref }, `${hull.id}-vague-${base}-${i}`, undefined, sourceSansDe, undefined, cat);
      c.kind = hull.kind;
      return c;
    };
    const premier = marin(0);
    const aBord = new Set([...ponts].filter(([, id]) => id === hull.id).map(([cle]) => cle));
    const montes = freeTilesNear(scene, battle, hull.pos, Math.min(r.vague, r.restant), premier, cat, aBord.size ? aBord : undefined).map((pos, i) => {
      const c = i === 0 ? premier : marin(i);
      c.pos = pos;
      return c;
    });
    if (!montes.length) continue;
    for (const c of montes) inscrireEnBataille(battle, c, hull.id);
    hull.crewIds = [...hull.crewIds, ...montes.map((c) => c.id)];
    poserLAltitude(battle.combatants, hull, hull.altitude ?? 0);
    hull.reserveDAbordage = { ...r, restant: r.restant - montes.length };
    const navire = nomDe(hull);
    lines.push(
      ...montes.map((c) => entreeEnPresence(c, 'renfort', { libelle: navire })),
      entreeDeCompte({ flux: 'combat', quoi: 'reserveDAbordage', navire: { id: hull.id, nom: navire }, restant: r.restant - montes.length }),
    );
  }
  return lines;
}

/** La jauge `jauge` du navire de campagne `ship` varie de `delta` : son fait `jauge`, et le palier atteint quand il change,
 *  sous la `source` qui la fait varier ; rien pour une autre coque. MDG 14 l.110, l.187-202 */
export function varierLaJaugeDuNavire(get: Get, set: SetFn, ship: Combatant, jauge: Jauge, delta: number, source?: SourceDuFait): EntreeDuJournal[] {
  const { vessel } = get();
  if (!delta || !vessel || !estLeNavireDeCampagne(ship, vessel)) return [];
  const avant = etatDeLaJauge(vessel.jauges, jauge);
  const apres = varier(avant, jauge, delta);
  set({ vessel: { ...vessel, jauges: { ...vessel.jauges, [jauge.id]: apres.etat } } });
  return faitDuDeplacement(ship, jauge, apres.delta, avant.score, apres.etat.score, {}, source);
}

/** CONSEIL DE BORD hebdomadaire (#229) : phase `choix` de la paie (aucune mutation), puis `bilan` du recalcul de Moral, que
 *  la fenêtre montre une fois tombés les dés de ses facteurs (`jaugesALaPorte.ts`). Ancré au navire de campagne unique. */
export interface PendingCouncil extends PendingBase {
  /** Jour de campagne au franchissement de semaine (source de la semaine recalculée). */
  today: number;
  /** Barème hebdomadaire (solde régulière due, sous de cuivre) — base des montants offerts. */
  wageBrass: number;
  phase: 'choix' | 'bilan';
  /** bilan : id du facteur de paie retenu. */
  decision?: string;
  /** bilan : semaines réglées par la décision (`semainesDuConseil` à l'arrêt de la paie). */
  semaines?: number;
  /** bilan : procès-verbal des jets de Moral (un par facteur). */
  results?: NightEntry[];
  /** bilan : le Moral avant le recalcul. */
  before?: number;
}

/** Résultat PUR d'une semaine d'entretien du navire (paie + recalcul du Moral). */
export interface VesselWeekOutcome {
  /** Navire mis à jour (recalcul du Moral ouvert, `wagesOwed` cumulé). */
  vessel: CampaignVessel;
  /** La PAIE de la semaine : le montant versé (0 au choix gratuit), ou le refus des bourses ; `null` sans équipage
   *  salarié. */
  paie: { valeur: number } | { refus: RaisonDuRefus } | null;
  /** Solde EFFECTIVEMENT versée cette semaine (sous de cuivre). */
  costBrass: number;
  /** Le recalcul du Moral : les facteurs déjà comptés, et ceux dont le dé se tire à la porte. */
  recalcul: RecalculDeJauge;
}

/**
 * Cœur PUR de l'entretien HEBDOMADAIRE du navire de campagne (MDG 14), à l'échéance `quand` : PAIE de l'équipage salarié selon
 * la DÉCISION `decision` (id d'un facteur de `paies`, ou null = pas d'équipage salarié) PUIS recalcul du Moral, ouvert.
 * Ne lit ni ne mute le store — prend le navire + les porteurs dont les bourses paient (leur verdict :
 * `refusDesPorteurs`), renvoie le navire + le coût à débiter (`costBrass`) + la paie + le recalcul ouvert ; le DÉBIT
 * de groupe (gages, sans bénéficiaire unique) est appliqué par l'appelant via `payerLesGages`. La solde =
 * `payChoiceCostBrass(barème, decision)` ; un choix GRATUIT, ou un groupe insolvable qui s'y replie, cumule la solde due dans
 * `wagesOwed`. Le facteur de paie et ceux de la `situation` de la semaine (`facteursDeSituation`, calculés par l'appelant)
 * jouent avec les facteurs notés. MDG 14 l.143, l.172, l.208 ; #216/#229/#4058.
 */
export function resolveVesselWeek(vessel: CampaignVessel, porteurs: readonly Combatant[], decision: string | null, quand: number, situation: readonly string[], cat: Catalogue = catalogueDuProcessus()): VesselWeekOutcome {
  const wageBrass = weeklyCrewWageBrass(vessel.crew, cat);
  let paidFactor: string | null = null;
  let paie: VesselWeekOutcome['paie'] = null;
  let costBrass = 0;
  let wagesOwed = vessel.wagesOwed ?? 0;
  if (wageBrass > 0 && decision && isPayChoice(decision, cat)) {
    if (isFreePayChoice(decision, cat)) {
      paidFactor = decision;
      wagesOwed += wageBrass;
      paie = { valeur: 0 };
    } else {
      costBrass = payChoiceCostBrass(wageBrass, decision, cat);
      const refus = refusDesPorteurs(porteurs, fromBrass(costBrass));
      if (!refus) {
        paidFactor = decision;
        paie = { valeur: costBrass };
      } else {
        // Bourse insuffisante → repli sur le choix GRATUIT du registre + dette (défaut de la cadence
        // auto ; en Conseil de bord manuel l'option non payable est désactivée, ce repli ne s'y produit pas).
        paidFactor = freePayChoiceId(cat);
        costBrass = 0;
        wagesOwed += wageBrass;
        paie = { refus };
      }
    }
  }
  const jauge = jaugeDuMoral(cat);
  const avant = etatDeLaJauge(vessel.jauges, jauge);
  const recalcul = recalculer(avant, jauge, [...(paidFactor ? [paidFactor] : []), ...situation], quand);
  const newVessel: CampaignVessel = {
    ...vessel,
    jauges: { ...vessel.jauges, [jauge.id]: recalcul.etat },
    ...(wagesOwed ? { wagesOwed } : {}),
  };
  return { vessel: newVessel, paie, costBrass, recalcul: { ...recalcul, jauge, avant: avant.score } };
}

/** Décision de paie PAR DÉFAUT de la cadence auto (#216) : paie RÉGULIÈRE dès qu'il y a un équipage
 *  salarié — `resolveVesselWeek` bascule seul sur le repli « bourse insuffisante » (dette) si besoin ;
 *  null sans équipage salarié. PUR. */
function defaultPayDecision(wageBrass: number, cat: Catalogue): string | null {
  return wageBrass > 0 ? recommendedPayChoiceId(cat) : null;
}

/** Les échéances du Moral que `vessel` a franchies à l'entretien du jour `today`. MDG 14 l.143 */
const semainesDues = (vessel: CampaignVessel, today: number, cat: Catalogue): number[] => {
  const jauge = jaugeDuMoral(cat);
  return echeancesDeLaJauge(etatDeLaJauge(vessel.jauges, jauge), jauge, today * MINUTES_PER_DAY, cat);
};

/**
 * Entretien HEBDOMADAIRE du navire de campagne (MDG 14) — appelé par `upkeep.ts` (site UNIQUE) à chaque entretien,
 * règle les semaines franchies depuis le dernier recalcul (`semainesDues`), et les autres jauges du navire à leurs propres
 * échéances (`reglerLesAutresJauges`). CADENCE-AWARE (#229) : quand un humain est à la barre
 * (cadence Manuelle ou Rapide, MyEdO/game#7854) et qu'un vrai choix de paie existe (équipage salarié), la décision REMONTE en CONSEIL DE
 * BORD (modale `pendingCouncil`) — aucune mutation ici, le recalcul se joue à la validation du joueur. Il n'y
 * a pas de combattant « navire » à piloter → le prédicat de contrôle canonique se réduit à la cadence
 * (`cadenceAutoCombat`). En combat, jamais
 * de conseil (repli auto silencieux). Cadence auto / pas d'équipage salarié → recalcul immédiat, régulière par
 * défaut (#216). Chaque semaine franchie se règle (`reglerLesSemaines`) ; un Conseil en cours vaut pour les semaines
 * qui passent pendant qu'il siège (bloc étendu en phase `choix`, reprises au prochain entretien en phase `bilan`).
 * Renvoie le journal (vide si aucune semaine franchie / conseil convoqué / pas de navire) ; les dés des facteurs vont à
 * `defer`.
 */
export function tickCampaignVesselWeek(get: Get, set: SetFn, today: number, defer: (de: DeDuRecalcul) => void): EntreeDuJournal[] {
  const lignes = reglerLesAutresJauges(get, set, today, defer);
  const { vessel, catalogue } = get();
  if (!vessel || !semainesDues(vessel, today, catalogue).length) return lignes;
  const conseil = get().pendingCouncil;
  if (conseil) {
    if (conseil.phase === 'choix') set({ pendingCouncil: { ...conseil, today } });
    return lignes;
  }
  const wageBrass = weeklyCrewWageBrass(vessel.crew, catalogue);
  if (!cadenceAutoCombat() && wageBrass > 0 && !get().battle) {
    set({ pendingCouncil: { today, wageBrass, phase: 'choix' } });
    return lignes;
  }
  return [...lignes, ...reglerLesSemaines(get, set, defaultPayDecision(wageBrass, catalogue), today, defer)];
}

/** Ouvre à leurs échéances le recalcul des jauges du navire de campagne autres que le Moral, leurs dés à `defer` ; rend leurs
 *  faits. */
function reglerLesAutresJauges(get: Get, set: SetFn, today: number, defer: (de: DeDuRecalcul) => void): EntreeDuJournal[] {
  const { vessel, catalogue } = get();
  if (!vessel) return [];
  const { portees, recalculs } = reglerLesJauges(
    jaugesDuPorteur('navire', catalogue).filter((j) => j.id !== jaugeDuMoral(catalogue).id), vessel.jauges, today * MINUTES_PER_DAY, catalogue,
  );
  if (!recalculs.length) return [];
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire de campagne');
  set({ vessel: { ...vessel, jauges: portees } });
  recalculs.flatMap(desDuRecalcul).forEach(defer);
  return recalculs.flatMap((r) => faitsDuRecalcul(coque, r));
}

/** Semaines que le Conseil de bord en phase `choix` règle d'une décision : celles que dit `semainesDues` à son jour. */
export function semainesDuConseil(s: Jeu & Partial<CatalogueDeLaPartie>): number {
  const p = s.pendingCouncil;
  return p && s.vessel ? semainesDues(s.vessel, p.today, catalogueDu(s)).length : 0;
}

/** Les facteurs de Moral que suscite la situation du navire de campagne de coque `coque` : une maladie qui y fait rage
 *  (`maladieFaitRage`), des présents sous son minimum requis (`effectifDuNavire`), le nombre de ses officiers parmi ses inscrits
 *  (`facteursDeLEncadrement`). MDG 14 l.55, l.143, l.154, l.160, l.169, l.172, l.178 */
function facteursDeSituation(get: Get, set: SetFn, coque: Combatant): string[] {
  const { party, vessel, catalogue } = get();
  const { minimum, presents } = effectifDuNavire(get, coque, []);
  const malade = maladieFaitRage(party, porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER)?.porteur, catalogue);
  return [
    ...(malade ? facteursDuConstat((fait) => fait === 'maladie', catalogue) : []),
    ...(presents < minimum ? facteursDuConstat((fait) => fait === 'manqueDeBras', catalogue) : []),
    ...facteursDeLEncadrement(inscritsDuBord({ vessel }), party, catalogue),
  ];
}

/** Le constat du bord que fait la relâche à terre, accordée ou refusée. MDG 14 l.159, l.167 */
export const constatDeLaRelache = (accordee: boolean): ConstatDuBord => (accordee ? 'relacheAccordee' : 'relacheRefusee');

/** `vessel`, les facteurs que suscite `constat` notés à son prochain recalcul du Moral. MDG 14 l.143 */
export function noterLeConstat(vessel: CampaignVessel, constat: ConstatDuBord, cat: Catalogue): CampaignVessel {
  const jauge = jaugeDuMoral(cat);
  const moral = facteursDuConstat((fait) => fait === constat, cat).reduce((e, id) => noterLeFacteur(e, jauge, facteurDeLaJauge(jauge, id)), etatDeLaJauge(vessel.jauges, jauge));
  return { ...vessel, jauges: { ...vessel.jauges, [jauge.id]: moral } };
}

/** Règle chaque semaine due au jour `today` (`semainesDues` ; MDG 14 l.143, l.293-302) : une solde et un
 *  recalcul du Moral par semaine, sous la même `decision`, ses dés à `defer`. Débite le groupe semaine après semaine (la solvabilité de
 *  chaque semaine lit la bourse restante). Renvoie les lignes du bloc. */
function reglerLesSemaines(get: Get, set: SetFn, decision: string | null, today: number, defer: (de: DeDuRecalcul) => void): EntreeDuJournal[] {
  const { vessel: navire, catalogue } = get();
  let vessel = garanti(navire, today, 'navire de campagne');
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire de campagne');
  const situation = facteursDeSituation(get, set, coque);
  const lignes: EntreeDuJournal[] = [];
  for (const quand of semainesDues(vessel, today, catalogue)) {
    const out = resolveVesselWeek(vessel, porteursDeLaCotisation(get()), decision, quand, situation, catalogue);
    if (out.costBrass > 0) payerLesGages(get, set, fromBrass(out.costBrass), { libelle: t('bourse.source.equipage') });
    vessel = out.vessel;
    set({ vessel });
    const { paie } = out;
    if (paie) lignes.push(...('refus' in paie ? [entreeDeRefus(paie.refus)] : []), entreeDeFait(coque, faitDeGages(coque, 'refus' in paie ? 0 : paie.valeur)));
    lignes.push(...faitsDuRecalcul(coque, out.recalcul));
    desDuRecalcul(out.recalcul).forEach(defer);
  }
  return lignes;
}

/** Une entrée de procès-verbal (`NightEntry`) par fait `jauge` d'un facteur de Moral de `entrees` — non-d100 (dés signés
 *  `+2d10`), donc ligne de PV LECTURE SEULE (le recalcul de Moral n'est pas un Test influençable par la Chance). #229 */
function factorLedger(entrees: readonly EntreeDuJournal[], rang = 0): NightEntry[] {
  return entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'jauge' && e.fait.facteur ? [{ e, fait: e.fait, facteur: e.fait.facteur }] : []))
    .map(({ e, fait, facteur }, i) => ({ id: `council-factor-${rang + i}`, icon: 'scenario/naval', label: facteur.nom, issue: [e], tone: tonDuFait(fait) }));
}

/**
 * CONSEIL DE BORD — le joueur ARRÊTE la paie du bloc de semaines franchies (#229, #1652). Phase `choix` (aucune
 * mutation encore) → `fenetreChoisir('conseil', 'paie', decision)` règle chaque semaine du bloc sous cette décision
 * (`reglerLesSemaines`, partagé avec la cadence auto : une solde et un recalcul par semaine, une ligne de solde par
 * semaine au journal), bascule en phase `bilan` et ouvre les dés du recalcul, que `noterAuConseil` porte au procès-verbal. Le verbe n'admet qu'un choix que `refusDeChoixDePaie` ouvre (`OUVERTS_DU_CHOIX`) ; le choix
 * GRATUIT reste toujours offert.
 */
function arreterLaPaie(get: Get, set: SetFn, decision: string): void {
  const s = get();
  const p = garanti(s.pendingCouncil, decision, 'Conseil de bord');
  if (!s.vessel) return;
  const semaines = semainesDuConseil(s);
  const before = scoreDuMoral(s.vessel.jauges, catalogueDu(s));
  const des: DeDuRecalcul[] = [];
  const lignes = reglerLesSemaines(get, set, decision, p.today, (de) => des.push(de));
  set({ pendingCouncil: { ...p, phase: 'bilan', decision, semaines, before, results: factorLedger(lignes) } });
  get().ecrireAuJournal(lignes);
  ouvrirLeRecalculDuNavire(get, set, des);
}

/** Porte au procès-verbal du Conseil en phase `bilan` les facteurs de jauge que disent `entrees`. #229 */
export function noterAuConseil(get: Get, set: SetFn, entrees: readonly EntreeDuJournal[]): void {
  const { pendingCouncil: p } = get();
  if (p?.phase !== 'bilan') return;
  const results = p.results ?? [];
  set({ pendingCouncil: { ...p, results: [...results, ...factorLedger(entrees, results.length)] } });
}

/** Les choix de paie que `fenetreChoisir('conseil', 'paie', …)` accepte : ceux du registre (`payChoices`) dont la bourse du groupe couvre la
 *  solde de tout le bloc (`semainesDuConseil`), le choix gratuit compris. Vide hors phase `choix` du Conseil. #229 */
export function choixDePaieOuverts(s: Jeu & Partial<CatalogueDeLaPartie>): string[] {
  const p = s.pendingCouncil;
  if (!p || p.phase !== 'choix' || !s.vessel) return [];
  const semaines = semainesDuConseil(s);
  const cat = catalogueDu(s);
  return payChoices(cat).map((c) => c.factorId).filter((id) => isFreePayChoice(id, cat) || !refusDuMontant(s, fromBrass(semaines * payChoiceCostBrass(p.wageBrass, id, cat))));
}

/** Refus d'un choix de paie du Conseil : la bourse ne couvre pas ce choix ; `null` sinon. Lu par le choix de la paie
 *  (`OUVERTS_DU_CHOIX`), que `refusDuChoix` refuse d'abord à un invité. #229 */
export function refusDeChoixDePaie(s: Jeu & Partial<CatalogueDeLaPartie>, decision: string): RaisonDuRefus | null {
  return choixDePaieOuverts(s).includes(decision) ? null : { motif: 'paieHorsBourse' };
}

/** Le genre de l'étape-jet d'une chanson de marin. MDG 09 l.36 */
export const CHANSON_KIND = 'chansonDeMarin';

/** L'étape de chanson courante, son dé à jeter. */
export function etapeDeLaChanson(s: Pick<Jeu, 'pendingCascade'>): CascadeStep | undefined {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.kind === CHANSON_KIND && !etape.result ? etape : undefined;
}

/** Les chansons que `chanteur` connaît (`knownShanties`) et que le catalogue porte. MDG 09 l.32 */
export const chansonsConnues = (chanteur: Combatant, cat: Catalogue): string[] => knownShanties(chanteur, cat).filter((id) => entreeDe('seaShanties', id, cat));

/** Les chansons que le réglage `cascade.chanson` accepte : celles que connaît le chanteur de l'étape courante
 *  (`etapeDeLaChanson`). MDG 09 l.32-40 */
export function chansonsDuChanteur(s: Jeu & Partial<CatalogueDeLaPartie>): string[] {
  const chanteur = inBattleId(s.battle, etapeDeLaChanson(s)?.actorId ?? '');
  return chanteur ? chansonsConnues(chanteur, catalogueDu(s)) : [];
}

/** Le rôle tenu par défaut par un membre de l'équipage sans autre poste. MDG 14 l.15 */
export const roleParDefaut = (cat: Catalogue) => collectionDuCatalogue('crewRoles', cat).find((r) => r.parDefaut);

/** Les postes du bord dans leur ordre : les registres de l'équipage par rôle (`REGISTRES_DU_BORD`), chaque inscrit à son
 *  rôle. MDG 14 l.293-302 */
const inscritsDuBord = (s: { vessel: Pick<CampaignVessel, RegistreDuBord> | null }) => REGISTRES_DU_BORD.flatMap((registre) => (s.vessel?.[registre] ?? []).map((h: CrewHireATerme) => ({ ...h, registre })));

/** Le nombre d'inscrits aux registres du bord. MDG 14 l.293-302 */
export const nombreDInscrits = (vessel: Pick<CampaignVessel, RegistreDuBord>): number => inscritsDuBord({ vessel }).reduce((n, h) => n + h.count, 0);

/** Le dé qui désigne `k` marins perdus parmi les inscrits (`postesPerdus`) ; `undefined` quand il n'y a rien à départager.
 *  MDG 15 l.160, l.244 */
export function deDesPostesPerdus(s: Pick<Jeu, 'vessel'>, k: number): DiceSpec | undefined {
  const postes = inscritsDuBord(s).filter((h) => h.count > 0);
  const n = postes.reduce((total, h) => total + h.count, 0);
  return k > 0 && k < n && postes.length > 1 ? { n: 1, sides: n } : undefined;
}

/** Les `k` rangs distincts que la `face` d'un dé à `n` faces désigne parmi `n`, à intervalle égal depuis elle ; tous quand `k` les
 *  vaut. PUR. */
export function rangsTires(n: number, k: number, face = 1): number[] {
  const tires = Math.min(k, n);
  return Array.from({ length: tires }, (_, j) => (face - 1 + Math.floor((j * n) / tires)) % n);
}

/** Les postes des `k` marins perdus que désigne la `face` du dé (`deDesPostesPerdus`), dans l'ordre
 *  des registres (`rangsTires`), chaque inscrit à la même chance. MDG 15 l.160, l.244 */
export function postesPerdus(s: Pick<Jeu, 'vessel'>, k: number, face = 1): PosteDInscrit[] {
  return rangsTires(s.vessel ? nombreDInscrits(s.vessel) : 0, k, face).map((i) => posteDeLInscrit(s, i));
}

/** Le poste d'indice `i` parmi les inscrits aux registres dans leur ordre, chaque inscrit un poste, les blessés d'une ligne devant. MDG 14 l.293-302 */
export function posteDeLInscrit(s: { vessel: Pick<CampaignVessel, RegistreDuBord> | null }, i: number): PosteDInscrit {
  let reste = i;
  for (const h of inscritsDuBord(s)) {
    if (reste < h.count) return { role: h.role, registre: h.registre, ...(h.jusqua === undefined ? {} : { jusqua: h.jusqua }), ...blessureAuRang(h.blessures, reste) };
    reste -= h.count;
  }
  return garanti<PosteDInscrit>(undefined, i, 'poste du bord');
}

/** Le membre du bord sans fiche d'indice `i` : les inscrits (`posteDeLInscrit`), puis les hommes de la troupe du groupe.
 *  MDG 14 l.15, l.293-302 */
export function posteDuMembre(s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe'>, i: number): PosteDuBord {
  let reste = i - (s.vessel ? nombreDInscrits(s.vessel) : 0);
  if (reste < 0) return posteDeLInscrit(s, i);
  const troupe = troupeDuGroupe(s);
  for (const { nombre, ...homme } of troupesDe(troupe)) {
    if (reste < nombre) return { homme: { ...homme, ...blessureAuRang(troupe?.[homme.poste]?.find((x) => x.id === homme.id)?.blessures, reste) } };
    reste -= nombre;
  }
  return garanti<PosteDuBord>(undefined, i, 'membre de la troupe à bord');
}

/** Ce qu'il reste de Blessures à qui tient le rang `i` d'une ligne, ses blessés devant. */
const blessureAuRang = (blessures: readonly number[] | undefined, i: number): { blessure?: number } =>
  (blessures && i < blessures.length ? { blessure: blessures[i] } : {});

/** Ce qu'il reste de Blessures au membre du bord au `poste`, `undefined` quand aucune ne lui manque. */
export const blessureDuMembre = (poste: PosteDuBord): number | undefined => ('homme' in poste ? poste.homme : poste).blessure;

/** Les membres du bord sans fiche : les inscrits et la troupe du groupe, chacun à son poste. MDG 14 l.293-302 */
export const membresSansFiche = (s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe' | 'party'>): PosteDuBord[] => {
  const { crew, troupe } = shipboardSouls(s);
  return Array.from({ length: crew + troupe }, (_, i) => posteDuMembre(s, i));
};

/** Ceux d'entre eux que les Éclats peuvent atteindre, ceux à 0 Blessure exceptés (`exposedCrew`). MDG 13 l.582, l.666 */
export const membresExposes = (s: Parameters<typeof membresSansFiche>[0]): PosteDuBord[] => membresSansFiche(s).filter((p) => blessureDuMembre(p) !== 0);

/** Ce qu'il reste de Blessures à chaque blessé des inscrits et de la troupe du groupe. */
const blessuresDuBord = (s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe'>): number[] => {
  const troupe = troupeDuGroupe(s);
  return [...inscritsDuBord(s), ...POSTES_DU_LIEU.flatMap((p) => troupe?.[p] ?? [])].flatMap((l) => l.blessures ?? []);
};

function modifierUnRegistre(
  vessel: CampaignVessel, { role: roleId, registre, jusqua, blessure }: PosteDInscrit, compte: number, entres?: readonly number[],
): CampaignVessel {
  return { ...vessel, [registre]: ajouterAuRoster(vessel[registre], roleId, compte, jusqua, { sorti: blessure, entres }).filter((h) => h.count > 0) };
}

/** Il reste `reste` Blessures au membre du bord au `poste`, `undefined` : aucune ne lui manque. LDB 18 l.294-296 */
export function noterLaBlessure(get: Get, set: SetFn, poste: PosteDuBord, reste: number | undefined): void {
  const { vessel, compagnieDuGroupe } = get();
  if ('homme' in poste) changerLaCompagnie(set, compagnieDuGroupe, (c) => ({ ...c, effectif: avecLeBlesse(c.effectif ?? {}, poste.homme, reste) }));
  else set({ vessel: modifierUnRegistre(garanti(vessel, poste.role, 'navire du blessé'), poste, 0, reste === undefined ? [] : [reste]) });
}

/** Inscrit au registre `crew` du navire de campagne jusqu'à `demandes` recrues au rôle `roleId`, bornées aux
 *  `postesRecrutables`. MDG 12 l.21 ; MDG 14 l.293-302 */
export function inscrireLesRecrues(
  s: CarrierStateSlice, roleId: string, demandes: number, catalogue: Catalogue = catalogueDuProcessus(),
): { vessel: CampaignVessel; admis: number } {
  const vessel = garanti(s.vessel, 'vessel', 'navire de l’embauche');
  const admis = Math.min(Math.floor(demandes), postesRecrutables(s, catalogue));
  if (admis <= 0) return { vessel, admis: 0 };
  return { vessel: modifierUnRegistre(vessel, { role: roleId, registre: 'crew' }, admis), admis };
}

/** L'équipage perd `delta` inscrits (gagne, négatif) : une perte se borne aux inscrits, aux postes de
 *  `selection` ; un gain aux `postesRecrutables`, inscrit au poste `selection`. La seule couture d'une variation
 *  d'effectif, qui la dit en UN fait `equipage` de `raison` sur la coque du navire de campagne (`navireVise`), sous la
 *  `source` qui le fait varier. MDG 12 l.21 ; MDG 14 l.192-202, l.293-302 ; MDG 15 l.160-164, l.244, l.256 */
export function applyVesselCrewLoss(
  get: Get,
  set: SetFn,
  delta: number,
  selection: PosteDInscrit | { postes: readonly PosteDInscrit[] },
  raison: RaisonDEquipage,
  source?: SourceDuFait,
): { applique: Applique; variation: number } {
  const etat = get();
  const { vessel, catalogue } = etat;
  if (!delta || !vessel) return { applique: [], variation: 0 };
  const variation = delta > 0 ? Math.min(delta, nombreDInscrits(vessel)) : -Math.min(-delta, postesRecrutables(etat, catalogue));
  if (!variation) return { applique: [], variation };

  let suivant: CampaignVessel = vessel;
  if ('postes' in selection) {
    for (const poste of selection.postes.slice(0, variation)) suivant = modifierUnRegistre(suivant, poste, -1);
  } else {
    suivant = modifierUnRegistre(suivant, selection, -variation);
  }
  const { formation: _apprise, ...sansFormation } = suivant;
  const instruit = nombreDInscrits(suivant) ? suivant : sansFormation;
  const apres = nombreDInscrits(suivant) || shipboardSouls(etat).troupe ? instruit : avecLEquipage(instruit, undefined);
  set({ vessel: apres });
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire de campagne');
  const role = 'role' in selection
    ? { role: { id: selection.role, nom: dataLabel(garanti(entreeDe('crewRoles', selection.role, catalogue), selection.role, 'rôle d’équipage').label) } } : {};
  const solde = raison === 'recrue' || raison === 'congedie' ? { solde: weeklyCrewWageBrass(get().vessel?.crew, catalogue) } : {};
  const terme = raison === 'recueilli' && 'role' in selection && selection.jusqua !== undefined ? { jusqua: selection.jusqua } : {};
  return { applique: [entreeDeFait(coque, faitDEquipage(coque, raison, -variation, espacesDEquipageOccupes(get(), apres, catalogue), effectifNominal(vessel, catalogue), { ...role, ...solde, ...terme }), source)], variation };
}

/** Les recueillis sans solde dont `echu` juge le terme (`jusqua`, absent jusqu'au prochain port) atteint rejoignent `crew`
 *  pour une paie normale, les autres restent : rend le fait `engage` sur la coque du navire de campagne.
 *  MDG 15 l.160, l.164 */
export function engagerLesRecueillis(get: Get, set: SetFn, echu: (jusqua: number | undefined) => boolean): EntreeDuJournal[] {
  const { vessel, catalogue } = get();
  const recueillis = vessel?.recueillisSansSolde ?? [];
  if (!vessel || !recueillis.length) return [];
  const engages = recueillis.filter((h) => echu(h.jusqua));
  const restent = recueillis.filter((h) => !echu(h.jusqua));
  const { recueillisSansSolde: _r, ...reste } = vessel;
  const crew = engages.reduce((roster, h) => ajouterAuRoster(roster, h.role, h.count, undefined, { entres: h.blessures }), vessel.crew ?? []);
  const apres = { ...reste, ...(engages.length ? { crew } : {}), ...(restent.length ? { recueillisSansSolde: restent } : {}) };
  set({ vessel: apres });
  const n = engages.reduce((s, h) => s + h.count, 0);
  const coque = navireVise(get())?.coque;
  return coque && n ? [entreeDeFait(coque, faitDEquipage(coque, 'engage', n, espacesDEquipageOccupes(get(), apres, catalogue), effectifNominal(vessel, catalogue)))] : [];
}

/** Le porteur de la fiche d'un membre du bord au `poste` : le profil de son rôle (`CrewRoleData.profil`), ou celui de l'homme
 *  de la troupe. MDG 14 l.305-380 */
export const porteurDuPoste = (poste: PosteDuBord, cat: Catalogue): PorteurDeFiche =>
  ({ ref: 'homme' in poste ? poste.homme.id : garanti(entreeDe('crewRoles', poste.role, cat), poste.role, 'rôle d’équipage').profil.id });

/** Les Augmentations de `c` dans la Compétence `ref`, à sa Spécialisation. LDB 09 l.42 */
export const augmentationsEn = (c: Pick<Combatant, 'skills'>, ref: RefDesignee): number =>
  c.skills.find((k) => k.id === ref.id && memeSpecialisation(k.spec, ref.spec))?.advances ?? 0;

/** Les inscrits du bord, comptés par rôle. MDG 14 l.293-302 */
export function inscritsParRole(vessel: Pick<CampaignVessel, RegistreDuBord>): Map<string, number> {
  const parRole = new Map<string, number>();
  for (const { role, count } of inscritsDuBord({ vessel })) parRole.set(role, (parRole.get(role) ?? 0) + count);
  return parRole;
}

/** Le membre du bord au `poste` comme combattant, blessé comme son registre le dit, aux dés de `des`, en camp `pnj`, sans case, au profil de `porteurDuPoste` : un
 *  inscrit nommé par son rôle, la Navigation que son profil laisse au choix étant celle du navire, fort de ce que l'équipage a
 *  appris (`CampaignVessel.formation`) ; un homme de la troupe par son profil. MDG 14 l.305-380 ; MDG 15 l.295-299 */
export function membreDuBord(s: Pick<Jeu, 'vessel'> & Partial<CatalogueDeLaPartie>, poste: PosteDuBord, id: string, des: SourceDeDes): Combatant {
  const cat = catalogueDu(s);
  const nom = 'homme' in poste ? garanti(entreeDe('creatures', poste.homme.id, cat), poste.homme.id, 'profil d’un homme de la troupe').label
    : garanti(entreeDe('crewRoles', poste.role, cat), poste.role, 'rôle d’équipage').label;
  const navire = 'homme' in poste ? null : s.vessel;
  const membre = pnjSansCase(porteurDuPoste(poste, cat), id, nom, des, cat, navire ? propulsionsDuNavire(navire.vehicleId, navire.upgrades, undefined, cat).map((p) => p.competence) : []);
  for (const { advances, plafond, ...skill } of navire?.formation ?? []) {
    const gain = Math.min(advances, plafond - augmentationsEn(membre, skill));
    if (gain > 0) augmenterLaCompetence(membre.skills, skill, gain, cat);
  }
  const { blessure } = 'homme' in poste ? poste.homme : poste;
  if (blessure !== undefined) membre.wounds = { ...membre.wounds, current: Math.min(blessure, membre.wounds.max) };
  return membre;
}

/** Chaque blessé des inscrits et de la troupe du groupe se repose `jours` jours et retrouve à chacun son Bonus d'Endurance ; guéri, il
 *  quitte les blessés de sa ligne. Rend ses entrées. LDB 18 l.296 ; CRB 038 l.13 */
export function reposerLesBlesses(get: Get, set: SetFn, jours: number): Applique {
  const s = get();
  const { catalogue: cat } = s;
  const a: Applique = [];
  const gens = (s.vessel ? nombreDInscrits(s.vessel) : 0) + nombreDHommes(troupeDuGroupe(s));
  const blesses = Array.from({ length: gens }, (_, i) => posteDuMembre(s, i)).filter((p) => ('homme' in p ? p.homme : p).blessure !== undefined);
  for (const poste of blesses) {
    const membre = membreDuBord(s, poste, 'membre-au-repos', sourceDeLaGraine);
    for (let j = 0; j < jours; j++) {
      const manque = membre.wounds.max - membre.wounds.current;
      applyRecoveryDay(membre, null, a, cat, { journeesDeRepos: 1, ...(momentDeLaRecuperation(cat) === 'finDuJour' ? { blessuresARecuperer: manque } : {}) });
    }
    noterLaBlessure(get, set, poste, membre.wounds.current < membre.wounds.max ? membre.wounds.current : undefined);
  }
  return a;
}

/** Un membre du bord au `poste` meurt : son registre perd une personne à son rôle (`applyVesselCrewLoss`), ou la troupe du
 *  groupe un homme (`perdreUnHomme`). Rend son fait `equipage`. LDB 18 l.34 ; MDG 14 l.293-302 */
export function perdreUnMembreDuBord(get: Get, set: SetFn, poste: PosteDuBord): Applique {
  if (!('homme' in poste)) return applyVesselCrewLoss(get, set, 1, poste, 'mort').applique;
  perdreUnHomme(get, set, get().compagnieDuGroupe, poste.homme);
  const etat = get();
  const vessel = garanti(etat.vessel, poste.homme.id, 'navire du mort');
  const { crew, troupe } = shipboardSouls(etat);
  if (!(crew + troupe)) set({ vessel: avecLEquipage(vessel, undefined) });
  const coque = garanti(navireVise(etat)?.coque, vessel.vehicleId, 'coque du navire de campagne');
  return [entreeDeFait(coque, faitDEquipage(coque, 'mort', -1, espacesDEquipageOccupes(etat, vessel, etat.catalogue), effectifNominal(vessel, etat.catalogue)))];
}

/** Le jet de d100 auquel, ou en dessous duquel, un membre de l'équipage déserte à la relâche accordée : le plus haut
 *  `desertionALaRelache` des paliers que tient `vessel`, 0 sans aucun. MDG 14 l.196, l.202 */
export const seuilDeDesertion = (vessel: CampaignVessel, cat: Catalogue): number =>
  Math.max(0, ...passifsDesJauges('navire', vessel.jauges, cat).flatMap((op) => (op.op === 'desertionALaRelache' ? [op.seuil] : [])));

/** Les dés de la désertion à la relâche à terre accordée : un d100 par membre de l'équipage présent, au seuil
 *  `seuilDeDesertion`. `undefined` quand personne ne déserte à ce Moral. MDG 14 l.187-202 */
export function desDeLaDesertion(get: Get): { spec: DiceSpec; chacunSous: number } | undefined {
  const { vessel, catalogue } = get();
  const chacunSous = vessel ? seuilDeDesertion(vessel, catalogue) : 0;
  const presents = shipboardSouls(get()).crew;
  return chacunSous && presents ? { spec: { n: presents, sides: 100 }, chacunSous } : undefined;
}

/** Les membres de l'équipage aux `rangs` désertent : leurs postes sont perdus. MDG 14 l.187-202 */
export function deserter(get: Get, set: SetFn, rangs: readonly number[]): Applique {
  const vessel = garanti(get().vessel, 'desertion', 'navire de campagne');
  const postes = rangs.map((i) => posteDeLInscrit({ vessel }, i));
  return postes.length ? applyVesselCrewLoss(get, set, postes.length, { postes }, 'desertion').applique : [];
}

/** Le choix du Conseil de bord (`CorpsDesChoix`) : la paie de la semaine. #229 */
export function choixDeLEquipage(get: Get, set: SetFn) {
  return { conseil: { paie: (decision) => arreterLaPaie(get, set, decision) } } satisfies Partial<CorpsDesChoix>;
}

/** Le Conseil de bord se lève au bilan (`MODAL_DEFS.conseil.sortieFermee`) : le recalcul a déjà été appliqué à la
 *  validation de la paie. #229 */
export function sortiesDeLEquipage(_get: Get, set: SetFn) {
  return { conseil: () => set({ pendingCouncil: null }) } satisfies Partial<SortiesDeFenetre>;
}

export function creerActionsDeLEquipage(get: Get, set: SetFn) {
  return {
    affecterAuRoleABord: (crewId, role) => set((s) => ecrireActeur(s, crewId, (c) => ({ ...c, shipRole: role || undefined }))),
    affecterALaStation: (crewId, station) => {
      set((s) => ecrireLePorteur(s, crewId, (c) => ({ ...c, station: station || undefined })));
      const { battle, forgerUnId, catalogue } = get();
      const c = inBattleId(battle, crewId);
      if (!battle || !c) return;
      const a = accorderLaStation(battle.combatants, c, { idNeuf: forgerUnId, catalogue });
      if (a.length) journaliser(get, set, a, 'etat', { actorId: crewId });
    },
    approvisionnerLaPiece: (posteUid, ammoUid) => {
      const { battle: b, catalogue } = get();
      const poste = b && posteDeLaBataille(posteUid, b.combatants)?.poste;
      if (!b || !poste) return;
      // Le poste est PARTAGÉ par référence avec `mannedPoste` du chef (serveChef) → muter la même instance
      // suffit ; le `set` re-render (pattern combat : mutation + refresh). Le CHEF qui la sert lit la pièce par son
      // arme : la décharge lui ôte aussi son coup (`dechargerApresUsage`).
      const chef = poste.crewIds?.[0] ? inBattleId(b, poste.crewIds[0]) : undefined;
      const gun = chef?.mannedPoste === poste ? chef.weapons.find((w) => w.uid === poste.item.uid) : undefined;
      const resolveTrapping = (id: string) => entreeDe('trappings', id, catalogue);
      if (choisirLaMunition(resolveTrapping, gun ? chef : undefined, gun, ammoUid ?? undefined, poste, catalogue)) {
        dechargerApresUsage(resolveTrapping, gun ? chef : undefined, gun, poste, b.combatants, catalogue);
      }
      set({ battle: { ...b } });
    },
  } satisfies FabriqueDuNoyau;
}
