/** L'ouverture d'un combat : ses camps formés, ses corps posés, sa bataille à l'écran, puis la phase d'Initiative. */
import { infiltrerSansSiege } from '../deploiement';
import { piegerSansSiege } from '../pieges';
import type { Get, Set } from '../flowTypes';
import { estNavire, isVehicle } from '../../engine/coque';
import { flowALaSuite } from '../../engine/flowALaSuite';
import { adverseAuGroupe, campOf, bandeDe, CAMPS_ADVERSES, seCombattent, type CampDeLaRencontre } from '../../engine/relations';
import { assautDuCamp, blocDuCamp, campsALEntree, projeterLesBlocs } from '../blocs';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { corpsDe, coteDeLEmpreinte, directionDesCorps, distanceAuSol, footprintN, footprintTiles, porteParLaScene } from '../monde/footprint';
import { DIR8_DELTA, type Dir8, facingToward, secteurDe } from '../../geometry/dir8';
import {
  type EncounterDef,
  type Scene,
  type SceneEntity,
  dansLaZoneJouable,
  isMerScene,
} from '../monde/scene';
import { type SceneDeLaPartie } from '../monde/sceneDeLaPartie';
import { structuresDressees } from '../monde/structuresDeLaScene';
import { applyShipPostes, autoFormCrews, poserLAltitude, renforcerLaPiece, translaterFormation, vehiculeDeBord } from '../monde/shipPostes';
import { decalage } from '../translationDeLaScene';
import { mostArmedSide } from '../monde/shipBattery';
import { piecesQuiTirent, startleOnStormAtCombatStart } from './meteo';
import { headingToBear } from '../monde/fireArc';
import { ev, evDuGeste, evLines, prolonger } from '../combatLog';
import { distinguerLesHomonymes, nomDe } from '../../engine/nom';
import type { PendingCascade } from '../pendings/cascade';
import { combatOrder } from '../combatSetup';
import { ouvrirLaPhaseDInitiative, ouvrirLeDepartage } from './initiativeDeCombat';
import { entreeDeJalon, entreeDeRefus } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { type Catalogue, entreeDe, regleActive } from '../../data/schemas/catalogue/catalogue';
import { dataLabel } from '../../data/schemas/dataLabel';
import { listeEt } from '../../i18n';
import { type DepartDeCamp, departsDesCamps } from '../monde/bordsDuPlateau';
import { fireRoundStartTriggers, tirerLesDesDuLieu, tirerLesVents, tirerLeFlux } from './roundHooks';
import { applySurprise, campEmbusque } from './protection';
import { bornerLaSequenceOuverte } from '../sequenceOuverte';
import { suspendActiveCascade } from '../cascade';
import { enterRoundStartPause } from './passageDuTour';
import type { BattleState } from '../etatDeBataille';
import type { Jeu } from '../etat';
import { dansLaCarte } from '../sceneEditLecture';
import { capDeLaFormation, seChevauchent } from '../monde/combatGeometry';
import { freeTilesNear, invocationsEnScene, prendrePart } from '../summonFlow';
import { placeCombatant, placerLeCouple, projeterLaBete } from '../monde/spawn';
import type { MachinerieDuNoyau } from '../machinerieDuNoyau';
import { objetDuNarratif, presetDuNarratif } from '../monde/resolveursDuNarratif';
import { type Pt, tileKey } from '../monde/path';
import { type Applique, entreeEnPresence } from '../../engine/faits';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { refusDEngagerLaRencontre, refusDeLancerLeCombat, rencontreDeLaScene } from '../effets/refus';
import { batailleEnCours, membresAttendus } from '../objectifDeBataille';
import { accueillirLesRenforts, auJournalDuCombat, commencerLeCombatDe } from './entreeEnLice';
import { confierAuxNaissances } from '../naissances';
import { quitterLeTravail } from '../travailDesCompagnies';
import { garanti } from '../../lib/garanti';
import { prendreLesPostures } from '../monde/passages';
import { accorderLaStation, logerLEquipageEnVol } from '../stationABord';
import { entrerParLaPoursuite, mettreAuContactDeLaProie } from '../poursuiteDuCombat';
import type { Id } from '../../data/schemas/grammaire/ref';
import { groupAdvantage, mirrorPools } from '../../engine/advantagePool';
import { releaseSeatsOfCombatants } from '../monde/seating';
import { resetFields } from '../stateFields';
import { compteursDeRencontreRemis, entreeEnRencontre } from '../../engine/persistence';
import { applyOps } from '../../engine/ops';
import { marqueDeRencontre } from '../monde/usable';
import { poserLeScenario } from '../objetsDuScenario';
import { EVT, bus } from '../bus';
import { vehiculeEnRencontre } from '../attelage';
import { sceneZonesToBattle, structuresDesZones, zonesEnJeu } from '../monde/zones';
import { bandeDeLAlea } from '../aleaDeBataille';
import { type Batterie, betesDesHeros, formerLesHeros, membresEngages } from '../entreeDesHeros';
import { poserLesGrappins } from '../grappins';
import {
  type AdversaireDuCombat,
  type CampsDeLaRencontre,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  possessionLaOuEstLeGroupe,
  rixeEnCours,
} from '../compagnies';
import { machinesDe } from '../monde/machinesDeSiege';
import { siegeEmplacementEntity } from '../monde/siegeEmplacement';
import { ficheDEntite, ficheDuPnjDeScene, ficheExigeeDuPnjDeScene } from '../monde/sceneNpc';
import { sourceSansDe } from '../rollSeam';
import { accueilDuGroupe } from '../accueil';
import { estLeNavireDeCampagne, lierLaCoqueDeCampagne, prendreLesPieces } from '../monde/coqueDeCampagne';
import { vagueDuBord } from '../gensDuBordEnBataille';
import { sansLesGensDuBord } from '../voyageEnMer/bord';
import { careneDuNavire, rechargerLesAvariesDuNavire } from '../voyageEnMer/coque';
import { chargeDuNavireDeCampagne } from '../carriers';
import { postesDeLaCoque } from '../../engine/vehicle';
import { synchroniserLesEtatsNavals, tireLaCoque } from '../../engine/shipCritical';
import { accepteUnCavalier } from '../../engine/traits/dispatch';
import { capDuGroupe, meneurDuMonde } from '../monde/combatants';
import { harnacher, mountUp } from '../mount';
import { maxBy } from '../../engine/pick';
import { distanceEntre } from '../../engine/grid';
import { chargerLesArmesDuCombattant } from '../../engine/items/armesDuPorteur';
import { groupeAuxAguets } from '../travelPostes';
import { startAdvantagePools } from './advantagePool';
import { perdreLesSoins } from '../effets/soins';

/**
 * SURPRISE NAVALE (couche Mer) traduite en AVANTAGE DE POSITION — PAS de tour gratuit (une coque n'a ni Action ni
 * psychologie ; l'État Surpris LDB 16 ne s'y transpose pas → arbitrage sobre, maison). L'assaillant NON repéré a eu le
 * temps de se PLACER : chaque coque ambusher se rapproche à ~portée MOYENNE du canon (75 m, MDG 57 l.40) de sa
 * cible et vire pour amener son bord le plus armé EN BATTERIE. Repérés (Perception réussie, `noSurprise`) → non appelée :
 * placement authoré (~150 m, aucun avantage). Mute pos + facing.
 */
function applyNavalSurprisePosition(get: Get, set: Set, surpris: CampDeLaRencontre, embusque: CampDeLaRencontre): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  const ambushers = battle.combatants.filter((c) => estNavire(c, cat) && bandeDe(c) === embusque && c.pos);
  const victims = battle.combatants.filter((c) => estNavire(c, cat) && bandeDe(c) === surpris && c.pos);
  if (!ambushers.length || !victims.length) return;
  const mpt = sceneMetresPerTile(scene);
  const gap = Math.max(1, Math.round(75 / mpt)); // ~portée moyenne du canon (MDG 57 l.40)
  const facing = { ...get().facing };
  for (const amb of ambushers) {
    const victim = victims.reduce((a, b) => (distanceAuSol(scene, corpsDe(amb)!, corpsDe(b)!, cat) < distanceAuSol(scene, corpsDe(amb)!, corpsDe(a)!, cat) ? b : a));
    const vise = corpsDe(victim)!;
    // Rapprochement le long de l'axe ambusher→victime, arrêt à ~`gap` cases (jamais plus près, jamais hors de la zone jouable).
    const depart = corpsDe(amb)!, arrivees: { x: number; y: number }[] = [];
    let corps = depart;
    for (;;) {
      const { gx, gy } = DIR8_DELTA[secteurDe(directionDesCorps(scene, corps, vise, cat))];
      const pas = { ...corps, pos: { x: corps.pos.x + gx, y: corps.pos.y + gy } };
      if (distanceAuSol(scene, pas, vise, cat) < gap || !dansLaZoneJouable(scene, pas.pos.x, pas.pos.y)) break;
      corps = pas;
      arrivees.unshift(pas.pos);
    }
    arrivees.some((p) => translaterFormation(battle.combatants, scene, [amb.id, ...amb.crewIds ?? []], decalage(p.x - depart.pos.x, p.y - depart.pos.y)));
    // Bord le plus armé DÉJÀ aligné en batterie sur la victime (l'assaillant a choisi son bord d'attaque).
    const primary = mostArmedSide(piecesQuiTirent(get, amb));
    if (primary) facing[amb.id] = headingToBear(primary, secteurDe(directionDesCorps(scene, corpsDe(amb)!, vise, cat)));
    battle.log = prolonger(get(), battle.log, [evDuGeste('detail', { id: amb.id, nom: nomDe(amb) }, { verbe: 'surgir', cible: { id: victim.id, nom: nomDe(victim) } })]);
  }
  set({ facing, battle: { ...battle } });
  for (const amb of ambushers) autoFormCrews(battle.combatants, scene, (h) => facing[h.id], get().catalogue, amb); // TOS 24 l.9
}

/** L'Initiative de l'ouverture déterminée : l'ordre se pose (`combatOrder`), ses égalités exactes se départagent
 *  (`ouvrirLeDepartage`), puis l'ouverture du combat se poursuit. LDB 13 l.31 ; CRB 033 l.29 ; MDG 73 ; LDB 62 l.329 */
export function reprendreLOuverture(get: Get, set: Set, ouverture: NonNullable<PendingCascade['ouvertureDuCombat']>): void {
  const { battle, scene, catalogue } = get();
  if (!battle || !scene) return;
  if (!battle.order.length) {
    const order = combatOrder(battle.combatants, isMerScene(scene), catalogue);
    set({ battle: { ...battle, order, baseOrder: order } });
    if (ouvrirLeDepartage(get, set, { ouvertureDuCombat: ouverture })) return;
  }
  poursuivreLOuverture(get, set, ouverture);
}

/** L'ouverture d'un combat dont l'ordre est posé : chacun y commence le sien (`commencerLeCombatDe`), Vents, orage, Surprise, crochets du
 *  Round 1, puis la pause de début de Round une fois la séquence d'ouverture close (borne `roundBoundary`). LDB 13 l.21-23 ;
 *  LDB 17 l.25 ; LDB 46 l.182-192 */
function poursuivreLOuverture(get: Get, set: Set, { surprise }: NonNullable<PendingCascade['ouvertureDuCombat']>): void {
  const battle = get().battle;
  if (!battle) return;
  commencerLeCombatDe(get, set, battle.combatants.map((c) => c.id));
  if ((regleActive('vents-tourbillonnants', get().catalogue) ?? 'off') !== 'off') tirerLesVents(get, set);
  tirerLeFlux(get, set);
  tirerLesDesDuLieu(get, set);
  startleOnStormAtCombatStart(get, set);
  if (surprise) (isMerScene(get().scene) ? applyNavalSurprisePosition : applySurprise)(get, set, surprise.surpris, surprise.embusque);
  fireRoundStartTriggers(get, set, auJournalDuCombat(get), 1);
  bornerLaSequenceOuverte(get, set, { roundBoundary: true });
  if (!get().pendingCascade) enterRoundStartPause(get, set);
}

/** Le couple de chaque corps de `membres` qui déborde de la carte ou tient les cases d'un corps placé avant lui (`deja`,
 *  puis `membres` dans l'ordre) passe à l'emplacement libre le plus proche (`freeTilesNear`) : il ne pourrait plus bouger.
 *  Un véhicule porte ce qui est posé sur lui. Mute les `pos`. LDB 15 l.12 */
function separerLesCorps(scene: Scene, zones: BattleState['zones'], deja: readonly Combatant[], membres: readonly Combatant[], cat: Catalogue): void {
  const corps = (c: Combatant) => !c.mountId && !isVehicle(c) && !porteParLaScene(c, cat);
  const poses = deja.filter(corps);
  for (const c of membres) {
    if (!c.pos || !corps(c)) continue;
    const etendue = scene.deplacement === 'libre' ? 1 : footprintN(c, cat);
    if (!footprintTiles(c.pos, etendue).every((t) => dansLaCarte(scene, t)) || poses.some((p) => seChevauchent(scene, p, c, cat))) {
      const autres = [...deja, ...membres].filter((a) => a !== c && a.mountId !== c.id);
      const [libre] = freeTilesNear(scene, { combatants: autres, zones }, c.pos, 1, c, cat);
      if (libre) placerLeCouple({ combatants: [...membres] }, scene, c, libre, cat);
    }
    poses.push(c);
  }
}

export type OptionsDuCombat = NonNullable<Parameters<MachinerieDuNoyau['lancerLeCombat']>[2]>;

/** Les camps d'une rencontre à plus de deux camps de compagnies `camps`, chacun au nom de ses compagnies. PUR. MyEdO/game#5210 */
const campsDesCompagnies = (s: Pick<Jeu, 'compagnies'>, camps: CampsDeLaRencontre | undefined): NonNullable<EncounterDef['camps']> =>
  (camps && camps.adverses.length > 1 ? [camps.groupe ?? [], ...camps.adverses].flatMap((liste, rang) =>
    (liste.length ? [{ camp: CAMPS_ADVERSES[rang], label: dataLabel(listeEt(liste.map(({ compagnie }) => designeLaCompagnie(s, compagnie).nom))) }] : [])) : []);

/** Un combat qui s'ouvre : sa rencontre, ses réglages et ce que son entrée fait dire. */
interface OuvertureDuCombat {
  readonly get: Get;
  readonly scene: SceneDeLaPartie;
  readonly cat: Catalogue;
  readonly party: readonly Combatant[];
  readonly enc: EncounterDef;
  readonly opts: OptionsDuCombat | undefined;
  readonly resolveTrapping: ReturnType<typeof objetDuNarratif>;
  /** D'où part le groupe (`EncounterDef.depart`), sinon où il se tient. */
  readonly depart: Pt;
  /** D'où part chaque camp d'une rencontre à compagnies, à son rang (`departsDesCamps`) ; `null` sans elles. */
  readonly departs: readonly DepartDeCamp[] | null;
  /** Ce que chaque camp a en propre (`campsALEntree`). */
  readonly camps: BattleState['camps'];
  /** Ceux que la réserve d'un camp retient : ils entrent plus tard (`faireEntrerLaReserve`). */
  readonly attend: ReadonlySet<string>;
  readonly sortie: Applique;
}
/** Ce qu'il faut d'une ouverture pour enrôler et poser des corps. */
type Enrolement = Pick<OuvertureDuCombat, 'get' | 'scene' | 'cat' | 'resolveTrapping' | 'sortie'>;
/** Une rencontre et ceux de ses membres qui entrent. */
type RencontreAEnroler = Pick<EncounterDef, 'id' | 'members'>;
/** Un membre de la rencontre et l'entité de la scène qu'il référence. */
interface MembreEnrole { m: NonNullable<EncounterDef['members']>[number]; ent: SceneEntity }

/** Ouvre le combat de la rencontre `encounterId` : chaque camp formé, ses corps posés, la bataille à l'écran, puis la phase
 *  d'Initiative. Une rencontre à dés de naissance les demande d'abord (`confierAuxNaissances`). */
export function ouvrirUnCombat(get: Get, set: Set, encounterId: string, onVictory?: Flow, opts?: OptionsDuCombat): void {
  const { scene: lieu, party, partyPos, catalogue: cat } = get();
  const scene = lieu && sansLesGensDuBord(lieu);
  const camps = opts?.camps;
  if (!scene || refusDeLancerLeCombat(get(), encounterId, camps)) return;
  if (confierAuxNaissances(get, set, [structuredClone({ verbe: 'lancerLeCombat', rencontre: encounterId, ...(onVictory ? { onVictory } : {}), ...(opts ? { opts } : {}) })])) return;
  quitterLeTravail(get, set, get().compagnieDuGroupe);
  const rencontre = garanti(rencontreDeLaScene(get(), encounterId), encounterId, 'rencontre de la scène');
  const { enc, victoire } = structuredClone({ enc: rencontre, victoire: onVictory }); // #2097
  // Un combat qui s'ouvre pendant une cascade active la PARQUE (`resetFields('combatStart')` la perdrait).
  suspendActiveCascade(get, set);
  const depart = (enc.depart && scene.entryPoints?.[enc.depart.id]) ?? partyPos;
  const declares = [...enc.camps ?? [], ...campsDesCompagnies(get(), camps)];
  const ouverture: OuvertureDuCombat = {
    get, scene, cat, party, enc, opts, resolveTrapping: objetDuNarratif(get().campaignNarratif, cat),
    depart, departs: camps ? departsDesCamps(scene, enc, depart, 1 + camps.adverses.length, cat, opts?.scenario?.encercle) : null,
    camps: declares.length ? campsALEntree(declares) : undefined,
    attend: new Set(opts?.scenario?.reserve?.membres), sortie: [],
  };
  const { combatants, zones, amarrages, sortieDePoursuite, vehicule, gensDuBord } = enrolerLesCombattants(ouverture);
  const surprise = enc.surprise && surpriseALOuverture(ouverture) ? { surpris: enc.surprise, embusque: campEmbusque(enc.surprise, enc.embuscade) } : undefined;
  prendreLesPostures(scene, combatants, get().catalogue);
  const battle: BattleState = {
    ...batailleOuverte(ouverture, combatants, surprise?.embusque),
    onVictory: victoire ?? enc.onVictory, onDefeat: enc.onDefeat, auRound: enc.auRound, ...sortieDePoursuite, amarrages, gensDuBord,
    // Pièges et hasards authorés de la scène : des zones de bataille PERMANENTES.
    zones,
  };
  battle.log = prolonger(get(), battle.log, evLines(combatants.flatMap((v) => logerLEquipageEnVol(battle, scene, v, { idNeuf: get().forgerUnId, catalogue: cat })), 'etat'));
  mettreAuContactDeLaProie(scene, battle, cat);
  if (battle.advantagePools) mirrorPools(battle.advantagePools, combatants);
  // Qui entre au combat quitte son siège, dans la même écriture que la pose du combat.
  const deboutScene = releaseSeatsOfCombatants(avecLeVehicule(garanti(get().scene, encounterId, 'scène du combat'), vehicule), combatants, get().party);
  get().marquerUnCombatOuvert();
  perdreLesSoins(get, set, () => true); // LDB 43 l.20, l.97
  // La rencontre est celle du GROUPE : chaque membre, entrant ou non, y repart de ses compteurs (`compteursDeRencontreRemis`).
  // #5347 ; MyEdO/game#5204
  set({ ...resetFields('combatStart'), flags: ouverteUneFois(get().flags, enc), ...(opts?.convoi ? { cargoRaid: true } : {}), battle, mode: 'battle', scene: deboutScene, party: get().party.map((h) => compteursDeRencontreRemis(h, get().catalogue)) });
  if (opts?.scenario) {
    poserLeScenario(get, set, opts.scenario, reserveDuScenario(ouverture));
    infiltrerSansSiege(get, set);
    piegerSansSiege(get, set);
  }
  get().orienterLesCombattants();
  const entree = surprise ? { surprise } : {};
  if (!ouvrirLaPhaseDInitiative(get, set, combatants, { ouvertureDuCombat: entree })) reprendreLOuverture(get, set, entree);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Fait entrer en renfort, dans la bataille en cours, les membres de la rencontre `encounterId` qu'elle attend encore (`membresAttendus`) :
 *  enrôlés et posés comme à l'ouverture, inscrits (`prendrePart`), puis accueillis (`accueillirLesRenforts`). Ses `onVictory`,
 *  `onDefeat` et `auRound` s'ajoutent à ceux de la bataille. MSR 21 l.39 ; MyEdO/game#5211 */
export function faireEntrerLaRencontre(get: Get, set: Set, encounterId: string): void {
  const { scene, catalogue: cat } = get();
  const battle = batailleEnCours(get());
  if (!scene || !battle || refusDEngagerLaRencontre(get(), encounterId)) return;
  if (confierAuxNaissances(get, set, [{ verbe: 'reprendreFlow', flow: { kind: 'effet', effet: { type: 'startCombat', encounter: { id: encounterId } } } }])) return;
  const { onVictory, onDefeat, auRound = [], camps: declares } = structuredClone(garanti(rencontreDeLaScene(get(), encounterId), encounterId, 'rencontre de la scène')); // #2097
  if (declares) battle.camps = campsALEntree(declares, battle);
  const o: Enrolement = { get, scene, cat, resolveTrapping: objetDuNarratif(get().campaignNarratif, cat), sortie: [] };
  const { corps } = enrolerLesMembres(o, { id: encounterId, members: membresAttendus(scene, battle, encounterId) });
  projeterLesBlocs(battle, corps);
  const tous = [...battle.combatants, ...corps];
  autoFormCrews(corps, scene, capALaPose(o, tous), cat);
  separerLesCorps(scene, battle.zones, battle.combatants.filter((c) => !isOutOfAction(c, cat)), corps, cat);
  installerLesCorps(o, tous, corps, []);
  prendreLesPostures(scene, corps, cat);
  prendrePart(battle, corps);
  const loges = corps.flatMap((v) => logerLEquipageEnVol(battle, scene, v, { idNeuf: get().forgerUnId, catalogue: cat }));
  const ids = corps.map((c) => c.id);
  set({
    flags: ouverteUneFois(get().flags, garanti(rencontreDeLaScene(get(), encounterId), encounterId, 'rencontre de la scène')),
    battle: {
      ...battle, auRound: [...battle.auRound ?? [], ...auRound],
      ...(onVictory ? { onVictory: flowALaSuite(battle.onVictory, onVictory) } : {}), ...(onDefeat ? { onDefeat: flowALaSuite(battle.onDefeat, onDefeat) } : {}),
      log: prolonger(get(), battle.log, evLines([...corps.map((c) => entreeEnPresence(c, 'renfort')), ...o.sortie, ...loges], 'etat')),
    },
    scene: releaseSeatsOfCombatants(get().scene, corps, get().party),
  });
  get().orienterLesCombattants(ids);
  accueillirLesRenforts(get, set, ids);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Tous les corps du combat, posés et armés : les héros de chaque camp, leurs machines, la rencontre, les structures, les bêtes,
 *  les gens du bord du navire de campagne et les cordes ; les zones où ils se tiennent, et l'entité du véhicule du trajet. */
function enrolerLesCombattants(avant: OuvertureDuCombat): Pick<BattleState, 'combatants' | 'zones' | 'amarrages' | 'gensDuBord'> & { vehicule: SceneEntity | undefined; sortieDePoursuite: ReturnType<typeof entrerParLaPoursuite> | undefined } {
  const { get, cat, enc, opts, sortie } = avant;
  const { heros, adverses, batteries } = formerLesCamps(avant);
  const machines = machinesEnBatterie(avant, batteries);
  const { corps: membres, ids } = enrolerLesMembres(avant, enc);
  const rencontre = [...membres, ...invocationsDeLaScene(avant, ids)];
  distinguerLesHomonymes(heros, [...adverses, ...rencontre]);
  const poses = [...heros, ...adverses, ...rencontre];
  projeterLesBlocs(avant, poses);
  autoFormCrews(poses, avant.scene, capALaPose(avant, poses), cat);
  const zones = [...sceneZonesToBattle(avant.scene.effectZones, avant.scene.dimensions), ...structuredClone(zonesEnJeu({ scene: avant.scene })), ...bandeDeLAlea(get(), avant.scene, poses)];
  const { entite, vehicule, attelage } = placerLeVehiculeDuTrajet(avant, heros, { combatants: [...heros, ...adverses, ...machines, ...rencontre], zones });
  const scene = avecLeVehicule(avant.scene, entite), o: OuvertureDuCombat = { ...avant, scene };
  machines.push(...vehicule);
  separerLesCorps(scene, zones, [...heros, ...adverses, ...machines], rencontre, cat);
  const sortieDePoursuite = opts?.poursuite && entrerParLaPoursuite(heros, rencontre, opts.poursuite, sortie, cat);
  const enPlace = [...heros, ...adverses, ...machines, ...rencontre, ...structuresDressees(scene, cat)];
  // `heroesAlive` ne compte pas les bêtes possédées (`possessionEnJeu`, `checkBattleOver`).
  const aLaPiece = new Set([...batteries.flatMap(({ mise }) => mise.servants), ...vehicule.flatMap((v) => v.crewIds ?? [])]);
  const { montures, compagnons } = betesDesHeros(get(), heros.filter((h) => !h.outOfRencontre), { combatants: enPlace, zones }, sortie, aLaPiece);
  enPlace.push(...attelage, ...montures, ...compagnons);
  enPlace.push(...attelageDuNavire(o, enPlace, rencontre));
  const coque = rencontre.find((c) => c.pos && estLeNavireDeCampagne(c, get().vessel));
  const { corps: duBord, postes: gensDuBord } = coque ? vagueDuBord(get(), scene, coque, { combatants: enPlace, zones }, cat) : { corps: [], postes: undefined };
  distinguerLesHomonymes(enPlace, duBord);
  enPlace.push(...duBord.map((c) => entreeEnRencontre(c, sortie, cat)));
  // MSRC 43 l.68-70
  const { cordes, amarrages } = poserLesGrappins(enc.grappins, scene, enPlace, cat);
  const combatants = structuresDesZones([...enPlace, ...cordes], zones, scene, cat);
  if (enMer(o)) embarquerLeGroupe(o, combatants, [...heros, ...compagnons]);
  projeterLesBlocs(o, combatants);
  installerLesCorps(o, combatants, combatants, batteries);
  return { combatants, zones, amarrages, sortieDePoursuite, vehicule: entite, gensDuBord };
}

/** `scene` avec l'entité du véhicule du trajet, qui y tient ses cases et y porte son cap comme un char d'auteur. #4471 */
const avecLeVehicule = (scene: SceneDeLaPartie, entite: SceneEntity | undefined): SceneDeLaPartie =>
  (entite ? { ...scene, entities: [...scene.entities, entite] } : scene);

/** Le véhicule du trajet, son entité et ses bêtes, chacun sous l'uid de sa possession, que `finalizeBattle` rend au registre, tourné comme le groupe, à la place libre la plus proche
 *  de ses gens parmi `enPlace` ; sans place pour lui et son attelage, ni l'un ni l'autre n'entre, et le journal le dit. EW 17 ; SWC 05 l.161 ; #7491 */
function placerLeVehiculeDuTrajet({ get, scene, cat, opts, sortie }: OuvertureDuCombat, heros: readonly Combatant[], enPlace: Pick<BattleState, 'combatants' | 'zones'>): { entite?: SceneEntity; vehicule: Combatant[]; attelage: Combatant[] } {
  const entrant = opts?.camps ? undefined : vehiculeEnRencontre(get(), heros, cat);
  if (!entrant?.coque.pos) return { vehicule: [], attelage: [] };
  const { coque, betes } = entrant;
  const large = garanti(maxBy([coque, ...betes], (c) => footprintN(c, cat)), coque.id, 'emprise du véhicule').item;
  const [place] = freeTilesNear(scene, { ...enPlace, combatants: enPlace.combatants.filter((c) => !coque.crewIds?.includes(c.id)) }, entrant.coque.pos, 1, large, cat, undefined, 0);
  if (!place) {
    sortie.push(entreeDeRefus({ motif: 'vehiculeSansPlace', vehicule: nomDe(coque) }));
    return { vehicule: [], attelage: [] };
  }
  for (const c of [coque, ...betes]) c.pos = { ...place };
  const { x, y, z } = place, ennemis = enPlace.combatants.flatMap((c) => (c.pos && adverseAuGroupe(campOf(c)) ? [c.pos] : []));
  const entite: SceneEntity = { id: coque.id, kind: 'personnage', vehicule: { id: coque.creatureId as Id<'vehicle'> }, pos: { x, y }, ...(z ? { z } : {}), facing: capDeLaFormation(place, ennemis, capDuGroupe(get()) ?? 'S') };
  return { entite, vehicule: [coque], attelage: betes.map((c) => entreeEnRencontre(c, sortie, cat)) };
}

/** La rencontre se joue-t-elle en mer, le groupe à bord ? MDG 12-13 */
const enMer = ({ get, scene }: Pick<OuvertureDuCombat, 'get' | 'scene'>): boolean => isMerScene(scene) || !!get().travelPlan?.sea;

/** La rencontre met-elle un navire au camp du groupe ? */
const aUnNavireDuGroupe = ({ scene, enc, cat }: Pick<OuvertureDuCombat, 'scene' | 'enc' | 'cat'>): boolean =>
  (enc.members ?? []).some((m) => m.camp === 'groupe' && !!entreeDe('vehicles', scene.entities.find((e) => e.id === m.entityId.id)?.vehicule?.id, cat)?.ship);

/** Le camp du groupe et chaque camp adverse, à leur départ, la seconde moitié à son revers (`DepartDeCamp.revers`), hors des cases de la rencontre. Chacun qui donne l'assaut (`assautDuCamp`)
 *  amène les machines de siège de son effectif. */
function formerLesCamps({ get, scene, cat, party, enc, opts, camps: allies, depart, departs, attend, sortie }: OuvertureDuCombat): { heros: Combatant[]; adverses: Combatant[]; batteries: Batterie[] } {
  const camps = opts?.camps;
  const adversaires: Pt[] = [];
  const prises = new Set((enc.members ?? []).flatMap((m) => {
    const ent = scene.entities.find((e) => e.id === m.entityId.id);
    if (adverseAuGroupe(blocDuCamp({ camps: allies }, m.camp ?? 'ennemis')) && ent?.pos) adversaires.push(ent.pos);
    return ent?.pos ? footprintTiles(ent.pos, ent.vehicule ? 1 : coteDeLEmpreinte(ent, cat)).map((p) => tileKey(p.x, p.y, ent.z ?? 0)) : [];
  }));
  const entrants = (heros: readonly Combatant[]) => heros.filter((h) => !attend.has(h.id));
  const engages = enc.seulMeneur ? [garanti(meneurDuMonde(get()), enc.id, 'meneur du groupe')] : party;
  const effectifs = (liste: readonly AdversaireDuCombat[]): Combatant[] => liste.flatMap(({ compagnie }) => effectifDeLaCompagnie(get(), compagnie));
  const machinesDuCamp = (camp: CampDeLaRencontre, effectif: readonly Combatant[]) => (enc.siege && assautDuCamp({ camps: allies }, enc.siege, camp) ? machinesDe(get().possessions, effectif) : []);
  const former = (heros: readonly Combatant[], camp: CampDeLaRencontre, { revers, ...premier }: DepartDeCamp, machines: Parameters<typeof formerLesHeros>[6]): ReturnType<typeof formerLesHeros> => {
    const moitie = revers ? Math.ceil(heros.length / 2) : heros.length;
    const devant = formerLesHeros(get(), heros.slice(0, moitie), camp, premier, prises, sortie, machines);
    return revers ? { ...devant, heros: [...devant.heros, ...formerLesHeros(get(), heros.slice(moitie), camp, revers, prises, sortie).heros] } : devant;
  };
  const { heros, batteries } = former(entrants(camps?.groupe ? membresEngages(get(), camps.groupe) : engages), 'groupe', departs?.[0] ?? { depart, cibles: adversaires, embarque: enMer({ get, scene }) && aUnNavireDuGroupe({ scene, enc, cat }) },
    machinesDuCamp('groupe', camps?.groupe ? effectifs(camps.groupe) : party));
  if (!camps || !departs) return { heros, adverses: [], batteries };
  const enFace = camps.adverses.map((liste, i) => {
    const camp = CAMPS_ADVERSES[i + 1];
    return former(entrants(membresEngages(get(), liste)), camp, departs[i + 1], machinesDuCamp(camp, effectifs(liste)));
  });
  return { heros, adverses: enFace.flatMap((e) => e.heros), batteries: [...batteries, ...enFace.flatMap((e) => e.batteries)] };
}

/** Chaque machine en batterie, sous l'uid de sa possession, sa pièce avec elle, que `finalizeBattle` rend au registre.
 *  MyEdO/game#7632 ; MyEdO/game#7464 */
function machinesEnBatterie({ get, cat, resolveTrapping }: OuvertureDuCombat, batteries: readonly Batterie[]): Combatant[] {
  return batteries.map(({ camp, facing, mise: { machine, pos, servants } }): Combatant => {
    const engin = garanti(machine.exemplaire.trappingId, machine.uid, 'fiche de la machine');
    const emplacement = garanti(siegeEmplacementEntity(machine.uid, engin, pos, { facing }, cat), engin, 'emplacement de la machine');
    const affut = ficheDEntite(emplacement, presetDuNarratif(get().campaignNarratif), sourceSansDe, resolveTrapping, cat);
    return { ...affut, postes: affut.postes?.map((poste) => ({ ...poste, crewIds: [...servants], item: structuredClone(machine.exemplaire) })), camp, pos };
  });
}

/** `flags`, la rencontre `rencontre` marquée ouverte (`marqueDeRencontre`) si un de ses membres subit son ouverture. */
const ouverteUneFois = (flags: Record<string, boolean>, rencontre: RencontreAEnroler): Record<string, boolean> =>
  (rencontre.members?.some((m) => m.ops) ? { ...flags, [marqueDeRencontre(rencontre.id)]: true } : flags);

/** Les membres de la rencontre `rencontre`, chacun sous l'id de son entité (`Combatant.id === SceneEntity.id`), que `finalizeBattle` réconcilie.
 *  #2333 ; MSRC 29 l.7-17 ; MDG 68 l.7-18 */
function enrolerLesMembres(o: Enrolement, rencontre: RencontreAEnroler): { corps: Combatant[]; ids: ReadonlySet<string> } {
  const { get, scene, sortie, cat } = o;
  const parId = new Map(scene.entities.map((e) => [e.id, e]));
  const roster = (rencontre.members ?? []).flatMap((m): MembreEnrole[] => {
    const ent = parId.get(m.entityId.id);
    return ent ? [{ m, ent }] : [];
  });
  const accueil = accueilDuGroupe(get());
  const corps = roster.map(({ ent }) => entreeEnRencontre(ficheExigeeDuPnjDeScene(get(), ent, accueil), sortie, get().catalogue));
  const voie = get().travelPlan?.vehicle?.voie;
  if (voie) for (const coque of corps.filter(isVehicle)) Object.assign(coque, { voie });
  roster.forEach(({ m }, i) => {
    corps[i].camp = m.camp ?? 'ennemis';
    if (m.ai) corps[i].aiControlled = true;
    if (m.mount) corps[i].mountable = true;
  });
  donnerSaCoqueAuGroupe(o, roster, corps);
  mettreEnSelle(roster, corps, cat);
  if (!get().flags[marqueDeRencontre(rencontre.id)]) {
    // Ce qu'ils ont subi AVANT la rencontre : le journal du combat ne le dit pas comme un coup reçu.
    const ctx = { idNeuf: get().forgerUnId, auteurId: null, catalogue: cat, now: get().gameTime };
    roster.forEach(({ m }, i) => { if (m.ops) applyOps(corps[i], m.ops, ctx); });
  }
  return { corps, ids: new Set(roster.map(({ ent }) => ent.id)) };
}

/** Les invocations posées dans la scène, hors des `membres` de la rencontre, au camp que leur Sort leur donne. LDB 46 l.96 */
const invocationsDeLaScene = ({ get, sortie, cat }: Enrolement, membres: ReadonlySet<string>): Combatant[] =>
  invocationsEnScene(get()).filter((c) => !membres.has(c.id))
    .map((c) => entreeEnRencontre(garanti(ficheDuPnjDeScene(get(), c.id, null), c.id, 'fiche de l’invocation'), sortie, cat));

/** La coque que la rencontre désigne comme le navire de campagne prend son état : ses avaries, ses améliorations, sa charge et ses
 *  pièces. #30 ; MDG 56 l.97-115 */
function donnerSaCoqueAuGroupe({ get, cat }: Enrolement, roster: readonly MembreEnrole[], corps: readonly Combatant[]): void {
  const { vessel, travelPlan } = get();
  const [rang, autre] = roster.flatMap(({ m }, i) => (m.navireDeCampagne ? [i] : []));
  if (!vessel || rang === undefined || autre !== undefined) return;
  if ((travelPlan?.sea || travelPlan?.river || travelPlan?.air) && !estLeNavireDeCampagne(travelPlan.vehicle, vessel)) return;
  const coque = corps[rang];
  if (coque.camp !== 'groupe' || !estNavire(coque, cat) || !lierLaCoqueDeCampagne(coque, vessel)) return;
  rechargerLesAvariesDuNavire(coque, vessel, cat);
  coque.upgrades = vessel.upgrades ? [...vessel.upgrades] : undefined;
  coque.cargoEnc = chargeDuNavireDeCampagne(get(), cat);
  coque.carene = careneDuNavire(vessel, get().gameTime, cat);
  const postes = postesDeLaCoque(roster[rang].ent.postes, entreeDe('vehicles', vessel.vehicleId, cat));
  if (postes) prendreLesPieces(coque, vessel, postes, cat);
  if (travelPlan?.vehicle && estLeNavireDeCampagne(travelPlan.vehicle, vessel)) {
    synchroniserLesEtatsNavals(coque, travelPlan.vehicle, cat);
    coque.cadences = structuredClone(travelPlan.vehicle.cadences);
  }
  if (vessel.label) coque.label = vessel.label;
}

/** Chaque membre que la rencontre dit à cheval monte SUR sa monture, dont il partage la position. LDB 14 l.177 */
function mettreEnSelle(roster: readonly MembreEnrole[], corps: readonly Combatant[], cat: Catalogue): void {
  roster.forEach(({ m: { ridesEntityId } }, i) => {
    const monture = ridesEntityId && corps[roster.findIndex(({ ent }) => ent.id === ridesEntityId.id)];
    if (!monture || !accepteUnCavalier(monture, corps[i], cat)) return;
    monture.mountable = true;
    mountUp(corps[i], monture, []);
    harnacher(corps[i], monture);
  });
}

/** Le cap d'une coque à la pose de son équipage : celui de son entité ; un navire tiré, sans cap d'auteur, celui de `orienterLesCombattants`,
 *  vers l'adversaire le plus proche. */
const capALaPose = ({ scene, cat }: Enrolement, corps: readonly Combatant[]) => (coque: Combatant): Dir8 | undefined => {
  const cap = scene.entities.find((e) => e.id === coque.id)?.facing, { pos } = coque;
  if (cap || !pos || !corps.some((c) => coque.crewIds?.includes(c.id) && tireLaCoque(c, cat)) || !estNavire(coque, cat)) return cap;
  const adversaire = maxBy(corps.filter((c) => c.pos && seCombattent(campOf(c), campOf(coque))), (c) => -distanceEntre(echelleDe(scene), c.pos!, pos))?.item;
  return adversaire && facingToward(pos, adversaire.pos!, echelleDe(scene));
};

/** Les bêtes du groupe à l'attelage de son navire, à l'eau devant sa proue ; sans place, comme sur la scène du pont, elles n'entrent
 *  pas en rencontre. TOS 24 l.9-19 */
function attelageDuNavire(o: OuvertureDuCombat, enPlace: readonly Combatant[], rencontre: readonly Combatant[]): Combatant[] {
  const { get, scene, cat, sortie } = o;
  const coque = rencontre.find((c) => c.pos && estLeNavireDeCampagne(c, get().vessel));
  if (!coque) return [];
  const betes = get().possessions.flatMap((p) => (p.nature === 'bete' && tireLaCoque({ station: p.corps?.station }, cat) && possessionLaOuEstLeGroupe(get(), p) ? [projeterLaBete(p, { ...coque.pos! }, cat)] : []));
  if (!betes.length) return [];
  const equipage = coque.crewIds ?? [];
  coque.crewIds = [...equipage, ...betes.map((c) => c.id)];
  const corps = [...enPlace, ...betes];
  const placees = new Set(autoFormCrews(corps, scene, capALaPose(o, corps), cat, coque).map(({ mobile }) => mobile.id));
  const attelage = betes.filter((c) => placees.has(c.id)).map((c) => entreeEnRencontre(c, sortie, cat));
  coque.crewIds = [...equipage, ...attelage.map((c) => c.id)];
  return attelage;
}

/** En mer, le groupe est à bord de sa coque, celle de campagne sinon la première de son camp : il en est l'équipage, qui joue ses Tests et
 *  sombre avec elle ; à l'échelle de la mer, il est hors de l'ordre et du rendu. MDG 70 l.23 ; MDG 72 l.34 */
function embarquerLeGroupe({ get, cat }: OuvertureDuCombat, combatants: readonly Combatant[], passagers: readonly Combatant[]): void {
  const coque = combatants.find((c) => estLeNavireDeCampagne(c, get().vessel)) ?? combatants.find((c) => estNavire(c, cat) && campOf(c) === 'groupe');
  if (coque) coque.crewIds = [...new Set([...(coque.crewIds ?? []), ...passagers.map((c) => c.id)])];
}

/** Arme chaque corps de `entrants` parmi `combatants`, sert les pièces et pose chacun à sa case, à son altitude et à sa station. MDG 54-70 ; #7491 */
function installerLesCorps({ get, scene, cat, resolveTrapping, sortie }: Enrolement, combatants: Combatant[], entrants: Combatant[], batteries: readonly Batterie[]): void {
  const { vessel, travelPlan } = get();
  for (const c of entrants) chargerLesArmesDuCombattant(resolveTrapping, c, cat);
  applyShipPostes(entrants, get().catalogue);
  for (const { mise } of batteries) {
    const [poste] = garanti(combatants.find((c) => c.id === mise.machine.uid)?.postes, mise.machine.uid, 'poste de la machine');
    for (const id of mise.servants.slice(1)) renforcerLaPiece(garanti(combatants.find((c) => c.id === id), id, 'servant de la machine'), poste);
  }
  for (const c of entrants) {
    const bord = vehiculeDeBord(combatants, c, cat);
    if (bord?.pos) placeCombatant(c, scene, bord.pos, cat, { combatants });
  }
  // L'altitude de chaque véhicule, à lui et à son équipage : celle du vol pour l'appareil du groupe, sinon celle de son entité.
  for (const v of entrants.filter(isVehicle)) {
    const duVol = estLeNavireDeCampagne(v, vessel) ? travelPlan?.air?.altitude ?? travelPlan?.vehicle?.altitude : undefined;
    poserLAltitude(combatants, v, duVol ?? v.altitude ?? 0);
  }
  // `placeCombatant` stampe `pos.h`, le relief que lisent la distance verticale et le tir en contrebas.
  for (const c of entrants) if (c.pos) placeCombatant(c, scene, c.pos, cat, { combatants });
  const station = { idNeuf: get().forgerUnId, catalogue: cat };
  for (const c of entrants) sortie.push(...accorderLaStation(combatants, c, station));
}

/** La Surprise que la rencontre déclare a-t-elle lieu ? LDB 13 ; EDOC 053 l.31 */
function surpriseALOuverture({ get, enc, opts }: OuvertureDuCombat): boolean {
  const etape = get().travelPlan;
  const groupeProtege = enc.surprise === 'groupe' && (opts?.noSurprise === 'groupe' || (!!etape?.land && groupeAuxAguets(etape.stage)));
  return opts?.noSurprise !== true && !groupeProtege;
}

/** La bataille à son ouverture : personne n'est actif (`turn: -1`) tant que `lancerLeRound` n'a pas posé le premier tour, et l'ordre
 *  attend la phase d'Initiative (`reprendreLOuverture`). LDB 17 l.25 ; AA 84 l.51-63 */
function batailleOuverte({ get, cat, enc, camps, sortie }: OuvertureDuCombat, combatants: Combatant[], embusque: CampDeLaRencontre | undefined): Omit<BattleState, 'zones'> {
  return {
    combatants, order: [], baseOrder: [], turn: -1, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, over: null, objetsUtilises: [],
    log: prolonger(get(), [], [ev('round', entreeDeJalon({ flux: 'combat', moment: 'ouverture' })), ...evLines(sortie, 'etat')]),
    victoryCondition: enc.victoryCondition,
    ...(enc.rixe || rixeEnCours(get()) ? { banRanged: true, coupsRetenus: true } : { banRanged: enc.banRanged }),
    camps, siege: enc.siege, dangereuse: enc.dangereuse, butinDesVaincus: enc.butinDesVaincus, deroute: enc.deroute,
    advantagePools: groupAdvantage(cat) ? startAdvantagePools(combatants, embusque, cat, { ...enc, camps }) : undefined,
  };
}

/** La réserve du scénario de l'ouverture `o` : les compagnies que ses membres retiennent, et leur chemin. */
function reserveDuScenario({ opts, departs, attend }: OuvertureDuCombat): Parameters<typeof poserLeScenario>[3] {
  const { camps, scenario } = opts ?? {}, reserve = scenario?.reserve;
  if (!reserve || !departs || !camps) return undefined;
  const rang = CAMPS_ADVERSES.indexOf(reserve.camp);
  const tenus = (liste: readonly AdversaireDuCombat[]): AdversaireDuCombat[] => liste.flatMap(({ compagnie, membres }) => {
    const retenus = membres.filter((id) => attend.has(id));
    return retenus.length ? [{ compagnie, membres: retenus }] : [];
  });
  return {
    camp: reserve.camp, auRound: reserve.auRound, compagnies: tenus([camps.groupe ?? [], ...camps.adverses][rang]),
    depart: { ...departs[rang].depart }, cible: { ...departs[rang].cibles[0] },
  };
}
