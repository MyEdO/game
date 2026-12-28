import type { Scene, Emprise } from '../monde/scene';
import { rectJouable } from '../monde/scene';
import type { SceneRoofDefaults, ReliefDefaults } from '../../data/schemas/defs-scenes/scene';
import { champ } from '../edition/formulaire';
import { sitesDeLaPortee } from '../../data/schemas/grammaire/collection-cle';
import { SCENES_DU_PROJET } from '../../data/schemas/defs-scenes/communs';
import { projetSchema } from '../../data/schemas/defs-scenes/projet';
import { ecritAuChemin } from '../../data/schemas/defs-scenes/refs-narratives';
import type { SiteLocal } from '../../data/schemas/defs-scenes/refs-narratives';
import { refusDId } from '../narratifEdit';
import { DOCUMENTS } from '../sceneEditLecture';
import type { ProjetDEdition } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { rederiveRoofMasses } from './toitures';

// ── Champs de HAUT NIVEAU de la scène : chaque écriture de l'Inspecteur et du LogicDock a ici son écrivain,
//    pour qu'un hôte qui embarque le noyau édite la scène sans `src/ui`. ──

/** Les champs SCALAIRES EFFAÇABLES de la scène : une valeur sans invariant propre, posée telle quelle, et
 *  facultative au schéma. `label`, requis, n'en est pas : il se pose par `setSceneLabel`. */
export type ScalairesDeScene = Partial<Pick<Scene, 'desc' | 'ambiance' | 'weather' | 'visibilite' | 'integrite' | 'couvre' | 'groupes' | 'metresPerTile' | 'deplacement' | 'ambientLight' | 'environment'>>;

/** Pose le nom de la scène, champ requis du schéma. */
export function setSceneLabel(scene: Scene, label: string): Scene {
  return { ...scene, label };
}

/** NORD de la carte (degrés horaires depuis `−y`, cf. `Scene.northDeg`). `undefined` = nord implicite
 *  (0). La valeur est RAMENÉE dans `[0,360[` — un cap est un angle, pas un compteur : 450° et 90°
 *  désignent le même nord, et une valeur non finie n'en désigne aucun (le champ est alors retiré). */
export function setNorthDeg(scene: Scene, deg: number | undefined): Scene {
  return champ(scene, 'northDeg', deg === undefined || !Number.isFinite(deg) ? undefined : ((deg % 360) + 360) % 360);
}

/** Pose les emprises bâties de la scène (`Scene.emprises`) ; une liste vide RETIRE le champ du document. */
export function setSceneEmprises(scene: Scene, emprises: readonly Emprise[]): Scene {
  return champ(scene, 'emprises', emprises.length ? [...emprises] : undefined);
}

/** Le refus d'un identifiant de racine vide ou pris par une autre scène ou carte. */
export function refusDIdDeRacine(de: string, autres: readonly Pick<Scene, 'id'>[], vers: string): string | null {
  return refusDId(de, vers.trim(), (candidat) => autres.some((racine) => racine.id === candidat) ? `« ${candidat} »` : null);
}

/** Renomme la racine éditée du projet, une scène ou la carte du monde, sous un identifiant libre et non vide. */
export function renameScene<R extends Pick<Scene, 'id'>>(racine: R, autres: readonly Pick<Scene, 'id'>[], to: string): R {
  const next = to.trim();
  if (next === racine.id || refusDIdDeRacine(racine.id, autres, next)) return racine;
  return { ...racine, id: next };
}

type CheminDeSite = SiteLocal['chemin'];

/** Réécrit par chemin les sites visés sous une racine, du plus profond au moins profond. */
export function reecritSites<T>(racine: T, sites: readonly SiteLocal[], vers: string, prefixe: CheminDeSite = []): T {
  const ici = sites.filter(({ chemin }) => prefixe.every((pas, rang) => chemin[rang] === pas));
  if (!ici.length) return racine;
  const copie = structuredClone(racine);
  for (const { chemin, parCle } of ici.sort((a, b) => b.chemin.length - a.chemin.length))
    ecritAuChemin(copie, chemin.slice(prefixe.length), parCle, vers);
  return copie;
}

/** Réécrit les références recensées à la racine du projet, en recopiant les seuls documents visés. */
export function reecritSitesDuProjet(projet: ProjetDEdition, sites: readonly SiteLocal[], vers: string): ProjetDEdition {
  if (!sites.length) return projet;
  return {
    ...projet,
    scenes: projet.scenes.map((scene, rang) => reecritSites(scene, sites, vers, ['scenes', rang])),
    ...(projet.worldMap ? { worldMap: reecritSites(projet.worldMap, sites, vers, ['worldMap']) } : {}),
    narratif: reecritSites(projet.narratif, sites, vers, ['narratif']),
  };
}

export const sitesVisantLaScene = (projet: ProjetDEdition, id: string, cat: Catalogue): SiteLocal[] =>
  jugerSousCatalogue(cat, () => sitesDeLaPortee(projetSchema, projet, SCENES_DU_PROJET)).filter((site) => site.id === id);

/** Renomme une scène et propage son identifiant à ses références dans le même projet. */
export function renommeSceneDuProjet(projet: ProjetDEdition, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const scene = DOCUMENTS.scene.lire(projet, de);
  if (!scene) return projet;
  const autres = projet.worldMap ? [...projet.scenes, projet.worldMap] : projet.scenes;
  const renommee = renameScene(scene, autres, vers);
  if (renommee === scene) return projet;
  return reecritSitesDuProjet(DOCUMENTS.scene.ecrire(projet, de, renommee), sitesVisantLaScene(projet, de, cat), renommee.id);
}

/** Ajoute une ancre de bataille vers la Scène de Round `sceneId`, à l'origine de la zone jouable (`rectJouable`). */
export function addStation(scene: Scene, sceneId: string): Scene {
  const { x, y } = rectJouable(scene);
  return { ...scene, stations: [...(scene.stations ?? []), { sceneId, pos: { x, y } }] };
}

/** Retire l'ancre de bataille d'indice `i` ; la dernière retirée, le champ quitte le document. La scène telle quelle
 *  sans elle. */
export function removeStation(scene: Scene, i: number): Scene {
  const stations = scene.stations ?? [];
  if (!(i in stations)) return scene;
  const reste = stations.filter((_, j) => j !== i);
  return champ(scene, 'stations', reste.length ? reste : undefined);
}

/** Pose la matière de la partie de relief `part`. */
export function setReliefDefault(scene: Scene, part: keyof ReliefDefaults, matiere: ReliefDefaults[keyof ReliefDefaults]): Scene {
  return { ...scene, reliefDefaults: { ...scene.reliefDefaults, [part]: matiere } };
}

/** Patche la toiture par défaut, et re-dérive dans le geste les masses qu'elle gouverne
 *  (`rederiveRoofMasses`) : le rendu ne lit que les masses matérialisées. */
export function patchSceneRoofDefaults(scene: Scene, patch: Partial<SceneRoofDefaults>, cat: Catalogue = catalogueDuProcessus()): Scene {
  return rederiveRoofMasses({ ...scene, roofDefaults: { ...scene.roofDefaults, ...patch } }, cat);
}

/** Fusionne des flags initiaux dans `scene.flags` (état de départ : porte ouverte, jalon posé…). */
export function setSceneFlags(scene: Scene, patch: Record<string, boolean>): Scene {
  return { ...scene, flags: { ...scene.flags, ...patch } };
}

/** Retire le drapeau initial `key`. */
export function removeSceneFlag(scene: Scene, key: string): Scene {
  return { ...scene, flags: Object.fromEntries(Object.entries(scene.flags).filter(([k]) => k !== key)) };
}
