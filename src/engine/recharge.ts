/**
 * La RECHARGE d'un pouvoir d'objet : tant d'usages par période glissante ou par aventure, déclarée sur la fiche de l'objet
 * ou sur sa Qualité (`recharge`), et comptée sur l'exemplaire (`ItemInstance.usagesDePouvoir`). ADE II 21 l.463-466, l.479 ;
 * DPG 34 l.219, l.383, l.437
 */
import type { EffectSource, ItemInstance } from './types';

/** Tant d'`usages` (un par défaut) par période glissante de `heures`. */
export interface RechargeHoraire {
  usages?: number;
  heures: number;
}

/** Un usage par aventure, rendu par `rechargerPourLAventure`. DPG 34 l.219 */
export interface RechargeDAventure {
  usages?: number;
  aventure: true;
}

/** La façon dont une capacité retrouve ses usages : par durée ou par aventure. */
export type Recharge = RechargeHoraire | RechargeDAventure;

/** Le pouvoir d'un exemplaire : la source qui le déclare, ou le Sort qu'on lit d'un objet qui en porte plusieurs, et sa recharge. */
export interface PouvoirRechargeable {
  src: EffectSource & { kind: 'objet' | 'qualite' | 'sort' };
  recharge: Recharge;
}

type Exemplaire = Pick<ItemInstance, 'usagesDePouvoir'>;

const PAR_AVENTURE = 'aventure:';
const cleDuPouvoir = ({ src, recharge }: PouvoirRechargeable): string => `${'aventure' in recharge ? PAR_AVENTURE : ''}${src.kind}:${src.id}`;
const enMinutes = ({ recharge }: PouvoirRechargeable): number => ('aventure' in recharge ? Infinity : recharge.heures * 60);

/** Les usages de `pouvoir` dont la période court à l'heure `maintenant`, du plus ancien au plus récent. */
export const usagesEnCours = (it: Exemplaire, pouvoir: PouvoirRechargeable, maintenant: number): number[] =>
  (it.usagesDePouvoir?.[cleDuPouvoir(pouvoir)] ?? []).filter((debut) => debut + enMinutes(pouvoir) > maintenant).sort((a, b) => a - b);

/** L'heure de jeu où l'exemplaire pourra de nouveau user de `pouvoir`, `Infinity` avant la prochaine aventure, `null` s'il est
 *  chargé. */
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

/** Rend à l'exemplaire ses usages par aventure. Mute `it`. DPG 34 l.219 */
export function rechargerPourLAventure(it: Exemplaire): void {
  const restent = Object.entries(it.usagesDePouvoir ?? {}).filter(([cle]) => !cle.startsWith(PAR_AVENTURE));
  if (restent.length) it.usagesDePouvoir = Object.fromEntries(restent);
  else delete it.usagesDePouvoir;
}
