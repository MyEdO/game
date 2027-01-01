/** Le fonds où se tirent les Sorts d'un grimoire. VDM 76 l.81-95 */
import { z } from 'zod';
import { nommerChamps } from '../meta';
import { ref } from '../ref';

/** Les Sorts parmi lesquels se tire un grimoire. VDM 76 l.85-95 */
export const fondsDeSortsSchema = nommerChamps(z.strictObject({
  domains: z.array(ref('domain')).min(1).optional(),
  communs: z.literal(true).optional(),
  mineurs: z.literal(true).optional(),
}).refine(({ domains, communs, mineurs }) => domains || communs || mineurs, 'un fonds nomme au moins une sorte de Sorts'), {
  domains: { label: 'Domaines', hint: 'De plusieurs, un grimoire aléatoire en désigne un au dé ; un livre connu les confond' },
  communs: { label: 'Sorts d’Arcane communs' },
  mineurs: { label: 'Sorts mineurs' },
});
