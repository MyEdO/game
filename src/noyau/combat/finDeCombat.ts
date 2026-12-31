import { evacuerLesVehicules } from '../stationABord';
import { EFFET_BETE_EN_FUITE } from '../../engine/effetsActifs';
import { nomDe } from '../../engine/nom';
import { maxBy } from '../../engine/pick';
import { groupesDe, groupMatch } from '../../engine/groups';
import type { PlayerText } from '../../i18n/playerText';
import { nomDejaVu, porteurEnVue } from '../visionDuGroupe';
import type { Jeu, BattleState } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { PendingVictory, Perte, PertesDesCamps } from '../pendings/echeances';
import type { SouffleAuPoint } from '../pendings/cloture';
import type { SouffleDeSort } from '../pendings/gels';
import type { FileDeFrappes } from '../pendings/fuite';
import type { LootGear } from '../pendings/butin';
import type { Combatant, Difficulty, DiseaseExposure } from '../../engine/types';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { entiteDAction, ev, evDuGeste, evLines, journaliser, prolonger } from '../combatLog';
import type { AuteurDuGeste, CombatEventKind } from '../combatLog';
import { t as tr } from '../../i18n';
import type { Applique } from '../../engine/faits';
import { setVesselHull, persistHullWounds, coqueDuNavireDeCampagne, ecrireLesEffetsDuNavire } from '../voyageEnMer/coque';
import { postesDeLaCoque } from '../../engine/vehicle';
import { estLeNavireDeCampagne, garderLaCoque, rendreLesPieces } from '../monde/coqueDeCampagne';
import type { IssuesDesCamps } from '../../engine/combat';
import { clearEngagementOf } from '../../engine/engagement';
import { mouvementImpose, refusDeLaMontureEmportee } from '../refusDuTour';
import { adversairesEngages } from './surnombre';
import { expositionDesDecors, distanceAuSol, porteeDuContact } from '../monde/footprint';
import { freeAttackSourcesOf, exposeChaqueJour } from '../triggeredEffects';
import { maitriseLaMalepierre, malepierreItemOf } from '../../engine/magic';
import { flattenFlow } from '../../engine/flowCore';
import { estOpDAttaquesSubies } from '../../engine/famillesDOps';
import { poserEnScene, survitALaRencontre } from '../summonFlow';
import { etapeDExposition, liesParLaCorruption } from '../corruptionFlow';
import { degresDExposition, pireExposition, recoitLaCorruption } from '../../engine/corruption';
import type { ExposureLevel } from '../../engine/corruption';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { easeDifficulty } from '../../engine/tests';
import type { TestResult } from '../../engine/tests';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { synchroniserLesEtatsNavals } from '../../engine/shipCritical';
import { tenirLesBetesDuNavire } from '../navireOps';
import { brulerHorsDuRound, eteindreLeFeu, fixerLUsureDuMateriel } from '../incendieDeCoque';
import { monterLesVagues, resolveShipUnits } from '../shipCrew';
import { adversesEnJeu, seFinitSansLeGroupe } from './blocsEnJeu';
import { faireEntrerLaReserve, SANS_RENFORT, type RenfortsEntres } from '../entreeDesHeros';
import { accueillirLesRenforts } from './entreeEnLice';
import { beginShipwreck } from '../shipwreck';
import { isEngin, isInanimate } from '../../engine/structures';
import { retirerLePoste } from '../../engine/items/lacher';
import {
  actorIn,
  apresLeReport,
  ecrireActeur,
  inBattleId,
  porteurParId,
  possessionEnJeu,
  acteursEnJeu,
  betesSuivies,
  corpsDuCouple,
} from '../monde/combatants';
import { ecrireLeCorpsDeLaBete, estVivante } from '../../engine/possession';
import { detruireLaPossession } from '../possessionsFlow';
import {
  auSeuilDeBlessures,
  finDUnCamp,
  finSi,
  introductionsDesCamps,
  issueDeLObjectif,
  issuesDesCamps,
  sortieDuGroupe,
  autourDe,
} from '../objectifDeBataille';
import { sceneZoneTiles } from '../monde/zones';
import { blocDuCamp, campDesigne, campsPresents } from '../blocs';
import type { FinDeLObjectif } from '../objectifDeBataille';
import { payerLOffrande, remettreAuVainqueur, tenirLesObjetsDuScenario } from '../objetsDuScenario';
import { ficheDuPnjDeScene } from '../monde/sceneNpc';
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { touchActors } from '../combatOrParty';
import { adverseAuGroupe, campOf, CAMPS_ADVERSES, followsCharacterRules, type CampDeLaRencontre } from '../../engine/relations';
import type { Camp } from '../../engine/relations';
import { payerLesVictoires } from '../paieDesAmbitions';
import {
  estTerrasse,
  isOutOfAction,
  hasCondition,
  applyZeroWounds,
  hemorragieImmediate,
  COND,
  effetActif,
  absentDuMonde,
  partiDebout,
  sortirDeLaRencontre,
  sourceDeLEtat,
} from '../../engine/conditions';
import { carryOverState, sortieDeRencontre } from '../../engine/persistence';
import { auteurDeLaCause, constaterDeces, sortDeLaCause, survivreParLeDestin } from '../../engine/fortune';
import { diseaseDefs, epreuveDeContraction, sujetDeContraction, tireSonEpreuve } from '../../engine/disease';
import { expositionDue, trierLesExpositions } from '../../engine/expositionDeMaladie';
import type { EpreuveDeMaladie, PorteurDeMaladies } from '../../engine/disease';
import { prendreAmputationsDifferees } from '../../engine/critical';
import { rangeeADistance, rangeeDeDispersion } from '../../engine/scatter';
import { dayIndex } from '../../engine/clock';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entreeDe, entreeOfferteDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../../engine/regimeDesBlessures';
import { combatStakeRef, derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { toBrass, fromBrass } from '../../engine/money';
import { perdreUnHomme } from '../marques';
import { partyMoneyTotal, condCtx } from '../bourseFlow';
import { usurerLesStructures, type Scene, type VictoryCondition } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { mouvementDonne, mountOf, reserveDeCourse, movementRemaining, desengagerLeCouple } from '../mount';
import { distanceDeCombat } from '../monde/lineOfSight';
import { poserLAltitude } from '../monde/shipPostes';
import { estNavire } from '../../engine/coque';
import { ETATS_HORS_DE_COMBAT } from '../../engine/etatsHorsDeCombat';
import { refreshAllDefendedPsych, clearPsychOf } from '../../engine/psychology';
import { meteoDuLieu, cielSubiPar } from '../meteoDuLieu';
import { distancesDeMarcheVers, placesAPortee, moveReachFor, pushAway, tileKey, tileFromKey, arretSurLeChemin } from '../monde/path';
import type { Pt } from '../monde/path';
import { casesDansLaPortee } from '../../engine/grid';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { peserLesBandes } from '../deroute';
import { emmenerLesBetesDeCharge } from '../lienDeLaBete';
import { offrirLaPoursuite, poursuivreLesFuyards } from '../poursuiteDuCombat';
import { balayerLesGrappins } from '../grappins';
import { moveEnv } from '../monde/combatGeometry';
import { garderLesFichesDesPnj, removeEntities } from '../combatPlacement';
import { releaseSeat, releaseUnavailableSeats } from '../monde/seating';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { applyEffects, EFFECT_HANDLERS, echoirLesReconstitutions } from '../effets/effets';
import { gearFromEffects, butinDesVaincus, vaincusADepouiller, verserLesBourses, avantLesPertes, pertesDuCombat } from '../effets/butin';
import { drainPendingLog } from '../effets/journal';
import { cloturer, comptePorteursDeSuite } from '../effets/suites';
import { bandeTenue, jetSurfaced } from '../sieges';
import { routeTriggeredTest, acheverLesEffetsSansEtat } from './triggeredTest';
import { defaireLesCouples } from './desarconnement';
import { lacherLesTraines } from './etrier';
import { lacherPrise } from './paroi';
import { avantLeCoupEnSuspens, destinEnAttente, ouvrirLaFenetreDuDestin } from './hitModifiers';
import { testDeCombatBrut, resolveManeuver } from '../combatManeuvers';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { runCascadeImmediate, bornerLaSequenceOuverte, dropBattleSequences, libererLesPnjsHeberges } from '../cascade';
import { nightBands, splitBandRows } from '../nightBands';
import { combatEndBands } from '../combatEndBands';
import { surfaceOf, monoStep, pousseSi, openSequence, openBand, pushMono, stepPrecision } from '../rollSeam';
import { ligneDeContraction } from '../contraction';
import { bandeDeContraction, etapesDesEpreuves, ouvrirLesEpreuves, porteurDeContraction } from '../maladiesALaPorte';
import type { EpreuveATirer } from '../maladiesALaPorte';
import { garderLesAbsents, rappelerLesFinsDeTour, rappelerLesOrphelins, rappelerSansLanceur } from '../retraitDuJeu';
import type { BuiltCascadeStep } from '../stepBrand';
import { entreeDeConsequencePerdue, entreeDeJalon } from '../../engine/journal';
import type { Designe, EntreeDuJournal } from '../../engine/journal';
import { compagnieDeLaPlace, effectifDeLaCompagnie, herosPlaces, membreParId, placeDuHeros, survivantsPlaces } from '../compagnies';
import { repartirLeButin } from '../affairesDesMorts';
import { receveursDuButin } from '../lieutenants';
import { effetAgissant } from '../../engine/suspension';
import { mirrorPools } from '../../engine/advantagePool';
import {
  laFuite,
  poserLeBrise,
  casesDeLaFuite,
  casesDuMouvement,
  tenantDeLObjetDuSort,
  milieuDuSort,
  cheminDuDeplacement,
  disparuDeLaRencontre,
  opDeLaFrappe,
} from './deplacement';
import { ouvrirLaDispersion, menerLeCouple } from './crochets';
import { crediterLAuteur, auteurEnVictime, eprouverLeLien, exploser, finirLesCritiques } from './critique';
import { collapseStructure } from './critiqueDeStructure';
import { activeCombatant } from './arme';
import { markActed, scellerLeDeplacement } from './tourPilote';
import { retarderLaMort, effacerLesTelegraphes, accorderLOrdreDesAppareils } from './tour';
import { delierLeHorsDeCombat, rebondir } from './coup';
import type { ActionId } from './arme';
import { poursuivreLesFrappes } from './gratuites';
import { coupEnCours } from './defense';

/**
 * COMPLÉTION de la Fuite (LDB 15 l.66-68), APRÈS que le coup gratuit soit résolu : États Brisés d'un
 * Test de la fiche `fuite` raté, puis libération de TOUS les Engagements et budget de Course dans la direction
 * opposée à l'adversaire (« Une fois que ce coup gratuit est résolu, vous pouvez vous déplacer jusqu'à
 * la limite de votre Mouvement de Course […] dans la direction opposée à celle de votre adversaire »).
 * SOURCE UNIQUE des deux chemins : application directe (`rompreLeContact.ts`) et reprise APRÈS une étape de
 * Déviation Critique (applier `mouvementDeFuite` ci-dessous) — le Mouvement se calcule donc toujours sur l'état
 * du fuyard APRÈS le coup (une Blessure critique à la jambe le ralentit).
 */
export function completeFlee(get: Get, set: SetFn, moverId: string, foeId: string, broken: number, sansCoup = false): Applique {
  const fuite = laFuite(get(), moverId, foeId);
  if (!fuite) return [];
  const { battle, scene, mover, foe } = fuite;
  const brise = poserLeBrise(mover, broken, get().catalogue);
  const log = prolonger(get(), battle.log, brise.map((e) => ev('peur', e, mover.id)));
  for (const f of adversairesEngages({ active: mover, battle }, get().catalogue)) desengagerLeCouple(battle, mover, f);
  set({ battle: { ...battle, action: null, rupture: { voie: 'fuite', sansCoup }, reachable: casesDeLaFuite(scene, battle, mover, foe, get().catalogue), log } });
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return brise;
}

/** Joue à l'ouverture de son tour le déplacement que son tour impose à `c` (`mouvementImpose`) : tout son Mouvement y passe.
 *  `errer` le mène dans une direction de la Dispersion, tirée à la porte des dés (`ouvrirLaDispersion`, `faireErrer`) ;
 *  `rejoindre`, à la case de sa Course (`reserveDeCourse`) la plus proche du contact de sa cible, ou du milieu du Sort (`milieuDuSort`). Engagé, il ne bouge pas.
 *  LDB 15 l.43-49, l.68 ; VDM 51 l.107 ; VDM 69 l.40 ; PDTC 27 l.192 */
export function jouerLeMouvementImpose(get: Get, set: SetFn, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  const impose = battle && !isOutOfAction(c, cat) ? mouvementImpose(battle, c, cat) : undefined;
  if (!battle || !scene || !c.pos || !impose || refusDeLaMontureEmportee(battle, c, cat)) return;
  const cases = casesDuTour(battle, scene, c, impose.op.geste === 'rejoindre', cat);
  const metres = movementRemaining(battle, c, echelleDe(scene), cat) * sceneMetresPerTile(scene);
  set({ battle: { ...battle, ...mouvementDonne(scene, battle, c, cat), moveSnapshot: null } });
  if (!cases.size || adversairesEngages({ active: c, battle }, cat).length) return;
  journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: c.id, nom: nomDe(c) }, { verbe: 'subirLeMouvement', source: impose.source })] });
  if (impose.op.geste === 'errer') {
    ouvrirLaDispersion(set, { depuis: { ...c.pos }, vers: { ...c.pos }, distance: { n: 0, sides: 1 }, unite: 'm', distancePosee: metres, chute: { genre: 'errance', marcheurId: c.id } }, cat);
    return;
  }
  const couple = corpsDuCouple(battle, c);
  const lanceur = inBattleId(battle, impose.lanceurId);
  const cible = impose.op.geste === 'rejoindre' && impose.op.who === 'lanceur' ? lanceur && !isOutOfAction(lanceur, cat) ? lanceur : undefined
    : impose.op.geste === 'rejoindre' && impose.op.who === 'objet' ? tenantDeLObjetDuSort(battle, impose)
    : battle.combatants.filter((k) => k.pos && !couple.includes(k) && !isInanimate(k) && !isOutOfAction(k, cat))
      .sort((a, b) => distanceDeCombat(scene, c, a, cat) - distanceDeCombat(scene, c, b, cat))[0];
  const but = impose.op.geste === 'rejoindre' && impose.op.who === 'point' ? milieuDuSort(battle, impose) : cible?.pos && { ...cible, pos: cible.pos };
  if (!but) return;
  const geom = mountOf(battle, c) ?? c;
  const chemin = cheminAuPlusPres(battle, scene, c, cases, placesAPortee(scene, geom, but, porteeDuContact(scene), cat), cat);
  if (chemin) acheverLeMouvementImpose(get, set, c, chemin);
}

/** Les cases que `c` gagne de son Mouvement, ou, `enCourse`, de sa Course (`reserveDeCourse`). */
const casesDuTour = (battle: BattleState, scene: Scene, c: Combatant, enCourse: boolean, cat: Catalogue): Map<string, number> =>
  casesDuMouvement(scene, enCourse ? { ...battle, runBudget: reserveDeCourse(battle, c, 0, echelleDe(scene), cat).total } : battle, c, cat);

/** Le chemin de `c` à la case de `cases` la plus proche, à la marche, de l'une des places `places` ; `null` s'il y est déjà. */
function cheminAuPlusPres(battle: BattleState, scene: Scene, c: Combatant, cases: ReadonlyMap<string, number>, places: Pt[], cat: Catalogue): Pt[] | null {
  const geom = mountOf(battle, c) ?? c, pos = garanti(c.pos, c.id, 'case du mobile');
  const { vers } = distancesDeMarcheVers(scene, places, moveEnv(scene, battle, geom, cat), cat);
  const reste = (k: string) => vers(k) ?? Infinity;
  const ici = tileKey(pos.x, pos.y, pos.z ?? 0);
  const arrivee = [...cases.keys()].reduce((mieux, k) => (reste(k) < reste(mieux) ? k : mieux), ici);
  return arrivee === ici ? null : cheminDuDeplacement(scene, battle, c, pos, tileFromKey(arrivee), cat);
}

/** Joue le tour de la personne du scénario `c` (`PersonneEnBataille`), qui ne fait que marcher : attachée, elle ne bouge pas ; menée, elle court au
 *  côté de son escorte ; seule, elle marche vers le lieu suivant de son itinéraire, celui où elle arrive passant au bout. MyEdO/game#5215 */
export function promenerLaPersonne(get: Get, set: SetFn, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  const personne = battle?.scenario?.personne;
  if (!battle || !scene || !personne || !c.pos || personne.lien?.tient) return;
  const guide = personne.escorte ? inBattleId(battle, personne.escorte) : undefined;
  const casesDuLieu = (id: string): Pt[] => sceneZoneTiles(garanti(scene.effectZones?.find((z) => z.id === id), id, 'lieu de l’itinéraire'));
  const [ici, ...suivants] = personne.itineraire;
  const yEst = !guide && !!ici && casesDuLieu(ici).some((p) => p.x === c.pos!.x && p.y === c.pos!.y && (p.z ?? 0) === (c.pos!.z ?? 0));
  const itineraire = yEst ? [...suivants, ici] : personne.itineraire;
  const but = guide?.pos ? autourDe(guide.pos) : itineraire.length ? casesDuLieu(itineraire[0]) : [];
  const cases = casesDuTour(battle, scene, c, !!guide, cat);
  const chemin = but.length ? cheminAuPlusPres(battle, scene, c, cases, but, cat) : null;
  set({ battle: { ...battle, ...mouvementDonne(scene, battle, c, cat), moveSnapshot: null, ...(yEst ? { scenario: { ...battle.scenario!, personne: { ...personne, itineraire } } } : {}) } });
  if (chemin) acheverLeMouvementImpose(get, set, c, chemin);
}

/** `c` erre de `metres` au plus dans la direction de la rangée `direction` de la Dispersion : il s'arrête à l'obstacle, à
 *  l'occupant, au bord d'une chute et où son Mouvement s'épuise (`arretSurLeChemin`). VDM 51 l.107 */
export function faireErrer(get: Get, set: SetFn, c: Combatant, direction: number, metres: number): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !c.pos || isOutOfAction(c, cat)) return;
  const geom = mountOf(battle, c) ?? c;
  const env = moveEnv(scene, battle, geom, cat);
  const { dx, dy } = rangeeDeDispersion(direction, cat);
  const cases = casesDansLaPortee(metres, echelleDe(scene));
  const portee = moveReachFor(geom, scene, c.pos, cases, env, cat);
  const { chemin, chute } = pushAway(scene, { gx: dx, gy: dy }, c.pos, cases, env, cat);
  const { x, y } = c.pos;
  const pas = (chute === undefined ? chemin : chemin.slice(0, -1)).filter((p) => p.x !== x || p.y !== y);
  const arret = arretSurLeChemin(scene, [{ ...c.pos }, ...pas], portee, cases, env, cat);
  if (arret && arret.chemin.length > 1) acheverLeMouvementImpose(get, set, c, arret.chemin);
}

/** Mène `c` au bout de `chemin` (`menerLeCouple`) et juge l'issue du combat que ses traversées ont pu clore. */
function acheverLeMouvementImpose(get: Get, set: SetFn, c: Combatant, chemin: Pt[]): void {
  menerLeCouple(get, set, c, chemin, chemin.slice(1));
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
}

/** Émet `onBlessuresRegagnees` quand `c` vient d'en regagner (`blessuresRegagnees`), puis `onZeroWounds` UNE fois par chute des Blessures de `c` à 0 : celle que la bascule a notée avec sa cause
 *  (`reduitAZero`), sinon ses Blessures trouvées à 0 (garde `zeroNotifie`, réarmée quand elles remontent) ; ce que
 *  l'événement met hors de combat l'est par l'auteur de la chute (LDB 85 l.98 ; EDOC 104 l.52 ; #5578). Puis
 *  `onSlain` UNE seule fois pour un combattant mis HORS DE COMBAT — effets de DONNÉE
 *  « à la mise hors de combat » (Jardin de cadavres, EERC 080 l.27) — et `onKill` sur son auteur (`misHorsDeCombatPar`,
 *  `crediterLAuteur`). Atteignable par plusieurs chemins de bascule → garde d'unicité `slainNotified`, réarmée quand le
 *  combattant revient en action. Émet aussi `onDeath` UNE fois au passage à la mort (garde `mortNotifiee`), et `onKill`
 *  sur celui qui tue (`deces`) quand ce n'est pas l'auteur de la mise hors de combat : l'achèvement d'un Inconscient
 *  (LDB 85 l.17) ; la mort constatée prend l'heure ; un homme venu d'un poste le quitte (`perdreUnHomme`) ; l'autre bout de son lien est éprouvé (`eprouverLeLien`). Rend les entrées de journal par acteur : celles
 *  d'`onKill` sous l'auteur, celles du lien sous l'éprouvé, les autres sous `c`. #5347 */
function notifySlain(get: Get, set: SetFn, c: Combatant): { actorId: string; lines: EntreeDuJournal[] }[] {
  const lines: EntreeDuJournal[] = [];
  const sink = (entree: EntreeDuJournal) => lines.push(entree);
  const parActeur = [{ actorId: c.id, lines }];
  if (c.blessuresRegagnees) {
    delete c.blessuresRegagnees;
    emitCombatEvent('onBlessuresRegagnees', { get, set, battle: get().battle, self: c, sink });
  }
  const chute = c.reduitAZero;
  delete c.reduitAZero;
  const aZero = c.wounds.current <= 0;
  if (chute || (aZero && !c.dead && !c.zeroNotifie)) {
    const enAction = !isOutOfAction(c, get().catalogue);
    const auteur = c.misHorsDeCombatPar;
    emitCombatEvent('onZeroWounds', { get, set, battle: get().battle, self: c, sink, triggerCtx: { cause: chute?.source } });
    if (enAction && isOutOfAction(c, get().catalogue)) c.misHorsDeCombatPar = auteur;
  }
  if (aZero) c.zeroNotifie = true;
  else delete c.zeroNotifie;
  const debout = !isOutOfAction(c, get().catalogue);
  if (debout) { delete c.corpsPerdu; delete c.ameBannie; }
  if (debout || absentDuMonde(c)) delete c.slainNotified;
  else if (!c.slainNotified) {
    c.slainNotified = true;
    releaseSeatsOfDowned(get, set); // un corps mis hors d'action ne tient plus sa chaise
    crediterLAuteur(get, set, 'horsDeCombat', c, c.misHorsDeCombatPar, parActeur);
    emitCombatEvent('onSlain', { get, set, battle: get().battle, self: c, sink, triggerCtx: auteurEnVictime(get, c.misHorsDeCombatPar) });
  }
  if (c.dead && !c.mortNotifiee) {
    c.mortNotifiee = true;
    if (c.deces) c.deces = { ...c.deces, a: get().gameTime };
    const tueur = c.deces ? auteurDeLaCause(c.deces) : null;
    if (tueur !== c.misHorsDeCombatPar) crediterLAuteur(get, set, 'mort', c, tueur, parActeur);
    emitCombatEvent('onDeath', { get, set, battle: get().battle, self: c, sink, triggerCtx: { ...auteurEnVictime(get, tueur), cause: sortDeLaCause(c.deces) } });
    if (c.summon?.poste) lines.push(...perdreUnHomme(get, set, c.summon.poste.bien, c.summon.poste.id));
    parActeur.push(...eprouverLeLien(get, set, c));
  }
  return parActeur;
}

/** Le BALAYAGE UNIQUE des mises hors de combat et des morts (#5347) : `notifySlain` sur chaque acteur en jeu
 *  (`acteursEnJeu`), sur chaque héros placé hors de la rencontre (`herosPlaces`) et sur chaque bête ou serviteur suivi (`betesSuivies`, #6143, #6536, #7465), sauf le héros dont le Destin est en suspens (`destinEnAttente`, `avantLeCoupEnSuspens`, LDB 17 l.29), ses lignes au
 *  journal. Une mort en suspens (`mortEnSuspens`, `hemorragieImmediate`) ouvre sa fenêtre au joueur qui tient son porteur (`jetSurfaced`) ; un
 *  porteur que personne ne tient dépense son Point d'office. Appelé par `checkBattleOver`, qui suit chaque résolution de combat, et à la fin de chaque verbe de premier
 *  niveau (`partie.ts`, `appeler`), hors bataille compris (#3984), et en tête de `fermerLaSerieSubie`, dont la sortie
 *  de rencontre retire l'assaillant d'`acteursEnJeu` et efface `misHorsDeCombatPar` dans le même geste. Les bêtes qui mènent un
 *  navire se comptent après lui (`tenirLesBetesDuNavire`). Même couture : l'actif
 *  qui perd ce Round (`loseNext*.ceRound`) y perd ce qui reste du budget de son tour. L'invité n'a pas l'autorité du jeu.
 *  Les objets du scénario suivent (`tenirLesObjetsDuScenario`, MyEdO/game#5215). */
export function constaterLesMisesHorsDeCombat(get: Get, set: SetFn): void {
  if (get().net.mode === 'invite') return;
  const enCours = get().battle;
  const actif = enCours && !enCours.over ? activeCombatant(enCours) : undefined;
  if (actif?.loseNextAction?.ceRound && !enCours!.acted) {
    // VDM 10 l.139
    const tenue = actif.loseNextAction.cause === 'perdue' ? 'actionPerdue' : enCours!.reserveTenue;
    set({ battle: { ...markActed(get, set), reserveTenue: tenue } });
  }
  if (actif?.loseNextMovement?.ceRound) {
    const b = get().battle!;
    const reste = movementRemaining(b, actif, sceneMetresPerTile(get().scene));
    if (reste > 0) set({ battle: { ...b, movementUsed: b.movementUsed + reste, reachable: new Map() } });
  }
  let touche = false;
  const mortes: Combatant[] = [];
  const porteurs = new Map([...betesSuivies(get()), ...herosPlaces(get()), ...acteursEnJeu(get())].map((c) => [c.id, c]));
  for (const c of porteurs.values()) {
    if (destinEnAttente(get(), c.id) || avantLeCoupEnSuspens(get(), c.id)) continue;
    const { catalogue, battle, pendingFateSave, pendingCascade } = get();
    const suspens = c.mortEnSuspens ?? ((c.fate ?? 0) > 0 && hemorragieImmediate(c, catalogue)
      ? { cause: { genre: 'hemorragie' } as const, auteur: sourceDeLEtat(c, COND.hemorragique) } : undefined);
    if (suspens) {
      // Le d10 et le Destin de la fin de Round ont leur propre reprise.
      if (pendingCascade?.repriseDuRound) continue;
      if (jetSurfaced(get(), c) && (c.fate ?? 0) > 0) {
        c.mortEnSuspens = suspens;
        if (!pendingFateSave) ouvrirLaFenetreDuDestin(get, set, { heroId: c.id, source: 'immediate', cause: suspens.cause });
        continue;
      }
      const sortie: Applique = [];
      if (!survivreParLeDestin(c, suspens.cause, suspens.auteur, !apresLeReport(get()) && !!inBattleId(battle, c.id), sortie, catalogue)) constaterDeces(c, suspens.cause, suspens.auteur, sortie, catalogue);
      journaliser(get, set, sortie, c.dead ? 'mort' : 'information', { actorId: c.id });
      touche = true;
    }
    if (retarderLaMort(battle, c, catalogue)) { touche = true; continue; }
    if (battle && isEngin(c) && isOutOfAction(c, catalogue)) for (const poste of c.postes ?? []) retirerLePoste(c, poste, battle.combatants, catalogue);
    touche ||= !!c.reduitAZero || !!c.blessuresRegagnees;
    const gardes = [c.zeroNotifie, c.slainNotified, c.mortNotifiee];
    for (const { actorId, lines } of notifySlain(get, set, c)) if (lines.length) journaliser(get, set, lines, 'mort', { actorId });
    if (!get().battle) journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
    delete c.dernierCoup;
    touche ||= gardes[0] !== c.zeroNotifie || gardes[1] !== c.slainNotified || gardes[2] !== c.mortNotifiee;
    if (c.dead && gardes[2] !== c.mortNotifiee) mortes.push(c);
  }
  if (touche) set(touchActors(get()));
  tenirLesBetesDuNavire(get, set, mortes);
  rappelerLesOrphelins(get, set);
  tenirLesObjetsDuScenario(get, set);
}

/** Coup finalisé : Premier sang (#471), 0 PB → À Terre (LDB 18 l.15), puis levée des liens d'une cible hors
 *  de combat (LDB 13). */
export function cloreLeCoup(get: Get, cible: Combatant, auteur: string | null, currentBefore: number, log: EntreeDuJournal[]): void {
  resolveFirstBlood(cible, auteur, get().battle?.victoryCondition, currentBefore - cible.wounds.current, log, get().catalogue);
  const consequences: Applique = [];
  if (cible.wounds.current <= 0 && !cible.dead) applyZeroWounds(cible, auteur, consequences, get().catalogue);
  log.push(...consequences);
  delierLeHorsDeCombat(get, cible);
}

/** Le souffle `s` éclate sur la case `land`, au bout de sa Dispersion ; le second n'a pas lieu quand la rangée `direction`
 *  ne le décale pas. DPG 27 l.117 */
export function faireTomberLeSouffle(get: Get, set: SetFn, s: SouffleAuPoint, direction: number, land: Pt): void {
  const cat = get().catalogue;
  if (s.rebond && !rangeeADistance(rangeeDeDispersion(direction, cat))) return;
  const attacker = porteurParId(get(), s.attaquantId);
  if (!attacker) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(s.arme.label) }, 'cible')], 'tir'); return; }
  if (!s.rebond) bus.emit(EVT.ANIM_FLOAT, { pos: land, text: tr('cf.dispersionFlottante'), kind: 'rate' });
  journaliser(get, set, exploser(get, set, attacker, s, land), 'tir', { actorId: attacker.id });
  set(touchActors(get()));
  checkBattleOver(get, set);
  rebondir(get, set, attacker, s, land);
}

/** Pousse le Test d'attaquant du lanceur `lanceur` d'un Sort Souffle, dont l'applier `souffleDeSort` joue la zone, ou la joue
 *  aussitôt quand son attaque est sans opposition. LDB 47 l.505 ; LDB 51 l.17 ; LDB 85 l.318 ; CRB 070 l.443 */
export function pousserLeSouffle(get: Get, set: SetFn, lanceur: Combatant, souffle: SouffleDeSort): void {
  const cat = get().catalogue;
  const { def } = souffle;
  if (!def.defense) return jouerLeSouffle(get, set, lanceur, souffle, null);
  const source = { kind: 'manoeuvre', id: def.id } as const;
  pushMono(set, (index) => ({
    id: `souffleDeSort-${lanceur.id}-${index}`, kind: 'souffleDeSort', label: dataLabel(def.label), actor: lanceur,
    ...testDeCombatBrut(lanceur, 'distance', undefined, cat), difficulty: def.difficulty ?? DIFFICULTE_PAR_DEFAUT,
    stake: derivedStake(source, cat), meta: { source, souffleDeSort: souffle },
  }), cat);
}

/** Résout la zone du Souffle `souffle` de `lanceur`, au jet `atk` d'attaquant, chaque victime subissant les Dégâts de son
 *  Projectile magique. LDB 47 l.505 ; LDB 51 l.17 */
export function jouerLeSouffle(get: Get, set: SetFn, lanceur: Combatant, { passe, cible, def, indice, projectile }: SouffleDeSort, atk: TestResult | null): void {
  resolveManeuver(get, set, passe, lanceur, def, indice, atk, 0, inBattleId(get().battle, cible), projectile);
  checkBattleOver(get, set);
}

/** Fin d'une reprise auto-contenue (Test opposé, Projectile) : cible neutralisée → on lève engagement +
 *  effets psy (parité avec la mêlée), le journal de la reprise, la fin de combat. */
export function cloreLaReprise(get: Get, set: SetFn, target: Combatant, log: EntreeDuJournal[], attackerId: string): void {
  if (isOutOfAction(target, get().catalogue)) {
    clearEngagementOf(get().battle?.combatants ?? [], target.id);
    clearPsychOf(get().battle?.combatants ?? [], target.id);
    refreshAllDefendedPsych(get().battle?.combatants ?? []); // l’Amour ne se clôt pas à la chute d’UN aimé (l.75) : verdict re-mesuré
  }
  journaliser(get, set, log, 'critique', { actorId: attackerId, targetId: target.id }); // acteur = attaquant, sujet = cible (parité mode melee)
  checkBattleOver(get, set);
}

/**
 * Clôt une action JOUEUR résolue (soin / incantation / Focalisation, et futures actions hors combat) :
 * EN COMBAT consomme l'Action (`acted`/`action:null`/`selectedSpellId:null`), journalise dans `battle.log`
 * et vérifie la fin de combat ; HORS COMBAT trace le `journal`. C'est la SORTIE commune — `combatOrParty`
 * fournit la RÉSOLUTION des acteurs (`actorIn`/`touchActors`), ce helper la finalisation.
 * `selectedSpellId:null` est neutre pour une action non-incantation (déjà null).
 * `geste` nomme l'auteur des lignes (`null` : un auteur hors des combattants, le chirurgien PNJ de l'infirmerie) et
 * l'action jouée, que la première ligne porte. `gratuite` : le geste ne prend pas l'Action, et rend le déplacement irrévocable.
 */
export function finishPlayerAction(get: Get, set: SetFn, geste: { auteur: string; action?: ActionId } | { auteur: null }, lines: EntreeDuJournal[], kind: CombatEventKind = 'information', gratuite = false): void {
  const qui: AuteurDuGeste = geste.auteur === null ? {} : { actorId: geste.auteur, entite: 'action' in geste ? entiteDAction(geste.action) : undefined };
  const battle = get().battle;
  if (battle) {
    // Filet de sécurité (cf. applyAttackResult) : un hook profond (ex. `onGainCondition` d'un ennemi
    // touché par les ops d'un sort de soutien, OU un rider de Domaine) a pu pousser des lignes dans la
    // file différée APRÈS les drains inline d'`applyCast` → on les DRAINE ici et on les passe en `extra`
    // au routage unique, qui les écrit dans le MÊME `log` que `lines`. File vide (heal/focus) → no-op.
    const b = gratuite ? scellerLeDeplacement(get, set) : markActed(get, set); // scellé AVANT la copie du journal : les lignes du Test d'approche en font partie
    const extra = drainPendingLog(get, set);
    set({ battle: { ...b, action: b.teleportes ? 'teleportation' : null, selectedSpellId: null, selectedSupportUid: undefined, sortLibre: undefined } });
    journaliser(get, set, lines, kind, { ...qui, extra });
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
  } else {
    set(touchActors(get()));
    journaliser(get, set, lines, kind, qui);
    bus.emit(EVT.SCENE_DIRTY);
  }
}

/** `lanceur` est-il « à proximité d'une Influence corruptrice » (LDB 46 l.92 / page 182) ? Data-driven :
 *  soit le lieu est marqué corrompu (flag de scène/campagne `corruption`, posé par un Effet setFlag de
 *  l'éditeur — décision D1), soit la scène porte un décor à Degré d'Exposition (`expositionDesDecors`, LDB 19 l.40),
 *  soit un combattant présent rayonne la Corruption (Trait `corruption`, réutilise
 *  `worstCorruptionExposure`), soit un combattant présent PORTE une malepierre (« Se trouver à proximité
 *  d'une malepierre », `data/trappings.json`, reconnue par sa DONNÉE via `malepierreItemOf` — jamais par
 *  id), soit un combattant présent est exposé chaque jour par ce qu'il porte (`exposeChaqueJour`). ADE II 21 l.166, l.181.
 *  La malepierre ne compte pas pour qui la maîtrise (`maitriseLaMalepierre`). CRB 070 l.139
 *  Le Trait du lanceur ne compte pour lui que sous la « Règle du 8 » : LDB 46 l.92 ; VDM 10 l.159 ; CRB 070 l.129.
 *  Consommé par `suitesDuTest` et par la table relevée (`applyMiscast`). */
export function castNearCorruption(get: Get, lanceur: Combatant): boolean {
  const { flags, scene, battle, catalogue: cat } = get();
  if (flags['corruption'] || (scene && expositionDesDecors(scene, null, cat))) return true;
  const horsDeCause = !politiqueDIncantation('influenceCorruptrice', cat).lanceurCompris;
  if (battle && worstCorruptionExposure(battle.combatants, horsDeCause ? lanceur : null, cat)) return true;
  const combatants = battle ? battle.combatants : get().party;
  const horsDeCompte = maitriseLaMalepierre(lanceur, cat);
  return combatants.some((c) => (!horsDeCompte && !!malepierreItemOf(c)) || exposeChaqueJour(get, c));
}

/**
 * ENTRÉE DE RÈGLE d'un Test de Contraction (LDB 20) — DISCRIMINANT de bande, jamais un libellé :
 *  - `infection` : Infection Mineure d'après Blessure critique (LDB 20 l.86) ;
 *  - `contagion` : exposition à une créature/source infectée (LDB 20 l.25/l.51) ;
 *  - `chirurgie` : suites d'une opération (LDB 10 l.182, hors combat).
 * Deux entrées peuvent réclamer la MÊME maladie au MÊME personnage — d'où deux fenêtres, pas une.
 */
export type ContractionEntry = 'infection' | 'contagion' | 'chirurgie';

/** LDB 18 l.296 ; LDB 20 l.25, l.51, l.86 ; EDO 82 l.59-61 */
interface CombatEndDiseaseTest extends EpreuveDeMaladie { entry: ContractionEntry; disease: string; label: PlayerText; instant?: boolean; transmetteur?: DiseaseExposure['transmetteur'] }

/**
 * DÉCIDE et CONSOMME les Tests de fin de combat DUS pour le porteur `c` retenu par `ouvrirLaFinDeRencontre`
 * (LDB 18 l.296 ; LDB 20 l.25, l.51, l.86 ; LDB 19 ; #143 ; #6306) — SOURCE UNIQUE de
 * la décision : les marqueurs (`tookCriticalThisFight`/`woundDressed`/`diseaseExposure`/`corruptionExposure`) sont purgés ICI
 * (idempotent). Retourne la LISTE des Tests de Contraction de maladie dus + le NIVEAU d'exposition à la
 * Corruption (le plus fort du pire des créatures affrontées et de son marqueur) s'il la reçoit (`recoitLaCorruption`), ou `null`. PUR de RNG (aucun
 * jet) : le jet vit dans l'étape de cascade (manuel) OU dans la résolution inline (non-interactif).
 */
function decideCombatEndHeroTests(
  c: Combatant, worstCorruption: ExposureLevel | null, jour: number, cat: Catalogue,
): { diseases: CombatEndDiseaseTest[]; aTirer: EpreuveATirer[]; corruption: ExposureLevel | null; contenue?: Difficulty } {
  const dm = regle('maladie-mode', cat) as string;
  const diseases: CombatEndDiseaseTest[] = [];
  // Infection Mineure post-critique (LDB 20 l.86) : Résistance Très Facile (+60) — sauf blessure PANSÉE
  // (LDB 18 l.296). Règle « Utilisation des Maladies » : seul 'full' (RAW) applique l'Infection Mineure.
  if (c.tookCriticalThisFight && entreeOfferteDe('maladies', 'infection-mineure', cat)) {
    const dressed = c.woundDressed;
    if (!c.dead && !dressed && dm === 'full' && expositionDue(c, 'infection-mineure', jour, cat))
      diseases.push({ entry: 'infection', disease: 'infection-mineure', sujet: sujetDeContraction('infection-mineure', cat), difficulty: 'tresFacile', label: stepPrecision(refLabel('maladies', { id: 'infection-mineure' }, undefined, cat), tr('step.blessureCritique')) });
  }
  c.tookCriticalThisFight = false; // consommé (idempotent)
  c.woundDressed = false;
  // Exposition aux Maladies (LDB 20 l.25/51 ; LDB 85 l.187/225) — SOURCE UNIQUE `diseaseExposure` (Infecté/
  // Rongeur/Maladie/munition/Contagieux exposent via l'op `exposeDisease`). Épreuve = celle de la
  // maladie (`epreuveDeContraction`), décalée des crans de l'exposition (Contagieux,
  // EDO 82 l.59-61 : « 2 niveaux plus difficile » → shift −2 ; « incubation “Instantanée” » → `instant`).
  // 'off' : aucune contraction. Celles qui se testent à la fin du jour l'attendent (LRCC 65 l.59).
  const { dues, duJour } = trierLesExpositions(c.diseaseExposure, cat);
  const { tests, aTirer } = c.dead ? { tests: [], aTirer: [] } : contagionsDues(c, dues, jour, cat);
  diseases.push(...tests);
  c.diseaseExposure = duJour;
  const corruption = pireExposition([worstCorruption, c.corruptionExposure]);
  const contenue = corruption === worstCorruption ? undefined : c.corruptionContenue;
  c.corruptionExposure = c.corruptionContenue = undefined;
  return { diseases, aTirer, corruption: !c.dead && recoitLaCorruption(c, cat) ? corruption : null, ...(contenue ? { contenue } : {}) };
}

/** Les Tests de Contraction que doivent les `expositions` du `porteur` (op `exposeDisease`) le jour `jour` :
 *  l'épreuve de la maladie (`epreuveDeContraction`), sa Difficulté décalée des crans de l'exposition ; ou l'épreuve
 *  qu'elle tire d'abord (`aTirer`). LDB 20 l.25/51 ; EDO 82 l.59-61 ; CRB 039 l.29 ; Lustria 79 l.111-126 */
export function contagionsDues(porteur: PorteurDeMaladies, expositions: readonly DiseaseExposure[], jour: number, cat: Catalogue): { tests: CombatEndDiseaseTest[]; aTirer: EpreuveATirer[] } {
  const tests: CombatEndDiseaseTest[] = [];
  const aTirer: EpreuveATirer[] = [];
  if (regle('maladie-mode', cat) === 'off') return { tests, aTirer };
  for (const { disease, difficultyShift: crans = 0, instant, transmetteur } of expositions) {
    const def = diseaseDefs(cat)[disease];
    if (!def || !expositionDue(porteur, def.id, jour, cat)) continue;
    if (tireSonEpreuve(def.id, cat)) {
      aTirer.push({ maladieId: def.id, crans, ...(instant ? { instant: true } : {}) });
      continue;
    }
    const { sujet, difficulty } = epreuveDeContraction(def.id, porteur, cat);
    tests.push({
      entry: 'contagion',
      disease: def.id,
      sujet,
      difficulty: easeDifficulty(difficulty, crans),
      label: stepPrecision(tr('step.contagion'), refLabel('maladies', { id: def.id }, undefined, cat)),
      ...(instant ? { instant: true } : {}),
      ...(transmetteur ? { transmetteur } : {}),
    });
  }
  return { tests, aTirer };
}

/** HORS COMBAT, les expositions des porteurs `ids` (`porteurParId` : héros, réserve, bête qui suit le groupe ; op
 *  `exposeDisease`) se résolvent tout de suite : une bande de Tests de Contraction par maladie et épreuve, même
 *  applier que le bilan de combat ; les marqueurs sont consommés, sauf ceux que la fin du jour éprouve. LDB 20 l.25/51 ;
 *  Lustria 87 l.51 ; LRCC 65 l.59 */
export function ouvrirLesContagions(get: Get, set: SetFn, ids: readonly string[]): void {
  const { catalogue: cat } = get();
  const exposes = ids.flatMap((id) => {
    const h = porteurParId(get(), id);
    return h && trierLesExpositions(h.diseaseExposure, cat).dues.length ? [h] : [];
  });
  if (!exposes.length) return;
  const bandes = new Map<string, { test: CombatEndDiseaseTest; porteurs: Combatant[] }>();
  const epreuves: { id: string; aTirer: EpreuveATirer[] }[] = [];
  for (const h of exposes) {
    if (h.dead) continue;
    const { tests, aTirer } = contagionsDues(h, trierLesExpositions(h.diseaseExposure, cat).dues, dayIndex(get().gameTime), cat);
    epreuves.push({ id: h.id, aTirer });
    for (const d of tests) {
      const cle = `${d.disease}|${JSON.stringify(d.sujet)}|${d.difficulty}|${d.instant ? 'instant' : ''}|${JSON.stringify(d.transmetteur ?? null)}`;
      const bande = bandes.get(cle) ?? { test: d, porteurs: [] };
      bande.porteurs.push(h);
      bandes.set(cle, bande);
    }
  }
  for (const h of exposes) h.diseaseExposure = trierLesExpositions(h.diseaseExposure, cat).duJour;
  set((s) => ecrireActeur(s, exposes.map((h) => h.id), (h) => ({ ...h })));
  for (const { test, porteurs } of bandes.values()) {
    ouvrirLaBandeDeContraction(get, set, porteurs, test, test.label);
  }
  for (const { id, aTirer } of epreuves) ouvrirLesEpreuves(get, set, id, aTirer);
}

/** Pire Degré d'EXPOSITION à la Corruption que `combattants`, quel que soit leur camp, font subir à `c`, et le premier qui le porte ;
 *  `null` si aucun autre que lui n'est corrompu. LDB 85 l.87 ; LDB 19 l.27, l.41 */
function worstCorruptionExposure(combattants: readonly Combatant[], c: Pick<Combatant, 'id'> | null, cat: Catalogue): { niveau: ExposureLevel; auteurId: string } | null {
  const corrompus = combattants.filter((x) => x.id !== c?.id).map((x) => ({ auteurId: x.id, degres: degresDExposition(x, cat) }));
  const niveau = pireExposition(corrompus.flatMap((x) => x.degres));
  return niveau && { niveau, auteurId: garanti(corrompus.find((x) => x.degres.includes(niveau)), niveau, 'porteur du Degré').auteurId };
}

/**
 * ROUTE une bande par PILOTE : les rangées des porteurs pilotés à la main rejoignent la cascade
 * INFLUENÇABLE (`steps`), les autres (cadence auto, siège absent, hors d'action) forment une bande
 * RÉSOLUE D'OFFICE — jamais silencieuse : son applier applique et journalise. Une étape que la
 * fabrique a REFUSÉ de bander suit le chemin d'origine (elle ne peut pas se dissoudre dans une
 * scission de rangées). Couture COMMUNE aux deux familles que la fin de combat consomme : ses propres
 * jets de bilan et la file d'entretien différée.
 */
function routeBandByPilot(
  get: Get, set: SetFn, band: BuiltCascadeStep, steps: BuiltCascadeStep[], manual: (id: string) => boolean,
): void {
  if (!band.participants) {
    const c = band.actorId ? porteurParId(get(), band.actorId) : undefined;
    if (c && manual(c.id)) steps.push(band);
    else runCascadeImmediate(get, set, [band]);
    return;
  }
  const { kept, others } = splitBandRows(band, manual);
  if (kept) steps.push(kept);
  if (others) runCascadeImmediate(get, set, [others]); // conséquence appliquée + journalisée par l'applier
}

/** La fin de rencontre de la `battle` conclue : un geste différé encore en attente ne partira plus, ses télégraphes
 *  s'effacent (#3058), puis la fin de rencontre se décide sur ses combattants (`ouvrirLaFinDeRencontre`). */
function ouvrirLaFinDeLaBataille(get: Get, set: SetFn, battle: BattleState, issues?: IssuesDesCamps): void {
  for (const c of battle.combatants) effacerLesTelegraphes(get, set, c.id);
  ouvrirLaFinDeRencontre(get, set, battle.combatants, issues);
}

/**
 * CASCADE de fin de combat (LDB 18/19/20) : la fin de rencontre de la bataille (`ouvrirLaFinDeLaBataille`), puis la
 * séquence RÉELLEMENT ouverte porte les issues `issues` (`combatEndBoundary`) : à sa fermeture, le store enchaîne sur
 * `finishCombatEnd` (writeback + écran de victoire ou de défaite).
 */
export function openCombatEndCascade(get: Get, set: SetFn, issues: IssuesDesCamps): void {
  const battle = get().battle;
  if (!battle) return;
  ouvrirLaFinDeLaBataille(get, set, battle, issues);
  journaliser(get, set, brulerHorsDuRound(get, set), 'information');
  // Un Test d'amputation surfacé peut l'avoir ouverte à lui seul (`startCascade` renonce sur `steps` vide).
  // Sans la borne, sa fermeture rappellerait `openCombatEndCascade` et rejouerait l'Exposition à la
  // Corruption, dont le Degré n'est pas un marqueur.
  bornerLaSequenceOuverte(get, set, { combatEndBoundary: issues });
}

/**
 * DÉCISION de fin de RENCONTRE (LDB 18/19/20) sur ses `combattants` — la bataille, ou la série d'attaques subies
 * (`fermerLaSerieSubie`) : elle PRÉCÈDE le report (`sortieDeRencontre`), qui perd les marqueurs de rencontre.
 *
 * « Une situation = une fenêtre » (#1117 L4) : les Tests dus sont bâtis pour TOUS les porteurs vivants
 * (`followsCharacterRules`, ou bête possédée : `possessionEnJeu`, #143, #6306), puis
 * REGROUPÉS par ENTRÉE DE RÈGLE (`combatEndBands`) — une bande par (Infection post-critique | Contagion
 * d'une maladie), une bande par Degré pour l'Exposition à la Corruption (le pire des créatures affrontées,
 * ou celui du décor côtoyé s'il est plus fort). Chaque bande est ensuite SCINDÉE par pilote (`routeBandByPilot`) : rangées
 * pilotées à la main dans la cascade influençable (Chance/Résilience offertes, conséquence à la
 * validation), les autres résolues d'office.
 *
 * Les marqueurs sont consommés ici. La bataille donne ses issues `issues` à la séquence ouverte (`combatEndBoundary`).
 */
export function ouvrirLaFinDeRencontre(get: Get, set: SetFn, combattants: readonly Combatant[], issues?: IssuesDesCamps): void {
  const steps: BuiltCascadeStep[] = [];
  const monos: BuiltCascadeStep[] = [];
  const inlineLines: EntreeDuJournal[] = [];
  // Amputations DIFFÉRÉES à la fin de la rencontre (LDB 18 l.171 : « Une fois la rencontre terminée… ») :
  // le nœud ARMÉ au critique (`Trauma.pendingAmputation`, enjeu posé) part par la PORTE canonique — porteur
  // SURFACÉ : étape influençable APPENDÉE à la cascade 'combat' de fin de combat (`startCascade` OU-e la
  // borne quand `openSequence` suit), en bataille comme à la fermeture d'une série (`fermerLaSerieSubie`, la série
  // encore posée) ; sinon voie inline de la porte, dont le journal est drainé ici.
  for (const c of combattants) {
    if (c.dead) continue;
    for (const { critiqueId, regenerable, location, label, flow } of prendreAmputationsDifferees(c)) {
      const avant = comptePorteursDeSuite(get());
      routeTriggeredTest(get, set, c, c, flow, {
        idNeuf: get().forgerUnId, auteurId: null, label, regenerable,
        ...(critiqueId ? { critiqueId, location, origineDuCoup: 'critique' } : {}),
      });
      if (critiqueId) finirLesCritiques(get, set, c, {
        enAttente: comptePorteursDeSuite(get()) > avant,
        fins: [{ verbe: 'cloreLeCritique', cibleId: c.id, critiqueId, auteurId: null, location, label, pertes: [] }],
      }, inlineLines);
    }
  }
  inlineLines.push(...drainPendingLog(get, set).map((e) => e.entree));
  const exposes = new Map<string, { c: Combatant; niveau: NonNullable<ReturnType<typeof decideCombatEndHeroTests>['corruption']>; contenue?: Difficulty; auteurId?: string }>();
  for (const c of combattants) {
    if (c.dead || !(followsCharacterRules(c) || possessionEnJeu(get(), c.id)?.nature === 'bete')) continue; // LDB 18 l.5 ; LDB 20 l.14, l.25, l.200 ; #143 ; #6306
    const affrontee = worstCorruptionExposure(combattants, c, catalogueDu(get()));
    const decided = decideCombatEndHeroTests(c, affrontee?.niveau ?? null, dayIndex(get().gameTime), get().catalogue);
    for (const d of decided.diseases) {
      // L'id porte l'ENTRÉE DE RÈGLE en plus de la maladie : l'Infection post-critique et la Contagion
      // peuvent viser la MÊME maladie chez le MÊME personnage (LDB 20 l.86 vs l.25/l.51) — deux étapes de
      // même id étaient injoignables (la surface de rangée keye par id nu).
      const step = monoStep({
        id: `maladieDeFinDeCombat-${c.id}-${d.entry}-${d.disease}`, kind: 'maladieDeFinDeCombat', actor: c, icon: 'medical/infection',
        difficulty: d.difficulty,
        ligne: { ...ligneDeContraction(c, d.disease, meteoDuLieu(get()).subi, get().catalogue, d.sujet, d.transmetteur), ciel: undefined, combat: { kind: 'test' } },
        label: d.label, meta: { entry: d.entry, disease: d.disease, ...(d.instant ? { instant: true } : {}), ...(d.transmetteur ? { transmetteur: d.transmetteur } : {}) },
        stake: combatStakeRef('combat-fin-maladie', { entryId: d.disease }, get().catalogue),
        menace: 'maladie', // Test de Contraction = « résister à la Maladie » (Résistance (Menace), LDB 10)
      }, get().catalogue);
      pousseSi(monos, step);
    }
    steps.push(...etapesDesEpreuves(c.id, decided.aTirer, steps.length, get().catalogue));
    if (decided.corruption) exposes.set(c.id, { c, niveau: decided.corruption, contenue: decided.contenue, ...(affrontee?.niveau === decided.corruption ? { auteurId: affrontee.auteurId } : {}) });
  }
  // ADE3 70 l.47
  for (const { c, niveau, contenue, auteurId } of [...exposes.values()]) for (const lie of liesParLaCorruption(get(), c)) if (!exposes.has(lie.id)) exposes.set(lie.id, { c: lie, niveau, contenue, ...(auteurId === undefined || auteurId === lie.id ? {} : { auteurId }) });
  for (const { c, niveau, contenue, auteurId } of exposes.values()) {
    pousseSi(monos, etapeDExposition(c, { niveau, auteurId }, 'physique', contenue, undefined, get().catalogue));
  }
  // Rangée qui rejoint la cascade influençable : porteur SURFACÉ (#1262 — le héros d'un autre siège en
  // est, c'est SON joueur qui roule) et pas hors d'action, sinon par sa fuite. `isOutOfAction` est le critère MÉTIER du
  // site : ici il fait tomber le Test dans la voie RÉSOLUE D'OFFICE (il est jeté), là où la fin de Round
  // le SAUTE tout court (`openRoundEndCascade`) — divergence MESURÉE (#1265).
  const manual = (id: string) => { const c = actorIn(get(), id); return !!c && surfaceOf(get, c.id) && (partiDebout(c) || !isOutOfAction(c, get().catalogue)); };
  // Le dé d'entretien appartient aussi au héros du groupe resté hors de la file (#253, CRB 038 l.13), celui d'une
  // Exposition partagée au lié qui n'est pas de la rencontre (ADE3 70 l.47).
  const pilote = (id: string) => {
    const c = porteurParId(get(), id);
    return !!c && surfaceOf(get, id) && (partiDebout(c) || !isOutOfAction(c, get().catalogue));
  };
  if (inlineLines.length) get().ecrireAuJournal(inlineLines);
  for (const band of combatEndBands(monos)) routeBandByPilot(get, set, band, steps, pilote);
  // Tests d'entretien du FRANCHISSEMENT DE JOUR mis en file pendant le combat (#253) : consommés ICI, à la
  // MÊME cadence-awareness que les jets de fin de combat — la file porte des BANDES (#1117 L3), scindées
  // par le MÊME routage. 3ᵉ des TROIS bâtisseurs à passer par la fabrique — une file écrite par un build
  // antérieur y redevient bande au lieu de s'appliquer en MONO.
  // La file est VIDÉE (jamais rejouée) ; `lastUpkeepDay` garde l'anti-double-résolution.
  const queued = get().deferredUpkeepQueue;
  if (queued.length) {
    // Jusqu'au dernier jet d'office, la file retient les PNJ hébergés pour plusieurs Tests (#5350).
    const pilotage = momentDeLaRecuperation(get().catalogue) === 'finDuJour' ? pilote : manual;
    for (const st of nightBands(queued)) routeBandByPilot(get, set, st, steps, pilotage);
    set({ deferredUpkeepQueue: [] });
  }
  // TOUTE la séquence est MINTÉE : les jets bâtis ici (`monoStep`, `combatEndBands`/`splitBandRows` →
  // `bandStep`) comme ceux venus de la file, qui est elle-même typée à la marque (#1262 V2) — la dernière
  // ouverture de combat par littéral passe donc par la porte.
  if (steps.length) openSequence(get, set, { title: tr('step.consequencesDuCombat'), icon: 'etat/hemorragique', purpose: 'combat', steps, ...(issues ? { borne: { combatEndBoundary: issues } } : {}) });
  if (queued.length) libererLesPnjsHeberges(get, set);
}

/** Ouvre le Test de Contraction du patient après une Chirurgie. LDB 10 l.182 */
export function openContractionCascade(get: Get, set: SetFn, patient: Combatant, disease: string, difficulty: Difficulty, title: PlayerText): void {
  ouvrirLaBandeDeContraction(get, set, [patient], { entry: 'chirurgie', disease, sujet: sujetDeContraction(disease, get().catalogue), difficulty }, title);
}

/** Ouvre HORS COMBAT une bande de Tests de Contraction de `disease` pour `porteurs` (applier `maladieDeFinDeCombat`). */
function ouvrirLaBandeDeContraction(
  get: Get, set: SetFn, porteurs: readonly Combatant[], test: Pick<CombatEndDiseaseTest, 'entry' | 'disease' | 'sujet' | 'difficulty' | 'instant' | 'transmetteur'>, title: PlayerText,
): void {
  const { entry, disease, sujet, difficulty, instant, transmetteur } = test;
  const { catalogue: cat } = get();
  const bande = bandeDeContraction(`infection-${porteurs.map((p) => p.id).join('-')}-${entry}-${disease}`, 'maladieDeFinDeCombat', dataLabel(title),
    { entry, disease, difficulty, instant, transmetteur }, porteurs.map((p) => porteurDeContraction(p, disease, cielSubiPar(get(), p.id), sujet, cat, transmetteur)), cat);
  openBand(get, set, { ...bande, title, purpose: 'test' });
}

/**
 * COUTURE UNIQUE « la mort ou l'indisponibilité libère la place » — le seul endroit qui
 * traduise « ce corps est hors d'action » en « sa chaise est rendue ». Appelée là où la mise hors de
 * combat est ACTÉE : le balayage `constaterLesMisesHorsDeCombat` (tous les chemins de bascule d'un combattant, garde
 * d'unicité `slainNotified`, #5347) et l'entretien hors combat de `avancerLeTemps` (agonie, Hémorragie, Poison, Flammes —
 * la seule voie par laquelle un corps s'éteint sans combat).
 *
 * L'oracle de disponibilité est bâti ICI, où le groupe ET le combat sont lisibles : un héros du
 * groupe doit être vivant et debout (`isOutOfAction` couvre mort, Inconscient, Mort Subite) ; un PNJ
 * de scène ne devient indisponible qu'en tant que combattant enrôlé (hors combat, sa disparition
 * passe par `removeEntities`, qui renormalise déjà).
 * No-op complet — et référence de scène INCHANGÉE — si personne n'est assis ou si tout le monde tient.
 */
export function releaseSeatsOfDowned(get: Get, set: SetFn): void {
  const scene = get().scene;
  if (!scene?.seatAssignments) return;
  const party = get().party;
  const combattants = get().battle?.combatants;
  const next = releaseUnavailableSeats(scene, (o) => {
    if (o.kind === 'groupe') {
      const hero = party[o.rang - 1];
      return !!hero && !hero.dead && !isOutOfAction(hero, get().catalogue);
    }
    const c = combattants?.find((x) => x.id === o.entityId.id);
    return !c || !isOutOfAction(c, get().catalogue);
  });
  if (next !== scene) set({ scene: next });
}

/**
 * Un combat MET DEBOUT ceux qu'il enrôle : chaque corps devenu combattant quitte la place assise
 * qu'il tenait — le PNJ attablé comme un HÉROS, dont le combattant porte l'id du membre de `party` :
 * son EMPLACEMENT (rang) se déduit de `party`, puisqu'une place de groupe désigne un rang, pas un id
 * (les deux formes d'occupant se lèvent donc pour un même combattant, et il n'y a pas deux coutures).
 * PURE — rend la scène à écrire, que l'appelant fond dans SA propre écriture (l'ouverture de combat
 * en a déjà une), donc AVANT toute capture de mutation ; la SUPPRESSION des corps hors d'action
 * passe, elle, par `removeEntities`, qui renormalise à son tour.
 * Rend la scène d'entrée, même référence, si personne n'était assis.
 */
export function releaseSeatsOfCombatants<S extends Scene | null>(
  scene: S,
  combatants: readonly Pick<Combatant, 'id'>[],
  party: readonly Pick<Combatant, 'id'>[],
): S {
  if (!scene?.seatAssignments) return scene;
  let next: Scene = scene;
  for (const c of combatants) {
    next = releaseSeat(next, { kind: 'entite', entityId: { id: c.id } });
    const rang = party.findIndex((h) => h.id === c.id) + 1;
    if (rang) next = releaseSeat(next, { kind: 'groupe', rang });
  }
  return next as S;
}

/** Fin de combat : réécrit l'état persistant de chaque héros (Blessures, critiques, mort, États
 *  persistants) vers sa copie de place, `party` ou la réserve de sa compagnie (`herosPlaces`, #5251, #5252). Idempotent ;
 *  les champs non persistants de la copie de place sont conservés. Après ce report (`battle.over`, `apresLeReport`), la
 *  copie de place fait seul foi : toute recherche d'un héros la rend et toute écriture la touche (`acteursEnJeu`),
 *  fenêtres de fin encore ouvertes comprises. #4860 Ce que les héros y ont pris et perdu passe au journal de la campagne. */
export function finalizeBattle(get: Get, set: SetFn): void {
  echoirLesReconstitutions(get, set);
  const { battle, party, compagnies, catalogue: cat } = get();
  if (!battle) return;
  // Effets « fin de combat » authorés de chaque combattant survivant (inerte tant qu'aucune donnée ne
  // porte un effet `onCombatEnd`) → collectés dans le journal de fin de combat.
  const endLines: EntreeDuJournal[] = [];
  rappelerSansLanceur(get, set);
  rappelerLesFinsDeTour(get, set);
  emitCombatEvent('onCombatEnd', {
    get, set, battle, sink: (entree) => endLines.push(entree),
    audience: battle.combatants.filter((c) => !isOutOfAction(c, cat)),

  });
  // Couture de RETOUR complète (`REPORT_DE_COMBATTANT`, #2312) : ce qui est propre à la rencontre
  // (`outOfRencontre`, LDB 17 l.31) n'en sort pas.
  const sortieDuReport: Applique = [];
  const reporte = (h: Combatant): Combatant => {
    const c = inBattleId(battle, h.id);
    return c ? sortieDeRencontre(h, c, sortieDuReport, cat) : h;
  };
  /** Le vaincu d'un duel au premier sang, vivant, garde sa place dans la scène. NADJ 21 l.125-127 */
  const vaincuEnVie = (c: Combatant): boolean => battle.victoryCondition?.type === 'firstBlood' && !c.dead && !c.mortEnSuspens;
  // Les PNJ de la scène qui tiennent encore sortent de même, sur leur fiche d'avant (`ficheDuPnjDeScene`) dont ils
  // gardent le camp et la monture, que la déclaration du membre posait pour cette rencontre. #2333
  const scene = get().scene;
  const entIds = new Set(scene?.entities.map((e) => e.id));
  // Le véhicule du trajet, entré dans la scène avec le combat, en repart avec lui. EW 17 ; #7491
  const vehiculesPossedes = battle.combatants.filter((c) => possessionEnJeu(get(), c.id)?.nature === 'vehicule').map((c) => c.id);
  const fichesDesPnj = battle.combatants.flatMap((c) => {
    const avant = entIds.has(c.id) && !vehiculesPossedes.includes(c.id) && (vaincuEnVie(c) ? !estTerrasse(c, cat) : !isOutOfAction(c, cat)) && !party.some((h) => h.id === c.id) ? ficheDuPnjDeScene(get(), c.id, null) : undefined;
    return avant ? [{ ...sortieDeRencontre(avant, c, sortieDuReport, cat), camp: avant.camp, mountable: avant.mountable }] : [];
  });
  set({ party: party.map(reporte), compagnies: compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: reporte(m.heros) })) })) });
  garderLesFichesDesPnj(get, set, fichesDesPnj);
  // Une invocation née de la rencontre reste en scène pour sa durée d'horloge. LDB 46 l.96
  for (const c of battle.combatants) if (scene && !entIds.has(c.id) && c.pos && survitALaRencontre(c) && !isOutOfAction(c, cat)) poserEnScene(get, set, sortieDeRencontre(c, c, sortieDuReport, cat));
  garderLesAbsents(get, set, battle);
  // Possession en pièce (#618 SOCLE POSSESSIONS) — convention `Combatant.id === Possession.uid` (`pos-N`).
  // Morte → `destroyed:true` (items/cargo restent CO-LOCALISÉS sur la Possession, comme la bête abandonnée en
  // voyage, `travelFlow.ts`) ; une bête ou un serviteur, vif ou mort, garde son état de corps tel qu'il sort de la rencontre pour un
  // héros (`carryOverState`, `ecrireLeCorpsDeLaBete`), et sa Focalisation et sa Dissipation d'avant la rencontre ; un engin reprend sa pièce telle que son poste la rend (MyEdO/game#7464) ;
  // une autre possession qui porte `wounds` l'écrit, clampé à SON max. #6143
  const possessions = get().possessions;
  if (possessions.length) {
    let changed = false;
    const nextPossessions = possessions.map((p) => {
      const c = inBattleId(battle, p.uid);
      if (!c) return p;
      if (estVivante(p)) {
        const suivante = ecrireLeCorpsDeLaBete(p, { ...c, ...carryOverState(c, sortieDuReport, cat), focus: p.corps?.focus, dispel: p.corps?.dispel }, cat);
        if (suivante !== p) changed = true;
        return suivante;
      }
      if (p.nature === 'engin') {
        changed = true;
        const piece = c.postes?.find(({ item }) => item.uid === p.exemplaire.uid)?.item;
        return { ...p, ...(piece ? { exemplaire: piece } : {}), ...(c.dead || piece?.destroyed ? { destroyed: true } : {}) };
      }
      if (c.dead) { changed = true; return { ...p, destroyed: true }; }
      if (p.nature === 'vehicule') { changed = true; return garderLaCoque(p, c, cat); }
      if ('wounds' in p && p.wounds) {
        const current = Math.max(0, Math.min(c.wounds.current, p.wounds.max));
        if (current !== p.wounds.current) { changed = true; return { ...p, wounds: { ...p.wounds, current } }; }
      }
      return p;
    });
    if (changed) set({ possessions: nextPossessions });
  }
  // DSLF 104 l.17-19 ; #7467
  const tour = get().tourDeCampagne;
  const [jouee, ...suivantes] = tour?.rencontres ?? [];
  if (tour && jouee && 'camps' in jouee) set({ tourDeCampagne: { ...tour, rencontres: [{ ...jouee, enfuis: [...jouee.enfuis ?? [], ...battle.combatants.filter(partiDebout).map((c) => c.id)], ...(battle.scenario ? { introductions: introductionsDesCamps(battle.scenario) } : {}) }, ...suivantes] } });
  // VDM 69 l.29
  const enFuite = (c: Combatant) => (c.dead ? undefined : effetActif(c, EFFET_BETE_EN_FUITE));
  for (const { uid } of possessions.filter((p) => p.nature === 'bete' && !p.destroyed)) {
    const c = inBattleId(battle, uid), fuite = c && enFuite(c);
    if (fuite) endLines.push(...detruireLaPossession(get, set, uid, fuite.source ? { entite: fuite.source } : { libelle: dataLabel(fuite.label) }));
  }
  const { emmenees, applique: emmenes } = emmenerLesBetesDeCharge(get, set, battle.combatants.filter((x) => !isOutOfAction(x, cat)));
  const siens = new Set(herosPlaces(get()).map((h) => h.id));
  const pris = battle.log.flatMap(({ entree }) => (entree.sorte === 'fait' && entree.fait.genre === 'possession' && siens.has(entree.fait.cible) ? [entree] : []));
  endLines.push(...pris, ...sortieDuReport, ...emmenes);
  if (endLines.length) get().ecrireAuJournal(endLines);
  // #30/#296 — Blessures de COQUE persistantes : si une coque du combat EST le navire de campagne
  // son état de fin de combat est écrit sur `CampaignVessel.wounds` et `CampaignVessel.conditions` (SOURCE
  // UNIQUE) — le voyage maritime/fluvial en repart, et `reprendreLeVoyage` recharge la copie de travail
  // (`travelPlan.vehicle`) restée en mémoire depuis AVANT ce combat.
  const vessel = get().vessel;
  const hull = battle.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  if (vessel && hull) {
    setVesselHull(get, set, hull.wounds.current, hull.wounds.max);
    const postes = postesDeLaCoque(scene?.entities.find((e) => e.id === hull.id)?.postes, entreeDe('vehicles', vessel.vehicleId, cat));
    if (postes?.length) fixerLUsureDuMateriel(get, set, { pieces: rendreLesPieces(hull, vessel, postes, cat) });
    ecrireLesEffetsDuNavire(get, set, hull);
    const coqueDeTrajet = coqueDuNavireDeCampagne(get().travelPlan, vessel);
    eteindreLeFeu(get, hull);
    if (coqueDeTrajet) {
      poserLAltitude([], coqueDeTrajet, Math.min(0, hull.altitude ?? 0)); // DPG 30 l.107
      synchroniserLesEtatsNavals(coqueDeTrajet, hull, cat);
      coqueDeTrajet.materielUse = hull.materielUse;
    }
    persistHullWounds(get, set, hull);
    const { travelPlan } = get();
    if (travelPlan?.air) set({ travelPlan: { ...travelPlan, air: { ...travelPlan.air, altitude: Math.max(0, hull.altitude ?? 0) } } });
  }
  // Réconciliation de la scène : tout combattant ISSU d'une entité de scène (identité unifiée,
  // Combatant.id === SceneEntity.id) et hors d'action, en fuite ou emmené (`emmenerLesBetesDeCharge`), quitte la scène, un navire seulement s'il a sombré ou s'est
  // écrasé : pris ou rendu, il reste à flot avec ses ponts (MDG 70 l.23 ; EER 014 l.109 ; #6523). Les héros du groupe ne sont
  // jamais des entités de scène (jamais touchés).
  const quitteLaScene = (c: Combatant) =>
    estNavire(c, cat) ? c.dead === true || ETATS_HORS_DE_COMBAT.vehicule.some((id) => hasCondition(c, id, cat)) : (isOutOfAction(c, cat) && !vaincuEnVie(c)) || !!enFuite(c) || emmenees.includes(c.id) || (!!c.summon && !survitALaRencontre(c));
  const fallen = battle.combatants.filter((c) => entIds.has(c.id) && (vehiculesPossedes.includes(c.id) || quitteLaScene(c))).map((c) => c.id);
  if (fallen.length) removeEntities(get, set, fallen);
  const { scene: apres } = get();
  if (!apres) return;
  const usee = usurerLesStructures(apres, battle.combatants.flatMap(({ structureEdge: arete, wounds }) => (arete ? [{ arete, perdues: wounds.max - wounds.current }] : [])));
  if (usee !== apres) set({ scene: usee });
}

/** SORTIE À SEUIL (#215) — sweep de `checkBattleOver` pour un objectif `woundsThreshold` : dès qu'une
 *  cible (la `targetId`, sinon chaque adversaire) atteint le seuil, elle sort du combat (`outOfRencontre`,
 *  même mécanisme que la coque PRISE de `resolveShipUnits` — aucun 2e flag de sortie de combat) : un
 *  navire amène son pavillon, une créature est repoussée. Idempotent (`outOfRencontre` déjà posé → no-op) ;
 *  muet sur une cible déjà hors d'action (mort/coulée) — `isOutOfAction` couvre alors seule la fin de
 *  rencontre. MDG 79 l.58, l.66 */
function resolveSurrenderThreshold(battle: BattleState, vc: VictoryCondition | undefined, cat: Catalogue): Applique {
  if (vc?.type !== 'woundsThreshold') return [];
  const cibles = vc.targetId === undefined
    ? battle.combatants.filter((c) => adverseAuGroupe(campOf(c)) && !c.inert)
    : [inBattleId(battle, vc.targetId.id)].filter((c): c is Combatant => !!c);
  const a: Applique = [];
  for (const c of cibles.filter((x) => !isOutOfAction(x, cat) && auSeuilDeBlessures(x, vc.atOrBelowPercent))) {
    sortirDeLaRencontre(c, estNavire(c, cat) ? 'reddition' : 'repousse', null, a, cat);
  }
  return a;
}

/** DUEL JUDICIAIRE — premier sang (#471, NADJ 21 l.125-127) : « le premier sang est la première
 *  attaque qui cause une perte de plus de [threshold] Blessures » — testé PAR-COUP (`lostThisHit` =
 *  la perte RÉELLE infligée par CE coup, pas un seuil cumulatif comme `woundsThreshold`) au point où
 *  `applyAttackResult` connaît les Blessures du coup. La cible TOUCHÉE est la partie vaincue : sortie
 *  par le MÊME mécanisme que la reddition (`outOfRencontre`/`exitReason`, #215).
 *  No-op si la cible est déjà sortie/morte, ou hors `firstBlood`. */
function resolveFirstBlood(target: Combatant, auteur: string | null, vc: VictoryCondition | undefined, lostThisHit: number, sink: EntreeDuJournal[], cat: Catalogue): void {
  if (vc?.type !== 'firstBlood' || target.outOfRencontre || target.dead) return;
  const threshold = vc.seuil ?? 3;
  if (lostThisHit <= threshold) return;
  sortirDeLaRencontre(target, 'firstBlood', auteur, sink, cat);
}

/** Les adversaires tombés ou partis, joue l'attaque de fin de rencontre (`onCombatEnd`) de chaque combattant debout, une fois :
 *  sa cible est le plus proche du Groupe que l'attaque vise. Vrai quand l'une s'est jouée ou tient la main. TOS 21 l.25 */
function jouerLesAttaquesDeFin(get: Get, set: SetFn): boolean {
  const { battle, scene, catalogue: cat } = get();
  if (!battle) return false;
  const presents = battle.combatants.flatMap((c) => (!disparuDeLaRencontre(c) && c.pos ? [{ ...c, pos: c.pos }] : []));
  const frappes = presents.filter((c) => !isOutOfAction(c, cat)).flatMap((c): FileDeFrappes['frappes'] => {
    if (adverseAuGroupe(campOf(c)) || battle.attaquesDeFin?.includes(c.id)) return [];
    return freeAttackSourcesOf(c, objetDuNarratif(get().campaignNarratif, cat), undefined, cat).flatMap((src) => src.effects.flatMap((eff) => {
      const groupe = eff.trigger === 'onCombatEnd' ? opDeLaFrappe(eff.flow)?.versLePlusProche : undefined;
      const corps = groupe ? presents.filter((x) => x.id !== c.id && x.id !== c.mountId && !isInanimate(x) && groupMatch(groupe.id, groupesDe(x, cat), cat)) : [];
      const proche = maxBy(corps, (x) => -distanceAuSol(scene, c, x, cat))?.item;
      return proche ? [{ frappeurId: c.id, cibles: [proche.id], cle: src.key, label: src.label, flow: eff.flow, ...(eff.source ? { source: eff.source } : {}) }] : [];
    }));
  });
  if (!frappes.length) return false;
  battle.attaquesDeFin = [...(battle.attaquesDeFin ?? []), ...frappes.map((f) => f.frappeurId)];
  poursuivreLesFrappes(get, set, { frappes, fin: [] });
  return true;
}

export function checkBattleOver(get: Get, set: SetFn): boolean {
  if (!get().battle || get().battle!.over) return true;
  // LDB 17 l.29-32 ; #4860 : un Destin en suspens peut retourner l'issue, le report attend son choix ; les autres
  // mises hors de combat de la résolution se constatent sans l'attendre.
  if (get().pendingFateSave) {
    constaterLesMisesHorsDeCombat(get, set);
    return true;
  }
  // Structure EFFONDRÉE (AA 77 l.35) : BRÈCHE et retrait, APRÈS le `set` de clôture de toute résolution.
  for (const s of get().battle!.combatants.filter((c) => c.effondree)) collapseStructure(get, set, s);
  const battle = get().battle;
  if (!battle || battle.over) return true;
  // Les balayages de la résolution, AVANT le calcul de victoire : chacun mute `battle` et verse son journal en place, dans
  // l'ordre de la passe, et la passe se publie une fois.
  const scene = get().scene;
  let balaye = false;
  const verser = (entrees: readonly EntreeDuJournal[]): void => {
    if (!entrees.length) return;
    battle.log = prolonger(get(), battle.log, evLines([...entrees], 'detail'));
    balaye = true;
  };
  // Un allié n'est pas un adversaire : ses liens avec le camp qu'une allégeance lui donne tombent. LDB 13 l.169-171
  for (const c of battle.combatants) if (effetAgissant(c, 'allegeance')) {
    clearEngagementOf(battle.combatants.filter((o) => campOf(o) === campOf(c)), c.id);
    if (battle.advantagePools) mirrorPools(battle.advantagePools, [c]); // AA 84 l.11-13
  }
  // AA 69 l.19 ; #6388
  lacherLesTraines(get, set);
  for (const c of battle.combatants) if (c.dead && c.escalade) lacherPrise(get, set, c);
  if (defaireLesCouples(get, set)) verser(drainPendingLog(get, set).map((e) => e.entree));
  if (scene) verser(evacuerLesVehicules(battle, scene, { idNeuf: get().forgerUnId, catalogue: get().catalogue }));
  if (accorderLOrdreDesAppareils(get, set)) balaye = true;
  // Les renforts, puis les navires comme UNITÉS (MDG 59-77) : une coque COULÉE emporte son équipage par-dessus bord, une coque sans équipage en
  // état est PRISE et sort du combat. La réserve d'abordage d'une coque monte AVANT qu'elle soit déclarée prise. MDG 79 l.62, l.68
  const balayerLesNavires = (b: BattleState): RenfortsEntres => {
    const vagues = scene ? monterLesVagues(get(), b, scene) : SANS_RENFORT;
    const reserve = b.round >= (b.scenario?.reserve?.auRound ?? Infinity) ? faireEntrerLaReserve(get, b) : SANS_RENFORT;
    const journal = [...vagues.journal, ...reserve.journal, ...resolveShipUnits(b.combatants, get().catalogue)];
    return { entrants: [...vagues.entrants, ...reserve.entrants], journal };
  };
  const renforts = balayerLesNavires(battle);
  verser(renforts.journal);
  // Reddition à seuil de dommage (#215) : une cible sous le seuil de son objectif `woundsThreshold` sort du combat.
  verser(resolveSurrenderThreshold(battle, battle.victoryCondition, get().catalogue));
  // Les lignes de grappin rompues, et l'échappée. MSRC 43 l.70
  const grappins = balayerLesGrappins(battle);
  verser(grappins.journal);
  if (balaye) {
    set({ battle: { ...battle } });
    bus.emit(EVT.SCENE_DIRTY);
  }
  accueillirLesRenforts(get, set, renforts.entrants);
  // La déroute des bandes, sur les pertes de toute voie, AVANT le calcul de victoire. MSRC 43 l.72-74 ; AU1 24 l.74
  const enFuite = peserLesBandes(get, set, get().battle!);
  if (enFuite.length) {
    const b = get().battle!;
    // MDG 65 l.68 ; MDG 79 l.62, l.68 ; MSRC 43 l.72-74
    const navires = balayerLesNavires(b);
    journaliser(get, set, [], 'information', { extra: [...evLines(enFuite, 'fuite'), ...evLines([...navires.journal], 'detail')] });
    bus.emit(EVT.SCENE_DIRTY);
    accueillirLesRenforts(get, set, navires.entrants);
  }
  acheverLesEffetsSansEtat(get, set);
  // #5347 : chaque mise hors de combat de la résolution, ses balayages compris, AVANT le calcul de victoire.
  constaterLesMisesHorsDeCombat(get, set);
  if (get().pendingFateSave) return true;
  // Le navire de campagne coule sous le groupe, passé par-dessus bord (`resolveShipUnits`) : AVANT le calcul de victoire, le combat se clôt
  // sans issue (`cloreLeCombatQuitte`), ses séquences avec lui, et le naufrage s'ouvre (`beginShipwreck`). MDG 70 l.23 ; #4119
  const vessel = get().vessel;
  const campaignHull = battle.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  if (campaignHull && isOutOfAction(campaignHull, get().catalogue)) {
    const aboardIds = (campaignHull.crewIds ?? [])
      .map((id) => inBattleId(battle, id))
      .filter((c): c is Combatant => !!c && c.camp === 'groupe' && !possessionEnJeu(get(), c.id) && !c.dead)
      .map((c) => c.id);
    const anyOverboardAlive = aboardIds.some((id) => inBattleId(battle, id)?.exitReason === 'naufrage');
    if (aboardIds.length && anyOverboardAlive) {
      dropBattleSequences(get, set);
      cloreLeCombatQuitte(get, set);
      set({ battle: null, ...SANS_DEBUT_DE_ROUND });
      beginShipwreck(get, set, { aboardIds });
      return true;
    }
  }
  // LDB 13 l.19 ; CRB 033 l.19 ; MDG 62 l.9 ; MDG 73 l.73
  const sortie = battle.groupeSorti ?? sortieDuGroupe(get(), battle, get().catalogue);
  const adverses = adversesEnJeu(get, battle);
  const sansLeGroupe = !!sortie && seFinitSansLeGroupe(get(), battle, adverses, get().catalogue);
  // LDB 15 l.88 ; CRB 032 l.79 ; #511
  if (!sortie && !adverses.length && !get().pendingCascade && offrirLaPoursuite(get, set)) return true;
  // Le but propre d'un camp (`finDUnCamp`), puis l'objectif de la rencontre (#197, `issueDeLObjectif`), que le groupe sorti ne remplit plus.
  const deLaRencontre = (): FinDeLObjectif | null => (battle.groupeSorti || sansLeGroupe ? null
    : issueDeLObjectif(get(), battle.victoryCondition, battle, get().scene, { sortieDuGroupe: sortie, adverses: adverses.length > 0 }, get().catalogue) ?? (sortie === 'fuite' ? { issue: sortie } : null));
  const rendue = grappins.echappee ? finSi('groupe') : finDUnCamp(get(), battle, get().catalogue) ?? deLaRencontre();
  const fin = rendue && sortie && rendue.issue === 'defaite' ? { ...rendue, issue: sortie } : rendue;
  const issuesDe = (f: FinDeLObjectif): IssuesDesCamps => issuesDesCamps(get(), battle, f, adverses, get().catalogue);
  if (fin) {
    // LDB 15 l.88-108 ; CRB 032 l.79-126 ; #511
    if (fin.issue === 'fuite' && !get().pendingCascade && poursuivreLesFuyards(get, set, 'groupe')) return true;
    // Tests de fin de combat des héros survivants (maladie/Corruption) AVANT l'écran de fin (décision
    // utilisateur) : cadence-aware (héros manuel → cascade influençable). Si une cascade s'ouvre, on DIFFÈRE
    // l'issue, que sa borne porte — sa fermeture (`combatEndBoundary`) enchaîne sur `finishCombatEnd`.
    // Slot occupé par une cascade de SETUP (Surprise, purpose 'combat') : on DIFFÈRE sans ouvrir plutôt
    // que d'y APPENDRE les Tests de fin (`startCascade` appende à même `purpose`, #942 L1) —
    // l'écran de victoire ne doit pas dépendre de la résolution d'une séquence de setup. À la clôture de
    // cette cascade 'combat', `dispatchCascadeDone` (combat/clotureDeLaCascade) RE-VÉRIFIE `checkBattleOver` — slot LIBRE
    // → il OUVRE alors la cascade de fin (#345). C'est ce re-check déterministe (PAS `resumeSuspendedAI`, qui
    // est un no-op pour la Surprise hors-tour) qui porte la continuation, sans dépendre d'un clic joueur.
    if (!adverses.length && !get().pendingCascade && !coupEnCours(get()) && jouerLesAttaquesDeFin(get, set))
      return !!get().pendingCascade || coupEnCours(get()) || checkBattleOver(get, set);
    const issues = issuesDe(fin);
    if (!get().pendingCascade) deciderLIssue(get, set, issues, fin.raison);
    // On DIFFÈRE l'issue tant qu'une cascade est ouverte — la cascade de fin de combat
    // (`combatEndBoundary`, dont la fermeture enchaîne `finishCombatEnd`) MAIS aussi
    // toute cascade de SETUP non résolue (Surprise, purpose 'combat') : l'écran de victoire (HORS_MODAL)
    // ne doit jamais s'empiler sur une modale de cascade (doctrine suspension/reprise, cascade.ts). La
    // clôture d'une cascade 'combat' non-boundary passe par `dispatchCascadeDone`, qui re-vérifie
    // `checkBattleOver` (slot libre) puis reprend l'IA si le combat continue.
    if (get().pendingCascade) return true; // l'écran de fin suit la cascade
    finishCombatEnd(get, set, issues);
    return true;
  }
  if (sansLeGroupe) {
    if (!battle.groupeSorti) set({ battle: { ...get().battle!, groupeSorti: sortie } });
    return false;
  }
  if (sortie) {
    if (battle.combatants.some((c) => c.camp === 'groupe' && avantLeCoupEnSuspens(get(), c.id))) return true; // LDB 17 l.32 : la reprise du Critique re-juge
    const issues = issuesDe({ issue: sortie });
    deciderLIssue(get, set, issues);
    finishCombatEnd(get, set, issues);
    return true;
  }
  return false;
}

/** Les adversaires du groupe au combat de `s`, comptés par nom : le dernier que le groupe leur a vu (`nomDejaVu`),
 *  sinon `nomDe`. */
function adversairesDuCombat(s: Jeu): { nom: string; nombre: number }[] {
  const comptes = new Map<string, number>();
  for (const c of s.battle!.combatants) if (adverseAuGroupe(blocDuCamp(s.battle!, c.camp))) {
    const nom = nomDejaVu(s, c.id) ?? nomDe(c);
    comptes.set(nom, (comptes.get(nom) ?? 0) + 1);
  }
  return [...comptes].map(([nom, nombre]) => ({ nom, nombre }));
}

/** Décide la fin de la bataille, ses issues `issues` : sa raison posée, les objets du scénario remis au vainqueur, qui y est exposé, puis
 *  les Tests de fin de rencontre (`openCombatEndCascade`). MyEdO/game#5215 */
function deciderLIssue(get: Get, set: SetFn, issues: IssuesDesCamps, raison?: FinDeLObjectif['raison']): void {
  if (raison) set({ battle: { ...get().battle!, raison } });
  remettreAuVainqueur(get, set, issues);
  openCombatEndCascade(get, set, issues);
}

/** La pause de début de Round d'un combat fini : un Tir rapide y abat le dernier adversaire. LDB 11 l.97-103 */
const SANS_DEBUT_DE_ROUND = { pendingRoundStart: null, preemptAiming: null } as const;

/** Pose les issues `issues` du combat, son jalon au journal du combat (`journaliser`), son bilan (adversaires, `pertes`) à
 *  celui de la partie, sauf d'une rencontre de compagnies, qui garde l'issue de chaque camp (`RencontreDuTour.issues`) et dont le tour écrit l'issue (`suivreLIssue`), et l'annonce au
 *  bus. MyEdO/game#7558 */
function poserLIssueDuCombat(get: Get, set: SetFn, issues: IssuesDesCamps, parCamp: PertesDesCamps): void {
  const { groupe: issue } = issues, { groupe: pertes } = parCamp;
  const battle = { ...get().battle!, over: issues, pertes: parCamp };
  set({ battle, ...SANS_DEBUT_DE_ROUND });
  const presents = campsPresents(battle);
  const camps = presents.length > 2 ? { camps: presents.map((camp) => ({ ...campDesigne(battle, camp), issue: garanti(issues[camp], camp, 'issue du camp') })) } : {};
  journaliser(get, set, [entreeDeJalon({ flux: 'combat', moment: 'cloture', issue, ...camps })], 'information');
  const touches = (genre: Perte['genre']): Designe[] => pertes.filter((p) => p.pertes.some((x) => x.genre === genre))
    .map((p) => garanti(herosPlaces(get()).find((h) => h.id === p.heroId), p.heroId, 'héros touché')).map((h) => ({ id: h.id, nom: nomDe(h) }));
  const tour = get().tourDeCampagne;
  const [affaire, ...suivantes] = tour?.rencontres ?? [];
  if (tour && affaire && 'camps' in affaire) {
    set({ tourDeCampagne: { ...tour, rencontres: [{ ...affaire, issues: affaire.camps.map((_, rang) => issues[CAMPS_ADVERSES[rang]] ?? 'defaite') }, ...suivantes] } });
  } else {
    get().ecrireAuJournal([entreeDeJalon({
      flux: 'combat', moment: 'bilan', issue, ...camps, morts: touches('mort'), horsDeCombat: touches('horsDeCombat'),
      adversaires: adversairesDuCombat(get()),
    })]);
  }
  bus.emit(EVT.BATTLE_OVER, { issues });
}

/**
 * Finalisation de la VICTOIRE du groupe : writeback (`finalizeBattle`) PUIS pose des issues `issues` + capture des
 * récompenses dans `pendingVictory` (l'écran de victoire les lit). Appelée par `finishCombatEnd`.
 * Idempotente vis-à-vis d'un `battle.over` déjà posé (garde en tête).
 */
export function finishVictory(get: Get, set: SetFn, issues: IssuesDesCamps): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  poserLIssueDuCombat(get, set, issues, reporterLaBataille(get, set));
  const part = partDuVainqueur(get, set, 'groupe', issues);
  // Capture des récompenses pour l'écran de victoire : on mesure ce que onVictory octroie (PX de chaque héros/or/butin)
  // par diff avant/après sur les héros placés (`herosPlaces`), + la liste des vaincus (groupée par nom), que l'écran de victoire lit dans `pendingVictory`.
  const xpBefore = Object.fromEntries(herosPlaces(get()).map((h) => [h.id, h.xp ?? 0]));
  const brassBefore = toBrass(partyMoneyTotal(get)) - part.bourses;
  // #9 : on sépare les effets onVictory. Récompenses/flags/journal s'appliquent MAINTENANT (pour peupler
  // l'écran) ; ceux qui CHANGENT le contexte (téléport/dialogue/combat) sont DIFFÉRÉS à la sortie de la
  // victoire — sinon le téléport masque l'écran de victoire (cas de l'arène).
  // onVictory est un Flow (UN format avec triggers/dialogues) — on l'APLATIT ici (les `si` résolus contre
  // l'état courant) pour garder la partition différé/immédiat + la mesure de récompense sur la séquence plate.
  const all = battle.onVictory ? flattenFlow(battle.onVictory, condCtx(get)) : [];
  // Une série d'attaques subies s'ouvre hors bataille (`rencontreEngagee`) : sa feuille part avec la sortie. #5663
  const differe = (e: Effect): boolean => EFFECT_HANDLERS[e.type].moment === 'horsDuCombat' || e.type === 'startCombat' || (e.type === 'ops' && e.ops.some(estOpDAttaquesSubies));
  const deferred = all.filter(differe);
  // L'ÉQUIPEMENT (giveTrapping sans heroId) devient du butin ATTRIBUABLE sur l'écran (qualités
  // conservées) — même brique que la fenêtre de loot (gearFromEffects). Un giveTrapping ciblé (heroId
  // d'auteur) s'applique directement.
  const { gear: dons, rest: immediate } = gearFromEffects(all.filter((e) => !differe(e)), objetDuNarratif(get().campaignNarratif, get().catalogue), get().forgerUnId, get().catalogue);
  const gear = [...dons, ...part.depouilles];
  payerLesVictoires(get, set);
  payerLOffrande(get, set, issues);
  const issue = immediate.length ? applyEffects(get, set, immediate, undefined, tr('fenetre.victoire')) : undefined;
  // L'écran de victoire est la CLÔTURE de ce verbe (#1508) : un Effet `onVictory` qui ouvre un dé à la
  // porte le ferait s'afficher DEVANT sa conséquence, et ses deltas de PX/bourse se liraient sur l'état
  // d'AVANT le dé. D'où les deux bornes de départ, relues à la pose de l'écran.
  cloturer(get, set, issue, [{
    verbe: 'ouvrirEcranDeVictoire',
    xpAvant: xpBefore,
    laitonAvant: brassBefore,
    ecran: {
      gear: gear.length ? gear : undefined,
      defeated: vaincusDuCombat(get(), battle, issues),
      destinataires: repartirLeButin(get(), gear, part.receveurs),
      onContinue: deferred.length ? deferred : undefined,
    },
  }]);
}

/** Les camps que les issues `issues` disent battus. MyEdO/game#5210 */
const campsBattus = (issues: IssuesDesCamps): CampDeLaRencontre[] => CAMPS_ADVERSES.filter((camp) => issues[camp] !== undefined && issues[camp] !== 'victoire');

/** Les vaincus de la bataille `battle` aux issues `issues`, comptés par fiche et par vue du groupe (`porteurEnVue`) ; de plusieurs noms,
 *  ils portent celui de leur fiche. */
function vaincusDuCombat(s: Jeu & CatalogueDeLaPartie, battle: BattleState, issues: IssuesDesCamps): PendingVictory['defeated'] {
  const battus: readonly Camp[] = campsBattus(issues);
  const groupes = new Map<string, Combatant[]>();
  for (const c of battle.combatants) if (battus.includes(c.camp) && isOutOfAction(c, s.catalogue)) {
    const cle = `${c.creatureId ?? c.id}/${porteurEnVue(s, c.id)}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), c]);
  }
  return [...groupes.values()].map((g) => {
    const [{ id, creatureId }] = g;
    const nom = new Set(g.map(nomDe)).size > 1 ? refLabel('creatures', { id: creatureId! }, undefined, s.catalogue) : nomDe(g[0]);
    return { nom, count: g.length, creatureId, enVue: porteurEnVue(s, id) };
  });
}

/** Reporte la bataille au monde (`finalizeBattle`) et en rend les pertes (`pertesDuCombat`), celles du groupe et de chaque camp
 *  où un joueur a une bande (`bandeTenue`). #5742 ; MyEdO/game#6358 */
function reporterLaBataille(get: Get, set: SetFn): PertesDesCamps {
  const avant = avantLesPertes(herosPlaces(get()));
  finalizeBattle(get, set);
  const { combatants } = get().battle!;
  const pertesDe = (camp: CampDeLaRencontre) => pertesDuCombat(avant, herosPlaces(get()), combatants, camp, get().catalogue);
  const tenus = CAMPS_ADVERSES.filter((camp) => camp !== 'groupe' && combatants.some((c) => c.camp === camp && bandeTenue(get(), c)));
  return { ...tableTotale(tenus, pertesDe), groupe: pertesDe('groupe') };
}

/** Ce que le camp vainqueur `camp` prend aux camps battus de la bataille (`BattleState.butinDesVaincus`) : leurs Bourses, versées à sa
 *  compagnie (`verserLesBourses`), leurs dépouilles (`butinDesVaincus`), sans butin déclaré ce qu'ils tenaient des siens, et qui peut les recevoir (`receveursDuButin`) : le groupe,
 *  sinon la bande que tient un joueur (`bandeTenue`), à la table ou non ; sans elle, personne ne les prend.
 *  MyEdO/game#6358 ; MyEdO/game#7875 ; MyEdO/game#5042 */
function partDuVainqueur(get: Get, set: SetFn, camp: CampDeLaRencontre, issues: IssuesDesCamps): { receveurs: Combatant[]; depouilles: LootGear[]; bourses: number } {
  const s = get();
  const { combatants, butinDesVaincus: ouvert } = s.battle!;
  const siens = herosPlaces(s).filter((h) => combatants.some((c) => c.id === h.id && c.camp === camp && bandeTenue(s, c)));
  const membres = camp === 'groupe' && s.party.length ? s.party : siens;
  if (!membres.length) return { receveurs: [], depouilles: [], bourses: 0 };
  const bande = compagnieDeLaPlace(s, garanti(placeDuHeros(s, membres[0].id), membres[0].id, 'place du vainqueur'));
  const vaincus = vaincusADepouiller(combatants, campsBattus(issues), survivantsPlaces(s), s.catalogue);
  const depouilles = butinDesVaincus(vaincus, s.forgerUnId, s.catalogue, ouvert ? undefined : new Set(membres.map((h) => h.id)));
  const bourses = ouvert ? verserLesBourses(get, set, vaincus, bande) : 0;
  return { receveurs: receveursDuButin(get(), membres.map((h) => garanti(membreParId(get(), h.id), h.id, 'vainqueur')), effectifDeLaCompagnie(get(), bande)), depouilles, bourses };
}

/** Clôt la bataille sur les issues `issues`, sans cascade de fin ou à sa FERMETURE, qui la porte (`combatEndBoundary`). Les
 *  fenêtres de fin encore ouvertes (seuil de Corruption, renoncement, mutation) se résolvent après ce report, sur `party`
 *  (#4860). Un groupe battu par la bande d'un joueur (`partDuVainqueur`), au premier camp vainqueur qui en a une, lui ouvre l'écran de
 *  la victoire et son butin, MyEdO/game#6358. MyEdO/game#5215 */
export function finishCombatEnd(get: Get, set: SetFn, issues: IssuesDesCamps): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  if (issues.groupe === 'victoire') return finishVictory(get, set, issues);
  poserLIssueDuCombat(get, set, issues, reporterLaBataille(get, set));
  payerLOffrande(get, set, issues);
  const vainqueur = CAMPS_ADVERSES.find((camp) => issues[camp] === 'victoire' && get().battle!.combatants.some((c) => c.camp === camp && bandeTenue(get(), c)));
  const part = vainqueur && partDuVainqueur(get, set, vainqueur, issues);
  if (!part?.receveurs.length) return;
  const { depouilles: gear } = part;
  set({ pendingVictory: { xp: {}, gold: fromBrass(part.bourses), ...(gear.length ? { gear } : {}), defeated: vaincusDuCombat(get(), get().battle!, issues), destinataires: repartirLeButin(get(), gear, part.receveurs) } });
}

/** Clôt SANS ISSUE la bataille que le groupe quitte (`quitterLaScene`) : sa fin de rencontre, sans borne ni écran
 *  d'issue (`ouvrirLaFinDeLaBataille`), puis le report (`finalizeBattle`), comme la série subie
 *  (`fermerLaSerieSubie`). Une bataille déjà reportée (`over`) ne se reporte pas deux fois : son écran d'issue garde
 *  sa sortie. Rend `true` quand elle a clos la bataille. LDB 18 l.171 ; LDB 20 l.25, l.86 */
export function cloreLeCombatQuitte(get: Get, set: SetFn): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  ouvrirLaFinDeLaBataille(get, set, battle);
  finalizeBattle(get, set);
  return true;
}
