/**
 * Schéma de `contacts.json` — les SORTES DE CONTACT qu'un héros établit (MyEdO/game#7420) : son Statut, dont l'Activité
 * paie le montant ; son profil au bestiaire ; la table de son évolution, tirée à chaque interlude ; ce qu'un receleur
 * écoule par mois selon son service. Désignée par `ref('contact')` depuis les ops, la Condition `contact` et les niveaux
 * d'une sorte d'établissement. DSLF 043-053
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ref } from '../../grammaire/ref';
import { statutSchema } from '../../grammaire/valeurs/recolte';
import { evenementDInterludeSchema } from '../../grammaire/etablissement';
import { serviceDuContactSchema } from '../../grammaire/contacts';

export const file = 'contacts.json';
export const famille = 'entite';

const doc = document(
  'contacts',
  famille,
  {
    statut: statutSchema,
    profil: ref('creature'),
    evenementDInterlude: evenementDInterludeSchema,
    recel: z.array(z.number().int().min(1)).length(serviceDuContactSchema.options.length).optional(),
  },
  {
    statut: { label: 'Statut', hint: 'Une pièce de son Échelon par point de Standing : ce que coûte l’établir' },
    profil: { label: 'Profil', hint: 'Son profil au bestiaire' },
    evenementDInterlude: { label: 'Évolution', hint: 'La table que son héros tire pour lui à chaque interlude' },
    recel: { label: 'Recel par mois (sous de cuivre)', hint: 'La valeur des biens qu’il écoule par mois, du service exécrable au service excellent' },
  },
  {
    codex: { keys: ['contacts'] },
    edit: { dataset: 'contacts' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
