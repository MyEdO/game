/**
 * Schéma de `jauges.json` — les JAUGES nommées : un score que son `porteur` tient (`JaugesPortees`,
 * `src/engine/jauges.ts`), né à sa `base` et déplacé par l'op `jauge`, d'une variation libre ou d'un de ses `facteurs`.
 * `uneFois`, `groupe` d'un facteur (valeur `maison` de l'entrée) : `compterLeFacteur`. MDG 15 l.85, l.97-124
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { listeCle } from '../grammaire/collection-cle';
import { facteurDeJaugeSchema } from '../grammaire/jauge';
import { enumNomme } from '../grammaire/valeurs';

export const file = 'jauges.json';
export const famille = 'entite';

const doc = document(
  'jauges',
  famille,
  {
    porteur: enumNomme({ navire: 'Navire' }),
    base: z.number().int(),
    uneFois: z.literal(true).optional(),
    facteurs: listeCle(facteurDeJaugeSchema, 'id', { espace: {} }),
  },
  {
    porteur: { label: 'Porteur', hint: 'Qui tient la jauge' },
    base: { label: 'Base', hint: 'Le score de départ' },
    uneFois: { label: 'Chaque facteur une seule fois', hint: 'Un facteur déjà compté sur un porteur n’y compte plus' },
    facteurs: { label: 'Facteurs', hint: 'Ce qui déplace la jauge, chacun de son effet en dés signés ; dans un même groupe, seul le meilleur effet obtenu compte' },
  },
  {
    codex: { keys: ['jauges'] },
    edit: { dataset: 'jauges' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const { uneFois, facteurs } = v as { uneFois?: true; facteurs: { groupe?: string }[] };
      if (uneFois) return;
      facteurs.forEach((f, i) => {
        if (f.groupe !== undefined) ctx.addIssue({ code: 'custom', path: ['facteurs', i, 'groupe'], message: 'Un groupe non cumulatif exige une jauge où chaque facteur compte une seule fois.' });
      });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
