/** LSS 42 l.52-73 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { listeSansCle } from './liste-sans-cle';
import { executeesDe } from './mecanique/opsRecursives';
import { nommerChamps } from './meta';
import { charKeySchema } from './valeurs/profil';
import { drunkennessOutcomeSchema } from './valeurs/enums';

/** Ce qu'une Qualité de boisson change au verre bu : au Test de Résistance à l'alcool, réussi ou raté, et à l'ivresse qui
 *  le suit. LSS 42 l.52-73 */
export const particulariteDeBoissonSchema = structureDuDomaine(nommerChamps(z.strictObject({
  reussite: executeesDe().optional(),
  echec: executeesDe().optional(),
  epargne: z.array(charKeySchema).min(1).optional(),
  issuesIgnorees: listeSansCle(z.array(drunkennessOutcomeSchema).min(1)).optional(),
  auDessoulage: z.number().int().optional(),
  malusDoubles: z.literal(true).optional(),
  demiEndurance: z.literal(true).optional(),
  gueuleDeBoisEnJours: z.literal(true).optional(),
}), {
  reussite: { label: 'au Test d’alcool réussi' },
  echec: { label: 'au Test d’alcool raté' },
  epargne: { label: 'Caractéristiques épargnées', hint: 'Un Test d’alcool raté ne leur retire rien' },
  issuesIgnorees: { label: 'issues du Tableau d’Ivresse ignorées' },
  auDessoulage: { label: 'aux Tests du dessoûlage et de la gueule de bois' },
  malusDoubles: { label: 'malus de Caractéristique doublés' },
  demiEndurance: { label: 'moitié du Bonus d’Endurance', hint: 'Au compte des Tests ratés qui rendent Ivre' },
  gueuleDeBoisEnJours: { label: 'gueule de bois en jours' },
}), { raison: 'ce qu’une Qualité change à la boisson qui l’a : seul `qualities` la compose', ticket: 7490 });

export type ParticulariteDeBoisson = z.output<typeof particulariteDeBoissonSchema>;
