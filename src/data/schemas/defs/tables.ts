import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/**
 * Schéma de `tables.json` — Tables d'EFFETS référençables (`EffectTable`, `src/data/effectTables.ts`).
 * Rangées `[min,max] → GameOp[]` tirées par l'op `rollTable` variante `table: { id }`, ou par l'intermède
 * (`jouerLaRangee`, `noyau/interludeFlow.ts`), seul à jouer leurs ops du monde et leur `consequence` : `rollTable` refuse
 * une table qui en porte (#5650). Miroir de `mutationTables` mais la rangée porte des `GameOp` validées par leur charge
 * stricte au lieu d'un id de mutation.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../grammaire/couverture-table';
import { catalogStakeSchema, executeesDe, mecaniqueDe, REGIMES_DU_MONDE } from '../grammaire/mecanique';
import { maisonSchema, plageOuverteSchema } from '../grammaire/valeurs';
import { META_PROSE, champsProse, proseAdressable } from '../grammaire/prose';

export const file = 'tables.json';
export const famille = 'entite';

const opsDeRangee = executeesDe(mecaniqueDe({ 'grantTrait.choix': 'admis', ...REGIMES_DU_MONDE }).gameOp);

/** Une rangée peut porter un `id` stable (une rangée tirée par une étape de cascade, `TableStepRow.id`), l'adresse
 *  de sa prose au livre (`descRef`, jamais recopiée) et, après ses `ops` jouées d'office, sa `consequence` : la suite
 *  MÉCANIQUE en grammaire (`Flow`, Test et choix compris), comme la rangée d'événement de mer (`sea-events.json`),
 *  jouée par `runFlow` portée par le héros qui tire la rangée ; `maison`, la raison des valeurs que ses ops et sa
 *  conséquence posent là où le livre laisse la main au MJ (AGENTS.md règle 7). */
const champsDeRangee = { ...plageOuverteSchema.shape, id: z.string().optional(), label: z.string().optional(), ops: opsDeRangee, consequence: mecaniqueDe(REGIMES_DU_MONDE).flow.optional(), maison: maisonSchema.optional() };
const rangeeAdressee = proseAdressable(z.strictObject(champsDeRangee), { type: 'tables', exigeProse: false, porteurs: ['descRef'] }) as unknown as
  z.ZodObject<typeof champsDeRangee & ReturnType<typeof champsProse>, z.core.$strict>;
export const rangee = nommerChamps(rangeeAdressee.refine(({ ops }) => ops.length === 1 || !ops.some((op) => op.op === 'grantTrait' && op.choix), {
  path: ['ops'],
  message: 'L’octroi d’un Trait avec un choix est la seule opération de sa rangée.',
}), { ...metaDesChamps(plageOuverteSchema, { exigees: true }), id: { label: 'identifiant' }, label: { label: 'Libellé' }, ...META_PROSE, ops: { label: 'Opérations' }, consequence: { label: 'Conséquence' }, maison: { label: 'Arbitrage maison' } });

const doc = document(
  'tables',
  famille,
  // L'enjeu du tirage de la table (`enjeu`) : son texte et la règle dont la table est l'outil. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5
  { borneHauteOuverte: z.boolean().optional(), enjeu: catalogStakeSchema.optional() },
  { borneHauteOuverte: { label: 'Borne haute ouverte' }, enjeu: { label: 'Enjeu du tirage', hint: 'Ce que le tirage de la table met en jeu, et la règle où il renvoie' } },
  {
    // La vue `effectTableRows` : les rangées à `id` (`rangeesNommees`, `src/data/schemas/catalogue/effectTables.ts`), une fiche chacune.
    codex: { keys: ['effectTables', 'effectTableRows'] },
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
