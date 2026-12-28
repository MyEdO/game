import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** MSRC 16 l.11-63 */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { ecartsDuDeDeLaTable, plageSchema } from '../../grammaire/valeurs/plages';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { testFixeSchema, porteurDeTestFixe } from '../../grammaire/mecanique/tests';
import { idDe } from '../../grammaire/ref';
import { waterExposureAutoSchema } from '../../grammaire/expositionALEau';

export const file = 'water-exposure.json';
export const famille = 'config';

/** MSRC 16 l.23-47 */
export const waterTableSchema = enumNomme({ 'source-d-eau': 'Source d’eau', 'blessures-et-etats': 'Blessures et États' });

/** MSRC 16 l.25/37 */
export const waterAppliesToSchema = enumNomme({ ingestion: 'Ingestion', immersion: 'Immersion' });

const doc = document(
  'water-exposure',
  famille,
  {
  test: testFixeSchema,
  modDuJetParDRNegatif: z.number(),
  modificateurs: z.array(
    nommerChamps(z.strictObject({
      id: z.string(),
      label: z.string(),
      mod: z.number(),
      appliesTo: z.array(waterAppliesToSchema),
      table: waterTableSchema,
      auto: waterExposureAutoSchema.optional(),
    }), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      mod: { label: 'Modificateur' },
      appliesTo: { label: 'Application' },
      table: { label: 'Table' },
      auto: { label: 'Automatique' },
    }),
  ),
  /** MSRC 16 l.53 */
  diseases: tableTiree(
    nommerChamps(z.strictObject({
      ...plageSchema.shape,
      disease: idDe('maladie'),
      rerollUnlessWounded: z.boolean().optional(),
    }), {
      ...metaDesChamps(plageSchema, { exigees: true }),
      disease: { label: 'Maladie' },
      rerollUnlessWounded: { label: 'Relancer sauf si blessé' },
    }),
  ).superRefine((table, ctx) => {
    const ecarts = ecartsDuDeDeLaTable(table, table.entries, (r) => r.disease);
    if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `Les rangées ne couvrent pas le dé d’un seul tenant : ${ecarts.join(' ; ')}.` });
    if (table.entries[table.entries.length - 1]?.rerollUnlessWounded) ctx.addIssue({ code: 'custom', path: ['entries'], message: 'La dernière rangée se relance : un DR négatif assez grand ne laisserait qu’elle à un personnage sans blessure.' });
  }),
  },
  {
    test: { label: "Test d'exposition", hint: "Compétence et difficulté du Test déclenché par l'exposition à l'eau" },
    modDuJetParDRNegatif: {
      label: 'Malus par DR négatif (jet de maladie)',
      hint: "Modificateur ajouté au tirage de la maladie, +10 par DR négatif du Test d'exposition",
    },
    modificateurs: {
      label: 'Modificateurs',
      hint: "Modificateurs de Test par source d'eau/état, appliqués à l'ingestion et/ou l'immersion",
    },
    diseases: { label: 'Maladies contractées', hint: "Table de tirage de la maladie contractée en cas d'échec" },
  },
  { codex: { keys: ['waterExposure'] }, edit: { object: 'unique' } },
  { affinerEntree: (entree) => porteurDeTestFixe(entree, 'skill', 'difficulty') },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
