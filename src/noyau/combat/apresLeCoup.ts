/** Ce qui suit un coup : la défense visée, la volée, la manœuvre. */

import type { Get, Set as SetFn } from '../flowTypes';
import { APRES_COUP, type QueueDuCoup } from '../pendings/suiteDuCoup';
import { porteurParId } from '../monde/combatants';
import { journaliser } from '../combatLog';
import { type EntreeDuJournal, entreeDeConsequencePerdue } from '../../engine/journal';
import { dataLabel } from '../../data/schemas/dataLabel';
import { confierALaFenetre } from './effetsDuCoup';
import { atteintsDuCoup, estLeCoupDe, instantaneAvantLeCoup } from './critique';
import { auteurDeLaCause } from '../../engine/fortune';
import { toucheSauvee } from './hitModifiers';
import { emitCombatEvent } from '../combatEvents';
import { apresLeTemps, issueDeLaDefense, poserLeRecul, proposerLEcart, riposteDeclaree, voleeEntamee } from './coup';
import { maladresseDeLAttaquant, maladresseDuDefenseur } from './passive';
import type { CoupRetenu } from '../pendings/gels';
import { applyShieldReaction, frappeEnRetourDue, frappePassiveChoisie, reactionDuDefenseurAuBouclier } from './oups';
import { agressionDe, enfreint, franchirLaPorte, sansChoix } from '../infraction';
import { coupNonParti, porterLeCoup } from './porterLeCoup';
import { MAIN_RENDUE } from '../effets/marche';
import { comptePorteursDeSuite, confierLaSuite } from '../effets/suites';
import { jouerLaSuiteDuCoup } from './suiteDuCoup';
import { reconcilierLOffre } from './attaque';
import { autreCoupEnCours, coupEnCours } from './defense';
import { armeDeLAutreMain } from './resolution';
import { offrirLaSecondeArme, porteUneGratuiteDeTouche, toucheOffreSesGratuites } from './gratuites';
import type { Combatant } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { dansUnEvenement } from './triggeredTest';
import { applyAttackResult, suitesDeLaDefense } from './toucheDuCoup';
import { appliquerLAvantage, avantageDuCoup, etatDAvantage } from './advantagePool';
import { entreeDeFait } from '../../engine/faits';
import { drainPendingLog, revealPurpose } from '../effets/journal';
import { EVT, bus } from '../bus';
import { checkBattleOver, cloreLaReprise } from './finDeCombat';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { qualiteACapacite } from '../../engine/qualities/dispatch';
import { pushChoice } from '../rollSeam';
import { pushDie } from '../etapesSansTest';
import { t as tr } from '../../i18n';
import { ciblesDeLaVolee } from './deplacement';
import { tenuParUnHumain } from '../sieges';
import { nomDe } from '../../engine/nom';
import type { SuiteDeCoup } from '../pendings/coup';
import { type AttackResult, type IncidentDuCoup, type SuiteDuMode } from '../../engine/modeDeCombat';
import { armeDeMainPrincipale } from '../../engine/combat';
import { toucheDuTestDeDefense } from '../../engine/toucheResolue';
import { bouclierPorte } from '../../engine/items/lots';
import { reculPerturbant } from '../combatPlacement';
import { jouerLeDesarmement } from './desarmement';
import { soufflerLeTir } from './murmuresDuTir';
import { subirLeCritiqueSec } from './critiquesDuCoup';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { effectiveWeapon } from '../../engine/weaponDamage';
import { ceQueLePorteurChange } from './arme';
import { contreSurDefenseGagnee } from '../../engine/combatFeatures/dispatch';


/**
 * L'APRÈS-COUP d'un coup appliqué (#1508 T3b-4) — ÉCRITURE UNIQUE, jouée par le coup lui-même et par
 * TOUTE reprise d'une fenêtre ouverte par un de ses temps (dé de casse d'arme, Maladresse du défenseur).
 * Les temps (`APRES_COUP`) se jouent dans l'ordre à partir de `q.depuis` ; un temps qui ouvre une fenêtre
 * lui confie la queue au temps SUIVANT (le curseur) et rend `true`. Le temps `suite` est le dernier : ce
 * qu'il ouvre (fenêtre de défense du maillon suivant) porte sa PROPRE reprise (`DefenseDue.suite`),
 * et sa suspension remonte de même.
 * Les combattants se lisent dans tout l'univers de jeu (`porteurParId`) : hors bataille (série d'attaques subies,
 * `serieSubie`), les Maladresses se jouent (LDB 14 l.13, l.19) et la réaction n'a pas lieu (#3892, P3).
 */
export function jouerLApresCoup(get: Get, set: SetFn, queue: QueueDuCoup): boolean {
  const s = get();
  const { elanAvantLaTouche, ...q } = queue;
  const attacker = porteurParId(s, q.attackerId);
  const target = porteurParId(s, q.targetId);
  if (!attacker || !target) {
    journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(q.weapon.label) }, 'cible')], 'information');
    return false;
  }
  // Le Destin d'un des deux camps tient encore le coup : l'après-coup attend son choix ; évité par sa cible, il est celui d'une touche manquée. LDB 17 l.32
  if (confierALaFenetre(get, set, (p) => estLeCoupDe(queue, p.heroId, auteurDeLaCause(p.cause)), { genre: 'apresCoup', queue })) return true;
  if (q.evitePar?.includes(target.id) && q.res.hit) q.res = { ...toucheSauvee(q.res), hit: false, cleave: undefined, sansPrise: 'destin', advantageTo: null };
  if (q.depuis === APRES_COUP[0] && q.weapon.type === 'melee' && q.res.hit && q.res.parryWeapon && q.res.defenderDetail?.success) {
    // CRB 021 l.522
    const lignes: EntreeDuJournal[] = [];
    emitCombatEvent('onToucheMalgreLaDefense', { get, set, battle: s.battle, self: target, audience: [target], sink: (e) => lignes.push(e), triggerCtx: { victim: attacker, elanEnJeu: !!elanAvantLaTouche } });
    journaliser(get, set, lignes, 'etat', { actorId: target.id });
  }
  for (let i = APRES_COUP.indexOf(q.depuis); i < APRES_COUP.length; i++) {
    const suivant = apresLeTemps({ ...q, depuis: APRES_COUP[i] });
    switch (APRES_COUP[i]) {
      case 'oupsAttaquant':
        if (maladresseDeLAttaquant(get, set, attacker, target, q.weapon, q.res, suivant)) return true;
        break;
      case 'oupsDefenseur':
        if (q.suite.enchainement?.mode === 'defenseVisee') return jouerLaDefenseVisee(get, set, attacker, q, q.suite.enchainement.queue);
        if (maladresseDuDefenseur(get, set, target, q.res, suivant)) return true;
        break;
      case 'murmures':
        if (soufflerLeTir(get, set, attacker, q, suivant)) return true;
        break;
      case 'reaction': {
        if (!s.battle) break;
        // LDB 40 l.25-31 ; LDB 41 l.76
        const coup: CoupRetenu = { mode: 'reaction', queue: { ...q, depuis: 'reaction' } };
        const passe = frappePassiveChoisie(get, attacker, target, q)
          ? franchirLaPorte(get, set, target, [agressionDe(attacker)], coup) : sansChoix('frappePassive');
        if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, target, coup, passe) === MAIN_RENDUE;
        if (riposteDeclaree(get(), attacker, target, q)) return jouerLaFrappePassive(get, set, passe, attacker, target, q, suivant, { genre: 'riposte' });
        switch (reactionDuDefenseurAuBouclier(get, set, attacker, target, q)) {
          case 'degats': return jouerLaFrappePassive(get, set, passe, attacker, target, q, suivant, { genre: 'reactionDeBouclier' });
          case MAIN_RENDUE:
            confierLaSuite(set, [{ verbe: 'apresCoup', queue: { ...q, depuis: 'reaction' } }]);
            return true;
        }
        if (proposerLEcart(get, set, attacker, target, q, suivant)) return true;
        if (q.res.suiteDuMode && SUITES_DU_MODE[q.res.suiteDuMode](get, set, attacker, target, q, suivant)) return true;
        break;
      }
      case 'volee': {
        const issue = jouerLaVolee(get, set, attacker, target, q);
        if (issue !== undefined) return issue;
        break;
      }
      case 'suite': {
        // Un dé du coup repris pendant qu'un autre coup tient la main : sa suite attend la fermeture. LDB 85 l.41-43
        if (autreCoupEnCours(get(), q)) {
          confierLaSuite(set, [{ verbe: 'apresCoup', queue: { ...q, depuis: 'suite' } }]);
          return true;
        }
        const avant = comptePorteursDeSuite(get());
        const suspendu = jouerLaSuiteDuCoup(get, set, attacker, target, q);
        reconcilierLOffre(get, set, attacker);
        if (suspendu) {
          // Les gratuites « à la touche » et la seconde arme suivent l'enchaînement qui tient la main, sauf derrière la 2ᵉ
          // frappe de la machine, qui les porte (`premiere`). LDB 10 l.72
          const { passe, gratuitesALaTouche, dualMain } = q.suite;
          if (get().battle && !dualMain && (gratuitesALaTouche || (toucheOffreSesGratuites(get, attacker, q.suite) && porteUneGratuiteDeTouche(get, attacker)))) {
            confierLaSuite(set, [{ verbe: 'apresCoup', queue: { ...q, suite: { passe, ...(gratuitesALaTouche ? { gratuitesALaTouche } : {}), enchainement: { mode: 'aucun' } }, depuis: 'suite' } }]);
          }
          return true;
        }
        if ((coupEnCours(get()) || comptePorteursDeSuite(get()) > avant) && q.suite.gratuitesALaTouche && armeDeLAutreMain(get, attacker, target, q.weapon.uid)) {
          confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
          return true;
        }
        break;
      }
      case 'secondeArme':
        if (!q.suite.gratuitesALaTouche || get().pendingCleave?.attackerId === attacker.id) break;
        if (offrirLaSecondeArme(get, set, attacker, target, q.weapon, (q.res.sauvegarde?.sauve ? toucheSauvee(q.res) : q.res).hit)) return true;
        break;
    }
  }
  return false;
}

/** La défense de la cible visée du tir `q`, porté sur un autre, `visee` son échange (`suiteSurLaVictime`) : ce que son Test
 *  produit, l'Avantage qu'elle lui vaut, puis les temps de défense de l'après-coup ; ceux du coup, à partir de `volee`, les
 *  suivent. LDB 14 l.19, l.114 ; CRB 036 l.72 ; CRB 021 l.616 ; AA 86 l.79 */
function jouerLaDefenseVisee(get: Get, set: SetFn, attacker: Combatant, q: QueueDuCoup, visee: QueueDuCoup): boolean {
  const { enchainement, ...deLaDefense } = visee.suite;
  const { enchainement: _range, ...suite } = q.suite;
  const reste: QueueDuCoup = { ...q, suite: { ...suite, ...(enchainement ? { enchainement } : {}) }, depuis: 'volee' };
  const queue: QueueDuCoup = { ...visee, suite: { ...deLaDefense, enchainement: { mode: 'apresCoup', queue: reste } } };
  const cible = garanti(porteurParId(get(), visee.targetId), visee.targetId, 'cible visée');
  const avant = comptePorteursDeSuite(get());
  dansUnEvenement(() => {
    const lignes: EntreeDuJournal[] = [];
    suitesDeLaDefense(get, set, attacker, cible, visee.weapon, visee.res, lignes);
    const elan = avantageDuCoup('apresCoup', visee.res, visee.weapon, attacker, cible, etatDAvantage(get().battle, attacker, cible), false, get().catalogue, frappeEnRetourDue(get(), attacker, cible, visee));
    if (elan.renversement) queue.res = { ...queue.res, renverse: true };
    const faits = elan.faits.filter((f) => f.cible === cible.id);
    appliquerLAvantage(get, faits, [cible]);
    if (elan.aGagne) cible.gainedAdvThisRound = true;
    lignes.push(...faits.map((f) => entreeDeFait(cible, f)), ...issueDeLaDefense(get, set, cible, visee.res));
    journaliser(get, set, lignes, 'critique', { actorId: attacker.id, targetId: cible.id, extra: drainPendingLog(get, set) });
  }, true);
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  if (comptePorteursDeSuite(get()) > avant) {
    confierLaSuite(set, [{ verbe: 'apresCoup', queue }]);
    return true;
  }
  return jouerLApresCoup(get, set, queue);
}

/**
 * LE TEMPS `volee` de l'après-coup : le tir d'une arme à volée ouvre le dé du nombre de ses projectiles, dont il est le
 * premier ; chacun des suivants est un coup entier, dont l'enchaînement rejoue ce temps. Le tireur tenu par un siège
 * humain désigne la cible de chacun quand il a le choix ; à défaut la principale, sinon la plus proche d'elle, celles que
 * son dieu protège (`enfreint`) après les autres. La machine n'en détourne aucun sur une cible protégée.
 * `undefined` quand il n'y a rien à jouer ; sinon, comme `jouerLApresCoup`. ADE II 21 l.285 ; LDB 40 l.25-31
 */
function jouerLaVolee(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup): boolean | undefined {
  const cat = get().catalogue;
  const volee = q.weapon.type === 'distance' && get().battle && !isOutOfAction(attacker, cat) ? qualiteACapacite(q.weapon, 'volee', cat)?.qualite.caps?.volee : undefined;
  if (!volee) return undefined;
  const reprise: QueueDuCoup = { ...q, depuis: 'volee' };
  if (!q.suite.volee) {
    pushDie(set, {
      id: `nombreDeLaVolee-${attacker.id}`, kind: 'nombreDeLaVolee', label: tr('step.nombreDeLaVolee'), icon: 'action/attaquer',
      spec: structuredClone(volee.count), actorId: attacker.id, meta: { differeLaSuite: true, volee: reprise },
    }, revealPurpose('sequence', false));
    return true;
  }
  if (q.suite.volee.restantes <= 0) return undefined;
  const cibles = ciblesDeLaVolee(get, attacker, target, volee.radiusM).filter((c) => !q.suite.volee!.epargnees?.includes(c.id));
  if (!cibles.length) return undefined;
  const permise = cibles.find((c) => !enfreint(attacker, atteintsDuCoup(get, attacker, c, q.weapon).map(agressionDe), get().gameTime, cat));
  if (!tenuParUnHumain(get(), attacker.id)) {
    const visee = permise ?? cibles.find((c) => c.id === target.id);
    return visee && tirerDeLaVolee(get, set, attacker, visee, reprise);
  }
  if (cibles.length === 1) return tirerDeLaVolee(get, set, attacker, cibles[0], reprise);
  pushChoice(set, (index) => ({
    id: `cibleDeLaVolee-${attacker.id}-${index}`, kind: 'cibleDeLaVolee', actorId: attacker.id, icon: 'action/attaquer',
    label: tr('step.cibleDeLaVolee', { restantes: q.suite.volee!.restantes }),
    options: cibles.map((c) => ({ key: c.id, label: nomDe(c) })),
    defaultChoice: (permise ?? cibles[0]).id,
    meta: { differeLaSuite: true, volee: reprise },
  }));
  return true;
}

/** Résout sur `cible` le projectile suivant de la volée `q`, à l'arme du tir, sauf s'il attend un choix ou un Test
 *  (`franchirLaPorte`) ; les autres le suivent. ADE II 21 l.285 ; LDB 40 l.29-31 */
export function tirerDeLaVolee(get: Get, set: SetFn, attacker: Combatant, cible: Combatant, q: QueueDuCoup): boolean {
  const coup: CoupRetenu = { mode: 'volee', cibleId: cible.id, queue: q };
  const passe = franchirLaPorte(get, set, attacker, atteintsDuCoup(get, attacker, cible, q.weapon).map(agressionDe), coup, { enchaine: true });
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, attacker, coup, passe) === MAIN_RENDUE;
  const suivants = voleeEntamee(q);
  const suite: SuiteDeCoup = { passe, volee: { restantes: 0 }, enchainement: { mode: 'apresCoup', queue: suivants } };
  const issue = porterLeCoup(get, set, { attaquant: attacker, cible, arme: q.weapon, suite, tirImmobile: q.suite.tirImmobile });
  return issue === null ? jouerLApresCoup(get, set, suivants) : issue === MAIN_RENDUE;
}

/** Ce que joue l'après-coup pour la conséquence que le mode de touche a déclarée (`AttackResult.suiteDuMode`) : `true`
 *  quand une étape attend, à qui la suite `suivant` est confiée. CRB 021 l.592 ; CRB 021 l.191, l.195 ; CRB 021 l.63 ;
 *  LDB 62 l.270-272 */
const SUITES_DU_MODE: Readonly<Record<SuiteDuMode, (get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup) => boolean>> = {
  repousseAuBouclier: (get, set, attacker, target, _q, suivant) => {
    if (applyShieldReaction(get, set, attacker, target, 'repousser', bouclierPorte(attacker, get().catalogue), true) !== MAIN_RENDUE) return false;
    confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
    return true;
  },
  repoussePerturbante: (get, set, attacker, target, q, suivant) => {
    const recul = reculPerturbant(get(), attacker, target, Math.max(0, q.res.netSL), get().catalogue);
    if (!recul?.pushed) return false;
    const { attend } = poserLeRecul(get, set, target, recul, 'repousse');
    checkBattleOver(get, set);
    if (!attend) return false;
    confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
    return true;
  },
  desarmement: jouerLeDesarmement,
  battement: (get, set, attacker, target) => {
    const lignes: EntreeDuJournal[] = [];
    emitCombatEvent('onBattement', { get, set, battle: get().battle, self: attacker, audience: [attacker], sink: (e) => lignes.push(e), triggerCtx: { victim: target } });
    journaliser(get, set, lignes, 'etat', { actorId: attacker.id });
    return false;
  },
  coupBas: infligerLeCoupBas,
};

/** Le coup bas de `attacker` : `target` subit au corps la Blessure critique du mode (`subirLeCritiqueSec`). CRB 021 l.191 */
function infligerLeCoupBas(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  if (target.dead) return false;
  const log: EntreeDuJournal[] = [];
  const suspendu = subirLeCritiqueSec(get, set, target, 'corps', 'imposee', 0, { attackerId: attacker.id, weapon: q.weapon.label, weaponObj: q.weapon }, log, attacker, instantaneAvantLeCoup(target), 'coupBas');
  if (!suspendu) return (cloreLaReprise(get, set, target, log, attacker.id), false);
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** LA FRAPPE PASSIVE d'un défenseur, portée par son Test de défense gagné — appliquée comme toute touche
 *  (`applyAttackResult`), puis rend la main à l'après-coup du coup qui l'a provoquée (`suivant`). Rend
 *  `true` quand une fenêtre tient la main. LDB 10 l.1033 ; LDB 85 l.71 ; LDB 13 l.151 ; LDB 14 l.3 ;
 *  LDB 14 l.206-207 ; #1595 c.6234104573. */
function jouerLaFrappePassive(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, defenseur: Combatant, q: QueueDuCoup, suivant: QueueDuCoup, incident: IncidentDuCoup): boolean {
  const tenue = q.res.parryWeapon ?? armeDeMainPrincipale(defenseur, get().catalogue);
  const arme = effectiveWeapon(tenue, { ...ceQueLePorteurChange(defenseur, tenue, attacker, get().catalogue), cible: attacker }, get().catalogue);
  if (contreSurDefenseGagnee(defenseur, q.res.parryWeapon, get().catalogue)?.plafond != null) defenseur.ripostesThisRound = (defenseur.ripostesThisRound ?? 0) + 1;
  const frappe = toucheDuTestDeDefense(defenseur, attacker, arme, q.res.defenderDetail!, q.res.netSL, { catalogue: get().catalogue });
  const res: AttackResult = { ...frappe, advantageTo: null, incidents: [...(frappe.incidents ?? []), incident] };
  return applyAttackResult(get, set, defenseur, attacker, arme, res, { suite: { passe, enchainement: { mode: 'apresCoup', queue: suivant } } }) === MAIN_RENDUE;
}
