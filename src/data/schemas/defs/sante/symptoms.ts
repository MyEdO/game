import { nommerChamps } from '../../grammaire/meta';
import { ref } from '../../grammaire/ref';
/**
 * Schéma de `symptoms.json` et type des capacités de symptôme.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { triggeredEffectSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { passifQuiSuspend } from '../../grammaire/mecanique/opsRecursives';
import { flowDuSymptomeSchema, perteLocaliseeSchema } from '../../grammaire/mecanique/usages';
import { luSansStore, noeudTestFixe } from '../../grammaire/mecanique/tests';
import { estOpDuCycleCertain } from '../../../../engine/opsDuCycleCertain';
import { incisionSchema } from '../../grammaire/maladie';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { dureeEnJoursSchema } from '../../grammaire/valeurs/durees';
import { organeSchema } from '../../grammaire/valeurs/enums';
import { hitLocationSchema } from '../../grammaire/valeurs/armure';
import { executeesDe } from '../../grammaire/mecanique/opsPorteuses';

export const file = 'symptoms.json';
export const famille = 'entite';

/** Les capacités d'un symptôme, liste close. */
export const symptomCapabilitiesSchema = nommerChamps(z.strictObject({
  blocksHealing: z.boolean().optional(),
  /** CRB 039 l.173-175 */
  infectionDePlaie: ref('maladie').optional(),
  contagious: z.boolean().optional(),
  nausea: z.boolean().optional(),
  persistentActive: z.boolean().optional(),
}), {
  blocksHealing: { label: 'Soins bloqués' },
  infectionDePlaie: { label: 'Infection : maladie formée', hint: 'Celle que contracte le porteur d’une Infection dont le Test quotidien échoue' },
  contagious: { label: 'Contagieux' },
  nausea: { label: 'Nausée' },
  persistentActive: { label: 'Actif en permanence' },
});

export type SymptomCapabilities = z.output<typeof symptomCapabilitiesSchema>;

/** LDB 20 l.206 */
const noeudDuCycle = noeudTestFixe(flowDuSymptomeSchema, { echecSeulServi: 'plat' });

/** MSRC 55 l.76 */
const onTickSchema = nommerChamps(z
  .strictObject({
    test: noeudDuCycle.optional(),
    ops: executeesDe().optional(),
    /** LDB 20 l.209 */
    difficultyBySeverity: nommerChamps(z
      .strictObject({
        moderee: difficultySchema.optional(),
        grave: difficultySchema.optional(),
      }), { moderee: { label: 'Modérée' }, grave: { label: 'Grave' } })
      .optional(),
    /** MSRC 53-56 */
    afterDays: dureeEnJoursSchema.optional(),
    /** UNE seule fois (au jour `afterDays` exact — Vers du Reik) ; absent = quotidien (Vers de carie). */
    once: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.test === !v.ops) {
      ctx.addIssue({
        code: 'custom',
        message: 'un cycle porte SOIT une épreuve (`test`) SOIT une conséquence certaine (`ops`) — jamais les deux, jamais aucune.',
      });
    }
    if (v.ops && !v.ops.every(estOpDuCycleCertain)) {
      ctx.addIssue({
        code: 'custom',
        path: ['ops'],
        message: 'une conséquence certaine n’applique que `aggravateSymptom`, `grantSymptom` à sa maladie, `contractDisease`, `kill`, `wounds` et `condition` à valeur littérale : une op riche (table, dégâts de caractéristique, formule, octroi à durée) passe par une épreuve (`test`, voie différée).',
      });
    }
    if (v.difficultyBySeverity && !v.test) {
      ctx.addIssue({
        code: 'custom',
        path: ['difficultyBySeverity'],
        message: '`difficultyBySeverity` indexe la Difficulté d’une épreuve — un cycle sans `test` n’en a aucune.',
      });
    }
  }), {
  test: { label: 'Test' },
  ops: { label: 'Opérations' },
  difficultyBySeverity: { label: 'Difficulté par gravité' },
  afterDays: { label: 'Délai de phase active' },
  once: { label: 'Une seule fois' },
});

const doc = document(
  'symptoms',
  famille,
  {
    passive: passifQuiSuspend().optional(),
    /** LDB 20 l.151 */
    passiveBySeverity: nommerChamps(z
      .strictObject({
        moderee: passifQuiSuspend().optional(),
        grave: passifQuiSuspend().optional(),
      }), { moderee: { label: 'Modérée' }, grave: { label: 'Grave' } })
      .optional(),
    /** Lustria 79 l.151-156 */
    passiveParOrgane: z.partialRecord(organeSchema, passifQuiSuspend()).optional(),
    /** MSRC 53-56 */
    effects: z.array(triggeredEffectSchema).optional(),
    onTick: onTickSchema.optional(),
    /** MSRC 55 l.74 */
    visiblePassive: passifQuiSuspend().optional(),
    /** Localisations VISIBLES (`maison`) qui activent `visiblePassive`. */
    visibleLocations: z.array(hitLocationSchema).optional(),
    capabilities: symptomCapabilitiesSchema.optional(),
    /** FOH 48 l.23 */
    grantsManeuvers: z.array(ref('maneuver')).optional(),
    /** LDB 20 l.157 ; CRB 039 l.197 */
    aLaFin: noeudTestFixe(flowDuSymptomeSchema, { echecSeulServi: 'conditionnel' }).optional(),
    perteLocalisee: perteLocaliseeSchema.optional(),
    /** LDB 20 l.194 */
    persistance: luSansStore(flowDuSymptomeSchema).optional(),
    /** CRB 039 l.211-215 ; CRB 097 l.15-17 */
    groupeDeRemede: ref('groupeDeRemedes').optional(),
    /** CRB 039 l.153 */
    incision: incisionSchema.optional(),
  },
  {
    passive: { label: 'Effets passifs' },
    passiveBySeverity: { label: 'Effets passifs (par palier)', hint: 'Effets passifs qui S’AJOUTENT à « Effets passifs » dès que l’instance atteint ce palier ; une pénalité s’y écrit en valeur ABSOLUE (la pire l’emporte)' },
    passiveParOrgane: { label: 'Effets passifs (par organe)', hint: 'Effets passifs qui s’ajoutent à « Effets passifs » selon l’organe que nomme la maladie' },
    effects: { label: 'Effets déclenchés' },
    onTick: {
      label: 'Évolution périodique',
      hint: 'Conséquence récurrente : chaque jour, ou au Nᵉ jour ; sous jet (nœud `test`, la branche d’échec applique ses effets) ou certaine (`ops`)',
    },
    visiblePassive: {
      label: 'Effets passifs (lésion visible)',
      hint: 'Actifs seulement quand la lésion est sur une localisation visible',
    },
    visibleLocations: { label: 'Localisations visibles' },
    capabilities: { label: 'Capacités mécaniques (liste fermée)' },
    grantsManeuvers: { label: 'Manœuvres accordées', inverseCodex: true },
    aLaFin: { label: 'Test à la fin du symptôme', hint: 'Joué à l’entretien qui suit la guérison de la maladie qui le porte, ou le retrait de l’effet qui l’octroie ; la branche d’échec reçoit la Localisation des dés inversés' },
    groupeDeRemede: { label: 'Groupe de remèdes', hint: 'Le groupe de symptômes de la règle des remèdes du commerce (`remedes-du-commerce`) qui fixe le prix et la Difficulté de son remède' },
    perteLocalisee: { label: 'Perte d’une Localisation', hint: 'Une Localisation tirée (ou imposée par la maladie), un Test par jour, perdue au-delà du Bonus d’Endurance en échecs' },
    persistance: { label: 'Persistance', hint: 'Un Test de Résistance clôt la Durée de la maladie : réussi, elle guérit ; raté, ces effets se jouent selon son DR, et la maladie prend fin si aucun ne la prolonge' },
    incision: { label: 'Incision', hint: 'Un soigneur au Talent Chirurgie incise le symptôme par un Test de Guérison : réussi, le symptôme cesse' },
  },
  {
    codex: { keys: ['symptoms'] },
    edit: { dataset: 'symptoms' },
  },
  // `groupeDeRemede` : univers de la source `remedes` (`grammaire/sourcesDeSpecs.ts`).
  { exiges: ['desc'], variantes: 'completes', espace: { marqueurs: ['groupeDeRemede'] } },
);

export const schema = doc.schema;
export const meta = doc.meta;
/** #1816 ; #6165 */
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
