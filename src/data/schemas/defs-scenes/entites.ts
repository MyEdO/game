/** Les effets de scène qui agissent sur une entité posée : la déplacer ou l'ôter, lui retirer un gabarit. */
import { z } from 'zod';
import { nommerChamps } from '../grammaire/meta';
import { ref } from '../grammaire/ref';
import { ENTITES_DE_LA_SCENE, PERSONNAGES_DE_LA_SCENE, ptSchema } from './communs';
/** Repositionne (ANIMÉ) ou RETIRE une entité de scène posée — mise en scène scriptée (#701 : fuite,
 *  entrée, disparition d'un figurant). `to` = case cible (repositionnement) ; `remove` = l'entité
 *  quitte la scène (après `to` si fourni = fuite-puis-disparition) ; `cache` = elle sort de vue jusqu'au prochain `to`.
 *  Entité introuvable = no-op. */
export const moveEntitySchema = nommerChamps(z.strictObject({
  type: z.literal('moveEntity'),
  id: ref(ENTITES_DE_LA_SCENE),
  to: ptSchema.optional(),
  remove: z.boolean().optional(),
  /** `combat.hiddenUntilCombat` remis : les gens d'une maison à l'heure où elle ferme. EDO 58 l.211 */
  cache: z.literal(true).optional(),
}).refine((e) => !e.cache || (!e.to && !e.remove), { path: ['cache'], message: 'moveEntity : `cache` va seul, sans `to` ni `remove`' }), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} }, to: { label: "destination" }, remove: { label: "retirer" }, cache: { label: "hors de vue" } });

/** Un gabarit de créature cesse de s'appliquer à un personnage de la scène, dont le profil se redéplie. TT 10 l.195 */
export const retirerGabaritSchema = nommerChamps(z.strictObject({
  type: z.literal('retirerGabarit'),
  entite: ref(PERSONNAGES_DE_LA_SCENE),
  gabarit: ref('gabaritDeCreature'),
}), { type: { label: 'type' }, entite: { label: 'personnage', texte: { regime: 'technique' } }, gabarit: { label: 'gabarit de créature', texte: { regime: 'technique' } } });
