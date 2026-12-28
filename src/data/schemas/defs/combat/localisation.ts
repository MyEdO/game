/** LDB 13 l.137-145 ; LDB 76 l.15-29 ; AA 09 l.92-106. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { rangeeDeCorpsSchema } from '../../grammaire/localisation';
import { ref } from '../../grammaire/ref';

export const file = 'localisation.json';
export const famille = 'config';

const doc = document(
  'localisation',
  famille,
  {
    /** Clé = `BodyShape` (`src/engine/types.ts`) ; une forme sans table lit celle de `humanoide` (`formeDeLocalisation`). */
    shapes: z.record(z.string(), z.array(rangeeDeCorpsSchema)),
    /** La règle optionnelle qui ouvre la table d'une forme, à la même clé. */
    formesOptionnelles: z.record(z.string(), ref('regleOptionnelle')).optional(),
  },
  {
    shapes: { label: 'Formes corporelles', hint: 'Table de Localisation humaine/créature par Forme de corps' },
    formesOptionnelles: { label: 'Formes sous règle optionnelle', hint: 'La table de cette forme ne sert que si sa règle est active' },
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
