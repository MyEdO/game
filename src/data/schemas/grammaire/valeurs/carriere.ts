import { nommerChamps } from '../meta';
import { z } from 'zod';
import { structureDuDomaine } from '../interne/domaine';
import { ref, refOuSpec, refs } from '../ref';
import { enumNomme } from './enums';

/** Le modificateur d'une attaque de mêlée du porteur contre une cible à l'État `etat`, qu'il attaque d'en dessous.
 *  DPG 21 l.195 */
export const surprendreDEnDessousSchema = structureDuDomaine(nommerChamps(z.strictObject({
  etat: ref('etat'),
  mod: z.number().int(),
}), { etat: { label: 'État de la cible' }, mod: { label: 'modificateur' } }),
{ raison: 'le bonus d’une attaque d’en dessous : seules les capacités de combat le composent', ticket: 7493 });

/** Ce que laisse une réussite d'au plus `drMax` DR à un Test d'Exposition. CRB 043 l.26, l.33, l.40 */
const palierDeReussiteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  drMax: z.number().int().min(0),
  points: z.number().int().min(1),
}), { drMax: { label: 'DR au plus' }, points: { label: 'Points' } }),
{ raison: 'le palier d’un Test d’Exposition : seules les Influences corruptrices le composent', ticket: 7376 });

/** Points gagnés à l'issue d'un Test d'Exposition d'une influence : ceux de l'échec, et ceux que laisse une réussite, au
 *  premier palier qui la couvre ; au-delà, aucun. LDB 19 l.35, l.48, l.58 ; CRB 043 l.26, l.33, l.40 */
const gainDInfluenceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  echec: z.number().int().min(0),
  reussite: z.array(palierDeReussiteSchema),
}).superRefine((g, ctx) => {
  if (g.reussite.some((p, i) => i > 0 && p.drMax <= g.reussite[i - 1].drMax)) ctx.addIssue({ code: 'custom', path: ['reussite'], message: 'Les paliers de réussite vont par DR croissant.' });
}), { echec: { label: 'À l’échec' }, reussite: { label: 'À la réussite' } }),
{ raison: 'les Points de Corruption d’une influence : seule la règle des Influences corruptrices les compose', ticket: 7376 });

/** Les Points de Corruption gagnés, par influence. LDB 19 l.35, l.48, l.58 ; CRB 043 l.26, l.33, l.40 */
export const gainsDeCorruptionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  mineure: gainDInfluenceSchema, moderee: gainDInfluenceSchema, majeure: gainDInfluenceSchema,
}), { mineure: { label: 'Mineure' }, moderee: { label: 'Modérée' }, majeure: { label: 'Majeure' } }),
{ raison: 'les Points de Corruption par influence : seule la règle des Influences corruptrices les compose', ticket: 7376 });

/** Quand se prend l'usage de séance qui décide l'issue d'un Test (op `issueDeSeance`). LDB 10 l.1016-1020 ; CRB 021 l.514 */
export const momentDeLUsageSchema = enumNomme({ avantLeJet: 'Avant le jet', toutMoment: 'Avant ou après le jet' });

/** Ce que devient, à une issue de son Test, le gain que le porteur tire de sa Carrière : multiplié par `facteur`, puis accru
 *  de `couronnes`. CRB 021 l.169, l.238, l.736 */
const gainDeCarriereAjusteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  facteur: z.number().int().min(0).optional(),
  couronnes: z.number().int().min(1).optional(),
}), { facteur: { label: 'Multiplié par', hint: 'Zéro : aucun gain' }, couronnes: { label: 'Couronnes en plus' } }),
{ raison: 'l’ajustement d’un gain de Carrière : seuls les revenus d’un Talent le composent', ticket: 7376 });

/** Ce qu'un Talent fait des gains de la Carrière de son porteur : `par`, les Compétences qu'il peut tester au lieu de sa
 *  Compétence de gain, et l'ajustement ne vaut alors qu'à ce Test ; `parcoursAvec`, seulement dans une Carrière dont le
 *  parcours donne ce Talent. CRB 021 l.169, l.236-238, l.576, l.736 */
export const revenusDuTalentSchema = structureDuDomaine(nommerChamps(z.strictObject({
  par: refs('skill', { min: 1 }).optional(),
  parcoursAvec: ref('talent').optional(),
  reussite: gainDeCarriereAjusteSchema.optional(),
  echec: gainDeCarriereAjusteSchema.optional(),
}), {
  par: { label: 'Au lieu de la Compétence de gain', hint: 'Au choix du porteur ; l’ajustement ne vaut qu’à ce Test' },
  parcoursAvec: { label: 'Dans une Carrière au parcours de', hint: 'Absent : dans toute Carrière' },
  reussite: { label: 'À la réussite' },
  echec: { label: 'À l’échec' },
}), { raison: 'les gains de Carrière d’un Talent : seules les capacités de combat le composent', ticket: 7376 });

/** Le prix en PX de toute Augmentation des Compétences que vise `skill`, ou de toutes les autres spécialisations sous
 *  `sauf`. CRB 021 l.382 */
export const augmentationsAPrixFixeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skill: refOuSpec('skill'),
  sauf: z.literal(true).optional(),
  px: z.number().int().min(1),
}), { skill: { label: 'Compétence' }, sauf: { label: 'Exclure la spécialisation' }, px: { label: 'PX par Augmentation' } }),
{ raison: 'le prix fixe d’une Augmentation : seules les capacités de combat le composent', ticket: 7376 });

/** Ce qu'un Talent change à l'entrée de son porteur dans une Carrière : celles qui comptent de la Classe de la sienne, le
 *  Talent que doit donner le parcours d'une Carrière neuve, et les Talents dont il lève cette exigence.
 *  CRB 021 l.171, l.374, l.440 */
export const entreeEnCarriereSchema = structureDuDomaine(nommerChamps(z.strictObject({
  memeClasse: refs('career', { min: 1 }).optional(),
  parcoursAvec: ref('talent').optional(),
  leve: refs('talent', { min: 1 }).optional(),
}), {
  memeClasse: { label: 'Carrières de sa Classe', hint: 'Comptées de la même Classe que la Carrière du porteur' },
  parcoursAvec: { label: 'Parcours exigé avec', hint: 'Une Carrière neuve dont aucun niveau ne donne ce Talent est fermée' },
  leve: { label: 'Lève l’exigence de', hint: 'Les Talents dont le parcours exigé ne vaut plus' },
}), { raison: 'l’entrée en Carrière du porteur d’un Talent : seules les capacités de combat la composent', ticket: 7376 });
