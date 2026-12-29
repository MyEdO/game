/**
 * LE FAMILIER QUE CRÉE UN RITUEL (#7465) : ses choix et leurs modificateurs du NI (`spells.json › ritual.familier`), dans
 * l'ordre où ils s'appliquent. VDM 12 l.137-173
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeSansCle } from './liste-sans-cle';
import { ref } from './ref';
import { traitInstanceSchema } from './reference';
import { castingNumberModSchema } from './valeurs/incantation';

/** Le tarif d'un familier supplémentaire. VDM 12 l.153 */
const supplementaireSchema = nommerChamps(z.strictObject({
  ni: castingNumberModSchema,
  sacrifices: z.number().int().min(1),
}), {
  ni: { label: 'Seuil d’incantation' },
  sacrifices: { label: 'Nombre de sacrifices' },
});

/** Une ligne des Traits de familier. VDM 12 l.160-173 */
const traitOffertSchema = nommerChamps(z.strictObject({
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
  /** VDM 12 l.160-173 */
  traits: listeSansCle(z.array(traitOffertSchema)),
  /** VDM 12 l.141 */
  idee: castingNumberModSchema,
}), {
  domaineDuChaos: { label: 'Domaine d’un lanceur de Magie du Chaos', hint: 'Son Domaine de création, quand son seul Talent de lanceur est la Magie du Chaos' },
  supplementaire: { label: 'Familier supplémentaire', hint: 'Quand le lanceur a déjà un familier créé, vivant' },
  traits: { label: 'Traits offerts', hint: 'Deux lignes du même Trait s’excluent' },
  idee: { label: 'Réceptacle : une idée' },
});
