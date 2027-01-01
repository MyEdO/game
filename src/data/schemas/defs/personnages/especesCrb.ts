/**
 * Schéma de `especesCrb.json` — la création du livre de base 5e (CRB 008-012), une entrée par espèce du CRB, keyée par
 * l'id de son espèce de `species.json`, même forme que ses champs de création. CRB 006 l.19-29
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { nommerNoeud } from '../../grammaire/meta';
import { refOuSpec } from '../../grammaire/ref';
import { avancement, talentDEspece } from '../../grammaire/avancement';
import { traitInstanceSchema } from '../../grammaire/reference';
import { physiqueProposeSchema } from '../../grammaire/documentDeRace';

export const file = 'especesCrb.json';
export const famille = 'entite';

const doc = document(
  'especesCrb',
  famille,
  {
    /** CRB 008 l.75 */
    movement: z.number(),
    /** CRB 008 l.67 */
    fate: z.number(),
    /** CRB 008 l.71 */
    fortune: z.number(),
    /** CRB 015 l.16-27 ; `null` : Caractéristique inexistante, forme du profil de créature (`creatures.ts` `char`). LDB 77 l.107 */
    baseChar: z.record(charKeySchema, z.number().nullable()),
    /** `augmentations` : absent, celles d'une langue couramment parlée. CRB 008 l.55 ; Lustria 54 l.89 */
    langues: z.array(refOuSpec('skill', { augmentations: nommerNoeud(z.number().int().positive().optional(), { nom: 'augmentations' }) })),
    /** CRB 008 l.59 */
    skills: z.array(avancement('skill')),
    /** CRB 008 l.63 */
    talents: z.array(talentDEspece),
    /** Traits de l'espèce, même forme que `species.traits` ; absent : aucun Trait. CRB 102 l.13 */
    traits: z.array(traitInstanceSchema).optional(),
    /** Optional Traits du profil, même forme que `traits` ; absent : aucun. CRB 102 l.13 ; #6003 */
    optionals: z.array(traitInstanceSchema).optional(),
    /** Absent : les propositions de la race de l'espèce (`races.json`). CRB 006 l.21 ; CRB 008 l.45-51 */
    physique: physiqueProposeSchema.optional(),
  },
  {
    movement: { label: 'Mouvement' },
    fate: { label: 'Destin' },
    fortune: { label: 'Fortune' },
    baseChar: { label: 'Caractéristiques de base' },
    langues: { label: 'Langues courantes' },
    skills: { label: 'Compétences d’espèce', inverseCodex: true },
    talents: { label: 'Talents d’espèce', inverseCodex: { type: 'talent' } },
    traits: { label: 'Traits d’espèce' },
    optionals: { label: 'Traits facultatifs', hint: 'Variantes de l’espèce offertes à la création (règle `facultatifs-a-la-creation`)' },
    physique: { label: 'Âge et apparence', hint: 'Ce que l’espèce propose au joueur qui les choisit ; absent, les tableaux de sa race' },
  },
  {
    codex: { keys: ['especesCrb'] },
    edit: { dataset: 'especesCrb' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
