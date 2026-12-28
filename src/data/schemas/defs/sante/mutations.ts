/**
 * Schéma de `mutations.json` — Mutations (entités, LDB 19 l.112-165 + suppléments), d'où dérive
 * `MutationData` (`src/data/index.ts`). L'état
 * d'exécution (`EtatDeMutation` : `roll`, `usure`, `talentsAcquis`, `cibles`) n'appartient PAS à l'entité éditable — porté
 * seulement par l'INSTANCE tirée ou attachée (hors dataset).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { formesDeTeteSchema } from '../../grammaire/valeurs/objets';
import { mutationKindSchema } from '../../grammaire/valeurs/enums';
import { mecaniqueDe, passifsDe, triggeredEffectSchema } from '../../grammaire/mecanique/opsRecursives';

export const file = 'mutations.json';
export const famille = 'entite';

const doc = document(
  'mutations',
  famille,
  {
    kind: mutationKindSchema,
    passive: passifsDe(mecaniqueDe({ 'charMod.min': 'admis' }).gameOp).optional(),
    effects: z.array(triggeredEffectSchema).optional(),
    note: z.string().optional(),
    /** id d'une autre entrée `mutations.json` (Tête bestiale EDOC → sous-table alignée, `rollMutation`). */
    subTable: z.string().optional(),
    /** Elle échappe au regard sous une tenue portée au corps. VDM 04 l.533 */
    sousLaTenue: z.literal(true).optional(),
    /** Les formes de la tête que la Mutation donne à son porteur dessiné (#4413). */
    formesDeTete: formesDeTeteSchema.optional(),
  },
  {
    kind: {
      label: 'Type de Mutation',
      hint: 'Physique ou mentale',
    },
    passive: { label: 'Effets passifs', inverseCodex: { operations: { grantTrait: 'trait', grantTalent: 'talent' } } },
    effects: { label: 'Effets déclenchés' },
    note: { label: 'Note', hint: 'Note mécanique de l’entrée — ex. bonus de Perception' },
    subTable: { label: 'Sous-table de tirage', hint: 'Entrée dont la sous-table est tirée en cascade' },
    sousLaTenue: { label: 'Tient sous une tenue', hint: 'Une tenue portée la cache au regard ; exige un arbitrage maison' },
    formesDeTete: { label: 'Formes de la tête', hint: 'Poids de 0 à 1 par forme de la tête du porteur dessiné' },
  },
  {
    codex: { keys: ['mutations'] },
    edit: { dataset: 'mutations' },
  },
  { exiges: ['desc'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
