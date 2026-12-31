import { nommerChamps } from '../../grammaire/meta';
/** ADE II 26-29 ; AA ; AA 76 l.17-82 ; ADE II ; ADE II 89 ; AA 119-120 */
import { z } from 'zod';
import { couvertDifficultySchema } from '../../grammaire/valeurs/difficulte';
import { sizeCategorySchema } from '../../grammaire/valeurs/profil';
import { document } from '../../grammaire/document';
import { ref, refOuSpec } from '../../grammaire/ref';

export const file = 'structures.json';
export const famille = 'entite';

const doc = document(
  'structures',
  famille,
  {
    kind: z.enum(['porte', 'mur']),
    /** Nature d'AUTHORING (posable sur une arête) — redéfinit `kind` quand il diverge (Herse, #830). */
    edgeKind: z.enum(['porte', 'mur']).optional(),
    /** RENDU (pas règle) : fortification de siège (rempart de pierre) vs cloison ordinaire. */
    fortified: z.boolean().optional(),
    char: nommerChamps(z.strictObject({ BE: z.number(), B: z.number() }), { BE: { label: 'Bonus d’Endurance' }, B: { label: 'Blessures' } }),
    /** ADE II 26-29 */
    traits: z.array(ref('trait')),
    /** AA ; AA 76 l.19-43 ; ADE II */
    enc: z.number().optional(),
    encLimit: z.number().optional(),
    couvertPenalty: couvertDifficultySchema.optional(),
    /** LDB 14 l.86 ; LDB 85 l.329 */
    occulte: z.literal(false).optional(),
    /** HEPG 45 l.217 */
    renforcee: ref('structure').optional(),
    /** LDB 13 l.114 ; #4105 */
    arreteLeCoup: z.literal(true).optional(),
    /** AA 77 l.39 */
    metier: refOuSpec('skill'),
    /** AA 77 l.7 ; LDB 85 l.344 */
    size: sizeCategorySchema,
  },
  {
    kind: { label: 'Nature de la Structure', hint: 'Porte ou Mur, pour la résolution mécanique' },
    edgeKind: { label: 'Nature d’authoring', hint: 'Redéfinit kind quand elle diverge à la pose sur une arête' },
    fortified: { label: 'Fortification (rendu)', hint: 'Rendu visuel seulement — jamais une règle' },
    char: { label: 'Blessures et Bonus d’Endurance' },
    traits: { label: 'Traits de Structure' },
    enc: {
      label: 'Encombrement',
      hint: 'Absent des entrées ADE II, et N/A pour certaines entrées AA (Structures fixes sans ENC)',
    },
    encLimit: { label: 'Limite d’Encombrement', hint: 'Encombrement maximal que la Structure peut recevoir' },
    couvertPenalty: { label: 'Pénalité de Couvert' },
    occulte: {
      label: 'Laisse voir à travers',
      hint: 'Ne se pose qu’à « faux », et exige un arbitrage maison ; retirer le champ rend la Structure occultante',
    },
    renforcee: { label: 'Renforcée, vaut', hint: 'La Structure plus solide que la magie en fait' },
    arreteLeCoup: {
      label: 'Arrête le coup de corps à corps',
      hint: 'Ne se pose qu’à « vrai », sur une Structure qui laisse voir à travers : tant qu’elle tient, nul n’est au contact par-dessus',
    },
    metier: { label: 'Métier qui la répare', hint: 'Celui de sa matière : Charpentier pour le bois, Maçon pour la pierre' },
    size: {
      label: 'Taille de la Structure',
      hint: 'Compte son Bonus d’Endurance une fois de plus par catégorie au-dessus de l’attaquant ; exige un arbitrage maison',
    },
  },
  {
    codex: { keys: ['structures'] },
    edit: { dataset: 'structures' },
  },
  {
    exiges: ['source'],
    /** LDB 14 l.86 ; LDB 85 l.329 */
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const e = v as { id: string; occulte?: unknown; maison?: unknown; size?: unknown };
        const sansRaison = typeof e.maison !== 'string' || !e.maison;
        if (e.occulte === false && sansRaison)
          ctx.addIssue({
            code: 'custom',
            path: ['maison'],
            message: `${e.id} : \`occulte: false\` sans \`maison\` — aucun folio ne rend une Structure transparente (LDB 14 l.86), l’arbitrage se nomme.`,
          });
        if (e.size != null && sansRaison)
          ctx.addIssue({
            code: 'custom',
            path: ['maison'],
            message: `${e.id} : \`taille\` sans \`maison\` — aucune table de source n’imprime la Taille d’une Structure (AA 77 l.7 la laisse à déterminer), l’arbitrage se nomme.`,
          });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
