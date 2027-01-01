/** La Conscience professionnelle d'un employé, portée par les rangées de sa table (`rangeeDeConsequence`, `defs/regles/tables.ts`).
 *  AA 74 l.186-206 ; MyEdO/game#7472 */
import { z } from 'zod';
import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { REGIMES_DU_MONDE } from './mecanique/regimes';
import { nommerChamps } from './meta';
import { difficultySchema } from './valeurs/difficulte';
import { executeesDe } from './mecanique/opsPorteuses';

/** Ce qu'une rangée de Conscience professionnelle change au travail d'un employé (`conscienceDe`, `engine/gages.ts`) :
 *  `paiePct`, sa paie en centièmes du barème ; `absent`, il ne vient pas ; `sedentaire`, il ne voyage pas ; `bacle`, le
 *  modificateur `mod` de ses Tests sans l'ordre de l'employeur, un Test de Commandement à la Difficulté `ordre`, ou sans
 *  sa présence quand `ordre` manque ; `conge`, les opérations que son renvoi vaut à l'employeur. AA 74 l.186-206 */
export const conscienceSchema = nommerChamps(z.strictObject({
  paiePct: z.number().int().min(1).optional(),
  absent: z.literal(true).optional(),
  sedentaire: z.literal(true).optional(),
  bacle: nommerChamps(z.strictObject({ mod: z.number().int().max(-1), ordre: difficultySchema.optional() }), {
    mod: { label: 'modificateur de ses Tests' }, ordre: { label: 'levé par un ordre : Difficulté du Commandement' },
  }).optional(),
  conge: executeesDe(mecaniqueDe(REGIMES_DU_MONDE).gameOp).optional(),
}), {
  paiePct: { label: 'paie (% du barème)' }, absent: { label: 'ne vient pas' }, sedentaire: { label: 'ne voyage pas' },
  bacle: { label: 'travail bâclé' }, conge: { label: 'à son renvoi' },
});
