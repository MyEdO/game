/** Porter un coup et rendre la main à qui l'a demandé. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import type { CoupRetenu, SortDuCoup } from '../pendings/gels';
import { MAIN_RENDUE, type SignalDeSuite } from '../effets/marche';
import { reprendreLeClic } from './etapes';
import {
  type CoupAPorter,
  armeDuCoupInstantane,
  confierLaSuiteDeLEtape,
  fermerLaSerieSubie,
  jouerAvantLeCoup,
  openAttackCascade,
  poserLEtapeDAttaque,
  testerLaMain,
} from './attaque';
import { reglerLAttaque } from './attaqueEnCours';
import { etapeDAttaqueCourante } from '../etapeDAttaque';
import { garanti } from '../../lib/garanti';
import { inBattleId, porteurParId } from '../monde/combatants';
import { jouerLeTirRapide, runPreemptShots } from './tirsPreventifs';
import { isOutOfAction } from '../../engine/conditions';
import { coupGratuit, dualStrikeTargets, refusDuJetNul, resolveAttack, victimeDuCoup } from './resolution';
import { applyTalentFreeAttack, frapperDeLaSecondeParLaMachine, runCleaveChain } from './suiteDuCoup';
import { jouerLApresCoup, tirerDeLaVolee } from './apresLeCoup';
import { apresLeTemps, voleeEntamee } from './coup';
import { confierLaSuite } from '../effets/suites';
import { evDuGeste, journaliser } from '../combatLog';
import { desarmer, saisirEnLAir } from './desarmement';
import { laisserTomberLImpact, porterLImpact } from './impacts';
import { reprendreLaChargeDeChoc } from './chargeDeChoc';
import { aiDriven, controlsCombatant } from '../netOwnership';
import { renoncerAuLancement } from './lancement';
import { dirigerVers, dissiperLeVortex, lancerVers } from './vortex';
import type { CascadeStep } from '../pendings/cascade';
import type { Cloture, Suite } from '../pendings/cloture';
import { sourceAuxFaces, surfaceOf } from '../rollSeam';
import { coupEnCours, maybeOpenDefense, ouvrirLaRelanceDuCoup, refuserLeCoup } from './defense';
import { t as tr } from '../../i18n';
import { applyIncomingMeleeAdvantage, refusDuDetourne, surprendreParLInvisible } from './arme';
import { deDuJeteur } from '../testSansFenetre';
import { applyAttackResult } from './toucheDuCoup';
import type { EnchainementDuCoup, SuiteDeCoup } from '../pendings/coup';
import { rendreLAction } from '../endTurnGuard';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { refuserGeste } from '../refusVisible';
import { feinteDeLIA } from '../combatManeuvers';
import { nomDe } from '../../engine/nom';
import { spawnEnemy } from '../monde/spawn';
import { type Applique, entreeEnPresence } from '../../engine/faits';
import { membreDuBord } from '../shipCrew';
import { entreeEnRencontre } from '../../engine/persistence';
import type { Jeu } from '../etat';
import { gardeParFM, testAvantLHostilite, unTourDeMoins } from '../../engine/ops/contexte';
import { etapeDeProtection } from './protection';
import { attackHandGate } from '../../engine/combat';
import { sansChoix } from '../infraction';


/** Rend à son cours le coup que le Test de `acteur` retenait : `passe`, il part ; sinon l'acteur y renonce, et ce qui
 *  suivait se poursuit ; rend la suspension de ce qu'il joue. LDB 41 l.142 ; AA 07 l.117 */
function rendreLeCoup(get: Get, set: SetFn, acteur: Combatant, coup: CoupRetenu, passe: boolean): SignalDeSuite {
  switch (coup.mode) {
    case 'declaration': {
      const { pa, title, icon, franchis } = coup;
      if (franchis) { if (passe) reprendreLeClic(get, acteur.id, () => void openAttackCascade(get, set, pa, title, icon, franchis)); }
      else if (passe) reprendreLeClic(get, acteur.id, () => poserLEtapeDAttaque(get, set, pa, title, icon));
      return undefined;
    }
    case 'deuxArmes': {
      reglerLAttaque(get, set, passe ? { secondeMainEprouvee: true } : { dualMode: false });
      // Une attaque qu'aucun humain ne tient a déjà joué son jet, d'office, à l'arrivée du curseur (`jouerLeJetDOffice`).
      if (passe) reprendreLeClic(get, acteur.id, () => { const etape = etapeDAttaqueCourante(get()); if (etape) get().jetLancer('cascade', etape.id); });
      return undefined;
    }
    case 'serie': {
      const cible = garanti(porteurParId(get(), garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies').cibleId), acteur.id, 'cible de la série d’attaques subies');
      return passe ? attaqueDeLaSerie(get, set, acteur, cible, coup.franchis) : poursuivreLaSerie(get, set);
    }
    case 'tirRapide': {
      const cible = inBattleId(garanti(get().battle, acteur.id, 'combat du Tir rapide'), coup.cibleId);
      return (passe && cible ? jouerLeTirRapide(get, set, acteur, cible, coup.faits, coup.franchis) : runPreemptShots(get, set, coup.faits)) ? MAIN_RENDUE : undefined;
    }
    case 'secondeFrappe': {
      const off = acteur.weapons.find((w) => w.uid === coup.offWeaponUid);
      const cibles = passe && off && !isOutOfAction(acteur, get().catalogue) ? dualStrikeTargets(get, acteur, off) : [];
      return (off && cibles.length ? frapperDeLaSecondeParLaMachine(get, set, acteur, off, cibles, coup.jet, coup.premiere) : jouerLApresCoup(get, set, coup.premiere)) ? MAIN_RENDUE : undefined;
    }
    case 'volee': {
      const cible = inBattleId(garanti(get().battle, acteur.id, 'combat de la volée'), coup.cibleId);
      return (passe && cible ? tirerDeLaVolee(get, set, acteur, cible, coup.queue) : jouerLApresCoup(get, set, voleeEntamee(coup.queue, coup.cibleId))) ? MAIN_RENDUE : undefined;
    }
    case 'gratuite':
      return passe ? applyTalentFreeAttack(get, set, acteur, coup.op, coup.fa, coup) : undefined;
    case 'reaction':
      return jouerLApresCoup(get, set, passe ? coup.queue : apresLeTemps(coup.queue)) ? MAIN_RENDUE : undefined;
    case 'fuite':
      confierLaSuite(set, [{ verbe: 'jouerLaFuite', moverId: coup.fuyardId, foeId: acteur.id, issue: passe ? 'frapper' : 'laisser' }]);
      return undefined;
    case 'saisie': {
      const porteur = garanti(porteurParId(get(), coup.porteurId), coup.porteurId, 'désarmé');
      journaliser(get, set, passe ? saisirEnLAir(get, set, acteur, porteur, coup.arme) : desarmer(get, set, acteur, porteur, coup.arme, 'chute'), 'etat', { actorId: acteur.id });
      return undefined;
    }
    case 'impact':
      return passe ? porterLImpact(get, set, coup.zoneId, coup.point) : laisserTomberLImpact(get, set, coup.zoneId);
    case 'renversement':
      reprendreLaChargeDeChoc(get, set, acteur, coup.charge, passe);
      return undefined;
    case 'incantation': {
      const { pose } = coup;
      if (passe) reprendreLeClic(get, acteur.id, () => (pose ? get().cliquerLaCaseDuCombat(pose) : get().jetValider('cascade')));
      else if (!pose || aiDriven(get(), acteur)) renoncerAuLancement(get, set);
      return undefined;
    }
    case 'vortex':
      journaliser(get, set, passe ? lancerVers(get, set, coup.zoneId, coup.cap) : dissiperLeVortex(get, set, coup.zoneId), 'sort', { actorId: acteur.id });
      return undefined;
    case 'vortexDirige':
      if (passe) journaliser(get, set, dirigerVers(get, set, coup.zoneId, coup.choix), 'sort', { actorId: acteur.id });
      return undefined;
  }
}

/** Dénoue l'étape `step`, qui retenait un coup d'`acteur` : le coup part ou se perd (`rendreLeCoup`), et la suite confiée à
 *  l'étape passe à ce qu'il ouvre ; sinon elle se joue au commit de l'étape. LDB 41 l.76, l.142 ; AA 07 l.117 */
export function denouerLeCoupRetenu(get: Get, set: SetFn, step: CascadeStep, acteur: Combatant, passe: boolean): { suite?: Suite } {
  const signal = rendreLeCoup(get, set, acteur, garanti(step.meta?.coupRetenu, step.id, 'coup retenu'), passe);
  return confierLaSuiteDeLEtape(set, step, signal);
}

/** Le coup `coup` d'`acteur` que la porte ne laisse pas partir : il attend son choix ou son Test, ou ce qui le suivait se
 *  poursuit sans lui (`rendreLeCoup`). LDB 40 l.25-31 ; LDB 41 l.76 */
export function coupNonParti(get: Get, set: SetFn, acteur: Combatant, coup: CoupRetenu, sort: SortDuCoup): SignalDeSuite {
  return sort === 'attend' ? MAIN_RENDUE : rendreLeCoup(get, set, acteur, coup, false);
}

/**
 * LA COUTURE D'UN COUP HORS DU GESTE D'ATTAQUE (#1474) : l'attaquant qu'un siège tient le jette dans sa fenêtre d'attaque
 * (`AttaqueDue.suite`) ; sinon il tombe ici, le défenseur tenu l'oppose dans la sienne (`maybeOpenDefense`), le lanceur qui
 * peut le faire relancer le voit (`ouvrirLaRelanceDuCoup`), puis il s'applique, au besoin à celui que le sort désigne (`victimeDuCoup`). Rend `MAIN_RENDUE` quand une fenêtre ou le coup tient
 * la main, `null` quand aucun jet n'est possible (`resolveAttack`) : l'appelant poursuit alors sans lui.
 */
export function porterLeCoup(get: Get, set: SetFn, coup: CoupAPorter): SignalDeSuite | null {
  const { attaquant, cible, arme, suite, fromCharge, sansOpposition, feinte, tirImmobile, resolu } = coup;
  if (!resolu && surfaceOf(get, attaquant.id)) {
    if (coupEnCours(get())) refuserLeCoup(attaquant, cible);
    else {
      poserLEtapeDAttaque(get, set, {
        attackerId: attaquant.id, targetId: cible.id, location: null, result: null, weapon: arme, suite,
        ...(fromCharge ? { fromCharge } : {}), ...(sansOpposition ? { sansOpposition } : {}), ...(tirImmobile ? { tirImmobile } : {}),
      }, tr('jet.attaque'), 'action/attaquer');
    }
    return MAIN_RENDUE;
  }
  if (!resolu) {
    surprendreParLInvisible(get, attaquant, cible);
    applyIncomingMeleeAdvantage(get, attaquant, cible, arme); // LDB 16 l.125
  }
  const r = resolu ?? resolveAttack(get, attaquant, cible, arme, deDuJeteur(get, attaquant.id), undefined, fromCharge, undefined, tirImmobile, undefined, undefined, feinte, sansOpposition, coupGratuit(suite));
  if (!r) return null;
  if (!sansOpposition && maybeOpenDefense(get, set, attaquant, cible, arme, r, suite, feinte, tirImmobile)) return MAIN_RENDUE;
  if (ouvrirLaRelanceDuCoup(get, set, attaquant, cible, r, suite, tirImmobile)) return MAIN_RENDUE;
  const coupPorte = victimeDuCoup(get, set, attaquant, cible, arme, { attackerId: attaquant.id, targetId: cible.id, location: null, result: r.res, weapon: arme, defenseEnv: r.defenseEnv, passe: suite.passe, suite, ...(tirImmobile ? { tirImmobile } : {}) });
  if (!coupPorte) return MAIN_RENDUE;
  return applyAttackResult(get, set, attaquant, cible, arme, coupPorte.lance, { suite, victime: coupPorte.victime });
}

/** Ce qui suivait un coup porté à la fenêtre de son attaquant (`porterLeCoup`) dont aucun jet n'est possible : son
 *  enchaînement, puis la restitution de l'Action. */
export function poursuivreSansLeCoup(get: Get, set: SetFn, attaquant: Combatant, { enchainement, restitution }: SuiteDeCoup): SignalDeSuite {
  const suspendu = enchainement?.mode === 'apresCoup' ? jouerLApresCoup(get, set, enchainement.queue)
    : enchainement?.mode === 'chaine' ? runCleaveChain(get, set, attaquant, enchainement, restitution)
      : enchainement?.mode === 'tirRapide' ? runPreemptShots(get, set, enchainement.faits)
        : enchainement?.mode === 'subie' && poursuivreLaSerie(get, set) === MAIN_RENDUE;
  if (suspendu) return MAIN_RENDUE;
  const { battle } = get();
  if (restitution && battle) set({ battle: rendreLAction(battle, restitution.prevActed) });
  return undefined;
}

/** L'attaque instantanée de `attacker` sur `target`. */
export function doAttack(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, target: Combatant, enchainement?: EnchainementDuCoup): SignalDeSuite {
  const arme = armeDuCoupInstantane(get, attacker, target);
  const detourne = refusDuDetourne(get, attacker, target);
  if (detourne) {
    if (controlsCombatant(get(), attacker)) refuserGeste(get, set, detourne);
    return undefined;
  }
  // Coup PRINCIPAL : ses gratuites `onHit` (LDB 10 l.72) suivent la touche, comme celles du héros (`combatSlice.resoudreLeCoup`).
  const suite: SuiteDeCoup = { passe, gratuitesALaTouche: true, ...(enchainement ? { enchainement } : {}) };
  const feinte = arme.type === 'melee' ? feinteDeLIA(get().battle, attacker, target, get().catalogue) : undefined; // CRB 021 l.262
  // Tir ennemi : annoncé dans le journal de COMBAT (battle.log → fil + tiroir) DÈS la décision (#12d).
  if (arme.type === 'distance') {
    if (get().battle) journaliser(get, set, [], 'information', { extra: [evDuGeste('tir', { id: attacker.id, nom: nomDe(attacker) }, { verbe: 'joue', entite: { kind: 'action', id: 'attaque' }, cible: { id: target.id, nom: nomDe(target) } })] });
  }
  // Charge montée (LDB 14 l.183) : si l'attaquant a chargé ce tour, ses dégâts utilisent la Force + la
  // Taille de sa monture — PARITÉ avec le joueur (le proxy ne s'applique que s'il chevauche réellement).
  // L'enchaînement non déclaré est le balayage de la machine (`autoCleave`), joué par l'après-coup.
  const issue = porterLeCoup(get, set, { attaquant: attacker, cible: target, arme, suite, fromCharge: attacker.chargedThisTurn, feinte });
  if (issue === null && controlsCombatant(get(), attacker)) refuserGeste(get, set, refusDuJetNul(get, attacker, target, arme));
  return issue ?? undefined;
}

/** Commence la série `c`, ses individus nés aux faces tombées (`Cloture`). */
export function commencerLaSerieSubie(get: Get, set: SetFn, { cible, assaillant: idDeLAssaillant, op, restantes, apresSuite, faces }: Extract<Cloture, { verbe: 'commencerLaSerieSubie' }>): SignalDeSuite {
  const { des } = sourceAuxFaces(new Map(Object.entries(faces)));
  const assaillant = spawnEnemy({ statblock: op.assaillant.statblock }, idDeLAssaillant, undefined, des, undefined, get().catalogue);
  const sortieALEntree: Applique = [];
  const heros = 'heros' in cible ? garanti(porteurParId(get(), cible.heros), cible.heros, 'héros assailli') : undefined;
  const enJeu = 'poste' in cible ? membreDuBord(cible.poste, cible.id, des, get().catalogue) : entreeEnRencontre(garanti(heros, 'heros', 'héros assailli'), sortieALEntree, get().catalogue);
  const hote = 'poste' in cible ? { membre: { combattant: enJeu, poste: cible.poste } } : { avant: garanti(heros, 'heros', 'héros assailli') };
  set((s: Jeu) => ({
    ...('avant' in hote ? { party: s.party.map((h) => (h.id === enJeu.id ? enJeu : h)) } : {}),
    serieSubie: { assaillant, cibleId: enJeu.id, restantes, ...(apresSuite ? { apresSuite } : {}), ...hote },
  }));
  if (sortieALEntree.length) get().ecrireAuJournal(sortieALEntree);
  if ('membre' in hote) get().ecrireAuJournal(entreeEnPresence(enJeu, 'assailli', { libelle: nomDe(assaillant) }));
  return attaqueDeLaSerie(get, set, assaillant, enJeu);
}

/** Une attaque de la série d'attaques subies : `doAttack`, sa suite déclarée `subie`, une fois franchis le Test de Force
 *  Mentale de la Bénédiction de Protection de la cible et le Test de main de l'assaillant ; `franchis`, ceux qui le sont
 *  déjà. Un coup refusé ou renoncé est achevé et décompté par `poursuivreLaSerie`.
 *  LDB 41 l.142 ; AA 07 l.117 ; MDG 15 l.145, l.149 */
function attaqueDeLaSerie(get: Get, set: SetFn, assaillant: Combatant, cible: Combatant, franchis: readonly ('protection' | 'main')[] = []): SignalDeSuite {
  if (!franchis.includes('protection') && (gardeParFM(assaillant, cible, get().catalogue) || testAvantLHostilite(assaillant, cible))) {
    const coup: CoupRetenu = { mode: 'serie', franchis: ['protection'] };
    jouerAvantLeCoup(get, set, coup, () => etapeDeProtection(get, assaillant, cible, { coupRetenu: coup }));
    return MAIN_RENDUE;
  }
  const main = franchis.includes('main') ? null : attackHandGate(assaillant, armeDuCoupInstantane(get, assaillant, cible).uid);
  if (main) {
    testerLaMain(get, set, assaillant, main, { mode: 'serie', franchis: ['protection', 'main'] });
    return MAIN_RENDUE;
  }
  if (doAttack(get, set, sansChoix('attaqueSubie'), assaillant, cible, { mode: 'subie' }) === MAIN_RENDUE) return MAIN_RENDUE;
  return get().serieSubie ? poursuivreLaSerie(get, set) : undefined;
}

/** Le temps `suite` d'un coup de la série d'attaques subies (`enchainement: 'subie'`). `restantes` compte les attaques
 *  NON ACHEVÉES, le coup qui s'achève compris : il se décompte ICI, seule écriture. Tant que le Destin du héros est
 *  ouvert (`pendingFateSave`), le coup n'est pas achevé : la série attend. La dernière attaque achevée ou la cible hors
 *  d'action, la série se ferme (`fermerLaSerieSubie`) ; sinon l'assaillant qui perd son Action (`loseNextAction`) la
 *  voit décomptée sans être jouée (LDB 14 l.28), et l'attaque suivante part par `attaqueDeLaSerie`. Rend un
 *  `SignalDeSuite` : `MAIN_RENDUE` quand une fenêtre ou le Destin tient la main, `undefined` quand sa cible en est sortie.
 *  MDG 15 l.145, l.149 */
export function poursuivreLaSerie(get: Get, set: SetFn): SignalDeSuite {
  if (get().pendingFateSave) return MAIN_RENDUE;
  const serie = garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies');
  const restantes = serie.restantes - 1;
  const cible = garanti(porteurParId(get(), serie.cibleId), serie.cibleId, 'cible de la série d’attaques subies');
  if (restantes <= 0 || isOutOfAction(cible, get().catalogue)) return fermerLaSerieSubie(get, set);
  const { assaillant } = serie;
  if (assaillant.loseNextAction && assaillant.loseNextAction.ceRound !== 'seule') {
    set({ serieSubie: { ...serie, restantes, assaillant: { ...assaillant, loseNextAction: unTourDeMoins(assaillant.loseNextAction) } } });
    return poursuivreLaSerie(get, set);
  }
  set({ serieSubie: { ...serie, restantes } });
  return attaqueDeLaSerie(get, set, assaillant, cible);
}
