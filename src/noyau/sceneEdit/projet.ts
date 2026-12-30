import type { Scene } from '../monde/scene';
import { nextEntityId } from '../../lib/entityId';
import { idsDesAutresScenes } from '../monde/idsDEntites';
import type { IdsDesAutresScenes } from '../monde/idsDEntites';
import { encounterDefSchema, PORTEES_DE_LA_RENCONTRE, sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { sitesDeLaPortee } from '../../data/schemas/grammaire/collection-cle';
import { PORTEES_DE_LA_SCENE } from '../../data/schemas/defs-scenes/communs';
import type { SiteLocal } from '../../data/schemas/defs-scenes/refs-narratives';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { reecritSites } from './racine';
import { sansDesignationDuNavire } from './entites';
import { emptyScene } from '../monde/sceneNeuve';

/** Les scènes d'un projet autour de la scène éditée : l'ordre du document, la première est l'entrée. */
export type ProjectScenes = { avant: Scene[]; scene: Scene; apres: Scene[] };

function versLaFin(p: ProjectScenes, scene: Scene): ProjectScenes {
  return { avant: [...p.avant, p.scene, ...p.apres], scene, apres: [] };
}

/** Ajoute une scène vide d'id `id` en fin de projet et l'édite. L'id vient de l'hôte (son entropie). */
export function addProjectScene(p: ProjectScenes, id: string, cat: Catalogue = catalogueDuProcessus()): ProjectScenes {
  return versLaFin(p, { ...emptyScene(id, undefined, undefined, cat), label: 'Nouvelle scène' });
}

/** Les sites de `scene` qui désignent l'une de ses entités : ceux des portées de la scène sur ses entités, et ceux des
 *  portées de chaque rencontre sur ses membres, que l'id de leur personnage identifie. */
function sitesDesEntites(scene: Scene, cat: Catalogue): SiteLocal[] {
  return jugerSousCatalogue(cat, () => [
    ...PORTEES_DE_LA_SCENE.filter((portee) => portee.collection === 'entities').flatMap((portee) => sitesDeLaPortee(sceneSchema, scene, portee)),
    ...scene.encounters.flatMap((rencontre, rang) => PORTEES_DE_LA_RENCONTRE.flatMap((portee) =>
      sitesDeLaPortee(encounterDefSchema, rencontre, portee).map((site) => ({ ...site, chemin: ['encounters', rang, ...site.chemin] })))),
  ]);
}

/** `scene` où chaque personnage prend un id neuf, dérivé du sien, qu'aucune entité de `scene` ni des autres scènes
 *  `autres` ne porte, et chaque site qui le désigne le suit (`sitesDesEntites`). */
function reidentifierLesPersonnages(scene: Scene, autres: IdsDesAutresScenes, cat: Catalogue): Scene {
  const pris = new Set([...autres, ...scene.entities.map((e) => e.id)]);
  const ids = new Map<string, string>();
  for (const e of scene.entities) {
    if (e.kind !== 'personnage') continue;
    const neuf = nextEntityId(e.id, pris);
    pris.add(neuf);
    ids.set(e.id, neuf);
  }
  const sites = sitesDesEntites(scene, cat);
  const renvoyee = [...ids].reduce((sc, [de, vers]) => reecritSites(sc, sites.filter((site) => site.id === de), vers), scene);
  return { ...renvoyee, entities: renvoyee.entities.map((e) => ({ ...e, id: ids.get(e.id) ?? e.id })) };
}

/** Copie la scène éditée sous l'id `id`, en fin de projet, et édite la copie, ses personnages ré-identifiés dans le projet
 *  (`reidentifierLesPersonnages`). */
export function duplicateProjectScene(p: ProjectScenes, id: string, cat: Catalogue): ProjectScenes {
  const copie = JSON.parse(JSON.stringify(p.scene)) as Scene;
  const encounters = copie.encounters.map((r) => sansDesignationDuNavire(r));
  const projet = versLaFin(p, { ...copie, id, label: `${p.scene.label || p.scene.id} (copie)`, encounters });
  return { ...projet, scene: reidentifierLesPersonnages(projet.scene, idsDesAutresScenes(projet), cat) };
}

/** Retire la scène éditée et édite sa suivante, sinon sa précédente. null pour la seule scène du projet. */
export function deleteProjectScene(p: ProjectScenes): ProjectScenes | null {
  if (p.apres.length > 0) return { avant: p.avant, scene: p.apres[0], apres: p.apres.slice(1) };
  if (p.avant.length > 0) return { avant: p.avant.slice(0, -1), scene: p.avant[p.avant.length - 1], apres: [] };
  return null;
}

/** Édite la scène `id` du projet, à sa place dans l'ordre du document. null si `id` est la scène éditée
 *  ou n'est pas au projet. */
export function switchProjectScene(p: ProjectScenes, id: string): ProjectScenes | null {
  if (id === p.scene.id) return null;
  const toutes = [...p.avant, p.scene, ...p.apres];
  const i = toutes.findIndex((s) => s.id === id);
  return i < 0 ? null : { avant: toutes.slice(0, i), scene: toutes[i], apres: toutes.slice(i + 1) };
}
