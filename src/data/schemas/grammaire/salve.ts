import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';

/** Ce qu'une arme gagne et paie à tirer plusieurs fois dans la même Action. AA 10 l.260-264 ; Lustria 38 l.31 */
export const salveSchema = structureDuDomaine(nommerChamps(z.strictObject({
  parTirSuivant: z.number().max(0).optional(),
  degats: z.number().optional(),
}), {
  parTirSuivant: { label: 'Par tir suivant', hint: 'Pénalité cumulée au Test de chaque tir suivant du Round' },
  degats: { label: 'Dégâts', hint: 'S’ajoute aux Dégâts de l’arme tirée en Salve' },
}), { raison: 'le tir en Salve : seul le def des Qualités le compose', ticket: 7494 });
