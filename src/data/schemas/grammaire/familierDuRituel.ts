/**
 * LE FAMILIER QUE CRÉE UN RITUEL (#7465) : ses choix et leurs modificateurs du NI (`spells.json › ritual.familier`), dans
 * l'ordre où ils s'appliquent. VDM 12 l.139-175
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

const TICKET = 7465;

/** Le tarif d'un familier supplémentaire. VDM 12 l.155 */
const supplementaireSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ni: castingNumberModSchema,
  sacrifices: z.number().int().min(1),
}), {
  ni: { label: 'Seuil d’incantation' },
  sacrifices: { label: 'Nombre de sacrifices' },
}), { raison: 'le tarif d’un familier supplémentaire : seul le Rituel qui le crée le compose', ticket: TICKET });

/** Une ligne des Traits de familier. VDM 12 l.162-175 */
const traitOffertSchema = structureDuDomaine(nommerChamps(z.strictObject({
  trait: traitInstanceSchema,
  ni: castingNumberModSchema,
}), {
  trait: { label: 'Trait' },
  ni: { label: 'Seuil d’incantation' },
}), { raison: 'un Trait de familier et son prix en NI : seul le Rituel qui le crée le compose', ticket: TICKET });

export const familierDuRituelSchema = structureDuDomaine(nommerChamps(z.strictObject({
  /** VDM 82 l.23-30 */
  domaineDuChaos: ref('domain'),
  /** VDM 12 l.155 */
  supplementaire: supplementaireSchema,
  /** VDM 12 l.162-175 */
  traits: listeSansCle(z.array(traitOffertSchema)),
  /** VDM 12 l.143 */
  idee: castingNumberModSchema,
}), {
  domaineDuChaos: { label: 'Domaine d’un lanceur de Magie du Chaos', hint: 'Son Domaine de création, quand son seul Talent de lanceur est la Magie du Chaos' },
  supplementaire: { label: 'Familier supplémentaire', hint: 'Quand le lanceur a déjà un familier créé, vivant' },
  traits: { label: 'Traits offerts', hint: 'Deux lignes du même Trait s’excluent' },
  idee: { label: 'Réceptacle : une idée' },
}), { raison: 'les choix du familier créé : seul un Rituel les compose', ticket: TICKET });
