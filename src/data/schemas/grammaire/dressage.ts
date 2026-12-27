/**
 * LE DRESSAGE DES BÊTES : la voie qu'une Activité de Dressage ouvre aux bêtes d'un Groupe (`activities.json ›
 * voiesParGroupe`), l'harmonie qui apprend un Trait à une bête (`traits.json › harmonie`), et ce qui fait d'un Trait une
 * discipline de chasse (`traits.json › disciplineDeChasse`). ADE3 70 l.5, l.7 ; DSLF 126 l.45 ; #7465 ; #7466
 *
 * Structures du domaine (`structureDuDomaine`) : chacune n'a qu'un def.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refOuSpec } from './ref';
import { specialisationDeDressageSchema } from './reference';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { difficultySchema } from './valeurs/difficulte';
import { dureeEnJoursSchema } from './valeurs/durees';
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

/** La discipline de chasse d'un Trait : les Spécialisations de Dressage des bêtes qui l'apprennent, et la Difficulté de
 *  son apprentissage. DSLF 126 l.45 ; DSLF 127 l.33 */
export const disciplineDeChasseSchema = structureDuDomaine(nommerChamps(z.strictObject({
  specialisations: z.array(specialisationDeDressageSchema).min(1),
  difficulty: difficultySchema,
}), {
  specialisations: { label: 'spécialisations de Dressage' },
  difficulty: { label: 'difficulté de l’apprentissage' },
}), { raison: 'la discipline de chasse d’une bête : seul un Trait la compose', ticket: 7466 });
