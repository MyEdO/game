/**
 * L'ÉTAT QU'UN ACTE GAGNÉ LAISSE INFLIGER, un au choix (#7952, `actions.json › etatsAuChoix[]`). AA 11 l.35
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { structureDuDomaine } from './interne/domaine';

export const etatAuChoixSchema = structureDuDomaine(nommerChamps(z.strictObject({
  etat: ref('etat'),
  objets: refs('trapping', { min: 1 }).optional(),
}), {
  etat: { label: 'État infligé' },
  objets: { label: 'Objets qui le permettent', hint: 'Il en faut un, porté ; aucun nommé, l’État s’offre toujours' },
}), { raison: 'l’État d’un coup payé à la réserve d’Avantage : seule une action le compose', ticket: 7952 });
