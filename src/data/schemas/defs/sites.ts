/** Lustria 84 l.21-51. */
import { z } from 'zod';
import { nommerChamps, metaDesChamps } from '../grammaire/meta';
import { document } from '../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../grammaire/couverture-table';
import { maisonSchema, plageOuverteSchema } from '../grammaire/valeurs';
import { affinerAvecCatalogues, refs } from '../grammaire/ref';
import { entreeDe } from '../catalogue/catalogue';
import { META_PROSE, proseAdressable, type ContexteProse } from '../grammaire/prose';

export const file = 'sites.json';
export const famille = 'config';

/** La prose d'une rangée de site est adressée à sa cellule du livre. */
const PROSE: ContexteProse = { type: 'sites', exigeProse: true, porteurs: ['descRef'] };

/** Une rangée : ce qu'est devenu le site et les Activités qui le fouillent ; répétable, elle compte une défense
 *  (`defense` de l'Activité). Lustria 84 l.44, l.50 ; MyEdO/game#7129 */
export const rangee = nommerChamps(proseAdressable(affinerAvecCatalogues(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  fouilles: refs('activity', { min: 1 }),
  repetable: z.literal(true).optional(),
  surPiste: z.literal(true).optional(),
  maison: maisonSchema.optional(),
}), (lire) => {
  const cat = lire.catalogueLu('activity');
  return (r, ctx) => {
    if (r.repetable && !r.fouilles.some((id) => entreeDe('activities', id, cat())?.defense)) {
      ctx.addIssue({ code: 'custom', path: ['repetable'], message: `${file} › ${r.id} : une rangée répétable compte au moins une fouille de défense (« defense » de l’Activité).` });
    }
  };
}), PROSE), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  fouilles: { label: 'fouilles' },
  repetable: { label: 'Répétables', hint: 'Les fouilles de la rangée se rejouent après une trouvaille' },
  surPiste: { label: 'Sur la piste', hint: 'Fouilles offertes seulement au groupe entré sur la piste d’une autre expédition' },
  maison: { label: 'arbitrage maison' },
  ...META_PROSE,
});

type Document = TableTiree & { borneHauteOuverte?: boolean };

const doc = document(
  'sites',
  famille,
  { borneHauteOuverte: z.boolean().optional() },
  { borneHauteOuverte: { label: 'Borne haute ouverte' } },
  {
    edit: { niche: { categories: { citesTemples: 'entries' } } },
  },
  {
    rangee,
    deDeTirage: true,
    // Lustria 84 l.11.
    affinerEntree: couvertureDeclareeDuDe<Document>(file, (table) => (table.borneHauteOuverte ? 'ouverte' : 'fermee')),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
