/** Le tour d'un combattant que l'ordinateur mène. */

import { t } from '../../i18n';
import type { Get, Set as SetFn } from '../flowTypes';
import { type BattleState, type GesteDeSuite, type TourEnCours, cleDeTour, tourEnCoursDe } from '../etatDeBataille';
import { voileDuLieu } from '../meteoDuLieu';
import type { Combatant } from '../../engine/types';
import {
  GENRES_DE_GESTE,
  REDECISIONS_DU_TOUR_MAX,
  budgetCaduc,
  enJeu,
  estPilotee,
  etatDuGeste,
  frappePiloteeEnAttente,
  jouerLOffre,
  jouerLeGesteVoulu,
  jouerSousLePiloteIA,
  markActed,
  noterLaMagieDuTour,
  offreDuGeste,
  porteursDuDeplacement,
  poserLesReglages,
  rienNaBouge,
  sealApproachMoves,
  tourPasse,
} from './tourPilote';
import { beatHold } from '../combatDirector';
import { aiDriven, detientLAutoriteDuJeu } from '../netOwnership';
import { canTakeAction } from '../../engine/porteeDUnTest';
import { isActionLocked } from '../../engine/conditions';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { clearActorAoe, clearActorMove, effacerLesTelegraphes } from './tour';
import { actorIn, choisitSaMontureHorsCombat, inBattleId, tientLeTour } from '../monde/combatants';
import { assiege, attackWeaponOf, firedWeapon } from './arme';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { EVT, bus } from '../bus';
import { programmer } from '../plateforme';
import { combatAdvanceBlocked } from '../combatGate';
import { poursuivreLaChargeDeChoc } from './chargeDeChoc';
import { feinteDeLIA } from '../combatManeuvers';
import { frappeDArmeJouable } from '../effetsDeManoeuvre';
import { advanceTurn, maybeRunEnemyTurn } from './passageDuTour';
import { distanceDeLAttaque } from './environnement';
import { isEngaged, meleeReachTiles, reachTiles } from '../../engine/engagement';
import { echelleDe } from '../../geometry/grid';
import { journaliser } from '../combatLog';
import { type EntreeDuJournal, entreeDeRefus, entreeDeSansObjet } from '../../engine/journal';
import { drainerLesGratuites, openAttackCascade } from './attaque';
import { castSpell, castZoneSpell, domaineDe } from './incantation';
import type { ArgumentsDuReglage } from '../reglagesDuJet';
import { estNavire, isVehicle } from '../../engine/coque';
import { surFichesFigees } from '../../engine/fichesFigees';
import { tenirLaReserve } from '../endTurnGuard';
import { mountableNear, refusDuMouvement } from '../mount';
import { buildAiInput, ciblesDeStructureIA, prendreUnePlaceUtile } from './vueIA';
import { acheteUneAction, effortDeLIA, prendSonActionDePlus } from '../depensesDeLIA';
import { armeDuCoupDeGrace } from './resolution';
import { gesteVoulu } from '../gestesDeLIA';
import { decisionNotee } from '../monde/ai';
import { etapeDIncantationCourante, reglerLIncantation } from '../etapeDIncantation';
import { adversairesEngages } from './surnombre';
import { type Pt, tileKey } from '../monde/path';
import { deciderLeTour } from './decisionDuTour';
import { refusPriereImposee } from '../refusDuTour';
import { distanceDeContact } from '../monde/footprint';
import { TEMPO } from '../monde/tempo';
import type { CascadeRoll, CascadeStep } from '../pendings/cascade';
import type { Applique } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { estLaPersonneDuScenario } from '../objectifDeBataille';
import { auDomaineDuLancement } from '../../engine/grimoire';
import { critiqueDeLaFocalisation, payerLesActions, sortDeLaFocalisation } from './etapes';
import { seaMagicContext } from '../combatOrParty';
import { type FocusResult, drDuJetDeFocalisation, entreeDeFocalisation, tableDeMaladresseDeFocalisation } from '../../engine/testDeMagie';
import {
  auVentDuLieu,
  consumeMalepierre,
  focalisationCritiqueImparfaite,
  focalisationTestee,
  focusCriticalDR,
  maitriseLaMalepierre,
  malepierreItemOf,
  roundsDeReserveAboutie,
  testAuLieu,
} from '../../engine/magic';
import { canauxOuverts, contrecoupsDuSort, doublesImparfaits } from '../../engine/canauxDeMagie';
import { magieDuLieu } from '../magieDuLieu';
import { progresDeFocalisation } from '../progresEtendu';
import { regimeDuSort, useSpellComponent } from './gratuites';
import { runConsumable } from '../consumableFlow';
import { perteDeFocalisation } from '../../engine/politiqueDIncantation';
import { domainSeaFocusCritMiscastMajeure } from '../../engine/domainAttributes';
import { sourceDeLaCapacite } from '../../engine/combatFeatures/dispatch';
import { nomDe } from '../../engine/nom';
import { dataLabel } from '../../data/schemas/dataLabel';
import { perdreDeLaFocalisation } from './tirsPreventifs';
import { jouerLesOpsDuDe, suitesDuTest, sujetsDuTirage } from './imparfaite';
import { applyMiscast, subirLEnergieEtrangere } from './contrecoupDuSort';
import { energiesManiees } from '../../engine/energieEtrangere';
import { participantsDuJet } from '../jetDeGroupe';
import { bombesALarguer, meilleurLargage, menerLaCoque, prendreSaPosture, tenirUnePiecePrete } from './navireIA';
import { pieceADesamorcer, posteDeLaBataille } from '../monde/shipPostes';
import { casesDeLargage } from '../shipManeuver';
import { commitPlacedZone } from './lancement';
import { tientSaLigne } from '../grappins';
import { campOf, seCombattent } from '../../engine/relations';
import { checkBattleOver } from './finDeCombat';
import { promenerLaPersonne } from './deplacementImpose';
import { arretVoulu, marcheVoulue, secoursVoulu } from './equipage';
import { isMerScene } from '../monde/scene';
import { appareilAuxCommandes } from '../altitudeDuVol';
import { machineSansEmploi } from '../siegePush';
import { panoplieDeLIA } from './pieces';


/** Une frappe pilotée armée tient le tour jusqu'à son ouverture. Une frappe parquée se réarme à la reprise. */
export function servirLaFrappePilotee(get: Get, set: SetFn, battle: BattleState, acteur: Combatant): boolean {
  const tour = tourEnCoursDe(battle, acteur.id);
  if (!tour || !estPilotee(tour.suite?.geste)) return false;
  if (tour.parquee) reprendreLaSuite(get, set, acteur, tour);
  return true;
}

/** Réarme la suite parquée de `tour` ; un geste de l'IA dont le budget est déjà dépensé devient « poursuivre ». */
export function reprendreLaSuite(get: Get, set: SetFn, acteur: Combatant, tour: TourEnCours): void {
  let geste = tour.suite!.geste;
  if (GENRES_DE_GESTE[geste.kind].decideParLIA && budgetCaduc(get().battle!, acteur, geste, get().catalogue)) {
    tour.suite = undefined;
    geste = { kind: 'poursuivre' };
  }
  armerLaSuite(get, set, acteur, geste, beatHold(get, GENRES_DE_GESTE[geste.kind].tenue));
}

/** SEUL armeur d'un geste différé du tour en cours (#3058, #3059), de l'IA ou du joueur : écrit la suite sous la clé
 *  du tour courant, numérotée par son armement, pose le réticule d'une frappe d'IA, et la joue après `delai`
 *  (sur-le-champ à 0 sans déplacement associé), derrière `avant`, qui la trouve armée. Après un déplacement, la tenue minimale est celle d’`afterMove`.
 *  Seule autre écriture de la suite, sans minuteur : la `reprise` qu'une frappe pilotée remet
 *  PARQUÉE dans `jouerLaSuite`, que `maybeRunEnemyTurn` réarme par ici. Un « poursuivre » n'écrase jamais un autre geste en attente : il est refusé (`false`), sans
 *  rien écrire ni programmer, comme tout geste de l'IA dont l'acteur n'a plus la main (`tourPasse`). Le geste de l'IA d'un acteur hors de combat devient « poursuivre ». */
export function armerLaSuite(get: Get, set: SetFn, acteur: Combatant, geste: GesteDeSuite, delai: number, apresDeplacement?: readonly string[], avant?: () => void): boolean {
  const s = get();
  if (!detientLAutoriteDuJeu(s) || !s.battle) return false;
  const battle = s.battle;
  if (!estPilotee(geste) && tourPasse(battle, acteur)) return false;
  // L'acteur hors de combat ne joue plus le geste de l'IA : son tour finit, sans télégraphe.
  if (GENRES_DE_GESTE[geste.kind].decideParLIA && isOutOfAction(acteur, get().catalogue)) geste = { kind: 'poursuivre' };
  const cle = cleDeTour(battle, acteur.id);
  const tour = tourEnCoursDe(battle, acteur.id) ?? (battle.tourEnCours = { cle, armements: 0 });
  if (geste.kind === 'poursuivre' && tour.suite && tour.suite.geste.kind !== 'poursuivre') return false;
  // La frappe du joueur devance un geste de l'IA en attente : il reprend derrière elle (`jouerLaSuite`).
  if (estPilotee(geste) && tour.suite && !estPilotee(tour.suite.geste)) geste = { ...geste, reprise: tour.suite.geste };
  const n = ++tour.armements;
  tour.suite = { geste, n };
  delete tour.parquee;
  if (geste.kind === 'poursuivre') effacerLesTelegraphes(get, set, acteur.id);
  if (geste.kind === 'frappe') {
    const cible = inBattleId(battle, geste.cibleId);
    // Télégraphe (réticule + ligne — PLEINE en mêlée, pointillée au tir) pendant la pré-attaque :
    // même affordance que la visée du joueur, des deux côtés.
    if (cible) set({ actorAim: { fromId: acteur.id, toId: cible.id, kind: firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, acteur, cible, geste.weaponUid, battle.combatants, undefined, undefined, get().catalogue, false, voileDuLieu(get(), acteur)).type === 'distance' ? 'tir' : acteur.chargedThisTurn ? 'charge' : 'melee' } });
    bus.emit(EVT.SCENE_DIRTY);
  }
  const tenue = apresDeplacement ? Math.max(delai, beatHold(get, 'afterMove')) : delai;
  avant?.();
  if (tenue > 0) programmer(() => jouerLaSuite(get, set, acteur.id, cle, n), tenue, apresDeplacement);
  else jouerLaSuite(get, set, acteur.id, cle, n);
  return true;
}

/** SEULE garde d'un geste différé (#3058, #3059) : il ne part que s'il est l'armement `n` de la suite du tour `cle`,
 *  tour courant ; une main tenue à l'échéance, ou un geste de l'IA dont elle n'a plus le siège, est PARQUÉ, et
 *  `maybeRunEnemyTurn` le réarmera. Consommé AVANT d'être exécuté : un geste part au plus une fois. Un geste de l'IA
 *  dont l'acteur est hors de combat, ou dont le budget est déjà dépensé (`budgetCaduc`), se poursuit (`poursuivreLeTour`) ; une frappe
 *  pilotée caduque (acteur hors de combat, cible morte ou absente, Action prise sans attaque gratuite qui reste)
 *  s'abandonne : le tour du joueur reste le sien, celui que l'IA conduit se re-décide (`maybeRunEnemyTurn`). Une frappe pilotée qui devançait un geste de l'IA le remet en
 *  suite PARQUÉE, numérotée, sans minuteur (`reprise`). */
function jouerLaSuite(get: Get, set: SetFn, acteurId: string, cle: string, n: number): void {
  const s = get();
  if (!detientLAutoriteDuJeu(s)) return;
  const battle = s.battle;
  const tour = battle?.tourEnCours;
  const acteur = battle ? inBattleId(battle, acteurId) : undefined;
  if (!battle || battle.over || !acteur || !tour || tour.cle !== cle || cle !== cleDeTour(battle, acteurId) || tour.suite?.n !== n) {
    // Périmé : ses télégraphes s'effacent, sauf si l'acteur a une suite plus récente qui les porte.
    if (!(battle && tour?.suite && tour.cle === cleDeTour(battle, acteurId))) effacerLesTelegraphes(get, set, acteurId);
    return;
  }
  const { geste } = tour.suite;
  const genre = GENRES_DE_GESTE[geste.kind];
  if (combatAdvanceBlocked(get()) || (genre.decideParLIA && !aiDriven(get(), acteur))) {
    tour.parquee = true;
    return;
  }
  tour.suite = undefined;
  delete tour.parquee;
  if (genre.decideParLIA && (isOutOfAction(acteur, get().catalogue) || budgetCaduc(battle, acteur, geste, get().catalogue))) {
    poursuivreLeTour(get, set, acteur);
    return;
  }
  const jouer = (): void => {
    if (estPilotee(geste) && geste.reprise) {
      tour.suite = { geste: geste.reprise, n: ++tour.armements };
      tour.parquee = true;
    }
    switch (geste.kind) {
      case 'chargeDeChoc':
        poursuivreLaChargeDeChoc(get, set, geste.charge);
        return;
      case 'frappePilotee': {
        const cible = inBattleId(battle, geste.pa.targetId);
        if (isOutOfAction(acteur, get().catalogue) || !cible || cible.dead || (!geste.pa.freeManeuverId && !frappeDArmeJouable(battle, acteur, get().catalogue))) {
          maybeRunEnemyTurn(get, set); // celui du joueur reste le sien
          return;
        } // LDB 21 l.33
        const arme = attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, acteur, cible, geste.pa, get().catalogue, voileDuLieu(get(), acteur));
        if (arme.type === 'melee' && distanceDeLAttaque(get(), acteur, cible, arme, get().catalogue) > reachTiles(arme, echelleDe(get().scene))) {
          journaliser(get, set, [entreeDeRefus({ motif: 'meleeOutOfRange' })], 'information', { actorId: acteur.id });
          if (geste.pa.fromCharge) set({ battle: { ...markActed(get, set), action: null } }); // LDB 15 l.35 ; VDM 27 l.122-129
          maybeRunEnemyTurn(get, set);
          return;
        }
        openAttackCascade(get, set, geste.pa, t('jet.attaque'), 'action/attaquer');
        maybeRunEnemyTurn(get, set); // le Test avant le coup, joué sur place, a pu y renoncer. AA 46 l.49
        return;
      }
      case 'poursuivre':
        poursuivreLeTour(get, set, acteur);
        return;
      case 'frappe': {
        const cible = inBattleId(battle, geste.cibleId);
        if (!cible || isOutOfAction(cible, get().catalogue)) { advanceTurn(get, set); return; }
        frapperParLeGeste(get, set, acteur, cible, geste);
        return;
      }
      case 'sort': {
        const cible = inBattleId(battle, geste.cibleId);
        if (!cible) { advanceTurn(get, set); return; }
        const avant = etatDuGeste(get, acteur);
        castSpell(get, set, acteur, cible, geste.spellId, null, geste.supportUid, undefined, geste.libre);
        // Étape tenue (ennemi `groupOwner`, héros en Auto-combat) : la modale d'incantation témoin (Lancer →
        // Appliquer, Contre-sort en étapes entre deux) SUSPEND le tour de l'IA ; non tenue, elle se joue d'office (#3892). La reprise
        // est portée par le dénouement de la séquence → resumeEnemyTurn. castSpell peut refuser (contrecoup bloquant,
        // hors de portée…) → pas de modale → l'acteur passe.
        if (combatAdvanceBlocked(get())) return;
        if (rienNaBouge(get, acteur, avant)) advanceTurn(get, set);
        else armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'enemyAdvance'));
        return;
      }
      case 'zone':
        clearActorAoe(get, set, acteur.id);
        lancerLaZone(get, set, acteur, geste);
        return;
      case 'deplacer':
        clearActorMove(get, set, acteur.id);
        deplacerPuisSuivre(get, set, acteur, geste);
        return;
    }
  };
  // Le geste se joue dans le tour EN JEU : une reprise qu'il déclenche ne le re-décide pas (`maybeRunEnemyTurn`) ; la
  // frappe pilotée caduque, rendue sans geste joué, le laisse re-décider.
  if (estPilotee(geste)) jouer();
  else enJeu(jouer);
}

/** La frappe d'un tour d'IA par le GESTE du joueur (#5042) : l'attaque de l'offre (`armerLAttaque`) sur la cible, par le clic du joueur
 *  (`cliquerLaCase`) sous le pilote IA, Charge armée (`charge`) ; la fenêtre d'attaque reçoit les réglages de la
 *  décision (arme, deux armes, feinte, Effort supplémentaire). Refusé, rien n'a bougé : la cible est écartée et l'IA re-décide (`redeciderLeTour`).
 *  Une fenêtre ouverte reprend le tour à sa fermeture ; sinon « poursuivre » (`poursuivreApresLaFrappe`). */
function frapperParLeGeste(get: Get, set: SetFn, acteur: Combatant, cible: Combatant, geste: Extract<GesteDeSuite, { kind: 'frappe' }>): void {
  const avant = etatDuGeste(get, acteur);
  const offre = offreDuGeste(get, acteur, geste.weaponUid);
  const arme = offre?.weaponUid ? undefined : geste.weaponUid;
  const frappante = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, acteur, cible, geste.weaponUid, get().battle?.combatants, undefined, undefined, get().catalogue, false, voileDuLieu(get(), acteur));
  const effort = effortDeLIA(get, acteur, cible, frappante);
  poserLesReglages(get, acteur, [
    ...(arme ? [['cascade', 'arme', arme] satisfies ArgumentsDuReglage] : []),
    ...(geste.deuxArmes ? [['cascade', 'deuxArmes', true] satisfies ArgumentsDuReglage] : []),
    ...(feinteDeLIA(get(), acteur, cible, frappante) ? [['cascade', 'feinte', true] satisfies ArgumentsDuReglage] : []), // CRB 021 l.262
    ...(effort ? [['cascade', 'effort', effort] satisfies ArgumentsDuReglage] : []),
  ]);
  jouerSousLePiloteIA(get, acteur, () => jouerLOffre(get, offre, cible, geste.charge ? 'charge' : undefined), cible.id);
  // L'IA ne défait jamais son approche : elle est irrévocable dès le geste joué (`sealApproachMoves`, LDB 21 l.27).
  sealApproachMoves(get, set, inBattleId(get().battle!, acteur.id));
  if (rienNaBouge(get, acteur, avant)) return redeciderLeTour(get, set, acteur, { cibleId: cible.id });
  poursuivreApresLaFrappe(get, set, acteur);
}

/** La suite du tour après une frappe de l'IA : rien tant qu'une fenêtre la tient ou que sa frappe pilotée attend son
 *  ouverture (leur fermeture reprend le tour) ; sinon « poursuivre » (`poursuivreLeTour`). */
export function poursuivreApresLaFrappe(get: Get, set: SetFn, acteur: Combatant): void {
  if (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, acteur.id)) return;
  armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'postAttack'));
}

/** SEULE sortie d'un geste joué du tour de l'IA (#5179) : ses gratuites, l'Action prise (`drainerLesGratuites`), puis
 *  son Action de plus (`prendreLActionDePlus`) ou celle qu'il achète (`acheteUneAction`), puis la re-décision sur le budget vivant (`redeciderLeTour`), que la décision lit par les portes du joueur (`refusDuMouvement`,
 *  `sansAction`). Sans Action ni Mouvement, un geste gratuit encore voulu se joue
 *  (`gesteVoulu`), sinon, ou pour l'acteur que l'IA ne conduit plus, un véhicule, la personne du scénario ou un hors de combat, le tour
 *  finit. LDB 13 l.14 */
function poursuivreLeTour(get: Get, set: SetFn, acteur: Combatant): void {
  if (!aiDriven(get(), acteur) || isVehicle(acteur) || estLaPersonneDuScenario(get().battle!, acteur) || isOutOfAction(acteur, get().catalogue)) return advanceTurn(get, set);
  if (get().battle!.acted && drainerLesGratuites(get, acteur)) return;
  if (prendSonActionDePlus(get, acteur)) jouerSousLePiloteIA(get, acteur, (a) => a.prendreLActionDePlus());
  else if (acheteUneAction(get, acteur)) jouerSousLePiloteIA(get, acteur, (a) => a.acheterUneAction());
  const battle = get().battle!;
  if (battle.acted && refusDuMouvement(battle, acteur, echelleDe(get().scene), get().catalogue)) {
    const geste = surFichesFigees([acteur, ...battle.combatants], () => {
      const input = buildAiInput(acteur, get);
      return gesteVoulu({ get, moi: acteur, input, decision: decisionNotee(input) });
    });
    if (!geste) return advanceTurn(get, set);
    jouerLeGesteVoulu(get, acteur, geste);
    return poursuivreApresLaFrappe(get, set, acteur);
  }
  redeciderLeTour(get, set, acteur);
}

/** Le sort de ZONE d'un tour d'IA (ZdE, LDB 47 l.28), au centre décidé par l'IA pure. */
function lancerLaZone(get: Get, set: SetFn, acteur: Combatant, { spellId, supportUid, centre, libre }: Extract<GesteDeSuite, { kind: 'zone' }>): void {
  if (!castZoneSpell(get, set, acteur, spellId, null, supportUid, libre)) { advanceTurn(get, set); return; } // pas une zone chiffrable → passe
  const etape = etapeDIncantationCourante(get());
  // Un refus, ou un Test de Conscience perdu, passe le tour ; celui qu'une fenêtre joue le reprend à sa fermeture.
  if (!etape) { if (!combatAdvanceBlocked(get())) advanceTurn(get, set); return; }
  // Le centre choisi attend sur l'incantation, que sa validation y pose la zone (`cloreLIncantation`) une fois joué ce qui passe
  // devant elle.
  reglerLIncantation(set, ({ zone }) => ({ zone: zone && { ...zone, autoCenter: centre } }));
  get().jetLancer('cascade', etape.id);
  get().jetValider('cascade');
}

/** Le déplacement d'un tour d'IA, puis sa suite. La Marche et la Course se jouent par le GESTE du joueur
 *  (`cliquerLaCase`, sous `jouerSousLePiloteIA`) : chemin et empreinte de la monture, Test de Course, Peur ; Engagé, le
 *  geste ouvre le Désengagement, dont la voie d'office le mène (`voieDuDesengagement`), puis le même clic le fait partir.
 *  Un geste refusé, où rien n'a bougé, écarte sa case et l'IA re-décide (`redeciderLeTour`). Arrivé au contact en
 *  Marchant, il frappe ; sinon son tour finit après le glissé. */
function deplacerPuisSuivre(get: Get, set: SetFn, enemy: Combatant, mv: Extract<GesteDeSuite, { kind: 'deplacer' }>): void {
  const depuis = { ...enemy.pos! };
  const avant = etatDuGeste(get, enemy);
  const clic = () => get().cliquerLaCase({ ...mv.vers }, undefined, { confirm: true, ...(mv.allure === 'course' ? { intentionId: 'course' } : {}) });
  const engage = adversairesEngages({ active: enemy, battle: get().battle! }, get().catalogue).length > 0;
  jouerSousLePiloteIA(get, enemy, () => {
    clic();
    if (engage && !tourPasse(get().battle!, enemy) && !combatAdvanceBlocked(get()) && !adversairesEngages({ active: enemy, battle: get().battle! }, get().catalogue).length) clic();
  });
  // Le Désengagement tenu (fenêtre ouverte) : le déplacement se parque et se rejoue à sa fermeture (`budgetCaduc`).
  if (engage && combatAdvanceBlocked(get())) return void armerLaSuite(get, set, enemy, mv, 0);
  const moi = inBattleId(get().battle!, enemy.id) ?? enemy;
  const bouge = !!moi.pos && (moi.pos.x !== depuis.x || moi.pos.y !== depuis.y || (moi.pos.z ?? 0) !== (depuis.z ?? 0));
  // L'IA ne défait jamais son déplacement : il est irrévocable dès le geste joué (`sealApproachMoves`, LDB 21 l.27).
  if (bouge) sealApproachMoves(get, set, moi);
  else if (rienNaBouge(get, moi, avant)) return redeciderLeTour(get, set, moi, { case: mv.vers });
  armerLaFrappeOuPoursuivre(get, set, moi, mv, bouge ? porteursDuDeplacement(get().battle!, moi) : undefined);
}

/** La re-décision du tour de l'IA : quand le geste lui refuse une case ou une cible, elle est écartée
 *  (`TourEnCours.casesRefusees`, `ciblesRefusees`) ; le tour resté sans suite se re-décide tel quel. Au plus
 *  `REDECISIONS_DU_TOUR_MAX` fois ; au-delà, son tour finit. */
export function redeciderLeTour(get: Get, set: SetFn, enemy: Combatant, refus?: { case: Pt } | { cibleId: string }): void {
  if (tourPasse(get().battle!, enemy)) return;
  const tour = tourEnCoursDe(get().battle!, enemy.id);
  if (!tour) return advanceTurn(get, set);
  if (refus && 'case' in refus) tour.casesRefusees = [...(tour.casesRefusees ?? []), tileKey(refus.case.x, refus.case.y, refus.case.z ?? 0)];
  else if (refus) tour.ciblesRefusees = [...(tour.ciblesRefusees ?? []), refus.cibleId];
  tour.redecisions = (tour.redecisions ?? 0) + 1;
  if (tour.redecisions > REDECISIONS_DU_TOUR_MAX) return advanceTurn(get, set);
  if (isVehicle(enemy)) return conduireLeVehicule(get, set, enemy);
  deciderLeTour(get, set, enemy);
}

/** La suite d'un déplacement de l'IA : la frappe s'il arrive au contact, la frappe encore jouable
 *  (`frappeDArmeJouable`, l'attaque gratuite comprise après une Course) ; sinon « poursuivre ». LDB 15 l.41 ; LDB 21 l.33 */
function armerLaFrappeOuPoursuivre(get: Get, set: SetFn, enemy: Combatant, mv: Extract<GesteDeSuite, { kind: 'deplacer' }>, apresDeplacement: readonly string[] | undefined): void {
  const tgt = mv.thenTargetId === undefined ? undefined : inBattleId(get().battle!, mv.thenTargetId);
  // LDB 40 l.71
  if (!tgt || !frappeDArmeJouable(get().battle!, enemy, get().catalogue) || refusPriereImposee(enemy) || distanceDeContact(get().scene, enemy, tgt, get().catalogue) > meleeReachTiles(enemy.weapons, echelleDe(get().scene))) {
    armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, 0, apresDeplacement);
    return;
  }
  armerLaSuite(get, set, enemy, { kind: 'frappe', cibleId: tgt.id }, TEMPO.preAttack, apresDeplacement);
}

/** Applique le Round de Focalisation jeté `step` : son DR (`drDuJetDeFocalisation`), cumulé à la réserve du lanceur
 *  (`progresDeFocalisation`), la malepierre et le composant consumés, celui-ci porté par la réserve (ceux d'un Rituel, payés à son début),
 *  ce que coûte le dé (`suitesDuTest`), et l'Action du lanceur (`payerLesActions`). Le Round d'une Activité
 *  cumule au Rituel du lanceur (`Combatant.ritual`), sans composant lié (#879). LDB 46 l.92, l.110-116, l.131-143, l.176 ; LDB 49 l.5 ; LDB 12 l.174 ;
 *  CRB 076 l.113 ; VDM 10 l.139, l.145-149, l.157-165, VDM 13 l.13 ; MDG 11 l.15 ; LDB 17 l.68 */
export function appliquerLaFocalisation(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const caster = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const spell = auDomaineDuLancement(caster, sortDeLaFocalisation(step, caster, cat), cat);
  const ni = garanti(step.extendedDrTarget, step.id, 'NI du Sort focalisé');
  const atSea = seaMagicContext(get()).atSea;
  const { roll, success, sl } = step.result;
  const { dr, malepierreConsumed } = drDuJetDeFocalisation(caster, spell, { success, sl }, atSea, magieDuLieu(get(), caster), cat);
  const { isCritical, isFumble } = critiqueDeLaFocalisation(get(), step, cat);
  const res: FocusResult = { dr, success, isCritical, isFumble, roll, target: step.result.target, sl };
  const { total, echoue } = progresDeFocalisation(spell, res, caster, ni, cat);
  const avant = caster.focus;
  const contrecoups = contrecoupsDuSort(caster, spell, 'focalisation', cat);
  const testee = focalisationTestee(caster, spell, cat)?.spec;
  const canal = canauxOuverts(caster, spell, cat).find((v) => v === testee);
  const lignes: EntreeDuJournal[] = [entreeDeFocalisation(caster, spell, res, cat)];
  const composant = step.meta?.rituel ? !!spell.ritual?.composants?.length // VDM 12 l.27
    : (avant?.spell === spell.id && !!avant.composant) || useSpellComponent(caster, spell.id, lignes, cat, get()); // LDB 46 l.112-116
  const reserve = isCritical ? focusCriticalDR(caster, total, ni, cat) : total;
  // LDB 46 l.133, l.139
  caster.focus = echoue && !total ? undefined : { spell: spell.id, ...domaineDe(spell), ...(canal === undefined ? {} : { canal }), dr: reserve, ...(composant ? { composant } : {}), ...(reserve >= ni ? { roundsLeft: roundsDeReserveAboutie(cat) } : {}), ...(!get().battle && roundsDeReserveAboutie(cat) === undefined ? { tenue: true } : {}) };
  const malepierreItem = malepierreConsumed ? malepierreItemOf(caster) : undefined;
  consumeMalepierre(caster, malepierreConsumed, cat);
  if (malepierreItem && !maitriseLaMalepierre(caster, get().catalogue)) runConsumable(get, set, caster, malepierreItem);
  const perte = isFumble ? perteDeFocalisation(cat) : undefined;
  let propre = isFumble && !perte ? tableDeMaladresseDeFocalisation(cat) : null;
  if (isCritical && focalisationCritiqueImparfaite(cat)) {
    const seaMajeure = domainSeaFocusCritMiscastMajeure(auVentDuLieu(caster, spell, magieDuLieu(get(), caster), cat), atSea, cat);
    const par = sourceDeLaCapacite(caster, 'focusNoMiscastOnDouble', cat);
    if (par) propre = seaMajeure ? 'mineure' : null; // MDG 11 l.15
    else propre = seaMajeure ? 'majeure' : 'mineure';
    if (!propre && par && !doublesImparfaits(caster, cat)) lignes.push(entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par }));
  }
  lignes.push({ sorte: 'etendu', test: 'focalisation', porteur: nomDe(caster), objet: dataLabel(spell.label), cumul: reserve, cible: ni });
  // LDB 46 l.143 ; VDM 10 l.149 ; CRB 070 l.63
  if (perte) lignes.push(...perdreDeLaFocalisation(get, set, caster, spell, perte.de, composant));
  const suites = suitesDuTest(get, caster, testAuLieu('focalisation'), contrecoups, { propre, roll, reussi: success, composant: composant || !!perte });
  jouerLesOpsDuDe(get, set, caster, suites.ops);
  const regime = { ...regimeDuSort(caster, contrecoups, spell, composant, cat), dr };
  for (const { severite, zone, sansRemede } of suites.tirages) lignes.push(...applyMiscast(get, set, caster, severite, { ...regime, ...sujetsDuTirage(get, set, caster, zone), sansRemede }));
  if (!success) lignes.push(...subirLEnergieEtrangere(get, set, caster, [spell.domain?.id, ...energiesManiees(caster, cat)], suites.tirages.length ? spell.domain?.id : undefined));
  const enCombat = get().battle;
  if (enCombat) set({ battle: tenirLaReserve(enCombat, 'focalisation') }); // VDM 10 l.139 ; CRB 070 l.59
  noterLaMagieDuTour(get, set, caster);
  return [...lignes, ...payerLesActions(get, set, [caster.id, ...participantsDuJet(step)], step.meta?.source)];
}

/** Clôt le tour d'une coque IA (readability : mêmes tenues que le tour ennemi). Ne progresse PAS si la bordée a
 *  conclu le combat (reddition/naufrage — `checkBattleOver` l'a déjà fermé). */
function endShipTurn(get: Get, set: SetFn, ship: Combatant, delay?: number): void {
  armerLaSuite(get, set, ship, { kind: 'poursuivre' }, delay ?? beatHold(get, 'enemyAdvance'));
}

/** `moi` largue sa bombe là où il est passé, si le souffle y prend un adversaire et personne d'autre ; rend `true` si le geste
 *  est parti. DPG 27 l.115 */
function larguerPourLIA(get: Get, set: SetFn, moi: Combatant): boolean {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || battle.acted || !canTakeAction(moi, cat)) return false;
  for (const w of bombesALarguer(get, moi)) {
    const servie = w.uid === undefined ? undefined : posteDeLaBataille(w.uid, battle.combatants);
    const largage = servie && meilleurLargage(get, moi, w, casesDeLargage(scene, battle, servie.porteur, cat));
    if (!largage) continue;
    jouerSousLePiloteIA(get, moi, (a) => {
      if (moi.mannedPoste !== servie.poste || get().battle?.selectedAttack !== 'poste') a.armerLAttaque(moi.mannedPoste === servie.poste ? 'poste' : `poste:${w.uid}`);
      commitPlacedZone(get, set, largage.pt);
    });
    if (!get().battle?.acted && !combatAdvanceBlocked(get())) continue;
    armerLaSuite(get, set, moi, { kind: 'poursuivre' }, beatHold(get, 'postAttack'));
    return true;
  }
  return false;
}

/** Le tour d'une coque que mène l'IA (`menerLaCoque`). */
function runShipAI(get: Get, set: SetFn, ship: Combatant): void {
  const arret = menerLaCoque(get, set, ship, ship);
  if (arret !== 'fenetre') endShipTurn(get, set, ship, arret === 'bordee' ? TEMPO.aimTelegraph : undefined);
}

/** Le tour d'un véhicule : celui de la coque (`runShipAI`), rien pour un autre. */
const conduireLeVehicule = (get: Get, set: SetFn, vehicule: Combatant): void =>
  (estNavire(vehicule, get().catalogue) ? runShipAI(get, set, vehicule) : endShipTurn(get, set, vehicule));

export function runEnemyAI(get: Get, set: SetFn, enemyId: string) {
  const s = get();
  const { battle, scene } = s;
  if (!detientLAutoriteDuJeu(s) || !battle || !scene || battle.over) return;
  if (!tientLeTour(battle, enemyId)) return;
  const enemy = inBattleId(battle, enemyId);
  if (!enemy || isOutOfAction(enemy, get().catalogue)) return advanceTurn(get, set);
  // Re-test du prédicat de contrôle À L'ENTRÉE : `maybeRunEnemyTurn` l'a évalué AVANT de
  // différer par `programmer`, et `affecterLeSiegeMJ` (`reseau.ts`) n'attend aucune fenêtre de combat —
  // un siège MJ pris entre la planification et le tir rend cet acteur conduit à la MAIN. On rend la main
  // sans jouer : le MJ le pilote via l'UI (`controlsCombatant`), l'IA n'a plus à décider pour lui.
  if (!aiDriven(get(), enemy)) return;
  // DÉCISION DU TOUR (#1852, #3058) — un tour se décide UNE fois, et seulement quand c'est celui de son porteur :
  //  - un beat armé avant que le tour ne tourne tirerait un tour HORS de son rang (ordre d'initiative) ;
  //  - une fenêtre ouverte tient la main (`combatAdvanceBlocked`) : l'IA n'a rien à décider par-dessus ;
  //  - un second appel pour le MÊME « round:turn:id » est un DOUBLON : le tour décidé se poursuit par SA suite.
  // Le refus est SILENCIEUX : c'est un appel qui arrive trop tard (ou deux fois).
  if (combatAdvanceBlocked(s)) return;
  const tour = tourEnCoursDe(battle, enemyId);
  if (tour?.decide || estPilotee(tour?.suite?.geste)) return;
  if (tour) tour.decide = true;
  else battle.tourEnCours = { cle: cleDeTour(battle, enemyId), decide: true, armements: 0 };
  // Couche MER (navire-unité) : une coque IA agit en UNITÉ via des Tests d'équipage (manœuvre/bordée), pas comme
  // une créature (ni psychologie, ni marche de fantassin). Branche DÉDIÉE — `chooseEnemyAction` n'a aucun candidat naval.
  if (isVehicle(enemy)) return conduireLeVehicule(get, set, enemy);
  if (estLaPersonneDuScenario(battle, enemy)) {
    promenerLaPersonne(get, set, enemy);
    return combatAdvanceBlocked(get()) || get().battle?.over ? undefined : endShipTurn(get, set, enemy);
  }
  if (tientSaLigne(battle, enemy.id, s.catalogue)) { // MSRC 43 l.68
    get().ecrireAuJournal({ sorte: 'grappin', fait: { genre: 'tient', nom: nomDe(enemy) } });
    return advanceTurn(get, set);
  }
  const heroes = battle.combatants.filter((c) => seCombattent(campOf(enemy), campOf(c)) && !isOutOfAction(c, get().catalogue));
  if (heroes.length === 0) {
    if (checkBattleOver(get, set)) return;
    if (!ciblesDeStructureIA(get().battle!, enemy, get().catalogue).length && !battle.combatants.some((c) => armeDuCoupDeGrace(get, enemy, c))) return advanceTurn(get, set); // LDB 18 l.36
  }
  // Son véhicule brûle ou coule : il le secourt, par le geste du joueur. MDG 68 l.24, MDG 70 l.21-25
  const secours = secoursVoulu(get, enemy);
  if (secours) {
    const avant = etatDuGeste(get, enemy);
    jouerSousLePiloteIA(get, enemy, (a) => a.seRemettre(secours.marin, secours.etat, secours.coque));
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  // Sa pièce va éclater : il la désamorce, par le geste du joueur. DPG 30 l.167
  if (pieceADesamorcer(enemy, get().battle!, undefined, get().catalogue)) {
    const avant = etatDuGeste(get, enemy);
    jouerSousLePiloteIA(get, enemy, (a) => a.desarmerLaPiece());
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  // Son véhicule endommagé ne va pas plus vite que le pas (`maison`). EDOC 044 l.99
  const arret = arretVoulu(get, enemy);
  if (arret) {
    const avant = etatDuGeste(get, enemy);
    jouerSousLePiloteIA(get, enemy, (a) => a.manoeuvrerSurSoi(arret));
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  // Il mène son engin vers l'adversaire : le tracé montré, puis engagé. EW 18 l.31-35
  const marche = marcheVoulue(get, enemy, heroes);
  if (marche) {
    const avant = etatDuGeste(get, enemy);
    for (let clic = 0; clic < 2; clic++) jouerSousLePiloteIA(get, enemy, (a) => a.manoeuvrerSurSoi(marche.id, marche.trace));
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  const vol = isMerScene(scene) ? undefined : appareilAuxCommandes(battle, enemy, get().catalogue);
  if (vol) {
    menerLaCoque(get, set, vol.coque, enemy);
    if (checkBattleOver(get, set) || combatAdvanceBlocked(get()) || !tientLeTour(get().battle!, enemyId)) return;
  }
  // Combat monté (LDB 14 l.173-185) : un PNJ à pied, non Engagé, au Mouvement encore entier, adjacent à une monture
  // libre de son camp, l'enfourche par le geste du joueur (`monterEnSelle`), qui consomme son Mouvement. Le groupe
  // choisit sa monture hors combat (#4804).
  if (!enemy.mountId && get().battle!.movementUsed === 0 && !isEngaged(enemy, battle.combatants, s.catalogue) && canTakeAction(enemy, get().catalogue) && !choisitSaMontureHorsCombat(get(), enemy)) {
    const freeMount = mountableNear(get(), battle, scene, enemy, s.catalogue);
    if (freeMount && !isActionLocked(freeMount, get().catalogue)) jouerSousLePiloteIA(get, enemy, (a) => a.monterEnSelle(freeMount.id));
  }
  prendreUnePlaceUtile(get, enemy);
  if (combatAdvanceBlocked(get())) return;
  if (isOutOfAction(inBattleId(get().battle!, enemy.id) ?? enemy, get().catalogue)) return advanceTurn(get, set);
  prendreSaPosture(get, inBattleId(get().battle!, enemy.id) ?? enemy, heroes);
  const servie = enemy.mannedPoste && assiege(battle, enemy) ? posteDeLaBataille(enemy.mannedPoste.item.uid, battle.combatants) : undefined;
  if (servie?.poste.item.kind === 'melee' && servie.porteur.pos && machineSansEmploi(battle, scene, servie.porteur.pos, heroes, get().catalogue)) jouerSousLePiloteIA(get, enemy, (a) => a.quitterLePoste());
  const moi = inBattleId(get().battle!, enemy.id) ?? enemy;
  if (larguerPourLIA(get, set, moi)) return;
  tenirUnePiecePrete(get, set, moi, heroes);
  if (combatAdvanceBlocked(get())) return;
  // Sélection de loadout (avant de bâtir l'entrée IA) : dégaine l'arme à distance hors de portée de mêlée,
  // l'arme de mêlée au contact — pour que `buildAiInput` voie le bon `weapons` (le tireur tire sa fronde).
  const panoplie = panoplieDeLIA(get, moi, get().battle!);
  if (panoplie) jouerSousLePiloteIA(get, moi, (a) => a.prendreLaPanoplie(moi.id, panoplie));
  deciderLeTour(get, set, moi);
}
