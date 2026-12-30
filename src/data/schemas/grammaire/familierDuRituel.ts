/**
 * CE QUE DÉCLARE UN RITUEL : son NI selon le lieu (`spells.json › ritual.niMods`), le familier qu'il crée (#7465), ses choix et
 * leurs modificateurs du NI (`ritual.familier`), dans l'ordre où ils s'appliquent. VDM 02 l.497-541
 *
 * Structures du domaine (`structureDuDomaine`) : chacune n'a qu'un def.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeSansCle } from './liste-sans-cle';
import { ref } from './ref';
import { traitInstanceSchema } from './reference';
import { castingNumberModSchema } from './valeurs/incantation';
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

/** Le tarif d'un familier supplémentaire. VDM 02 l.513 */
const supplementaireSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ni: castingNumberModSchema,
  sacrifices: z.number().int().min(1),
}), {
  ni: { label: 'Seuil d’incantation' },
  sacrifices: { label: 'Nombre de sacrifices' },
}), { raison: 'le tarif d’un familier supplémentaire : seul le Rituel qui le crée le compose', ticket: TICKET });

/** Une ligne des Traits de familier. VDM 02 l.520-533 */
const traitOffertSchema = structureDuDomaine(nommerChamps(z.strictObject({
  trait: traitInstanceSchema,
  ni: castingNumberModSchema,
}), {
  trait: { label: 'Trait' },
  ni: { label: 'Seuil d’incantation' },
}), { raison: 'un Trait de familier et son prix en NI : seul le Rituel qui le crée le compose', ticket: TICKET });

export const familierDuRituelSchema = structureDuDomaine(nommerChamps(z.strictObject({
  /** VDM 13 l.203-210 */
  domaineDuChaos: ref('domain'),
  /** VDM 02 l.513 */
  supplementaire: supplementaireSchema,
  /** VDM 02 l.520-533 */
  traits: listeSansCle(z.array(traitOffertSchema)),
  /** VDM 02 l.501 */
  idee: castingNumberModSchema,
}), {
  domaineDuChaos: { label: 'Domaine d’un lanceur de Magie du Chaos', hint: 'Son Domaine de création, quand son seul Talent de lanceur est la Magie du Chaos' },
  supplementaire: { label: 'Familier supplémentaire', hint: 'Quand le lanceur a déjà un familier créé, vivant' },
  traits: { label: 'Traits offerts', hint: 'Deux lignes du même Trait s’excluent' },
  idee: { label: 'Réceptacle : une idée' },
}), { raison: 'les choix du familier créé : seul un Rituel les compose', ticket: TICKET });
