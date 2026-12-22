import { nommerChamps } from '../grammaire/meta';
/** LDB 20. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { flowSchema, hasConditionSchema, noeudTestFixe, passifsDe, sujetDuJetSchema, type SujetDuJet } from '../grammaire/mecanique';
import { idDe, raffinementDeCatalogue, ref } from '../grammaire/ref';
import { entreeDe } from '../catalogue/catalogue';
import { difficultySchema, enumNomme, symptomSeveritySchema } from '../grammaire/valeurs';
import { delaiDeMaladieSchema, dureeDeMaladieSchema, phaseDeMaladieSchema } from '../grammaire/maladie';
import { critTableSchema } from './criticals';

export const file = 'maladies.json';
export const famille = 'entite';

const diseaseSymptomSchema = nommerChamps(z.strictObject({
  symptomId: idDe('symptome'),
  severity: symptomSeveritySchema.optional(),
  difficulty: difficultySchema.optional(),
  spec: z.string().optional(),
  /** Lustria 79 l.105 */
  localisation: critTableSchema.optional(),
}), {
  symptomId: { label: 'symptôme' },
  severity: { label: 'gravité' },
  difficulty: { label: 'difficulté' },
  spec: { label: 'spécialisation' },
  localisation: { label: 'Localisation imposée' },
});

type TestsDeFin = { id: string; endTestDifficulty?: unknown; symptoms: { symptomId: string }[]; suite?: { symptoms: string[] }[] };

/** Le Test de fin de Durée a un seul déclarant : la maladie (`endTestDifficulty`) ou un symptôme à capacité `endTest`
 *  (Persistant). LDB 20 l.200 ; MDG 14 l.220 */
const unSeulTestDeFin = raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('symptome');
  return (v, ctx) => {
    const { id, endTestDifficulty, symptoms, suite } = v as TestsDeFin;
    if (endTestDifficulty === undefined) return;
    const ids = [...symptoms.map((s) => s.symptomId), ...(suite ?? []).flatMap((p) => p.symptoms)];
    const persistant = ids.find((s) => entreeDe('symptoms', s, cat())?.capabilities?.endTest);
    if (persistant) ctx.addIssue({ code: 'custom', path: ['endTestDifficulty'], message: `${file} › ${id} : le symptôme « ${persistant} » déclare déjà le Test de fin de Durée.` });
  };
});

const champs = {
  contractDifficulty: difficultySchema,
  /** CRB 039 l.173. Maladie contractée si une Infection évolue chez ce porteur. */
  aggravationInfection: ref('maladie').optional(),
  testDeContraction: sujetDuJetSchema.optional(),
  incubation: delaiDeMaladieSchema,
  duration: dureeDeMaladieSchema,
  symptoms: z.array(diseaseSymptomSchema),
  /** LDB 20 l.127-129 ; CRB 039 l.27-29. */
  apresGuerison: enumNomme({ immunite: 'Immunité', testQuotidienAvecAvantage: 'Un Test par jour, avec Avantage' }).optional(),
  /** MSRC 16 l.138. */
  infectionPassive: passifsDe().optional(),
  /** MDG 14 l.209. */
  contaminatesWaterBarrel: z.boolean().optional(),
  /** EDOC 08 l.104-108. */
  dailyTest: nommerChamps(z.strictObject({ test: noeudTestFixe(flowSchema, { echecSeulServi: 'plat' }), symptomId: idDe('symptome') }), { test: { label: 'Test' }, symptomId: { label: 'symptôme' } }).optional(),
  /** EDOC 08 l.122. */
  mutation: nommerChamps(z.strictObject({ afterDays: z.number(), into: idDe('maladie') }), { afterDays: { label: 'délai en jours' }, into: { label: 'maladie résultante' } }).optional(),
  /** MDG 14 l.232. */
  dureeAuFrais: z.boolean().optional(),
  /** EDOC 08 l.122. */
  reExposition: nommerChamps(z.strictObject({ prolonge: delaiDeMaladieSchema }), { prolonge: { label: 'prolongation' } }).optional(),
  /** Lustria 79 l.134. */
  neToucheQue: hasConditionSchema.optional(),
  /** Lustria 79 l.17-19. */
  suite: z.array(phaseDeMaladieSchema).min(1).optional(),
  /** MDG 14 l.220. */
  endTestDifficulty: difficultySchema.optional(),
  /** CRB 039 l.67 ; CRB 020 l.141 */
  traitement: difficultySchema.optional(),
};

const doc = document(
  'maladies',
  famille,
  champs,
  {
    aggravationInfection: { label: 'Aggravation d’une Infection chez le porteur' },
    contractDifficulty: { label: 'Difficulté de contraction' },
    testDeContraction: { label: 'Sujet du Test de Contraction', hint: 'Résistance quand aucun autre Test n’est déclaré' },
    incubation: { label: 'Incubation', hint: 'Délai avant apparition des symptômes' },
    duration: { label: 'Durée', hint: 'Durée de la maladie' },
    symptoms: { label: 'Symptômes' },
    apresGuerison: { label: 'Après guérison', hint: 'Ce que la guérison laisse au survivant face à une nouvelle exposition' },
    infectionPassive: { label: 'Effets passifs (infection)', hint: 'Effets actifs en continu tant que l’infection dure' },
    contaminatesWaterBarrel: { label: 'Contamine un baril d’eau' },
    dailyTest: { label: 'Test quotidien', hint: 'Jet porté par la maladie elle-même, roulé à chaque jour d’entretien (écart à EDOC 08 l.104, #674) ; sa branche d’échec porte la conséquence' },
    mutation: { label: 'Mue', hint: 'Au-delà de N jours de symptômes actifs, la maladie se transforme en une autre' },
    dureeAuFrais: { label: 'Durée décomptée aux vivres frais', hint: 'La Durée ne décroît que les jours où le porteur mange des vivres frais (MDG 14 l.232)' },
    reExposition: { label: 'Ré-exposition', hint: 'Ré-exposé à la cause de contraction alors qu’il la porte déjà : la durée se prolonge (EDOC 08 l.122)' },
    neToucheQue: { label: 'Ne touche que', hint: 'Seul le porteur exposé qui répond à cette Condition contracte la maladie' },
    suite: { label: 'Phases suivantes', hint: 'Au terme de la Durée, les symptômes cèdent la place à ceux de la phase suivante, pour sa propre durée, dans l’ordre' },
    endTestDifficulty: { label: 'Test de fin de Durée', hint: 'Difficulté du Test de Résistance qui clôt chaque Durée : réussi, la maladie guérit ; raté, elle dure une Durée de plus' },
    traitement: { label: 'Traitement', hint: 'Difficulté du Test de Guérison qui guérit la maladie déclarée' },
  },
  {
    codex: { keys: ['maladies'] },
    edit: { dataset: 'maladies' },
  },
  {
    exiges: ['desc', 'source'],
    variantes: 'completes',
    affinerEntree: (entree) => entree.refine(
      ({ testDeContraction }: { testDeContraction?: SujetDuJet }) =>
        !testDeContraction || testDeContraction.skill != null || testDeContraction.characteristic != null,
      { path: ['testDeContraction'], message: 'Nommer la Compétence ou la Caractéristique du Test de Contraction.' },
    ).check(unSeulTestDeFin),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
/** #1816 ; #6165 */
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
export type DiseaseTime = z.infer<typeof delaiDeMaladieSchema>;
export type DureeDeMaladie = z.infer<typeof dureeDeMaladieSchema>;
/** Instance de symptôme, par `z.input` : l'état d'une maladie portée (`Disease.symptoms`) porte des ids nus. */
export type DiseaseSymptom = z.input<typeof diseaseSymptomSchema>;
