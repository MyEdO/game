/**
 * LA RÉSOLUTION D'UNE ACTIVITÉ (`activities.json › resolution`) : le Flow que joue la boucle qui la tient, Étape, journée de
 * mer ou de site, Round de bataille, séance d'ouvrage. Sa racine est le Test de l'Activité, ses branches ce qu'il donne ; sans Test,
 * elle est ce que l'Activité donne d'office. Ses feuilles sont celles du monde et celles que seule sa boucle joue
 * (`src/engine/resolutionDActivite.ts`). LDB 23, EDOC 048-054, MDG 15, ADE II 8 ; MyEdO/game#5483
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud, variante } from './meta';
import { enumNomme, equipeSchema } from './valeurs/enums';
import { difficultySchema } from './valeurs/difficulte';
import { moneyPartialSchema } from './valeurs/monnaie';
import { REGIMES_DU_MONDE } from './mecanique/regimes';
import { arbreDeFlow } from './mecanique/fabrique';
import { conditionDe } from './mecanique/conditions';
import { executeesDe, mecaniqueDe } from './mecanique/opsRecursives';
import { coutChiffreSchema, stageOutcomeSchema } from './mecanique/valeursDOp';
import { flowTestDuMondeSchema, noeudDeTest, testCombinableSchema, testFixeSchema } from './mecanique/tests';
import { ref, refOuSpec, refs } from './ref';
import type { EffectOp, Flow } from '../../../engine/flowCore';
import { horsDeSaBoucle } from '../../../engine/resolutionDActivite';

/** Le Test que passe d'abord, pour tenir une Activité, qui souffre de l'État `etat`. DSLF 119 l.55 */
export const epreuveSousLEtatSchema = nommerChamps(z.strictObject({ etat: ref('etat'), test: testFixeSchema }), {
  etat: { label: 'État' }, test: { label: 'Test' },
});

export const battleOutcomeTargetSchema = enumNomme({
  might: 'Puissance courante',
  startMight: 'Puissance de départ',
  allyTestMod: 'Mod. Tests alliés (permanent)',
  firstRoundBonus: 'Bonus au 1er Round',
  planningBonus: 'Bonus au prochain Test de Planification',
});
export const battleOutcomeScaleSchema = enumNomme({
  fixed: 'Plat',
  perDR: '× DR',
  perHit: '× touches',
  perKill: '× ennemis tués',
});

const nomDuType = { type: { label: 'type' } } as const;

/** L'issue de portée Étape que compte la boucle du voyage, réussie comme manquée : son agrégation dit ce que vaut chacune
 *  (`STAGE_OUTCOME_AGG`). EDOC 053 l.5 */
const compterALEtapeSchema = nommerChamps(z.strictObject({ type: z.literal('compterALEtape'), issue: stageOutcomeSchema }), {
  ...nomDuType, issue: { label: 'issue par étape', hint: 'Effet de portée Étape, pour les Activités de voyage' },
});

/** Ce que l'issue pèse sur une armée de la Bataille de masse. ADE II 28-29 */
export const peserSurLaBatailleSchema = nommerChamps(z.strictObject({
  type: z.literal('peserSurLaBataille'),
  side: equipeSchema.optional(),
  target: battleOutcomeTargetSchema,
  echelle: battleOutcomeScaleSchema,
  amount: z.number(),
}), { ...nomDuType, side: { label: 'côté' }, target: { label: 'cible' }, echelle: { label: 'échelle' }, amount: { label: 'quantité' } });

/** Les Scènes que l'issue impose à la bataille. ADE II 29 l.60, l.66, l.108, l.116 */
const enchainerLesScenesSchema = nommerChamps(z.strictObject({ type: z.literal('enchainerLesScenes'), scenes: refs('sceneDeBataille', { min: 1 }) }), {
  ...nomDuType, scenes: { label: 'enchaînements' },
});

/** Ce que subit chacun des créateurs de l'artefact, dont le Test commun donne l'issue. ADE II 21 l.115 */
const surLesCreateursSchema = nommerChamps(z.strictObject({ type: z.literal('surLesCreateurs'), ops: executeesDe(mecaniqueDe(REGIMES_DU_MONDE).gameOp) }), {
  ...nomDuType, ops: { label: 'opérations' },
});

/** MDG 80 l.11-23 */
const commerceDOpportuniteSchema = nommerChamps(z.strictObject({ type: z.literal('commerceDOpportunite') }), nomDuType);
/** MDG 80 l.25-29 */
const cartographierLaMerSchema = nommerChamps(z.strictObject({ type: z.literal('cartographierLaMer') }), nomDuType);
/** L'instructeur passe le Test de l'Activité, puis celui, à `difficulty`, de la Compétence qu'il enseigne, au prix `prixParMarin`. MDG 80 l.31-37 */
const entrainerLEquipageSchema = nommerChamps(z.strictObject({ type: z.literal('entrainerLEquipage'), prixParMarin: moneyPartialSchema, difficulty: difficultySchema }), {
  ...nomDuType, prixParMarin: { label: 'Prix par marin formé' }, difficulty: { label: 'difficulté', hint: 'Difficulté du Test de la Compétence enseignée' },
});
/** MDG 80 l.39-43 */
const entretenirLeNavireSchema = nommerChamps(z.strictObject({ type: z.literal('entretenirLeNavire') }), nomDuType);

/** Les travaux d'une semaine de mer, un par poste, que joue `src/noyau/seaActivities.ts`. MDG 80 */
const travailDeMerSchema = z.discriminatedUnion('type', [
  variante('Commerce d’opportunité', commerceDOpportuniteSchema),
  variante('Cartographier la mer', cartographierLaMerSchema),
  variante('Entraîner l’équipage', entrainerLEquipageSchema),
  variante('Entretenir le navire', entretenirLeNavireSchema),
]);

export type TravailDeMer = z.output<typeof travailDeMerSchema>;

/** Les feuilles que seule la boucle d'une Activité joue : hors de l'union `Effect`, nulle scène ne les porte. */
export const feuilleDeBoucleSchema = z.discriminatedUnion('type', [
  variante('Compter à l’Étape', compterALEtapeSchema),
  variante('Peser sur la bataille', peserSurLaBatailleSchema),
  variante('Enchaîner des Scènes', enchainerLesScenesSchema),
  variante('Sur chacun des créateurs', surLesCreateursSchema),
  ...travailDeMerSchema.options,
]);
export type FeuilleDeBoucle = z.output<typeof feuilleDeBoucleSchema>;

/** Le Flow d'une branche : l'arbre du monde, plus les feuilles de la boucle et les Conditions qui lisent son jet et sa Scène. */
const brancheSchema = arbreDeFlow(
  z.union([mecaniqueDe(REGIMES_DU_MONDE).effectOp, feuilleDeBoucleSchema]),
  conditionDe({ 'condition.issueReussie': 'admis', 'condition.deDuTest': 'admis', 'condition.faitDeBataille': 'admis' }),
  coutChiffreSchema,
  flowTestDuMondeSchema,
);
/** Une branche telle que la lisent le moteur et ses hôtes. */
export type FlowDeBoucle = Flow<EffectOp | FeuilleDeBoucle>;

/** Le Test d'une Activité : au choix de ses voies, ou à compétence libre. LDB 23 l.207 ; AA 85 l.48 ; EDOC 053 l.46 */
const testDActiviteSchema = z.union([
  testCombinableSchema,
  nommerNoeud(nommerChamps(z.strictObject({ libre: z.array(refOuSpec('skill')).min(1), difficulty: difficultySchema }), {
    libre: { label: 'Compétence libre', hint: 'Compétences parmi lesquelles le joueur choisit celle pratiquée ; une Compétence sans Spécialisation les couvre toutes' },
    difficulty: { label: 'difficulté' },
  }), { label: 'À compétence libre' }),
]);

/** La résolution d'une Activité : son Test et ses deux branches, ou ce qu'elle donne sans Test. */
export const resolutionSchema = z.union([
  nommerNoeud(noeudDeTest(testDActiviteSchema, brancheSchema, {}), { label: 'Un Test' }),
  nommerNoeud(brancheSchema.refine((f): f is Exclude<typeof f, { kind: 'test' }> => f.kind !== 'test', { abort: true, error: 'le Test à la racine d’une résolution est celui de l’Activité : ses voies au choix, ou sa compétence libre.' }), { label: 'Sans Test' }),
]).superRefine((v, ctx) => {
  for (const chemin of horsDeSaBoucle(v)) ctx.addIssue({ code: 'custom', path: [...chemin], message: 'cette feuille ou cette Condition se lit au jet de l’Activité : elle ne se place ni sous un choix, ni sous un second Test, ni sous une Condition qui lit autre chose que ce jet.' });
});
export type ResolutionDActivite = z.output<typeof resolutionSchema>;
