/**
 * CE QUE LA TAILLE AJOUTE AUX DÉGÂTS D'UN COUP DE MÊLÉE (MyEdO/game#6741) : selon l'écart de Taille, ou en Bonus de Force
 * selon la Taille du frappeur. Lu par `partDeTaille` et `frappeMortelleDeTaille` (`engine/size.ts`). LDB 85 l.358-362 ;
 * CRB 115 l.218-226
 *
 * Structures du domaine (`structureDuDomaine`) : le barème des Tailles (`sizes.json`) seul les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { variante } from './mecanique';
import { refs } from './ref';
import { sizeCategorySchema } from './valeurs';
import { structureDuDomaine } from './interne/domaine';

const DU_BAREME_DES_TAILLES = { raison: 'les Dégâts de Taille, que seul le barème des Tailles compose', ticket: 6741 } as const;

const atoutsDUnEcart = structureDuDomaine(nommerChamps(z.strictObject({
  ecart: z.number().int().min(1),
  atouts: refs('quality', { min: 1 }),
}), {
  ecart: { label: 'écart minimal' },
  atouts: { label: 'Atouts conférés' },
}), DU_BAREME_DES_TAILLES);

/** LDB 85 l.360-362 */
const selonLEcart = structureDuDomaine(nommerChamps(z.strictObject({
  parEcart: z.array(atoutsDUnEcart).min(1),
  frappeMortelle: z.number().int().min(1),
}), {
  parEcart: { label: 'par écart', hint: 'Les Atouts du plus grand écart atteint ; les Dégâts sont multipliés par l’écart' },
  frappeMortelle: { label: 'écart de la Frappe mortelle', hint: 'L’écart à partir duquel une touche active la Frappe mortelle ; une Nuée l’active toujours' },
}), DU_BAREME_DES_TAILLES);

/** CRB 115 l.220-226 */
const enBonusDeForce = structureDuDomaine(nommerChamps(z.strictObject({
  enBonusDeForce: z.partialRecord(sizeCategorySchema, z.number().int().min(1)),
}), {
  enBonusDeForce: { label: 'Bonus de Force ajoutés', hint: 'Par Taille du frappeur, au coup normal de mêlée : ni attaque gratuite, ni attaque supplémentaire, ni tir' },
}), DU_BAREME_DES_TAILLES);

export const degatsDeTailleSchema = z.union([
  variante('Selon l’écart de Taille', selonLEcart),
  variante('En Bonus de Force', enBonusDeForce),
]);
