import { type Terrain } from '../../data/schemas/defs-scenes/scene';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { type Scene } from './scene';

/** Le sol d'une scène neuve : une couche au terrain de la semence (`semences-de-scene.json`). */
export function coucheDeSemence(w: number, h: number, terrain: Terrain): Scene['layers'] {
  return [{ z: 0, tiles: new Array<Terrain>(w * h).fill(terrain) }];
}

/** Scène neuve — pose les défauts EXPLICITES au lieu de laisser `undefined` : le contrôle d'inspecteur
 *  affiche alors la valeur RÉELLEMENT effective (2 m, horloge) au lieu d'un simple placeholder vide qui
 *  laisserait l'auteur deviner (#841 FU-A). `environment` reste absent : « non spécifié » (aucun bonus de
 *  Domaine) est une valeur légitime à part entière, pas un défaut caché.
 *  Tout ce que la scène reçoit ici vient de la SEMENCE éditable (`semences-de-scene.json`, #1716) :
 *  ce module ne choisit ni matière, ni terrain, ni échelle. `ambientLight` ABSENT de la semence
 *  vaut `auto` — la sentinelle est l’absence côté semence (champ typé `idDe('lightLevel')`), et la
 *  scène produite la porte EN CLAIR. L'`id` vient de l'appelant : l'hôte le forge
 *  unique (`idDEntropie`, `src/hote/entropie.ts`, #2817). */
export function emptyScene(id: string, w = 20, h = 15, cat: Catalogue = catalogueDuProcessus()): Scene {
  const semence = cat['semences-de-scene.json'];
  return {
    type: 'scene',
    id,
    label: 'Nouvelle scène',
    dimensions: { w, h },
    ambiance: semence.ambiance,
    metresPerTile: semence.metresPerTile,
    ambientLight: semence.ambientLight ?? 'auto',
    reliefDefaults: structuredClone(semence.reliefDefaults), // #2097
    roofDefaults: structuredClone(semence.roofDefaults), // #2097
    layers: coucheDeSemence(w, h, semence.terrain.id),
    entities: [],
    dialogues: [],
    triggers: [],
    encounters: [],
    flags: {},
  };
}

/**
 * Complète les COLLECTIONS qu'une Scène PROUVÉE peut omettre (optionnelles à `sceneSchema`, requises
 * sur `Scene`). Appelée APRÈS la porte du schéma, par `parseProject` (`projetSchema`) et
 * `parseSceneDeProjet` (`sceneSchema`) (`documentDeProjet.ts`) : jamais un `?? []` saupoudré côté
 * consommateur. PUR — ne mute pas `s`. */
export function normalizeScene(s: Scene, cat: Catalogue = catalogueDuProcessus()): Scene {
  return {
    ...s,
    layers: s.layers ?? coucheDeSemence(s.dimensions.w, s.dimensions.h, cat['semences-de-scene.json'].terrain.id),
    entities: s.entities ?? [],
    dialogues: s.dialogues ?? [],
    triggers: s.triggers ?? [],
    encounters: s.encounters ?? [],
    flags: s.flags ?? {},
  };
}
