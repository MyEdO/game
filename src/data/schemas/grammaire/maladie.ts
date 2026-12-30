/**
 * La Durée d'une maladie, délai (`delaiDeMaladieSchema`) ou « jusqu'au traitement » ; ses phases ; l'épreuve qu'elle tire au
 * dé ; l'incision d'un symptôme. LDB 20 l.13 ; MSR 08 l.74 ; Lustria 79 l.17-19, l.111-126 ; CRB 039 l.153.
 *
 * Structures du domaine (`structureDuDomaine`) : le document des maladies compose les siennes, la météo son poids sur les
 * Tests de contraction (`modDeContractionSchema`).
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { delaiDeMaladieSchema } from './valeurs/des';
import { ecartsDuDeDeLaTable, plageEntiereSchema, critTableSchema } from './valeurs/plages';
import { enumNomme, organeSchema, symptomSeveritySchema } from './valeurs/enums';
import { difficultySchema } from './valeurs/difficulte';
import { tableTiree } from './document';
import { idDe, ref, refs } from './ref';
import { executeesDe } from './mecanique/opsRecursives';
import { hasConditionSchema } from './mecanique/conditions';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { estOpDuCycleCertain, estTirageDuCycle } from '../../../engine/opsDuCycleCertain';
import { structureDuDomaine } from './interne/domaine';

/** Durée d'une maladie : un délai, ou jusqu'à son traitement. MSR 08 l.74 ; LDB 20 l.13 */
export const dureeDeMaladieSchema = z.union([
  delaiDeMaladieSchema,
  nommerNoeud(enumNomme({ jusquAuTraitement: 'jusqu’au traitement' }), { label: 'jusqu’au traitement' }),
]);

/** Ce qu'un temps ajoute aux Tests pour éviter une maladie : sur la cible, ou au DR. Lustria 83 l.52, l.56 */
export const modDeContractionSchema = structureDuDomaine(nommerChamps(
  z.strictObject({ target: z.number().int().optional(), dr: z.number().int().optional() })
    .refine((c) => (c.target === undefined) !== (c.dr === undefined), 'le modificateur de contraction pèse sur la cible ou au DR, exactement l’un des deux'),
  { target: { label: 'Sur la cible' }, dr: { label: 'Au DR' } },
), {
  raison: 'le poids d’un temps sur les Tests de contraction d’une maladie, que seule la météo compose', ticket: 6498,
});

/** Une phase de la suite d'une maladie : sa durée et ses symptômes. Lustria 79 l.17-19 */
export const phaseDeMaladieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  duration: delaiDeMaladieSchema,
  symptoms: refs('symptome', { min: 1 }),
}), { duration: { label: 'durée' }, symptoms: { label: 'symptômes' } }), {
  raison: 'la phase d’une maladie à symptômes successifs, que seul le document des maladies compose', ticket: 5480,
});

/** Une rangée de l'épreuve tirée d'une maladie : sa fourchette au dé et le Test qu'elle impose. Lustria 79 l.115-122 */
const rangeeDEpreuveSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  ...plageEntiereSchema.shape,
  test: testFixeSchema,
}), 'skill', 'difficulty'), { ...metaDesChamps(plageEntiereSchema, { exigees: true }), test: { label: 'Test' } }), {
  raison: 'la rangée de l’épreuve tirée d’une maladie, que seul le document des maladies compose', ticket: 6612,
});

/** L'épreuve qu'une maladie tire au dé à chaque Test, ses rangées couvrant le dé. Lustria 79 l.111-126 */
export const epreuveTireeSchema = tableTiree(rangeeDEpreuveSchema).superRefine((table, ctx) => {
  const ecarts = ecartsDuDeDeLaTable(table, table.entries, (r) => `la rangée ${r.min}-${r.max}`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `Les rangées ne couvrent pas le dé d’un seul tenant : ${ecarts.join(' ; ')}.` });
});

/** L'incision d'un symptôme : la maladie que contracte le patient quand le Test de Guérison du chirurgien échoue, et le Test
 *  quotidien du patient incisé, dont l'échec rend le symptôme. CRB 039 l.153 */
export const incisionSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  contracteSiRate: ref('maladie'),
}), 'skill', 'difficulty'), {
  test: { label: 'Test quotidien après l’incision', hint: 'Raté, le symptôme revient' },
  contracteSiRate: { label: 'Maladie d’une incision ratée' },
}), {
  raison: 'l’incision des Bubons, que seul le document des symptômes compose', ticket: 7370,
});

/** LDB 20 */
export const diseaseSymptomSchema = nommerChamps(z.strictObject({
  symptom: idDe('symptome'),
  gravite: symptomSeveritySchema.optional(),
  difficulty: difficultySchema.optional(),
  spec: z.string().optional(),
  organe: organeSchema.optional(),
  /** Lustria 79 l.105 */
  localisation: critTableSchema.optional(),
  /** LSS 61 l.109 */
  epargne: hasConditionSchema.optional(),
}), {
  symptom: { label: 'symptôme' },
  gravite: { label: 'gravité' },
  difficulty: { label: 'difficulté' },
  spec: { label: 'spécialisation' },
  organe: { label: 'organe atteint' },
  localisation: { label: 'Localisation imposée' },
  epargne: { label: 'Épargne', hint: 'Le porteur qui répond à cette Condition ne subit pas ce symptôme' },
});

/** FOH 48 l.7, l.15 */
export const selonLePorteurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  porteur: hasConditionSchema,
  contractDifficulty: difficultySchema,
  symptoms: z.array(diseaseSymptomSchema).min(1),
}), {
  porteur: { label: 'Porteur' },
  contractDifficulty: { label: 'Difficulté de contraction' },
  symptoms: { label: 'Symptômes' },
}), {
  raison: 'la maladie telle que la subit un porteur désigné, que seul le document des maladies compose', ticket: 7495,
});

/** FOH 48 l.17, l.33 */
export const prolongationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  fois: z.number().int().min(1),
  /** Un remède aux suites l'écarte (`remedeDeMaladie`). FOH 48 l.29 */
  evitable: z.literal(true).optional(),
  ops: executeesDe(),
}), {
  fois: { label: 'Prolongation', hint: 'La première suit la Durée initiale' },
  evitable: { label: 'Évitable', hint: 'Un remède aux suites l’épargne' },
  ops: { label: 'Opérations' },
}).superRefine((v, ctx) => {
  if (!v.ops.every((op) => estOpDuCycleCertain(op) || estTirageDuCycle(op))) ctx.addIssue({ code: 'custom', path: ['ops'], message: 'une prolongation n’applique que des ops de conséquence certaine, ou en tire une au dé (`rollTable`).' });
}), {
  raison: 'ce que coûte la prolongation d’une maladie, que seul le document des maladies compose', ticket: 7495,
});

/** Une source d'exposition à une maladie qui se teste une fois, à la fin de chaque jour : un malade dès tant de symptômes, qui
 *  y expose ceux qui partagent sa vie, ou des créatures ; chacune décale la Difficulté de contraction. LRCC 65 l.59-66 */
export const sourceDExpositionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  symptomes: z.number().int().min(1).optional(),
  creatures: refs('creature', { min: 1 }).optional(),
  difficultyShift: z.number().int(),
}), {
  symptomes: { label: 'Malade à tant de symptômes', hint: 'Au moins' },
  creatures: { label: 'Créatures' },
  difficultyShift: { label: 'Crans de Difficulté', hint: 'Positif : plus facile que la Difficulté de contraction' },
}).refine((s) => (s.symptomes === undefined) !== (s.creatures === undefined), { message: 'Une source est un malade ou des créatures, l’un des deux.' }), {
  raison: 'une source d’exposition quotidienne à une maladie, que seul le document des maladies compose', ticket: 3040,
});

/** Ce qu'un Point de Destin fait à une maladie : en éviter la contraction, puis retarder son échéance. LRCC 65 l.84 */
export const destinDeMaladieSchema = structureDuDomaine(nommerChamps(z.strictObject({ moisDeRetard: z.number().int().min(1) }), {
  moisDeRetard: { label: 'Mois de retard', hint: 'Ce dont un Point dépensé après l’infection repousse le prochain Test de fin de Durée' },
}), {
  raison: 'le Point de Destin dépensé contre une maladie, que seul le document des maladies compose', ticket: 3040,
});

/** La lassitude d'un vivre : mangé seul plus de `apresJours` jours de suite, sa chance de rendre malade. SYL 16 l.72 */
export const lassitudeDuVivreSchema = nommerChamps(z.strictObject({
  apresJours: z.number().int().min(1),
  chance: z.number().int().min(1).max(100),
  disease: ref('maladie'),
}), {
  apresJours: { label: 'Jours de suite sans risque' },
  chance: { label: 'Chance (%)', hint: 'Tirée le jour suivant' },
  disease: { label: 'Maladie' },
});
