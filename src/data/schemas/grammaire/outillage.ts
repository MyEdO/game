/**
 * L'OUTILLAGE D'UN MÉTIER (MyEdO/game#738) : ce qu'une Possession (`trappings.json`) est à la fabrication d'un ouvrage.
 * LDB 23 l.76 ; LDB 69 l.5-30 ; CRB 093 l.5-34
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { specDe } from './ref';
import { enumNomme } from './valeurs/enums';

/** Des Spécialisations de Métier. LDB 23 l.76 */
export const metiersSchema = z.array(specDe('skill', 'metier')).min(1);

/** Des outils ou un atelier, pour les Spécialisations `metiers` de Métier, toutes sans `metiers`. */
export const outillageSchema = nommerChamps(z.strictObject({
  role: enumNomme({ outils: 'Outils', atelier: 'Atelier' }),
  metiers: metiersSchema.optional(),
}), {
  role: { label: 'Rôle' },
  metiers: { label: 'Métiers', hint: 'Les Métiers que sert l’objet ; vide : tous' },
});
