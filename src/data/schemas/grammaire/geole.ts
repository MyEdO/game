/**
 * LA GEÔLE dans les catalogues (MyEdO/game#7420) : ce qui ouvre une Activité à un détenu, le Test étendu de son évasion et
 * ce qu'un Événement d'intermède lui fait subir.
 *
 * Structures du domaine (`structureDuDomaine`) : l'ouverture d'une Activité et son évasion, que seul `activities` compose.
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { graviteSchema } from './justice';
import { executeesDe, mecaniqueDe } from './mecanique/opsRecursives';
import { REGIMES_DU_MONDE } from './mecanique/regimes';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { favorLevelSchema } from './valeurs/recolte';

const D_UNE_ACTIVITE = { raison: 'ce qu’un détenu fait d’une Activité, que seul `activities` compose', ticket: 7420 } as const;

/** Ce qui ouvre l'Activité à un détenu : `faveur`, la Faveur qu'il doit au tuteur au lieu de le payer ; `seulement`, aux
 *  seuls détenus ; `graviteMax`, à ceux que ne retient pas un délit plus grave. DSLF 092 l.9 ; DSLF 094 l.5-13 ; DSLF 095 l.5 */
export const activiteEnGeoleSchema = structureDuDomaine(
  nommerChamps(z.strictObject({ faveur: favorLevelSchema.optional(), seulement: z.literal(true).optional(), graviteMax: graviteSchema.optional() }), { faveur: { label: 'faveur due au tuteur' }, seulement: { label: 'aux seuls détenus' }, graviteMax: { label: 'pour un délit au plus' } }),
  D_UNE_ACTIVITE,
);

/** L'évasion : la table de ses issues, lue par valeur (1 l'évadé, 2 le complice reconnu, 3 le complice pris, 4 le
 *  complice resté dans l'ombre), celle d'un prisonnier de guerre (`captif`, MyEdO/game#7707), et en prison, par gravité du délit, la Difficulté (`difficulties`) et le total de DR à
 *  atteindre (`drCible`) en `tentativesMax` Rounds ; aux cellules d'un poste, les Tests de l'Activité, une fois.
 *  DSLF 095 l.7-17 */
export const evasionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  table: ref('table', undefined, 'parValeur'),
  captif: ref('table', undefined, 'parValeur'),
  tentativesMax: z.number().int().min(1),
  difficulties: z.record(graviteSchema, difficultySchema),
  drCible: z.record(graviteSchema, z.number().int().min(1)),
}), { table: { label: 'table des issues', texte: { regime: 'technique' } }, captif: { label: 'table des issues d’un prisonnier de guerre', texte: { regime: 'technique' } }, tentativesMax: { label: 'Rounds' }, difficulties: { label: 'Difficulté en prison, par gravité du délit' }, drCible: { label: 'DR à atteindre en prison, par gravité du délit' } }), D_UNE_ACTIVITE);

const duMonde = mecaniqueDe(REGIMES_DU_MONDE);

/** Ce qu'un détenu subit d'un Événement d'intermède : ce qu'il subirait dehors (`commeDehors`), ou `ops` et `consequence`.
 *  Absent : ses modificateurs d'Activité seuls (`rangeeEnGeole`). DSLF 093 l.5 */
export const evenementEnGeoleSchema = nommerChamps(z.strictObject({ commeDehors: z.literal(true).optional(), ops: executeesDe(duMonde.gameOp).optional(), consequence: duMonde.flow.optional() })
  .refine((e) => !!e.commeDehors !== (e.ops !== undefined || e.consequence !== undefined), { message: 'Un Événement se joue en prison comme dehors, ou par ses propres opérations et sa conséquence, jamais les deux.' }),
{ commeDehors: { label: 'comme dehors' }, ops: { label: 'opérations' }, consequence: { label: 'conséquence' } });
