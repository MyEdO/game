/**
 * Schéma de `options-de-creation.json` : ce que la création offre en plus de ses étapes à un personnage qui remplit `when`,
 * une rangée à choisir par option (`src/engine/optionsDeCreation.ts`). DPG 19 l.95-105 ; HEPG 19 l.13-38 ; HEPG 20 l.5-30
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { listeCle } from '../../grammaire/collection-cle';
import { conditionSchema } from '../../grammaire/mecanique/conditions';
import { accesDOptionSchema, augmentationsDOptionSchema, rangeeDOptionSchema } from '../../grammaire/optionDeCreation';
import { ref } from '../../grammaire/ref';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';

export const file = 'options-de-creation.json';
export const famille = 'entite';

const doc = document(
  'options-de-creation',
  famille,
  {
    gatedByRule: ref('regleOptionnelle').optional(),
    when: conditionSchema,
    acces: accesDOptionSchema.optional(),
    augmentations: augmentationsDOptionSchema.optional(),
    cumul: z.literal(true).optional(),
    enJeu: z.literal(true).optional(),
    rangees: listeCle(rangeeDOptionSchema, 'id'),
  },
  {
    gatedByRule: { label: 'Règle optionnelle requise' },
    when: { label: 'Pour qui', hint: 'Le personnage qui la remplit se voit offrir l’option' },
    acces: { label: 'Jet d’accès', hint: 'Absent : l’option se choisit' },
    augmentations: { label: 'Augmentations par rangée vécue', hint: 'Une Carrière par rangée, dont les Compétences du premier Niveau les reçoivent' },
    cumul: { label: 'Rangées cumulées', hint: 'La rangée choisie vit aussi toutes celles qui la précèdent dans la liste' },
    enJeu: { label: 'Prise en jeu', hint: 'À la place d’un Point de Destin accordé en récompense' },
    rangees: { label: 'Rangées', hint: 'Le joueur en choisit une ; de la plus récente à la plus ancienne quand elles se cumulent' },
  },
  {
    codex: { keys: ['optionsDeCreation'] },
    edit: { dataset: 'optionsDeCreation' },
  },
  {
    exiges: ['source'],
    // DPG 19 l.99, l.105 ; HEPG 20 l.19-26
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const option = v as { enJeu?: true; rangees: z.infer<typeof rangeeDOptionSchema>[] };
      const ages = option.rangees.flatMap(({ id, age }) => (age ? [{ ...age, id }] : []));
      const ecarts = ages.length ? ecartsDeCouverture(ages, Math.min(...ages.map((a) => a.min ?? 0)), 'ouverte', (a) => `la rangée « ${a.id} »`) : [];
      if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['rangees'], message: `Les âges des rangées ne se suivent pas : ${ecarts.join(' ; ')}.` });
      if (!option.enJeu) return;
      option.rangees.forEach(({ ops }, i) => {
        const octroie = ops?.some((op) => op.op === 'grantTrait' || op.op === 'grantTalent');
        if (octroie && !ops?.some((op) => op.op === 'grantTalent' && 'choix' in op.talent)) return;
        ctx.addIssue({ code: 'custom', path: ['rangees', i, 'ops'], message: 'Une rangée prise en jeu octroie un Trait ou un Talent, sans choix à faire.' });
      });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
