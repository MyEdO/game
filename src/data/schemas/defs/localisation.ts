/** LDB 13 l.137-145 ; LDB 76 l.15-29. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { rangeeDeCorpsSchema } from '../grammaire/localisation';

export const file = 'localisation.json';
export const famille = 'config';

const doc = document(
  'localisation',
  famille,
  {
    /** Clé = `BodyShape` (`src/engine/types.ts`) — seules `humanoide`/`serpent`/`araignee` sont
     *  présentes dans le JSON (les autres formes retombent sur `humanoide`, cf. `hitLocationByShape`). */
    shapes: z.record(z.string(), z.array(rangeeDeCorpsSchema)),
  },
  {
    shapes: { label: 'Formes corporelles', hint: 'Table de Localisation humaine/créature par Forme de corps' },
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
