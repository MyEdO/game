/** L'AGRÉGAT D'UNE BANDE : les jets de ses participants réduits à l'issue unique de l'étape. MDG 72 l.15, l.50 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { sommeDesModificateursDR } from '../engine/types';
import type { CascadeStep, CascadeRoll, BatchParticipant, CascadeAggregate } from './pendings/cascade';
import { issueAgregee } from '../engine/tests';
import { tablesPosees } from './tablesPosees';

/** Agrège les jets d'une étape À PARTICIPANTS PRÊTE en un `CascadeRoll` scalaire — GÉNÉRIQUE (aucun
 *  concept de domaine) : `best` = le meilleur DR l'emporte ; `tous` = réussi si chaque participant réussit, au
 *  pire DR ; `compter` = réussi si chaque participant réussit, au nombre de réussites ; `unSuffit` = réussi si l'un d'eux réussit, au meilleur DR ; `summed-dr` (défaut) = Σ des DR (les
 *  participants `essential` comptent DOUBLE, MDG 72 l.15) + `flatDR` (modificateur plat versé par le
 *  flux), plafonné à `capTo` s'il est fourni (plafond CHIFFRÉ par le flux — Manque de bras MDG 72 l.50) ;
 *  `opposed` = ce total net d'`opposeSl`. Le SEUIL de succès du total sommé est `successOf`, injecté par
 *  le flux propriétaire (naval : `crewTestSuccess`) ; absent = ≥ 1. PUR, aucun concept de domaine.
 */
export function aggregateBatchRolls(
  parts: BatchParticipant[],
  aggregate: CascadeAggregate = 'summed-dr',
  opts: { flatDR?: number; capTo?: number; opposeSl?: number; successOf?: (sl: number) => boolean } = {},
): { sl: number; success: boolean } {
  if (aggregate === 'best') {
    const sl = parts.reduce((m, p) => (p.result && p.result.sl > m ? p.result.sl : m), -Infinity);
    const best = Number.isFinite(sl) ? sl : 0;
    return { sl: best, success: best > 0 };
  }
  if (aggregate === 'tous') {
    const sl = parts.reduce((m, p) => Math.min(m, p.result?.sl ?? 0), Infinity);
    return { sl, success: parts.every((p) => p.result?.success === true) };
  }
  if (aggregate === 'compter') {
    const reussites = parts.filter((p) => p.result?.success === true).length;
    return { sl: reussites, success: reussites === parts.length };
  }
  if (aggregate === 'unSuffit') {
    const sl = parts.reduce((m, p) => Math.max(m, p.result?.sl ?? 0), -Infinity);
    return { sl, success: parts.some((p) => p.result?.success === true) };
  }
  let total = opts.flatDR ?? 0;
  for (const p of parts) if (p.result) total += p.essential ? p.result.sl * 2 : p.result.sl;
  if (opts.capTo != null && total > opts.capTo) total = opts.capTo;
  if (aggregate === 'opposed') { const sl = total - (opts.opposeSl ?? 0); return { sl, success: sl > 0 }; }
  return { sl: total, success: (opts.successOf ?? ((n: number) => n >= 1))(total) };
}

/** Agrège une étape « batch » PRÊTE (`stepReady`) en un `CascadeRoll` scalaire — même vocabulaire
 *  `result` qu'une étape mono, pour que l'applier `applierDe(kind)` reste kind-agnostique du
 *  nombre de contributeurs (seam de jet #275 Décision 4 cran 1). Les paramètres de formule vivent en
 *  `meta` NEUTRE (`aggregateFlatDR`/`aggregateDRMods`/`aggregateCapTo`/`aggregateOpposeSl`/`aggregateSuccessRule`), versés
 *  à la construction. L'étape porte l'ID du prédicat (`TablesDuJeu.reglesDeSucces`), jamais la
 *  fonction : un pending est snapshoté en JSON (sauvegarde, coop). Un id de règle de succès INCONNU
 *  jette (fail-closed) : retomber en silence sur le seuil générique appliquerait à un domaine un seuil
 *  qui n'est pas le sien. */
export function aggregateBatchStep(step: CascadeStep, cat: Catalogue): CascadeRoll {
  const meta = step.meta;
  const flatDR = (typeof meta?.aggregateFlatDR === 'number' ? meta.aggregateFlatDR : 0) + sommeDesModificateursDR(meta?.aggregateDRMods);
  const capTo = typeof meta?.aggregateCapTo === 'number' ? meta.aggregateCapTo : undefined;
  const opposeSl = typeof meta?.aggregateOpposeSl === 'number' ? meta.aggregateOpposeSl : 0;
  const ruleId = typeof meta?.aggregateSuccessRule === 'string' ? meta.aggregateSuccessRule : undefined;
  const regleDeSucces = ruleId ? tablesPosees().reglesDeSucces[ruleId] : undefined;
  if (ruleId && !regleDeSucces) throw new Error(`aggregateBatchStep : règle de succès « ${ruleId} » absente des tables (\`reglesDeSucces\`).`);
  const successOf = regleDeSucces ? (sl: number) => regleDeSucces(sl, cat) : undefined;
  const { sl, success } = aggregateBatchRolls(step.participants!, step.aggregate ?? 'summed-dr', { flatDR, capTo, opposeSl, successOf });
  return { roll: 0, target: 0, ...issueAgregee(sl, success) };
}
