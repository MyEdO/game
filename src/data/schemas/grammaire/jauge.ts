/** Le facteur d'une jauge (`jauges.json`, `src/engine/jauges.ts`), et la jauge que lisent les tables de mer. */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { ref } from './ref';
import { effetSigneSchema, sourceRefSchema } from './valeurs';

export const facteurDeJaugeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  effect: effetSigneSchema,
  groupe: z.string().min(1).optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  effect: { label: 'Effet' },
  groupe: { label: 'Groupe non cumulatif', texte: { regime: 'technique' } },
  source: { label: 'Source' },
}), { raison: 'ce qui déplace une jauge : seul le catalogue des jauges (`jauges.json`) déclare des facteurs', ticket: 7488 });

/** MDG 15 l.28, l.89, l.129 */
export const humeurLueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  jauge: ref('jauge'),
  modDePort: z.number(),
  source: sourceRefSchema,
}), {
  jauge: { label: 'Jauge lue' },
  modDePort: { label: 'Modificateur d’événement au port' },
  source: { label: 'Source' },
}), { raison: 'la jauge que lisent ensemble les trois tables de mer : seul `sea-events.json` les porte', ticket: 7488 });
