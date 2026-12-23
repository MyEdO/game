/**
 * Schéma de `milieux.json` — les milieux où poussent herbes et ingrédients, que déclare une région de la carte ou
 * que dessine son décor (MyEdO/game#5491, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.8 ; MyEdO/game#7466) :
 * VDM 12 l.147, MSRC 04 l.30-51.
 * `parent` dit l'inclusion : un milieu demandé est trouvé dans un milieu qui l'est, ou dont un parent l'est (`trouveDans`).
 * `motif` nomme le motif de zone du décor qui dessine le milieu (`milieuxAuSite`) ; un motif n'en dessine qu'un.
 */
import { document } from '../grammaire/document';
import { ref } from '../grammaire/ref';
import { enumNomme, idDeMotifDeZoneSchema } from '../grammaire/valeurs';

export const file = 'milieux.json';
export const famille = 'entite';

const doc = document(
  'milieux',
  famille,
  {
    parent: ref('milieu').optional(),
    motif: idDeMotifDeZoneSchema.optional(),
    /** CRB 032 l.89-95 */
    couvert: enumNomme({ dense: 'Dense', ouvert: 'Découvert' }).optional(),
  },
  {
    parent: { label: 'Milieu parent', inverseCodex: true, hint: 'Le milieu plus large qui contient celui-ci : une herbe de ce parent s’y trouve aussi' },
    motif: { label: 'Motif de zone', hint: 'Le motif de carte qui dessine ce milieu : une zone de ce motif en fait le terrain des lieux et des routes qu’elle couvre' },
    couvert: { label: 'Couvert', hint: 'Dense, plein de cachettes, il sert un camp poursuivi ; découvert, un camp poursuivant. Absent : celui de son parent, ou aucun' },
  },
  {
    codex: { keys: ['milieux'] },
    edit: { dataset: 'milieux' },
  },
  {
    exiges: ['source'],
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const dessines = new Map<string, string>();
        (v as readonly { id: string; motif?: string }[]).forEach(({ id, motif }, i) => {
          if (motif === undefined) return;
          const premier = dessines.get(motif);
          if (premier === undefined) dessines.set(motif, id);
          else ctx.addIssue({ code: 'custom', path: [i, 'motif'], message: `${file} : le motif « ${motif} » dessine les milieux « ${premier} » et « ${id} » — un motif, un seul milieu.` });
        });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
