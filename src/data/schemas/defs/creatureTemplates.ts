/**
 * Schéma de `creatureTemplates.json` — les gabarits de créature (MyEdO/game#6005) : ce qu'un gabarit ajoute à une créature
 * du bestiaire au spawn (`deplierLeProfil`, `engine/gabaritsDeCreature.ts`). Un gabarit est offert à l'édition du
 * cœur de son livre (`offertASonEdition`). CRB 113 ; TT p.16-17 ; TT p.88-89, MyEdO/game#6016
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { idDe, refs } from '../grammaire/ref';
import { charKeySchema } from '../grammaire/valeurs';
import {
  competencesDeGabaritSchema,
  dotationsDeGabaritSchema,
  optionDeGabaritSchema,
  sortsDeGabaritSchema,
  talentDeGabaritSchema,
} from '../grammaire/gabaritDeCreature';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { traitInstanceSchema, traitsRetiresSchema } from '../grammaire/reference';

/** Un bonus de gabarit : un entier non nul, négatif compris. TT p.88-89 */
const bonusSchema = z.number().int().refine((n) => n !== 0, 'bonus nul : omets la clé');

export const file = 'creatureTemplates.json';
export const famille = 'entite';

const doc = document(
  'creatureTemplates',
  famille,
  {
    caracteristiques: z.partialRecord(charKeySchema, bonusSchema),
    /** TT p.88-89 */
    mouvement: bonusSchema.optional(),
    competences: competencesDeGabaritSchema.optional(),
    talents: listeSansCle(z.array(talentDeGabaritSchema)).optional(),
    /** TT p.88-89 */
    ajouteTraits: listeSansCle(z.array(traitInstanceSchema)).optional(),
    retireTraits: traitsRetiresSchema.min(1).optional(),
    dotations: dotationsDeGabaritSchema.optional(),
    sorts: sortsDeGabaritSchema.optional(),
    /** TT p.89 */
    sortsConnus: refs('spell', { min: 1 }).optional(),
    /** TT p.16-17 */
    options: listeSansCle(z.array(optionDeGabaritSchema)).optional(),
    /** TT p.8-9, p.11, p.13, p.15 */
    exclut: refs('creature', { min: 1 }).optional(),
    /** TT p.88 */
    seulement: refs('creature', { min: 1 }).optional(),
    /** TT p.88 */
    exclusif: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    /** TT p.88 */
    requiert: idDe('gabaritDeCreature').optional(),
  },
  {
    caracteristiques: { label: 'Caractéristiques', hint: 'Bonus ajouté à chaque Caractéristique de la créature de base' },
    competences: { label: 'Compétences', hint: 'Augmentations portées au bonus, sans baisser celles de la créature' },
    talents: { label: 'Talents', hint: 'Talents ajoutés, à leur rang' },
    retireTraits: { label: 'Traits retirés', hint: 'Traits ôtés à la créature de base' },
    dotations: { label: 'Dotations', hint: 'Objets ajoutés à la créature, portés' },
    sorts: { label: 'Sorts', hint: 'Au plus ce nombre de sorts de Magie mineure et du Domaine' },
    mouvement: { label: 'Mouvement', hint: 'Bonus ajouté au Mouvement de la créature de base' },
    ajouteTraits: { label: 'Traits ajoutés', hint: 'Traits posés sur la créature ; un Trait qu’elle porte déjà prend la valeur du gabarit' },
    sortsConnus: { label: 'Sorts connus', hint: 'Sorts que le gabarit donne à la créature' },
    options: { label: 'Options', hint: 'Ce que l’auteur peut prendre en plus, option par option' },
    exclut: { label: 'Créatures exclues', hint: 'Créatures auxquelles le gabarit ne s’applique pas' },
    seulement: { label: 'Créatures admises', hint: 'Présentes : seules ces créatures prennent le gabarit' },
    exclusif: { label: 'Groupe exclusif', hint: 'Une créature prend au plus un gabarit de ce groupe' },
    requiert: { label: 'Gabarit requis', hint: 'Gabarit appliqué avant celui-ci' },
  },
  {
    codex: { keys: ['creatureTemplates'] },
    edit: { dataset: 'creatureTemplates' },
  },
  {
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const g = v as { id: string; options?: readonly { id: string; dotations?: readonly unknown[]; competences?: readonly unknown[]; requiert?: string }[] };
        const ids = (g.options ?? []).map((o) => o.id);
        for (const [i, o] of (g.options ?? []).entries()) {
          if (ids.indexOf(o.id) !== i) ctx.addIssue({ code: 'custom', path: ['options', i, 'id'], message: `creatureTemplates.json : « ${g.id} » porte deux options « ${o.id} ».` });
          if (!o.dotations?.length && !o.competences?.length) ctx.addIssue({ code: 'custom', path: ['options', i], message: `creatureTemplates.json : l’option « ${o.id} » de « ${g.id} » n’ajoute rien.` });
          if (o.requiert !== undefined && (o.requiert === o.id || !ids.includes(o.requiert))) ctx.addIssue({ code: 'custom', path: ['options', i, 'requiert'], message: `creatureTemplates.json : l’option « ${o.id} » de « ${g.id} » requiert « ${o.requiert} », qui n’est aucune autre de ses options.` });
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
