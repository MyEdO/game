/** Les verrous d'État que lève un acte de soin. LDB 18 */
import type { Combatant, ConditionInstance, ConditionUnlock, Difficulty } from './types';

/** Les instances d'État que les effets actifs de `c` ont mises de côté (`ActiveEffect.etatMisDeCote`). CRB 042 l.137 */
export const etatsMisDeCote = (c: Combatant): ConditionInstance[] => (c.activeEffects ?? []).flatMap((e) => (e.etatMisDeCote ? [e.etatMisDeCote] : []));

/** L'acte de soin qui lève `inst` : son verrou d'acte, ou l'Aide médicale qui finit un État de rencontre. LDB 18 l.53 */
export const acteQuiLeve = (inst: ConditionInstance): ConditionUnlock | undefined =>
  inst.unlockBy ?? (inst.finDeRencontre ? 'medicalAid' : undefined);

/** Un acte `act` LÈVE-t-il un verrou d'État `unlockBy` (LDB 18) ? Le soin magique compte AUSSI comme Aide
 *  Médicale (LDB 18 l.309) → `magic` lève `medicalAid` ET `magic` ; sinon l'acte ne lève que son homonyme
 *  (Aide Médicale ne lève pas un verrou de Chirurgie ; la Chirurgie ne lève pas un verrou magique). */
export function actLifts(unlockBy: ConditionUnlock, act: ConditionUnlock): boolean {
  return unlockBy === act || (act === 'magic' && unlockBy === 'medicalAid');
}

/** La Difficulté que dicte chaque verrou d'État de `c` que l'acte `act` lève (`releaseConditionLocks`), `undefined` pour celui qui n'en
 *  dicte aucune : par pion, ou une fois pour l'État verrouillé tout entier. LDB 18 l.306-309 ; VDM 10 l.225 */
export const difficultesDesVerrous = (c: Combatant, act: ConditionUnlock): (Difficulty | undefined)[] =>
  [...c.conditions, ...etatsMisDeCote(c)].flatMap((inst) => {
    const acte = acteQuiLeve(inst);
    return [
      ...(acte != null && actLifts(acte, act) ? [undefined] : []),
      ...(inst.pionsLies ?? []).flatMap((p) => (p.unlockBy && actLifts(p.unlockBy, act) ? [p.difficulty] : [])),
    ];
  });

/** Un verrou qui dicte la Difficulté `difficulty` ne cède qu'à `parSonTest`, le Test réussi qui le vise. LDB 46 l.41 ; VDM 10 l.225 */
export const cedeA = (difficulty: Difficulty | undefined, parSonTest: boolean): boolean => difficulty === undefined || parSonTest;

/** `c` porte-t-il un État dont l'acte `act` lève le verrou (`releaseConditionLocks` en retirerait un) ? */
export const aUnVerrouLevePar = (c: Combatant, act: ConditionUnlock, parSonTest = false): boolean =>
  difficultesDesVerrous(c, act).some((d) => cedeA(d, parSonTest));
