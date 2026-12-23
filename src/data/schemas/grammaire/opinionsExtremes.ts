import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { refs } from './ref';

/** L'interlocuteur aux « Opinions extrêmes » : la ligne de Statut s'inverse pour les Compétences `inverse`, et prend ou perd
 *  `avis` selon son avis pour les autres. LDB 08 l.46, l.59 */
export const opinionsExtremesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  inverse: refs('skill', { min: 1 }),
  avis: z.number().int().positive(),
}), {
  inverse: { label: 'Compétences inversées', hint: 'Les Compétences dont la ligne de Statut change de signe' },
  avis: { label: 'Poids de l’avis', hint: 'Ajouté sur un avis favorable, retiré sur un avis hostile, pour les autres Compétences' },
}), { raison: 'la règle du Statut (`regles.json#[statut]`) est la seule que l’avis de l’interlocuteur renverse', ticket: 7488 });
