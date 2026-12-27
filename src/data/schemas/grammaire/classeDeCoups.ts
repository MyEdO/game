/** Une classe de coups d'arme : les armes d'une Qualité, d'une forme ou d'un Groupe. EERC 030 l.17 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { refs } from './ref';
import { RACINE_D_APPARENCE } from './sousListes';
import { structureDuDomaine } from './interne/domaine';

export const classeDeCoupsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  qualities: refs('quality', { min: 1 }).optional(),
  formes: refs('apparence', { min: 1, sousListe: RACINE_D_APPARENCE }).optional(),
  groupes: refs('weaponGroup', { min: 1 }).optional(),
}).refine((c) => !!(c.qualities || c.formes || c.groupes), { message: 'Une classe de coups nomme au moins une Qualité, une forme ou un Groupe d’armes.' }), {
  qualities: { label: 'Qualités', hint: 'Une arme qui porte l’une d’elles en est' },
  formes: { label: 'Formes', hint: 'Une arme de l’une de ces formes en est' },
  groupes: { label: 'Groupes d’armes', hint: 'Une arme de l’un de ces Groupes en est' },
}), {
  raison: 'les coups d’arme que couvre un Type de Dégâts, que seul le registre des Types compose', ticket: 7422,
});
