/**
 * LE PREMIER ÉVITÉ d'une période (op passive `premierEvite`) : le premier État gagné, la première Blessure Critique
 * subie, ou le premier Test d'un Trait Psychologique, de la rencontre, du jour ou depuis l'aube, ou tous. CRB 021 l.624 ;
 * ADE II 21 l.483, l.501 ; RM 48 l.153 ; DPG 34 l.201
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { removeActiveEffects } from './conditions';
import { passiveMods } from './trauma';
import type { Combatant } from './types';

type OpDuPremier = Extract<OpPassive, { op: 'premierEvite' }>;

/** Ce qui arrive au porteur : un État ou le Test d'un Trait Psychologique (`id`), ou une Blessure Critique. */
export type CeQuiSEvite = { quoi: 'etat' | 'testDePsy'; id: string } | { quoi: 'blessureCritique' };

/** Le champ du porteur qui compte les premiers évités de chaque période. */
const COMPTE_DE_LA_PERIODE = { rencontre: 'premiersDeRencontre', jour: 'premiersDuJour', aube: 'premiersDeLAube' } as const satisfies Record<Exclude<OpDuPremier['periode'], 'toujours'>, keyof Combatant>;

const cle = (e: CeQuiSEvite): string => ('id' in e ? `${e.quoi}:${e.id}` : e.quoi);

const vise = (op: OpDuPremier, e: CeQuiSEvite): boolean => {
  if (op.quoi === 'etat') return e.quoi === 'etat' && op.etat.id === e.id;
  if (op.quoi === 'testDePsy') return e.quoi === 'testDePsy' && op.psychType.id === e.id;
  return e.quoi === op.quoi;
};

/** `c` évite-t-il tout `e` ? DPG 34 l.201 */
export const eviteToujours = (c: Combatant, e: CeQuiSEvite, cat: Catalogue): boolean =>
  passiveMods(c, cat).some(({ op }) => op.op === 'premierEvite' && op.periode === 'toujours' && vise(op, e));

/** `c` évite-t-il `e`, le premier d'une période où un passif du porteur l'évite ? Si oui, la période le compte, et
 *  celle de l'aube dissipe l'effet qui l'évitait. Mute `c`. RM 48 l.153 */
export function eviterLePremier(c: Combatant, e: CeQuiSEvite, cat: Catalogue): boolean {
  for (const { op } of passiveMods(c, cat)) {
    if (op.op !== 'premierEvite' || !vise(op, e)) continue;
    if (op.periode === 'toujours') return true;
    const champ = COMPTE_DE_LA_PERIODE[op.periode];
    if (c[champ]?.includes(cle(e))) continue;
    c[champ] = [...(c[champ] ?? []), cle(e)];
    if (op.periode === 'aube') removeActiveEffects(c, (a) => !!a.passive?.includes(op), [], cat);
    return true;
  }
  return false;
}
