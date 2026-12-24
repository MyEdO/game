/**
 * LE PREMIER ÉVITÉ d'une période (op passive `premierEvite`) : le premier État gagné, ou la première Blessure Critique
 * subie, de la rencontre ou du jour, ou tous. CRB 021 l.624 ; ADE II 04 l.485, l.503 ; DPG 34 l.201
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { OpPassive } from './ops';
import { passiveMods } from './trauma';
import type { Combatant } from './types';

type OpDuPremier = Extract<OpPassive, { op: 'premierEvite' }>;

/** Ce qui arrive au porteur : un État (`id`), ou une Blessure Critique. */
export type CeQuiSEvite = { quoi: 'etat'; id: string } | { quoi: 'blessureCritique' };

/** Le champ du porteur qui compte les premiers évités de chaque période. */
const COMPTE_DE_LA_PERIODE = { rencontre: 'premiersDeRencontre', jour: 'premiersDuJour' } as const satisfies Record<Exclude<OpDuPremier['periode'], 'toujours'>, keyof Combatant>;

const cle = (e: CeQuiSEvite): string => (e.quoi === 'etat' ? `etat:${e.id}` : e.quoi);

const vise = (op: OpDuPremier, e: CeQuiSEvite): boolean => (op.quoi === 'etat' ? e.quoi === 'etat' && op.etat.id === e.id : e.quoi === op.quoi);

/** `c` évite-t-il tout `e` ? DPG 34 l.201 */
export const eviteToujours = (c: Combatant, e: CeQuiSEvite, cat: Catalogue): boolean =>
  passiveMods(c, cat).some(({ op }) => op.op === 'premierEvite' && op.periode === 'toujours' && vise(op, e));

/** `c` évite-t-il `e`, le premier d'une période où un passif du porteur l'évite ? Si oui, la période le compte. Mute `c`. */
export function eviterLePremier(c: Combatant, e: CeQuiSEvite, cat: Catalogue): boolean {
  for (const { op } of passiveMods(c, cat)) {
    if (op.op !== 'premierEvite' || !vise(op, e)) continue;
    if (op.periode === 'toujours') return true;
    const champ = COMPTE_DE_LA_PERIODE[op.periode];
    if (c[champ]?.includes(cle(e))) continue;
    c[champ] = [...(c[champ] ?? []), cle(e)];
    return true;
  }
  return false;
}
