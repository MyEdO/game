/** EDOC 145 l.376 ; MSRC 72 l.257 ; ZI 52 l.3 ; PDTP 01 l.3 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { sexeSchema } from '../../grammaire/valeurs/apparence';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { metaDesChamps } from '../../grammaire/meta';
import { ref } from '../../grammaire/ref';
import { dotationDeCatalogueSchema, sommeSchema } from '../../grammaire/reference';
import { ficheDeHerosSchema } from '../../grammaire/ficheDeHeros';

export const file = 'pregens.json';
export const famille = 'entite';

const entier = (min: number) => z.number().int().min(min);

const doc = document(
  'pregens',
  famille,
  {
    ...ficheDeHerosSchema.shape,
    trappings: listeSansCle(z.array(dotationDeCatalogueSchema)),
    xp: entier(0),
    motivation: ref('motivation'),
    age: entier(1),
    sex: sexeSchema,
    /** La « Richesse de départ » imprimée. */
    richesse: sommeSchema,
  },
  {
    ...metaDesChamps(ficheDeHerosSchema, { exigees: true }),
    xp: { label: 'Expérience actuelle' },
    motivation: { label: 'Motivation' },
    age: { label: 'Âge' },
    sex: { label: 'Sexe', hint: 'Sexe visuel (cosmétique)' },
    richesse: { label: 'Richesse de départ', hint: 'La somme imprimée, tirée au recrutement' },
  },
  {
    codex: { keys: ['pregens'] },
    edit: { dataset: 'pregens' },
  },
  { exiges: ['desc', 'source'], fragmentsAdmis: ['blocs'], porteursDeProse: ['descRef'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
