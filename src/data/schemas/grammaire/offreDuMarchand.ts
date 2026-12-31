/** Les conditions de vente d'un marchand, à son archétype (`defs/commerce/merchants.ts`) et à sa surcharge de scène
 *  (`defs-scenes/scene.ts`). HEPG 09 l.5, l.103-120 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { qualityRefSchema } from './reference';
import { ref, refs } from './ref';
import { INSTANCIABLE_PAR_ID } from './sousListes';
import { availabilitySchema, enumNomme } from './valeurs/enums';
import { moneySchema } from './valeurs/monnaie';
import { trappingCategorieSchema } from './valeurs/recolte';

/** Les unités qu'un marchand vend et reprend. #619 ; #7899 */
export const uniteAchetableSchema = enumNomme({
  bete: 'Bêtes',
  'vehicule-terrestre': 'Véhicules terrestres',
  navire: 'Navires',
  engin: 'Engins de siège',
});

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
}), { objet: { label: 'objet' }, price: { label: 'prix' }, availability: { label: 'disponibilité' } });

/** Les tarifs propres d'un marchand, un par objet. */
export const tarifsSchema = listeCle(tarifSchema, { nom: 'objet', de: (x) => x.objet.id });

/** Objets que ce marchand ne vend jamais. HEPG 09 l.105 */
export const exclusSchema = refs('trapping', { min: 1, sousListe: INSTANCIABLE_PAR_ID });

/** Les métiers et les institutions qu'une prise intéresse plus que le premier venu. Lustria 85 l.17-21 */
export const metierDAcheteurSchema = enumNomme({
  forgeron: 'forgeron',
  alchimiste: 'alchimiste',
  'guilde-d-ingenieurs': 'ingénieur',
  naturaliste: 'naturaliste',
  collectionneur: 'collectionneur',
  menagerie: 'ménagerie impériale',
  'maitre-des-betes': 'maître des bêtes',
  'lanceur-de-sorts': 'lanceur de sorts',
  'sorcier-imperial': 'sorcier impérial',
  'mage-elfe': 'mage elfe',
});

/** Qui paie un objet plus que le premier venu, et combien de fois sa valeur. Lustria 85 l.7, l.17-21 */
export const acheteursPreferesSchema = listeCle(nommerChamps(z.strictObject({
  acheteur: metierDAcheteurSchema,
  facteur: z.int().min(2),
}), { acheteur: { label: 'acheteur' }, facteur: { label: 'fois sa valeur' } }), { nom: 'métier de l’acheteur', de: (x) => x.acheteur });

export type AcheteurPrefere = z.infer<typeof acheteursPreferesSchema>[number];

/** Ce qu'un marchand est pour qui lui vend : ses métiers, et s'il ne prend que ce qu'ils recherchent. Lustria 85 l.7 */
export const acheteurSchema = nommerChamps(z.strictObject({
  metiers: listeSansCle(z.array(metierDAcheteurSchema).min(1)),
  exclusif: z.literal(true).optional(),
}), { metiers: { label: 'métiers' }, exclusif: { label: 'exclusif', hint: 'Il ne vend rien et ne prend que ce que ses métiers recherchent' } });
