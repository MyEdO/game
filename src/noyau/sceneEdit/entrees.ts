import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import type { Scene } from '../monde/scene';
import { EMPTY_FLOW } from '../../engine/flowCore';
import { nextEntityId } from '../../lib/entityId';
import { sceneSchema, POINTS_D_ENTREE_DE_LA_SCENE } from '../../data/schemas/defs-scenes/scene';
import { sitesDeLaPortee } from '../../data/schemas/grammaire/collection-cle';
import { RENCONTRES_DE_LA_SCENE } from '../../data/schemas/defs-scenes/communs';
import { ecritAuChemin } from '../../data/schemas/defs-scenes/refs-narratives';
import { auChemin, estObjet } from '../../lib/objet.mjs';
import { refusDId } from '../narratifEdit';
import { DOCUMENTS } from '../sceneEditLecture';
import type { ProjetDEdition } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import type { Pt } from './toitures';
import { borneALaCarte } from './selection';
import { sitesVisantLaScene, reecritSitesDuProjet, reecritSites } from './racine';
import { routesDeLEmbuscade } from './porteurs';

/** Pose un point d'entrée nommé `entree-N` (premier libre) à p, plafonné sur une case de la zone jouable comme
 *  `editEntry` (`borneALaCarte`), sur l'étage `z` (défaut 0). Les transitions et la carte du monde le
 *  référencent par son id (#835 FU-5). */
export function placeEntry(scene: Scene, p: Pt, z = 0): { scene: Scene; id: string } {
  const id = nextEntityId('entree', Object.keys(scene.entryPoints ?? {}));
  return { scene: { ...scene, entryPoints: { ...scene.entryPoints, [id]: { ...borneALaCarte(scene, p, true), ...(z ? { z } : {}) } } }, id };
}

/** Le refus d'un identifiant d'entrée vide ou pris dans sa scène. */
export function refusDIdDEntree(scene: Scene, de: string, vers: string): string | null {
  return refusDId(de, vers.trim(), (candidat) => scene.entryPoints?.[candidat] ? `« ${candidat} »` : null);
}

/** Renomme un point d'entrée (clé unique, non vide). Renvoie la scène inchangée si conflit. */
export function renameEntry(scene: Scene, from: string, to: string): Scene {
  const next = to.trim();
  if (next === from || !Object.prototype.hasOwnProperty.call(scene.entryPoints ?? {}, from) || refusDIdDEntree(scene, from, next)) return scene;
  const entryPoints = Object.fromEntries(Object.entries(scene.entryPoints ?? {}).map(([id, pos]) => [id === from ? next : id, pos]));
  return { ...scene, entryPoints };
}

/** Renomme une entrée, ses références dans la portée des points d'entrée de sa scène, jugées sous `cat` (#5252), et tous
 *  les points d'arrivée qui la désignent avec sa scène. */
export function renommeEntreeDuProjet(projet: ProjetDEdition, sceneId: string, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const scene = DOCUMENTS.scene.lire(projet, sceneId);
  if (!scene) return projet;
  const renommee = renameEntry(scene, de, vers);
  if (renommee === scene) return projet;
  const ancres = jugerSousCatalogue(cat, () => sitesDeLaPortee(sceneSchema, scene, POINTS_D_ENTREE_DE_LA_SCENE)).filter((site) => site.id === de);
  const sites = sitesVisantLaScene(projet, sceneId, cat).flatMap(({ chemin, parCle }) => {
    const [champ, identifiant] = chemin.slice(-2);
    if (parCle || champ !== 'scene' || identifiant !== 'id') return [];
    const parent = chemin.slice(0, -2);
    const destination = auChemin(projet, parent);
    return estObjet(destination) && Object.prototype.hasOwnProperty.call(destination, 'entry') && destination.entry === de
      ? [{ chemin: [...parent, 'entry'], parCle: false, id: de }]
      : [];
  });
  return reecritSitesDuProjet(DOCUMENTS.scene.ecrire(projet, sceneId, reecritSites(renommee, ancres, vers.trim())), sites, vers.trim());
}

/** Crée un trigger sur `rect`, à l'étage `z` (id frais). */
export function addTrigger(scene: Scene, rect: RectDeCases, z = 0): { scene: Scene; id: string } {
  const id = nextEntityId('trig', scene.triggers.map((t) => t.id));
  return { scene: { ...scene, triggers: [...scene.triggers, { id, rect: { ...rect, ...(z ? { z } : {}) }, once: true, flow: EMPTY_FLOW }] }, id };
}

/** Renomme le trigger `from`. Refusé (scène inchangée) pour un id vide ou déjà porté par un autre trigger. */
export function renameTrigger(scene: Scene, from: string, to: string): Scene {
  const next = to.trim();
  if (!next || next === from || scene.triggers.some((t) => t.id === next) || !scene.triggers.some((t) => t.id === from)) return scene;
  return { ...scene, triggers: scene.triggers.map((t) => (t.id === from ? { ...t, id: next } : t)) };
}

/** Renomme la rencontre `from` et ses références dans la portée `encounters` de `sceneSchema`, jugées sous `cat`.
 *  Refusé (scène inchangée) pour un id vide ou déjà porté par une autre rencontre. */
export function renameEncounter(scene: Scene, from: string, to: string, cat: Catalogue): Scene {
  const next = to.trim();
  if (!next || next === from || scene.encounters.some((e) => e.id === next) || !scene.encounters.some((e) => e.id === from)) return scene;
  const copie = structuredClone(scene);
  const references = jugerSousCatalogue(cat, () => sitesDeLaPortee(sceneSchema, copie, RENCONTRES_DE_LA_SCENE))
    .filter((site) => site.id === from)
    .sort((a, b) => b.chemin.length - a.chemin.length);
  for (const { chemin, parCle } of references) ecritAuChemin(copie, chemin, parCle, next);
  return { ...copie, encounters: copie.encounters.map((e) => (e.id === from ? { ...e, id: next } : e)) };
}

/** Le projet `projet` où la rencontre `de` de la scène `sceneId` prend l'identifiant `vers` (`renameEncounter`), propagé
 *  à l'embuscade de chaque route qui la lance (`routesDeLEmbuscade`). #3606 */
export function rencontreRenommee(projet: ProjetDEdition, sceneId: string, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const scene = DOCUMENTS.scene.lire(projet, sceneId)!;
  const renommee = renameEncounter(scene, de, vers, cat);
  if (renommee === scene) return projet;
  const avec = DOCUMENTS.scene.ecrire(projet, sceneId, renommee);
  const routes = new Set(routesDeLEmbuscade(projet, sceneId, de));
  const carte = projet.worldMap;
  if (!carte || !routes.size) return avec;
  const encounter = vers.trim();
  return DOCUMENTS.carte.ecrire(avec, sceneId, { ...carte, routes: carte.routes.map((r) => (routes.has(r) ? { ...r, ambush: { ...r.ambush!, encounter } } : r)) });
}

/** Réécrit le point d'entrée `id` : sa case est plafonnée à la zone jouable et ramenée à une case entière
 *  (`borneALaCarte`, comme `moveSel`) ; l'étage 0 est implicite. No-op si l'entrée est absente. */
export function editEntry(scene: Scene, id: string, patch: { x?: number; y?: number; z?: number }): Scene {
  const pos = scene.entryPoints?.[id];
  if (!pos) return scene;
  const { z, ...case_ } = { ...pos, ...patch };
  return { ...scene, entryPoints: { ...scene.entryPoints, [id]: { ...borneALaCarte(scene, case_, true), ...(z ? { z } : {}) } } };
}
