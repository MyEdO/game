/** CE QU'UNE CAPACITÉ MAGIQUE FAIT À SON OBJET (MyEdO/game#740). ADE II 04 l.343-396 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';
import { listeSansCle } from './liste-sans-cle';
import { refs } from './ref';
import { qualityRefSchema } from './reference';
import { enumNomme } from './valeurs';

const admission = (raison: string) => ({ raison, ticket: 740 });

/** ADE II 04 l.393-394 */
export const protectriceMajoreeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  valeur: z.number(),
  contre: enumNomme({ distance: 'Arme à distance' }).optional(),
}), {
  valeur: { label: 'Majoration' },
  contre: { label: 'Contre', hint: 'Vide, contre toute attaque' },
}), admission('la majoration de l’Atout Protectrice : seule la capacité d’une Qualité la déclare'));

/** ADE II 04 l.368, l.370, l.395 */
export const sauvegardeDObjetSchema = structureDuDomaine(nommerChamps(z.strictObject({
  faces: z.number(),
  sens: enumNomme({ auMoins: 'au moins', auPlus: 'au plus' }),
  indice: z.number(),
  contre: enumNomme({ projectileMagique: 'Projectile magique' }).optional(),
}), {
  faces: { label: 'Faces du dé' },
  sens: { label: 'Sens' },
  indice: { label: 'Indice' },
  contre: { label: 'Contre', hint: 'Vide, contre toute attaque qui touche où la pièce est portée' },
}), admission('le dé qui fait ignorer un coup : seule la capacité d’une Qualité le déclare'));

/** Ce qu'une Qualité, dont les capacités ont la forme `capacites`, ajoute ou retire à l'objet d'un de ces Groupes.
 *  ADE II 04 l.343, l.365 */
export const clauseDuGroupeDe = <C,>(capacites: z.ZodType<C>) => structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
  groupes: refs('weaponGroup', { min: 1 }),
  capabilities: capacites.optional(),
  confere: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
  retire: refs('quality', { min: 1 }).optional(),
}), {
  groupes: { label: 'Groupes de l’objet' },
  capabilities: { label: 'Capacités mécaniques' },
  confere: { label: 'Qualités conférées' },
  retire: { label: 'Qualités retirées' },
}), 'clauseDuGroupeDe', 'clause', { capabilities: capacites }), admission('ce qu’une Qualité donne selon le Groupe de l’objet : seule `qualities.json` le déclare'));
