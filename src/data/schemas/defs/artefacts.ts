/**
 * Schéma de `artefacts.json` — les genres d'artefact magique et ce que coûte leur création (MyEdO/game#738).
 * Désignés par `ref('artefact')` depuis les capacités magiques (`qualities.json`, `artefacts`) ; le genre d'un objet du
 * catalogue se lit par `genreDArtefactDe` (`src/engine/qualities/craftEconomy.ts`). ADE II 04 l.25-36
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { coutDArtefactSchema } from '../grammaire/creationDArtefact';
import { availabilitySchema } from '../grammaire/valeurs';
import { trappingCategorieSchema } from '../grammaire/valeurs';

export const file = 'artefacts.json';
export const famille = 'entite';

const doc = document(
  'artefacts',
  famille,
  {
    cout: coutDArtefactSchema.optional(),
    semaines: z.number().int().positive().optional(),
    unites: z.number().int().min(2).optional(),
    /** La rareté de l'objet à créer, qui fixe la Difficulté du Métier, quand sa fiche n'en imprime pas. ADE II 04 l.94 */
    availability: availabilitySchema.optional(),
    /** Les Possessions qu'on enchante en ce genre : leurs catégories, ou le bouclier. ADE II 04 l.27-30 */
    categories: z.array(trappingCategorieSchema).min(1).optional(),
    shield: z.literal(true).optional(),
  },
  {
    cout: { label: 'Coût de fabrication', hint: 'Le prix de l’objet ou le NI du Sort, multiplié ; absent, aucun tarif' },
    semaines: { label: 'Temps de création (semaines)', hint: 'Absent, aucun délai imprimé' },
    unites: { label: 'Unités', hint: 'Les unités que produit une création ; absent, une seule' },
    availability: { label: 'Disponibilité', hint: 'La rareté de l’objet à créer, quand sa fiche n’en imprime pas ; absent, il ne se fabrique pas' },
    categories: { label: 'Catégories couvertes', hint: 'Les Possessions qu’on enchante en ce genre ; absent, aucune' },
    shield: { label: 'Bouclier', hint: 'Le genre couvre les boucliers' },
  },
  {
    codex: { keys: ['artefacts'] },
    edit: { dataset: 'artefacts' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => entree.superRefine((genre, ctx) => {
      if ((!genre.categories && !genre.shield) || (coutDArtefactSchema.safeParse(genre.cout).data?.base === 'prix' && genre.semaines !== undefined)) return;
      ctx.addIssue({ code: 'custom', path: [genre.shield ? 'shield' : 'categories'], message: 'Un genre qui couvre des Possessions se paie sur leur prix et porte son temps de création.' });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
