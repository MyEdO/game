/** Comment un acte se range d'avance dans la barre : son `ordre` parmi les autres, le plus bas d'abord ; `arme` : ce que son porteur a en main,
 *  de mêlée, à distance ou à recharger ; `competences` : l'une d'elles, qu'il a augmentée ou qu'un Talent ajoute à sa carrière. Absent : à tous
 *  ceux que l'acte concerne. MyEdO/game#7778 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { refs } from './ref';
import { enumNomme } from './valeurs/enums';

export const rangeDAvanceSchema = nommerChamps(z.strictObject({
  ordre: z.number().int().min(1), arme: enumNomme({ melee: 'De mêlée', distance: 'À distance', recharge: 'À recharger' }).optional(), competences: refs('skill', { min: 1 }).optional(),
}), {
  ordre: { label: 'ordre', hint: 'Le plus bas prend la première place libre' },
  arme: { label: 'arme en main' },
  competences: { label: 'une de ces Compétences' },
});
