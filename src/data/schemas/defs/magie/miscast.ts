import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** LDB 46 ; VDM 10-13 ; CRB 070 ; LDB 40 ; CRB 070 l.161-209 ; CRB 065 l.41-73 ; TOS 27 l.35-46. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../../grammaire/couverture-table';
import { ref, refs } from '../../grammaire/ref';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
import { graviteDuTirageSchema, plageOuverteSchema } from '../../grammaire/valeurs/plages';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { relanceSchema, remplacementDeTableSchema } from '../../grammaire/campagne';
import type { Condition } from '../../../../engine/flowCore';
import type { MiscastSeverity } from '../../../../engine/miscast';
import { cleDeTableDuDomaineSchema } from './domains';
import { autourDuLanceurSchema, dureeDeRangeeSchema, sortAuHasardSchema } from '../../grammaire/mecanique/usages';
import { conditionSchema, conditionAuxKinds } from '../../grammaire/mecanique/conditions';
import { opDeContrecoupSchema, opsAuPecheSchema } from '../../grammaire/mecanique/opsRecursives';
import { refuserLaZoneSansTerme } from '../../grammaire/mecanique/fabrique';
import { portesSansDuree } from '../../grammaire/mecanique/regimes';
import { testFixeSchema, porteurDeTestFixe } from '../../grammaire/mecanique/tests';
import { executeesDe } from '../../grammaire/mecanique/opsPorteuses';

export const file = 'miscast.json';
export const famille = 'entite';

/** Les kinds que nourrit le lecteur du remplacement d'une table d'Imparfaites (`miscastTableId`). */
const KINDS_DES_IMPARFAITES: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['regle', 'all', 'any', 'not']);

/** Test imbriqué d'une rangée, dû au seul lanceur qui remplit `when` (TT 11 l.66) : ses ops d'échec ignorent le Péché (`opDeContrecoupSchema`). */
const testImbriqueSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  when: conditionSchema.optional(),
  test: testFixeSchema,
  echec: executeesDe(opDeContrecoupSchema),
  onFailHard: nommerChamps(z.strictObject({ dr: z.number(), ops: executeesDe(opDeContrecoupSchema), remplace: z.literal(true).optional() }), {
    dr: { label: 'DR' }, ops: { label: 'opérations' }, remplace: { label: 'remplace l’échec simple', hint: 'Vide : ses opérations s’y ajoutent' },
  }).optional(),
}), 'difficulty'), {
  when: { label: 'condition d’accès', hint: 'Vide : tout lanceur le passe' },
  test: { label: 'Test' },
  echec: { label: 'échec' },
  onFailHard: { label: 'échec aggravé' },
});

/** Rangée de table (`engine/miscast.ts`) — entrée de table d100 (`min`/`max` inclusifs). */
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...plageOuverteSchema.shape,
  /** Identité STABLE (#422, exposition Codex), unique dans tout le document. */
  id: z.string(),
  label: z.string(),
  ops: opsAuPecheSchema.optional(),
  /** Ops appliqués aux CIBLES de l'incantation qui a déclenché le tirage. LDB 40 l.64. */
  targetOps: opsAuPecheSchema.optional(),
  test: testImbriqueSchema.optional(),
  duration: dureeDeRangeeSchema.optional(),
  autour: autourDuLanceurSchema.optional(),
  sortAuHasard: sortAuHasardSchema.optional(),
  relance: relanceSchema.optional(),
  /** La table du Domaine que la rangée tire ; sans elle, sa `relance` se joue. VDM 10 l.239. */
  domainTable: cleDeTableDuDomaineSchema.optional(),
  /** La raison de ce que la rangée fixe là où le livre laisse la main au MJ (AGENTS.md règle 7). */
  maison: maisonSchema.optional(),
  source: sourceRefSchema.optional(),
}), { type: 'miscast', exigeProse: false, porteurs: ['descRef'] }).refine(({ domainTable, relance }) => !domainTable || relance, {
  path: ['relance'],
  message: 'Une rangée à table du Domaine porte la relance du lanceur dont la tradition n’en a pas.',
}), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  ...META_PROSE,
  ops: { label: 'opérations' },
  targetOps: { label: 'opérations sur les cibles' },
  test: { label: 'Test' },
  duration: { label: 'durée des effets' },
  autour: { label: 'autour du lanceur' },
  sortAuHasard: { label: 'Sort lancé au hasard', hint: 'Le Sort du contrecoup, sur une cible tirée dans cette aire' },
  relance: { label: 'relance' },
  domainTable: { label: 'table du domaine' },
  maison: { label: 'Arbitrage maison' },
  source: { label: 'source' },
});

/** Les rangées d'une table, ou celles qu'une variante republie. */
type FormeDeTable = { entries?: z.output<typeof rangee>[] };

const doc = document(
  'miscast',
  famille,
  // La gravité qu'elle tire (`gravite`), les tables qu'elle remplace (`remplace`) et la table d'une autre édition dont elle
  // tient la place dans la sienne (`aLaPlaceDe`, `editionExclusive`, `entreeDeLEdition`), lues par `miscastTableId`.
  {
    gravite: graviteDuTirageSchema.optional(),
    remplace: remplacementDeTableSchema(refs('tableDImparfaite', { min: 1 }), conditionAuxKinds(KINDS_DES_IMPARFAITES, (hors) =>
      `table d'Incantations Imparfaites : « ${hors.join(' », « ')} » n'est pas évaluable au tirage : le remplacement ne se ferait ` +
      `jamais, en silence. Kinds admis : ${[...KINDS_DES_IMPARFAITES].join(', ')}.`)).optional(),
    aLaPlaceDe: ref('tableDImparfaite').optional(),
    editionExclusive: z.literal(true).optional(),
  },
  {
    gravite: { label: 'Gravité', hint: 'La gravité dont elle est la table ; vide, elle ne se tire qu’en remplaçant une autre, ou par le contrecoup d’un Domaine' },
    remplace: { label: 'Remplace', hint: 'Les tables qu’elle remplace, quand la condition est vraie au tirage' },
    aLaPlaceDe: { label: 'À la place de', hint: 'La table d’une autre édition qu’elle remplace dans la sienne' },
    editionExclusive: { label: 'Propre à son édition', hint: 'Seule l’édition du livre source tire cette table' },
  },
  {
    // La vue `imparfaiteRows` : les rangées de toutes les tables, une fiche chacune.
    codex: { keys: ['imparfaites', 'imparfaiteRows'] },
    edit: { dataset: 'imparfaites' },
  },
  {
    exiges: ['source'],
    rangee,
    deDeTirage: true,
    variantes: ['source', 'desc', 'descRef', 'entries'],
    // La dernière bande est ouverte où un modificateur porte le jet au-delà du dé. LDB 40 l.86 ; CRB 070 l.63, l.184, l.209 ; TT 11 l.23, l.84
    affinerEntree: (entree) => couvertureDeclareeDuDe<TableTiree & { gravite?: MiscastSeverity; remplace?: object; aLaPlaceDe?: { id: string } }>(
      file, (table) => table.gravite === 'colere' || table.aLaPlaceDe || (!table.gravite && !table.remplace) ? 'ouverte' : 'fermee', 'borne-haute',
    )(
      // #1695
      entree.superRefine((valeur, ctx) => {
        const table = valeur as FormeDeTable & { variants?: FormeDeTable[] };
        [table, ...(table.variants ?? [])].forEach((forme, f) => forme.entries?.forEach((r, i) => {
          const chemin = [...(f ? ['variants', f - 1] : []), 'entries', i];
          for (const cle of ['ops', 'targetOps'] as const) refuserLaZoneSansTerme(r[cle] ?? [], [...chemin, cle], ctx);
          if (r.duration) return;
          for (const message of portesSansDuree([r.ops, r.targetOps])) ctx.addIssue({ code: 'custom', path: chemin, message });
        }));
      }),
    ),
    // Une seule table normale par gravité, et des remplacements dont l'issue ne dépend pas de l'ordre du document : sans
    // cycle, et deux remplaçantes d'une même table se remplacent l'une l'autre.
    affinerDataset: (dataset) => dataset.superRefine((valeur, ctx) => {
      const tables = valeur as readonly { id: string; gravite?: MiscastSeverity; remplace?: { tables: readonly string[] }; aLaPlaceDe?: { id: string }; entries: readonly { id: string }[] }[];
      const ids = tables.flatMap((t) => t.entries.map((r) => r.id));
      const remplace = (a: string, b: string) => tables.some((t) => t.id === a && t.remplace?.tables.includes(b));
      const atteint = (de: string, vers: string, vues: readonly string[] = []): boolean => remplace(vers, de)
        || tables.some((t) => !vues.includes(t.id) && remplace(t.id, de) && atteint(t.id, vers, [...vues, t.id]));
      for (const gravite of graviteDuTirageSchema.options) {
        const normales = tables.filter((t) => t.gravite === gravite && !t.remplace && !t.aLaPlaceDe);
        if (normales.length !== 1) ctx.addIssue({ code: 'custom', message: `${file} : la gravité « ${gravite} » a ${normales.length} table sans « remplace » ni « aLaPlaceDe », il en faut une et une seule.` });
      }
      // La fiche d'une rangée s'ouvre par son seul id : il est unique dans tout le document.
      for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) {
        ctx.addIssue({ code: 'custom', message: `${file} : l'id « ${id} » désigne plusieurs rangées, il en faut une seule.` });
      }
      tables.forEach((table, i) => {
        const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: [i, 'remplace'], message: `${file} › ${table.id} : ${message}` });
        for (const id of table.remplace?.tables ?? []) {
          const visee = tables.find((t) => t.id === id);
          // VDM 10 l.218-267 ; EERC 021 l.65
          if (visee?.gravite === 'colere') refuser('la table de la Colère des dieux ne se remplace pas.');
          for (const autre of tables.slice(i + 1)) {
            if (remplace(autre.id, id) && !remplace(autre.id, table.id) && !remplace(table.id, autre.id)) {
              refuser(`« ${autre.id} » remplace aussi « ${id} » : l'une des deux remplace l'autre.`);
            }
          }
        }
        if (atteint(table.id, table.id)) refuser('elle se remplace elle-même, de remplacement en remplacement.');
      });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const VARIANT_RESOLVED_FIELDS = doc.variantes;
export const cles = doc.cles;

export const exposition = doc.exposition;
