/** Lustria 84 l.21-51. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../../grammaire/couverture-table';
import { mainDeFouilleSchema } from '../../grammaire/mainDeFouille';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { modificateursDuSiteSchema, rangeeDeSiteSchema } from '../../grammaire/sites';
import { estLivreExtrait } from '../../source/livre-extrait';
import { entreeDe } from '../../catalogue/catalogue';

export const file = 'sites.json';
export const famille = 'entite';
export const rangee = rangeeDeSiteSchema;

type Document = TableTiree & { borneHauteOuverte?: boolean };
type TableDeSites = { readonly source?: { readonly book: string }; readonly entries: readonly { readonly desc?: string }[] };

/** Une table d'un livre extrait adresse la prose de ses rangées : la provenance d'une rangée est celle de sa table. */
const refuserLaProseRecopiee = (entree: z.ZodType<unknown>) => affinerAvecCatalogues(entree, (lire) => {
  const cat = lire.catalogueLu('book');
  return (valeur, ctx) => {
    const { source, entries } = valeur as TableDeSites;
    if (!estLivreExtrait(entreeDe('books', source?.book, cat()))) return;
    entries.forEach(({ desc }, i) => {
      if (desc !== undefined) ctx.addIssue({ code: 'custom', path: ['entries', i, 'desc'], message: 'texte recopié d’un livre extrait : adresse le passage au lieu de le recopier.' });
    });
  };
});

const couverture = couvertureDeclareeDuDe<Document>(file, (table) => (table.borneHauteOuverte ? 'ouverte' : 'fermee'));

/** Une rangée se désigne par son seul id (`SiteConnu.rangee`, `MapPlace.site`) : aucune table n'en reprend un. */
const rangeesUniques = (dataset: z.ZodType<unknown>) => dataset.superRefine((valeur, ctx) => {
  const vues = new Set<string>();
  (valeur as readonly { readonly entries: readonly { readonly id: string }[] }[]).forEach(({ entries }, i) => entries.forEach(({ id }, j) => {
    if (vues.has(id)) ctx.addIssue({ code: 'custom', path: [i, 'entries', j, 'id'], message: `la rangée « ${id} » figure déjà dans une table des sites.` });
    vues.add(id);
  }));
});

const doc = document(
  'sites',
  famille,
  { borneHauteOuverte: z.boolean().optional(), main: mainDeFouilleSchema.optional(), modificateurs: modificateursDuSiteSchema.optional() },
  { borneHauteOuverte: { label: 'Borne haute ouverte' }, main: { label: 'Main de dés', hint: 'Un dé par fouilleur au lieu d’un seul' }, modificateurs: { label: 'Modificateurs du dé', hint: 'Ce que la préparation de la compagnie ajoute au dé, chaque ligne une fois, quand sa Condition est vraie' } },
  {
    // La vue `rangeesDeSite` : les rangées de chaque table (`rangeesDesSites`, `src/data/schemas/catalogue/sites.ts`), une fiche chacune.
    codex: { keys: ['tablesDeSites', 'rangeesDeSite'] },
    edit: { dataset: 'tablesDeSites' },
  },
  {
    rangee,
    maisonSeule: true,
    deDeTirage: true,
    // Lustria 84 l.11.
    affinerEntree: (entree) => refuserLaProseRecopiee(couverture(entree)),
    affinerDataset: rangeesUniques,
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
