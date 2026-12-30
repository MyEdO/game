/** Des galeries où le hasard fait des rencontres : le socle des scénarios des égouts de Middenheim et de Karak Skygg.
 *  PDTC 63 l.51 ; LRC 093 l.17-19 ; MyEdO/game#6595 */
import { buildScene, flowFromEffects, type Catalogue, type FlowDeScene, type GameOp, type MapSpec, type Scene } from '../../../src/noyau';

type TableTiree = NonNullable<Extract<GameOp, { op: 'tirageCommun' }>['table']>;

/** Un tirage sur la table `table`, `chance` fois sur cent ou à coup sûr. */
export const tirage = (table: TableTiree, chance?: number): FlowDeScene =>
  flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'tirageCommun', table, target: 'heros', ...(chance !== undefined && { chance }) }] }]);

interface Galeries extends Pick<MapSpec, 'id' | 'label' | 'size' | 'startMessage' | 'entities' | 'dialogues' | 'heroStart' | 'legend'> {
  plan: string[];
  /** Les colonnes qui font chacune une rencontre, et son tirage. */
  passages: number[];
  rencontre: FlowDeScene;
  /** Les bouts d'où une bande survient, et ce que la rencontre porte avec elle. */
  bouts: Record<string, [number, number]>;
  bande: Pick<NonNullable<MapSpec['encounters']>[number], 'deroute' | 'auRound'>;
}

/** La scène de galeries d'ouest en est : franchir chaque passage tire une rencontre, dont la bande entre par le bout le plus proche. */
export const construireGaleries = ({ plan, passages, rencontre, bouts, bande, ...spec }: Galeries, cat: Catalogue): Scene => buildScene({
  terrain: 'pierre', ambiance: 'interieur', levels: { z0: plan.join('\n') }, entryPoints: bouts, ...spec,
  triggers: passages.map((x, i) => ({ id: `passage-${i + 1}`, rect: { x, y: 0, w: 1, h: spec.size[1] }, once: true, flow: rencontre })),
  encounters: Object.keys(bouts).map((id) => ({ id: `bande-${id}`, enemies: [], adversaire: { id }, ...bande })),
}, cat);
