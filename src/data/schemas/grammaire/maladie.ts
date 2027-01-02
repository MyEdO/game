/**
 * La Durée d'une maladie, délai (`delaiDeMaladieSchema`) ou « jusqu'au traitement » ; ses phases ; l'épreuve qu'elle tire au
 * dé ; l'incision d'un symptôme. LDB 20 l.13 ; MSR 53 l.23 ; Lustria 79 l.17-19, l.111-126 ; CRB 039 l.153.
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { delaiDeMaladieSchema } from './valeurs/des';
import { ecartsDuDeDeLaTable, plageSchema, critTableSchema } from './valeurs/plages';
import { enumNomme, organeSchema, symptomSeveritySchema } from './valeurs/enums';
import { difficultySchema } from './valeurs/difficulte';
import { tableTiree } from './document';
import { idDe, ref, refs } from './ref';
import { hasConditionSchema } from './mecanique/conditions';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { estOpDuCycleCertain, estTirageDuCycle } from '../../../engine/opsDuCycleCertain';
import { opsExecutees } from './mecanique/opsExecutees';

/** Durée d'une maladie : un délai, ou jusqu'à son traitement. MSR 53 l.23 ; LDB 20 l.13 */
export const dureeDeMaladieSchema = z.union([
  delaiDeMaladieSchema,
  nommerNoeud(enumNomme({ jusquAuTraitement: 'jusqu’au traitement' }), { label: 'jusqu’au traitement' }),
]);

/** Ce qu'un temps ajoute aux Tests pour éviter une maladie : sur la cible, ou au DR. Lustria 83 l.52, l.56 */
export const modDeContractionSchema = nommerChamps(
  z.strictObject({ target: z.number().int().optional(), dr: z.number().int().optional() })
    .refine((c) => (c.target === undefined) !== (c.dr === undefined), 'le modificateur de contraction pèse sur la cible ou au DR, exactement l’un des deux'),
  { target: { label: 'Sur la cible' }, dr: { label: 'Au DR' } },
);

/** Une phase de la suite d'une maladie : sa durée et ses symptômes. Lustria 79 l.17-19 */
export const phaseDeMaladieSchema = nommerChamps(z.strictObject({
  duration: delaiDeMaladieSchema,
  symptoms: refs('symptome', { min: 1 }),
}), { duration: { label: 'durée' }, symptoms: { label: 'symptômes' } });

/** Une rangée de l'épreuve tirée d'une maladie : sa fourchette au dé et le Test qu'elle impose. Lustria 79 l.115-122 */
const rangeeDEpreuveSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  ...plageSchema.shape,
  test: testFixeSchema,
}), 'skill', 'difficulty'), { ...metaDesChamps(plageSchema, { exigees: true }), test: { label: 'Test' } });

/** L'épreuve qu'une maladie tire au dé à chaque Test, ses rangées couvrant le dé. Lustria 79 l.111-126 */
export const epreuveTireeSchema = tableTiree(rangeeDEpreuveSchema).superRefine((table, ctx) => {
  const ecarts = ecartsDuDeDeLaTable(table, table.entries, (r) => `la rangée ${r.min}-${r.max}`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `Les rangées ne couvrent pas le dé d’un seul tenant : ${ecarts.join(' ; ')}.` });
});

/** L'incision d'un symptôme : la maladie que contracte le patient quand le Test de Guérison du chirurgien échoue, et le Test
 *  quotidien du patient incisé, dont l'échec rend le symptôme. CRB 039 l.153 */
export const incisionSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  contracteSiRate: ref('maladie'),
}), 'skill', 'difficulty'), {
  test: { label: 'Test quotidien après l’incision', hint: 'Raté, le symptôme revient' },
  contracteSiRate: { label: 'Maladie d’une incision ratée' },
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
export const selonLePorteurSchema = nommerChamps(z.strictObject({
  porteur: hasConditionSchema,
  contractDifficulty: difficultySchema,
  symptoms: z.array(diseaseSymptomSchema).min(1),
}), {
  porteur: { label: 'Porteur' },
  contractDifficulty: { label: 'Difficulté de contraction' },
  symptoms: { label: 'Symptômes' },
});

/** FOH 48 l.17, l.33 */
export const prolongationSchema = nommerChamps(z.strictObject({
  fois: z.number().int().min(1),
  /** Un remède aux suites l'écarte (`remedeDeMaladie`). FOH 48 l.29 */
  evitable: z.literal(true).optional(),
  ops: opsExecutees(),
}), {
  fois: { label: 'Prolongation', hint: 'La première suit la Durée initiale' },
  evitable: { label: 'Évitable', hint: 'Un remède aux suites l’épargne' },
  ops: { label: 'Opérations' },
}).superRefine((v, ctx) => {
  if (!v.ops.every((op) => estOpDuCycleCertain(op) || estTirageDuCycle(op))) ctx.addIssue({ code: 'custom', path: ['ops'], message: 'une prolongation n’applique que des ops de conséquence certaine, ou en tire une au dé (`rollTable`).' });
});

/** Une source d'exposition à une maladie qui se teste une fois, à la fin de chaque jour : un malade dès tant de symptômes, qui
 *  y expose ceux qui partagent sa vie, ou des créatures ; chacune décale la Difficulté de contraction. LRCC 65 l.59-66 */
export const sourceDExpositionSchema = nommerChamps(z.strictObject({
  symptomes: z.number().int().min(1).optional(),
  creatures: refs('creature', { min: 1 }).optional(),
  difficultyShift: z.number().int(),
}), {
  symptomes: { label: 'Malade à tant de symptômes', hint: 'Au moins' },
  creatures: { label: 'Créatures' },
  difficultyShift: { label: 'Crans de Difficulté', hint: 'Positif : plus facile que la Difficulté de contraction' },
}).refine((s) => (s.symptomes === undefined) !== (s.creatures === undefined), { message: 'Une source est un malade ou des créatures, l’un des deux.' });

/** Ce qu'un Point de Destin fait à une maladie : en éviter la contraction, puis retarder son échéance. LRCC 65 l.84 */
export const destinDeMaladieSchema = nommerChamps(z.strictObject({ moisDeRetard: z.number().int().min(1) }), {
  moisDeRetard: { label: 'Mois de retard', hint: 'Ce dont un Point dépensé après l’infection repousse le prochain Test de fin de Durée' },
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
