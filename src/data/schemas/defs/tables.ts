import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/**
 * Schéma de `tables.json` — Tables d'EFFETS référençables (`EffectTable`, `src/data/effectTables.ts`).
 * Rangées `[min,max] → GameOp[]` tirées par l'op `rollTable` variante `table: { id }`, ou par l'intermède
 * (`jouerLaRangee`, `noyau/rangeesDeTable.ts`), seul à jouer leurs ops du monde et leur `consequence` : `rollTable` refuse
 * une table qui en porte (#5650). Miroir de `mutationTables` mais la rangée porte des `GameOp` validées par leur charge
 * stricte au lieu d'un id de mutation.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../grammaire/couverture-table';
import { catalogStakeSchema, executeesDe, mecaniqueDe, REGIMES_DU_MONDE } from '../grammaire/mecanique';
import { estNomDOpDuGroupe, estOpDeLaBourseDuGroupe } from '../../../engine/ops';
import { flowPorteUneOp, type Flow } from '../../../engine/flowCore';
import { MODELES_DE_PROGRESSION } from '../../../engine/modeleDeProgression';
import { ecartsDeCouverture, enumNomme, maisonSchema, plageOuverteSchema } from '../grammaire/valeurs';
import { META_PROSE, champsProse, proseAdressable } from '../grammaire/prose';
import { remplacementDeTableSchema } from '../grammaire/campagne';

export const file = 'tables.json';
export const famille = 'entite';

/** La poussée d'une rangée se joue sur la grille du combat (`crochetDePoussee`), tirée d'un conteneur qui l'admet (`tablesJoueesSans`). #5698 */
const opsDeRangee = executeesDe(mecaniqueDe({ 'grantTrait.choix': 'admis', ...REGIMES_DU_MONDE, poussees: 'admis' }).gameOp);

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

/** Les tables régionales, dont la rangée tirée une fois se joue pour chaque héros que vise la table
 *  (`finishRegionalEvent`, `noyau/interludeFlow.ts`). CRB 046 l.5 */
const TABLES_REGIONALES: ReadonlySet<string> = new Set(Object.values(MODELES_DE_PROGRESSION).flatMap((m) => m.intermede.tableRegionale ?? []));

/** La conséquence d'une rangée régionale, rejouée par héros (`jouerLaRangee`), ne porte aucune op du monde jouée pour
 *  le groupe : elle le serait une fois par héros. #5676 */
const sansOpDuGroupeAuxTablesRegionales = (entree: z.ZodType<unknown>) => entree.superRefine((valeur, ctx) => {
  const table = valeur as { id: string; entries: readonly { consequence?: Flow }[] };
  if (!TABLES_REGIONALES.has(table.id)) return;
  table.entries.forEach(({ consequence }, i) => {
    if (consequence && flowPorteUneOp(consequence, (o) => estNomDOpDuGroupe(o.op) || estOpDeLaBourseDuGroupe(o)))
      ctx.addIssue({ code: 'custom', path: ['entries', i, 'consequence'], message: 'La conséquence d’une rangée régionale se joue pour chaque héros : elle ne porte aucune op jouée pour le groupe.' });
  });
});

const couverture = couvertureDeclareeDuDe<TableTiree & { borneHauteOuverte?: boolean }>(
  file, (table) => table.borneHauteOuverte ? 'ouverte' : 'fermee',
);

/** Une table lue par une valeur de l'état (`kind: 'parValeur'`) couvre de 1 à sa dernière bande, ouverte quand elle le
 *  déclare (`borneHauteOuverte`). ADE3 07 l.27-29 */
const couvertureParValeur = (entree: z.ZodType<unknown>) => entree.superRefine((valeur, ctx) => {
  const table = valeur as { id: string; kind: string; borneHauteOuverte?: boolean; entries: readonly { id?: string; min: number | null; max: number | null }[] };
  if (table.kind !== 'parValeur') return;
  const jusqua = table.borneHauteOuverte ? 'ouverte' : Math.max(...table.entries.map((r) => r.max ?? 0));
  const ecarts = ecartsDeCouverture(table.entries, 1, jusqua, (r) => r.id === undefined ? `la rangée n° ${table.entries.indexOf(r) + 1}` : `la rangée « ${r.id} »`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `${file} › ${table.id} : les rangées ne couvrent pas les valeurs depuis 1 d'un seul tenant — ${ecarts.join(' ; ')}.` });
});

const doc = document(
  'tables',
  famille,
  // L'enjeu du tirage de la table (`enjeu`) : son texte et la règle dont la table est l'outil. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5
  // La table qu'elle remplace (`remplace`), quand sa Condition est vraie au lieu du groupe (`tableDuHeros`). Lustria 87 l.7 ; Lustria 86 l.5
  // La table qu'un héros peut tirer à la place (`auChoix`), quand sa Condition est vraie pour lui (`tablesOffertes`). ADE3 09 l.5
  {
    kind: enumNomme({ tiree: 'Tirée au dé', parValeur: 'Lue par une valeur' }),
    borneHauteOuverte: z.boolean().optional(), enjeu: catalogStakeSchema.optional(),
    remplace: remplacementDeTableSchema.optional(),
    auChoix: remplacementDeTableSchema.optional(),
  },
  {
    kind: { label: 'Sorte', hint: 'Tirée au dé, qu’elle porte, ou lue par une valeur de la partie (un compteur), sans dé' },
    borneHauteOuverte: { label: 'Borne haute ouverte' }, enjeu: { label: 'Enjeu du tirage', hint: 'Ce que le tirage de la table met en jeu, et la règle où il renvoie' },
    remplace: { label: 'Remplace', hint: 'Les tables d’intermède qu’elle remplace pour un héros, quand la condition est vraie au lieu du groupe' },
    auChoix: { label: 'Au choix', hint: 'Les tables d’intermède à la place desquelles un héros peut la tirer, quand la condition est vraie pour lui' },
  },
  {
    // La vue `effectTableRows` : les rangées à `id` (`rangeesNommees`, `src/data/schemas/catalogue/effectTables.ts`), une fiche chacune.
    codex: { keys: ['effectTables', 'effectTableRows'] },
    edit: { dataset: 'effectTables' },
  },
  {
    rangee,
    deDeTirage: true,
    espace: { discriminant: 'kind', chargeParDiscriminant: { tiree: ['die'], parValeur: [] }, requisesParDiscriminant: { tiree: ['die'] } },
    // VDM 12 l.435.
    affinerEntree: (entree) => sansOpDuGroupeAuxTablesRegionales(couvertureParValeur(couverture(entree))),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
