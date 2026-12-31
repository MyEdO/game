/** L'état des Étapes d'un trajet à la frontière de la save : sa forme et sa cohérence. EDOC 048 l.9 ; MyEdO/game#7127 */
import { z } from 'zod';
import { integriteDuLieuSchema } from '../../data/schemas/grammaire/integrite';
import { refOuSpec } from '../../data/schemas/grammaire/ref';

const champsDUnPoste = { activityId: z.string(), freeSkill: refOuSpec('skill').optional(), gibier: z.string().optional() };

/** Les champs de l'état des Étapes d'un trajet (`EtatDEtape`), à la frontière de la save : ceux d'un trajet du tour
 *  (`TrajetDuTour`) comme ceux du plan du groupe (`travelPlan`). EDOC 048 l.9, EDOC 052 l.43 ; EDOC 055 l.13 ; MyEdO/game#7127 */
export const champsDeLEtatDEtape = {
  etapes: z.int().positive().optional(),
  etapesDeMarche: z.number().positive().optional(),
  etapesOuvertes: z.int().nonnegative().optional(),
  evenementDu: z.literal(true).optional(),
  postes: z.record(z.string(), z.strictObject({ ...champsDUnPoste, jumeau: z.strictObject(champsDUnPoste).optional() })).optional(),
  stage: z.strictObject({
    index: z.int().nonnegative(), weather: z.string(), season: z.string(), livingIds: z.array(z.string()),
    results: z.array(z.looseObject({ activityId: z.string(), actorId: z.string() })), relevesDuCamp: z.array(z.string()),
    ravitailles: z.record(z.string(), z.array(z.string())), integrite: integriteDuLieuSchema.optional(), close: z.literal(true).optional(),
    auCamp: z.int().nonnegative().optional(), jourDuCamp: z.int().optional(), aguetsDeLaVeille: z.literal(true).optional(), reposAuCamp: z.enum(['du', 'pris']).optional(),
  }).optional(),
  extendedProgress: z.record(z.string(), z.number().nonnegative()).optional(),
  moindreDR: z.record(z.string(), z.number()).optional(),
  auteurs: z.record(z.string(), z.string()).optional(),
  diseasesAtStart: z.array(z.string()),
  vivresGates: z.literal(true).optional(),
  etapeDesBetes: z.literal(true).optional(),
  montureEnFuite: z.strictObject({ possessionUid: z.string(), cause: z.looseObject({ category: z.string(), id: z.string() }) }).optional(),
};

/** L'état des Étapes `e` est-il incohérent : plus d'Étapes ouvertes que d'Étapes, une Étape en cours qui n'est pas ouverte,
 *  ou un poste tenu par un héros hors de l'`effectif` de ses voyageurs. MyEdO/game#7127 */
export function etatDEtapeIncoherent(e: { etapes?: number; etapesOuvertes?: number; postes?: Record<string, unknown>; stage?: { index: number } }, effectif: ReadonlySet<string>): boolean {
  const ouvertes = e.etapesOuvertes ?? 0;
  return (e.etapes !== undefined && ouvertes > e.etapes) || (e.stage !== undefined && e.stage.index >= ouvertes)
    || Object.keys(e.postes ?? {}).some((id) => !effectif.has(id));
}
