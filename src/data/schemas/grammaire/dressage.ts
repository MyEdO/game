/**
 * LE DRESSAGE D'UN GROUPE DE BÊTES (#7465) : la voie qu'une Activité de Dressage ouvre aux bêtes d'un Groupe
 * (`activities.json › voiesParGroupe`), et l'harmonie qui apprend un Trait à une bête (`traits.json › harmonie`).
 * ADE3 70 l.5, l.7
 *
 * Structures du domaine (`structureDuDomaine`) : chacune n'a qu'un def.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refOuSpec } from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { difficultySchema, dureeEnJoursSchema } from './valeurs';
import { structureDuDomaine } from './interne/domaine';

/** La voie de plus que le Dressage ouvre aux bêtes d'un Groupe : la discipline qu'elle apprend, sa Compétence, le Talent
 *  qui y réussit d'office, et la Difficulté de tout Dressage d'une bête mature qui ne l'a pas apprise. ADE3 70 l.5 */
export const voieDeGroupeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE),
  discipline: ref('trait'),
  competence: refOuSpec('skill'),
  talent: ref('talent'),
  mature: difficultySchema,
}), {
  groupe: { label: 'groupe de bêtes' },
  discipline: { label: 'discipline apprise' },
  competence: { label: 'compétence' },
  talent: { label: 'talent qui réussit d’office' },
  mature: { label: 'difficulté pour une bête mature' },
}), { raison: 'la voie d’un groupe de bêtes : seules les Activités de Dressage la composent', ticket: 7465 });

/** Le temps qu'une bête du Groupe, qui a déjà appris `prerequis`, passe auprès de son propriétaire lanceur de Sorts pour
 *  apprendre le Trait. ADE3 70 l.7 */
export const harmonieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE),
  prerequis: ref('trait'),
  duree: dureeEnJoursSchema,
}), {
  groupe: { label: 'groupe de bêtes' },
  prerequis: { label: 'discipline déjà apprise' },
  duree: { label: 'durée ensemble' },
}), { raison: 'l’harmonie d’une bête et de son propriétaire : seul un Trait la compose', ticket: 7465 });
