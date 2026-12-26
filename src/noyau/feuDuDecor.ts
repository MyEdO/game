/**
 * LES FEUX DU DÉCOR qu'un sort allume ou éteint (op `feuDuDecor`) : son état vit dans les drapeaux de la scène
 * (`poserLesFeux`), que lit sa lumière (`placerLesLumieres`, `monde/vision.ts`). Et ceux que l'on porte (`portes`) : une flamme nue
 * (op `light`, `feu`) brûle tant qu'on la tient ou la porte (`isHeld`, `combatantLights`), éteinte elle se range.
 */
import type { OpsCtx } from '../engine/ops';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import type { Get, Set } from './flowTypes';
import { decorDeLaScene, fermetureDe } from './monde/decorVise';
import { leFeuBrule, poserLesFeux, type Scene, type SceneEntity } from './monde/scene';
import { structureAppearance } from './monde/volume/structures';
import { avecLesZonesPosees, casesContiennent, casesCouvrent, discTiles, zonesEnJeu, type PartDeZone } from './monde/zones';
import { echelleDe } from '../geometry/grid';
import { touchActors } from './combatOrParty';
import { isHeld } from '../engine/weaponLoad';
import { MAINS } from '../engine/types';
import { loadoutSetSlot, recomputeLoadout } from '../engine/items';
import { passifsDeLaFiche } from '../engine/qualities/dispatch';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import { caseDuRegard } from './visionState';

/** Éteint les flammes nues de `c` qui portent à `max` mètres au plus : l'objet n'est plus tenu ni porté, l'effet perd sa lumière. Rend
 *  leur nombre. ISS 12 l.10-28 */
function eteindreSesFlammes(c: Combatant, max: number, cat: Catalogue): number {
  const objets = (c.items ?? []).filter((it) => isHeld(c, it) && passifsDeLaFiche(it).some((op) => op.op === 'light' && op.feu && op.radiusM <= max));
  for (const it of objets) {
    it.equipped = false;
    for (const lo of c.loadouts ?? []) for (const main of MAINS) if (lo.id === c.activeLoadoutId && lo[main] === it.uid) loadoutSetSlot(c, lo.id, main, null, cat);
  }
  if (objets.length) recomputeLoadout(c, cat);
  const effets = (c.activeEffects ?? []).filter((e) => e.light?.feu && e.light.radiusM <= max);
  for (const e of effets) delete e.light;
  return objets.length + effets.length;
}

/** Les feux du décor de `scene` posés sur `cases`, allumés ou éteints, de `max` mètres de portée au plus. */
export const feuxDuDecor = (scene: Scene, cases: readonly PartDeZone[], brulent: boolean, cat: Catalogue, max?: number): SceneEntity[] =>
  scene.entities.filter((e) => {
    const light = e.kind === 'prop' ? entreeDe('props', e.decor?.id, cat)?.light : undefined;
    return !!light?.feu && leFeuBrule(scene, e.id) === brulent && (max === undefined || (e.light?.radiusM ?? light.radiusM) <= max) && casesContiennent(cases, { ...e.pos, z: e.z }, scene, cat);
  });

/** Le crochet d'`applyOps` qui JOUE l'op `feuDuDecor` (`OpsCtx.onFeuDuDecor`), inerte sur une porte visée, à la case
 *  du décor visé, ou au contact de qui l'allume (LDB 47 l.170). VDM 10 l.262-270 ; ISS 12 l.10-28 */
export function crochetDuFeu(get: Get, set: Set): Required<Pick<OpsCtx, 'onFeuDuDecor'>> {
  return {
    onFeuDuDecor: (op, cible, ctx) => {
      const { scene, battle, party, catalogue } = get();
      const point = ctx.centreDeZone ?? caseDuRegard(get(), cible);
      if (!scene || !point || (!decorDeLaScene(scene, cible.id) && fermetureDe(scene, cible.id, catalogue))) return [];
      const allume = op.geste === 'allumer', auContact = allume && !decorDeLaScene(scene, cible.id);
      const cases = ctx.casesDeZone ?? (auContact ? discTiles(point, 1, point.z, echelleDe(scene)) : [point]);
      const feux = feuxDuDecor(scene, cases, !allume, catalogue, op.max);
      const enJeu = zonesEnJeu({ battle, scene });
      const brulees = !allume ? [] : enJeu.filter((z) => z.structure && structureAppearance(z.structure.id, catalogue).wood && z.tiles.some((c) => casesContiennent(cases, c, scene, catalogue)));
      for (const c of battle?.combatants ?? []) if (c.zoneTenue && brulees.some((z) => z.id === c.id)) c.effondree = true;
      const lieu = battle || !brulees.length ? scene : avecLesZonesPosees(scene, enJeu.filter((z) => !brulees.includes(z)));
      const eteints = !op.portes ? 0 : (battle?.combatants ?? party)
        .filter((c) => casesCouvrent(cases, { ...c, pos: caseDuRegard(get(), c) }, scene, catalogue))
        .reduce((n, c) => n + eteindreSesFlammes(c, op.max ?? Infinity, catalogue), 0);
      if (!feux.length && !eteints && !brulees.length) return [];
      set({ ...(feux.length || lieu !== scene ? { scene: poserLesFeux(lieu, feux.map((e) => e.id), allume) } : {}), ...(eteints ? touchActors(get()) : {}) });
      return [{ sorte: 'narration', texte: t(allume ? 'op.feuxAllumes' : 'op.feuxEteints'), nombre: feux.length + eteints + brulees.length }];
    },
  };
}
