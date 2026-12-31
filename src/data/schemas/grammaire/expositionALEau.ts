/** LE DÉCLENCHEUR D'UN MODIFICATEUR D'EXPOSITION À L'EAU (`water-exposure.json › modificateurs[].auto`). MSRC 54 l.3-55 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from './meta';
import { idDe } from './ref';
import { plageSchema } from './valeurs/plages';

/** Union PLATE (pas `discriminatedUnion` — `woundsLost` a 2 formes selon `op`, discriminant non-unique
 *  sur `kind` seul). */
export const waterExposureAutoSchema = z.union([
  nommerChamps(z.strictObject({ kind: z.literal('woundsRemaining'), op: z.literal('<='), value: z.number() }), { kind: { label: 'Type' }, op: { label: 'Opération' }, value: { label: 'Valeur' } }, { label: 'Blessures restantes au plus' }),
  nommerChamps(z.strictObject({ kind: z.literal('woundsLost'), op: z.literal('>='), value: z.number() }), { kind: { label: 'Type' }, op: { label: 'Opération' }, value: { label: 'Valeur' } }, { label: 'Blessures perdues au moins' }),
  nommerChamps(z.strictObject({ kind: z.literal('woundsLost'), op: z.literal('between'), ...plageSchema.shape }), { kind: { label: 'Type' }, op: { label: 'Opération' }, ...metaDesChamps(plageSchema, { exigees: true }) }, { label: 'Blessures perdues entre' }),
  nommerChamps(z.strictObject({ kind: z.literal('perCondition'), etat: idDe('etat') }), { kind: { label: 'Type' }, etat: { label: 'État' } }, { label: 'Par État' }),
  nommerChamps(z.strictObject({ kind: z.literal('hasCondition'), etat: idDe('etat') }), { kind: { label: 'Type' }, etat: { label: 'État' } }, { label: 'Sous un État' }),
]);
