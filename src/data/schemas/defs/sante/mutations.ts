/**
 * Schéma de `mutations.json` — Mutations (entités, LDB 19 l.112-165 + suppléments), d'où dérive
 * `MutationData` (`src/data/index.ts`). L'état
 * d'exécution (`EtatDeMutation` : `roll`, `usure`, `talentsAcquis`, `cibles`) n'appartient PAS à l'entité éditable — porté
 * seulement par l'INSTANCE tirée ou attachée (hors dataset).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { formesDeTeteSchema } from '../../grammaire/valeurs/objets';
import { LOCALISATIONS_DE_COUP } from '../../../../engine/localisations';
import { mutationKindSchema } from '../../grammaire/valeurs/enums';
import { mecaniqueDe, passifsDe, triggeredEffectSchema } from '../../grammaire/mecanique/opsRecursives';

export const file = 'mutations.json';
export const famille = 'entite';

const doc = document(
  'mutations',
  famille,
  {
    kind: mutationKindSchema,
    passive: passifsDe(mecaniqueDe({ 'charMod.min': 'admis', attaquesGratuites: 'admis' }).gameOp).optional(),
    effects: z.array(triggeredEffectSchema).optional(),
    /** Les Localisations tirées quand la mutation se gagne (`localisationsDeLaMutation`). LDB 19 l.124, l.131 ; EDOC 084 l.27 */
    localisations: z.number().int().min(1).max(LOCALISATIONS_DE_COUP.length).optional(),
    /** Ses Localisations tirées diffèrent (`attachMutation`). EDOC 084 l.27 */
    localisationsDistinctes: z.literal(true).optional(),
    /** Elle échappe au regard sous une tenue portée au corps. VDM 27 l.278 ; EDOC 084 l.92 */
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
    localisations: { label: 'Localisations tirées', hint: 'Au Tableau des Localisations, quand la mutation se gagne ; ses PA sans Localisation y vont' },
    localisationsDistinctes: { label: 'Localisations distinctes', hint: 'Une Localisation déjà tirée cède la place à la suivante du Tableau' },
    sousLaTenue: { label: 'Tient sous une tenue', hint: 'Une tenue portée la cache au regard' },
    formesDeTete: { label: 'Formes de la tête', hint: 'Poids de 0 à 1 par forme de la tête du porteur dessiné' },
  },
  {
    codex: { keys: ['mutations'] },
    edit: { dataset: 'mutations' },
  },
  { exiges: ['desc'], variantes: ['passive', 'effects', 'descRef', 'source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
export const cles = doc.cles;
export const VARIANT_RESOLVED_FIELDS = doc.variantes;
