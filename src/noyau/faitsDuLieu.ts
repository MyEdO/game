/**
 * LES FAITS DU LIEU où se tient un corps, que lisent les Conditions du lieu et de l'arène (`FaitsDuLieu`,
 * `src/engine/flowCore.ts`) : chacun calculé à la première Condition qui le demande, sur l'état du moment.
 */
import type { FaitsDuLieu, ConditionCtx } from '../engine/flowCore';
import { catalogueDu } from '../engine/catalogueDu';
import { isOutOfAction } from '../engine/conditions';
import { isEngaged } from '../engine/engagement';
import { distanceEntre } from '../engine/grid';
import type { CirconstancesDeLaMagie } from '../engine/magieDesObjets';
import { apercoit } from '../engine/perception';
import { campOf } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { conditionCtxDe, type EtatDesConditions } from './bourseFlow';
import { placeDuHeros, porteurDuFlow } from './compagnies';
import type { EtatDeJeu } from './etat';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { smokeOf } from './monde/combatGeometry';
import { tileSeenByFoe } from './monde/lineOfSight';
import { estUnEspaceClos } from './monde/path';
import { sourcesEnVue } from './monde/porteurs';
import { isIndoor } from './monde/scene';
import { terrainSousLeCorps } from './monde/spawn';
import { eclairageDeLaCase } from './monde/vision';
import { caseDuRegard, sceneLightField, type VisionInput } from './visionState';
import { ouSeTient } from './worldMap';

/** La tranche d'état que lisent les faits du lieu : le monde, et ce qui décide de la vue. */
export type EtatDuLieu = EtatDesConditions & VisionInput & Pick<EtatDeJeu, 'battle' | 'travelPlan' | 'tourDeCampagne' | 'worldMap'>;

/** L'heure, et si le groupe est en plein air : en voyage hors d'un combat, ou là où aucune scène n'est un intérieur. ADE II 04 l.167 */
export const circonstancesDuGroupe = (s: Pick<EtatDeJeu, 'gameTime' | 'travelPlan' | 'battle' | 'scene'>): CirconstancesDeLaMagie =>
  ({ gameTime: s.gameTime, pleinAir: (s.travelPlan !== null && !s.battle) || !s.scene || !isIndoor(s.scene) });

/** Le monde (`conditionCtxDe`) et le lieu de chaque corps, lus sur l'état que rend `get`. L'éclairage est celui de la
 *  case, quel que soit le regard ; les milieux, ceux du site où se tient la compagnie du corps. LDB 16 l.54-56 ;
 *  LDB 21 l.35 ; LDB 10 l.19 ; ADE II 04 l.367 ; VDM 12 l.147 */
export function faitsDuLieu(get: () => EtatDuLieu): { readonly monde: ConditionCtx['monde']; readonly duCorps: (c: Combatant) => FaitsDuLieu } {
  const adversaires = (s: EtatDuLieu, c: Combatant): Combatant[] =>
    (s.battle && c.pos ? s.battle.combatants.filter((e) => campOf(e) !== campOf(c) && !isOutOfAction(e, catalogueDu(s)) && e.pos) : []);
  // Un héros placé hors du groupe n'est pas sur la scène.
  const caseDuCorps = (s: EtatDuLieu, c: Combatant) => (!s.battle && (placeDuHeros(s, c.id)?.ou ?? 'groupe') !== 'groupe' ? undefined : caseDuRegard(s, c));
  return {
    get monde() { return conditionCtxDe(get()).monde; },
    duCorps: (c) => ({
      get eclairage() {
        const s = get();
        const cat = catalogueDu(s);
        const pos = s.scene && caseDuCorps(s, c);
        return pos ? eclairageDeLaCase(pos, sceneLightField(s, cat).light, null, cat) : undefined;
      },
      get terrain() {
        const s = get();
        const pos = caseDuCorps(s, c);
        return s.scene && pos ? terrainSousLeCorps(s.scene, pos, catalogueDu(s)) : undefined;
      },
      get pleinAir() { return circonstancesDuGroupe(get()).pleinAir; },
      get milieux() {
        const s = get();
        return milieuxAuSite(s.worldMap, ouSeTient(s, porteurDuFlow(s, c.id)?.compagnie), catalogueDu(s));
      },
      get enEspaceClos() {
        const s = get();
        return !!s.scene && estUnEspaceClos(s.scene, c.pos ?? s.partyPos, catalogueDu(s));
      },
      get foeInLoS() {
        const s = get();
        const cat = catalogueDu(s);
        return !!s.battle && !!s.scene && !!c.pos
          && !sourcesEnVue(s.battle, s.scene, c, (f) => campOf(f) !== campOf(c) && !isOutOfAction(f, cat), cat).next().done;
      },
      get hiddenFromFoes() {
        const s = get();
        const foes = adversaires(s, c);
        return !!s.scene && foes.length > 0 && !foes.some((f) => apercoit(f, c, catalogueDu(s)) && tileSeenByFoe(s.scene!, [f], c.pos!, smokeOf(s.battle!, f, catalogueDu(s)), catalogueDu(s)));
      },
      get engaged() {
        const s = get();
        return !!s.battle && isEngaged(c, s.battle.combatants, catalogueDu(s));
      },
      get nearestFoeDist() {
        const s = get();
        return Math.min(...adversaires(s, c).map((e) => distanceEntre(echelleDe(s.scene), c.pos!, e.pos!)));
      },
    }),
  };
}
