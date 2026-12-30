/**
 * La durée d'un État : celle que sa pose donne à l'instance ou à chacun de ses pions, et son échéance à l'horloge. Les portes
 * qui écrivent les États d'un porteur vivent dans `poseDesEtats.ts`.
 */
import type { ConditionInstance } from './types';

/** Un pion natif qui a sa propre suite. */
export type PionLie = NonNullable<ConditionInstance['pionsLies']>[number];

/** La durée d'une pose, que son fait porte ; des minutes sans `depuis` se comptent de la prochaine avance d'horloge (`daterLesDurees`). */
export type DureeDeLaPose = { roundsLeft: number } | { depuis?: number; minutes: number } | { finDeRencontre: true };

/** La durée `d` d'une pose, à l'échéance que porte l'instance (`untilTime`). */
export const dureeDeLInstance = (d: DureeDeLaPose | undefined): Pick<ConditionInstance, 'roundsLeft' | 'untilTime' | 'minutesADater' | 'finDeRencontre'> | undefined =>
  (!d || !('minutes' in d) ? d : d.depuis === undefined ? { minutesADater: d.minutes } : { untilTime: d.depuis + d.minutes });

/** L'échéance que la durée `d` donne à chacun des pions qu'elle pose, `undefined` sans Rounds ni horloge. LDB 18 l.74 ; CRB 038 l.117 */
export const echeanceDuPion = (d: DureeDeLaPose | undefined): Pick<PionLie, 'jusquA' | 'minutesADater' | 'roundsLeft'> | undefined =>
  (!d || 'finDeRencontre' in d ? undefined : 'roundsLeft' in d ? { roundsLeft: d.roundsLeft } : d.depuis === undefined ? { minutesADater: d.minutes } : { jusquA: d.depuis + d.minutes });

/** Le pion `p` dure-t-il un temps d'horloge, daté ou non (`daterLesDurees`) ? */
export const aUneDureeDHorloge = (p: PionLie): boolean => p.jusquA !== undefined || p.minutesADater !== undefined;

/** L'État `x` finit-il de lui-même, en Rounds ou à l'horloge, datée ou non (`daterLesDurees`) ? */
export const aUneDuree = (x: Readonly<ConditionInstance>): boolean => x.roundsLeft != null || x.untilTime != null || x.minutesADater != null;

/** Un pion lié dont l'échéance d'horloge est atteinte à la minute `a`. */
export const pionLieEchu = (a: number) => (p: PionLie): boolean => p.jusquA != null && p.jusquA <= a;

/** L'instance `inst`, reposée pour `duree`, dure la plus longue des deux : sans durée, puis l'horloge, puis la rencontre, puis les Rounds.
 *  LDB 16 l.115 */
export function garderLaPlusLongue(inst: ConditionInstance, duree: ReturnType<typeof dureeDeLInstance>): void {
  const { roundsLeft, untilTime, minutesADater, finDeRencontre } = inst;
  if (!aUneDuree(inst) && !finDeRencontre) return;
  delete inst.roundsLeft;
  delete inst.untilTime;
  delete inst.minutesADater;
  delete inst.finDeRencontre;
  if (!duree) return;
  const horloges = [untilTime, duree.untilTime].filter((x) => x != null);
  const aDater = [minutesADater, duree.minutesADater].filter((x) => x != null);
  const rounds = [roundsLeft, duree.roundsLeft].filter((x) => x != null);
  if (horloges.length) inst.untilTime = Math.max(...horloges);
  if (aDater.length) inst.minutesADater = Math.max(...aDater);
  if (horloges.length || aDater.length) return;
  if (finDeRencontre || duree.finDeRencontre) inst.finDeRencontre = true;
  else inst.roundsLeft = Math.max(...rounds);
}

/** L'instance `x`, ou l'un de ses pions, dure-t-elle un temps d'horloge posé sans l'heure (`minutesADater`) ? */
export const attendSaDate = (x: Readonly<ConditionInstance>): boolean => x.minutesADater !== undefined || !!x.pionsLies?.some((p) => p.minutesADater !== undefined);

/** Compte depuis la minute `depuis` les durées de `x` posées sans l'heure (`attendSaDate`). */
export function daterLInstance(x: ConditionInstance, depuis: number): void {
  if (x.minutesADater !== undefined) {
    x.untilTime = Math.max(x.untilTime ?? 0, depuis + x.minutesADater);
    delete x.minutesADater;
  }
  for (const p of x.pionsLies ?? []) {
    if (p.minutesADater === undefined) continue;
    p.jusquA = depuis + p.minutesADater;
    delete p.minutesADater;
  }
}
