import { retirerLePoste } from '../../engine/items/lacher';
import { isEngin } from '../../engine/structures';
import { evacuerLesVehicules } from '../stationABord';
import { nomDe } from '../../engine/nom';
import { maxBy } from '../../engine/pick';
import { groupesDe, groupMatch } from '../../engine/groups';
import type { PlayerText } from '../../i18n/playerText';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { SouffleAuPoint } from '../pendings/cloture';
import type { SouffleDeSort } from '../pendings/gels';
import type { FileDeFrappes } from '../pendings/fuite';
import type { Combatant, Difficulty } from '../../engine/types';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { entiteDAction, ev, evDuGeste, evLines, journaliser, prolonger } from '../combatLog';
import type { AuteurDuGeste, CombatEventKind } from '../combatLog';
import { t as tr } from '../../i18n';
import type { Applique } from '../../engine/faits';
import { estLeNavireDeCampagne } from '../monde/coqueDeCampagne';
import type { IssuesDesCamps } from '../../engine/toucheResolue';
import { clearEngagementOf } from '../../engine/engagement';
import { mouvementImpose, refusDeLaMontureEmportee } from '../refusDuTour';
import { adversairesEngages } from './surnombre';
import { distanceAuSol, porteeDuContact } from '../monde/footprint';
import { freeAttackSourcesOf } from '../triggeredEffects';
import type { TestResult } from '../../engine/tests';
import { dataLabel } from '../../data/schemas/dataLabel';
import { tenirLesBetesDuNavire } from '../navireOps';
import { brulerHorsDuRound } from '../incendieDeCoque';
import { monterLesVagues, resolveShipUnits } from '../shipCrew';
import { adversesEnJeu, seFinitSansLeGroupe } from './blocsEnJeu';
import { faireEntrerLaReserve, SANS_RENFORT, type RenfortsEntres } from '../entreeDesHeros';
import { accueillirLesRenforts } from './entreeEnLice';
import { beginShipwreck } from '../shipwreck';
import { isInanimate } from '../../engine/structures';
import { apresLeReport, inBattleId, porteurParId, possessionEnJeu, acteursEnJeu, betesSuivies, corpsDuCouple } from '../monde/combatants';
import { auSeuilDeBlessures, finDUnCamp, finSi, issueDeLObjectif, issuesDesCamps, sortieDuGroupe } from '../objectifDeBataille';
import type { FinDeLObjectif } from '../objectifDeBataille';
import { remettreAuVainqueur, tenirLesObjetsDuScenario } from '../objetsDuScenario';
import { touchActors } from '../combatOrParty';
import { adverseAuGroupe, campOf } from '../../engine/relations';
import { isOutOfAction, hemorragieImmediate, sourceDeLEtat } from '../../engine/poseDesEtats';
import { applyZeroWounds, absentDuMonde, sortirDeLaRencontre } from '../../engine/conditions';
import { auteurDeLaCause, constaterDeces, sortDeLaCause, survivreParLeDestin } from '../../engine/fortune';
import { sujetDeContraction } from '../../engine/disease';
import { rangeeADistance, rangeeDeDispersion } from '../../engine/scatter';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { perdreUnHomme } from '../marques';
import type { Scene, VictoryCondition } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { mouvementDonne, mountOf, reserveDeCourse, movementRemaining, desengagerLeCouple } from '../mount';
import { distanceDeCombat } from '../monde/lineOfSight';
import { estNavire } from '../../engine/coque';
import { refreshAllDefendedPsych, clearPsychOf } from '../../engine/psychology';
import { distancesDeMarcheVers, placesAPortee, moveReachFor, pushAway, tileKey, tileFromKey, arretSurLeChemin } from '../monde/path';
import type { Pt } from '../monde/path';
import { casesDansLaPortee } from '../../engine/grid';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { peserLesBandes } from '../deroute';
import { offrirLaPoursuite, poursuivreLesFuyards } from '../poursuiteDuCombat';
import { balayerLesGrappins } from '../grappins';
import { moveEnv } from '../monde/combatGeometry';
import { releaseSeat, releaseUnavailableSeats } from '../monde/seating';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { drainPendingLog } from '../effets/journal';
import { jetSurfaced } from '../sieges';
import { acheverLesEffetsSansEtat } from './testsSubis';
import { defaireLesCouples } from './desarconnement';
import { lacherLesTraines } from './etrier';
import { lacherPrise } from './paroi';
import { avantLeCoupEnSuspens, destinEnAttente, ouvrirLaFenetreDuDestin } from './hitModifiers';
import { testDeCombatBrut } from '../battement';
import { resolveManeuver } from '../combatManeuvers';
import { bornerLaSequenceOuverte } from '../sequenceOuverte';
import { dropBattleSequences } from '../cascade';
import { pushMono } from '../rollSeam';
import { rappelerLesOrphelins } from '../retraitDuJeu';
import { entreeDeConsequencePerdue } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { herosPlaces } from '../compagnies';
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
import { crediterLAuteur, auteurEnVictime, eprouverLeLien, exploser } from './critique';
import { collapseStructure } from './critiqueDeStructure';
import { activeCombatant } from './arme';
import { markActed, scellerLeDeplacement } from './tourPilote';
import { retarderLaMort, accorderLOrdreDesAppareils } from './tour';
import { delierLeHorsDeCombat, rebondir } from './coup';
import type { ActionId } from './arme';
import { poursuivreLesFrappes } from './gratuites';
import { coupEnCours } from './defense';
import { ouvrirLaBandeDeContraction, ouvrirLaFinDeLaBataille, SANS_DEBUT_DE_ROUND } from './contagionsDeFin';
import { cloreLeCombatQuitte, finishCombatEnd } from './victoire';
import { COND } from '../../engine/etatsNommes';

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
  const allure = impose.op.geste === 'rejoindre' ? { runBudget: reserveDeCourse(battle, c, 0, echelleDe(scene), cat).total } : {};
  const cases = casesDuMouvement(scene, { ...battle, ...allure }, c, cat);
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
  const { vers } = distancesDeMarcheVers(scene, placesAPortee(scene, geom, but, porteeDuContact(scene), cat), moveEnv(scene, battle, geom, cat), cat);
  const reste = (k: string) => vers(k) ?? Infinity;
  const ici = tileKey(c.pos.x, c.pos.y, c.pos.z ?? 0);
  const arrivee = [...cases.keys()].reduce((mieux, k) => (reste(k) < reste(mieux) ? k : mieux), ici);
  const chemin = arrivee === ici ? null : cheminDuDeplacement(scene, battle, c, c.pos, tileFromKey(arrivee), cat);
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

/** Ouvre le Test de Contraction du patient après une Chirurgie. LDB 10 l.182 */
export function openContractionCascade(get: Get, set: SetFn, patient: Combatant, disease: string, difficulty: Difficulty, title: PlayerText): void {
  ouvrirLaBandeDeContraction(get, set, [patient], { entry: 'chirurgie', disease, sujet: sujetDeContraction(disease, get().catalogue), difficulty }, title);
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

/** Décide la fin de la bataille, ses issues `issues` : sa raison posée, les objets du scénario remis au vainqueur, qui y est exposé, puis
 *  les Tests de fin de rencontre (`openCombatEndCascade`). MyEdO/game#5215 */
function deciderLIssue(get: Get, set: SetFn, issues: IssuesDesCamps, raison?: FinDeLObjectif['raison']): void {
  if (raison) set({ battle: { ...get().battle!, raison } });
  remettreAuVainqueur(get, set, issues);
  openCombatEndCascade(get, set, issues);
}
