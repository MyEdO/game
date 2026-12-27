import { nommerChamps } from '../meta';
import { z } from 'zod';
import { structureDuDomaine } from '../interne/domaine';
import { ref } from '../ref';
import { enumNomme } from './enums';

/** Les rôles d'un camp dans une poursuite. LDB 15 l.90 ; CRB 032 l.81 */
export const roleDansLaPoursuiteSchema = enumNomme({ fleeing: 'Poursuivi', pursuing: 'Poursuivant' });
export type RoleDansLaPoursuite = z.infer<typeof roleDansLaPoursuiteSchema>;

/** Ce qu'un Talent apporte dans une poursuite : un DR à chacun de ses Tests, un Mouvement de plus à qui court ou à la
 *  bête qui le porte, au rôle, à la Compétence de Mouvement ou au terrain de la spécialisation que l'apport nomme.
 *  AA 13 l.68 ; CRB 021 l.161, l.278, l.510, l.538, l.628, l.656 */
export const apportDePoursuiteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  role: roleDansLaPoursuiteSchema.optional(),
  mouvementPar: ref('skill').optional(),
  surSonTerrain: z.literal(true).optional(),
  dr: z.number().int().positive().optional(),
  mouvement: z.number().int().positive().optional(),
}).superRefine((a, ctx) => {
  if (a.dr === undefined && a.mouvement === undefined) ctx.addIssue({ code: 'custom', path: ['dr'], message: 'Un apport de poursuite donne un DR ou un Mouvement.' });
}), {
  role: { label: 'Rôle', hint: 'Absent : les deux' },
  mouvementPar: { label: 'Compétence de Mouvement', hint: 'La Compétence dont le porteur court la poursuite ; absente : toute' },
  surSonTerrain: { label: 'Sur son terrain', hint: 'Seulement dans un des milieux de sa spécialisation' },
  dr: { label: 'DR' },
  mouvement: { label: 'Mouvement' },
}), { raison: 'l’apport d’un Talent à une poursuite, sous ses conditions propres', ticket: 7389 });

/** Un Test au choix d'un Obstacle, offert à son rôle ou à qui court par sa Compétence de Mouvement, avec Avantage pour
 *  qui porte son objet. CRB 032 l.108-114, l.128-141 */
const voieDObstacleSchema = nommerChamps(z.strictObject({
  skill: ref('skill'),
  role: roleDansLaPoursuiteSchema.optional(),
  mouvementPar: ref('skill').optional(),
  objet: ref('trapping').optional(),
}), {
  skill: { label: 'Compétence' },
  role: { label: 'Rôle', hint: 'Absent : les deux' },
  mouvementPar: { label: 'Compétence de Mouvement', hint: 'La Compétence dont le personnage court la poursuite ; absente : toute' },
  objet: { label: 'Objet', hint: 'L’objet porté qui donne l’Avantage' },
});

/** L'Obstacle d'une rangée : les Tests au choix qui le franchissent. CRB 032 l.108-114, l.128-141 */
export const obstacleDePoursuiteSchema = nommerChamps(z.strictObject({
  voies: z.array(voieDObstacleSchema).min(1),
}), { voies: { label: 'Tests au choix' } });
