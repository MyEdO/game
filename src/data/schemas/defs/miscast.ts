import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/** LDB 46 ; VDM 02 ; LDB 40 ; CRB 070 l.161-209 ; CRB 065 l.41-73. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { couvertureDeclareeDuDe } from '../grammaire/couverture-table';
import { suiteDesEntrees } from '../grammaire/cle-d-espace';
import { META_PROSE, proseAdressable } from '../grammaire/prose';
import { maisonSchema, plageOuverteSchema, sourceRefSchema } from '../grammaire/valeurs';
import { cleDeTableDuDomaineSchema } from './domains';
import {
  autourDuLanceurSchema,
  dureeDeRangeeSchema,
  executeesDe,
  gameOpSchema,
  opsAuPecheSchema,
  portesSansDuree,
  testFixeSchema,
  porteurDeTestFixe,
} from '../grammaire/mecanique';

export const file = 'miscast.json';
export const famille = 'entite';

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
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...plageOuverteSchema.shape,
  /** Identité STABLE (#422, exposition Codex) — slug préfixé par table (`mineure-`/`majeure-`/`colere-`)
   *  pour éviter toute collision inter-tables ; consommée par le Codex, jamais par `engine/miscast.ts`. */
  id: z.string(),
  label: z.string(),
  ops: opsAuPecheSchema.optional(),
  /** Ops appliqués aux CIBLES de l'incantation qui a déclenché le tirage. LDB 40 l.64. */
  targetOps: opsAuPecheSchema.optional(),
  test: testImbriqueSchema.optional(),
  duree: dureeDeRangeeSchema.optional(),
  autour: autourDuLanceurSchema.optional(),
  reroll: z.enum(['majeure', 'mineure-x2']).optional(),
  /** VDM 02 l.238. */
  domainTable: cleDeTableDuDomaineSchema.optional(),
  /** La raison de ce que la rangée fixe là où le livre laisse la main au MJ (AGENTS.md règle 7). */
  maison: maisonSchema.optional(),
  source: sourceRefSchema.optional(),
}), { type: 'miscast', exigeProse: false, porteurs: ['descRef'] }), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  ...META_PROSE,
  ops: { label: 'opérations' },
  targetOps: { label: 'opérations sur les cibles' },
  test: { label: 'Test' },
  duree: { label: 'durée des effets' },
  autour: { label: 'autour du lanceur' },
  reroll: { label: 'relance' },
  domainTable: { label: 'table du domaine' },
  maison: { label: 'Arbitrage maison' },
  source: { label: 'source' },
});

/** Catégorie Codex de chaque document-table → son id, dans l'ordre de la donnée. */
const CATEGORIES = {
  imparfaiteMineure: 'miscast-mineure', imparfaiteMajeure: 'miscast-majeure',
  imparfaiteMineureVdm: 'miscast-mineure-vdm', imparfaiteMajeureVdm: 'miscast-majeure-vdm',
  imparfaiteMineureCrb: 'miscast-mineure-crb', imparfaiteMajeureCrb: 'miscast-majeure-crb',
  colereDesDieux: 'miscast-colere',
} as const;

/** Les tables à dernière bande ouverte. LDB 40 l.89 ; CRB 070 l.184, l.209 */
const OUVERTES: readonly string[] = [CATEGORIES.colereDesDieux, CATEGORIES.imparfaiteMineureCrb, CATEGORIES.imparfaiteMajeureCrb];

/** Les rangées d'une table, ou celles qu'une variante republie. */
type FormeDeTable = { entries?: z.output<typeof rangee>[] };

const doc = document(
  'miscast',
  famille,
  {},
  {},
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
    variantes: ['source', 'desc', 'descRef', 'entries'],
    affinerEntree: (entree) => couvertureDeclareeDuDe(file, (table) => OUVERTES.includes(table.id) ? 'ouverte' : 'fermee', 'borne-haute')(
      // #1695
      entree.superRefine((valeur, ctx) => {
        const table = valeur as FormeDeTable & { variants?: FormeDeTable[] };
        [table, ...(table.variants ?? [])].forEach((forme, f) => forme.entries?.forEach((r, i) => {
          if (r.duree) return;
          for (const message of portesSansDuree([r.ops, r.targetOps]))
            ctx.addIssue({ code: 'custom', path: [...(f ? ['variants', f - 1] : []), 'entries', i], message });
        }));
      }),
    ),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const VARIANT_RESOLVED_FIELDS = doc.variantes;
export const cles = doc.cles;

export const exposition = doc.exposition;
