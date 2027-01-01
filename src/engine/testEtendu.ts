/** Le cumul d'un Test ÉTENDU : le pas d'un Round et la suite de ses Rounds. PUR. LDB 12 l.170-185 ; CRB 076 l.111-113 */
import type { TestPolicy } from './testPolicy';

/** Un Round d'un Test ÉTENDU ; `sl` est le DR que le Round apporte au cumul, planché par `policy.etendu.drMinimum`
 *  (`isDouble` : le double du jet du Round, plancher `policy.paliers.stupefiant` sous `policy.etendu.critique`), `total` le cumul que garde le Round
 *  suivant, réglés par `policy.etendu` : un cumul sous 0 `repart` de 0 ou `echoue`, et garde ce que dit sa `rupture`, d'où il `repart` si l'acquis reste ; `drDouble`, le DR
 *  d'une réussite s'ajoute deux fois. LDB 12 l.170-185 ; CRB 076 l.111-113 ; CRB 021 l.608 */
export function extendedTestStep(
  prev: number,
  r: { success: boolean; sl: number; isDouble: boolean; drDouble?: boolean },
  drCible: number,
  policy: TestPolicy,
): { total: number; done: boolean; repart: boolean; echoue: boolean; sl: number } {
  const plancher = r.isDouble && policy.etendu.critique ? policy.paliers.stupefiant : 1;
  const compte = policy.etendu.drMinimum ? (r.success ? Math.max(plancher, r.sl) : Math.min(-plancher, r.sl)) : r.sl;
  const sl = r.drDouble && r.success ? 2 * compte : compte;
  const brut = prev + sl;
  if (policy.etendu.sousZero === 'echoue') {
    const echoue = brut < 0;
    const acquis = policy.etendu.rupture === 'acquis';
    return { total: echoue ? (acquis ? prev : 0) : brut, done: brut >= drCible, repart: echoue && acquis, echoue, sl };
  }
  const total = Math.max(0, brut);
  return { total, done: total >= drCible, repart: brut < 0, echoue: false, sl };
}

/** Les Rounds `jets` d'un Test étendu, dans l'ordre, depuis `prev` : le Test s'arrête à la cible ou à l'échec ; `cloture`,
 *  l'indice dans `jets` du jet qui atteint la cible, absent quand aucun ne l'atteint. LDB 12 l.170-185 ; CRB 076 l.111-113 */
export function extendedTestSteps(
  prev: number,
  jets: readonly Parameters<typeof extendedTestStep>[1][],
  drCible: number,
  policy: TestPolicy,
): { total: number; done: boolean; repart: boolean; echoue: boolean; cloture?: number } {
  let cur = { total: prev, done: prev >= drCible, repart: false, echoue: false };
  let cloture: number | undefined;
  jets.forEach((r, i) => {
    if (cur.done || cur.echoue) return;
    cur = extendedTestStep(cur.total, r, drCible, policy);
    if (cur.done) cloture = i;
  });
  return { total: cur.total, done: cur.done, repart: cur.repart, echoue: cur.echoue, ...(cloture === undefined ? {} : { cloture }) };
}
