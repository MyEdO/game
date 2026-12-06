/**
 * Les TABLES DE VOYAGE (EDOC 07 l.150-174, l.259-264 ; EDOC 08 l.182-233) : les champs communs de leurs rangées, la
 * rangée des Rencontres d'étape et la séquelle d'un Incident de monte.
 *
 * Structures du domaine (`structureDuDomaine`) : la rangée de Rencontre, que seul `rencontres-edoc` compose (ses trois
 * tables sœurs), et la séquelle d'un Incident de monte, que seul `incidents-monture` compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { mecaniqueDe, porteurDeTestFixe, REGIMES_DE_SCENE, testFixeSchema } from './mecanique';
import { structureDuDomaine } from './interne/domaine';

/** Les champs communs d'une rangée de table de voyage : sa fourchette au dé de sa table, son identité, son texte. */
export const champsDeRangeeDeVoyage = { min: z.number(), max: z.number(), id: z.string(), label: z.string(), desc: z.string() };
/** Méta des champs communs hors `desc`, dont la preuve hors contrat est littérale à chaque def (`proseNommee`). */
export const metaDeRangeeDeVoyage = {
  min: { label: 'minimum' }, max: { label: 'maximum' }, id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
} as const;

/** Rangée des Rencontres d'étape. EDOC 08 l.182-233 ; `fullRecovery` : l.198 ; `consequence`, un Flow de la famille
 *  de scène joué par `runFlow` (`etapeRencontre`, `src/noyau/travelPostes.ts`) : l.225, l.232 */
export const rangeeDeRencontreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...champsDeRangeeDeVoyage,
  stageOutcome: z.literal('fullRecovery').optional(),
  consequence: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
}), {
  ...metaDeRangeeDeVoyage,
  desc: { label: 'texte', texte: { regime: 'narration', horsContrat: { motif: 'catalogue', preuve: 'src/data/schemas/defs/rencontres-edoc.ts:schema' } } },
  stageOutcome: { label: 'issue d’étape' },
  consequence: { label: 'Conséquence' },
}), { raison: 'la rangée des trois tables sœurs de Rencontres d’étape, que seul `rencontres-edoc` compose', ticket: 4005 });

const DE_LA_MONTE = { raison: 'la séquelle d’un Incident de monte, que seul `incidents-monture` compose', ticket: 4005 } as const;

/** Test du cavalier d'un Incident de monte, sous peine de chute de `fallM` mètres. EDOC 07 l.167, l.174 */
const testDuCavalierSchema = structureDuDomaine(porteurDeTestFixe(nommerChamps(z.strictObject({
  test: testFixeSchema,
  fallM: z.number(),
}), { test: { label: 'Test' }, fallM: { label: 'hauteur de chute' } }), 'skill', 'difficulty'), DE_LA_MONTE);

/** Séquelle d'un Incident de monte (`MountIncidentEffects`, `src/engine/travelTables.ts`). EDOC 07 l.157-174 */
export const sequelleDeMonteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  riderTest: testDuCavalierSchema.optional(),
  /** EDOC 07 l.174 */
  ridingPenalty: z.number().optional(),
  forcedAllure: z.enum(['pas', 'trot', 'galop']).optional(),
  preventsMount: z.boolean().optional(),
  notHealedByCare: z.boolean().optional(),
  /** Fragment d'AFFICHAGE joueur accolé à la ligne de séquelle ; ce qui efface la séquelle reste `notHealedByCare` et
   *  les soins d'étape. */
  endCondition: z.string().optional(),
  /** Fragment d'AFFICHAGE joueur, ligne propre au journal. */
  outcome: z.string().optional(),
}), {
  riderTest: { label: 'Test du cavalier' }, ridingPenalty: { label: 'malus de Chevaucher' }, forcedAllure: { label: 'allure imposée' },
  preventsMount: { label: 'monture inutilisable' }, notHealedByCare: { label: 'sans récupération par soins' },
  endCondition: { label: 'condition de fin', texte: { regime: 'narration', horsContrat: { motif: 'catalogue', preuve: 'src/data/schemas/defs/incidents-monture.ts:schema' } } },
  outcome: { label: 'issue', texte: { regime: 'narration', horsContrat: { motif: 'catalogue', preuve: 'src/data/schemas/defs/incidents-monture.ts:schema' } } },
}), DE_LA_MONTE);
