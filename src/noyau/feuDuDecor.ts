/**
 * LES FEUX DU DÉCOR qu'un sort allume ou éteint (op `feuDuDecor`) : son état vit dans les drapeaux de la scène
 * (`poserLesFeux`), que lit sa lumière (`placerLesLumieres`, `monde/vision.ts`). Et ceux que l'on porte (`portes`) : une flamme nue
 * (op `light`, `feu`) brûle tant qu'on la tient ou la porte (`isHeld`, `combatantLights`), éteinte elle se range.
 */
import { type OpsCtx, durationFromCtx } from '../engine/ops/contexte';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { Get, Set } from './flowTypes';
import { casesDuDecor, decorDeLaScene, fermetureDe } from './monde/decorVise';
import { flammesNuesDe } from './monde/vision';
import { ecrireLesZones, removeEntities } from './combatPlacement';
import { inRect } from './monde/combatGeometry';
import { marqueDuDeclencheur } from './monde/decouvertePorteSecrete';
import { leFeuBrule, poserLesFeux, type Scene, type SceneEntity } from './monde/scene';
import { structureAppearance } from './monde/volume/structures';
import { avecLesZonesPosees, casesContiennent, casesCouvrent, discTiles, zonesEnJeu, type BattleZone, type PartDeZone } from './monde/zones';
import { echelleDe } from '../geometry/grid';
import { touchActors } from './combatOrParty';
import { MAINS } from '../engine/types';
import { decorInapercu } from './visionDuGroupe';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { detruireLObjetVise } from '../engine/items/usure';
import { loadoutSetSlot } from '../engine/items/lots';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { poserLEtatDeLObjet } from '../engine/items/inventaire';
import { EXPOSURE_LADDER, type ExposureLevel } from '../engine/corruption';
import { usagesDe } from '../engine/consumables';
import { flowPorteUneOp, walkFlow, type Flow } from '../engine/flowCore';
import { qualitesDeLObjet } from '../engine/qualities/dispatch';
import { entreeDeFait, nomDeSource } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant, ItemInstance } from '../engine/types';
import { caseDuRegard } from './visionState';
import { actorIn, surLeTerrain } from './monde/combatants';
import { COND } from '../engine/etatsNommes';
import { poserLEtat } from '../engine/poseDesEtats';

/** Le temps de rallumer ce que l'on porte sur soi, en minutes. MyEdO/game#6255 */
const MINUTES_POUR_RALLUMER = 1;

/** Éteint les flammes nues de `c`, et les `abritees`, qui portent à `max` mètres au plus : l'objet tenu ne l'est plus, l'armure reste portée, sa flamme
 *  éteinte (`etatsDObjet.sansFlamme`) le temps de la rallumer, l'effet perd sa lumière. Rend leur nombre. ISS 12 l.10-28 ; DPG 25 l.83 */
function eteindreSesFlammes(get: Get, c: Combatant, max: number, abritees?: true): number {
  const { catalogue: cat, gameTime, forgerUnId } = get();
  const { objets, effets } = flammesNuesDe(c, cat, max, abritees);
  for (const it of objets) {
    if (it.kind === 'armor') {
      const eteint = garanti(collectionDuCatalogue('etatsDObjet', cat).find((e) => e.sansFlamme), it.uid, 'état d’un objet éteint');
      poserLEtatDeLObjet(c, [it.uid], { id: eteint.id, jusquA: gameTime + MINUTES_POUR_RALLUMER }, 1, forgerUnId, cat);
      continue;
    }
    it.equipped = false;
    for (const lo of c.loadouts ?? []) for (const main of MAINS) if (lo.id === c.activeLoadoutId && lo[main] === it.uid) loadoutSetSlot(c, lo.id, main, null, cat);
  }
  if (objets.length) recomputeLoadout(c, cat);
  for (const e of effets) delete e.light;
  return objets.length + effets.length;
}

/** `zones` hors de celles qui tiennent l'un des `feux`. */
const sansLesFeuxTenus = (zones: readonly BattleZone[], feux: readonly SceneEntity[]): BattleZone[] => zones.filter((z) => !feux.some((e) => e.id === z.feuTenu?.id));

/** Les feux du décor de `scene` posés sur `cases`, allumés ou éteints, de `max` mètres de portée au plus. */
export const feuxDuDecor = (scene: Scene, cases: readonly PartDeZone[], brulent: boolean, cat: Catalogue, max?: number): SceneEntity[] =>
  scene.entities.filter((e) => {
    const light = e.kind === 'prop' ? entreeDe('props', e.decor?.id, cat)?.light : undefined;
    return !!light?.feu && leFeuBrule(scene, e.id) === brulent && (max === undefined || (e.light?.radiusM ?? light.radiusM) <= max) && casesContiennent(cases, { ...e.pos, z: e.z }, scene, cat);
  });

/** Les feux du décor qui brûlent à portée de main de `centre`. VDM 63 l.63 */
export const feuxAuContact = (scene: Scene, centre: Parameters<typeof discTiles>[0], cat: Catalogue): SceneEntity[] =>
  feuxDuDecor(scene, discTiles(centre, 1, centre.z, echelleDe(scene)), true, cat);

/** L'Influence corruptrice de l'objet `it`, le plus haut degré d'Exposition de sa fiche et de ses Qualités, hors du Sort qu'on y lit.
 *  LDB 19 l.23-75 ; LDB 48 l.294 */
function influenceDe(it: ItemInstance, cat: Catalogue): ExposureLevel | undefined {
  const fiche = entreeDe('trappings', it.trappingId, cat);
  const flows = [...[...(fiche?.effects ?? []), ...(fiche?.onHitEffects ?? []), ...qualitesDeLObjet(it, cat).flatMap((q) => q.effects)].map((e) => e.flow), ...usagesDe(fiche, trappingDuCatalogue(cat)).map((u) => u.consumable)] as Flow[];
  return [...EXPOSURE_LADDER].reverse().find((degre) => flows.some((f) => flowPorteUneOp(f, (o) => o.op === 'corruptionExposure' && o.niveau === degre)));
}

/** Les acteurs qui se tiennent sur `cases` (`surLeTerrain`), chacun à la copie qui s'écrit (`actorIn`). */
const acteursSur = (get: Get, cases: readonly PartDeZone[], scene: Scene): Combatant[] => surLeTerrain(get())
  .filter((c) => casesCouvrent(cases, { ...c, pos: caseDuRegard(get(), c) }, scene, get().catalogue))
  .map((c) => actorIn(get(), c.id) ?? c);

/** Consume les Influences corruptrices de degré `max` au plus qui se tiennent sur `cases` : les objets de ceux qui y sont, les objets au
 *  sol, et les déclencheurs de la scène qui y exposent, qui ne jouent plus. LDB 48 l.294 */
function consumerLesInfluences(get: Get, set: Set, max: ExposureLevel, cases: readonly PartDeZone[]): EntreeDuJournal[] {
  const { scene, objetsAuSol, catalogue: cat } = get();
  if (!scene || !cases.length) return [];
  const brule = (degre: ExposureLevel | undefined): boolean => !!degre && EXPOSURE_LADDER.indexOf(degre) <= EXPOSURE_LADDER.indexOf(max);
  const ici = (e: Pick<SceneEntity, 'pos' | 'z'>): boolean => casesContiennent(cases, { ...e.pos, z: e.z }, scene, cat);
  const lignes: EntreeDuJournal[] = [];
  for (const c of acteursSur(get, cases, scene))
    for (const it of (c.items ?? []).filter((i) => !i.destroyed && !i.horsDuMonde && brule(influenceDe(i, cat)))) {
      const fait = detruireLObjetVise(c, it.uid, cat);
      if (fait) lignes.push(entreeDeFait(c, fait));
    }
  if (lignes.length) set(touchActors(get()));
  const lots = scene.entities.flatMap((e) => (objetsAuSol[e.id] && !decorInapercu(get(), e) && ici(e) ? [{ id: e.id, reste: objetsAuSol[e.id].filter((i) => !brule(influenceDe(i, cat))) }] : [])).filter((l) => l.reste.length < objetsAuSol[l.id].length);
  if (lots.length) set({ objetsAuSol: { ...objetsAuSol, ...Object.fromEntries(lots.map((l) => [l.id, l.reste])) } });
  removeEntities(get, set, lots.flatMap((l) => (l.reste.length ? [] : [l.id])));
  const sources = scene.triggers.filter((d) => (d.camp ?? 'groupe') === 'groupe' && !get().flags[marqueDuDeclencheur(d.id)] && cases.some((c) => inRect(c, d.rect) && (c.z ?? 0) === (d.rect.z ?? 0))
    && !walkFlow(d.flow, (n) => (n.kind === 'effet' && n.effet.type === 'corruptionExposure' && brule(n.effet.niveau) ? 'stop' : undefined)));
  if (sources.length) set({ flags: { ...get().flags, ...Object.fromEntries(sources.map((d) => [marqueDuDeclencheur(d.id), true])) } });
  return [...lignes, ...(lots.length + sources.length ? [{ sorte: 'narration', texte: t('op.corruptionConsumee'), nombre: lots.length + sources.length } as const] : [])];
}

/** Ce qu'un feu attisé éclaire en plus, en mètres : l'écart d'une bougie à une torche, d'une torche à un feu de camp. ADE3 82 l.7 ; LDB 73 (maison) */
const METRES_PAR_CRAN_DE_FEU = 5;

/** Attise `feux` d'un cran, et enflamme qui se tient au contact ; rien d'un feu qu'un Sort tient. ADE3 82 l.7 */
function attiserLesFeux(get: Get, set: Set, feux: readonly SceneEntity[], ctx: OpsCtx): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get();
  const attises = scene ? feux.filter((e) => !zonesEnJeu({ battle, scene }).some((z) => z.feuTenu?.id === e.id)) : [];
  if (!scene || !attises.length) return [];
  const auContact = attises.flatMap((e) => casesDuDecor(scene, e, cat)).flatMap((p) => discTiles(p, 1, p.z, echelleDe(scene)));
  set({ scene: { ...scene, entities: scene.entities.map((e) => (!attises.includes(e) ? e : { ...e, light: { ...e.light, radiusM: (e.light?.radiusM ?? garanti(entreeDe('props', e.decor?.id, cat)?.light, e.id, 'lumière du feu').radiusM) + METRES_PAR_CRAN_DE_FEU } })) } });
  const brulures = acteursSur(get, auContact, scene).flatMap((c) => poserLEtat(c, COND.enFlammes, 1, cat, { auteur: ctx.auteurId ?? null }));
  if (brulures.length) set(touchActors(get()));
  return [{ sorte: 'narration', texte: t('op.feuxAttises'), nombre: attises.length }, ...brulures];
}

/** Le crochet d'`applyOps` qui JOUE l'op `feuDuDecor` (`OpsCtx.onFeuDuDecor`), inerte sur une porte visée, à la case
 *  du décor visé, ou au contact de qui l'allume (LDB 47 l.168) ; `inextinguible` pose sur chaque feu qui brûle une zone qui le tient
 *  (`BattleZone.feuTenu`), que seul lève un geste `eteindre` de même marque. VDM 63 l.13-21, l.172-182 ; ISS 12 l.10-28 */
export function crochetDuFeu(get: Get, set: Set): Required<Pick<OpsCtx, 'onFeuDuDecor'>> {
  return {
    onFeuDuDecor: (op, cible, ctx) => {
      const { scene, battle, catalogue } = get();
      if (op.influence) return consumerLesInfluences(get, set, op.influence, ctx.casesDeZone ?? [caseDuRegard(get(), cible) ?? []].flat());
      const auDecor = decorDeLaScene(scene, cible.id);
      const point = ctx.centreDeZone ?? (auDecor ? cible.pos : caseDuRegard(get(), cible));
      if (!scene || !point || (!auDecor && fermetureDe(scene, cible.id, catalogue))) return [];
      if (op.geste === 'attiser') return attiserLesFeux(get, set, feuxDuDecor(scene, ctx.casesDeZone ?? [point], true, catalogue, op.max), ctx);
      const allume = op.geste === 'allumer', auContact = allume && !auDecor;
      const cases = ctx.casesDeZone ?? (auContact ? discTiles(point, 1, point.z, echelleDe(scene)) : [point]);
      const enJeu = zonesEnJeu({ battle, scene });
      if (allume && op.inextinguible) {
        const tenus = feuxDuDecor(scene, cases, true, catalogue, op.max);
        if (!tenus.length) return [];
        ecrireLesZones(get, set, [...sansLesFeuxTenus(enJeu, tenus), ...tenus.map((e): BattleZone => ({ label: nomDeSource(ctx), tiles: casesDuDecor(scene, e, catalogue), duration: durationFromCtx(ctx), feuTenu: { id: e.id } }))]);
        return [{ sorte: 'narration', texte: t('op.feuxTenus'), nombre: tenus.length }];
      }
      const feux = feuxDuDecor(scene, cases, !allume, catalogue, op.max).filter((e) => allume || op.inextinguible || !enJeu.some((z) => z.feuTenu?.id === e.id));
      const liberees = !allume && op.inextinguible ? sansLesFeuxTenus(enJeu, feux) : enJeu;
      if (battle && liberees.length < enJeu.length) ecrireLesZones(get, set, liberees);
      const brulees = !allume ? [] : enJeu.filter((z) => z.structure && structureAppearance(z.structure.id, catalogue).wood && z.tiles.some((c) => casesContiennent(cases, c, scene, catalogue)));
      for (const c of battle?.combatants ?? []) if (c.zoneTenue && brulees.some((z) => z.id === c.id)) c.effondree = true;
      const restent = liberees.filter((z) => !brulees.includes(z));
      const lieu = battle || restent.length === enJeu.length ? scene : avecLesZonesPosees(scene, restent);
      const eteints = !op.portes ? 0 : (ctx.casesDeZone || auDecor ? acteursSur(get, cases, scene) : [cible])
        .reduce((n, c) => n + eteindreSesFlammes(get, c, op.max ?? Infinity, op.abritees), 0);
      if (!feux.length && !eteints && !brulees.length) return [];
      set({ ...(feux.length || lieu !== scene ? { scene: poserLesFeux(lieu, feux.map((e) => e.id), allume) } : {}), ...(eteints ? touchActors(get()) : {}) });
      return [{ sorte: 'narration', texte: t(allume ? 'op.feuxAllumes' : 'op.feuxEteints'), nombre: feux.length + eteints + brulees.length }];
    },
  };
}
