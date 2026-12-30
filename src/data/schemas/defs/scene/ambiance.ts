import { nommerChamps } from '../../grammaire/meta';
/**
 * Lumière, visibilité et météo des regards (`AmbianceDef`, `src/data/index.ts`).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { recordDIds } from '../../grammaire/ref';
import { renduDuCielSchema } from '../../grammaire/renduDuCiel';

export const file = 'ambiance.json';
export const famille = 'config';

const povFogSchema = nommerChamps(z.strictObject({
  farTiles: z.number(),
  fogStartT: z.number(),
  /** Exposant de la courbe de brume projetée vers l'hôte (`lumiereDeLaScene`). */
  fogGamma: z.number().positive().min(0.1),
}), {
  farTiles: { label: 'portée en cases' },
  fogStartT: { label: 'début de la brume' },
  fogGamma: { label: 'exposant de brume' },
});

/** Facteur multiplicatif de teinte : 0 = éteint, 1 = pleine matière — hors de [0,1] il n'éclaircit
 *  plus, il sur-expose (ou inverse le signe de la couleur). */
const tintFactor = z.number().min(0).max(1);

const doc = document(
  'ambiance',
  famille,
  {
  // La visibilité du groupe ordonne l’éclairement des cases visibles, explorées et inconnues.
  fogTint: nommerChamps(z
    .strictObject({ visible: tintFactor, explored: tintFactor, unknown: tintFactor })
    .refine((t) => t.explored > 0, {
      message: 'fogTint.explored doit être > 0 : une case explorée garde une part de lumière',
    })
    .refine((t) => t.visible >= t.explored && t.explored >= t.unknown, {
      message: 'fogTint doit décroître visible ≥ explored ≥ unknown : une case moins connue ne peut pas être plus lumineuse',
    }), {
    visible: { label: 'visible' },
    explored: { label: 'exploré' },
    unknown: { label: 'inconnu' },
  }),
  iso: nommerChamps(z.strictObject({
    stageBg: z.string(),
    weather: recordDIds('weatherCondition', renduDuCielSchema),
    precipitations: recordDIds('precipitation', renduDuCielSchema),
    visibilite: recordDIds('visibilite', renduDuCielSchema),
  }), {
    stageBg: { label: 'fond de scène' },
    weather: { label: 'météo' },
    precipitations: { label: 'précipitations' },
    visibilite: { label: 'visibilité' },
  }),
  pov: nommerChamps(z.strictObject({
    skyTop: z.string(),
    fogIndoor: z.string(),
    fogOutdoor: z.string(),
    depth: nommerChamps(z.strictObject({
      outdoor: povFogSchema,
      indoor: povFogSchema,
    }), {
      outdoor: { label: 'extérieur' },
      indoor: { label: 'intérieur' },
    }),
  }), {
    skyTop: { label: 'haut du ciel' },
    fogIndoor: { label: 'brume intérieure' },
    fogOutdoor: { label: 'brume extérieure' },
    depth: { label: 'profondeur' },
  }),
  },
  {
    fogTint: { label: 'Teinte de brouillard', hint: 'Facteurs multiplicatifs visible/exploré/inconnu de la politique de visibilité' },
    iso: { label: 'Fond et météo', hint: 'Fond des regards tactique et plateau, catalogue météo de la scène' },
    pov: { label: 'Ambiance en immersion', hint: 'Couleurs du ciel et courbe de brume en immersion' },
  },
  {
    codex: {
      exempt: { kind: 'vocabulaire-app-interne', raison: 'configuration de lumière, visibilité et météo des regards.' },
    },
    edit: { none: 'aucune catégorie Codex ne l’expose, donc aucun formulaire d’atelier ne l’édite' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
