import { nommerChamps, metaDesChamps } from '../meta';
import { z } from 'zod';
import { idDe } from '../ref';
import { raffinementDeCatalogue } from '../raffinement';
import { entreeDe } from '../../catalogue/catalogue';

/** `page` est absente si et seulement si le livre `book` porte `sansFolio` (`books.json`) : une réf
 *  sous un livre imprimé cite son folio, une réf sous un livre sans folio n'en invente aucun (#5216). */
const folioSelonLeLivre = raffinementDeCatalogue<{ book: string; page?: number }>((lire) => {
  const cat = lire.catalogueLu('book');
  const sansFolio = (book: string): boolean => entreeDe('books', book, cat())?.sansFolio === true;
  return ({ book, page }, ctx) => {
    if (page === undefined && !sansFolio(book))
      ctx.addIssue({ code: 'custom', path: ['page'], message: `source : le livre « ${book} » a des folios imprimés — la \`page\` est requise.` });
    if (page !== undefined && sansFolio(book))
      ctx.addIssue({ code: 'custom', path: ['page'], message: `source : le livre « ${book} » n’a aucun folio imprimé (\`sansFolio\`) — la \`page\` ${page} n’a pas lieu d’être.` });
  };
});

/**
 * Réf de source récurrente `{ book, page }` — vue sur 2-3 datasets (`characteristics.json`,
 * `species.json`/`SpeciesData.source`, `careers.json`/`CareerData.source` dans `src/data/index.ts`) :
 * même forme partout. `book` = id de `books.json` (id-pur, cf. commit `21aa4881`) ; `page` = folio
 * IMPRIMÉ du livre, JAMAIS l'index de la ré-extraction Marker (piège prouvé par la garde
 * `scripts/guards/lib/folioIntegrity.mjs`, qui recoupe la `desc` verbatim et les `data-folio`), absente
 * sous un livre `sansFolio` (`folioSelonLeLivre`).
 */
export const sourceRefSchema = nommerChamps(z.strictObject({
  book: idDe('book', undefined, { nue: true }),
  page: z.number().int().optional(),
  /** Précision optionnelle (ch./l. du passage, portée VERBATIM…). Aucune LOGIQUE DE JEU ne la lit ;
   *  une GARDE la lit : quand elle est de la forme `<ABRÉV> <ch> l.<ligne>`,
   *  `scripts/guards/lib/folioLineAlign.mjs` la confronte au marqueur `data-folio` qui gouverne cette
   *  ligne — `page` et `note` doivent désigner le même endroit (#1318). Toute autre forme est
   *  ignorée par la garde (aucune contrainte de saisie ajoutée). */
  note: z.string().optional(),
}).check(folioSelonLeLivre), { book: { label: "livre" }, page: { label: "page" }, note: { label: "note" } });

/** Vue TS de `sourceRefSchema` — SEULE forme à importer côté `src/data/index.ts` (jamais `{ book:
 *  string; page: number }` inline, F20). Réf de source UNIQUE du repo (#278) : posée par ENTRÉE sur
 *  les datasets d'extraction de table RAW (`sea-navigation`/`sea-perils`/`weather`/
 *  `ship-construction`/`naval-progression`/`crew-morale`/`crew-test-types`/`mass-battle`/
 *  `land-cargo`/`sea-cargo`/`cargoes`/`river-navigation`/`river-perils`), à la racine quand le dataset est un
 *  objet de config unique plutôt qu'une liste. */
export type SourceRef = z.infer<typeof sourceRefSchema>;

/**
 * RAISON d'une valeur MAISON : ce que le canon ne tranche pas, dit en clair (AGENTS.md règle 7). Nœud UNIQUE
 * de la provenance maison : l'enveloppe de `document()` (`grammaire/document.ts`) et toute sous-entrée qui
 * porte sa propre raison le COMPOSENT, jamais ne le retapent. `.min(1)` est STRUCTUREL : une chaîne vide ne
 * dit aucune raison, et `refuserSansProvenance` ne saurait la distinguer d'une raison réelle.
 */
export const maisonSchema = z.string().min(1);

/**
 * Emplacement SECONDAIRE d'une entrée définie à plusieurs endroits (#563 — doctrine user 2026-07-17 :
 * « jamais 2 talents différents », mais un même Talent/Trait/Qualité peut être réimprimé ailleurs).
 * L'ANCRE (`source`, scalaire, inchangée) reste seule à porter la `desc` (règle stricte 5,
 * STRUCTURELLE — jamais `refs[0]` positionnel, indémontable par réordonnancement d'éditeur).
 * `quote` = auto-attestation authorée (verbatim, prouvable dans le span du folio déclaré) pour les cas
 * où le `label` de l'entrée n'apparaît pas tel quel dans ce span (ex. une TABLE imprime un nom
 * différent — `zweihander-flamberge`) : charge de la preuve sur l'auteur, comme `desc` pour l'ancre.
 */
export const secondarySourceRefSchema = nommerChamps(z.strictObject({
  ...sourceRefSchema.shape,
  /** Preuve verbatim authorée que l'entrée est bien à cet emplacement (ligne de stats d'une table,
   *  phrase distinctive…) — distinct de `note` (display-only, jamais vérifié). */
  quote: z.string().optional(),
}).check(folioSelonLeLivre), { ...metaDesChamps(sourceRefSchema, { exigees: true }), quote: { label: 'citation' } });
/** Vue TS de `secondarySourceRefSchema`, que le champ `alsoIn` de toute entrée multi-emplacement porte en liste ; les
 *  consommateurs de champs la résolvent par son nom (`CIBLES_DE_GRAMMAIRE`, `scripts/guards/lib/fieldConsumerTargets.mjs`).
 *  @internal */
export type SecondaryRef = z.infer<typeof secondarySourceRefSchema>;

/**
 * FRAGMENT DE BLOCS d'une adresse de prose : l'INTERVALLE du fil d'un chapitre qui va du bloc `b0` de
 * la section `sec#secOcc` au bloc `b1` de la section `finSec#finSecOcc` — par défaut la section de
 * départ, et alors ABSENTE —, plus l'empreinte du texte normalisé qu'il rend. Forme et sémantique du
 * parseur `src/data/schemas/source/decoupe/bloc.ts` (`FragmentBlocs`) — les deux définitions coïncident, et
 * `refs-et-prose.test.ts` le vérifie AU TYPE.
 */
export const fragmentBlocsSchema = nommerChamps(z.strictObject({
  kind: z.literal('blocs'),
  sec: z.string(),
  secOcc: z.number().int().min(1),
  b0: z.number().int().min(0),
  finSec: z.string().optional(),
  finSecOcc: z.number().int().min(1).optional(),
  b1: z.number().int().min(0),
  sum: z.string().regex(/^[0-9a-f]{16}$/),
}), { kind: { label: "type" }, sec: { label: "section" }, secOcc: { label: "occurrence de section" }, b0: { label: "premier bloc" }, finSec: { label: "section de fin" }, finSecOcc: { label: "occurrence de fin" }, b1: { label: "dernier bloc" }, sum: { label: "empreinte" } }, { label: 'Blocs de section' });
