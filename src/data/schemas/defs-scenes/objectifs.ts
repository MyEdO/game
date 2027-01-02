/** Les Effets qui ouvrent, soldent et révèlent un objectif sans porter de `Flow` ; `setObjective` vit dans `effets.ts`. */
import { z } from 'zod';
import { nommerChamps } from '../grammaire/meta';

/** Pose les étapes que son porteur n'a pas franchies de l'Ambition `ambitionId` du catalogue du paquet
 *  (`narratif.ambitions`), chacune un objectif de la pile : une Ambition personnelle au héros `heroId`, par défaut le porteur du Flow, sinon le premier ; une Ambition
 *  de groupe au porteur du Flow de ce héros (`porteurDuFlow`), la partie pour le groupe. `ambitionQuittee`, qu'elle précise ou
 *  remplace, sort de la pile sans échec. MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7827 */
export const poserAmbitionSchema = nommerChamps(z.strictObject({ type: z.literal('poserAmbition'), ambitionId: z.string(), ambitionQuittee: z.string().optional(), heroId: z.string().optional() }), { type: { label: "type"  }, ambitionId: { label: "Ambition" , texte: { regime: "technique"} }, ambitionQuittee: { label: "Ambition qu’elle remplace" , texte: { regime: "technique"} }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** Solde un objectif du porteur du Flow (`porteurDuFlow`), la partie pour le groupe : celui d'`id`, ou tous les siens si
 *  absent ; ceux d'un autre porteur restent. Un secret d'un héros ne se solde que nommé, porté par le héros du Flow.
 *  MyEdO/game#7017 ; MyEdO/game#7105 ; MyEdO/game#5278 */
export const clearObjectiveSchema = nommerChamps(z.strictObject({ type: z.literal('clearObjective'), id: z.string().min(1, 'id vide.').optional() }), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} } });
/** Lève le secret des objectifs de la pile et de l'archive (`Objective.secret`), celui d'id `id` ou tous, et les dit à la table. MyEdO/game#5278 */
export const revelerLesObjectifsSchema = nommerChamps(z.strictObject({ type: z.literal('revelerLesObjectifs'), id: z.string().min(1, 'id vide.').optional() }), { type: { label: "type" }, id: { label: "identifiant", hint: "Absent : tous", texte: { regime: "technique" } } });
