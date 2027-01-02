/** La variante qui modifie le profil d'un engagé, portée par les rangées de sa table (`rangeeDeConsequence`,
 *  `defs/regles/tables.ts`). AA 74 l.97-159 */
import { z } from 'zod';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps } from './meta';
import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { executeesDe } from './mecanique/opsPorteuses';
import { REGIMES_DU_MONDE } from './mecanique/regimes';
import { refOuSpec, refs } from './ref';
import { charKeySchema } from './valeurs/profil';

const ecartSchema = z.number().int().refine((n) => n !== 0, 'écart nul : omets la clé');

/** Des Compétences au même bonus, chacune à sa spécialisation ou à l'une de ses `choix`. */
const competencesDeVarianteSchema = nommerChamps(z.strictObject({
  plus: z.number().int().positive(),
  refs: listeSansCle(z.array(refOuSpec('skill', {}, 'specOuChoixFacultatifs')).min(1)),
}), { plus: { label: 'bonus' }, refs: { label: 'Compétences' } });

/** Ce qu'une variante ajoute ou ôte au profil de base : à chaque Caractéristique, au Mouvement, à des Compétences, à toutes
 *  celles qu'il a (`toutesCompetences`) ; ses Talents, ceux qui se tirent au hasard, ses possessions, et les opérations que son engagement joue sur lui, différées
 *  comprises. AA 74 l.97-234 */
export const varianteDeProfilSchema = nommerChamps(z.strictObject({
  characteristics: z.partialRecord(charKeySchema, ecartSchema).optional(),
  movement: ecartSchema.optional(),
  skills: listeSansCle(z.array(competencesDeVarianteSchema)).optional(),
  toutesCompetences: ecartSchema.optional(),
  talents: listeSansCle(z.array(refOuSpec('talent')).min(1)).optional(),
  talentsAleatoires: z.number().int().positive().optional(),
  trappings: refs('trapping', { min: 1 }).optional(),
  ops: executeesDe(mecaniqueDe({ ...REGIMES_DU_MONDE, opsDifferees: 'admis' }).gameOp).optional(),
}), {
  characteristics: { label: 'Caractéristiques', hint: 'L’écart de chaque Caractéristique au profil de base' },
  movement: { label: 'Mouvement' },
  skills: { label: 'Compétences', hint: 'Augmentations ajoutées à celles du profil' },
  toutesCompetences: { label: 'Toutes ses Compétences', hint: 'L’écart de chaque Compétence du profil' },
  talents: { label: 'Talents' },
  talentsAleatoires: { label: 'Talents aléatoires', hint: 'Combien se tirent sur la table de son espèce' },
  trappings: { label: 'Possessions' },
  ops: { label: 'Opérations' },
});
export type VarianteDeProfil = z.output<typeof varianteDeProfilSchema>;
