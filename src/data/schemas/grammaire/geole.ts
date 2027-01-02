/**
 * LA GEÔLE dans les catalogues (MyEdO/game#7420) : ce qui ouvre une Activité à un détenu, le Test étendu de son évasion et
 * ce qu'un Événement d'intermède lui fait subir.
 */
import { z } from 'zod';
import { graviteSchema } from './justice';
import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { REGIMES_DU_MONDE } from './mecanique/regimes';
import { nommerChamps } from './meta';
import { favorLevelSchema } from './valeurs/recolte';
import { executeesDe } from './mecanique/opsPorteuses';

/** Ce qui ouvre l'Activité à un détenu : `faveur`, la Faveur qu'il doit au tuteur au lieu de le payer ; `seulement`, aux
 *  seuls détenus ; `graviteMax`, à ceux que ne retient pas un délit plus grave. DSLF 092 l.9 ; DSLF 094 l.5-13 ; DSLF 095 l.5 */
export const activiteEnGeoleSchema = nommerChamps(z.strictObject({ faveur: favorLevelSchema.optional(), seulement: z.literal(true).optional(), graviteMax: graviteSchema.optional() }), { faveur: { label: 'faveur due au tuteur' }, seulement: { label: 'aux seuls détenus' }, graviteMax: { label: 'pour un délit au plus' } });

const duMonde = mecaniqueDe(REGIMES_DU_MONDE);

/** Ce qu'un détenu subit d'un Événement d'intermède : ce qu'il subirait dehors (`commeDehors`), ou `ops` et `consequence`.
 *  Absent : ses modificateurs d'Activité seuls (`rangeeEnGeole`). DSLF 093 l.5 */
export const evenementEnGeoleSchema = nommerChamps(z.strictObject({ commeDehors: z.literal(true).optional(), ops: executeesDe(duMonde.gameOp).optional(), consequence: duMonde.flow.optional() })
  .refine((e) => !!e.commeDehors !== (e.ops !== undefined || e.consequence !== undefined), { message: 'Un Événement se joue en prison comme dehors, ou par ses propres opérations et sa conséquence, jamais les deux.' }),
{ commeDehors: { label: 'comme dehors' }, ops: { label: 'opérations' }, consequence: { label: 'conséquence' } });
