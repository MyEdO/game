/**
 * CE QU'UNE ESPÈCE IMPRIME DE SES CARACTÉRISTIQUES au-delà d'une base en nombre, DE SA NAISSANCE et DE SES INTERDITS (#7465).
 * ADE3 68 ; VDM 79-83
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { listeSansCle } from './liste-sans-cle';
import { ref, refOuSpec } from './ref';
import { unionDeFormes } from './formes';
import { enumNomme } from './valeurs/enums';
import { charKeySchema } from './valeurs/profil';

/** Une Caractéristique tirée : ses d10 et sa part fixe (`VariationDeCaracteristique`, `engine/statblock.ts`). ADE3 68 l.14-31 */
export const variationDeCaracteristiqueSchema = nommerChamps(z.strictObject({
  des: z.union([z.literal(1), z.literal(2)]),
  fixe: z.number(),
}), {
  des: { label: 'd10' },
  fixe: { label: 'Part fixe' },
});

/** Une Compétence et la Caractéristique dont elle dépend chez l'espèce. ADE3 68 l.91-94 */
export const caracteristiqueDeCompetenceSchema = ref('skill', { characteristic: nommerNoeud(charKeySchema, { nom: 'caractéristique' }) });

/** Ce que reçoit à sa naissance un familier de l'espèce : ses Compétences à +5 et à +3, et le nombre de ses Talents, ou tous.
 *  ADE3 68 l.41 ; VDM 83 l.65 */
export const naissanceDEspeceSchema = nommerChamps(z.strictObject({
  plus5: z.number().int().positive(),
  plus3: z.number().int().positive(),
  talents: unionDeFormes([nommerNoeud(z.number().int().positive(), { label: 'nombre' }), nommerNoeud(z.literal('tous'), { label: 'tous' })]),
}), {
  plus5: { label: 'Compétences à +5' },
  plus3: { label: 'Compétences à +3' },
  talents: { label: 'Talents' },
});

/** Les Compétences et les Talents que l'espèce n'apprend jamais, `choix: 'toutes'` : chacune de ses spécialisations ;
 *  `leves`, les Compétences que rouvre un Trait ; `carriere`, sa Carrière pour la vie. VDM 83 l.81, l.173 ; VDM 13 l.24 ;
 *  Lustria 67 l.57, l.117 */
export const interditsDEspeceSchema = nommerChamps(z.strictObject({
  skills: listeSansCle(z.array(refOuSpec('skill', undefined, 'specOuChoixFacultatifs'))),
  talents: listeSansCle(z.array(refOuSpec('talent', undefined, 'specOuChoixFacultatifs'))),
  leves: listeSansCle(z.array(nommerChamps(z.strictObject({
    trait: ref('trait'), skills: listeSansCle(z.array(refOuSpec('skill')).min(1)),
  }), { trait: { label: 'Trait' }, skills: { label: 'Compétences' } })).min(1)).optional(),
  carriere: enumNomme({ unique: 'Une seule, pour la vie' }).optional(),
}), {
  skills: { label: 'Compétences' },
  talents: { label: 'Talents' },
  leves: { label: 'Levés par un Trait', hint: 'Compétences interdites que qui porte ce Trait apprend quand même' },
  carriere: { label: 'Carrière', hint: 'Unique : un membre de l’espèce ne change jamais de Carrière' },
});
