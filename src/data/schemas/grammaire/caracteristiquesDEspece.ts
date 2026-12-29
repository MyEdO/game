/**
 * CE QU'UNE ESPÈCE IMPRIME DE SES CARACTÉRISTIQUES au-delà d'une base en nombre, DE SA NAISSANCE et DE SES INTERDITS (#7465).
 * ADE3 68 ; VDM 79-83
 *
 * Structures du domaine (`structureDuDomaine`) : chacune n'a qu'un def.
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { listeSansCle } from './liste-sans-cle';
import { ref, refOuSpec, unionDeFormes } from './ref';
import { charKeySchema } from './valeurs/profil';
import { structureDuDomaine } from './interne/domaine';

/** Une Caractéristique tirée : ses d10 et sa part fixe (`VariationDeCaracteristique`, `engine/statblock.ts`). ADE3 68 l.14-31 */
export const variationDeCaracteristiqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  des: z.union([z.literal(1), z.literal(2)]),
  fixe: z.number(),
}), {
  des: { label: 'd10' },
  fixe: { label: 'Part fixe' },
}), { raison: 'les dés et la part fixe d’une Caractéristique : seule une espèce les imprime', ticket: 7465 });

/** Une Compétence et la Caractéristique dont elle dépend chez l'espèce. ADE3 68 l.91-94 */
export const caracteristiqueDeCompetenceSchema = structureDuDomaine(
  ref('skill', { characteristic: nommerNoeud(charKeySchema, { nom: 'caractéristique' }) }),
  { raison: 'la Caractéristique d’une Compétence chez une espèce : seule une espèce la change', ticket: 7465 },
);

/** Ce que reçoit à sa naissance un familier de l'espèce : ses Compétences à +5 et à +3, et le nombre de ses Talents, ou tous.
 *  ADE3 68 l.41 ; VDM 83 l.65 */
export const naissanceDEspeceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  plus5: z.number().int().positive(),
  plus3: z.number().int().positive(),
  talents: unionDeFormes([nommerNoeud(z.number().int().positive(), { label: 'nombre' }), nommerNoeud(z.literal('tous'), { label: 'tous' })]),
}), {
  plus5: { label: 'Compétences à +5' },
  plus3: { label: 'Compétences à +3' },
  talents: { label: 'Talents' },
}), { raison: 'les quotas de naissance d’un familier : seule son espèce les fixe', ticket: 7465 });

/** Les Compétences et les Talents que l'espèce n'apprend jamais, `choix: 'toutes'` : chacune de ses spécialisations.
 *  VDM 83 l.81, l.173 ; VDM 13 l.24 */
export const interditsDEspeceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skills: listeSansCle(z.array(refOuSpec('skill', undefined, 'specOuChoixFacultatifs'))),
  talents: listeSansCle(z.array(refOuSpec('talent', undefined, 'specOuChoixFacultatifs'))),
}), {
  skills: { label: 'Compétences' },
  talents: { label: 'Talents' },
}), { raison: 'ce qu’une espèce n’apprend jamais : seule une espèce se l’interdit', ticket: 7465 });
