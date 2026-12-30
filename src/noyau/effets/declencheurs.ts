import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { Get, Set as SetFn } from '../flowTypes';
import { conditionCtxDe } from '../bourseFlow';
import { marqueDuDeclencheur, triggersEnJeu } from '../monde/decouvertePorteSecrete';
import type { TriggerEnJeu } from '../monde/decouvertePorteSecrete';
import { computeStateVisible } from '../visionState';
import type { Pt } from '../monde/path';
import type { Condition } from '../../engine/flowCore';
import { evalCondition, EMPTY_FLOW } from '../../engine/flowCore';
import { entreDansLaZone } from '../monde/combatGeometry';
import { t } from '../../i18n';
import { cleFeuilleRamassee } from '../monde/usable';
import type { Drapeaux } from '../monde/usable';
import { runFlow } from './effets';
import { MAIN_RENDUE } from './marche';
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
 *  vient d'ENTRER, son dernier pas marché parti de `de` (`entreDansLaZone`). Seul appelant : la pose du groupe en exploration (`poserLeGroupe`), dont celle du
 *  départ de la partie et de l'arrivée dans un lieu (`ecranDuLieu`) — ni le combat, ni le passage d'une scène à l'autre
 *  (`quitterLaScene`/`lancerLaScene`) sans premier pas ne jouent un déclencheur. */
export function checkTriggers(get: Get, set: SetFn, de?: Pt) {
  const { scene, partyPos, flags, catalogue } = get();
  if (!scene) return;
  const dansLaZone = triggersEnJeu(scene, () => computeStateVisible(get()), catalogue).filter((trig) => !flags[marqueDuDeclencheur(trig.id)] && entreDansLaZone(scene, trig.rect, partyPos, de, catalogue));
  for (let i = 0; i < dansLaZone.length; i++) {
    const trig = dansLaZone[i];
    const etat = get();
    if (trig.when && !evalCondition(trig.when, conditionCtxDe(etat), etat.catalogue)) continue;
    if (trig.once) flags[marqueDuDeclencheur(trig.id)] = true;
    set({ flags: { ...flags } });
    const issue = runFlow(get, set, trig.flow, t('eff.titreDeDecouverte'));
    // Le déclencheur a ouvert un dé (#1508) : les déclencheurs SUIVANTS de la même case sont AUTHORÉS
    // APRÈS lui, donc ils sont sa suite. Chacun garde sa garde `when` et son marquage `once` en
    // repartant en Flow (`si` de la grammaire + Effet `setFlag`) : la condition se relit sur l'état
    // VIVANT au moment où il jouera, exactement comme le tour de boucle qu'il remplace.
    if (issue === MAIN_RENDUE) {
      const restants = dansLaZone.slice(i + 1).map(enFlowDeDeclencheur);
      if (restants.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: { kind: 'sequence', etapes: restants }, label: t('eff.titreDeDecouverte') }]);
      return;
    }
  }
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
