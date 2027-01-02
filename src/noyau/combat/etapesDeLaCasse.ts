/** Ce que jouent les étapes d'une arme en péril : la Maladresse, la casse, l'Incident de tir évité, le Piège-lame. */
import { isOutOfAction } from '../../engine/poseDesEtats';
import { nomDe } from '../../engine/nom';
import type { Get, Set as SetFn } from '../flowTypes';
import type { BladeTrapFreeze } from '../pendings/gels';
import type { CascadeStep } from '../pendings/cascade';
import type { PendingCasseDArme } from '../pendings/suiteDuCoup';
import { journaliser } from '../combatLog';
import { hasBladeTrap, qualiteACapacite } from '../../engine/qualities/dispatch';
import { garanti } from '../../lib/garanti';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import { estJete } from '../../engine/tests';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreesDesFaits, porteurParId } from '../monde/combatants';
import { touchActors } from '../combatOrParty';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { bus, EVT } from '../bus';
import { nePeutPasDifferer, jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { runCombatFlow } from './triggeredTest';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { CascadeApplier } from '../cascade';
import { entreeDeConsequencePerdue, entreeDeGeste } from '../../engine/journal';
import { armeDeLaCasse, demandesDeLaCasse, applyOups, CLE_INCIDENT_EVITE } from './oups';
import { applyBladeTrap } from './piege';
import { jouerLApresCoup } from './apresLeCoup';
import { applyCoupCritiqueSec } from './critiquesDuCoup';
import { checkBattleOver } from './finDeCombat';
import { reprendreLeCritiqueSuspendu } from './critique';

/**
 * APPLIER d'une étape de la grappe d'une Maladresse ou d'une CASSE D'ARME (#1508 T3b-4) : le dé est tombé (lancé ou POSÉ),
 * qu'il soit lu en SEUIL (Sauvegarde Solide) ou en TABLE (Oups !, Incidents). Le dé rejoint les dés
 * de la grappe et le point d'application est RE-JOUÉ avec eux — c'est lui qui ouvre le dé suivant s'il
 * en reste un (patron de l'applier `operationsDe`), ou qui applique enfin la Maladresse / le Piège-lame.
 */
export const appliquerLeDeDeLaCasse: CascadeApplier = (get, set, step, porteur) => {
  const casse = step.casse;
  if (!casse) return;
  const tirage = step.de?.result?.total ?? step.table?.result?.die;
  if (tirage == null) return; // aucun résultat sur l'étape : elle est ouverte, le goulot repassera
  // Porteur introuvable = conséquence PERDUE : elle se DIT (patron `sauvegarde`/`operationsDe`).
  if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  if (!armeDeLaCasse(get, casse)) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const des = new Map(casse.des);
  const [demande] = demandesDeLaCasse(get, casse);
  if (!demande) return; // la grappe a changé sous le dé : rien n'est appliqué au hasard
  des.set(demande.cle, tirage);
  if (casse.reprise.mode === 'piegeALame') {
    const defenseur = porteurParId(get(), casse.reprise.defenderId);
    if (!defenseur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    // Le seul dé du Piège-lame vient de tomber : l'application n'a plus rien à ouvrir — et si elle le
    // faisait, le fail-fast le dirait plutôt que de laisser la conséquence jouer devant un dé.
    nePeutPasDifferer(applyBladeTrap(get, set, defenseur, casse.reprise.bt, casse.reprise.net, des), 'reprise du dé de Sauvegarde Solide (Piège-lame)');
    return;
  }
  return reprendreLesOups(get, set, step, casse.reprise, des);
};

/** Rejoue la Maladresse `reprise` avec les dés `des` de sa grappe, puis, appliquée, l'après-coup du coup. LDB 14 l.21-34 */
function reprendreLesOups(get: Get, set: SetFn, step: CascadeStep, reprise: Extract<PendingCasseDArme['reprise'], { mode: 'oups' }>, des: Map<string, number>): ReturnType<CascadeApplier> {
  const c = porteurParId(get(), reprise.actorId);
  if (!c) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const issue = applyOups(get, set, c, reprise.weapon, reprise.maladresse, des, reprise.coup);
  // Les faits se nomment avant l'après-coup : il clôt parfois la série, et son membre d'équipage avec elle.
  const applique = issue === MAIN_RENDUE ? [] : entreesDesFaits(get(), issue.faits);
  // La Maladresse appliquée, l'APRÈS-COUP du coup reprend au temps que le dé avait suspendu.
  // Rien ne suit que la conclusion du dé de casse : un après-coup qui tient la main emporte sa queue.
  if (issue !== MAIN_RENDUE && reprise.coup) jouerFlowEntier(jouerLApresCoup(get, set, reprise.coup) ? MAIN_RENDUE : undefined);
  // La reprise a journalisé ces faits à son application (`applyOups`) : `dejaDites`.
  return applique.length ? { applique, dejaDites: true } : undefined;
}

/** Le Test qui ignore un Incident de tir est jeté : la Maladresse se rejoue avec son issue. VDM 21 l.96 */
export const appliquerLIncidentEvite: CascadeApplier = (get, set, step) => {
  if (step.casse?.reprise.mode !== 'oups' || !estJete(step.result)) return;
  return reprendreLesOups(get, set, step, step.casse.reprise, new Map(step.casse.des).set(CLE_INCIDENT_EVITE, step.result.success ? 1 : 0));
};

/** Applier de l'étape de CHOIX « piège-lame ». « Coup Critique » inflige le critique normal sur sa défense. Piéger
 *  sous `opposeDeForce` route un Test opposé de Force (le défenseur jette, l'attaquant oppose sa Force, le DR de la
 *  défense `defSL` s'ajoute au jet du défenseur), dont la victoire porte l'op `breakBlade`. Piéger sous `arrachement`
 *  arrache la lame sans Test (`applyBladeTrap`), saisie au vol si l'option le dit ; l'option qui tente la brisure route
 *  d'abord un Test de Force Très difficile, `defSL` en bonus de DR, dont les deux branches portent `breakBlade` et
 *  dont l'issue fait la brisure. Les Tests sont CADENCE-AWARE (`runCombatFlow`). LDB 62 l.276-278 ; LDB 14 l.3 ;
 *  CRB 086 l.270-272 */
export const appliquerLePiegeALame: CascadeApplier = (get, set, step) => {
  const pbt = step.piegeLame;
  if (!pbt) return;
  const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
  const defender = porteurParId(get(), pbt.defenderId);
  const attacker = porteurParId(get(), pbt.attackerId);
  if (!defender || !attacker) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const parade = defender.weapons.find((w) => w.uid === pbt.parryWeaponUid);
  if (step.chosen === 'critique') {
    const lines = [entreeDeGeste({ id: defender.id, nom: nomDe(defender) }, { verbe: 'placerUnCritique', cible: { id: attacker.id, nom: nomDe(attacker) }, circonstance: 'enDefense' })];
    applyCoupCritiqueSec(get, set, attacker, pbt.roll, 'double', { attackerId: defender.id, weapon: parade?.label ?? 'arme', weaponObj: parade }, lines, defender, avantLeCoup);
    journaliser(get, set, lines, 'information', { actorId: defender.id, targetId: attacker.id });
    set(touchActors(get()));
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
    return;
  }
  if (isOutOfAction(attacker, get().catalogue)) return;
  const cat = get().catalogue;
  const stake = combatStakeRef('piege-lame-force', undefined, cat);
  const label = refLabel('qualities', { id: 'piege-lame' }, undefined, cat);
  const drDuPiege = pbt.defSL ? { drAjoutes: [{ dr: pbt.defSL }] } : {};
  const breakBlade: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'breakBlade' }] } };
  if (hasBladeTrap(parade, cat) === 'arrachement') {
    const saisie = step.chosen === 'saisir' || step.chosen === 'saisirEtBriser';
    const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'arrachement', saisie, brisure: false } };
    if (step.chosen === 'briser' || step.chosen === 'saisirEtBriser') {
      runCombatFlow({ get, set, target: defender, caster: attacker, label, piegeALame: bt },
        testFlow<Effect>({ ...garanti(qualiteACapacite(parade, 'brisureDeLaLame', cat)?.qualite.caps?.brisureDeLaLame, 'piege-lame', 'Test de brisure'), label, stake, ...drDuPiege }, breakBlade, breakBlade));
      return;
    }
    nePeutPasDifferer(applyBladeTrap(get, set, defender, bt, 0), `${label} sans Test de brisure`);
    return;
  }
  const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'opposeDeForce' } };
  // `defenderMustWin` : le piégeur est le jeteur de ce Test, la lame ne s'arrache qu'à SA victoire. LDB 62 l.278
  runCombatFlow({ get, set, target: defender, caster: attacker, label, piegeALame: bt },
    testFlow<Effect>({ characteristic: 'force', label, stake, ...drDuPiege, opposed: { attacker: 'force', defenderMustWin: true } }, breakBlade, EMPTY_FLOW));
};
