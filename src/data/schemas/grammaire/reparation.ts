/** La réparation d'une armure par un héros, que porte un Groupe d'armure (`weaponGroups.json`). LDB 63 l.66 ; ADE3 24 l.11-24 */
import { z } from 'zod';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { refOuSpec } from './ref';

/** Ce que demande à un héros la réparation d'une armure du Groupe : son Métier, le DR de travail par PA, et l'accès aux
 *  outils et à l'atelier (`champsDAcces`). LDB 63 l.66 ; ADE3 24 l.11-24 */
export const reparationDArmureSchema = structureDuDomaine(nommerChamps(z.strictObject({
  metier: refOuSpec('skill'),
  drParPA: z.number().int().min(1),
  ...champsDAcces,
}).superRefine((r, ctx) => refuserLAccesMuet(r, ctx, 'une réparation')), {
  metier: { label: 'Métier' },
  drParPA: { label: 'DR de travail par PA' },
  ...META_DE_L_ACCES,
}), { raison: 'la réparation d’une armure par un héros : seul le def des Groupes d’armes et d’armures la compose', ticket: 7468 });
