/**
 * CE QUE DÉCLARE UN RITUEL : son NI selon le lieu (`spells.json › ritual.niMods`), ses Tests d'avant (`ritual.prealables`, `ritual.recherches`), ce qu'il crée au choix
 * (`ritual.sortes`), les Traits qu'il lui offre (`ritual.traits`), le familier (`ritual.familier`, #7465), et leurs modificateurs du NI. VDM 02 l.428-541
 *
 * Structures du domaine (`structureDuDomaine`) : chacune n'a qu'un def.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { traitInstanceSchema } from './reference';
import { castingNumberModSchema } from './valeurs/incantation';
import { cibleEtendueSchema } from './valeurs/plages';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { objetsDuPrixSchema } from './mecanique/valeursDOp';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';

const TICKET = 7465;

/** Un modificateur du NI d'un Rituel, là où sa Condition, de la grammaire `condition`, tient. VDM 02 l.541, l.738 */
export const niSousConditionSchema = <C extends z.ZodType>(condition: C) => structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
  when: condition,
  modificateur: castingNumberModSchema,
}), {
  when: { label: 'Condition' },
  modificateur: { label: 'Seuil d’incantation' },
}), 'niSousConditionSchema', 'niMods'), { raison: 'le NI d’un Rituel selon le lieu où il s’accomplit : seul un Rituel le compose', ticket: 6925 });

/** Un Test que son lanceur réussit avant le premier tour d'un Rituel, étendu sous `drCible`. VDM 02 l.571, l.594 */
export const prealableDuRituelSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  drCible: cibleEtendueSchema.shape.drCible.optional(),
}), 'skill', 'difficulty'), {
  test: { label: 'Test' },
  drCible: { label: 'DR à atteindre', hint: 'Vide : un Test simple' },
}), { raison: 'le Test exigé avant un Rituel : seul un Rituel le compose', ticket: 6925 });

/** Les recherches d'avant un Rituel : un Test par essai de `minutes`, dont les DR, `drMax` au plus, s'ajoutent à ceux du Rituel. VDM 02 l.636 */
export const recherchesDuRituelSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  drMax: z.number().int().positive(),
  minutes: z.number().int().positive(),
}), 'skill', 'difficulty'), {
  test: { label: 'Test' },
  drMax: { label: 'DR ajoutés au plus' },
  minutes: { label: 'Durée d’un essai, en minutes' },
}), { raison: 'les recherches qui aident un Rituel : seul un Rituel les compose', ticket: 6925 });

/** Une sorte de créature qu'un Rituel appelle au choix de son lanceur : ce qu'elle déclare, durée de la grammaire `duree` et effets de la
 *  grammaire `effets` compris, remplace ce que le Rituel déclare. VDM 02 l.446-464 */
export const sorteDuRituelSchema = <D extends z.ZodType, E extends z.ZodType>(duree: D, effets: E) => structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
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
}), 'sorteDuRituelSchema', 'sortes'), { raison: 'une sorte de créature au choix d’un Rituel : seul un Rituel la compose', ticket: 6925 });

/** Le tarif d'un familier supplémentaire. VDM 02 l.513 */
const supplementaireSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ni: castingNumberModSchema,
  sacrifices: z.number().int().min(1),
}), {
  ni: { label: 'Seuil d’incantation' },
  sacrifices: { label: 'Nombre de sacrifices' },
}), { raison: 'le tarif d’un familier supplémentaire : seul le Rituel qui le crée le compose', ticket: TICKET });

/** Un Trait que le joueur peut donner à la créature d'un Rituel, et son prix. VDM 02 l.472-493, l.520-533 */
export const traitOffertSchema = structureDuDomaine(nommerChamps(z.strictObject({
  trait: traitInstanceSchema,
  ni: castingNumberModSchema,
}), {
  trait: { label: 'Trait' },
  ni: { label: 'Seuil d’incantation' },
}), { raison: 'un Trait au choix et son prix en NI : seul le Rituel qui crée la créature le compose', ticket: TICKET });

export const familierDuRituelSchema = structureDuDomaine(nommerChamps(z.strictObject({
  /** VDM 13 l.203-210 */
  domaineDuChaos: ref('domain'),
  /** VDM 02 l.513 */
  supplementaire: supplementaireSchema,
  /** VDM 02 l.501 */
  idee: castingNumberModSchema,
}), {
  domaineDuChaos: { label: 'Domaine d’un lanceur de Magie du Chaos', hint: 'Son Domaine de création, quand son seul Talent de lanceur est la Magie du Chaos' },
  supplementaire: { label: 'Familier supplémentaire', hint: 'Quand le lanceur a déjà un familier créé, vivant' },
  idee: { label: 'Réceptacle : une idée' },
}), { raison: 'les choix du familier créé : seul un Rituel les compose', ticket: TICKET });
