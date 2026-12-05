/**
 * Schéma de `creatureTemplates.json` — les gabarits de créature (MyEdO/game#6005) : ce qu'un gabarit ajoute à une créature
 * du bestiaire au spawn (`deplierLeProfil`, `engine/gabaritsDeCreature.ts`). Un gabarit est offert à l'édition du
 * cœur de son livre (`offertASonEdition`). CRB 113 ; TT p.16-17
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { refs } from '../grammaire/ref';
import { charKeySchema } from '../grammaire/valeurs';
import {
  competencesDeGabaritSchema,
  dotationsDeGabaritSchema,
  sortsDeGabaritSchema,
  talentDeGabaritSchema,
} from '../grammaire/gabaritDeCreature';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { traitsRetiresSchema } from '../grammaire/reference';

export const file = 'creatureTemplates.json';
export const famille = 'entite';

const doc = document(
  'creatureTemplates',
  famille,
  {
    caracteristiques: z.partialRecord(charKeySchema, z.number().int().positive()),
    competences: competencesDeGabaritSchema,
    talents: listeSansCle(z.array(talentDeGabaritSchema)).optional(),
    retireTraits: traitsRetiresSchema.min(1).optional(),
    dotations: dotationsDeGabaritSchema.optional(),
    sorts: sortsDeGabaritSchema.optional(),
    /** TT p.8-9, p.11, p.13, p.15 */
    exclut: refs('creature', { min: 1 }).optional(),
  },
  {
    caracteristiques: { label: 'Caractéristiques', hint: 'Bonus ajouté à chaque Caractéristique de la créature de base' },
    competences: { label: 'Compétences', hint: 'Augmentations portées au bonus, sans baisser celles de la créature' },
    talents: { label: 'Talents', hint: 'Talents ajoutés, à leur rang' },
    retireTraits: { label: 'Traits retirés', hint: 'Traits ôtés à la créature de base' },
    dotations: { label: 'Dotations', hint: 'Objets ajoutés à la créature, portés' },
    sorts: { label: 'Sorts', hint: 'Au plus ce nombre de sorts de Magie mineure et du Domaine' },
    exclut: { label: 'Créatures exclues', hint: 'Créatures auxquelles le gabarit ne s’applique pas' },
  },
  {
    codex: { keys: ['creatureTemplates'] },
    edit: { dataset: 'creatureTemplates' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
