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
import { directionVers } from '../geometry/dir8';
import { echelleDe } from '../geometry/grid';
import { conditionCtxDe, type EtatDesConditions } from './bourseFlow';
import { placeDuHeros, porteurDuFlow } from './compagnies';
import type { EtatDeJeu } from './etat';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { isFlankOrRear, smokeOf } from './monde/combatGeometry';
import { cibleDegagee, makeLosMemo, tileSeenByFoe } from './monde/lineOfSight';
import { estUnEspaceClos, type Pt } from './monde/path';
import { sourcesEnVue } from './monde/porteurs';
import { isIndoor } from './monde/scene';
import { terrainSousLeCorps } from './monde/spawn';
import { eclairageDeLaCase } from './monde/vision';
import { capEnCombat } from './planDeNavire';
import { caseDuRegard, sceneLightField, type VisionInput } from './visionState';
import { ouSeTient } from './worldMap';

/** La tranche d'état que lisent les faits du lieu : le monde, et ce qui décide de la vue. */
export type EtatDuLieu = EtatDesConditions & VisionInput & Pick<EtatDeJeu, 'battle' | 'travelPlan' | 'tourDeCampagne' | 'worldMap'> & Partial<Pick<EtatDeJeu, 'facing'>>;

/** L'heure, et si le groupe est en plein air : en voyage hors d'un combat, ou là où aucune scène n'est un intérieur. ADE II 04 l.167 */
export const circonstancesDuGroupe = (s: Pick<EtatDeJeu, 'gameTime' | 'travelPlan' | 'battle' | 'scene'>): CirconstancesDeLaMagie =>
  ({ gameTime: s.gameTime, pleinAir: (s.travelPlan !== null && !s.battle) || !s.scene || !isIndoor(s.scene) });

/** Le monde (`conditionCtxDe`) et le lieu de chaque corps, lus sur l'état que rend `get`. L'éclairage est celui de la
 *  case, quel que soit le regard ; les milieux, ceux du site où se tient la compagnie du corps. LDB 16 l.54-56 ;
 *  LDB 21 l.35 ; LDB 10 l.19 ; ADE II 04 l.367 ; VDM 12 l.147
 *  `visee` : le lanceur et le point du sort en jeu, que lit `regarde`. */
export function faitsDuLieu(get: () => EtatDuLieu): { readonly monde: ConditionCtx['monde']; readonly duCorps: (c: Combatant, visee?: { lanceur?: Combatant; point?: Pt }) => FaitsDuLieu } {
  const adversaires = (s: EtatDuLieu, c: Combatant): Combatant[] =>
    (s.battle && c.pos ? s.battle.combatants.filter((e) => campOf(e) !== campOf(c) && !isOutOfAction(e, catalogueDu(s)) && e.pos) : []);
  // Hors combat, un héros placé hors du groupe n'est pas sur la scène, ni sa bête ; un PNJ s'y tient à sa case.
  const caseDuCorps = (s: EtatDuLieu, c: Combatant): Pt | undefined => {
    if (s.battle) return caseDuRegard(s, c);
    const enScene = s.scene?.entities.find((e) => e.id === c.id);
    if (enScene) return { ...enScene.pos, z: enScene.z };
    const placee = placeDuHeros(s, s.possessions?.find((p) => p.uid === c.id)?.ownerId ?? c.id);
    return (placee?.ou ?? 'groupe') === 'groupe' ? caseDuRegard(s, c) : undefined;
  };
  return {
    get monde() { return conditionCtxDe(get()).monde; },
    duCorps: (c, visee) => ({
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
      regarde: (vers) => {
        const s = get();
        const cat = catalogueDu(s);
        const lanceur = vers === 'caster' ? visee?.lanceur : undefined;
        const de = caseDuCorps(s, c), but = lanceur ? caseDuCorps(s, lanceur) : visee?.point;
        if (!s.scene || !de || !but || (lanceur && !apercoit(c, lanceur, cat))) return false;
        if (de.x === but.x && de.y === but.y) return true;
        const { clear } = makeLosMemo(s.scene, s.battle ? smokeOf(s.battle, c, cat) : [], cat);
        const cap = capEnCombat(s, c.id);
        return (lanceur ? cibleDegagee(s.scene, de, { ...lanceur, pos: but }, clear, cat) : clear(de, but))
          && !(cap && isFlankOrRear(cap, directionVers(de, but, echelleDe(s.scene))));
      },
    }),
  };
}
