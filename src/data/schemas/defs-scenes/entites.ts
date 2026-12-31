/** Les effets de scène qui agissent sur une entité posée : la déplacer ou l'ôter, lui retirer un gabarit. */
import { z } from 'zod';
import { nommerChamps } from '../grammaire/meta';
import { ref } from '../grammaire/ref';
import { ENTITES_DE_LA_SCENE, PERSONNAGES_DE_LA_SCENE, ptSchema } from './communs';
/** Repositionne (ANIMÉ) ou RETIRE une entité de scène posée — mise en scène scriptée (#701 : fuite,
 *  entrée, disparition d'un figurant). `to` = case cible (repositionnement) ; `remove` = l'entité
 *  quitte la scène (après `to` si fourni = fuite-puis-disparition). Entité introuvable = no-op. */
export const moveEntitySchema = nommerChamps(z.strictObject({
  type: z.literal('moveEntity'),
  id: ref(ENTITES_DE_LA_SCENE),
  to: ptSchema.optional(),
  remove: z.boolean().optional(),
}), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} }, to: { label: "destination" }, remove: { label: "retirer" } });

/** Un gabarit de créature cesse de s'appliquer à un personnage de la scène, dont le profil se redéplie. TT 10 l.195 */
export const retirerGabaritSchema = nommerChamps(z.strictObject({
  type: z.literal('retirerGabarit'),
  entite: ref(PERSONNAGES_DE_LA_SCENE),
  gabarit: ref('gabaritDeCreature'),
}), { type: { label: 'type' }, entite: { label: 'personnage', texte: { regime: 'technique' } }, gabarit: { label: 'gabarit de créature', texte: { regime: 'technique' } } });
