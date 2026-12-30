/** Schéma de `critiques-de-coque.json` — les Critiques d'une localisation de coque, un document par localisation :
 *  MDG 70 l.5-112 ; MSRC 29 l.29-51 ; MDG 56 l.117-158 ; MSRC 39 l.248-258. */
import { document } from '../../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../../grammaire/couverture-table';
import { shipCritEntrySchema as rangee } from '../../grammaire/mecanique/usages';
import { ref, refs } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { entreeDe } from '../../catalogue/catalogue';

export const file = 'critiques-de-coque.json';
export const famille = 'entite';

type Rangee = { id: string; min?: number; max?: number; shrapnel?: number; relanceSi?: unknown; siVise?: readonly { localisation: { id: string }; par?: string }[] };
type DocumentDeCritiques = { id: string; localisation: { id: string }; tables: string[]; die?: unknown; entries: readonly Rangee[] };

const doc = document(
  'critiques-de-coque',
  famille,
  {
    localisation: ref('localisationDeCoque'),
    tables: refs('tableDeCoque', { min: 1 }),
  },
  {
    localisation: { label: 'Localisation', hint: 'Où porte le coup que ces Critiques décrivent' },
    tables: { label: 'Tables de coque', hint: 'Les tables dont un coup à cette localisation tire ces Critiques' },
  },
  {
    // La vue `rangeesDeCritiqueDeCoque` : les rangées de chaque document (`rangeesDeCritiqueDeCoque`, `src/data/schemas/catalogue/shipCriticals.ts`), une fiche chacune.
    codex: { keys: ['critiquesDeCoque', 'rangeesDeCritiqueDeCoque'] },
    edit: { dataset: 'critiquesDeCoque' },
  },
  {
    exiges: ['source'],
    rangee,
    deDeTirage: 'facultatif',
    affinerEntree: (entree) => affinerAvecCatalogues(
      // MDG 70 l.45 ; MSRC 29 l.33-51
      couvertureDeclareeDuDe<TableTiree>(file, () => 'fermee')(entree).superRefine((v, ctx) => {
        const { id, die, entries } = v as DocumentDeCritiques;
        if (!die && entries.length !== 1) ctx.addIssue({ code: 'custom', path: ['entries'], message: `${file} › ${id} : sans dé, une seule rangée.` });
        // EW 17 l.32
        if (entries.every((r) => r.relanceSi !== undefined)) ctx.addIssue({ code: 'custom', path: ['entries'], message: `${file} › ${id} : chaque rangée se relance, le dé ne finirait pas.` });
        // EW 19 l.126-130
        entries.forEach((r, i) => r.siVise?.forEach(({ localisation, par }, j) => {
          if (par !== undefined && (par === r.id || !entries.some((autre) => autre.id === par)))
            ctx.addIssue({ code: 'custom', path: ['entries', i, 'siVise', j, 'par'], message: `la rangée « ${r.id} » se remplace par une autre rangée de son document, pas par « ${par} ».` });
          if (r.siVise!.findIndex((v) => v.localisation.id === localisation.id) !== j)
            ctx.addIssue({ code: 'custom', path: ['entries', i, 'siVise', j, 'localisation'], message: `la rangée « ${r.id} » écrit deux fois la visée « ${localisation.id} ».` });
        }));
        for (const vise of new Set(entries.flatMap((r) => r.siVise?.map((v) => v.localisation.id) ?? []))) {
          const jouee = (r: Rangee): Rangee => entries.find((autre) => autre.id === r.siVise?.find((v) => v.localisation.id === vise)?.par) ?? r;
          if (entries.every((r) => jouee(r).relanceSi !== undefined)) ctx.addIssue({ code: 'custom', path: ['entries'], message: `${file} › ${id} : visée « ${vise} », chaque rangée se relance, le dé ne finirait pas.` });
        }
        entries.forEach((r, i) => {
          for (const borne of ['min', 'max'] as const) {
            if ((r[borne] === undefined) === !!die)
              ctx.addIssue({ code: 'custom', path: ['entries', i, borne], message: die ? `la rangée « ${r.id} » d'une table à dé porte sa fourchette.` : `la rangée « ${r.id} » d'une table sans dé n'a pas de fourchette.` });
          }
        });
      }),
      (lire) => {
        const cat = lire.catalogueLu('tableDeCoque');
        return (v, ctx) => {
          const { tables, entries } = v as DocumentDeCritiques;
          // MDG 70 l.13-17
          const sansEclats = tables.filter((id) => !entreeDe('tablesDeCoque', id, cat())?.shrapnelHit);
          entries.forEach((r, i) => {
            if (r.shrapnel && sansEclats.length)
              ctx.addIssue({ code: 'custom', path: ['entries', i, 'shrapnel'], message: `la rangée « ${r.id} » porte des Éclats que n'écrit pas la table « ${sansEclats.join(' », « ')} ».` });
          });
        };
      },
    ),
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const couples = new Map<string, string>();
      const rangees = new Map<string, string>();
      (v as readonly DocumentDeCritiques[]).forEach((d, i) => {
        d.tables.forEach((table, j) => {
          const cle = `${table}/${d.localisation.id}`;
          const premier = couples.get(cle);
          if (premier === undefined) couples.set(cle, d.id);
          else ctx.addIssue({ code: 'custom', path: [i, 'tables', j], message: `${file} : « ${premier} » et « ${d.id} » portent le même couple (table, localisation) « ${cle} ».` });
        });
        d.entries.forEach((r, j) => {
          const premier = rangees.get(r.id);
          if (premier === undefined) rangees.set(r.id, d.id);
          else ctx.addIssue({ code: 'custom', path: [i, 'entries', j, 'id'], message: `${file} : la rangée « ${r.id} » est à « ${premier} » et à « ${d.id} ».` });
        });
      });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
