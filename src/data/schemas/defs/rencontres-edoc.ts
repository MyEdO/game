import { nommerChamps } from '../grammaire/meta';
/** EDOC 8 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { rangeeDeRencontreSchema } from '../grammaire/tablesDeVoyage';
import { listeCle } from '../grammaire/collection-cle';
import { deDeTirageSchema } from '../grammaire/valeurs';

export const file = 'rencontres-edoc.json';
export const famille = 'config';

const doc = document(
  'rencontres-edoc',
  famille,
  {
    die: deDeTirageSchema,
    tables: nommerChamps(z.strictObject({
      positives: listeCle(rangeeDeRencontreSchema, 'id'),
      fortuites: listeCle(rangeeDeRencontreSchema, 'id'),
      dangereuses: listeCle(rangeeDeRencontreSchema, 'id'),
    }), {
      positives: { label: 'Positives' },
      fortuites: { label: 'Fortuites' },
      dangereuses: { label: 'Dangereuses' },
    }),
  },
  {
    die: { label: 'Dé de tirage', hint: 'Expression du dé lancé pour tirer une rencontre (d100)' },
    tables: { label: 'Rencontres par catégorie', hint: 'Trois tables sœurs : positives, fortuites, dangereuses' },
  },
  {
    edit: { niche: { categories: { rencontresPositives: 'tables.positives', rencontresFortuites: 'tables.fortuites', rencontresDangereuses: 'tables.dangereuses' } } },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
