/**
 * Schéma de `semences-de-scene.json` (#1716) — ce qu'une scène NEUVE reçoit à sa création
 * (`emptyScene`, `src/noyau/monde/sceneNeuve.ts`), en DONNÉE éditable au Codex plutôt qu'en littéraux de code.
 * Objet RACINE unique (famille `config`), même emballage que `details.json`/`ambiance.json`.
 *
 * Les champs portent EXACTEMENT les noms qu'ils prennent sur la scène (`ambiance`, `metresPerTile`,
 * `ambientLight`, `reliefDefaults`, `roofDefaults`) : la semence se déverse telle quelle. Seul
 * `terrain` n'a pas d'homonyme sur la scène — c'est le sol dont `layers[0]` est rempli. `facade` non
 * plus : c'est la structure d'un pan de façade posé à l'éditeur (`addFacadeSection`, `noyau/sceneEdit/architecture.ts`).
 * `lieu` non plus : c'est le libellé d'un lieu posé sur la carte du monde (`ajouterLieu`, `noyau/worldMapEdit.ts`).
 * `carte` non plus : c'est le libellé d'une carte du monde neuve (`emptyWorldMap`, `noyau/worldMap.ts`).
 * `profil` non plus : c'est le libellé d'un statbloc personnalisé neuf d'une fiche sans nom (`emptyStatblock`, `data/schemas/catalogue/valeursNeuves.ts`).
 *
 * Les schémas des champs sont ceux de la SCÈNE, jamais des copies (`ambianceSchema`, `grammaire/valeurs/plan.ts` ;
 * `defs-scenes/architecture.ts` : `reliefDefaultsSchema`, `sceneRoofDefaultsSchema` — ce dernier borne déjà
 * `pitchDeg` à `PENTE_TOIT_DEG`). La PLAGE de pente, elle, n'est PAS de la semence : elle borne le
 * PARSE de toutes les scènes déjà écrites, une plage éditable ferait refuser au chargement des
 * projets utilisateur aujourd'hui valides.
 *
 * `ambientLight` nomme un palier RÉEL de `lightLevels.json`, comme `Scene.ambientLight` qu'il alimente,
 * sans la valeur réservée `auto` de la scène : ABSENT = `auto`, l'éclairage suit l'horloge via
 * `ambiance`, et `emptyScene` (`noyau/monde/sceneNeuve.ts`) la rend en clair sur la scène produite.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { idDe, ref } from '../../grammaire/ref';
import { ambianceSchema } from '../../grammaire/valeurs/plan';
import { reliefDefaultsSchema, sceneRoofDefaultsSchema } from '../../defs-scenes/architecture';

export const file = 'semences-de-scene.json';
export const famille = 'config';

const doc = document(
  'semences-de-scene',
  famille,
  {
    ambiance: ambianceSchema,
    metresPerTile: z.number().positive(),
    ambientLight: idDe('lightLevel').optional(),
    terrain: ref('terrain'),
    reliefDefaults: reliefDefaultsSchema,
    roofDefaults: sceneRoofDefaultsSchema,
    facade: ref('structure'),
    lieu: z.string().min(1),
    carte: z.string().min(1),
    profil: z.string().min(1),
  },
  {
    ambiance: { label: 'Ambiance', hint: 'Dedans ou dehors — c’est elle qui fait suivre l’horloge à l’éclairage' },
    metresPerTile: { label: 'Mètres par case', hint: 'Échelle métrique d’une case (2 m) ; 4 et plus = Scène MER' },
    ambientLight: { label: 'Éclairage', hint: 'Absent = suit l’horloge via l’ambiance ; sinon un palier de `lightLevels.json`' },
    terrain: { label: 'Sol de départ', hint: 'Terrain dont la couche du sol est remplie à la création' },
    reliefDefaults: { label: 'Matières de relief', hint: 'Falaise, rampe, dalle de tablier, pilier' },
    roofDefaults: { label: 'Toiture par défaut', hint: 'Couverture, pente de référence (degrés) et borne de comble' },
    facade: { label: 'Façade par défaut', hint: 'Structure d’un pan de façade posé à l’outil façade' },
    lieu: { label: 'Lieu par défaut', hint: 'Libellé d’un lieu posé sur la carte du monde', texte: { regime: 'designation' } },
    carte: { label: 'Carte par défaut', hint: 'Libellé d’une carte du monde neuve', texte: { regime: 'designation' } },
    profil: { label: 'Profil par défaut', hint: 'Libellé d’un statbloc personnalisé d’une fiche sans nom', texte: { regime: 'designation' } },
  },
  { codex: { keys: ['semencesDeScene'] }, edit: { object: 'unique' } },
  { exiges: ['maison'], provenanceExclusive: true },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
