import type { Get, Set as SetFn } from '../flowTypes';
import type { BladeTrapFreeze } from '../pendings/gels';
import type { Combatant } from '../../engine/types';
import { journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait, faitsDe } from '../../engine/faits';
import type { Applique } from '../../engine/faits';
import { applyOps } from '../../engine/ops';
import { getTestPolicy } from '../../engine/testPolicy';
import { porteurParId } from '../monde/combatants';
import { touchActors } from '../combatOrParty';
import { lacherLaTenue } from '../../engine/items/lacher';
import { armeTenueDe } from '../../engine/items/lots';
import { crochetDuSol } from '../objetsAuSol';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { desDeBrisDeLame } from '../../engine/oups';
import { bus, EVT } from '../bus';
import { MAIN_RENDUE } from '../effets/marche';
import type { SignalDeSuite } from '../effets/marche';
import { idDansLaSequence, pushDisplay } from '../rollSeam';
import { recapDe } from '../recapLine';
import { ouvrirDeDeCasse, wearActiveWeapon } from './oups';
import { saisirEnLAir } from './desarmement';
import { checkBattleOver } from './finDeCombat';

/**
 * La conséquence d'un Piège-lame (op `breakBlade`, ou sans Test sous `arrachement`) sur la lame `bt.weaponUid` de
 * l'attaquant, selon le régime `bt.mode` : sous `opposeDeForce`, le Test opposé gagné ; brisée au Succès Stupéfiant de
 * la marge nette, ou sauvée. Sous `arrachement`, brisée quand le Test de brisure a réussi (`brisure`), ou sauvée. Sa
 * Sauvegarde Solide part à la porte avant toute mutation, et sa reprise ré-entre ici avec son dé. Puis la lame tombe
 * (op `disarm`), ou passe intacte dans la main libre du défenseur qui la saisit au vol (`desarmer` en `saisie`). La
 * conséquence va au journal à son application, et s'affiche dans une étape d'affichage de la cascade (applier muet) :
 * ses faits, et leurs phrases en `outcome`. `net` : le DR net du Test opposé, vu du défenseur.
 * LDB 62 l.278 ; LDB 60 l.30 ; AA 55 l.15 ; CRB 086 l.272 ; CRB 021 l.195
 */
export function applyBladeTrap(get: Get, set: SetFn, defender: Combatant, bt: BladeTrapFreeze, net: number, des: Map<string, number> = new Map()): SignalDeSuite {
  const etat = get();
  const { catalogue, forgerUnId } = etat;
  const attacker = porteurParId(etat, bt.attackerId);
  if (!attacker || isOutOfAction(attacker, catalogue)) return undefined;
  const lame = attacker.weapons.find((w) => w.uid === bt.weaponUid);
  if (!lame) return undefined;
  const drop = armeTenueDe(lame, attacker.weapons);
  const a: Applique = [];
  let brisee = false;
  if (bt.mode.regime === 'arrachement' ? bt.mode.brisure : net >= getTestPolicy(catalogue).paliers.stupefiant) {
    const reste = desDeBrisDeLame(attacker, drop, catalogue).filter((d) => !des.has(d.cle));
    if (reste.length) {
      ouvrirDeDeCasse(set, attacker, reste[0], { des: [...des], reprise: { mode: 'piegeALame', defenderId: defender.id, bt, net } }, catalogue);
      return MAIN_RENDUE;
    }
    // L'issue fait foi, jamais l'état de `drop`, que `recomputeLoadout` a pu rendre périmé.
    const usure = wearActiveWeapon(attacker, drop, true, des.get('piege-a-lame-solide'), catalogue);
    a.push(entreeDeFait(attacker, usure));
    brisee = usure.issue === 'brisee';
  }
  if (brisee) {
    const chute: Applique = [];
    a.push(entreeDeFait(attacker, lacherLaTenue(attacker, drop, forgerUnId, crochetDuSol(get, set).onLacher, chute, catalogue)), ...chute);
  }
  else if (bt.mode.regime === 'arrachement' && bt.mode.saisie) a.push(...saisirEnLAir(get, set, defender, attacker, drop));
  else a.push(...applyOps(attacker, [{ op: 'disarm' }], { idNeuf: forgerUnId, catalogue, auteurId: defender.id, armeVisee: drop, ...crochetDuSol(get, set) }));
  journaliser(get, set, a, 'information', { actorId: defender.id });
  // `actorId` : le défenseur piégeur, propriétaire de la modale en coop.
  pushDisplay(set, { id: idDansLaSequence(get, `cons-issue-du-piege-a-lame-${defender.id}`, 'combat'), kind: 'issueDuPiegeALame', actorId: defender.id, icon: 'objet/arme', label: tr('cf.libelleDuPiegeALame'), outcome: recapDe(a), faits: faitsDe(a) });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return undefined;
}
