/** L’altitude d’un aéronef en bataille : ce qu’il perd, ce qu’il reprend, et la défense de son pilote. */
import { quitterLeTrajet } from './finDuTrajet';
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import type { Id } from '../data/schemas/grammaire/ref';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { deuxSensPossibles, effetDuVentEnVol, estUnAeronef, forceApresLaBascule, lignesDeDRDuPilote, navigationAerienne } from '../engine/airNavigation';
import { catalogueDu } from '../engine/catalogueDu';
import { substitutionJetee, type SubstitutionJetee } from '../engine/modeDeCombat';
import { cannotDefend } from '../engine/porteeDUnTest';
import { isOutOfAction } from '../engine/poseDesEtats';
import { cargoTotalEnc } from '../engine/cargo';
import { dawnMinute, duskMinute, isTravelDaylight, minutesUntilNext, MINUTES_PER_DAY } from '../engine/clock';
import { defenseDuVehicule, isVehicle, procedureDeLaVoie, voieEnVigueur } from '../engine/coque';
import { entreeDeFait, faitDeJauge, type Applique } from '../engine/faits';
import { entreeDeDonnee, entreeDeRefus } from '../engine/journal';
import { navigationFluviale } from '../engine/riverNavigation';
import { cargoOverload, type CargoOverload } from '../engine/seaVoyage';
import { campOf } from '../engine/relations';
import { tableDeLaCoque } from '../engine/shipBuild';
import { plafondEnVigueur } from '../engine/shipCritical';
import { membreAuTest, possesses } from '../engine/skills';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { bus, EVT } from './bus';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { accueilDuMonde } from './sequenceOuverte';
import { jouerLaJournee } from './piloteDeCascade';
import { pushStep, type CascadeApplier } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { TABLES as CRITIQUES } from './critiqueDeNavire';
import { ecraser } from './ecrasement';
import { touchActors } from './combatOrParty';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { prendreToutLeMouvement } from './mount';
import type { Echelle } from '../geometry/grid';
import type { Get, Set } from './flowTypes';
import { equipageApte, inBattleId } from './monde/combatants';
import { poserLAltitude, shipOfCrew } from './monde/shipPostes';
import { checkPartyWiped } from './partyWipe';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import { ouvrirLeRepos } from './ouvertureDuRepos';
import { placesOfKind } from './restFlow';
import { routeLieu } from './lieuDuRepos';
import { accosterLeTrajet, trajetDuPlan } from './etatDeLaDescente';
import { lignesDuJour } from './perilsDuFleuve';
import { etapeDuChoixDeReparation } from './reparationEnRoute';
import { choiceStep, idDansLaSequence, ouvrirLEtape } from './rollSeam';
import { dieStep } from './etapesSansTest';
import { tableStep } from './etapesATable';
import { damageVesselHull } from './voyageEnMer/coque';
import { openSeaHalt } from './voyageEnMer/poursuite';
import { cloreLeTrajetPerdu } from './shipwreck';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { avancerLeTrajet } from './travelFlow';
import { type TravelPlan, type TravelRecapDay } from './devisDeTrajet';
import { traverseeCommandee } from './voyageCadence';
import { contenanceDuNavire } from '../engine/navalTraits';
import {
  apresAvoirTenu,
  apresLAtterrissage,
  apresLeDecollage,
  choisirLaPropulsion,
  competenceDePilotage,
  decideur,
  direPuis,
  effetDuVent,
  enjeu,
  estArrive,
  etapeDeRevue,
  GENRES_D_ETAPE,
  idDEtape,
  issueDuPilote,
  type JourDeVol,
  leJour,
  leVol,
  louvoyer,
  type MotifDAtterrissage,
  ouvrirLaTranche,
  patchJour,
  patchVol,
  plafondDuVol,
  prendreSonAltitude,
  revueDue,
  sePoser,
  type SuiteDeVol,
  suspendre,
  tenirLAir,
  tenirLaTranche,
  testDuPilote,
  volDeNuit,
  voler,
} from './airVoyageFlow';

// ── Vent ─────────────────────────────────────────────────────────────────────────────────────────

const VENTS = { volVentForce: 'windForces', volVentDirection: 'windDirections' } as const;
const libelleDuVent = { volVentForce: 'air.ventForce', volVentDirection: 'air.ventDirection' } as const;

type RangeeDuVent = { id: string; min: number; max: number; label: string };
const tableDuVent = (label: string, die: TableStepDef['die'], entrees: readonly RangeeDuVent[]): TableStepDef => ({
  label, die, rows: entrees.map(({ id, min, max, label: nom }) => ({ id, min, max, label: nom })),
  lines: (de) => [findTableEntry<RangeeDuVent>([...entrees], de).label],
});

/** Les rangées d'une revue du vent, puis celles du sens où il change : `change` et `forcit` disent ce qu'en fait le vol. EER 014 l.13 */
function rangeesDeRevue(cat: Catalogue) {
  const { windForces, windTickThreshold: seuil } = navigationFluviale(cat);
  const die = deDeLaTableTiree(windForces);
  return {
    die,
    revue: [
      { id: 'change', change: true, min: seuil, max: seuil, label: t('air.vent.change') }, { id: 'tient', change: false, min: seuil + 1, max: die.sides, label: t('air.vent.tient') },
    ],
    sens: [
      { id: 'forcit', forcit: true, min: 1, max: die.sides / 2, label: t('air.vent.forcit') }, { id: 'faiblit', forcit: false, min: die.sides / 2 + 1, max: die.sides, label: t('air.vent.faiblit') },
    ],
  };
}

/** Les tables du vent, keyées par leur genre d'étape : sa force et sa direction au départ, puis ce qu'une revue y change et
 *  dans quel sens ; aucune sur un catalogue sans vents. EER 014 l.13 ; MSRC 28 l.5-17 */
const tablesDuVent = memoParIdentite((cat: Catalogue) => {
  const fleuve = cat['river-navigation.json'];
  if (!fleuve) return new Map<string, TableStepDef>();
  const { die, revue, sens } = rangeesDeRevue(cat);
  return new Map<string, TableStepDef>([
    ...(Object.keys(VENTS) as (keyof typeof VENTS)[]).map((genre): [string, TableStepDef] => {
      const table = fleuve[VENTS[genre]];
      return [genre, tableDuVent(t(libelleDuVent[genre]), deDeLaTableTiree(table), table.entries)];
    }),
    ['volRevueDuVent', tableDuVent(t('air.revueDuVent'), die, revue)],
    ['volSensDuVent', tableDuVent(t('air.revueDuVent'), die, sens)],
  ]);
});

const etapeDuVent = (get: Get, genre: keyof typeof VENTS): BuiltCascadeStep =>
  garanti(tableStep({
    id: idDEtape(get, genre), kind: genre, label: t(libelleDuVent[genre]), icon: 'nautique/vent', worldOwner: true, table: { tableId: genre },
    stake: enjeu(genre === 'volVentForce' ? 'vol-vent-force' : 'vol-vent-direction', get().catalogue),
  }), genre, 'étape du vent');

/** Clôt la revue due, sur un vent qui tient (`forcit` absent) ou qui change d'un cran, puis mène à la suivante ou à ce que
 *  l'appareil fait de la tranche ; le guetteur qui a vu venir une tempête laisse se poser avant elle. EER 014 l.13, l.29 */
function apresLaRevue(get: Get, set: Set, forcit?: boolean): SuiteDeVol {
  const { catalogue } = get();
  const change = forcit !== undefined;
  patchVol(get, set, { revue: revueDue(get), ...(change ? { windForce: forceApresLaBascule(leVol(get).windForce, forcit, catalogue) } : {}) });
  patchJour(get, set, { allure: undefined, choisir: leJour(get).choisir || change });
  const vent = change ? direLeVent(get) : [];
  if (revueDue(get) !== undefined) return direPuis(vent, suspendre(etapeDeRevue(get, 'volRevueDuVent')));
  const { guet } = leJour(get);
  patchJour(get, set, { guet: undefined });
  return direPuis(vent, guet && effetDuVent(get).tempete ? suspendre(choixDuGuetteur(get)) : tenirLaTranche(get, set));
}

/** EER 014 l.29 */
const choixDuGuetteur = (get: Get): BuiltCascadeStep => garanti(choiceStep({
  id: idDEtape(get, 'volTempeteAvant'), kind: 'volTempeteAvant', icon: 'interface/attention', actorId: decideur(get), label: t('air.tempeteAnnoncee'),
  options: [
    { key: 'sePoser', label: t('air.sePoserAvant'), detail: t('air.detailSePoserAvant') },
    { key: 'continuer', label: t('air.continuer'), detail: t('air.detailContinuer') },
  ],
  defaultChoice: 'sePoser',
}), 'volTempeteAvant', 'choix du guetteur');

const direLeVent = (get: Get): Applique =>
  [entreeDeDonnee({ category: 'airNavigation', id: 'air-navigation' }, { nature: 'ventDuFleuve', force: leVol(get).windForce, direction: leVol(get).windDir })];

// ── Le jour, tranche à tranche ───────────────────────────────────────────────────────────────────

/** Résout UN jour de vol puis suspend sur la halte, ou arrive. Reprise au matin par `continueTravelAfterNight`. */
export function runAirDays(get: Get, set: Set): void {
  const plan = get().travelPlan;
  if (!plan?.air || plan.interrupted || get().pendingRest || get().pendingCascade) return;
  if (estEcrase(get())) return arreterLeVol(get, set);
  if (!trajetDuPlan(get)) { quitterLeTrajet(get, set, 'groupe'); return; }
  const { applique, insert } = ouvrirLeJour(get, set);
  if (applique.length) get().ecrireAuJournal([...applique]);
  if (insert.length) return void jouerLaJournee(get, set, insert, { title: t('air.titreDeLaJournee'), purpose: 'travelDay' }, traverseeCommandee(get()));
  if (!checkPartyWiped(get, set)) continueAirDayAfterCascade(get, set);
}

/** Ouvre le jour de vol, là où le précédent s'est achevé : il vole jusqu'à la prochaine aube quand deux pilotes se
 *  relaient, sinon les heures d'un seul, de jour. */
function ouvrirLeJour(get: Get, set: Set): SuiteDeVol {
  const { gameTime, catalogue, travelPlan } = get();
  const debut = Math.max(gameTime, leVol(get).jusqua ?? gameTime);
  const aube = debut + (minutesUntilNext(debut, dawnMinute(catalogue)) || MINUTES_PER_DAY);
  const quart = isTravelDaylight(debut, catalogue)
    ? Math.min(minutesUntilNext(debut, duskMinute(catalogue)), navigationAerienne(catalogue).heuresParPilote.heures * 60) : 0;
  const jour: JourDeVol = {
    debut, heure: debut, fin: volDeNuit(get()) ? aube : debut + quart, aube,
    kmFrom: travelPlan!.kmDone, tranches: [], retard: 0, choisir: true,
  };
  patchVol(get, set, { jour });
  const cloue: Applique = leVol(get).altitude === 0 && plafondDuVol(get()) === 0 ? [entreeDeRefus({ motif: 'plafondNul' })] : [];
  return direPuis(cloue, leVol(get).revue === undefined ? suspendre(etapeDuVent(get, 'volVentForce')) : ouvrirLaTranche(get, set));
}

/** Reprend le vol à la tranche que les Critiques ont suspendue ; rien quand l'appareil s'est écrasé. EER 014 l.29, l.109 */
function poursuivreLeVol(get: Get, set: Set): void {
  if (!get().travelPlan?.air?.jour || estEcrase(get())) return;
  const { applique, insert } = tenirLaTranche(get, set);
  if (applique.length) get().ecrireAuJournal([...applique]);
  for (const etape of insert) pushStep(set, etape, accueilDuMonde);
}

/** Le vent emporte l'appareil, à la part d'un vent arrière de sa force. EER 014 l.29 */
function fuir(get: Get, set: Set): SuiteDeVol {
  patchVol(get, set, { tempete: 'fuir' });
  patchJour(get, set, { allure: { pourcentage: effetDuVentEnVol(leVol(get).windForce, 'arriere', get().catalogue).pourcentage ?? 0 } });
  return voler(get, set);
}

// ── Altitude perdue, en voyage comme en bataille ────────────────────────────────────────────────

type CoqueEnVol = Pick<Combatant, 'id' | 'creatureId' | 'critEntriesSuffered'>;

/** L'altitude de vol de `coque` en pieds, là où elle vit : la bataille, sinon le vol du trajet ; 0 sous la surface. */
const altitudeDe = (get: Get, { id }: CoqueEnVol): number =>
  Math.max(0, (get().battle ? inBattleId(get().battle, id)?.altitude : get().travelPlan?.air?.altitude) ?? 0);

/** L'étape du dé de l'altitude que `coque` perd ; `undefined` au sol, et quand ses Critiques ne lui laissent aucun plafond.
 *  EER 014 l.29, l.103 ; DPG 29 l.21 */
export function altitudePerdue(get: Get, coque: CoqueEnVol, commun: Pick<Parameters<typeof dieStep>[0], 'id' | 'actorId' | 'worldOwner' | 'stake' | 'meta'>): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  if (!altitudeDe(get, coque) || !plafondEnVigueur(coque, catalogue)) return undefined;
  const { n, sides } = navigationAerienne(catalogue).tempete.altitudePerdue.dice;
  return dieStep({ ...commun, kind: 'altitudePerdue', label: t('air.altitudePerdue'), icon: 'nautique/vent', spec: { n, sides } });
}

/** Perdre `pieds` écrase-t-il l'appareil qui vole à `altitude` ? EER 014 l.109 */
const ecrase = (altitude: number, pieds: number, cat: Catalogue): boolean => pieds > 0 && altitude - pieds <= navigationAerienne(cat).ecrasement.altitudeAuPlus;

/** `coque` vole-t-elle assez haut pour que le pire dé d'altitude perdue (`altitudePerdue`) ne l'écrase pas ? EER 014 l.109 ; DPG 29 l.58 */
export function perteSansDanger(get: Get, coque: CoqueEnVol): boolean {
  const { catalogue } = get();
  const { n, sides } = navigationAerienne(catalogue).tempete.altitudePerdue.dice;
  return !ecrase(altitudeDe(get, coque), n * sides, catalogue);
}

/** `coque` en vol perd `pieds`, et descend au plus à son plafond en vigueur ; trop bas, elle s'écrase (`ecraser`) ; en voyage,
 *  seuls l'écrasement et l'atterrissage la posent. EER 014 l.29, l.103, l.109 ; DPG 29 l.21 */
export function perdreDeLAltitude(get: Get, set: Set, coque: Combatant, pieds: number): Applique {
  const { battle, catalogue } = get();
  const avant = altitudeDe(get, coque);
  if (!avant) return [];
  const brutale = ecrase(avant, pieds, catalogue);
  const apres = brutale ? 0 : Math.max(battle ? 0 : 1, Math.min(avant - pieds, plafondEnVigueur(coque, catalogue)));
  if (apres === avant) return [];
  if (battle) poserLAltitude(battle.combatants, coque, apres);
  else patchVol(get, set, { altitude: apres });
  const perte = entreeDeFait(coque, faitDeJauge(coque, 'altitude', apres - avant, apres));
  return brutale ? [perte, ...ecraser(get, set, coque)] : [perte];
}

/** `coque` tombe de toute l'altitude où elle vole, et s'écrase (`perdreDeLAltitude`). SWC 05 l.147 */
export const tomberDuCiel = (get: Get, set: Set, coque: Combatant): Applique => perdreDeLAltitude(get, set, coque, altitudeDe(get, coque));

// ── Décoller, se poser en bataille ───────────────────────────────────────────────────────────────

/** L'aéronef de la bataille que mène `active`, coque ou membre de son équipage, et les siens qui savent le piloter :
 *  l'équipage apte pour la coque, lui-même sinon ; `undefined` sans l'un ou les autres. EER 014 l.7 */
export function appareilAuxCommandes(battle: Pick<BattleState, 'combatants'>, active: Combatant, cat: Catalogue): { coque: Combatant; pilotes: Combatant[] } | undefined {
  const coque = [active, shipOfCrew(battle.combatants, active.id)].find((c) => c && estUnAeronef(c.creatureId, cat));
  if (!coque || campOf(coque) !== campOf(active)) return undefined;
  const membres = coque === active ? battle.combatants.filter((c) => coque.crewIds?.includes(c.id) && campOf(c) === campOf(coque)) : [active];
  const competence = competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat);
  const pilotes = equipageApte(membres).filter((c) => possesses(c, competence, cat));
  return pilotes.length ? { coque, pilotes } : undefined;
}

/** `c` est-il un aéronef qu'un pilote apte mène de son propre tour (`appareilAuxCommandes`) : il n'en a pas à lui. En mer,
 *  où l'équipage n'a pas de tour (`isPassengerInBattle`), il garde le sien. DPG 29 l.52 ; LDB 14 l.180 */
export const estMeneeParSonPilote = (combatants: Combatant[], c: Combatant, merScale: boolean, cat: Catalogue): boolean =>
  !merScale && appareilAuxCommandes({ combatants }, c, cat)?.coque === c;

/** Ce que mener l'appareil prend à `pilote` : tout son Mouvement du Tour. DPG 29 l.58 */
export const prendreLeMouvementDuPilote = (battle: BattleState, pilote: Combatant, echelle: Echelle, cat: Catalogue): Pick<BattleState, 'movementUsed' | 'action' | 'preview' | 'reachable'> =>
  ({ movementUsed: Math.max(1, prendreToutLeMouvement(battle, pilote, echelle, cat).movementUsed), action: null, preview: null, reachable: new Map() });

/** La surcharge de la coque `coque` d'une bataille, sous la charge que son navire de campagne lui recopie (`chargeDuNavireDeCampagne`). EER 014 l.37 */
const surchargeEnBataille = (coque: Combatant, travelPlan: TravelPlan | null | undefined, cat: Catalogue): CargoOverload =>
  cargoOverload(coque.cargoEnc ?? 0, contenanceDuNavire(coque.creatureId, coque.upgrades, cat), procedureDeLaVoie(voieEnVigueur(coque, travelPlan, cat), cat), cat);

/** L'aéronef `coque` est-il en marche : en vol, une case au moins quittée à sa dernière manœuvre, celle du Round, à défaut
 *  celle du Round d'avant (`BattleState.enMarche`). DPG 28 l.23 */
const estEnMarche = ({ survolees, enMarche }: Pick<BattleState, 'survolees' | 'enMarche'>, coque: Combatant): boolean =>
  (coque.altitude ?? 0) > 0 && (survolees?.[coque.id] ? survolees[coque.id].length > 0 : !!enMarche?.includes(coque.id));

/** Le pilote qui s'oppose à la place de l'aéronef `coque` : le meilleur de ses pilotes en état de se défendre, la coque en
 *  marche ; `undefined` : personne ne jette. DPG 28 l.23 */
export function piloteQuiSOppose(s: Pick<Jeu, 'battle'> & Partial<CatalogueDeLaPartie>, coque: Combatant): Combatant | undefined {
  const { battle } = s;
  const cat = catalogueDu(s);
  if (!battle || !isVehicle(coque) || tableDeLaCoque(coque, cat)?.drDuDefenseurImmobile === undefined || !estEnMarche(battle, coque)) return undefined;
  const pilotes = appareilAuxCommandes(battle, coque, cat)?.pilotes.filter((p) => !cannotDefend(p, cat)) ?? [];
  return membreAuTest(pilotes, { skill: competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat) }, 'meilleur', cat);
}

/** La défense que `pilote` jette à la place de `coque` (`quiDefend`) : la Compétence que dit la fiche du véhicule
 *  (`defenseDuVehicule`), à défaut celle qui le pilote et ses lignes de DR de la manœuvre. DPG 28 l.23 ; EER 014 l.7, l.37 ;
 *  EW 19 l.116 */
export function defenseDuPilote(s: Pick<Jeu, 'travelPlan'> & Partial<CatalogueDeLaPartie>, pilote: Combatant, coque: Combatant): SubstitutionJetee {
  const cat = catalogueDu(s);
  const conduite = defenseDuVehicule(coque, cat)?.skill;
  if (conduite) return { ...substitutionJetee(pilote, conduite, cat), par: pilote };
  const competence = competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat);
  return { ...substitutionJetee(pilote, competence, cat), par: pilote, modsDR: lignesDeDRDuPilote(pilote, coque, competence.id, surchargeEnBataille(coque, s.travelPlan, cat), cat) };
}

/** Le Test qui porte l'appareil `coque` de la bataille à `pieds` du sol, par un pilote de `membres`, sur la fenêtre d'une
 *  étape seule ; raté, l'appareil reste où il est. DPG 29 l.21, l.58 */
export function changerDAltitude(get: Get, set: Set, coque: Combatant, membres: readonly Combatant[], pieds: number): void {
  const { catalogue: cat, travelPlan } = get();
  const label = t(pieds ? 'air.decollage' : 'air.atterrissage');
  const step = testDuPilote({
    id: idDansLaSequence(get, 'volEnBataille', 'test'), kind: 'volEnBataille', label, icon: 'nautique/vent', difficulty: navigationAerienne(cat).decollageEtAtterrissage.difficulty,
    stake: stakeRef('combat', 'vol-en-bataille', undefined, cat), meta: { hullId: coque.id, altitude: pieds },
  }, {
    hull: coque, membres, competence: competenceDePilotage({ ...coque, vehicleId: coque.creatureId }, cat),
    surcharge: surchargeEnBataille(coque, travelPlan, cat),
  }, cat);
  if (step) ouvrirLEtape(get, set, step, label);
}

/** Mène l'appareil `coqueId` de la bataille à `pieds` du sol, et le dit. DPG 28 l.19 ; DPG 29 l.21, l.58 */
export function atteindreLAltitude(get: Get, set: Set, coqueId: string, pieds: number): Applique {
  const battle = garanti(get().battle, coqueId, 'bataille en cours');
  const coque = garanti(inBattleId(battle, coqueId), coqueId, 'aéronef de la bataille');
  const avant = coque.altitude ?? 0;
  poserLAltitude(battle.combatants, coque, pieds);
  if (!avant && get().travelPlan?.air && estLeNavireDeCampagne(coque, get().vessel)) patchVol(get, set, { tirsDeVapeur: undefined });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  return [entreeDeFait(coque, faitDeJauge(coque, 'altitude', pieds - avant, pieds))];
}

// ── L'appareil écrasé en route ──────────────────────────────────────────────────────────────────

const estEcrase = ({ travelPlan, catalogue }: ReturnType<Get>): boolean => !!travelPlan?.vehicle && isOutOfAction(travelPlan.vehicle, catalogue);

/** EER 014 l.109 */
const arreterLeVol = (get: Get, set: Set): void => cloreLeTrajetPerdu(get, set, (lieu) => ({ flux: 'voyage', moment: 'ecrasement', lieu }));

// ── Clôture du jour ──────────────────────────────────────────────────────────────────────────────

/** Les minutes que le trajet fait avancer : le vol réel, la nuit restant à la halte (`openSeaHalt`), qui mène à l'aube. */
function minutesDuJour(jour: JourDeVol, maintenant: number, arrive: boolean, cat: Catalogue): number {
  const soir = isTravelDaylight(jour.debut, cat) ? jour.debut + minutesUntilNext(jour.debut, duskMinute(cat)) : jour.debut;
  return Math.max(0, (arrive ? jour.heure : Math.min(jour.heure, soir)) - maintenant);
}

/** Clôture de la cascade du jour (`travelDay`) : fige la journée, avance l'horloge des heures volées, puis la halte ou
 *  l'arrivée après les Tests de santé du trajet. `done` : la cascade close, absente quand le jour n'a eu aucune étape. */
export function continueAirDayAfterCascade(get: Get, set: Set, done?: PendingCascade): void {
  const plan = get().travelPlan;
  const jour = plan?.air?.jour;
  if (!plan?.air || !jour) return;
  const { vessel, catalogue, gameTime } = get();
  const recap: TravelRecapDay = {
    kmFrom: jour.kmFrom, kmTo: plan.kmDone, hours: (jour.heure - jour.debut) / 60, lines: lignesDuJour(done),
    air: {
      tranches: jour.tranches, altitude: plan.air.altitude,
      ...(jour.carburant ? { carburant: { ...jour.carburant, reste: cargoTotalEnc(vessel?.cargo ?? [], jour.carburant.cargaison) } } : {}),
    },
  };
  patchVol(get, set, { jour: undefined, pendingFinish: recap, jusqua: jour.heure });
  const sante = avancerLeTrajet(get, minutesDuJour(jour, gameTime, estArrive(plan) || estEcrase(get()), catalogue), 'air');
  if (sante.length) return void jouerLaJournee(get, set, sante, { title: t('air.titreDeLaJournee'), purpose: 'airHealth' }, traverseeCommandee(get()));
  continueAirDayAfterHealth(get, set);
}

/** Reprise après les Tests de santé du trajet (`airHealth`), dont la cascade close `done` verse ses lignes au jour ; avant la
 *  halte, le groupe répare l'appareil. EER 014 l.115 ; DPG 28 l.25 */
export function continueAirDayAfterHealth(get: Get, set: Set, done?: PendingCascade): void {
  const plan = get().travelPlan;
  const fige = plan?.air?.pendingFinish;
  const trajet = trajetDuPlan(get);
  if (!plan?.air || !fige) return;
  if (!trajet) { quitterLeTrajet(get, set, 'groupe'); return; }
  const jour: TravelRecapDay = { ...fige, lines: [...fige.lines, ...lignesDuJour(done)] };
  patchVol(get, set, { pendingFinish: undefined });
  if (estEcrase(get())) return arreterLeVol(get, set);
  if (estArrive(plan)) return accosterLeTrajet(get, set, trajet.to, [jour], 'air');
  const choix = done?.participants.some((e) => e.kind === 'choixDeReparation') ? undefined : etapeDuChoixDeReparation(get);
  if (choix) {
    patchVol(get, set, { pendingFinish: jour });
    return void jouerLaJournee(get, set, [choix], { title: t('step.reparation'), purpose: 'airHealth' }, traverseeCommandee(get()));
  }
  if (plan.air.altitude > 0) return openSeaHalt(get, set, jour);
  ouvrirLeRepos(get, set, { places: { ...placesOfKind('camp'), bord: true }, lieu: routeLieu(plan), travelHalt: true, travelDay: jour });
}

const motifDe = (step: CascadeStep): MotifDAtterrissage | undefined => step.meta?.motifDAtterrissage as MotifDAtterrissage | undefined;

/** Les étapes d'un appareil en vol ; aucune ne s'applique plus quand il s'est écrasé. EER 014 l.109 */
const enVol = <G extends string>(etapes: Record<G, CascadeApplier>): Record<G, CascadeApplier> =>
  Object.fromEntries(Object.entries<CascadeApplier>(etapes).map(([genre, applier]) => [genre, (get, ...reste) => (estEcrase(get()) ? undefined : applier(get, ...reste))] satisfies [string, CascadeApplier])) as Record<G, CascadeApplier>;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    ...enVol({
      volVentForce: (get, set, step) => {
        const force = step.table?.result?.id;
        if (!force) return;
        patchVol(get, set, { windForce: force });
        return suspendre(etapeDuVent(get, 'volVentDirection'));
      },
      volVentDirection: (get, set, step) => {
        const direction = step.table?.result?.id;
        if (!direction) return;
        patchVol(get, set, { windDir: direction as RiverWindDirId, revue: leJour(get).heure });
        return direPuis(direLeVent(get), ouvrirLaTranche(get, set));
      },
      /** EER 014 l.13 */
      volGuet: (get, set, step) => {
        if (!step.result) return;
        patchJour(get, set, { guet: step.result.success });
        return suspendre(etapeDeRevue(get, 'volRevueDuVent'));
      },
      volRevueDuVent: (get, set, step) => {
        const tiree = step.table?.result;
        if (!tiree) return;
        const { catalogue } = get();
        if (!findTableEntry(rangeesDeRevue(catalogue).revue, tiree.die).change) return apresLaRevue(get, set);
        return deuxSensPossibles(leVol(get).windForce, catalogue) ? suspendre(etapeDeRevue(get, 'volSensDuVent')) : apresLaRevue(get, set, true);
      },
      volSensDuVent: (get, set, step) => (step.table?.result ? apresLaRevue(get, set, findTableEntry(rangeesDeRevue(get().catalogue).sens, step.table.result.die).forcit) : undefined),
      volTempeteAvant: (get, set, step) => (step.chosen === 'sePoser' ? sePoser(get, set, 'enRoute') : tenirLaTranche(get, set)),
      volDecollage: (get, set, step) => (step.result ? apresLeDecollage(get, set, step) : undefined),
      volAtterrissage: (get, set, step) => (step.result ? apresLAtterrissage(get, set, garanti(motifDe(step), step.id, 'motif d’atterrissage'), step) : undefined),
      /** DPG 29 l.21 */
      volDegats: (get, set, step) => {
        const degats = step.de?.result?.total;
        if (degats === undefined) return;
        const coque = garanti(get().travelPlan?.vehicle, step.id, 'coque du vol');
        return direPuis(damageVesselHull(get, set, coque, degats, { label: t('air.coqueAbimee') }), ouvrirLaTranche(get, set));
      },
      /** EER 014 l.11, l.45 ; DPG 29 l.27 */
      volAltitude: (get, set, step) => {
        if (!step.chosen) return;
        patchVol(get, set, { altitudeVoulue: Number(step.chosen) });
        prendreSonAltitude(get, set);
        return choisirLaPropulsion(get, set);
      },
      volPropulsion: (get, set, step) => (step.chosen ? louvoyer(get, set, step.chosen as Id<'propulsion'>) : undefined),
      /** EER 014 l.28 */
      volVirementDeBord: (get, set, step) => {
        if (!step.result) return;
        const { reussi } = issueDuPilote(get, step);
        const pourcentage = reussi ? effetDuVent(get).pourcentage ?? 0 : 0;
        patchJour(get, set, { allure: { pourcentage } });
        return voler(get, set);
      },
      volTempete: (get, set, step) => (step.chosen === 'fuir' ? fuir(get, set) : step.chosen === 'tenir' ? tenirLAir(get, set) : sePoser(get, set, 'dansLaTempete')),
      volTenirLAir: (get, set, step) => (step.result ? apresAvoirTenu(get, set, step) : undefined),
    }),
    /** EER 014 l.29 ; DPG 29 l.21, l.58 */
    altitudePerdue: (get, set, step) => {
      if (step.meta?.critiquesDeNavire) return CRITIQUES.appliers.deDuCritiqueDeNavire(get, set, step);
      const coque = inBattleId(get().battle, step.actorId);
      const pieds = step.de?.result?.total;
      if (!coque || pieds === undefined) return;
      const applique = perdreDeLAltitude(get, set, coque, pieds);
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      return { applique };
    },
    /** DPG 29 l.21, l.58 */
    volEnBataille: (get, set, step) => {
      const coque = inBattleId(get().battle, String(step.meta?.hullId));
      if (!coque || !step.result) return;
      if (issueDuPilote(get, step).reussi) return { applique: atteindreLAltitude(get, set, coque.id, Number(step.meta?.altitude)) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDuVent],
  clotures: { poursuivreLeVol },
} satisfies FragmentDeTables;
