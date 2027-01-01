import type { FlowTest } from './flowCore';
import type { DrsDuCtx } from './formule';

/** Le DR qui bat un Test d'Incantation à `dr` DR. CRB 071 l.527, l.565-571 */
export const drQuiBatLIncantation = (dr: number): number => dr + 1;

/** Le Test `ft` au DR qui bat l'Incantation de `drDIncantation` DR quand il s'y oppose (`contre`). CRB 071 l.527 */
export const contreLIncantation = (ft: FlowTest, { drDIncantation: dr }: Pick<DrsDuCtx, 'drDIncantation'> = {}): FlowTest =>
  (ft.contre && dr !== undefined ? { ...ft, drRequis: drQuiBatLIncantation(dr) } : ft);
