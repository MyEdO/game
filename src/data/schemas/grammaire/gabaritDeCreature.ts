/**
 * GABARIT DE CRÉATURE (MyEdO/game#6005) — les nœuds de `creatureTemplates.json` et du gabarit qu'une entité de scène
 * applique (`SceneEntity.combat.gabarits`). Les emplacements de Compétence et de Talent sont ceux de l'avancement
 * (`avancement.ts`), les dotations celles d'un Niveau de Carrière (`trappingRefSchema`), le retrait de Traits celui
 * de la note « swap » (`traitsRetiresSchema`). CRB 113 ; TT 03 l.365-487
 */
import { z } from 'zod';
import { avancement } from './avancement';
import { champsDeChoix } from './choixDeCreation';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { idDe, pick, ref, refOuSpec, refs, unionDeFormes } from './ref';
import { trappingRefSchema } from './reference';
import { structureDuDomaine } from './interne/domaine';

/** Le seul def qui compose chaque nœud d'un gabarit : `creatureTemplates.json`, ou l'entité de Scène qui l'applique. */
const DU_GABARIT = { raison: 'forme d’un gabarit de créature (CRB 113 ; TT 03 l.365-487), que seul son dataset ou l’entité qui l’applique compose', ticket: 6005 } as const;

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

/** Les quotas de sorts d'un gabarit : Magie mineure, et Domaine. CRB 113 l.119 ; TT 03 l.465, l.483 */
export const sortsDeGabaritSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  mineure: z.number().int().positive(),
  domaine: z.number().int().positive(),
}), { mineure: { label: 'Magie mineure' }, domaine: { label: 'sorts du Domaine' } }), { label: 'quotas de sorts' }), DU_GABARIT);

/** Les dotations d'un gabarit, forme d'un Niveau de Carrière. TT 03 l.341 */
export const dotationsDeGabaritSchema = listeSansCle(z.array(trappingRefSchema));

/** Une option d'un gabarit, que l'auteur prend ou non : ses dotations, ses Compétences au bonus, ses Talents (TOS 17 l.107-119), l'option du même
 *  gabarit qu'elle requiert (`requiert`, par son `id`), la monture qu'elle donne (`monture`) et les créatures de base
 *  qui la prennent (`pour`). TT 03 l.425, l.443, l.537-565 ; MyEdO/game#6016 */
export const optionDeGabaritSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  dotations: dotationsDeGabaritSchema.optional(),
  competences: competencesDeGabaritSchema.optional(),
  talents: listeSansCle(z.array(talentDeGabaritSchema)).optional(),
  requiert: z.string().optional(),
  monture: ref('creature').optional(),
  pour: refs('creature', { min: 1 }).optional(),
}), {
  id: { label: 'option', texte: { regime: 'technique' } },
  dotations: { label: 'Dotations' },
  competences: { label: 'Compétences' },
  talents: { label: 'Talents' },
  requiert: { label: 'option requise', texte: { regime: 'technique' } },
  monture: { label: 'monture', texte: { regime: 'technique' } },
  pour: { label: 'créatures admises', texte: { regime: 'technique' } },
}), { label: 'option de gabarit' }), DU_GABARIT);

/** Ce que l'auteur désigne aux emplacements à choix d'un gabarit : les Compétences et Talents retenus, la branche de
 *  chaque dotation au choix par son adresse (`adresseDeCreation.dotation`), les options prises par leur `id`. */
export const choixDeGabaritSchema = structureDuDomaine(nommerChamps(z.strictObject({
  competences: listeSansCle(z.array(refOuSpec('skill'))).optional(),
  talents: listeSansCle(z.array(refOuSpec('talent'))).optional(),
  dotations: champsDeChoix.trappingChoices,
  options: listeSansCle(z.array(z.string())).optional(),
}), { competences: { label: 'Compétences retenues' }, talents: { label: 'Talents retenus' }, dotations: { label: 'dotations retenues' }, options: { label: 'options prises', texte: { regime: 'technique' } } }), DU_GABARIT);
export type ChoixDeGabarit = z.output<typeof choixDeGabaritSchema>;

/** Un gabarit qu'une entité de scène applique, et ses choix. */
export const gabaritAppliqueSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  id: idDe('gabaritDeCreature'),
  choix: choixDeGabaritSchema.optional(),
}), { id: { label: 'gabarit', texte: { regime: 'technique' } }, choix: { label: 'choix' } }), { label: 'gabarit de créature appliqué' }), DU_GABARIT);
export type GabaritApplique = z.output<typeof gabaritAppliqueSchema>;
