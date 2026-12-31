/** La place à bord que vise un geste du registre d'actions. */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { ActionCtx } from './actionRegistry';
import { refusDEntrer } from './entree';
import { inBattleId } from './monde/combatants';
import { posteDeLaBataille } from './monde/shipPostes';
import { embarqueSurLEau, placeAPrendre } from './stationABord';

/** La place que vise la case de `ctx`, station d'un véhicule ou pièce qui nomme la sienne (`placeAPrendre`), ou son refus d'embarquer (`refusDEntrer`). EW 16 l.11-15, l.31 ; VDM 61 l.21 */
export function placeVisee(ctx: ActionCtx): ReturnType<typeof placeAPrendre> | undefined {
  const cat = catalogueDu(ctx);
  const { posteUid, shipId, stationId } = ctx.args ?? {};
  const piece = posteUid === undefined ? undefined : posteDeLaBataille(posteUid, ctx.battle.combatants);
  const vehicule = piece?.porteur ?? inBattleId(ctx.battle, shipId);
  const station = entreeDe('stations', piece ? piece.poste.station?.id : stationId, cat);
  if (!vehicule || !station) return undefined;
  const refus = ctx.state && embarqueSurLEau(ctx.active, vehicule, cat) ? refusDEntrer(ctx.state, 'eaux', [ctx.active]) : null;
  return refus ? { refus } : placeAPrendre({ possessions: ctx.state?.possessions ?? [] }, ctx.battle, ctx.scene, ctx.active, { vehicule, station }, cat, piece?.poste);
}
