/**
 * Schéma de `terrains-d-election.json` — les terrains que désigne la spécialisation d'un Talent ou d'un Trait de marcheur
 * (`specsSource: terrainsDElection`), chacun par les milieux (`milieux.json`) qu'il couvre (`milieuxDuPorteur`,
 * `noyau/milieuxDeLaCarte.ts`). LDB 10 l.117 ; CRB 115 l.292 ; CRB 021 l.628
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { refs } from '../../grammaire/ref';

export const file = 'terrains-d-election.json';
export const famille = 'entite';

const doc = document(
  'terrains-d-election',
  famille,
  {
    milieux: refs('milieu', { min: 1 }),
    /** Espace proposé d'office à un choix joueur (`SOURCES_DE_SPECS`). LDB 10 l.117 */
    auChoix: z.literal(true).optional(),
  },
  {
    milieux: { label: 'Milieux', hint: 'Les milieux où le porteur est dans son terrain' },
    auChoix: { label: 'Proposé au choix', hint: 'Terrain proposé d’office au choix d’une spécialisation et à son tirage' },
  },
  {
    codex: { keys: ['terrainsDElection'] },
    edit: { dataset: 'terrainsDElection' },
  },
  { exiges: ['source'], espace: { marqueurs: ['auChoix'] } },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
