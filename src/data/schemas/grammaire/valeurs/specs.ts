import { nommerChamps } from '../meta';
import { z } from 'zod';
import { refuserSansProvenance } from '../document';
import { refs } from '../ref';
import { listeCle } from '../collection-cle';
import { sourceRefSchema, secondarySourceRefSchema, maisonSchema } from './source';

/**
 * ENTRÉE DE CATALOGUE DE SPÉCIALISATION (`SpecEntry`, `src/data/index.ts`) — ce qu'une def de
 * Compétence/Talent énumère sous `specs[]` : l'id STABLE manipulé par la logique, son `label` FR
 * d'affichage, le livre qui la nomme (`source`/`alsoIn`) ou l'arbitrage `maison` d'une entrée qu'aucun livre ne nomme, et
 * `pool: false` pour une entrée VALIDE mais non PROPOSÉE d'office (`LDB 09 l.40`), `isolee` pour celle qui n'ouvre pas ses
 * sœurs et n'en est pas ouverte (`possesses`, `src/engine/skills.ts` ; DPG 21 l.31-33), et `horsDesMurs` pour celle qui se joue
 * hors des agglomérations (`milieuxDuTest`, DSLF 125 l.16). SOURCE UNIQUE :
 * `specsSchema` la compose — c'est le catalogue que `specRef`/`refOuSpec` confrontent
 * (`grammaire/ref.ts`, espace `<fichier>#[<id>].specs` de l'INDEX DES IDS).
 */
const specEntrySchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  source: sourceRefSchema.optional(),
  alsoIn: z.array(secondarySourceRefSchema).optional(),
  pool: z.literal(false).optional(),
  /** DPG 21 l.5 */
  races: refs('race', { min: 1 }).optional(),
  isolee: z.literal(true).optional(),
  horsDesMurs: z.literal(true).optional(),
  maison: maisonSchema.optional(),
}).superRefine((entree, ctx) => refuserSansProvenance(entree, ctx, 'de la spécialisation')), { id: { label: "identifiant" }, label: { label: "libellé" }, source: { label: "source" }, alsoIn: { label: "autres sources" }, pool: { label: "réserve" }, races: { label: "races", hint: "Seules ces races l’apprennent ; vide : toutes" }, isolee: { label: "isolée de ses sœurs" }, horsDesMurs: { label: "se joue hors des agglomérations" }, maison: { label: "arbitrage maison" } });

/**
 * CATALOGUE DE SPÉCIALISATIONS d'une entrée (`specs[]`) : un ESPACE DE NOMS, clé `id`, désigné par
 * `spec` d'un `refOuSpec`/`specRef` (`grammaire/ref.ts`). SOURCE UNIQUE : `skills.ts` et `talents.ts`
 * le composent, aucun des deux ne le retape.
 */
export const specsSchema = listeCle(specEntrySchema, 'id', { espace: {} });

/** Un GROUPE de spécialisations qu'une référence laisse à choisir (`choix: { groupe }`) : ses `membres` sont des entrées
 *  `specs[]` de la même def. LDB 08 l.140 ; LDB 09 l.502 */
export const groupesDeSpecsSchema = listeCle(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  source: sourceRefSchema,
  alsoIn: z.array(secondarySourceRefSchema).optional(),
  membres: z.array(z.string().min(1)).min(1),
}), {
  id: { label: 'identifiant' }, label: { label: 'libellé' }, source: { label: 'source' }, alsoIn: { label: 'autres sources' },
  membres: { label: 'membres', hint: 'Les spécialisations de la même liste où l’on choisit' },
}), 'id');
/** Un groupe de spécialisations (`groupesDeSpecsSchema`). */
export type GroupeDeSpecs = z.output<typeof groupesDeSpecsSchema>[number];
