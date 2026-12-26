/**
 * GESTE qu'un effet offre à son porteur tant qu'il dure : un Flow joué à son gré pour une Action, un Mouvement ou un geste
 * gratuit (`ActiveEffect.gesteOffert`, op `gesteOffert`), offert par source. MSRC 04 l.211 ; LDB 47 l.192 ; LDB 48 l.100 ; VDM 10 l.398 ; RM 48 l.83
 */
import { walkFlow, type Flow } from './flowCore';
import type { RaisonDuRefus } from './journal';
import { castBlockedBy, TEST_DE_PRIERE } from './magic';
import { nomDe } from './nom';
import type { CodexTarget } from './ruleRefs';
import { memeSource } from './suspension';
import type { IssueDeTest } from './issueDeTest';
import { viseLeTest } from './talentsPossedes';
import { getTestPolicy } from './testPolicy';
import { extendedTestStep } from './tests';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { effectRef, type ActiveEffect, type Combatant } from './types';

/** Un geste porté : sa source (`ref`), l'id qui la désigne (`<catégorie>/<id>`), l'effet qui le porte et la minute de jeu où un
 *  geste résolu le laisse rejouer (`rouvre`). */
export interface GesteOffertPorte { id: string; ref: CodexTarget; effet: ActiveEffect & Required<Pick<ActiveEffect, 'gesteOffert'>>; rouvre?: number }

/** Le Flow `flow` d'un geste agit-il sur les cibles du Sort qui l'offre (`on: 'ciblesDuSort'`) ? LDB 49 l.43 */
export const viseLesCiblesDuSort = (flow: Flow): boolean =>
  !walkFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.on === 'ciblesDuSort' ? 'stop' : undefined));

/** Le temps qu'il reste à l'effet, de ses Rounds à l'horloge, puis sans fin. */
const reste = ({ duration: d }: ActiveEffect): readonly [number, number] =>
  d.scale === 'rounds' || d.scale === 'tours' ? [0, d.left] : d.scale === 'clock' ? [1, d.until] : [2, 0];
const dureAutant = (a: ActiveEffect, b: ActiveEffect): boolean => {
  const [ea, ra] = reste(a), [eb, rb] = reste(b);
  return ea === eb ? ra >= rb : ea > eb;
};

/** Les gestes qu'offrent les effets de `c`, un par source : celui de l'effet qui dure le plus longtemps. */
export function gestesDesEffets(c: Pick<Combatant, 'activeEffects'>): GesteOffertPorte[] {
  const parSource = new Map<string, GesteOffertPorte>();
  for (const e of c.activeEffects ?? []) {
    const ref = effectRef(e);
    if (!e.gesteOffert || !ref) continue;
    const id = `${ref.category}/${ref.id}`;
    const deja = parSource.get(id);
    const rouvre = Math.max(deja?.rouvre ?? -Infinity, e.gesteOffert.rouvre ?? -Infinity);
    const retenu = deja && dureAutant(deja.effet, e) ? deja : { id, ref, effet: { ...e, gesteOffert: e.gesteOffert } };
    parSource.set(id, { ...retenu, ...(rouvre > -Infinity ? { rouvre } : {}) });
  }
  return [...parSource.values()];
}

/** Consigne sur `c` que le geste de `ref` est résolu : aucun autre avant la minute `rouvre`. MSRC 04 l.211 */
export function fermerLeGesteOffert(c: Pick<Combatant, 'activeEffects'>, ref: CodexTarget, rouvre: number): void {
  for (const e of c.activeEffects ?? []) if (e.gesteOffert && memeSource(effectRef(e), ref)) e.gesteOffert = { ...e.gesteOffert, rouvre };
}

/** Ajoute au total des gestes à cumul de `ref` le pas du Test étendu d'issue `issue` (`extendedTestStep`), sans échec sous 0 ; un geste
 *  dont le total atteint sa cible quitte `c`, son effet gardant à jouer ce qu'il déclenche (`flowAtExpiry`). RM 48 l.83 ; LDB 12 l.170-185 */
export function cumulerLeGesteOffert(c: Pick<Combatant, 'activeEffects'>, ref: CodexTarget, issue: Pick<IssueDeTest, 'reussi' | 'sl'>, cat: Catalogue): void {
  const { etendu, ...policy } = getTestPolicy(cat);
  c.activeEffects = c.activeEffects?.filter((e) => {
    const cumul = e.gesteOffert?.cumul;
    if (!e.gesteOffert || !cumul || !memeSource(effectRef(e), ref)) return true;
    const { total, done } = extendedTestStep(cumul.total, { success: issue.reussi, sl: issue.sl, isDouble: false }, cumul.cible, { ...policy, etendu: { ...etendu, sousZero: 'repart' } });
    e.gesteOffert = { ...e.gesteOffert, cumul: { ...cumul, total } };
    if (done) e.flowAtExpiry = cumul.atteint;
    return !done;
  });
}

/** Consigne sur `c` que le geste gratuit de `ref` est joué au Round `round` : un par Round. LDB 13 l.106 */
export function consignerLeGesteGratuit(c: Pick<Combatant, 'activeEffects'>, ref: CodexTarget, round: number): void {
  for (const e of c.activeEffects ?? []) if (e.gesteOffert && memeSource(effectRef(e), ref)) e.gesteOffert = { ...e.gesteOffert, joueAuRound: round };
}

/** Pourquoi `c` ne peut pas jouer à la minute `now`, au Round `round` d'un combat, le geste de la source `id` ; `undefined` s'il
 *  le peut. MSRC 04 l.211 ; LDB 13 l.106 ; LDB 40 l.60-65 */
export function refusDuGesteOffert(c: Combatant, id: string | undefined, now: number, cat: Catalogue, round?: number): RaisonDuRefus | undefined {
  const porte = gestesDesEffets(c).find((r) => r.id === id);
  if (!porte) return { motif: 'effetSansGesteOffert' };
  const { rouvre, effet: { gesteOffert: { flow, joueAuRound } } } = porte;
  if (rouvre !== undefined && rouvre > now) return { motif: 'gesteOffertFerme', rouvre };
  if (round !== undefined && joueAuRound === round) return { motif: 'gesteOffertJoue' };
  const interdit = flow.kind === 'test' && viseLeTest(TEST_DE_PRIERE, flow.test, cat) ? castBlockedBy(c, TEST_DE_PRIERE.skill.id, cat) : null;
  return interdit === null ? undefined : { motif: 'priereBloquee', qui: nomDe(c), par: dataLabel(interdit) };
}
