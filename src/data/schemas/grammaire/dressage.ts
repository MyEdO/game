/**
 * LE DRESSAGE DES BÊTES : la voie qu'une Activité de Dressage ouvre aux bêtes d'un Groupe (Effet `dresserLaBete`,
 * `voiesParGroupe`), l'harmonie qui apprend un Trait à une bête (`traits.json › harmonie`), et ce qui fait d'un Trait une
 * discipline de chasse (`traits.json › disciplineDeChasse`). ADE3 70 l.5, l.7 ; DSLF 126 l.45 ; #7465 ; #7466
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refOuSpec } from './ref';
import { specialisationDeDressageSchema } from './reference';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { difficultySchema } from './valeurs/difficulte';
import { dureeEnJoursSchema } from './valeurs/durees';

/** La voie de plus que le Dressage ouvre aux bêtes d'un Groupe : la discipline qu'elle apprend, sa Compétence, le Talent
 *  qui y réussit d'office, et la Difficulté de tout Dressage d'une bête mature qui ne l'a pas apprise. ADE3 70 l.5 */
export const voieDeGroupeSchema = nommerChamps(z.strictObject({
  groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE),
  discipline: ref('trait'),
  skill: refOuSpec('skill'),
  talent: ref('talent'),
  mature: difficultySchema,
}), {
  groupe: { label: 'groupe de bêtes' },
  discipline: { label: 'discipline apprise' },
  skill: { label: 'compétence' },
  talent: { label: 'talent qui réussit d’office' },
  mature: { label: 'difficulté pour une bête mature' },
});

/** Le temps qu'une bête du Groupe, qui a déjà appris `prerequis`, passe auprès de son propriétaire lanceur de Sorts pour
 *  apprendre le Trait. ADE3 70 l.7 */
export const harmonieSchema = nommerChamps(z.strictObject({
  groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE),
  prerequis: ref('trait'),
  duration: dureeEnJoursSchema,
}), {
  groupe: { label: 'groupe de bêtes' },
  prerequis: { label: 'discipline déjà apprise' },
  duration: { label: 'durée ensemble' },
});

/** La discipline de chasse d'un Trait : les Spécialisations de Dressage des bêtes qui l'apprennent, et la Difficulté de
 *  son apprentissage. DSLF 126 l.45 ; DSLF 127 l.33 */
export const disciplineDeChasseSchema = nommerChamps(z.strictObject({
  specialisations: z.array(specialisationDeDressageSchema).min(1),
  difficulty: difficultySchema,
}), {
  specialisations: { label: 'spécialisations de Dressage' },
  difficulty: { label: 'difficulté de l’apprentissage' },
});
