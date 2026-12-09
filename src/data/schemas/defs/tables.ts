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
import { catalogStakeSchema, executeesDe, mecaniqueDe, REGIMES_DE_SCENE, REGIMES_DU_MONDE } from '../grammaire/mecanique';
import { estNomDOpDuGroupe, estOpDeLaBourseDuGroupe } from '../../../engine/ops';
import { flowPorteUneOp, type Flow } from '../../../engine/flowCore';
import { MODELES_DE_PROGRESSION } from '../../../engine/modeleDeProgression';
import { enumNomme, maisonSchema, plageOuverteSchema } from '../grammaire/valeurs';
import { estUneFaute, ref } from '../grammaire/ref';
import { META_PROSE, champsProse, proseAdressable } from '../grammaire/prose';
import { remplacementDeTableSchema } from '../grammaire/campagne';

export const file = 'tables.json';
export const famille = 'entite';

/** La poussée d'une rangée se joue sur la grille du combat (`crochetDePoussee`), tirée d'un conteneur qui l'admet (`tablesJoueesSans`). #5698 */
const opsDeRangee = executeesDe(mecaniqueDe({ 'grantTrait.choix': 'admis', ...REGIMES_DU_MONDE, poussees: 'admis' }).gameOp);

/** La conséquence d'une rangée d'une table de RENCONTRE (`kind: 'rencontre'`), une scène du groupe : la famille de scène.
 *  Celle de toute autre table se restreint à la famille du monde (`conseqDuMonde`, `formeDuKind`). */
const conseqDeScene = mecaniqueDe(REGIMES_DE_SCENE).flow;
const conseqDuMonde = mecaniqueDe(REGIMES_DU_MONDE).flow;

/** Une rangée peut porter un `id` stable (une rangée tirée par une étape de cascade, `TableStepRow.id`), l'adresse
 *  de sa prose au livre (`descRef`, jamais recopiée) et, après ses `ops` jouées d'office, sa `consequence` : la suite
 *  MÉCANIQUE en grammaire (`Flow`, Test et choix compris), comme la rangée d'événement de mer (`sea-events.json`),
 *  jouée par `runFlow` sous le porteur que nomme le site qui tire la rangée (`jouerLaRangee`) ; `maison`, la raison des
 *  valeurs que ses ops et sa conséquence posent là où le livre laisse la main au MJ (AGENTS.md règle 7). */
const champsDeRangee = { ...plageOuverteSchema.shape, id: z.string().optional(), label: z.string().optional(), ops: opsDeRangee, consequence: conseqDeScene.optional(), maison: maisonSchema.optional() };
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

/** Le kind d'une table (`kind`) : `rencontre`, une table de rencontre de voyage, ouvre son lieu (`lieu`) et sa catégorie
 *  (`categorie`), et la famille de scène de ses conséquences ; sans kind, ni l'un ni l'autre, et la famille du monde.
 *  EDOC 08 l.182-233 ; LDB 51 l.208 ; CRB 076 l.183 ; Lustria 83 l.108, l.131 */
const formeDuKind = (entree: z.ZodType<unknown>) => entree.superRefine((valeur, ctx) => {
  const table = valeur as { kind?: 'rencontre'; lieu?: unknown; categorie?: unknown; entries: readonly { consequence?: unknown }[] };
  if (table.kind === 'rencontre') return;
  for (const champ of ['lieu', 'categorie'] as const) {
    if (table[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `« ${champ} » n’appartient qu’à une table de rencontre (kind « rencontre »).` });
  }
  table.entries.forEach(({ consequence }, i) => {
    const jugee = consequence === undefined ? undefined : conseqDuMonde.safeParse(consequence);
    if (jugee && !jugee.success && jugee.error.issues.some(estUneFaute))
      ctx.addIssue({ code: 'custom', path: ['entries', i, 'consequence'], message: 'Hors d’une table de rencontre, la conséquence d’une rangée se joue dans la famille du monde : aucune op de navire, attaque subie ni op différée.' });
  });
});

const couverture = couvertureDeclareeDuDe<TableTiree & { borneHauteOuverte?: boolean }>(
  file, (table) => table.borneHauteOuverte ? 'ouverte' : 'fermee',
);

const doc = document(
  'tables',
  famille,
  // L'enjeu du tirage de la table (`enjeu`) : son texte et la règle dont la table est l'outil. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5
  // La table qu'elle remplace (`remplace`), quand sa Condition est vraie au lieu du groupe (`tableDuHeros`). Lustria 87 l.7 ; Lustria 86 l.5
  // Le kind `rencontre`, son lieu et sa catégorie (`formeDuKind`). EDOC 08 l.186 ; CRB 076 l.183 ; Lustria 83 l.131
  {
    borneHauteOuverte: z.boolean().optional(), enjeu: catalogStakeSchema.optional(),
    remplace: remplacementDeTableSchema.optional(),
    kind: enumNomme({ rencontre: 'Rencontre de voyage' }).optional(),
    lieu: ref('milieu').optional(),
    categorie: enumNomme({ positives: 'Positives', fortuites: 'Fortuites', dangereuses: 'Dangereuses' }).optional(),
  },
  {
    borneHauteOuverte: { label: 'Borne haute ouverte' }, enjeu: { label: 'Enjeu du tirage', hint: 'Ce que le tirage de la table met en jeu, et la règle où il renvoie' },
    remplace: { label: 'Remplace', hint: 'Les tables d’intermède qu’elle remplace pour un héros, quand la condition est vraie au lieu du groupe' },
    kind: { label: 'Nature de la table', hint: 'Rencontre de voyage : une scène du groupe, tirée par une Étape ou un jour de trajet' },
    lieu: { label: 'Lieu', hint: 'Le milieu où la rencontre se tire ; vide, en tout lieu' },
    categorie: { label: 'Catégorie de rencontre', hint: 'La catégorie que tirent les Activités de l’Étape ; vide, tirée à chaque Étape' },
  },
  {
    // La vue `effectTableRows` : les rangées à `id` (`rangeesNommees`, `src/data/schemas/catalogue/effectTables.ts`), une fiche chacune.
    codex: { keys: ['effectTables', 'effectTableRows'] },
    edit: { dataset: 'effectTables' },
  },
  {
    rangee,
    deDeTirage: true,
    // VDM 12 l.435.
    affinerEntree: (entree) => formeDuKind(sansOpDuGroupeAuxTablesRegionales(couverture(entree))),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
