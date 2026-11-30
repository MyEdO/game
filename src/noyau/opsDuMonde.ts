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
import {
  demandesDeDesDuMonde,
  estOpDeLaBourseDuGroupe,
  estOpDIntermede,
  estOpDeTirageDeDivinite,
  estOpDuMarche,
  estOpDuPaiementEnObjets,
  resolveFormula,
  type GameOp,
} from '../engine/ops';
import { nomDeSource } from '../engine/faits';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { fromBrass, formatMoney, toBrass } from '../engine/money';
import { mouvementDeLaBourseDuGroupe, partyMoneyTotal, payerEnObjets } from './bourseFlow';
import { alterLeMarche } from './portFlow';
import { jouerLOpDIntermede } from './opsDIntermede';
import { applyEffects, jouerFlowEntier, ouvrirLeDeDuMonde } from './combatEffects';
import { priestCult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';

/** Op du MONDE : de la bourse du groupe, du paiement en objets du groupe, du marché d'un port, de l'intermède ou du dieu
 *  tiré. */
export const estOpDuMonde = (o: GameOp): boolean =>
  estOpDeLaBourseDuGroupe(o) || estOpDuPaiementEnObjets(o) || estOpDuMarche(o) || estOpDIntermede(o) || estOpDeTirageDeDivinite(o);

/** Ce que l'appelant sait de la liste qui porte les ops : son libellé, son dé, le référent de ses quantités, les héros
 *  qu'elle vise, la rangée de table qui l'a tirée (`source`, id stable), s'il en est une, et les dés déjà tombés à la
 *  porte pour ses ops (`des`, par `cleDeDe`). */
export interface ContexteDuMonde {
  label?: string;
  rng: RNG;
  referent: () => Referent | Combatant;
  heros: () => readonly string[];
  source?: string;
  des?: ReadonlyMap<string, number>;
}

type LigneDuMonde = string | EntreeDuJournal;

/** Joue les ops du MONDE de `ops`, une fois chacune, et rend le reste (à appliquer aux cibles) et les lignes du journal.
 *  Une op qui demande un dé à la porte (`demandesDeDesDuMonde`) non encore tombé l'ouvre (`ouvrirLeDeDuMonde`) et se
 *  joue à sa chute. #1508 */
export function jouerLesOpsDuMonde(get: Get, set: Set, ops: readonly GameOp[], ctx: ContexteDuMonde): { reste: GameOp[]; lignes: LigneDuMonde[] } {
  const lignes = ops.filter(estOpDuMonde).flatMap((o) => {
    const demande = demandesDeDesDuMonde([o]).find((d) => !ctx.des?.has(d.cle));
    if (demande) { ouvrirLeDeDuMonde(set, o, ctx, demande); return []; }
    return jouerLOpDuMonde(get, set, o, ctx);
  });
  return { reste: ops.filter((o) => !estOpDuMonde(o)), lignes };
}

function jouerLOpDuMonde(get: Get, set: Set, o: GameOp, ctx: ContexteDuMonde): LigneDuMonde[] {
  if (estOpDeTirageDeDivinite(o)) return jouerLeTirageDeDivinite(get, set, o, ctx);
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

/** Le dieu tiré par le dé posé (`des`, clé de `demandesDeDesDuMonde`) parmi les dieux de l'op ; ses ops jouées sur chaque
 *  héros visé voué à ce dieu (`priestCult`). CRB 046 l.9 */
function jouerLeTirageDeDivinite(get: Get, set: Set, o: Extract<GameOp, { op: 'tirageDeDivinite' }>, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const [demande] = demandesDeDesDuMonde([o]);
  const dieu = o.dieux[ctx.des!.get(demande.cle)! - 1];
  const devots = get().party.filter((h) => !h.dead && ctx.heros().includes(h.id) && priestCult(h) === dieu);
  for (const h of devots) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: o.ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId: h.id, ...(ctx.source ? { source: ctx.source } : {}) }));
  return [entreeDeDonnee({ category: 'gods', id: dieu }, { nature: 'diviniteTiree', devots: devots.map(nomDe) })];
}
