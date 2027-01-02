/**
 * Schéma de `milieux.json` — les milieux où poussent herbes et ingrédients, que déclare une région de la carte ou
 * que dessine son décor (MyEdO/game#5491, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.8 ; MyEdO/game#7466) :
 * VDM 75 l.40, MSRC 07 l.17-38.
 * `parent` dit l'inclusion : un milieu demandé est trouvé dans un milieu qui l'est, ou dont un parent l'est (`trouveDans`).
 * `motif` nomme le motif de zone ou de tracé du décor qui dessine le milieu (`milieuxAuSite`), `portee` la distance où son
 * dessin est encore celui d'un lieu ou d'une route, `voie` les eaux des routes qui le portent, `vitesseHorsPiste` et `passive` ce qu'il fait à qui le traverse hors des routes (`terrainDuMilieu`) ; un motif, une voie n'en
 * désigne qu'un.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ref } from '../../grammaire/ref';
import { estDeNature, type IdDeMotif } from '../../motifs';
import { passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { circonstanceDuVentSchema, META_DE_LA_CIRCONSTANCE } from '../../grammaire/valeurs/circonstances';
import { idDeMotifDeMilieuSchema } from '../../grammaire/valeurs/motifs';

export const file = 'milieux.json';
export const famille = 'entite';

const doc = document(
  'milieux',
  famille,
  {
    parent: ref('milieu').optional(),
    motif: idDeMotifDeMilieuSchema.optional(),
    /** MyEdO/game#6808 */
    portee: z.number().positive().optional(),
    /** CRB 032 l.89-95 */
    couvert: enumNomme({ dense: 'Dense', ouvert: 'Découvert' }).optional(),
    voie: ref('voieDeDeplacement').optional(),
    /** DSLF 108 l.11-22 */
    vitesseHorsPiste: z.number().positive().max(1).optional(),
    /** DSLF 117 l.20-30 */
    passive: passifsDe().optional(),
    /** LDB 48 l.698 */
    bati: z.literal(true).optional(),
    /** VDM 35 l.21 ; VDM 41 l.31 ; VDM 53 l.23 */
    circonstance: circonstanceDuVentSchema,
  },
  {
    parent: { label: 'Milieu parent', inverseCodex: true, hint: 'Le milieu plus large qui contient celui-ci : une herbe de ce parent s’y trouve aussi' },
    motif: { label: 'Motif de carte', hint: 'Le motif de carte qui dessine ce milieu : une zone ou un tracé de ce motif en fait le terrain des lieux et des routes qu’il couvre' },
    portee: { label: 'Portée (km)', hint: 'La distance où l’eau dessinée est encore celle d’un lieu ou d’une route. Absente : seul le terrain qui les couvre compte' },
    couvert: { label: 'Couvert', hint: 'Dense, plein de cachettes, il sert un camp poursuivi ; découvert, un camp poursuivant. Absent : celui de son parent, ou aucun' },
    voie: { label: 'Voie', hint: 'La voie des routes qui portent ce milieu, et des lieux où elles finissent' },
    vitesseHorsPiste: { label: 'Vitesse hors-piste', hint: 'La part de sa vitesse qu’un voyageur garde hors des routes. Absente : celle de son parent, ou celle de la carte' },
    passive: { label: 'Effets passifs', hint: 'Ce que subit qui le traverse hors des routes. Absents avec la vitesse hors-piste : ceux de son parent' },
    bati: { label: 'Bâti', hint: 'Fait de main d’homme : aucune carte des caractéristiques naturelles ne le montre' },
    circonstance: META_DE_LA_CIRCONSTANCE,
  },
  {
    codex: { keys: ['milieux'] },
    edit: { dataset: 'milieux' },
  },
  {
    exiges: ['source'],
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        (v as readonly { id: string; motif?: IdDeMotif; portee?: number }[]).forEach(({ id, motif, portee }, i) => {
          if (motif && portee === undefined && estDeNature(motif, 'trace')) ctx.addIssue({ code: 'custom', path: [i, 'portee'], message: `${file} : « ${id} » est dessiné par un tracé, qui ne couvre aucun lieu : donner sa portée.` });
        });
        for (const champ of ['motif', 'voie'] as const) {
          const designes = new Map<string, string>();
          (v as readonly { id: string; motif?: string; voie?: { id: string } }[]).forEach(({ id, [champ]: designe }, i) => {
            const valeur = typeof designe === 'object' ? designe.id : designe;
            if (valeur === undefined) return;
            const premier = designes.get(valeur);
            if (premier === undefined) designes.set(valeur, id);
            else ctx.addIssue({ code: 'custom', path: [i, champ], message: `${file} : ${champ} « ${valeur} » désigne les milieux « ${premier} » et « ${id} » — un seul milieu par ${champ}.` });
          });
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
