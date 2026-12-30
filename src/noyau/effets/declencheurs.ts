import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { Get, Set as SetFn } from '../flowTypes';
import { conditionCtxDe } from '../bourseFlow';
import { marqueDuDeclencheur, triggersEnJeu } from '../monde/decouvertePorteSecrete';
import type { TriggerEnJeu } from '../monde/decouvertePorteSecrete';
import { computeStateVisible } from '../visionState';
import type { Pt } from '../monde/path';
import type { Condition } from '../../engine/flowCore';
import { evalCondition, EMPTY_FLOW } from '../../engine/flowCore';
import { isOutOfAction } from '../../engine/conditions';
import { campOf } from '../../engine/relations';
import type { Combatant } from '../../engine/types';
import { entreDansLaZone } from '../monde/combatGeometry';
import { bordFranchi, partsDuRectangle, type CorpsDeZone } from '../monde/zones';
import { CAMPS } from '../objectifDeBataille';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { t } from '../../i18n';
import { entreeDeJalon } from '../../engine/journal';
import { journaliser } from '../combatLog';
import { cleFeuilleRamassee } from '../monde/usable';
import type { Drapeaux } from '../monde/usable';
import { runFlow } from './effets';
import { jouerFlowEntier, MAIN_RENDUE } from './marche';
import { confierLaSuite } from './suites';

/**
 * Le Flow d'une action authorée PRIVÉ des feuilles déjà ramassées — SOURCE UNIQUE de « ce qu'il reste
 * à donner », lue par l'exécuteur d'exploration (`jouerAction`) comme par le pool de combat.
 * L'original n'est pas touché : un `sequence` rend une copie sans ces pas, une feuille unique ramassée rend
 * le Flow VIDE.
 */
export function flowRestant(entId: string, action: { id: string; flow: Flow }, flags: Drapeaux): Flow {
  const pris = (i: number) => !!flags[cleFeuilleRamassee(entId, action.id, i)];
  if (action.flow.kind === 'sequence') {
    let rang = -1;
    return { ...action.flow, etapes: action.flow.etapes.filter((s) => (s.kind === 'effet' ? !pris(++rang) : true)) };
  }
  return action.flow.kind === 'effet' && pris(0) ? EMPTY_FLOW : action.flow;
}

/** Joue les déclencheurs de zone (`triggersEnJeu` : authorés + dérivés des portes secrètes) où le groupe
 *  vient d'ENTRER, son dernier pas marché parti de `de` (`entreDansLaZone`), hors ceux du camp des ennemis. Seul appelant : la
 *  pose du groupe en exploration (`poserLeGroupe`) — l'entrée de scène
 *  (`quitterLaScene`/`lancerLaScene`) n'en joue aucun sans premier pas. */
export function checkTriggers(get: Get, set: SetFn, de?: Pt) {
  const { scene, partyPos, flags, catalogue } = get();
  if (!scene) return;
  jouerLesDeclencheurs(get, set, triggersEnJeu(scene, () => computeStateVisible(get()), catalogue).filter((trig) =>
    trig.camp !== 'ennemis' && !flags[marqueDuDeclencheur(trig.id)] && entreDansLaZone(scene, trig.rect, partyPos, de, catalogue)));
}

/** Joue les déclencheurs que le camp de `mobile` déclenche en combat (`Trigger.camp`), dans les zones où son corps `corps` vient
 *  d'entrer le long de `trajet`, départ compris (`bordFranchi`) ; un héros en porte le Flow. Rend si l'un a joué.
 *  MyEdO/game#5211 */
export function jouerLesDeclencheursDuCombat(get: Get, set: SetFn, mobile: Combatant, corps: CorpsDeZone, trajet: readonly Pt[]): boolean {
  const { scene, battle, flags, catalogue } = get();
  if (!scene || !battle || battle.over || isOutOfAction(mobile, catalogue)) return false;
  const entres = scene.triggers.filter((trig) => trig.camp && CAMPS[trig.camp].camp === campOf(mobile) && !flags[marqueDuDeclencheur(trig.id)]
    && bordFranchi({ tiles: partsDuRectangle(trig.rect, scene) }, corps, trajet, 'entree', scene, catalogue) !== undefined);
  return jouerLesDeclencheurs(get, set, entres, get().party.some((h) => h.id === mobile.id) ? { heroId: mobile.id } : undefined);
}

/** Joue les évènements de la rencontre dus à l'ouverture du Round `round` (`BattleState.auRound`), chacun une fois, sous sa
 *  condition, et annonce celui qui survient (`BattleState.evenement`, au journal). MyEdO/game#5211 ; MyEdO/game#5215 */
export function jouerLesEvenementsDuRound(get: Get, set: SetFn, round: number): void {
  const { battle, catalogue } = get();
  const dus = battle?.auRound?.filter((e) => e.round <= round) ?? [];
  if (!battle || !dus.length) return;
  const annonces = dus.flatMap((e) => (e.annonce && (!e.when || evalCondition(e.when, conditionCtxDe(get()), catalogue)) ? [e.annonce] : []));
  const derniere = annonces[annonces.length - 1];
  set({ battle: { ...battle, auRound: battle.auRound!.filter((e) => !dus.includes(e)), ...(derniere && { evenement: { ...derniere, round } }) } });
  if (annonces.length) journaliser(get, set, annonces.map(({ label, texte }) => entreeDeJalon({ flux: 'combat', moment: 'evenement', nom: label, texte })), 'information');
  jouerFlowEntier(runFlow(get, set, { kind: 'sequence', etapes: dus.map(({ when, flow }): Flow => (when ? { kind: 'si', condition: when, alors: flow } : flow)) }));
}

/** Joue `declencheurs` l'un après l'autre, sous leur condition, leur Flow porté par `porteur`. Rend si l'un a joué. */
function jouerLesDeclencheurs(get: Get, set: SetFn, declencheurs: readonly TriggerEnJeu[], porteur?: PorteurDuFlow): boolean {
  let joue = false;
  for (let i = 0; i < declencheurs.length; i++) {
    const trig = declencheurs[i];
    const etat = get();
    if (trig.when && !evalCondition(trig.when, conditionCtxDe(etat), etat.catalogue)) continue;
    joue = true;
    if (trig.once) set({ flags: { ...etat.flags, [marqueDuDeclencheur(trig.id)]: true } });
    const issue = runFlow(get, set, trig.flow, t('eff.titreDeDecouverte'), porteur);
    // Le déclencheur a ouvert un dé (#1508) : les déclencheurs SUIVANTS de la même case sont AUTHORÉS
    // APRÈS lui, donc ils sont sa suite. Chacun garde sa garde `when` et son marquage `once` en
    // repartant en Flow (`si` de la grammaire + Effet `setFlag`) : la condition se relit sur l'état
    // VIVANT au moment où il jouera, exactement comme le tour de boucle qu'il remplace.
    if (issue === MAIN_RENDUE) {
      const restants = declencheurs.slice(i + 1).map(enFlowDeDeclencheur);
      if (restants.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: { kind: 'sequence', etapes: restants }, label: t('eff.titreDeDecouverte'), ...(porteur ? { porteur } : {}) }]);
      return joue;
    }
  }
  return joue;
}

/** UN déclencheur de zone en FLOW pur (#1508) : sa garde `when` devient le `si` de la grammaire, son
 *  marquage `once` l'Effet `setFlag` — le tour de boucle, en donnée différable. */
function enFlowDeDeclencheur(trig: TriggerEnJeu): Flow {
  const corps: Flow = trig.once
    ? { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: marqueDuDeclencheur(trig.id), value: true } as Effect }, trig.flow] }
    : trig.flow;
  const pasDejaJoue: Condition = { kind: 'flag', expr: `!${marqueDuDeclencheur(trig.id)}` };
  const cond: Condition = trig.when ? { kind: 'all', of: [pasDejaJoue, trig.when] } : pasDejaJoue;
  return { kind: 'si', condition: cond, alors: corps };
}
