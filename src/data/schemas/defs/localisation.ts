import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/** LDB 13 l.137-145 ; LDB 76 l.15-29 ; AA 09 l.92-106 ; MDG 13 ; MSRC 7. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { ref } from '../grammaire/ref';
import { hitLocationSchema, plageSchema, sourceRefSchema } from '../grammaire/valeurs';

export const file = 'localisation.json';
// Les 3 familles de table sont des CLÉS FIXES du document, donc des CHAMPS : `config`, jamais un
// `record` à clés libres (#1467 L1b V-FLIP-CONFIG).
export const famille = 'config';

const shipLocation = z.enum([
  'equipage',
  'avirons',
  'greement',
  'coque',
  'equipements',
  'cargaison',
  'gouvernail',
  'superstructure',
]);

const bodyLocEntry = nommerChamps(z.strictObject({ ...plageSchema.shape, loc: hitLocationSchema }), { ...metaDesChamps(plageSchema, { exigees: true }), loc: { label: 'localisation' } });
const shipLocEntry = nommerChamps(z.strictObject({
  ...plageSchema.shape,
  avirons: shipLocation,
  voile: shipLocation,
  mixte: shipLocation,
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  avirons: { label: 'navire à avirons' },
  voile: { label: 'navire à voile' },
  mixte: { label: 'navire mixte' },
});

/** Une table de Localisation navale ; sa clé dans le document est son id (`hull.locationTable`). */
const tableNavale = nommerChamps(z.strictObject({
  source: sourceRefSchema,
  entries: z.array(shipLocEntry),
}), {
  source: { label: 'source' },
  entries: { label: 'rangées' },
});

const doc = document(
  'localisation',
  famille,
  {
  personnage: nommerChamps(z.strictObject({
    /** Clé = `BodyShape` (`src/engine/types.ts`) ; une forme sans table lit celle de `humanoide` (`formeDeLocalisation`). */
    shapes: z.record(z.string(), z.array(bodyLocEntry)),
    /** La règle optionnelle qui ouvre la table d'une forme, à la même clé. */
    formesOptionnelles: z.record(z.string(), ref('regleOptionnelle')).optional(),
  }), {
    shapes: { label: 'formes corporelles' },
    formesOptionnelles: { label: 'formes sous règle optionnelle', hint: 'La table de cette forme ne sert que si sa règle est active' },
  }),
  navire: tableNavale,
  'navire-fluvial': tableNavale,
  },
  {
    personnage: { label: 'Localisation — Personnage', hint: 'Table de Localisation humaine/créature par Forme de corps' },
    navire: { label: 'Localisation — Navire', hint: 'Table de Localisation navale (MDG 13)' },
    'navire-fluvial': { label: 'Localisation — Navire fluvial', hint: 'Table de Localisation navale fluviale (MSRC 7)' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison:
          'table de dé inversé (résultat→zone de touche) — vocabulaire structurel du moteur ; les zones sont déjà exposées via les Critiques par Localisation (`criticalsTete`/…).',
      },
    },
    edit: { none: 'aucune catégorie Codex ne l’expose, donc aucun formulaire d’atelier ne l’édite' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
