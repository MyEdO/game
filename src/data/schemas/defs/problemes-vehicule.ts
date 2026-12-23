/** Problèmes de véhicule : EDOC 07 l.259-286 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { nommerChamps } from '../grammaire/meta';
import { executeesDe } from '../grammaire/mecanique';
import { champsDeRangeeDeVoyage, metaDeRangeeDeVoyage } from '../grammaire/tablesDeVoyage';

export const file = 'problemes-vehicule.json';
export const famille = 'config';

export const rangee = nommerChamps(z.strictObject({
  ...champsDeRangeeDeVoyage,
  /** La rangée subie si l'attelage n'est pas maîtrisé, plus vite que la marche. EDOC 07 l.284 */
  nonMaitrise: z.string().optional(),
  /** La même, au pas. EDOC 07 l.284 */
  nonMaitriseAuPas: z.string().optional(),
  /** La rangée subie à la place de celle-ci, plus vite que la marche. EDOC 07 l.276 */
  plusViteQueLaMarche: z.string().optional(),
  vehicleOps: executeesDe().optional(),
  occupantOps: executeesDe().optional(),
}), {
  ...metaDeRangeeDeVoyage,
  desc: { label: 'texte', texte: { regime: 'narration', horsContrat: { motif: 'catalogue', preuve: 'src/data/schemas/defs/problemes-vehicule.ts:schema' } } },
  nonMaitrise: { label: 'rangée subie sans reprise de contrôle', texte: { regime: 'technique' } },
  nonMaitriseAuPas: { label: 'rangée subie sans reprise de contrôle, au pas', texte: { regime: 'technique' } },
  plusViteQueLaMarche: { label: 'rangée subie plus vite que la marche', texte: { regime: 'technique' } },
  vehicleOps: { label: 'opérations du véhicule' },
  occupantOps: { label: 'opérations des occupants' },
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

const doc = document(
  'problemes-vehicule',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { problemesVehicule: 'entries' } } },
  },
  { rangee, deDeTirage: true, affinerEntree: (entree) => entree.superRefine(chaqueRenvoiNommeUneRangee) },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
