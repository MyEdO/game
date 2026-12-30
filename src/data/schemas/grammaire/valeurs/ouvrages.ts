import { nommerChamps } from '../meta';
import { z } from 'zod';
import { structureDuDomaine } from '../interne/domaine';
import { refOuSpec, refs } from '../ref';
import { availabilitySchema } from './enums';
import { maisonSchema } from './source';

/** Les ouvrages qu'un Talent vise : ceux de l'un des `groupes` d'objets, faits par l'un des `metiers`. CRB 021 l.149, l.482 */
const ouvragesDeMetier = {
  metiers: z.array(refOuSpec('skill')).min(1),
  groupes: refs('weaponGroup', { min: 1 }),
};
const LIBELLES_DES_OUVRAGES = { metiers: { label: 'Métiers' }, groupes: { label: 'Groupes d’objets' } } as const;
/** CRB 021 l.149 ; VDM 12 l.419 */
export const concoctionSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...ouvragesDeMetier, groupes: ouvragesDeMetier.groupes.optional(), dureUnInterlude: z.literal(true).optional() }), { ...LIBELLES_DES_OUVRAGES, groupes: { label: 'Groupes d’objets', hint: 'Absent : tout ouvrage de ces Métiers' }, dureUnInterlude: { label: 'Perdu au prochain interlude', hint: 'Absent : l’ouvrage se garde' } }),
  { raison: 'les ouvrages menés sans atelier par un Talent : seules les capacités de combat les composent', ticket: 7376 });
/** CRB 021 l.482 */
export const dosesEnPlusSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...ouvragesDeMetier, doses: z.number().int().min(1) }),
  { ...LIBELLES_DES_OUVRAGES, doses: { label: 'Doses en plus' } }),
{ raison: 'les doses qu’un Talent ajoute à ses ouvrages : seules les capacités de combat les composent', ticket: 7376 });

/** L'objet que le porteur d'un Talent tire de ses poches et paie à l'instant : Encombrement au plus `encMax`, `parSeance`
 *  fois par niveau et par séance, puis `puisChance` Points de Chance par usage (absent : plus aucun). Ce qu'il est crédible
 *  d'avoir acheté se borne à la Disponibilité `disponibilites`, valeur maison que `maison` motive. LDB 10 ; CRB 021 l.740 */
export const objetPrevuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  encMax: z.number().int().min(0),
  parSeance: z.number().int().min(1),
  puisChance: z.number().int().min(1).optional(),
  disponibilites: z.array(availabilitySchema).min(1),
  maison: maisonSchema,
}), {
  encMax: { label: 'Encombrement maximum' },
  parSeance: { label: 'usages par séance et par niveau' },
  puisChance: { label: 'puis, Points de Chance par usage', hint: 'Absent : aucun usage de plus' },
  disponibilites: { label: 'Disponibilités crédibles' },
  maison: { label: 'arbitrage maison' },
}), { raison: 'l’objet prévu d’un Talent : seules les capacités de combat le composent', ticket: 7376 });
