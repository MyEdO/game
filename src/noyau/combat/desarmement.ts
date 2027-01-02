/** Un objet quitte la main de son porteur : lâché, arraché, saisi en l'air. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { DispersionDifferee } from '../pendings/cloture';
import { porteurParId } from '../monde/combatants';
import { faireErrer } from './deplacementImpose';
import { faireTomberLeSouffle } from './finDeCombat';
import { bornesDeLaScene, pointDeChute } from '../monde/espaceDeLaScene';
import { volDeLArmeDesarmee } from '../../engine/combatFeatures/dispatch';
import { scatter } from '../../engine/scatter';
import { echelleDe } from '../../geometry/grid';
import { faireTomberLImpact } from './impacts';
import { lacherAuSol } from '../objetsAuSol';
import {
  type PoseDuDesarmement,
  choixDuDesarmer,
  directionQuiEloigne,
  distancesDuDesarmement,
  faitsDeLaSaisie,
  ouvrirLaDispersion,
  rejeterLOccupant,
} from './crochets';
import { EVT, bus } from '../bus';
import { t as tr } from '../../i18n';
import { METRES_PAR_UNITE, poserLesZonesALArrivee } from './zoneDuSort';
import type { Combatant, ItemInstance, Weapon } from '../../engine/types';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { Applique } from '../../engine/faits';
import type { EntreeDuJournal } from '../../engine/journal';
import { emitCombatEvent } from '../combatEvents';
import { armesNeuves } from './pieces';
import { jouerLePort } from '../declenchement';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { choixAverti, consentir, enfreint, franchirLaConscience } from '../infraction';
import type { BuiltCascadeStep } from '../stepBrand';
import { tenuParUnHumain } from '../sieges';
import { choiceStep, idDansLaSequence, pushChoice } from '../rollSeam';
import type { QueueDuCoup } from '../pendings/suiteDuCoup';
import { armeDeLaParadeOuDeLaMain } from '../../engine/combat';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { spendableAdvantage } from './advantagePool';
import { comptePorteursDeSuite, confierLaSuite } from '../effets/suites';
import { journaliser } from '../combatLog';


/** Pose ce qui tombe de la Dispersion `d` à sa case d'arrivée, la rangée `direction` décalée de `metres`. LDB 14 l.140-149 ;
 *  CRB 021 l.195 */
export function faireTomber(get: Get, set: SetFn, d: DispersionDifferee, direction: number, metres: number): void {
  const s = get();
  if (d.chute.genre === 'errance') {
    const marcheur = porteurParId(s, d.chute.marcheurId);
    if (marcheur) faireErrer(get, set, marcheur, direction, metres);
    return;
  }
  const land = pointDeChute(s.scene, scatter(d.depuis, d.vers, direction, metres, echelleDe(s.scene), s.scene ? bornesDeLaScene(s.scene, s.catalogue) : undefined, s.catalogue), d.vers, s.catalogue);
  const chute = d.chute;
  if (chute.genre === 'impact') {
    faireTomberLImpact(get, set, chute.zoneId, land);
    return;
  }
  if (chute.genre === 'armeDesarmee') {
    lacherAuSol(get, set, chute.objet, land);
    return;
  }
  if (chute.genre === 'eruption') {
    rejeterLOccupant(get, set, chute.occupantId, chute.teleportation, land);
    return;
  }
  if (chute.genre === 'explosion') {
    faireTomberLeSouffle(get, set, chute, direction, land);
    return;
  }
  const attacker = porteurParId(s, chute.attaquantId);
  const target = porteurParId(s, chute.cibleId);
  bus.emit(EVT.ANIM_FLOAT, { pos: land, text: tr('cf.dispersionFlottante'), kind: 'rate' });
  if (attacker && target) poserLesZonesALArrivee(get, set, attacker, target, chute.arme, land);
  if (chute.objet) lacherAuSol(get, set, chute.objet, land);
}

/** `attaquant` désarme `porteur` de l'arme tenue `arme` : l'événement `onSaisieEnLAir` joue les effets que son Talent
 *  déclare quand il la saisit au vol ; sinon `onDesarmement`, et l'objet lâché vole à sa distance (`volDeLArmeDesarmee`) dans une direction de
 *  la Dispersion, lue entre eux, sauf la distance et la direction que `pose` fixe : les deux fixées, il tombe sans dé.
 *  Rend ce qui s'est écrit. CRB 021 l.195 ; CRB 036 l.259 ; LDB 10 l.306 */
export function desarmer(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon, issue: 'chute' | LaissezPasser, pose: PoseDuDesarmement = {}): Applique {
  const lignes: EntreeDuJournal[] = [];
  const evenement = { get, set, battle: get().battle, self: attaquant, audience: [attaquant], sink: (e: EntreeDuJournal) => lignes.push(e) };
  const triggerCtx = { victim: porteur, armeVisee: arme };
  const envoles: ItemInstance[] = [];
  emitCombatEvent('onDesarme', { ...evenement, self: porteur, audience: [porteur], triggerCtx: { victim: attaquant, weapon: arme } }); // VDM 78 l.109
  const tenues = new Set(attaquant.weapons.map((w) => w.uid));
  if (issue !== 'chute') {
    emitCombatEvent('onSaisieEnLAir', { ...evenement, triggerCtx });
    const prises = armesNeuves(attaquant, tenues);
    if (prises.length) lignes.push(...jouerLePort(get, set, issue, attaquant, prises));
  }
  else emitCombatEvent('onDesarmement', { ...evenement, triggerCtx: { ...triggerCtx, onLacher: (_c, objet) => envoles.push(objet) } });
  const vers = garanti(porteur.pos, porteur.id, 'case du désarmé');
  for (const objet of envoles) {
    const d: DispersionDifferee = { depuis: attaquant.pos ?? vers, vers, distance: volDeLArmeDesarmee(attaquant, get().catalogue), unite: 'pieds', chute: { genre: 'armeDesarmee', objet }, ...pose };
    if (d.direction !== undefined && d.distancePosee !== undefined) faireTomber(get, set, d, d.direction, d.distancePosee * METRES_PAR_UNITE[d.unite]);
    else ouvrirLaDispersion(set, d, get().catalogue);
  }
  set(touchActors(get()));
  return lignes;
}

/** `attaquant` saisit au vol l'arme `arme` de `porteur`, ce que sa fenêtre annonçait consenti (`choixAverti`), sauf Test de
 *  Conscience à passer. CRB 021 l.195 ; LDB 10 l.306 ; LDB 41 l.76 */
export function saisirEnLAir(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon): Applique {
  const { gameTime, catalogue: cat } = get();
  const faits = faitsDeLaSaisie(attaquant, porteur, arme, cat);
  consentir(attaquant, faits, gameTime, cat);
  const passe = franchirLaConscience(get, set, attaquant, faits, { reprise: { mode: 'saisie', porteurId: porteur.id, arme } });
  return passe === 'attend' ? [] : desarmer(get, set, attaquant, porteur, arme, passe === 'perdu' ? 'chute' : passe);
}

/** La conséquence du Désarmer que `attaquant` gagne de `marge` sur l'arme `arme` de `porteur` (`choixDuDesarmer`) : l'IA
 *  la saisit si elle le peut, sinon la jette au plus loin dans la direction qui l'éloigne (`directionQuiEloigne`) ; un
 *  humain qui a un choix l'arrête à l'étape `issueDuDesarmer`. LDB 10 l.306 */
export function jouerLeDesarmer(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon, marge: number): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const choix = choixDuDesarmer(attaquant, porteur, arme, marge, get().catalogue);
  const distances = distancesDuDesarmement(attaquant, get().catalogue);
  const loin = distances[distances.length - 1];
  const faits = faitsDeLaSaisie(attaquant, porteur, arme, get().catalogue);
  if (!tenuParUnHumain(get(), attaquant.id)) {
    if (choix.saisie && !enfreint(attaquant, faits, get().gameTime, get().catalogue)) return { applique: saisirEnLAir(get, set, attaquant, porteur, arme) };
    const pose = { ...(choix.distance ? { distancePosee: loin } : {}), ...(choix.direction ? { direction: directionQuiEloigne(get, attaquant, porteur, loin) } : {}) };
    return { applique: desarmer(get, set, attaquant, porteur, arme, 'chute', pose) };
  }
  if (!choix.distance) return { applique: desarmer(get, set, attaquant, porteur, arme, 'chute') };
  const step = choiceStep({
    id: idDansLaSequence(get, 'issueDuDesarmer'), kind: 'issueDuDesarmer', label: tr('step.issueDuDesarmer', { item: arme.label }), actorId: attaquant.id,
    ...choixAverti(get(), attaquant, {
      options: [
        ...(choix.saisie ? [{ key: 'saisir', label: tr('step.saisieEnLAir.saisir') }] : []),
        ...distances.map((n) => ({ key: String(n), label: tr('step.issueDuDesarmer.distance', { n }) })),
      ],
      defaultChoice: choix.saisie ? 'saisir' : String(loin),
    }, ['saisir'], faits, String(loin), get().catalogue),
    meta: { desarmement: { attaquantId: attaquant.id, porteurId: porteur.id, arme, marge } },
  });
  return { applique: [], ...(step ? { insert: [step] } : {}) };
}

/**
 * L'APRÈS-COUP d'un désarmement (`issue` `desarmement`) : l'arme que perd la cible vole à 1d10 pieds dans une direction de la
 * Dispersion ; l'attaquant qui a le Momentum peut la saisir au vol, offert au joueur (étape `saisieEnLAir`), pris par l'IA.
 * Rend `true` quand une étape attend, à qui la suite du coup `suivant` est confiée. CRB 021 l.195 ; CRB 036 l.259
 */
export function jouerLeDesarmement(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  const cat = get().catalogue;
  const arme = armeDeLaParadeOuDeLaMain(target, q.res.parryWeapon, objetDuNarratif(get().campaignNarratif, cat), cat);
  if (!arme) return false;
  const faits = faitsDeLaSaisie(attacker, target, arme, cat);
  const humain = tenuParUnHumain(get(), attacker.id);
  if (spendableAdvantage(get().battle, attacker, cat) > 0 && (humain || !enfreint(attacker, faits, get().gameTime, cat))) {
    if (!humain) {
      const avant = comptePorteursDeSuite(get());
      journaliser(get, set, saisirEnLAir(get, set, attacker, target, arme), 'etat', { actorId: attacker.id });
      if (comptePorteursDeSuite(get()) === avant) return false;
      confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
      return true;
    }
    pushChoice(set, (index) => ({
      id: `saisieEnLAir-${attacker.id}-${index}`, kind: 'saisieEnLAir', actorId: attacker.id, icon: 'melee/au-contact',
      label: tr('step.saisieEnLAir', { item: arme.label }),
      ...choixAverti(get(), attacker, { options: [{ key: 'saisir', label: tr('step.saisieEnLAir.saisir') }, { key: 'laisser', label: tr('step.saisieEnLAir.laisser') }], defaultChoice: 'saisir' }, ['saisir'], faits, 'laisser', cat),
      meta: { differeLaSuite: true, desarmement: { attaquantId: attacker.id, porteurId: target.id, arme } },
    }));
  } else journaliser(get, set, desarmer(get, set, attacker, target, arme, 'chute'), 'etat', { actorId: attacker.id });
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}
