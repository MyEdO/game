import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/** LDB 46 ; VDM 02 ; LDB 40. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../grammaire/couverture-table';
import { suiteDesEntrees } from '../grammaire/cle-d-espace';
import { plageOuverteSchema, sourceRefSchema } from '../grammaire/valeurs';
import { conditionAuxKinds, graviteSchema, relanceSchema, remplacementDeTableSchema } from '../grammaire/campagne';
import type { Condition } from '../../../engine/flowCore';
import type { MiscastSeverity } from '../../../engine/miscast';
import { cleDeTableDuDomaineSchema } from './domains';
import { executeesDe, gameOpSchema, opsAuPecheSchema, testFixeSchema, porteurDeTestFixe } from '../grammaire/mecanique';

export const file = 'miscast.json';
export const famille = 'entite';

/** Les kinds que nourrit le lecteur du remplacement d'une table d'Imparfaites (`miscastTableId`). */
const KINDS_DES_IMPARFAITES: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['regle', 'all', 'any', 'not']);

/** Test imbriqué d'une rangée : ses ops d'échec ignorent le Péché (`gameOpSchema`). */
const testImbriqueSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  onFail: executeesDe(gameOpSchema),
  onFailHard: nommerChamps(z.strictObject({ dr: z.number(), ops: executeesDe(gameOpSchema) }), { dr: { label: 'DR' }, ops: { label: 'opérations' } }).optional(),
}), 'difficulty'), {
  test: { label: 'Test' },
  onFail: { label: 'échec' },
  onFailHard: { label: 'échec aggravé' },
});

/** Rangée de table (`engine/miscast.ts`) — entrée de table d100 (`min`/`max` inclusifs). */
export const rangee = nommerChamps(z.strictObject({
  ...plageOuverteSchema.shape,
  /** Identité STABLE (#422, exposition Codex) — slug préfixé par table (`mineure-`/`majeure-`/`colere-`)
   *  pour éviter toute collision inter-tables ; consommée par le Codex, jamais par `engine/miscast.ts`. */
  id: z.string(),
  label: z.string(),
  ops: opsAuPecheSchema.optional(),
  /** Ops appliqués aux CIBLES de l'incantation qui a déclenché le tirage. LDB 40 l.64. */
  targetOps: opsAuPecheSchema.optional(),
  test: testImbriqueSchema.optional(),
  relance: relanceSchema.optional(),
  /** La table du Domaine que la rangée tire ; sans elle, sa `relance` se joue. VDM 02 l.238. */
  domainTable: cleDeTableDuDomaineSchema.optional(),
  source: sourceRefSchema.optional(),
}).refine(({ domainTable, relance }) => !domainTable || relance, {
  path: ['relance'],
  message: 'Une rangée à table du Domaine porte la relance du lanceur dont la tradition n’en a pas.',
}), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  ops: { label: 'opérations' },
  targetOps: { label: 'opérations sur les cibles' },
  test: { label: 'Test' },
  relance: { label: 'relance' },
  domainTable: { label: 'table du domaine' },
  source: { label: 'source' },
});

/** Catégorie Codex de chaque document-table → son id, dans l'ordre de la donnée. */
const CATEGORIES = {
  imparfaiteMineure: 'miscast-mineure', imparfaiteMajeure: 'miscast-majeure',
  imparfaiteMineureVdm: 'miscast-mineure-vdm', imparfaiteMajeureVdm: 'miscast-majeure-vdm',
  colereDesDieux: 'miscast-colere',
} as const;

const doc = document(
  'miscast',
  famille,
  // La gravité qu'elle tire (`gravite`), et les tables qu'elle remplace (`remplace`), lues par `miscastTableId`.
  {
    gravite: graviteSchema.optional(),
    remplace: remplacementDeTableSchema(z.array(z.string()).min(1), conditionAuxKinds(KINDS_DES_IMPARFAITES, (hors) =>
      `table d'Incantations Imparfaites : « ${hors.join(' », « ')} » n'est pas évaluable au tirage : le remplacement ne se ferait ` +
      `jamais, en silence. Kinds admis : ${[...KINDS_DES_IMPARFAITES].join(', ')}.`)).optional(),
  },
  {
    gravite: { label: 'Gravité', hint: 'La gravité dont elle est la table ; vide, elle ne se tire qu’en remplaçant une autre' },
    remplace: { label: 'Remplace', hint: 'Les tables qu’elle remplace, quand la condition est vraie au tirage' },
  },
  {
    edit: {
      niche: {
        categories: Object.fromEntries(Object.entries(CATEGORIES).map(([categorie, id]) => [categorie, suiteDesEntrees(id)])),
      },
    },
  },
  {
    rangee,
    deDeTirage: true,
    // LDB 40 l.89.
    affinerEntree: couvertureDeclareeDuDe<TableTiree & { gravite?: MiscastSeverity }>(file, (table) => table.gravite === 'colere' ? 'ouverte' : 'fermee', 'borne-haute'),
    // Une seule table normale par gravité, et des remplacements dont l'issue ne dépend pas de l'ordre du document : sans
    // cycle, et deux remplaçantes d'une même table se remplacent l'une l'autre.
    affinerDataset: (dataset) => dataset.superRefine((valeur, ctx) => {
      const tables = valeur as readonly { id: string; gravite?: MiscastSeverity; remplace?: { tables: readonly string[] } }[];
      const remplace = (a: string, b: string) => tables.some((t) => t.id === a && t.remplace?.tables.includes(b));
      const atteint = (de: string, vers: string, vues: readonly string[] = []): boolean => remplace(vers, de)
        || tables.some((t) => !vues.includes(t.id) && remplace(t.id, de) && atteint(t.id, vers, [...vues, t.id]));
      for (const gravite of graviteSchema.options) {
        const normales = tables.filter((t) => t.gravite === gravite && !t.remplace);
        if (normales.length !== 1) ctx.addIssue({ code: 'custom', message: `${file} : la gravité « ${gravite} » a ${normales.length} table sans « remplace », il en faut une et une seule.` });
      }
      tables.forEach((table, i) => {
        const refuser = (champ: 'gravite' | 'remplace', message: string) => ctx.addIssue({ code: 'custom', path: [i, champ], message: `${file} › ${table.id} : ${message}` });
        if (!table.gravite && !table.remplace) refuser('gravite', 'sans gravité ni remplacement, elle ne se tire jamais.');
        for (const id of table.remplace?.tables ?? []) {
          const visee = tables.find((t) => t.id === id);
          if (!visee) refuser('remplace', `« ${id} » n'est aucune table de ce document.`);
          // VDM 02 l.218-263 ; EERC p.18
          else if (visee.gravite === 'colere') refuser('remplace', 'la table de la Colère des dieux ne se remplace pas.');
          for (const autre of tables.slice(i + 1)) {
            if (remplace(autre.id, id) && !remplace(autre.id, table.id) && !remplace(table.id, autre.id)) {
              refuser('remplace', `« ${autre.id} » remplace aussi « ${id} » : l'une des deux remplace l'autre.`);
            }
          }
        }
        if (atteint(table.id, table.id)) refuser('remplace', 'elle se remplace elle-même, de remplacement en remplacement.');
      });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
