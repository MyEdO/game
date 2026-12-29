/** Schéma de `voies-de-deplacement.json` — ce qui porte un trajet et une coque : LDB 51 l.178-189 ; MSRC 07 l.11-17,
 *  l.48-94 ; MDG 13 l.9-24, l.566-580, l.654-754 ; DPG 30 l.107-119. */
import { document } from '../../grammaire/document';
import { decorDeVoieSchema, pressionDeVoieSchema } from '../../grammaire/deplacement';
import { z } from 'zod';
import { ref } from '../../grammaire/ref';
import { enumNomme } from '../../grammaire/valeurs/enums';

export const file = 'voies-de-deplacement.json';
export const famille = 'entite';

/** Le flux de voyage qui joue une voie. */
export const procedureDeVoieSchema = enumNomme({ route: 'Voyage par la route', fleuve: 'Navigation fluviale', mer: 'Navigation maritime', air: 'Navigation aérienne', plongee: 'Navigation sous la surface' });

const doc = document(
  'voies-de-deplacement',
  famille,
  {
    procedure: procedureDeVoieSchema,
    /** MDG 13 l.49 ; DPG 28 l.19 */
    metresParPoint: z.number().positive(),
    /** MDG 13 l.566-580, l.654-754 ; MSRC 07 l.48-94 */
    tableDeCoque: ref('tableDeCoque').optional(),
    decor: decorDeVoieSchema,
    /** DPG 30 l.107 */
    terrain: ref('terrain').optional(),
    /** DPG 30 l.119 */
    pression: pressionDeVoieSchema.optional(),
  },
  {
    procedure: { label: 'Procédure', hint: 'Le voyage que joue une route de cette voie' },
    metresParPoint: { label: 'Mètres par point de Mouvement', hint: 'Ce qu’un véhicule de cette voie avance en un Round de combat, pour chaque point de son Mouvement' },
    tableDeCoque: { label: 'Table de coque', hint: 'Où porte un coup sur une coque de cette voie, et ses Blessures critiques' },
    decor: { label: 'Décor', hint: 'Le paysage d’un trajet sur cette voie' },
    terrain: { label: 'Terrain', hint: 'Le terrain sous lequel se joue une voie sous la surface' },
    pression: { label: 'Pression', hint: 'Ce que subit un véhicule de cette voie tant qu’il est plus bas que sa profondeur sûre' },
  },
  {
    codex: { keys: ['voiesDeDeplacement'] },
    edit: { dataset: 'voiesDeDeplacement' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const { procedure, terrain, pression } = v as { procedure: z.output<typeof procedureDeVoieSchema>; terrain?: unknown; pression?: unknown };
      for (const [champ, valeur] of Object.entries({ terrain, pression })) {
        if ((valeur !== undefined) !== (procedure === 'plongee')) ctx.addIssue({ code: 'custom', path: [champ], message: 'Une voie sous la surface, et elle seule, dit son terrain et sa pression.' });
      }
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
