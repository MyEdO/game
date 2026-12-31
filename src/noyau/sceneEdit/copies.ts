import type { Scene, SceneEntity } from '../monde/scene';
import { isWalkable, isMerScene, solPraticable } from '../monde/scene';
import { sansLesAbsents } from '../monde/acteurDeScene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { ficheNommee } from '../monde/sceneNpc';
import type { ResolveurDePreset } from '../monde/resolveursDuNarratif';
import { estUneCoqueNavale } from '../monde/coqueDeCampagne';
import { idDEntiteNeuf } from '../monde/idsDEntites';
import type { IdsDesAutresScenes } from '../monde/idsDEntites';
import { terrainsAvecGlyphe } from '../monde/terrain';
import { tileKey } from '../monde/path';
import { premiereCaseEnAnneaux, tientDebout } from '../monde/combatGeometry';
import { aUnRoleEnJeu } from '../monde/usable';
import { entiteFootTiles } from '../monde/footprint';
import { dansLaCarte } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Pt } from './toitures';
import { borneALaCarte } from './selection';
import { addEntity } from './entites';
import { champs } from './porteurs';

/** Colle une copie de `data` (id frais) à la case p plafonnée selon son rôle (`borneALaCarte`, comme
 *  `moveSel`), sur la couche `z` (défaut 0 — jamais le z SOURCE de l'entité copiée, cf. #835 FU-3 :
 *  coller reprend la couche ACTIVE de l'éditeur), sans les personnages à son bord que la scène ne pose pas (`sansLesAbsents`). */
export function pasteEntity(scene: Scene, autres: IdsDesAutresScenes, data: SceneEntity, p: Pt, z = 0, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; id: string } {
  const id = idDEntiteNeuf(data.kind, scene, autres);
  const poses = new Set(scene.entities.map((e) => e.id));
  const ent: SceneEntity = { ...sansLesAbsents(JSON.parse(JSON.stringify(data)) as SceneEntity, (acteur) => !poses.has(acteur)), id, pos: borneALaCarte(scene, p, aUnRoleEnJeu(scene, data, cat)) };
  return { scene: addEntity(scene, ent, z, cat), id };
}

/** La géométrie de l'éditeur : une vue où l'on marche et l'empreinte de flottaison des plans de navire ; et les ids
 *  d'entité des autres scènes du projet, que les copies ne reprennent pas. */
export interface ContexteDesCopies {
  catalogue: Catalogue;
  /** Le preset d'un personnage, pour savoir si sa fiche est nommée (`ficheNommee`). MyEdO/game#5883 */
  presetDe: ResolveurDePreset;
  autres: IdsDesAutresScenes;
  vue?: Scene;
  flottaison?: (entite: SceneEntity) => readonly Pt[] | undefined;
}

/** Place les copies sur la couche du modèle, de proche en proche, où toute leur empreinte tient hors des cases
 *  occupées. On marche sur la vue, ponts compris. Une coque occupe sa flottaison sur la carte d'auteur et peut
 *  se poser sur l'eau. Les copies s'écrivent à la scène d'auteur. */
function placerDesCopies(scene: Scene, modele: SceneEntity, nombre: number, contexte: ContexteDesCopies, priorite?: Pt): { scene: Scene; ids: string[] } {
  const z = modele.z ?? 0;
  const mpt = sceneMetresPerTile(scene);
  const flottaison = contexte.flottaison?.(modele);
  const navire = flottaison !== undefined || (isMerScene(scene) && estUneCoqueNavale(modele, contexte.catalogue));
  const carte = navire ? scene : (contexte.vue ?? scene);
  const empreinte = flottaison ?? entiteFootTiles(modele, mpt, contexte.catalogue);
  const decalages = empreinte.map((t) => ({ x: t.x - modele.pos.x, y: t.y - modele.pos.y }));
  const cle = (t: Pt) => tileKey(t.x, t.y, z);
  const casesTenues = (e: SceneEntity) => {
    if (e.id === modele.id) return empreinte.map(cle);
    const plan = navire ? contexte.flottaison?.(e) : undefined;
    return (plan ?? entiteFootTiles(e, mpt, contexte.catalogue)).map(cle);
  };
  const tenues = new Set(carte.entities.filter((e) => (e.z ?? 0) === z).flatMap(casesTenues));
  const sol = aUnRoleEnJeu(scene, modele, contexte.catalogue) ? isWalkable : solPraticable;
  const mer = navire ? terrainsAvecGlyphe(contexte.catalogue)['~'] : undefined;
  const terrainsAdmis = mer === undefined ? undefined : new Set([mer]);
  const tient = navire || modele.kind === 'prop'
    ? (x: number, y: number) => dansLaCarte(carte, { x, y }) && !tenues.has(cle({ x, y })) && sol(carte, x, y, z, terrainsAdmis, contexte.catalogue)
    : tientDebout(carte, { ...modele.pos, z }, tenues, contexte.catalogue);
  const accepte = (x: number, y: number) => decalages.every((d) => tient(x + d.x, y + d.y));
  const portee = Math.max(carte.dimensions.w, carte.dimensions.h);
  let posee = scene;
  const ids: string[] = [];
  for (let i = 0; i < nombre; i++) {
    const p = priorite && accepte(priorite.x, priorite.y) ? priorite : premiereCaseEnAnneaux(modele.pos, 1, portee, accepte);
    if (!p) break;
    for (const d of decalages) tenues.add(tileKey(p.x + d.x, p.y + d.y, z));
    const copie = pasteEntity(posee, contexte.autres, modele, p, z, contexte.catalogue);
    posee = copie.scene;
    ids.push(copie.id);
  }
  return { scene: posee, ids };
}

/** `scene` où chaque copie `ids` de l'entité `id` entre dans chaque rencontre de `id` au même titre (camp et pilotage
 *  compris), sans la monture qu'il chevauche ni la désignation du navire de campagne. */
function avecLesAppartenancesDe(scene: Scene, id: string, ids: readonly string[]): Scene {
  const encounters = scene.encounters.map((enc) => {
    const m = enc.members?.find((mm) => mm.entityId.id === id);
    return m ? { ...enc, members: [...enc.members!, ...ids.map((copie) => champs(m, {
      entityId: { id: copie }, ridesEntityId: undefined, navireDeCampagne: undefined,
    }))] } : enc;
  });
  return { ...scene, encounters };
}

/** Duplique l'entité sur sa couche, en préférant la case sud-est du premier anneau si son empreinte y tient ; la copie
 *  entre dans les rencontres de l'entité (`avecLesAppartenancesDe`). Sans place, garde la scène et l'identifiant de
 *  l'entité sélectionnée. */
export function dupliquerLEntite(scene: Scene, ent: SceneEntity, contexte: ContexteDesCopies): { scene: Scene; id: string } {
  const posee = placerDesCopies(scene, ent, 1, contexte, { x: ent.pos.x + 1, y: ent.pos.y + 1 });
  return posee.ids.length ? { scene: avecLesAppartenancesDe(posee.scene, ent.id, posee.ids), id: posee.ids[0] } : { scene, id: ent.id };
}

/** Pose une troupe de `n` copies du personnage `ent` (`placerDesCopies`). Chaque copie tire ses Caractéristiques
 *  au hasard (LDB 77 l.107), sauf sur la fiche d'un individu nommé (`ficheNommee`, LDB 77 l.83), et entre dans les
 *  rencontres de `ent` (`avecLesAppartenancesDe`). Moins de `n` copies quand la couche manque de cases. */
export function poserUneTroupe(scene: Scene, ent: SceneEntity, n: number, contexte: ContexteDesCopies): { scene: Scene; ids: string[] } {
  const modele: SceneEntity = ficheNommee(ent, contexte.presetDe, contexte.catalogue) ? ent : { ...ent, combat: { ...ent.combat, randomChars: true } };
  const { scene: posee, ids } = placerDesCopies(scene, modele, n, contexte);
  return ids.length ? { scene: avecLesAppartenancesDe(posee, ent.id, ids), ids } : { scene, ids };
}
