/**
 * L'ÉCLUSE d'un fleuve (`river-perils.json › perils[].ecluse`) : le Test qui y fait entrer un bateau, ce que coûte son
 * échec au bateau et à la porte, ce que les coupables en doivent. MSRC 06 l.69-85 ; MyEdO/game#7624
 *
 * Structures du domaine (`structureDuDomaine`) : le péril fluvial seul les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeSansCle } from './liste-sans-cle';
import { structureDuDomaine } from './interne/domaine';
import { difficultySchema } from './valeurs/difficulte';
import { tirageSchema } from './valeurs/des';

const DE_L_ECLUSE = { raison: 'la manœuvre d’une écluse, que seul le péril fluvial compose', ticket: 7624 } as const;

/** Ce que l'échec fait au bateau : ses Dégâts de coque et son risque de s'échouer. */
const chocSchema = structureDuDomaine(nommerChamps(z.strictObject({
  hullDamage: z.number(),
  echouageChancePct: z.number().optional(),
}), { hullDamage: { label: 'Dégâts de coque' }, echouageChancePct: { label: 'Risque d’échouage (%)' } }), DE_L_ECLUSE);

/** L'échec d'un DR au moins égal à `drMin`, sans plancher au dernier palier : l'un de ses `chocs`, au sort, les Dégâts
 *  de la porte, et si le bateau `entre` malgré tout. */
const palierDEchecSchema = structureDuDomaine(nommerChamps(z.strictObject({
  drMin: z.number().int().optional(),
  chocs: listeSansCle(z.array(chocSchema).min(1)),
  porte: z.number().optional(),
  entre: z.literal(true).optional(),
}), {
  drMin: { label: 'DR au moins' }, chocs: { label: 'Au bateau', hint: 'Un choc au sort quand il y en a plusieurs' }, porte: { label: 'Dégâts à la porte' }, entre: { label: 'Entre dans l’écluse' },
}), DE_L_ECLUSE);

export const ecluseSchema = structureDuDomaine(nommerChamps(z.strictObject({
  /** La Difficulté du Test d'Agilité de qui n'a pas augmenté la Navigation du bateau. MSRC 06 l.71 */
  difficulte: difficultySchema,
  /** Du DR le plus haut au plus bas. */
  paliers: listeSansCle(z.array(palierDEchecSchema).min(1)),
  /** Une porte de l'écluse : son Bonus d'Endurance et ses Blessures. MSRC 06 l.73 */
  bonusDEndurance: z.number().int(),
  blessuresDeLaPorte: tirageSchema,
  /** Les travaux d'une porte abîmée : le Test du charpentier et sa valeur, ses heures, les Blessures qu'il rend, le prix d'un point, l'amende. MSRC 06 l.73 */
  travaux: structureDuDomaine(nommerChamps(z.strictObject({ charpentier: z.number().int(), difficulte: difficultySchema, heures: tirageSchema, blessures: tirageSchema, brassParPoint: z.number(), amendeOr: tirageSchema }), {
    charpentier: { label: 'Métier du charpentier' }, difficulte: { label: 'Difficulté' }, heures: { label: 'Heures' }, blessures: { label: 'Blessures rendues' }, brassParPoint: { label: 'Prix du point (sous de cuivre)' }, amendeOr: { label: 'Amende (couronnes)' },
  }), DE_L_ECLUSE),
}), {
  difficulte: { label: 'Difficulté' }, paliers: { label: 'Échecs' }, bonusDEndurance: { label: 'Bonus d’Endurance de la porte' }, blessuresDeLaPorte: { label: 'Blessures de la porte' }, travaux: { label: 'Travaux' },
}), DE_L_ECLUSE);
