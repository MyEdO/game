/** Problèmes de véhicule : EDOC 044 l.78-105 ; SWC 05 l.91-95, l.169-174 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { nommerChamps } from '../../grammaire/meta';
import { executeesDe } from '../../grammaire/mecanique/opsRecursives';
import { shipCrewHitSchema } from '../../grammaire/mecanique/usages';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
import { sourceRefSchema } from '../../grammaire/valeurs/source';
import { champsDeRangeeDeVoyage, metaDeRangeeDeVoyage } from '../../grammaire/tablesDeVoyage';

export const file = 'problemes-vehicule.json';
export const famille = 'config';

/** Une rangée : tirée au dé de la table quand elle porte sa fourchette, sinon seulement nommée. */
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...champsDeRangeeDeVoyage,
  /** Le livre de la rangée quand ce n'est pas celui de la table. */
  source: sourceRefSchema.optional(),
  /** La rangée subie si l'attelage n'est pas maîtrisé, plus vite que la marche. EDOC 044 l.103 */
  nonMaitrise: z.string().optional(),
  /** La même, au pas. EDOC 044 l.103 */
  nonMaitriseAuPas: z.string().optional(),
  /** La rangée subie à la place de celle-ci, plus vite que la marche. EDOC 044 l.95 */
  plusViteQueLaMarche: z.string().optional(),
  vehicleOps: executeesDe().optional(),
  /** SWC 05 l.171-174 */
  arrete: z.literal(true).optional(),
  /** EDOC 044 l.74, l.93 ; SWC 05 l.95, l.165, l.171-174 */
  victimes: z.array(shipCrewHitSchema).min(1).optional(),
}).partial({ min: true, max: true }), { type: 'problemes-vehicule', exigeProse: true }), {
  ...metaDeRangeeDeVoyage,
  ...META_PROSE,
  source: { label: 'source' },
  nonMaitrise: { label: 'rangée subie sans reprise de contrôle', texte: { regime: 'technique' } },
  nonMaitriseAuPas: { label: 'rangée subie sans reprise de contrôle, au pas', texte: { regime: 'technique' } },
  plusViteQueLaMarche: { label: 'rangée subie plus vite que la marche', texte: { regime: 'technique' } },
  vehicleOps: { label: 'opérations du véhicule' },
  arrete: { label: 'le véhicule finit à l’arrêt' },
  victimes: { label: 'ceux qu’il porte ou qui le tirent' },
});

/** Le renvoi d'une rangée nomme une autre rangée de la table, qui n'en porte pas. */
function chaqueRenvoiNommeUneRangee(v: unknown, ctx: z.RefinementCtx): void {
  const rangees = (v as { entries: z.output<typeof rangee>[] }).entries;
  const finales = new Set(rangees.filter((r) => !r.nonMaitrise && !r.nonMaitriseAuPas && !r.plusViteQueLaMarche).map((r) => r.id));
  rangees.forEach((r, i) => {
    for (const champ of ['nonMaitrise', 'nonMaitriseAuPas', 'plusViteQueLaMarche'] as const) {
      const vise = r[champ];
      if (vise !== undefined && !finales.has(vise)) ctx.addIssue({ code: 'custom', path: ['entries', i, champ], message: `« ${vise} » ne nomme aucune rangée finale de la table.` });
    }
  });
}

/** Une rangée porte ses deux bornes ou aucune, et ses victimes ne demandent aucun dé : la table n'ouvre que le sien. */
function chaqueRangeeSeJoue(v: unknown, ctx: z.RefinementCtx): void {
  (v as { entries: z.output<typeof rangee>[] }).entries.forEach((r, i) => {
    if ((r.min === undefined) !== (r.max === undefined)) ctx.addIssue({ code: 'custom', path: ['entries', i, r.min === undefined ? 'min' : 'max'], message: `la rangée « ${r.id} » porte ses deux bornes, ou aucune.` });
    r.victimes?.forEach(({ crewTarget }, j) => {
      if ('poste' in crewTarget || ('occupants' in crewTarget && (crewTarget.occupants === 'un' || crewTarget.occupants === 'unOuChargement'))) ctx.addIssue({ code: 'custom', path: ['entries', i, 'victimes', j, 'crewTarget'], message: `la rangée « ${r.id} » ne tire pas sa victime au dé.` });
    });
  });
}

const doc = document(
  'problemes-vehicule',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { problemesVehicule: 'entries' } } },
  },
  { rangee, deDeTirage: true, espace: {}, affinerEntree: (entree) => entree.superRefine(chaqueRenvoiNommeUneRangee).superRefine(chaqueRangeeSeJoue) },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
