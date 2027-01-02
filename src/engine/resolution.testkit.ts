import type { FeuilleDeBoucle, FlowDeBoucle, ResolutionDActivite } from '../data/schemas/grammaire/resolutionDActivite';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { StageOutcome } from './resolutionDActivite';

type TestDeResolution = Extract<ResolutionDActivite, { kind: 'test' }>['test'];
/** Ce qu'une branche donne : des ops à son héros, un effet de boucle, un Flow. */
export type Donne = GameOp[] | FeuilleDeBoucle | FlowDeBoucle;

/** L'État Exténué que l'échec d'une Activité de voyage donne. EDOC 053 l.7 */
export const EXTENUE: GameOp = { op: 'condition', id: { id: 'extenue' }, value: 1 };

const enFlow = (d: Donne): FlowDeBoucle => (Array.isArray(d) ? { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: d } } : 'kind' in d ? d : { kind: 'effet', effet: d });

/** La branche qui joue `donne` dans l'ordre. */
export function branche(...donne: Donne[]): FlowDeBoucle {
  const etapes = donne.map(enFlow);
  return etapes.length === 1 ? etapes[0] : { kind: 'sequence', etapes };
}

/** L'issue d'Étape `issue`. */
export const etape = (issue: StageOutcome): FeuilleDeBoucle => ({ type: 'compterALEtape', issue });

/** La résolution du Test `test`, ce que donne chaque issue. */
export const resolution = (test: TestDeResolution, reussite: Donne[] = [], echec: Donne[] = []): ResolutionDActivite =>
  ({ kind: 'test', test, reussite: branche(...reussite), echec: branche(...echec) }) as ResolutionDActivite;

/** La résolution d'une Activité sans Test, qui donne `donne` d'office. */
export const doffice = (...donne: Donne[]): ResolutionDActivite => branche(...donne) as ResolutionDActivite;

/** Sous `condition`, `alors` ; sinon `sinon`. */
export const si = (condition: Condition, alors: Donne, sinon?: Donne): FlowDeBoucle =>
  ({ kind: 'si', condition, alors: enFlow(alors), ...(sinon ? { sinon: enFlow(sinon) } : {}) });
