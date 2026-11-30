import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/**
 * Schéma de `tables.json` — Tables d'EFFETS référençables (`EffectTable`, `src/data/effectTables.ts`).
 * Rangées `[min,max] → GameOp[]` tirées par l'op `rollTable` variante `table: { id }`. Miroir de `mutationTables`
 * mais la rangée porte des `GameOp` validées par leur charge stricte au lieu d'un id de mutation.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../grammaire/couverture-table';
import { executeesDe, mecaniqueDe } from '../grammaire/mecanique';
import { plageOuverteSchema } from '../grammaire/valeurs';
import { META_PROSE, champsProse, proseAdressable } from '../grammaire/prose';

export const file = 'tables.json';
export const famille = 'entite';

const opsDeRangee = executeesDe(mecaniqueDe({ 'grantTrait.choix': 'admis' }).gameOp);

/** Une rangée peut porter un `id` stable (une rangée tirée par une étape de cascade, `TableStepRow.id`) et l'adresse
 *  de sa prose au livre (`descRef`, jamais recopiée). */
const champsDeRangee = { ...plageOuverteSchema.shape, id: z.string().optional(), label: z.string().optional(), ops: opsDeRangee };
const rangeeAdressee = proseAdressable(z.strictObject(champsDeRangee), { type: 'tables', exigeProse: false, porteurs: ['descRef'] }) as unknown as
  z.ZodObject<typeof champsDeRangee & ReturnType<typeof champsProse>, z.core.$strict>;
export const rangee = nommerChamps(rangeeAdressee.refine(({ ops }) => ops.length === 1 || !ops.some((op) => op.op === 'grantTrait' && op.choix), {
  path: ['ops'],
  message: 'L’octroi d’un Trait avec un choix est la seule opération de sa rangée.',
}), { ...metaDesChamps(plageOuverteSchema, { exigees: true }), id: { label: 'identifiant' }, label: { label: 'Libellé' }, ...META_PROSE, ops: { label: 'Opérations' } });

const doc = document(
  'tables',
  famille,
  { borneHauteOuverte: z.boolean().optional() },
  { borneHauteOuverte: { label: 'Borne haute ouverte' } },
  {
    codex: { keys: ['effectTables'] },
    edit: { dataset: 'effectTables' },
  },
  {
    rangee,
    deDeTirage: true,
    // VDM 12 l.435.
    affinerEntree: couvertureDeclareeDuDe<TableTiree & { borneHauteOuverte?: boolean }>(
      file, (table) => table.borneHauteOuverte ? 'ouverte' : 'fermee',
    ),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
