/**
 * La PLACE d'une entité de scène et la POSE d'un décor (#6523) : les champs que composent l'entité de scène
 * (`defs-scenes/scene.ts › entities`) et le décor à bord d'un navire (`grammaire/amenagementDesPonts.ts`).
 */
import { z } from 'zod';
import { estIdDEtiquetteDObjet } from '../../../lib/entityId';
import type { MetaDesChamps } from './meta';
import { ref } from './ref';
import { cell2Schema, dir8Schema, enumNomme, pointDuPlanSchema } from './valeurs';

/** Rôle d'une entité de scène. `personnage` = tout être animé (apparence libre via `ref` +
 *  dialogue/quête optionnel), au combat (encounters) comme à l'interaction (dialogueId). */
export const entityKindSchema = enumNomme({ heroStart: 'Départ héros', personnage: 'Personnage', prop: 'Décor' });

/** Le `kind` d'une branche d'entité : le littéral DISCRIMINE la branche, `entityKindSchema` en NOMME la valeur
 *  (vocabulaire à libellés). */
export const kindDEntite = (kind: z.infer<typeof entityKindSchema>) => z.literal(kind).pipe(entityKindSchema);

/** Les champs de PLACE d'une entité : son id, sa case, sa couche d'empilement et son cap. */
export const PLACE_D_ENTITE = {
  id: z.string().refine((id) => !estIdDEtiquetteDObjet(id), 'Identifiant réservé aux sources de Psychologie des objets.'),
  pos: cell2Schema,
  /** Couche d'empilement (cf. `layers`) : 0/absent = couche de base. */
  z: z.number().optional(),
  facing: dir8Schema.optional(),
};
export const META_DE_PLACE = {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, pos: { label: 'position' }, z: { label: 'étage' }, facing: { label: 'orientation' },
} satisfies MetaDesChamps<typeof PLACE_D_ENTITE>;

/** Les champs de POSE d'un décor : son type au catalogue (`decor`) ; `calage`, où son corps se tient dans le jeu libre de
 *  son empreinte, de -1 (ouest, nord) à +1 (est, sud) par axe du monde, absent = centré (`decalageDuCalage`) ; `sur`, l'id
 *  du décor qui le porte, son pied sur le dessus de celui-ci (`noyau/monde/poseDuDecor.ts`). L'empreinte, donc
 *  l'occupation de la grille, n'en dépend pas. */
export const POSE_DU_DECOR = {
  decor: ref('prop').optional(),
  calage: pointDuPlanSchema.optional(),
  sur: z.string().optional(),
};
export const META_DE_POSE = {
  decor: { label: 'décor', texte: { regime: 'technique' } }, calage: { label: 'calage dans la case' }, sur: { label: 'posé sur', texte: { regime: 'technique' } },
} satisfies MetaDesChamps<typeof POSE_DU_DECOR>;
