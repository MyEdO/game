/**
 * LE DÉCOR D'UNE CARTE (MyEdO/game#5630, plan de l'épique #5625 § Décor) : ce que l'auteur pose sur le plan de la carte
 * du monde, ou sur le plan d'une ville (`Region.plan`, MyEdO/game#4277), hors de ses lieux et de ses routes. Une POSE est un motif posé seul ; une ZONE, un motif semé dans son contour
 * ou un aplat découpé par lui (lac, mer) ; un TRACÉ, un motif tracé le long de ses points (rivière). Points en unités du
 * plan (0..100 sur chaque axe), comme `MapPlace.pos`. `lieu` nomme ce que l'élément figure par le Codex.
 * `milieu` dit le terrain que lisent les règles : d'une zone, à la place de celui de son motif (`milieux.json`,
 * `motif`) ; du décor, celui de son terrain nu. Chacun avec sa provenance exigée (doctrine #1993). MyEdO/game#7466
 *
 * Structures du domaine (`structureDuDomaine`) : la carte du monde seule les compose, en son décor et en celui de ses villes. Décision utilisateur du
 * 2026-12-02, MyEdO/game#5630 : « Admettre le décor en grammaire ».
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { ref } from './ref';
import { exigerLesProvenances } from './document';
import { provenanceDeValeurSchema } from './route';
import { cell2Schema, pointDuPlanSchema } from './valeurs/plan';
import { idDeMotifDeTraceSchema, idDeMotifDeZoneSchema, idDeMotifPoseSchema } from './valeurs/motifs';
import { structureDuDomaine } from './interne/domaine';
import { contourSeCroise } from '../../../geometry/contour';

const DU_DECOR = { raison: 'le décor de la carte du monde et du plan de ses villes (`Region.plan`), que seule la carte compose', ticket: 5630 } as const;

/** Un contour fermé du plan : au moins trois sommets, le dernier relié au premier. Celui d'une zone du décor, et d'une
 *  région (MyEdO/game#5490). */
export const contourSchema = z.array(pointDuPlanSchema).min(3);

/** Un contour fermé SIMPLE, en cases de la grille d'une scène : au moins trois sommets, refusé au parse quand deux de ses côtés non adjacents se coupent
 *  (`contourSeCroise`). Celui d'une emprise de scène (`empriseSchema`). */
export const contourSimpleSchema = z.array(cell2Schema).min(3).refine((contour) => !contourSeCroise(contour), {
  message: 'le contour se croise : deux de ses côtés non adjacents se coupent',
});

/** Une pose du décor : un motif posé seul à sa position. */
export const poseDeDecorSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  motif: idDeMotifPoseSchema,
  pos: pointDuPlanSchema,
  lieu: ref('location').optional(),
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, motif: { label: 'motif' }, pos: { label: 'position' }, lieu: { label: 'lieu' } }), DU_DECOR);

/** Une zone du décor : un motif semé dans son contour, tiré de sa `graine` à la `densite` donnée (poses par carré de dix
 *  unités du cadre de la carte), ou un aplat découpé par lui. */
export const zoneDeDecorSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  motif: idDeMotifDeZoneSchema,
  contour: contourSchema,
  graine: z.number().int().nonnegative(),
  densite: z.number().positive().optional(),
  milieu: ref('milieu').optional(),
  provenanceDuMilieu: provenanceDeValeurSchema.optional(),
  lieu: ref('location').optional(),
}).superRefine(exigerLesProvenances([['milieu', 'provenanceDuMilieu', 'du milieu de la zone']])), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, motif: { label: 'motif' }, contour: { label: 'contour' }, graine: { label: 'graine' },
  densite: { label: 'densité' }, milieu: { label: 'milieu', hint: 'Le milieu de cette zone, à la place de celui que son motif dessine' },
  provenanceDuMilieu: { label: 'provenance du milieu' }, lieu: { label: 'lieu' },
}), DU_DECOR);

/** Un tracé du décor : un motif tracé le long de ses points, à sa `largeur` en unités du cadre de la carte. */
export const traceDeDecorSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  motif: idDeMotifDeTraceSchema,
  points: z.array(pointDuPlanSchema).min(2),
  largeur: z.number().positive().optional(),
  lieu: ref('location').optional(),
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, motif: { label: 'motif' }, points: { label: 'points' }, largeur: { label: 'largeur' }, lieu: { label: 'lieu' } }), DU_DECOR);

/** Le décor d'une carte : ses poses, ses zones et ses tracés, et le milieu de son terrain nu. */
export const decorSchema = structureDuDomaine(nommerChamps(z.strictObject({
  poses: listeCle(poseDeDecorSchema, 'id'),
  zones: listeCle(zoneDeDecorSchema, 'id'),
  traces: listeCle(traceDeDecorSchema, 'id'),
  milieu: ref('milieu').optional(),
  provenanceDuMilieu: provenanceDeValeurSchema.optional(),
}).superRefine(exigerLesProvenances([['milieu', 'provenanceDuMilieu', 'du milieu du terrain nu']])), { poses: { label: 'poses' }, zones: { label: 'zones' }, traces: { label: 'tracés' }, milieu: { label: 'milieu du terrain nu', hint: 'Le milieu là où aucune zone n’en dessine un' }, provenanceDuMilieu: { label: 'provenance du milieu du terrain nu' } }), DU_DECOR);

export type DecorDeCarte = z.output<typeof decorSchema>;
/** Une collection du décor d'une carte : ses poses, ses zones, ses tracés. */
export type CollectionDuDecor = Exclude<keyof DecorDeCarte, 'milieu' | 'provenanceDuMilieu'>;
export type PoseDeCarte = z.output<typeof poseDeDecorSchema>;
export type ZoneDeCarte = z.output<typeof zoneDeDecorSchema>;
export type TraceDeCarte = z.output<typeof traceDeDecorSchema>;
