/**
 * La PLACE d'une entité de scène et la POSE d'un décor (#6523) : les champs que composent l'entité de scène
 * (`defs-scenes/scene.ts › entities`), le décor à bord d'un navire (`grammaire/amenagementDesPonts.ts`) et le décor
 * d'une ville (`grammaire/ville.ts`).
 */
import { z } from 'zod';
import { estIdDEtiquetteDObjet, sortDeLEtiquette } from '../../../lib/entityId';
import { listeCle } from './collection-cle';
import { nommerChamps, type MetaDesChamps } from './meta';
import { idDe, ref } from './ref';
import { cell2Schema, pointDuPlanSchema } from './valeurs/plan';
import { dir8Schema, enumNomme } from './valeurs/enums';

/** Rôle d'une entité de scène. `personnage` = tout être animé (apparence libre via `ref` +
 *  dialogue/quête optionnel), au combat (encounters) comme à l'interaction (dialogueId). */
export const entityKindSchema = enumNomme({ heroStart: 'Départ héros', personnage: 'Personnage', prop: 'Décor' });

/** Le `kind` d'une branche d'entité : le littéral DISCRIMINE la branche, `entityKindSchema` en NOMME la valeur
 *  (vocabulaire à libellés). */
export const kindDEntite = (kind: z.infer<typeof entityKindSchema>) => z.literal(kind).pipe(entityKindSchema);

const champsDeLumiere = { radiusM: z.number().nonnegative(), tone: idDe('lightTone').optional() };
const metaDeLumiere = { radiusM: { label: 'Rayon en mètres' }, tone: { label: 'Ton', texte: { regime: 'technique' } } } satisfies MetaDesChamps<typeof champsDeLumiere>;
export const lumiereDuModeleSchema = nommerChamps(z.strictObject({ ...champsDeLumiere, feu: z.literal(true).optional() }), {
  ...metaDeLumiere, feu: { label: 'Feu nu', hint: 'Un sort l’allume ou l’éteint' },
});
export const lumiereDePoseSchema = nommerChamps(z.strictObject({ ...champsDeLumiere, radiusM: champsDeLumiere.radiusM.optional() })
  .refine(({ radiusM, tone }) => radiusM !== undefined || tone !== undefined, 'Précisez le rayon ou le ton de la lumière.'), metaDeLumiere);

/** Les champs de PLACE d'une entité : son id, sa case, sa couche d'empilement et son cap. */
export const PLACE_D_ENTITE = {
  id: z.string().refine((id) => !estIdDEtiquetteDObjet(id) && sortDeLEtiquette(id) === undefined, 'Identifiant réservé aux sources de Psychologie des objets et des Sorts.'),
  pos: cell2Schema,
  /** Couche d'empilement (cf. `layers`) : 0/absent = couche de base. */
  z: z.number().optional(),
  facing: dir8Schema.optional(),
};
export const META_DE_PLACE = {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, pos: { label: 'position' }, z: { label: 'étage' }, facing: { label: 'orientation' },
} satisfies MetaDesChamps<typeof PLACE_D_ENTITE>;

/** Les champs de POSE d'un décor : son type au catalogue (`decor`) ; `echelle`, combien de fois la taille de son type il prend, absente = 1 ; `biaisDeg`, les degrés horaires dont il tourne au-delà
 *  de son cap, pour suivre un mur de biais ; `calage`, où son corps se tient dans le jeu libre de
 *  son empreinte, de -1 (ouest, nord) à +1 (est, sud) par axe du monde, absent = centré (`decalageDuCalage`) ; `sur`, l'id
 *  du décor qui le porte, son pied sur le dessus de celui-ci (`noyau/monde/poseDuDecor.ts`). L'empreinte, donc
 *  l'occupation de la grille, n'en dépend pas. */
export const POSE_DU_DECOR = {
  decor: ref('prop').optional(),
  biaisDeg: z.number().gte(-45).lt(45).optional(),
  echelle: z.number().positive().max(10).optional(),
  calage: pointDuPlanSchema.optional(),
  sur: z.string().optional(),
  sureleveM: z.number().finite().nonnegative().optional(),
};
export const META_DE_POSE = {
  decor: { label: 'décor', texte: { regime: 'technique' } }, biaisDeg: { label: 'biais en degrés au-delà du cap' }, echelle: { label: 'échelle', hint: 'Combien de fois la taille de son type ; son empreinte au sol ne change pas' }, calage: { label: 'calage dans la case' }, sur: { label: 'posé sur', texte: { regime: 'technique' } },
  sureleveM: { label: 'Surélévation en mètres' },
} satisfies MetaDesChamps<typeof POSE_DU_DECOR>;

/** Des décors posés hors d'une scène, sous leur id ; `sur` nomme un décor de la même liste. Un décor y porte sa PLACE et sa
 *  POSE, sans ce qu'une entité de scène tient de la scène qui la porte (inventaire, rôle au combat…). */
export const decorsPosesSchema = listeCle(nommerChamps(z.strictObject({ ...PLACE_D_ENTITE, kind: kindDEntite('prop'), ...POSE_DU_DECOR, light: lumiereDePoseSchema.optional() }),
  { ...META_DE_PLACE, kind: { label: 'type' }, ...META_DE_POSE, light: { label: 'lumière' } }), 'id');
export type DecorPose = z.output<typeof decorsPosesSchema>[number];
