import { metaDesChamps, nommerNoeud } from '../../grammaire/meta';
/** EDOC 084 l.119 */
import { z } from 'zod';
import type { PorteurDeDe } from '../../../../engine/tables';
import { document } from '../../grammaire/document';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { ref } from '../../grammaire/ref';

export const file = 'obsessions.json';
export const famille = 'config';

const plage = metaDesChamps(plageSchema, { exigees: true });

/** Une rangée du 2d10 : la référence du Groupe qu'elle désigne, à sa fourchette. EDOC 084 l.166, l.183. */
export const rangee = ref('groupe', {
  min: nommerNoeud(z.number(), { nom: plage.min.label }),
  max: nommerNoeud(z.number(), { nom: plage.max.label }),
});

const doc = document(
  'obsessions',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { obsessions: 'entries' } } },
  },
  { rangee, deDeTirage: true },
);

export const schema = doc.schema satisfies z.ZodType<PorteurDeDe>;
export const meta = doc.meta;

export const exposition = doc.exposition;
