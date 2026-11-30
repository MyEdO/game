/**
 * Ops du MONDE : des ops sans cible `Combatant`, que le noyau retire de la liste qui les porte, joue une fois sur l'état
 * du monde, puis rend le reste à `applyOps` (qui les laisse inertes). Composé par la feuille de scène `ops`
 * (`noyau/combatEffects.ts`) et par la rangée du Tableau des Événements (`noyau/interludeFlow.ts`).
 * MDG 15 l.245-247, l.253, l.256, l.259, l.263 ; LDB 22
 */
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { Referent } from '../engine/formule';
import type { RNG } from '../engine/dice';
import { estOpDeLaBourseDuGroupe, estOpDIntermede, estOpDuMarche, estOpDuPaiementEnObjets, resolveFormula, type GameOp } from '../engine/ops';
import { nomDeSource } from '../engine/faits';
import { fromBrass, formatMoney, toBrass } from '../engine/money';
import { mouvementDeLaBourseDuGroupe, partyMoneyTotal, payerEnObjets } from './bourseFlow';
import { alterLeMarche } from './portFlow';
import { jouerLOpDIntermede } from './opsDIntermede';
import { t } from '../i18n';

/** Op du MONDE : de la bourse du groupe, du paiement en objets du groupe, du marché d'un port ou de l'intermède. */
export const estOpDuMonde = (o: GameOp): boolean => estOpDeLaBourseDuGroupe(o) || estOpDuPaiementEnObjets(o) || estOpDuMarche(o) || estOpDIntermede(o);

/** Ce que l'appelant sait de la liste qui porte les ops : son libellé, son dé, le référent de ses quantités, les héros
 *  qu'elle vise, et la rangée de table qui l'a tirée (`source`, id stable), s'il en est une. */
export interface ContexteDuMonde {
  label?: string;
  rng: RNG;
  referent: () => Referent | Combatant;
  heros: () => readonly string[];
  source?: string;
}

/** Joue les ops du MONDE de `ops`, une fois chacune, et rend le reste (à appliquer aux cibles) et les lignes du journal. */
export function jouerLesOpsDuMonde(get: Get, set: Set, ops: readonly GameOp[], ctx: ContexteDuMonde): { reste: GameOp[]; lignes: string[] } {
  const lignes = ops.filter(estOpDuMonde).flatMap((o) => jouerLOpDuMonde(get, set, o, ctx));
  return { reste: ops.filter((o) => !estOpDuMonde(o)), lignes };
}

function jouerLOpDuMonde(get: Get, set: Set, o: GameOp, ctx: ContexteDuMonde): string[] {
  if (estOpDIntermede(o)) return jouerLOpDIntermede(get, set, o, ctx.heros(), ctx.source);
  if (estOpDuMarche(o)) {
    const ref = ctx.referent();
    return alterLeMarche(get, set, o, nomDeSource({ label: ctx.label }), (f) => Math.max(0, Math.round(resolveFormula(f, ref, ctx.rng))), ctx.rng);
  }
  if (estOpDuPaiementEnObjets(o)) return [payerEnObjets(get, set, o.objet.id, o.count)];
  if (!estOpDeLaBourseDuGroupe(o)) return [];
  const avant = toBrass(partyMoneyTotal(get));
  mouvementDeLaBourseDuGroupe(get, set, Math.round(resolveFormula(o.montant.brass, ctx.referent(), ctx.rng)));
  const delta = toBrass(partyMoneyTotal(get)) - avant;
  return delta ? [t('eff.bourseDuGroupe', { sens: delta > 0 ? '+' : '−', montant: formatMoney(fromBrass(Math.abs(delta))) })] : [];
}
