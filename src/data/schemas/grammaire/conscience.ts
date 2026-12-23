/** La Conscience professionnelle d'un employé, portée par les rangées de sa table (`rangeeDeConsequence`, `defs/tables.ts`).
 *  AA 09 l.450-471 ; MyEdO/game#7472 */
import { z } from 'zod';
import { executeesDe, mecaniqueDe, REGIMES_DU_MONDE } from './mecanique';
import { nommerChamps, nommerNoeud } from './meta';
import { difficultySchema } from './valeurs';

/** Ce qu'une rangée de Conscience professionnelle change au travail d'un employé (`conscienceDe`, `engine/gages.ts`) :
 *  `paiePct`, sa paie en centièmes du barème ; `absent`, il ne vient pas ; `sedentaire`, il ne voyage pas ; `bacle`, le
 *  modificateur de ses Tests sans l'ordre de l'employeur, son Test de Commandement à `difficulty`, ou sans sa présence ;
 *  `conge`, les opérations que son renvoi vaut à l'employeur. AA 09 l.450-471 */
export const conscienceSchema = nommerChamps(z.strictObject({
  paiePct: z.number().int().min(1).optional(),
  absent: z.literal(true).optional(),
  sedentaire: z.literal(true).optional(),
  bacle: nommerNoeud(z.discriminatedUnion('sans', [
    nommerChamps(z.strictObject({ sans: z.literal('ordre'), difficulty: difficultySchema, mod: z.number().int().max(-1) }), { sans: { label: 'sans' }, difficulty: { label: 'Difficulté du Commandement' }, mod: { label: 'modificateur de ses Tests' } }),
    nommerChamps(z.strictObject({ sans: z.literal('presence'), mod: z.number().int().max(-1) }), { sans: { label: 'sans' }, mod: { label: 'modificateur de ses Tests' } }),
  ]), { label: 'travail bâclé' }).optional(),
  conge: executeesDe(mecaniqueDe(REGIMES_DU_MONDE).gameOp).optional(),
}), {
  paiePct: { label: 'paie (% du barème)' }, absent: { label: 'ne vient pas' }, sedentaire: { label: 'ne voyage pas' },
  bacle: { label: 'travail bâclé' }, conge: { label: 'à son renvoi' },
});
