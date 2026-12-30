/**
 * GABARIT DE CRÉATURE (MyEdO/game#6005) — les nœuds de `creatureTemplates.json` et du gabarit qu'une entité de scène
 * (`SceneEntity.combat.gabarits`) ou une bande (op `embuscadeDeRoute`) applique. Les emplacements de Compétence et de Talent sont ceux de l'avancement
 * (`avancement.ts`), les dotations celles d'une créature (`possessionDeCreatureSchema`), le retrait de Traits celui
 * de la note « swap » (`traitsRetiresSchema`). CRB 113 ; TT 03 l.365-487
 */
import { z } from 'zod';
import { avancement } from './avancement';
import { champsDeChoix } from './choixDeCreation';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { idDe, pick, ref, refOuSpec, refs, unionDeFormes, type PorteeLocale } from './ref';
import { possessionDeCreatureSchema, traitInstanceSchema } from './reference';
import { charKeySchema, sizeCategorySchema } from './valeurs/profil';
import { structureDuDomaine } from './interne/domaine';

/** Le seul def qui compose chaque nœud d'un gabarit : `creatureTemplates.json`, ou l'entité de Scène ou la bande qui l'applique. */
const DU_GABARIT = { raison: 'forme d’un gabarit de créature (CRB 113 ; TT 03 l.365-487), que seul son dataset, l’entité ou la bande qui l’applique compose', ticket: 6005 } as const;

/** Le bonus `plus` que reçoit chaque emplacement de Compétence de `emplacements`. CRB 113 l.19 ; TT 03 l.341 */
export const competencesDeGabaritSchema = listeSansCle(z.array(structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  plus: z.number().int().positive(),
  emplacements: listeSansCle(z.array(avancement('skill')).min(1)),
}), { plus: { label: 'bonus' }, emplacements: { label: 'Compétences' } }), { label: 'Compétences au même bonus' }), DU_GABARIT)));

/** Un emplacement de Talent d'un gabarit, à son rang (`times`). CRB 113 l.139 */
export const talentDeGabaritSchema = unionDeFormes([
  structureDuDomaine(refOuSpec('talent', { times: nommerNoeud(z.number().int().min(2).optional(), { nom: 'rang' }) }, 'specOuChoixFacultatifs'), DU_GABARIT),
  pick('talent'),
]);

/** Les sorts de seuls Domaines nommés, chacun à son nombre. TNP 07 l.19 ; TT 11 l.57 */
const sortsParDomaineSchema = listeSansCle(z.array(structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  domain: ref('domain'),
  count: z.number().int().positive(),
}), { domain: { label: 'Domaine' }, count: { label: 'sorts' } }), { label: 'sorts d’un Domaine' }), DU_GABARIT)).min(1));

/** Les quotas de sorts d'un gabarit : Magie mineure, sorts du Domaine et sorts d'Arcane communs, et sorts des seuls Domaines
 *  `parDomaine`. CRB 113 l.119 ; TT 03 l.465, l.483 ; TNP 07 l.19 ; TNP 08 l.19 */
export const sortsDeGabaritSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  mineure: z.number().int().positive(),
  domain: z.number().int().positive(),
  parDomaine: sortsParDomaineSchema.optional(),
}), {
  mineure: { label: 'Magie mineure' }, domain: { label: 'sorts du Domaine', hint: 'Sorts d’Arcane communs seuls quand le Talent ne nomme aucun Domaine' },
  parDomaine: { label: 'sorts par Domaine', hint: 'Les sorts de ce seul Domaine, pour le Talent qui le nomme' },
}), { label: 'quotas de sorts' }), DU_GABARIT);

/** Les créatures qu'un gabarit admet par ce qu'elles portent : l'un des Traits `traits`, imprimé ou facultatif, et une
 *  Taille d'au plus `tailleMax`. TNP 12 l.7 */
export const admissionDeGabaritSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  traits: refs('trait', { min: 1 }),
  tailleMax: sizeCategorySchema,
}), { traits: { label: 'Traits, l’un d’eux', texte: { regime: 'technique' } }, tailleMax: { label: 'Taille maximale' } }), { label: 'admission par le profil' }), DU_GABARIT);

/** Ce qu'un gabarit réduit de moitié, arrondi à l'inférieur : des Caractéristiques, l'Indice de Traits. TNP 12 l.7 ;
 *  TNP 14 l.5 */
export const moitieDeGabaritSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  characteristics: listeSansCle(z.array(charKeySchema)).optional(),
  traits: refs('trait', { min: 1 }).optional(),
}), { characteristics: { label: 'Caractéristiques' }, traits: { label: 'Indices de Traits', texte: { regime: 'technique' } } }), { label: 'réduit de moitié' }), DU_GABARIT);

/** Les dotations d'un gabarit, forme d'une créature. TT 03 l.341 */
export const dotationsDeGabaritSchema = listeSansCle(z.array(possessionDeCreatureSchema));

/** Les options du gabarit, que désigne celle qui en requiert une autre. */
export const OPTIONS_DU_GABARIT = { collection: 'options', catalogue: 'options du gabarit' } as const satisfies PorteeLocale;

/** Une option d'un gabarit, que l'auteur prend ou non : ses dotations, ses Compétences au bonus, ses Traits, ses Talents,
 *  ses sorts par Domaine en plus des quotas du gabarit (`parDomaine`), l'option du même gabarit qu'elle requiert (`requiert`), la monture qu'elle donne (`monture`) et les créatures de base qui la prennent (`pour`). TT 03 l.425, l.443,
 *  l.537-565 ; TT 11 l.57 ; TNP 06 l.17 ; TOS 17 l.107-119 ; MyEdO/game#6016 */
export const optionDeGabaritSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  dotations: dotationsDeGabaritSchema.optional(),
  skills: competencesDeGabaritSchema.optional(),
  talents: listeSansCle(z.array(talentDeGabaritSchema)).optional(),
  parDomaine: sortsParDomaineSchema.optional(),
  ajouteTraits: listeSansCle(z.array(traitInstanceSchema)).optional(),
  requiert: ref(OPTIONS_DU_GABARIT).optional(),
  monture: ref('creature').optional(),
  pour: refs('creature', { min: 1 }).optional(),
}), {
  id: { label: 'option', texte: { regime: 'technique' } },
  dotations: { label: 'Dotations' },
  skills: { label: 'Compétences' },
  talents: { label: 'Talents' },
  parDomaine: { label: 'sorts par Domaine', hint: 'En plus des sorts du gabarit' },
  ajouteTraits: { label: 'Traits' },
  requiert: { label: 'option requise', texte: { regime: 'technique' } },
  monture: { label: 'monture', texte: { regime: 'technique' } },
  pour: { label: 'créatures admises', texte: { regime: 'technique' } },
}), { label: 'option de gabarit' }), DU_GABARIT);

/** Ce que l'auteur désigne aux emplacements à choix d'un gabarit : les Compétences et Talents retenus, la branche de
 *  chaque dotation au choix par son adresse (`adresseDeCreation.dotation`), les options prises par leur `id`. */
export const choixDeGabaritSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skills: listeSansCle(z.array(refOuSpec('skill'))).optional(),
  talents: listeSansCle(z.array(refOuSpec('talent'))).optional(),
  dotations: champsDeChoix.trappingChoices,
  options: listeSansCle(z.array(z.string())).optional(),
}), { skills: { label: 'Compétences retenues' }, talents: { label: 'Talents retenus' }, dotations: { label: 'dotations retenues' }, options: { label: 'options prises', texte: { regime: 'technique' } } }), DU_GABARIT);
export type ChoixDeGabarit = z.output<typeof choixDeGabaritSchema>;

/** Un gabarit qu'une entité de scène ou une bande applique, et ses choix. */
export const gabaritAppliqueSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  id: idDe('gabaritDeCreature'),
  choix: choixDeGabaritSchema.optional(),
}), { id: { label: 'gabarit', texte: { regime: 'technique' } }, choix: { label: 'choix' } }), { label: 'gabarit de créature appliqué' }), DU_GABARIT);
export type GabaritApplique = z.output<typeof gabaritAppliqueSchema>;
