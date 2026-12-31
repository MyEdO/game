/**
 * Schéma de `creatureTemplates.json` — les gabarits de créature (MyEdO/game#6005) : ce qu'un gabarit ajoute à une créature
 * du bestiaire au spawn (`deplierLeProfil`, `engine/gabaritsDeCreature.ts`). Un gabarit est offert à l'édition du
 * cœur de son livre (`offertASonEdition`). CRB 113 ; TT 03 l.365-487 ; TT 10 l.95-227, MyEdO/game#6016
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ref, refs } from '../../grammaire/ref';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import {
  admissionDeGabaritSchema,
  competencesDeGabaritSchema,
  dotationsDeGabaritSchema,
  moitieDeGabaritSchema,
  OPTIONS_DU_GABARIT,
  optionDeGabaritSchema,
  sortsDeGabaritSchema,
  talentDeGabaritSchema,
} from '../../grammaire/gabaritDeCreature';
import { listeCle, ouvrirPortees } from '../../grammaire/collection-cle';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { traitInstanceSchema, traitsRetiresSchema } from '../../grammaire/reference';

/** Un bonus de gabarit : un entier non nul, négatif compris. TT 10 l.163, l.179, l.193, l.205 */
const bonusSchema = z.number().int().refine((n) => n !== 0, 'bonus nul : omets la clé');

export const file = 'creatureTemplates.json';
export const famille = 'entite';

/** Les champs qu'une variante republie : le même gabarit imprimé par un livre de chaque cœur. CCF 06-13 ; TOS 17 */
export const VARIANT_RESOLVED_FIELDS = ['source', 'alsoIn', 'descRef', 'maison', 'characteristics', 'skills', 'talents', 'dotations', 'spells', 'options'] as const;

const doc = document(
  'creatureTemplates',
  famille,
  {
    characteristics: z.partialRecord(charKeySchema, bonusSchema),
    /** EERC 027 l.17 */
    caracteristiquesFixees: z.partialRecord(charKeySchema, z.number().int().min(0)).optional(),
    moitie: moitieDeGabaritSchema.optional(),
    /** TT 10 l.179, l.193, l.205 */
    movement: bonusSchema.optional(),
    skills: competencesDeGabaritSchema.optional(),
    talents: listeSansCle(z.array(talentDeGabaritSchema)).optional(),
    /** TT 10 l.117-227 */
    ajouteTraits: listeSansCle(z.array(traitInstanceSchema)).optional(),
    retireTraits: traitsRetiresSchema.min(1).optional(),
    dotations: dotationsDeGabaritSchema.optional(),
    spells: sortsDeGabaritSchema.optional(),
    /** TT 10 l.227 */
    sortsConnus: refs('spell', { min: 1 }).optional(),
    /** TT 10 l.195 */
    joursSansManger: z.number().int().positive().optional(),
    /** TT 03 l.425, l.443 */
    options: listeCle(optionDeGabaritSchema, 'id').optional(),
    /** TT 03 l.110, l.220, l.276, l.324 */
    exclut: refs('creature', { min: 1 }).optional(),
    /** TT 10 l.97 */
    seulement: refs('creature', { min: 1 }).optional(),
    admet: admissionDeGabaritSchema.optional(),
    /** TT 10 l.99 */
    exclusif: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    /** TT 10 l.111 */
    requiert: ref('gabaritDeCreature').optional(),
  },
  {
    characteristics: { label: 'Caractéristiques', hint: 'Bonus ajouté à chaque Caractéristique de la créature de base' },
    caracteristiquesFixees: { label: 'Caractéristiques fixées', hint: 'Valeur que prend chaque Caractéristique, quels que soient le profil et ses bonus' },
    skills: { label: 'Compétences', hint: 'Augmentations portées au bonus, sans baisser celles de la créature' },
    talents: { label: 'Talents', hint: 'Talents ajoutés, à leur rang' },
    retireTraits: { label: 'Traits retirés', hint: 'Traits ôtés à la créature de base' },
    dotations: { label: 'Dotations', hint: 'Objets ajoutés à la créature, portés' },
    spells: { label: 'Sorts', hint: 'Au plus ce nombre de sorts de Magie mineure et du Domaine' },
    movement: { label: 'Mouvement', hint: 'Bonus ajouté au Mouvement de la créature de base' },
    ajouteTraits: { label: 'Traits ajoutés', hint: 'Traits posés sur la créature ; un Trait qu’elle porte déjà prend les champs que le gabarit pose et garde les autres' },
    sortsConnus: { label: 'Sorts connus', hint: 'Sorts que le gabarit donne à la créature' },
    joursSansManger: { label: 'Jours sans manger', hint: 'La créature n’a pas mangé depuis ce nombre de jours : la faim suit son cours tant qu’elle porte ce gabarit' },
    options: { label: 'Options', hint: 'Ce que l’auteur peut prendre en plus, option par option' },
    exclut: { label: 'Créatures exclues', hint: 'Créatures auxquelles le gabarit ne s’applique pas' },
    moitie: { label: 'Réduit de moitié', hint: 'Caractéristiques et Indices de Traits de la créature de base, arrondis à l’inférieur' },
    admet: { label: 'Admission par le profil', hint: 'Traits et Taille qu’il faut à la créature de base' },
    seulement: { label: 'Créatures admises', hint: 'Présentes : seules ces créatures prennent le gabarit' },
    exclusif: { label: 'Groupe exclusif', hint: 'Une créature prend au plus un gabarit de ce groupe' },
    requiert: { label: 'Gabarit requis', hint: 'Gabarit appliqué avant celui-ci' },
  },
  {
    codex: { keys: ['creatureTemplates'] },
    edit: { dataset: 'creatureTemplates' },
  },
  {
    variantes: VARIANT_RESOLVED_FIELDS,
    affinerEntree: (entree) =>
      ouvrirPortees(entree.superRefine((v, ctx) => {
        type Options = readonly { id: string; dotations?: readonly unknown[]; skills?: readonly unknown[]; talents?: readonly unknown[]; ajouteTraits?: readonly unknown[]; monture?: unknown; requiert?: { id: string } }[];
        const g = v as { id: string; characteristics: object; caracteristiquesFixees?: object; options?: Options; variants?: readonly { options?: Options }[] };
        for (const k of Object.keys(g.caracteristiquesFixees ?? {})) {
          if (k in g.characteristics) ctx.addIssue({ code: 'custom', path: ['caracteristiquesFixees', k], message: `creatureTemplates.json : « ${g.id} » fixe et augmente la même Caractéristique « ${k} ».` });
        }
        const juger = (options: Options, chemin: (string | number)[]): void => {
          for (const [i, o] of options.entries()) {
            if (!o.dotations?.length && !o.skills?.length && !o.talents?.length && !o.ajouteTraits?.length && !o.monture) ctx.addIssue({ code: 'custom', path: [...chemin, i], message: `creatureTemplates.json : l’option « ${o.id} » de « ${g.id} » n’ajoute rien.` });
            if (o.requiert !== undefined && o.requiert.id === o.id) ctx.addIssue({ code: 'custom', path: [...chemin, i, 'requiert'], message: `creatureTemplates.json : l’option « ${o.id} » de « ${g.id} » se requiert elle-même.` });
          }
        };
        juger(g.options ?? [], ['options']);
        for (const [i, variante] of (g.variants ?? []).entries()) juger(variante.options ?? [], ['variants', i, 'options']);
      }), [OPTIONS_DU_GABARIT]),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const cles = doc.cles;

export const exposition = doc.exposition;
