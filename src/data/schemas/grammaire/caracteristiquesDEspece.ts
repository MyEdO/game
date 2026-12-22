/**
 * CE QU'UNE ESPÈCE IMPRIME DE SES CARACTÉRISTIQUES (#7465), au-delà d'une base en nombre. ADE3 68
 *
 * Structures du domaine (`structureDuDomaine`) : chacune n'a qu'un def.
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { ref } from './ref';
import { charKeySchema } from './valeurs';
import { structureDuDomaine } from './interne/domaine';

/** Une Caractéristique tirée : ses d10 et sa part fixe (`VariationDeCaracteristique`, `engine/statblock.ts`). ADE3 68 l.14-31 */
export const variationDeCaracteristiqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  des: z.union([z.literal(1), z.literal(2)]),
  fixe: z.number(),
}), {
  des: { label: 'd10' },
  fixe: { label: 'Part fixe' },
}), { raison: 'les dés et la part fixe d’une Caractéristique : seule une espèce les imprime', ticket: 7465 });

/** Une Compétence et la Caractéristique dont elle dépend chez l'espèce. ADE3 68 l.91-94 */
export const caracteristiqueDeCompetenceSchema = structureDuDomaine(
  ref('skill', { characteristic: nommerNoeud(charKeySchema, { nom: 'caractéristique' }) }),
  { raison: 'la Caractéristique d’une Compétence chez une espèce : seule une espèce la change', ticket: 7465 },
);
