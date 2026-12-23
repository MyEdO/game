/**
 * La RECHARGE d'un pouvoir d'objet : tant d'usages par période glissante, déclarée sur la fiche de l'objet (`recharge`),
 * et comptée sur l'exemplaire (`ItemInstance.usagesDePouvoir`). ADE II 04 l.465-468, l.481
 */
import type { EffectSource, ItemInstance } from './types';

/** Tant d'`usages` (un par défaut) par période glissante de `heures`. */
export interface Recharge {
  usages?: number;
  heures: number;
}

/** Le pouvoir d'un exemplaire : la source qui le déclare, et sa recharge. */
export interface PouvoirRechargeable {
  src: EffectSource & { kind: 'objet' };
  recharge: Recharge;
}

type Exemplaire = Pick<ItemInstance, 'usagesDePouvoir'>;

const cleDuPouvoir = ({ src }: PouvoirRechargeable): string => `${src.kind}:${src.id}`;
const enMinutes = ({ recharge }: PouvoirRechargeable): number => recharge.heures * 60;

/** Les usages de `pouvoir` dont la période court à l'heure `maintenant`, du plus ancien au plus récent. */
const usagesEnCours = (it: Exemplaire, pouvoir: PouvoirRechargeable, maintenant: number): number[] =>
  (it.usagesDePouvoir?.[cleDuPouvoir(pouvoir)] ?? []).filter((debut) => debut + enMinutes(pouvoir) > maintenant).sort((a, b) => a - b);

/** L'heure de jeu où l'exemplaire pourra de nouveau user de `pouvoir`, `null` s'il est chargé. */
export function rechargeA(it: Exemplaire, pouvoir: PouvoirRechargeable, maintenant: number): number | null {
  const enCours = usagesEnCours(it, pouvoir, maintenant);
  const trop = enCours.length - (pouvoir.recharge.usages ?? 1);
  return trop < 0 ? null : enCours[trop] + enMinutes(pouvoir);
}

/** `pouvoir` est-il chargé sur cet exemplaire à l'heure `maintenant` ? */
export const estCharge = (it: Exemplaire, pouvoir: PouvoirRechargeable, maintenant: number): boolean => rechargeA(it, pouvoir, maintenant) === null;

/** Dépense un usage de `pouvoir` sur l'exemplaire à l'heure `maintenant`. Mute `it`. */
export function decharger(it: Exemplaire, pouvoir: PouvoirRechargeable, maintenant: number): void {
  if (!estCharge(it, pouvoir, maintenant)) throw new Error(`« ${pouvoir.src.id} » n'est pas rechargé.`);
  it.usagesDePouvoir = { ...it.usagesDePouvoir, [cleDuPouvoir(pouvoir)]: [...usagesEnCours(it, pouvoir, maintenant), maintenant] };
}
