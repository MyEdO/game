import { nommerChamps } from '../../grammaire/meta';
/** LDB 20. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { flowDuSymptomeSchema } from '../../grammaire/mecanique/usages';
import { conditionSchema, hasConditionSchema } from '../../grammaire/mecanique/conditions';
import { noeudTestFixe } from '../../grammaire/mecanique/tests';
import { mecaniqueDe, passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { sujetDuJetSchema, type SujetDuJet } from '../../grammaire/mecanique/valeursDOp';
import { idDe, ref } from '../../grammaire/ref';
import { raffinementDeCatalogue } from '../../grammaire/raffinement';
import { entreeDe } from '../../catalogue/catalogue';
import { delaiDeMaladieSchema } from '../../grammaire/valeurs/des';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { enumNomme } from '../../grammaire/valeurs/enums';
import {
  destinDeMaladieSchema,
  diseaseSymptomSchema,
  dureeDeMaladieSchema,
  epreuveTireeSchema,
  phaseDeMaladieSchema,
  prolongationSchema,
  selonLePorteurSchema,
  sourceDExpositionSchema,
} from '../../grammaire/maladie';

export const file = 'maladies.json';
export const famille = 'entite';

type TestsDeFin = { id: string; endTestDifficulty?: unknown; epreuveTiree?: unknown; symptoms: { symptom: string }[]; selonLePorteur?: { symptoms: { symptom: string }[] }[]; suite?: { symptoms: string[] }[] };
type SymptomesDeMaladie = { [C in 'symptoms' | 'selonLePorteur' | 'suite']?: TestsDeFin[C] | null };
type VoiesDeContagion = SymptomesDeMaladie & { contagionParContact?: unknown; epreuveTiree?: unknown };

/** Les symptômes que déclare une maladie, à tout porteur et à toute phase. FOH 48 l.15 ; Lustria 79 l.17-19 */
const symptomesDeclares = ({ symptoms, selonLePorteur, suite }: SymptomesDeMaladie): string[] => [
  ...[symptoms ?? [], ...(selonLePorteur ?? []).map((r) => r.symptoms)].flatMap((l) => l.map((s) => s.symptom)),
  ...(suite ?? []).flatMap((p) => p.symptoms),
];

/** Le Test de fin de Durée a un seul déclarant : la maladie (`endTestDifficulty`, `epreuveTiree`) ou un symptôme à
 *  `persistance`. Une maladie contagieuse déclare sa Difficulté (`contractDifficulty`), que lisent les expositions
 *  par contact. LDB 20 l.194, l.200 ; MDG 75 l.19 ; Lustria 79 l.126 */
const declarantsDesTests = raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('symptome');
  return (v, ctx) => {
    const { id, endTestDifficulty, epreuveTiree, ...maladie } = v as TestsDeFin;
    const champ = endTestDifficulty !== undefined ? 'endTestDifficulty' : 'epreuveTiree';
    if (endTestDifficulty === undefined && epreuveTiree === undefined) return;
    const ids = symptomesDeclares(maladie);
    const persistant = ids.find((s) => entreeDe('symptoms', s, cat())?.persistance);
    if (persistant) ctx.addIssue({ code: 'custom', path: [champ], message: `${file} › ${id} : le symptôme « ${persistant} » déclare déjà le Test de fin de Durée.` });
    const contagieux = epreuveTiree !== undefined && ids.find((s) => entreeDe('symptoms', s, cat())?.capabilities?.contagious);
    if (contagieux) ctx.addIssue({ code: 'custom', path: ['epreuveTiree'], message: `${file} › ${id} : le symptôme « ${contagieux} » est contagieux, la maladie déclare sa Difficulté de contraction.` });
  };
});

/** La contagion d'une maladie a une seule cadence, à chaque édition : celle de son symptôme contagieux, ou celle du contact
 *  (`contagionParContact`), qui demande une Difficulté de contraction déclarée. LDB 20 l.200 ; MSR 53 l.21 */
const voieDeContagion = raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('symptome');
  return (v, ctx) => {
    const { id, variants = [], ...base } = v as VoiesDeContagion & { id: string; variants?: VoiesDeContagion[] };
    for (const [i, { contagionParContact, epreuveTiree, ...edition }] of [base, ...variants].entries()) {
      if (!contagionParContact) continue;
      const path = [...(i ? ['variants', i - 1] : []), 'contagionParContact'];
      const contagieux = symptomesDeclares(edition).find((s) => entreeDe('symptoms', s, cat())?.capabilities?.contagious);
      if (contagieux) ctx.addIssue({ code: 'custom', path, message: `${file} › ${id} : le symptôme « ${contagieux} » est contagieux, il donne déjà la cadence de la contagion.` });
      if (epreuveTiree) ctx.addIssue({ code: 'custom', path, message: `${file} › ${id} : la contagion par contact demande une Difficulté de contraction, pas une Épreuve tirée.` });
    }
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
  /** LRCC 65 l.72, l.84 */
  jusquALaMort: z.literal(true).optional(),
  /** LRCC 65 l.84 */
  destin: destinDeMaladieSchema.optional(),
  /** LRCC 65 l.84 */
  aLaMort: mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow.optional(),
  symptoms: z.array(diseaseSymptomSchema),
  /** FOH 48 l.7, l.15 */
  selonLePorteur: z.array(selonLePorteurSchema).min(1).optional(),
  /** FOH 48 l.17, l.33 */
  prolongations: z.array(prolongationSchema).min(1).optional(),
  /** LDB 20 l.123 ; CRB 039 l.27-29 ; Lustria 79 l.126. */
  apresGuerison: enumNomme({ immunite: 'Immunité', accoutumance: 'Immunité, sur un Test réussi', testQuotidienAvecAvantage: 'Un Test par jour, avec Avantage' }).optional(),
  /** MSRC 55 l.72. */
  infectionPassive: passifsDe().optional(),
  /** MSRC 55 l.72. */
  infectionPeriodeJours: z.number().int().positive().optional(),
  /** MDG 75 l.8. */
  contaminatesWaterBarrel: z.boolean().optional(),
  /** Lustria 79 l.161-169. */
  parasite: ref('creature').optional(),
  /** MSR 53 l.21 ; EDO 81 l.13 ; Lustria 79 l.13, l.134 ; CRB 039 l.85. */
  contagionParContact: z.boolean().optional(),
  /** LRCC 65 l.59-66 */
  expositionQuotidienne: z.array(sourceDExpositionSchema).min(1).optional(),
  /** EDOC 052 l.55-59. */
  dailyTest: nommerChamps(z.strictObject({ test: noeudTestFixe(flowDuSymptomeSchema, { echecSeulServi: 'plat' }), symptom: idDe('symptome') }), { test: { label: 'Test' }, symptom: { label: 'symptôme' } }).optional(),
  /** EDOC 052 l.73. */
  mutation: nommerChamps(z.strictObject({ afterDays: z.number(), into: idDe('maladie') }), { afterDays: { label: 'délai en jours' }, into: { label: 'maladie résultante' } }).optional(),
  /** MDG 75 l.31. */
  dureeAuFrais: z.boolean().optional(),
  /** EDOC 052 l.73. */
  reExposition: nommerChamps(z.strictObject({ prolonge: delaiDeMaladieSchema }), { prolonge: { label: 'prolongation' } }).optional(),
  /** Lustria 79 l.134. */
  neToucheQue: hasConditionSchema.optional(),
  /** Lustria 79 l.101, l.111 ; DSLF 113 l.33. */
  epargne: conditionSchema.optional(),
  /** Lustria 79 l.17-19. */
  suite: z.array(phaseDeMaladieSchema).min(1).optional(),
  /** MDG 75 l.19. */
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
    jusquALaMort: { label: 'Jusqu’à la mort', hint: 'Rien n’en guérit : réussi, le Test de fin de Durée ne fait que la prolonger ; raté, elle se prolonge avec ses suites, la dernière à chaque échec de plus' },
    destin: { label: 'Point de Destin', hint: 'Un héros peut en dépenser un pour ne pas la contracter, puis un à chaque fin de Durée pour repousser son Test' },
    aLaMort: { label: 'À la mort du malade', hint: 'Joué sur celui que la maladie tue' },
    symptoms: { label: 'Symptômes' },
    selonLePorteur: { label: 'Selon le porteur', hint: 'La première rangée dont le porteur répond à la Condition remplace la Difficulté de contraction et les symptômes' },
    prolongations: { label: 'Prolongations', hint: 'Ce qui frappe le porteur quand la maladie dure au-delà de sa Durée pour la Nᵉ fois' },
    apresGuerison: { label: 'Après guérison', hint: 'Ce que la guérison laisse au survivant face à une nouvelle exposition' },
    infectionPassive: { label: 'Effets passifs (infection)', hint: 'Effets actifs en continu tant que l’infection dure' },
    infectionPeriodeJours: { label: 'Période d’infection (jours)', hint: 'Les jours d’infection au bout desquels ses effets passifs comptent une fois de plus' },
    contaminatesWaterBarrel: { label: 'Contamine un baril d’eau' },
    parasite: { label: 'Parasite', hint: 'La créature que le porteur héberge : empoisonné autant de Rounds que son Bonus d’Endurance, il peut la tuer, et guérit le lendemain' },
    contagionParContact: { label: 'Contagion par contact', hint: 'Dès l’infection, incubation comprise, le porteur expose les Personnages et les bêtes qui partagent sa vie, à la cadence de la règle « Contagion par contact »' },
    expositionQuotidienne: { label: 'Exposition quotidienne', hint: 'Un seul Test de Contraction à la fin de chaque jour d’exposition, à la source la plus dure du jour ; une source absente d’ici garde la Difficulté de contraction' },
    dailyTest: { label: 'Test quotidien', hint: 'Jet porté par la maladie elle-même, roulé à chaque jour d’entretien (écart à EDOC 052 l.55, #674) ; sa branche d’échec porte la conséquence' },
    mutation: { label: 'Mue', hint: 'Au-delà de N jours de symptômes actifs, la maladie se transforme en une autre' },
    dureeAuFrais: { label: 'Durée décomptée aux vivres frais', hint: 'La Durée ne décroît que les jours où le porteur mange des vivres frais (MDG 75 l.31)' },
    reExposition: { label: 'Ré-exposition', hint: 'Ré-exposé à la cause de contraction alors qu’il la porte déjà : la durée se prolonge (EDOC 052 l.73)' },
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
      (m: { contractDifficulty?: unknown; testDeContraction?: unknown; endTestDifficulty?: unknown; epreuveTiree?: unknown; parasite?: unknown }) => (m.epreuveTiree
        ? m.contractDifficulty === undefined && m.testDeContraction === undefined && m.endTestDifficulty === undefined
        : m.contractDifficulty !== undefined || !!m.parasite),
      { path: ['epreuveTiree'], message: 'Le Test vient de la Difficulté de contraction, ou de l’Épreuve tirée seule ; seul un parasite s’installe sans Test.' },
    ).refine(
      (m: { epreuveTiree?: unknown; selonLePorteur?: unknown }) => !m.epreuveTiree || !m.selonLePorteur,
      { path: ['selonLePorteur'], message: 'Une Épreuve tirée ne varie pas selon le porteur.' },
    ).refine(
      (m: { jusquALaMort?: true; endTestDifficulty?: unknown; duration?: unknown }) => !m.jusquALaMort || (m.endTestDifficulty !== undefined && m.duration !== 'jusquAuTraitement'),
      { path: ['jusquALaMort'], message: 'Une maladie jusqu’à la mort a une Durée chiffrée et un Test à sa fin.' },
    ).refine(
      (m: { parasite?: unknown; duration?: unknown }) => !m.parasite || m.duration === 'jusquAuTraitement',
      { path: ['parasite'], message: 'Une maladie dure tant que son parasite vit : écrire une Durée « jusqu’au traitement ».' },
    ).refine(
      (m: { destin?: unknown; jusquALaMort?: true }) => !m.destin || !!m.jusquALaMort,
      { path: ['destin'], message: 'Le Point de Destin repousse le Test de fin de Durée d’une maladie jusqu’à la mort.' },
    ).refine(
      (m: { expositionQuotidienne?: unknown; contagionParContact?: unknown; epreuveTiree?: unknown }) => !m.expositionQuotidienne || (!m.contagionParContact && !m.epreuveTiree),
      { path: ['expositionQuotidienne'], message: 'Une exposition quotidienne a sa propre cadence et décale une Difficulté de contraction déclarée.' },
    ).check(declarantsDesTests).check(voieDeContagion),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
export type DiseaseTime = z.infer<typeof delaiDeMaladieSchema>;
export type DureeDeMaladie = z.infer<typeof dureeDeMaladieSchema>;
/** Instance de symptôme, par `z.input` : l'état d'une maladie portée (`Disease.symptoms`) porte des ids nus. */
export type DiseaseSymptom = Omit<z.input<typeof diseaseSymptomSchema>, 'epargne'>;
