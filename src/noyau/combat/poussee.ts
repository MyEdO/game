/** La poussée d'un corps ou d'un décor par un effet (`OpsCtx.onPoussee`). */

import type { Get, Set as SetFn } from '../flowTypes';
import type { OpsCtx } from '../../engine/ops/contexte';
import { poserLeRecul, reveillerAuContact } from './coup';
import { corpsQuiRecule } from '../mount';
import { decorVise, sansLeDecor } from '../monde/decorVise';
import { estSuspendu, inBattleId } from '../monde/combatants';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { footprintN, footprintsOverlap, porteParLaScene } from '../monde/footprint';
import { pousserLeDecor, quiRetientLeDecor, sensDuCourant, sensDuPlusProche } from './crochets';
import { runCombatFlow } from './triggeredTest';
import { nomDe } from '../../engine/nom';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { EMPTY_FLOW } from '../../engine/flowCore';
import { caseOuSeTient } from '../visionState';
import { casesDansLaPortee } from '../../engine/grid';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { moveEnv, caseDansLeTerrain } from '../monde/combatGeometry';
import { tileKey } from '../monde/path';
import { pullToward, pushAway, sensDepuis } from '../monde/projection';
import { poseEn } from '../monde/poseDuCorps';
import { DIR8_DELTA } from '../../geometry/dir8';
import { jouerFlowEntier } from '../effets/marche';
import { doAttack } from './porterLeCoup';
import { sansChoix } from '../infraction';
import { sizeGap, tailleCourante } from '../../engine/size';
import { journaliser } from '../combatLog';
import { applyOps } from '../../engine/ops';
import { echelleDesDeplacementsSubis } from '../../engine/trauma';
import { openWaterExposure } from '../effets/exposition';
import { COND } from '../../engine/etatsNommes';


/** Le crochet d'`applyOps` qui JOUE l'op `push` (`OpsCtx.onPoussee`) : la cible recule en ligne à l'opposé du lanceur, est
 *  traînée vers lui, à son contact au plus (`pullToward`), ou suit le cap que l'op fixe (`pushAway`, `poserLeRecul`). Hors combat, seul un décor glisse, qu'arrêtent le
 *  groupe et les personnes de la scène ; porté par la scène (`porteParLaScene`), rien ne bouge ni n'est heurté. LDB 47 l.477 ; VDM 39 l.186 ; VDM 45 l.230 ; TOS 19 l.60 ; HEPG 46 l.205 */
export function crochetDePoussee(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onPoussee'>> {
  return {
    onPoussee: (op, metres, cible, ctx) => {
      if (!op.decor) reveillerAuContact(get, set, cible);
      const battle = get().battle;
      const scene = get().scene;
      const immobile = { parcourus: 0, heurte: null };
      const corps = (battle && !op.decor && corpsQuiRecule(battle.combatants, cible, get().catalogue)) || decorVise(scene, op.decor ?? cible.id, get().catalogue);
      const decor = !!corps && !inBattleId(battle, corps.id);
      if (!scene || !corps?.pos || (!decor && isOutOfAction(cible, get().catalogue)) || porteParLaScene(corps, get().catalogue)) return immobile;
      const subi = decor ? 1 : echelleDesDeplacementsSubis(corps, get().catalogue);
      if (!subi) return immobile;
      const { retenuPar, ...librement } = op, { caster } = ctx;
      const tenant = decor && retenuPar && caster && battle ? quiRetientLeDecor(battle, scene, corps, caster, retenuPar, get().catalogue) : undefined;
      if (tenant && caster && retenuPar) {
        runCombatFlow({ get, set, target: tenant, caster, label: ctx.label ?? nomDe(corps), opsCtx: ctx }, {
          kind: 'test', test: { characteristic: retenuPar, difficulty: 'intermediaire', menace: 'magie', opposed: { attacker: 'force-mentale' }, stake: combatStakeRef('combat-objet-retenu', undefined, get().catalogue) },
          reussite: EMPTY_FLOW, echec: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ ...librement, metres: metres, parDR: undefined, decor: corps.id }] } },
        });
        return immobile;
      }
      const auteur = caster && caseOuSeTient(get(), caster);
      const cases = casesDansLaPortee(metres * subi, echelleDe(scene));
      const aire = decor ? sansLeDecor(scene, corps.id) : scene;
      const env = battle ? moveEnv(aire, battle, corps, get().catalogue) : { blocked: new Set([get().partyPos, ...scene.entities.filter((e) => e.kind === 'personnage').map((e) => ({ ...e.pos, z: e.z }))].map((p) => tileKey(p.x, p.y, p.z))) };
      if (op.versTerrain) {
        const dest = battle && !decor ? caseDansLeTerrain(scene, op.versTerrain.id, corps.pos, cases, env.blocked) : undefined;
        if (!dest || !poserLeRecul(get, set, cible, { dest, chemin: [] }).bouge) return immobile;
        openWaterExposure(get, set, [cible], { mode: 'immersion' });
        return { ...immobile, parcourus: metres };
      }
      if (op.direction === 'lanceur') {
        if (!auteur) return immobile;
        const { pulled, ...r } = pullToward(aire, auteur, corps.pos, cases, env, get().catalogue);
        if (!battle || decor) return pousserLeDecor(get, set, corps, { ...r, heurte: null });
        return { ...immobile, parcourus: pulled > 0 && poserLeRecul(get, set, cible, r).bouge ? pulled * sceneMetresPerTile(scene) : 0 };
      }
      const sens = op.direction === 'versLePlusProche' ? battle && sensDuPlusProche(battle, scene, corps, get().catalogue)
        : op.direction === 'courant' ? battle && sensDuCourant(battle, scene, corps, get().catalogue)
        : op.direction && op.direction !== 'auChoix' && op.direction !== 'auHasard' && op.direction !== 'auChoixAChaqueFois' ? DIR8_DELTA[op.direction]
        : auteur && sensDepuis(auteur, corps.pos, echelleDe(scene));
      if (!sens) return immobile;
      const r = pushAway(aire, sens, corps.pos, cases, env, get().catalogue);
      if (!battle || decor) return pousserLeDecor(get, set, corps, r);
      const bouge = r.pushed > 0 && poserLeRecul(get, set, cible, r).bouge;
      if (r.heurte === 'occupant' && (op.impact?.attaque || op.renverse)) {
        const enFace = poseEn(scene, corps, { ...corps.pos, x: corps.pos.x + sens.gx, y: corps.pos.y + sens.gy }, get().catalogue);
        const heurtee = battle.combatants.find((x) => x.id !== cible.id && x.id !== corps.id && !!x.pos && !estSuspendu(x) && !isOutOfAction(x, get().catalogue)
          && footprintsOverlap(enFace.pos, footprintN(enFace, get().catalogue), x.pos, footprintN(x, get().catalogue)));
        if (heurtee && op.impact?.attaque) jouerFlowEntier(doAttack(get, set, sansChoix('attaqueSubie'), cible, heurtee));
        // CRB 070 l.559
        if (heurtee && op.renverse && sizeGap(tailleCourante(heurtee), tailleCourante(corps), get().catalogue) <= 0) {
          journaliser(get, set, applyOps(heurtee, [{ op: 'condition', id: { id: COND.aTerre } }], ctx), 'detail', { actorId: heurtee.id });
        }
      }
      return { parcourus: bouge ? r.pushed * sceneMetresPerTile(scene) : 0, heurte: r.heurte };
    },
  };
}
