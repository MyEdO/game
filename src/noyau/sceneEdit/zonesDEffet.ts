import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import type { Scene, SceneEffectZone, ZoneArea } from '../monde/scene';
import { reposDeScene } from '../monde/sceneDeLaPartie';
import { nextEntityId } from '../../lib/entityId';
import { PIECES_DE_LA_SCENE } from '../../data/schemas/defs-scenes/architecture';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { ZONES_DE_LA_SCENE } from '../../data/schemas/grammaire/mecanique/conditions';
import { champ } from '../edition/formulaire';
import { sceneZoneTiles, zoneAreaTiles } from '../monde/zones';
import { tileKey } from '../monde/path';
import type { Pt as ScenePt } from '../monde/path';
import { sitesDeLaPortee } from '../../data/schemas/grammaire/collection-cle';
import type { Sel } from '../sceneEditLecture';
import { effectZoneArea, effectZoneRect } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import type { Pt } from './toitures';
import type { PatchDeZone } from './porteurs';
import { qualiteEcrite } from './porteurs';
import { reecritSites } from './racine';

/** Clé d'appartenance d'une case à une emprise — (x,y) seuls : l'étage est celui de la ZONE. */
const cleDEmprise = (p: Pt) => tileKey(p.x, p.y);

/** Case de l'emprise, à l'étage de la zone (`z` omis au rez, comme `zoneAreaTiles`). */
const carveTile = (p: Pt, z?: number): ScenePt => (z ? { x: p.x, y: p.y, z } : { x: p.x, y: p.y });

/** Emprise NORMALISÉE : `tiles` disparaît dès que la découpe couvre TOUTE l'aire (« pleine » n'a
 *  qu'une seule représentation) et se matérialise sinon, triée pour un document stable. */
function withCarve(zone: SceneEffectZone, tiles: ScenePt[]): SceneEffectZone {
  const pleine = tiles.length >= zoneAreaTiles(zone.area, zone.z).length;
  return champ(zone, 'tiles', pleine ? undefined : [...tiles].sort((a, b) => a.y - b.y || a.x - b.x));
}

/** Boîte englobant la boîte de `area` ET la case `p` — support d'une emprise peinte HORS de l'aire. */
function areaCovering(area: ZoneArea, p: Pt): ZoneArea {
  const r = effectZoneRect(area);
  const x = Math.min(r.x, p.x);
  const y = Math.min(r.y, p.y);
  return { kind: 'rect', x, y, w: Math.max(r.x + r.w, p.x + 1) - x, h: Math.max(r.y + r.h, p.y + 1) - y };
}

/** PINCEAU d'emprise : met la case `p` DANS la zone (`add`) ou l'en SORT (`remove`), sans jamais
 *  basculer — repasser sur une case déjà peinte au glissé la laisse telle quelle. Peindre hors de la
 *  boîte de l'aire l'ÉTEND à la boîte englobante et matérialise l'emprise : la boîte n'est alors
 *  qu'un cadre, `sceneZoneTiles` reste exactement ce qui est peint (un disque peint au-delà de son rayon
 *  devient donc une emprise explicite dans une boîte rect). */
function paintEffectZoneTile(zone: SceneEffectZone, p: Pt, paint: 'add' | 'remove'): SceneEffectZone {
  const cur = sceneZoneTiles(zone);
  const key = cleDEmprise(p);
  const inside = cur.some((t) => cleDEmprise(t) === key);
  if (inside === (paint === 'add')) return zone;
  if (paint === 'remove') return withCarve(zone, cur.filter((t) => cleDEmprise(t) !== key));
  const full = zoneAreaTiles(zone.area, zone.z);
  const area = full.some((t) => cleDEmprise(t) === key) ? zone.area : areaCovering(zone.area, p);
  return withCarve({ ...zone, area }, [...cur, carveTile(p, zone.z)]);
}

/** Peint l'emprise de la zone d'id STABLE `zoneId` — couture de l'outil `zoneTiles` du canevas. */
export function paintEffectZone(scene: Scene, zoneId: string, p: Pt, paint: 'add' | 'remove'): Scene {
  const zones = scene.effectZones ?? [];
  if (!zones.some((z) => z.id === zoneId)) return scene;
  return { ...scene, effectZones: zones.map((z) => (z.id === zoneId ? paintEffectZoneTile(z, p, paint) : z)) };
}

/** Rétablit l'emprise PLEINE (la zone occupe toute son aire) — retire la découpe. */
export function clearEffectZoneCarve(zone: SceneEffectZone): SceneEffectZone {
  return champ(zone, 'tiles', undefined);
}

/** Change l'AIRE d'une zone en emportant sa découpe : les cases retenues SUIVENT la boîte (translation)
 *  puis sont ROGNÉES à la nouvelle aire. Sans ce recalage, déplacer ou redimensionner une zone découpée
 *  laisserait une emprise qui ne correspond plus à rien. */
export function setEffectZoneArea(zone: SceneEffectZone, area: ZoneArea): SceneEffectZone {
  if (!zone.tiles) return { ...zone, area };
  const from = effectZoneRect(zone.area);
  const to = effectZoneRect(area);
  const moved = zone.tiles.map((t) => carveTile({ x: t.x + (to.x - from.x), y: t.y + (to.y - from.y) }, zone.z));
  const inside = new Set(zoneAreaTiles(area, zone.z).map(cleDEmprise));
  return withCarve({ ...zone, area }, moved.filter((t) => inside.has(cleDEmprise(t))));
}

/** Crée une zone de repos sur `rect`, à l'étage `z` (camp par défaut — lieux/qualité éditables dans l'inspecteur). */
export function addRestZone(scene: Scene, rect: RectDeCases, z = 0): { scene: Scene; idx: number } {
  const zones = [...(scene.restZones ?? []), { rect: { ...rect, ...(z ? { z } : {}) }, places: reposDeScene({}) }];
  return { scene: { ...scene, restZones: zones }, idx: zones.length - 1 };
}

/** La liste ou le record `v` d'un patch, `undefined` (son absence, `champ`) quand il est vide ou `null`. */
export const sansVide = <T extends object>(v: T | null): T | undefined => (v && Object.keys(v).length ? v : undefined);

/** La couche `z` d'un patch, `undefined` (son absence, `champ`) au sol. */
export const coucheEcrite = (z: number): number | undefined => z || undefined;

/** Le rectangle `r` porté à la couche `z` (`z` omis au rez). */
const rectALaCouche = (r: RectDeCases, z: number) => ({ x: r.x, y: r.y, w: r.w, h: r.h, ...(z ? { z } : {}) });

/** La zone d'effet `zone` portée à la couche `z`, son emprise découpée avec elle. */
function zoneDEffetALaCouche(zone: SceneEffectZone, z: number): SceneEffectZone {
  const out = champ(zone, 'z', coucheEcrite(z));
  return zone.tiles ? { ...out, tiles: zone.tiles.map((t) => carveTile(t, z)) } : out;
}

/** La zone d'effet `zone` patchée de `patch` (`PatchDeZone`). Barrer le passage garde les groupes qu'elle bloquait. */
function zoneDEffetPatchee(zone: SceneEffectZone, patch: PatchDeZone): SceneEffectZone {
  let out = patch.z === undefined ? zone : zoneDEffetALaCouche(zone, patch.z);
  if (patch.nom !== undefined) out = { ...out, label: patch.nom };
  if (patch.presentation !== undefined) out = champ(out, 'presentation', patch.presentation ?? undefined);
  if (patch.forme) out = setEffectZoneArea(out, effectZoneArea(patch.forme, effectZoneRect(out.area)));
  if (patch.pleine) out = clearEffectZoneCarve(out);
  if (patch.blocksLoS !== undefined) out = champ(out, 'blocksLoS', patch.blocksLoS || undefined);
  if (patch.barriere !== undefined) out = champ(out, 'barriere', patch.barriere ? zone.barriere ?? {} : undefined);
  return patch.couvre === undefined ? out : champ(out, 'couvre', sansVide(patch.couvre));
}

/** La zone sélectionnée `sel` de `scene` (déclencheur, zone de repos ou d'effet) patchée de `patch` ; `scene` telle
 *  quelle hors d'une zone. */
export function patchZone(scene: Scene, sel: Sel, patch: PatchDeZone): Scene {
  if (sel?.type === 'trigger') {
    return {
      ...scene,
      triggers: scene.triggers.map((t) => {
        if (t.id !== sel.id) return t;
        let out = patch.z === undefined ? t : { ...t, rect: rectALaCouche(t.rect, patch.z) };
        if (patch.once !== undefined) out = champ(out, 'once', patch.once || undefined);
        return patch.couvre === undefined ? out : champ(out, 'couvre', sansVide(patch.couvre));
      }),
    };
  }
  if (sel?.type === 'restZone') {
    return {
      ...scene,
      restZones: (scene.restZones ?? []).map((r, i) => {
        if (i !== sel.idx) return r;
        const out = { ...r, rect: patch.z === undefined ? r.rect : rectALaCouche(r.rect, patch.z), places: { ...r.places, ...patch.lieux } };
        return patch.qualite ? champ(out, 'qualiteDuRepos', qualiteEcrite(patch.qualite)) : out;
      }),
    };
  }
  if (sel?.type === 'effectZone') {
    const zone = scene.effectZones?.find((z) => z.id === sel.id);
    return zone ? replaceEffectZone(scene, sel.id, zoneDEffetPatchee(zone, patch)) : scene;
  }
  return scene;
}

/** CONTENU DE NAISSANCE d'une zone d'effet : ce que l'outil qui la dessine lui donne (pièce, piège,
 *  barrière…). `id`, `area` et `z` restent au créateur — ils viennent du geste, pas de l'appelant. */
export type EffectZoneSeed = Partial<Omit<SceneEffectZone, 'id' | 'area' | 'z'>>;

/** La scène `scene` dont aucun objectif de rencontre ne fait plus tenir la zone `id` (`tenirLesZones`). MyEdO/game#5215 */
export const sansLaZoneDesObjectifs = (scene: Scene, id: string): Scene => ({
  ...scene,
  encounters: scene.encounters.map((e) => (e.victoryCondition?.type === 'tenirLesZones' && e.victoryCondition.zones.includes(id)
    ? { ...e, victoryCondition: { ...e.victoryCondition, zones: e.victoryCondition.zones.filter((z) => z !== id) } }
    : e)),
});

export function sansLiensDePiece(scene: Scene, id: string, etage?: number): Scene {
  const detacher = <A extends { z: number; roomZoneIds?: string[] }>(partie: A): A => (
    partie.z !== etage && partie.roomZoneIds?.includes(id)
      ? { ...partie, roomZoneIds: partie.roomZoneIds.filter((piece) => piece !== id) }
      : partie
  );
  return scene.architecture ? {
    ...scene,
    architecture: scene.architecture.map((corps) => ({
      ...corps,
      storeys: corps.storeys.map(detacher),
      facades: corps.facades.map(detacher),
    })),
  } : scene;
}

/** Remplace la zone d'effet `id` par `zone` et détache les liens de pièce qui ne sont plus valides. */
export function replaceEffectZone(scene: Scene, id: string, zone: SceneEffectZone): Scene {
  const avant = scene.effectZones?.find((z) => z.id === id);
  const remplacee = { ...scene, effectZones: (scene.effectZones ?? []).map((z) => (z.id === id ? zone : z)) };
  if (avant?.presentation !== 'interior') return remplacee;
  if (zone.presentation !== 'interior') return sansLiensDePiece(remplacee, id);
  return (avant.z ?? 0) === (zone.z ?? 0) ? remplacee : sansLiensDePiece(remplacee, id, zone.z ?? 0);
}

/** Crée une ZONE D'EFFET sur `rect`, à l'étage `z` (id frais pour le rendu/sélection). Tout ce que la
 *  zone PORTE vient de `seed` : sans seed, elle naît DESCRIPTIVE (`isDescriptiveZone`) et libellée par
 *  son id, renommable dans l'inspecteur. */
export function addEffectZone(scene: Scene, rect: RectDeCases, z = 0, seed: EffectZoneSeed = {}): { scene: Scene; id: string } {
  const id = nextEntityId('zone', (scene.effectZones ?? []).map((ez) => ez.id));
  const zones = [
    ...(scene.effectZones ?? []),
    { label: id, ...seed, id, area: { kind: 'rect' as const, ...rect }, ...(z ? { z } : {}) },
  ];
  return { scene: { ...scene, effectZones: zones }, id };
}

/** Renomme une zone d'effet et ses références, celles de pièce des étages et façades et celles des objectifs de rencontre, jugées sous `cat`.
 *  Renvoie la scène inchangée si `from` absent, `to` vide/identique, ou collision d'id. */
export function renameEffectZone(scene: Scene, from: string, to: string, cat: Catalogue): Scene {
  const next = to.trim();
  const zones = scene.effectZones ?? [];
  if (!next || next === from || zones.some((z) => z.id === next) || !zones.some((z) => z.id === from)) return scene;
  const sites = jugerSousCatalogue(cat, () => [PIECES_DE_LA_SCENE, ZONES_DE_LA_SCENE].flatMap((portee) => sitesDeLaPortee(sceneSchema, scene, portee))).filter((site) => site.id === from);
  const copie = reecritSites(scene, sites, next);
  return { ...copie, effectZones: zones.map((zone) => zone.id === from ? { ...zone, id: next } : zone) };
}
