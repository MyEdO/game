/**
 * Schéma de `encumbranceTiers.json` : un profil de pénalité par palier d'Encombrement, de 0 (aucune) à 3 (immobilisé),
 * consommé par `src/engine/encumbrance.ts` ; une variante par cœur. LDB 61 l.35-40 ; CRB 085 l.38-43 ; #422 ; #6165
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';

export const file = 'encumbranceTiers.json';
export const famille = 'entite';

const doc = document(
  'encumbranceTiers',
  famille,
  {
    tier: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    movePenalty: z.number().optional(),
    moveFloor: z.number(),
    agilityPenalty: z.number(),
    agilityFloor: z.number().optional(),
    travelFatigue: z.number(),
    extenueSupplementaire: z.number(),
    immobile: z.boolean(),
  },
  {
    tier: { label: 'Palier', hint: 'Palier de surcharge, de 0 (aucune) à 3 (immobilisé)' },
    movePenalty: { label: 'Réduction de Mouvement', hint: 'Cases de Mouvement retirées ; absente au palier immobilisé (immobile court-circuite)' },
    moveFloor: {
      label: 'Plancher de Mouvement',
      hint: 'Plancher sous lequel la réduction ne fait pas descendre le Mouvement (il ne relève jamais un Mouvement déjà inférieur)',
    },
    agilityPenalty: { label: 'Malus d’Agilité', hint: 'Modificateur de la Caractéristique Agilité à ce palier' },
    agilityFloor: {
      label: 'Plancher d’Agilité',
      hint: 'Plancher sous lequel le malus ne fait pas descendre l’Agilité (il ne relève jamais une Agilité déjà inférieure) ; absent : aucun',
    },
    travelFatigue: { label: 'États gagnés en voyage', hint: 'États Exténué gagnés par journée de voyage à ce palier' },
    extenueSupplementaire: {
      label: 'Exténué supplémentaire',
      hint: 'États Exténué gagnés en plus de tout gain d’Exténué venu d’une autre cause que la Surcharge, à ce palier',
    },
    immobile: { label: 'Immobilisé', hint: 'Le porteur ne peut plus se déplacer à ce palier' },
  },
  {
    codex: { keys: ['encumbranceTiers'] },
    edit: { dataset: 'encumbranceTiers' },
  },
  { variantes: 'completes' },
);

export const schema = doc.schema;
export const meta = doc.meta;
/** #6165 */
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
