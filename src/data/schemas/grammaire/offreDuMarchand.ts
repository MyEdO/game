/** Les conditions de vente d'un marchand, à son archétype (`defs/commerce/merchants.ts`) et à sa surcharge de scène
 *  (`defs-scenes/scene.ts`). HEPG 09 l.5, l.103-120 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { listeSansCle } from './liste-sans-cle';
import { qualityRefSchema } from './reference';
import { ref, refs } from './ref';
import { INSTANCIABLE_PAR_ID } from './sousListes';
import { availabilitySchema } from './valeurs/enums';
import { moneySchema } from './valeurs/monnaie';
import { trappingCategorieSchema } from './valeurs/recolte';

/** Qualités de Fabrication que porte au moins tout objet vendu, hors des catégories, des groupes et des objets que les
 *  `sauf…` nomment. HEPG 09 l.5 */
export const qualitesMinimalesSchema = nommerChamps(z.strictObject({
  qualities: listeSansCle(z.array(qualityRefSchema).min(1)),
  saufCategories: z.array(trappingCategorieSchema).min(1).optional(),
  saufSubTypes: refs('weaponGroup', { min: 1 }).optional(),
  saufObjets: refs('trapping', { min: 1, sousListe: INSTANCIABLE_PAR_ID }).optional(),
}), {
  qualities: { label: 'qualités' },
  saufCategories: { label: 'sauf ces catégories' },
  saufSubTypes: { label: 'sauf ces groupes d’objets' },
  saufObjets: { label: 'sauf ces objets' },
});

/** Prix et Disponibilité d'un objet chez ce marchand, à la place de ceux de sa fiche. HEPG 09 l.103-120 */
export const tarifSchema = nommerChamps(z.strictObject({
  objet: ref('trapping', undefined, INSTANCIABLE_PAR_ID),
  price: moneySchema,
  availability: availabilitySchema,
  /** ADE II 04 l.43-52 */
  nonIdentifie: z.literal(true).optional(),
}), { objet: { label: 'objet' }, price: { label: 'prix' }, availability: { label: 'disponibilité' }, nonIdentifie: { label: 'vendu non identifié', hint: 'Le marchand annonce la magie de l’objet sans dire ce qu’elle fait' } });

/** Les tarifs propres d'un marchand, un par objet. */
export const tarifsSchema = listeCle(tarifSchema, { nom: 'objet', de: (x) => x.objet.id });

/** Un tirage de raretés à chaque réassort : `nombre` objets distincts de `parmi`, un exemplaire de chacun. Valeur maison MyEdO/game#5215 */
export const raretesSchema = listeSansCle(z.array(structureDuDomaine(nommerChamps(z.strictObject({
  nombre: z.number().int().positive(),
  parmi: refs('trapping', { min: 1, sousListe: INSTANCIABLE_PAR_ID }),
}).refine((r) => r.nombre <= r.parmi.length, { path: ['nombre'], message: 'Un tirage n’expose pas plus d’objets qu’il n’en compte.' }), {
  nombre: { label: 'exposés à la fois' },
  parmi: { label: 'parmi ces objets' },
}), { raison: 'Le tirage des raretés d’un étal appartient à l’archétype de marchand.', ticket: 5215 })).min(1));

/** Objets que ce marchand ne vend jamais. HEPG 09 l.105 */
export const exclusSchema = refs('trapping', { min: 1, sousListe: INSTANCIABLE_PAR_ID });
