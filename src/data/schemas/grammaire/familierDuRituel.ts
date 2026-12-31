/**
 * CE QUE DÉCLARE UN RITUEL : son NI selon le lieu (`spells.json › ritual.niMods`), ses Tests d'avant (`ritual.prealables`, `ritual.recherches`), ce qu'il crée au choix
 * (`ritual.sortes`), les Traits qu'il lui offre (`ritual.traits`), le familier (`ritual.familier`, #7465), et leurs modificateurs du NI. VDM 12 l.70-181
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { traitInstanceSchema } from './reference';
import { castingNumberModSchema } from './valeurs/incantation';
import { cibleEtendueSchema } from './valeurs/plages';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { objetsDuPrixSchema } from './mecanique/valeursDOp';
import { marquerProduit } from './interne/produits';

/** Un modificateur du NI d'un Rituel, là où sa Condition, de la grammaire `condition`, tient. VDM 12 l.181, l.370 */
export const niSousConditionSchema = <C extends z.ZodType>(condition: C) => marquerProduit(nommerChamps(z.strictObject({
  when: condition,
  modificateur: castingNumberModSchema,
}), {
  when: { label: 'Condition' },
  modificateur: { label: 'Seuil d’incantation' },
}), 'niSousConditionSchema', 'niMods');

/** Un Test que son lanceur réussit avant le premier tour d'un Rituel, étendu sous `drCible`. VDM 12 l.211, l.234 */
export const prealableDuRituelSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  drCible: cibleEtendueSchema.shape.drCible.optional(),
}), 'skill', 'difficulty'), {
  test: { label: 'Test' },
  drCible: { label: 'DR à atteindre', hint: 'Vide : un Test simple' },
});

/** Les recherches d'avant un Rituel : un Test par essai de `minutes`, dont les DR, `drMax` au plus, s'ajoutent à ceux du Rituel. VDM 12 l.276 */
export const recherchesDuRituelSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  drMax: z.number().int().positive(),
  minutes: z.number().int().positive(),
}), 'skill', 'difficulty'), {
  test: { label: 'Test' },
  drMax: { label: 'DR ajoutés au plus' },
  minutes: { label: 'Durée d’un essai, en minutes' },
});

/** Une sorte de créature qu'un Rituel appelle au choix de son lanceur : ce qu'elle déclare, durée de la grammaire `duree` et effets de la
 *  grammaire `effets` compris, remplace ce que le Rituel déclare. VDM 12 l.86-103 */
export const sorteDuRituelSchema = <D extends z.ZodType, E extends z.ZodType>(duree: D, effets: E) => marquerProduit(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().regex(/\S/, 'libellé vide.'),
  ni: castingNumberModSchema.optional(),
  composants: objetsDuPrixSchema.optional(),
  duration: duree.optional(),
  effects: effets.optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  ni: { label: 'Seuil d’incantation', hint: 'Appliqué après les Traits choisis' },
  composants: { label: 'Composants consommés' },
  duration: { label: 'Durée' },
  effects: { label: 'Effets' },
}), 'sorteDuRituelSchema', 'sortes');

/** Le tarif d'un familier supplémentaire. VDM 12 l.153 */
const supplementaireSchema = nommerChamps(z.strictObject({
  ni: castingNumberModSchema,
  sacrifices: z.number().int().min(1),
}), {
  ni: { label: 'Seuil d’incantation' },
  sacrifices: { label: 'Nombre de sacrifices' },
});

/** Un Trait que le joueur peut donner à la créature d'un Rituel, et son prix. VDM 12 l.112-133, l.160-173 */
export const traitOffertSchema = nommerChamps(z.strictObject({
  trait: traitInstanceSchema,
  ni: castingNumberModSchema,
}), {
  trait: { label: 'Trait' },
  ni: { label: 'Seuil d’incantation' },
});

/** Les choix du familier créé. */
export const familierDuRituelSchema = nommerChamps(z.strictObject({
  /** VDM 82 l.23-30 */
  domaineDuChaos: ref('domain'),
  /** VDM 12 l.153 */
  supplementaire: supplementaireSchema,
  /** VDM 12 l.141 */
  idee: castingNumberModSchema,
}), {
  domaineDuChaos: { label: 'Domaine d’un lanceur de Magie du Chaos', hint: 'Son Domaine de création, quand son seul Talent de lanceur est la Magie du Chaos' },
  supplementaire: { label: 'Familier supplémentaire', hint: 'Quand le lanceur a déjà un familier créé, vivant' },
  idee: { label: 'Réceptacle : une idée' },
});
