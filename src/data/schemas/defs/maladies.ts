import { nommerChamps } from '../grammaire/meta';
/** LDB 20. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { flowSchema, hasConditionSchema, noeudTestFixe, passifsDe, sujetDuJetSchema, type SujetDuJet } from '../grammaire/mecanique';
import { idDe, raffinementDeCatalogue, ref } from '../grammaire/ref';
import { entreeDe } from '../catalogue/catalogue';
import { difficultySchema, enumNomme } from '../grammaire/valeurs';
import {
  delaiDeMaladieSchema,
  diseaseSymptomSchema,
  dureeDeMaladieSchema,
  epreuveTireeSchema,
  phaseDeMaladieSchema,
  prolongationSchema,
  selonLePorteurSchema,
} from '../grammaire/maladie';

export const file = 'maladies.json';
export const famille = 'entite';

type TestsDeFin = { id: string; endTestDifficulty?: unknown; epreuveTiree?: unknown; symptoms: { symptomId: string }[]; selonLePorteur?: { symptoms: { symptomId: string }[] }[]; suite?: { symptoms: string[] }[] };

/** Le Test de fin de Durée a un seul déclarant : la maladie (`endTestDifficulty`, `epreuveTiree`) ou un symptôme à capacité
 *  `endTest` (Persistant). Une maladie contagieuse déclare sa Difficulté (`contractDifficulty`), que lisent les expositions
 *  par contact. LDB 20 l.200, l.206 ; MDG 14 l.220 ; Lustria 79 l.126 */
const declarantsDesTests = raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('symptome');
  return (v, ctx) => {
    const { id, endTestDifficulty, epreuveTiree, symptoms, selonLePorteur, suite } = v as TestsDeFin;
    const champ = endTestDifficulty !== undefined ? 'endTestDifficulty' : 'epreuveTiree';
    if (endTestDifficulty === undefined && epreuveTiree === undefined) return;
    const ids = [...[symptoms, ...(selonLePorteur ?? []).map((r) => r.symptoms)].flatMap((l) => l.map((s) => s.symptomId)), ...(suite ?? []).flatMap((p) => p.symptoms)];
    const persistant = ids.find((s) => entreeDe('symptoms', s, cat())?.capabilities?.endTest);
    if (persistant) ctx.addIssue({ code: 'custom', path: [champ], message: `${file} › ${id} : le symptôme « ${persistant} » déclare déjà le Test de fin de Durée.` });
    const contagieux = epreuveTiree !== undefined && ids.find((s) => entreeDe('symptoms', s, cat())?.capabilities?.contagious);
    if (contagieux) ctx.addIssue({ code: 'custom', path: ['epreuveTiree'], message: `${file} › ${id} : le symptôme « ${contagieux} » est contagieux, la maladie déclare sa Difficulté de contraction.` });
  };
});

const champs = {
  contractDifficulty: difficultySchema.optional(),
  /** Lustria 79 l.111-126. */
  epreuveTiree: epreuveTireeSchema.optional(),
  /** CRB 039 l.173. Maladie contractée si une Infection évolue chez ce porteur. */
  aggravationInfection: ref('maladie').optional(),
  testDeContraction: sujetDuJetSchema.optional(),
  incubation: delaiDeMaladieSchema,
  duration: dureeDeMaladieSchema,
  symptoms: z.array(diseaseSymptomSchema),
  /** FOH 48 l.7, l.15 */
  selonLePorteur: z.array(selonLePorteurSchema).min(1).optional(),
  /** FOH 48 l.17, l.33 */
  prolongations: z.array(prolongationSchema).min(1).optional(),
  /** LDB 20 l.127-129 ; CRB 039 l.27-29 ; Lustria 79 l.126. */
  apresGuerison: enumNomme({ immunite: 'Immunité', accoutumance: 'Immunité, sur un Test réussi', testQuotidienAvecAvantage: 'Un Test par jour, avec Avantage' }).optional(),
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
  /** Lustria 79 l.101, l.111. */
  epargne: hasConditionSchema.optional(),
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
    epreuveTiree: { label: 'Épreuve tirée', hint: 'Le sujet et la Difficulté du Test se tirent au dé à chaque Test, de Contraction comme de fin de Durée' },
    testDeContraction: { label: 'Sujet du Test de Contraction', hint: 'Résistance quand aucun autre Test n’est déclaré' },
    incubation: { label: 'Incubation', hint: 'Délai avant apparition des symptômes' },
    duration: { label: 'Durée', hint: 'Durée de la maladie' },
    symptoms: { label: 'Symptômes' },
    selonLePorteur: { label: 'Selon le porteur', hint: 'La première rangée dont le porteur répond à la Condition remplace la Difficulté de contraction et les symptômes' },
    prolongations: { label: 'Prolongations', hint: 'Ce qui frappe le porteur quand la maladie dure au-delà de sa Durée pour la Nᵉ fois' },
    apresGuerison: { label: 'Après guérison', hint: 'Ce que la guérison laisse au survivant face à une nouvelle exposition' },
    infectionPassive: { label: 'Effets passifs (infection)', hint: 'Effets actifs en continu tant que l’infection dure' },
    contaminatesWaterBarrel: { label: 'Contamine un baril d’eau' },
    dailyTest: { label: 'Test quotidien', hint: 'Jet porté par la maladie elle-même, roulé à chaque jour d’entretien (écart à EDOC 08 l.104, #674) ; sa branche d’échec porte la conséquence' },
    mutation: { label: 'Mue', hint: 'Au-delà de N jours de symptômes actifs, la maladie se transforme en une autre' },
    dureeAuFrais: { label: 'Durée décomptée aux vivres frais', hint: 'La Durée ne décroît que les jours où le porteur mange des vivres frais (MDG 14 l.232)' },
    reExposition: { label: 'Ré-exposition', hint: 'Ré-exposé à la cause de contraction alors qu’il la porte déjà : la durée se prolonge (EDOC 08 l.122)' },
    neToucheQue: { label: 'Ne touche que', hint: 'Seul le porteur exposé qui répond à cette Condition contracte la maladie' },
    epargne: { label: 'Épargne', hint: 'Le porteur exposé qui répond à cette Condition ne contracte pas la maladie' },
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
    ).refine(
      (m: { contractDifficulty?: unknown; testDeContraction?: unknown; endTestDifficulty?: unknown; epreuveTiree?: unknown }) => (m.epreuveTiree
        ? m.contractDifficulty === undefined && m.testDeContraction === undefined && m.endTestDifficulty === undefined
        : m.contractDifficulty !== undefined),
      { path: ['epreuveTiree'], message: 'Le Test vient de la Difficulté de contraction, ou de l’Épreuve tirée seule.' },
    ).refine(
      (m: { epreuveTiree?: unknown; selonLePorteur?: unknown }) => !m.epreuveTiree || !m.selonLePorteur,
      { path: ['selonLePorteur'], message: 'Une Épreuve tirée ne varie pas selon le porteur.' },
    ).check(declarantsDesTests),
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
export type DiseaseSymptom = Omit<z.input<typeof diseaseSymptomSchema>, 'epargne'>;
