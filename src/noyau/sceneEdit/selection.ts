import type { Scene, SceneEntity, SceneStationAnchor } from '../monde/scene';
import { rectJouable } from '../monde/scene';
import { idDEntiteNeuf } from '../monde/idsDEntites';
import type { IdsDesAutresScenes } from '../monde/idsDEntites';
import { entityKindSchema } from '../../data/schemas/grammaire/entiteDeScene';
import { aUnRoleEnJeu } from '../monde/usable';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import type { EntityTool, Sel } from '../sceneEditLecture';
import { effectZoneArea, effectZoneRect, entityAt, selPos, selRect, ficheDePersonnage } from '../sceneEditLecture';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Pt } from './toitures';
import { moveEntityTo, removeEntity, propRefPatch, poseAuPoint, addEntity } from './entites';
import { setEffectZoneArea, sansLaZoneDesObjectifs, sansLiensDePiece } from './zonesDEffet';
import { rectFrom } from './terrain';

function clamp(v: number, max: number): number {
  return Math.max(0, Math.min(max - 1, v));
}
/** Case `p` plafonnée et ramenée à une case entière — la convention de pose du noyau : un geste hors borne se pose
 *  au bord. La borne est la zone jouable (`rectJouable`) pour ce qui se joue (`jouable` : entité à rôle,
 *  `aUnRoleEnJeu`, ou point d'entrée), la grille pour un pur décor. */
export function borneALaCarte(scene: Scene, p: Pt, jouable: boolean): Pt {
  const r = jouable ? rectJouable(scene) : { x: 0, y: 0, ...scene.dimensions };
  return { x: r.x + clamp(Math.floor(p.x) - r.x, r.w), y: r.y + clamp(Math.floor(p.y) - r.y, r.h) };
}


/** Déplace la sélection vers `to` (entité et point d'entrée bornés par `borneALaCarte`, le reste à la carte). Scene inchangée si sélection invalide. */
export function moveSel(scene: Scene, sel: Sel, to: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { w, h } = scene.dimensions;
  if (sel?.type === 'entity') {
    const ent = scene.entities.find((e) => e.id === sel.id);
    return ent ? moveEntityTo(scene, sel.id, borneALaCarte(scene, to, aUnRoleEnJeu(scene, ent, cat)), cat) : scene;
  }
  if (sel?.type === 'entry') {
    const pos = scene.entryPoints?.[sel.id];
    if (!pos) return scene;
    return { ...scene, entryPoints: { ...scene.entryPoints, [sel.id]: { ...pos, ...borneALaCarte(scene, to, true) } } };
  }
  if (sel?.type === 'trigger')
    return {
      ...scene,
      triggers: scene.triggers.map((t) =>
        t.id === sel.id ? { ...t, rect: { ...t.rect, x: clamp(to.x, w - t.rect.w + 1), y: clamp(to.y, h - t.rect.h + 1) } } : t,
      ),
    };
  if (sel?.type === 'restZone')
    return {
      ...scene,
      restZones: (scene.restZones ?? []).map((z, i) =>
        i === sel.idx ? { ...z, rect: { ...z.rect, x: clamp(to.x, w - z.rect.w + 1), y: clamp(to.y, h - z.rect.h + 1) } } : z,
      ),
    };
  if (sel?.type === 'effectZone')
    return {
      ...scene,
      effectZones: (scene.effectZones ?? []).map((z) => {
        if (z.id !== sel.id) return z;
        const r = effectZoneRect(z.area);
        const moved = { x: clamp(to.x, w - r.w + 1), y: clamp(to.y, h - r.h + 1), w: r.w, h: r.h };
        return setEffectZoneArea(z, effectZoneArea(z.area.kind, moved));
      }),
    };
  if (sel?.type === 'architecturePart')
    return {
      ...scene,
      architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
        ...body,
        storeys: body.storeys.map((storey) => storey.id !== sel.storeyId ? storey : {
          ...storey,
          parts: storey.parts.map((part) => part.id === sel.id ? { ...part, foot: { ...part.foot, x: clamp(to.x, w - part.foot.w + 1), y: clamp(to.y, h - part.foot.h + 1) } } : part),
        }),
      }),
    };
  if (sel?.type === 'roofSection')
    return {
      ...scene,
      architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
        ...body,
        masses: body.masses.map((mass) => {
          if (mass.id !== sel.id || mass.footprint.length === 0) return mass;
          const minX = Math.min(...mass.footprint.map((part) => part.x));
          const minY = Math.min(...mass.footprint.map((part) => part.y));
          const maxX = Math.max(...mass.footprint.map((part) => part.x + part.w));
          const maxY = Math.max(...mass.footprint.map((part) => part.y + part.h));
          const dx = clamp(to.x, w - (maxX - minX) + 1) - minX;
          const dy = clamp(to.y, h - (maxY - minY) + 1) - minY;
          return { ...mass, footprint: mass.footprint.map((part) => ({ ...part, x: part.x + dx, y: part.y + dy })) };
        }),
      }),
    };
  return scene;
}

/** Décale la sélection de (dx, dy) depuis son ancrage (`selPos`), plafonnée comme `moveSel`. */
export function nudgeSel(scene: Scene, sel: Sel, dx: number, dy: number, cat: Catalogue = catalogueDuProcessus()): Scene {
  const p = selPos(scene, sel);
  return p ? moveSel(scene, sel, { x: p.x + dx, y: p.y + dy }, cat) : scene;
}

/** Redimensionne le rect de la sélection (trigger/zone repos) : coin NW fixe, coin SE = `to` (≥ NW, clampé). */
export function resizeSel(scene: Scene, sel: Sel, to: Pt): Scene {
  const r = selRect(scene, sel);
  if (!r) return scene;
  const { w, h } = scene.dimensions;
  const next = rectFrom({ x: r.x, y: r.y }, { x: Math.max(r.x, clamp(to.x, w)), y: Math.max(r.y, clamp(to.y, h)) });
  if (sel?.type === 'trigger') return { ...scene, triggers: scene.triggers.map((t) => (t.id === sel.id ? { ...t, rect: { ...next, ...(t.rect.z ? { z: t.rect.z } : {}) } } : t)) };
  if (sel?.type === 'restZone') return { ...scene, restZones: (scene.restZones ?? []).map((z, i) => (i === sel.idx ? { ...z, rect: { ...next, ...(z.rect.z ? { z: z.rect.z } : {}) } } : z)) };
  if (sel?.type === 'effectZone') return { ...scene, effectZones: (scene.effectZones ?? []).map((z) => (z.id === sel.id ? setEffectZoneArea(z, effectZoneArea(z.area.kind, next)) : z)) };
  if (sel?.type === 'architecturePart') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
      ...body,
      storeys: body.storeys.map((storey) => storey.id !== sel.storeyId ? storey : { ...storey, parts: storey.parts.map((part) => part.id === sel.id ? { ...part, foot: next } : part) }),
    }),
  };
  if (sel?.type === 'roofSection') {
    const mass = scene.architecture?.find((body) => body.id === sel.bodyId)?.masses.find((candidate) => candidate.id === sel.id);
    // Section à UNE seule partie : le geste n'est pas ambigu, la poignée redimensionne cette partie.
    // Masse MULTI-parties : quelle partie redimensionner ? Ambigu — no-op explicite (#837), jamais une devinette.
    if (!mass || mass.footprint.length !== 1) return scene;
    return {
      ...scene,
      architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
        ...body,
        masses: body.masses.map((candidate) => candidate.id !== sel.id ? candidate : { ...candidate, footprint: [next] }),
      }),
    };
  }
  return scene;
}

/** Supprime l'élément sélectionné. Scene inchangée si rien/introuvable. */
export function deleteSel(scene: Scene, sel: Sel, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (sel?.type === 'entity') return removeEntity(scene, sel.id, cat);
  if (sel?.type === 'trigger') return { ...scene, triggers: scene.triggers.filter((t) => t.id !== sel.id) };
  // #841 FU-C : les CONTENEURS (corps/étage) étaient inatteignables (audit #835 les avait
  // signalés « feuilles seules ») — le corps entier disparaît avec ses étages/parties/façades/masses ;
  // l'étage protège le DERNIER de son corps (mirroir de `removeLayer` protégeant la base de la scène).
  if (sel?.type === 'architectureBody') return { ...scene, architecture: scene.architecture?.filter((body) => body.id !== sel.id) };
  if (sel?.type === 'architectureStorey') return {
    ...scene,
    architecture: scene.architecture?.map((body) => {
      if (body.id !== sel.bodyId || body.storeys.length <= 1) return body;
      return { ...body, storeys: body.storeys.filter((storey) => storey.id !== sel.id) };
    }),
  };
  if (sel?.type === 'facadeSection') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id === sel.bodyId ? { ...body, facades: body.facades.filter((facade) => facade.id !== sel.id) } : body),
  };
  if (sel?.type === 'roofSection') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id === sel.bodyId ? { ...body, masses: body.masses.filter((mass) => mass.id !== sel.id) } : body),
  };
  if (sel?.type === 'architecturePart') return {
    ...scene,
    architecture: scene.architecture?.map((body) => body.id !== sel.bodyId ? body : {
      ...body,
      storeys: body.storeys.map((storey) => storey.id === sel.storeyId ? { ...storey, parts: storey.parts.filter((part) => part.id !== sel.id) } : storey),
    }),
  };
  if (sel?.type === 'restZone') return { ...scene, restZones: (scene.restZones ?? []).filter((_, i) => i !== sel.idx) };
  if (sel?.type === 'effectZone') {
    return sansLaZoneDesObjectifs(sansLiensDePiece({ ...scene, effectZones: (scene.effectZones ?? []).filter((z) => z.id !== sel.id) }, sel.id), sel.id);
  }
  if (sel?.type === 'wall') {
    const others = (scene.walls ?? []).filter((w) => !(w.x === sel.x && w.y === sel.y && w.side === sel.side && (w.z ?? 0) === sel.z));
    return { ...scene, walls: others.length ? others : undefined };
  }
  if (sel?.type === 'entry') {
    const entries = { ...scene.entryPoints };
    delete entries[sel.id];
    return { ...scene, entryPoints: Object.keys(entries).length ? entries : undefined };
  }
  return scene;
}

/** Pose une entité à p (id frais) depuis l'OUTIL tel que la palette le porte — il tient déjà le décor
 *  ou la fiche élue : aucun cas muet ne subsiste ici. Le départ des héros, qui se joue, se borne à la zone jouable
 *  (`borneALaCarte`). Les props appliquent leurs défauts de catalogue
 *  (empreinte, interactif si fouillable) et se posent au point visé `point` (`poseAuPoint` : case, calage, appui) ;
 *  un personnage porte sa fiche en `creature` et le libellé de la fiche, son apparence se dérive du record (#1882). Une
 *  fiche que `cat` ne porte pas (`ficheDePersonnage`), ou nulle, lève. */
export function placeEntity(scene: Scene, autres: IdsDesAutresScenes, outil: EntityTool, p: Pt, z = 0, point: Pt = p, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } {
  const id = idDEntiteNeuf(outil.kind, scene, autres);
  const base: SceneEntity = { id, kind: outil.kind, pos: borneALaCarte(scene, p, outil.kind === 'heroStart') };
  // #1463 S3 · #1882 : `nomDEntite`.
  const decor = (ref: string): SceneEntity => {
    const ent: SceneEntity = { ...base, ...propRefPatch(ref, undefined, cat), label: entreeDe('props', ref, cat)?.label, ...(z ? { z } : {}) };
    return { ...ent, ...poseAuPoint(scene, ent, point, cat) };
  };
  const personnage = (ref: string | null): SceneEntity => {
    if (ref === null || !ficheDePersonnage(ref, cat))
      throw new Error(`placeEntity : « ${ref} » n'est pas une fiche du bestiaire — un personnage NOMME sa fiche par id STABLE (#1882)`);
    return { ...base, creature: { id: ref } };
  };
  const ent: SceneEntity = outil.kind === 'prop'
    ? decor(outil.ref)
    : outil.kind === 'personnage'
      ? personnage(outil.ref)
      : { ...base, label: libelleDeValeur(entityKindSchema, outil.kind) };
  return { scene: addEntity(scene, ent, z, cat), id }; // l'étage se pose à la porte d'ajout
}

/** Gomme : retire l'entité posée sur p à l'étage `z` la plus proche du point visé (`entityAt`) ; les autres couches se
 *  suppriment via leur sélection. */
export function eraseAt(scene: Scene, p: Pt, z = 0, point: Pt = p, cat: Catalogue = catalogueDuProcessus()): Scene {
  const ent = entityAt(scene, p, z, point, cat);
  return ent ? removeEntity(scene, ent.id, cat) : scene;
}

/** Patche l'ancre de bataille d'indice `i`, sa case plafonnée à la zone jouable (`borneALaCarte`, comme `editEntry`) ; la
 *  scène telle quelle sans elle. */
export function patchStation(scene: Scene, i: number, patch: Partial<SceneStationAnchor>): Scene {
  const stations = scene.stations ?? [];
  const borne = (st: SceneStationAnchor): SceneStationAnchor => (patch.pos ? { ...st, pos: borneALaCarte(scene, patch.pos, true) } : st);
  return i in stations ? { ...scene, stations: stations.map((st, j) => (j === i ? borne({ ...st, ...patch }) : st)) } : scene;
}
