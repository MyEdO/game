/** LE DÉCLENCHEUR D'UN MODIFICATEUR D'EXPOSITION À L'EAU (`water-exposure.json › modificateurs[].auto`). MSRC 16 l.11-63 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { idDe } from './ref';
import { plageSchema } from './valeurs/plages';

const DE_L_EAU = { raison: 'ce qui aggrave une exposition à l’eau, que cette seule table compose', ticket: 1463 } as const;

/** Union PLATE (pas `discriminatedUnion` — `woundsLost` a 2 formes selon `op`, discriminant non-unique
 *  sur `kind` seul). */
export const waterExposureAutoSchema = z.union([
  structureDuDomaine(nommerChamps(z.strictObject({ kind: z.literal('woundsRemaining'), op: z.literal('<='), value: z.number() }), { kind: { label: 'Type' }, op: { label: 'Opération' }, value: { label: 'Valeur' } }, { label: 'Blessures restantes au plus' }), DE_L_EAU),
  structureDuDomaine(nommerChamps(z.strictObject({ kind: z.literal('woundsLost'), op: z.literal('>='), value: z.number() }), { kind: { label: 'Type' }, op: { label: 'Opération' }, value: { label: 'Valeur' } }, { label: 'Blessures perdues au moins' }), DE_L_EAU),
  structureDuDomaine(nommerChamps(z.strictObject({ kind: z.literal('woundsLost'), op: z.literal('between'), ...plageSchema.shape }), { kind: { label: 'Type' }, op: { label: 'Opération' }, ...metaDesChamps(plageSchema, { exigees: true }) }, { label: 'Blessures perdues entre' }), DE_L_EAU),
  structureDuDomaine(nommerChamps(z.strictObject({ kind: z.literal('perCondition'), etat: idDe('etat') }), { kind: { label: 'Type' }, etat: { label: 'État' } }, { label: 'Par État' }), DE_L_EAU),
  structureDuDomaine(nommerChamps(z.strictObject({ kind: z.literal('hasCondition'), etat: idDe('etat') }), { kind: { label: 'Type' }, etat: { label: 'État' } }, { label: 'Sous un État' }), DE_L_EAU),
]);
