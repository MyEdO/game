/**
 * Schéma de `damage-types.json` — registre des Types que nomme le Trait Immunité (`src/data/index.ts`,
 * `DamageTypeData`) : argument du Trait et valeur de la Condition `has … what:'immunity'`. LDB 85 l.174
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { classeDeCoupsSchema } from '../../grammaire/classeDeCoups';
import { ref } from '../../grammaire/ref';

export const file = 'damage-types.json';
export const famille = 'entite';

const doc = document(
  'damage-types',
  famille,
  {
    /** VDM 13 l.24, l.61 ; ZI 08 l.28 */
    domaine: ref('domain').optional(),
    /** LDB 85 l.59, l.298 ; CRB 115 l.23, l.202 */
    deFeu: z.literal(true).optional(),
    /** EERC 030 l.17 */
    coups: classeDeCoupsSchema.optional(),
    /** EERC 030 l.17 */
    critiques: z.literal(true).optional(),
  },
  {
    domaine: { label: 'Domaine', hint: 'L’Immunité à ce Type rend le porteur insensible aux effets des Sorts de ce Domaine' },
    deFeu: { label: 'De feu', hint: 'Les Blessures de ce Type ne se régénèrent pas' },
    coups: { label: 'Coups d’arme', hint: 'L’Immunité à ce Type annule les Blessures des coups de ces armes ; un seul critère suffit' },
    critiques: { label: 'Blessures critiques', hint: 'L’Immunité à ce Type écarte toute Blessure critique ; les Blessures du coup restent' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison: 'vocabulaire de catégorisation (argument du Trait Immunité) — aucune fiche autonome.',
      },
    },
    edit: { none: 'aucune catégorie Codex ne l’expose, donc aucun formulaire d’atelier ne l’édite', dataset: 'damageTypes' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
