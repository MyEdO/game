/**
 * Les TABLES DE VOYAGE (EDOC 07 l.150-174, l.259-264) : les champs communs de leurs rangées et la séquelle d'un Incident
 * de monte.
 *
 * Structure du domaine (`structureDuDomaine`) : la séquelle d'un Incident de monte, que seul `incidents-monture` compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { flowSchema } from './mecanique/opsRecursives';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { ref } from './ref';
import { structureDuDomaine } from './interne/domaine';

/** Les champs communs d'une rangée de table de voyage : sa fourchette au dé de sa table, son identité. */
export const champsDeRangeeDeVoyage = { min: z.number(), max: z.number(), id: z.string(), label: z.string() };
/** Méta des champs communs. */
export const metaDeRangeeDeVoyage = {
  min: { label: 'minimum' }, max: { label: 'maximum' }, id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
} as const;

const DE_LA_MONTE = { raison: 'la séquelle d’un Incident de monte, que seul `incidents-monture` compose', ticket: 4005 } as const;

/** Test du cavalier d'un Incident de monte, sous peine de chute de `fallM` mètres. EDOC 07 l.167, l.174 */
const testDuCavalierSchema = structureDuDomaine(porteurDeTestFixe(nommerChamps(z.strictObject({
  test: testFixeSchema,
  fallM: z.number(),
}), { test: { label: 'Test' }, fallM: { label: 'hauteur de chute' } }), 'skill', 'difficulty'), DE_LA_MONTE);

/** Ce que coûte la bête forcée par son maître malgré la séquelle, ou menée chargée : le Flow joué sur elle, au plus une fois
 *  par jour (`price`), et la séquelle qu'elle prend, menée au-delà de l'allure imposée (`devient`). EDOC 07 l.159, l.167 */
const siForceeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  price: flowSchema.optional(),
  devient: ref('incidentDeMonte').optional(),
}), { price: { label: 'prix' }, devient: { label: 'séquelle prise', texte: { regime: 'technique' } } }), DE_LA_MONTE);

/** Séquelle d'un Incident de monte (`MountIncidentEffects`, `src/engine/travelTables.ts`). EDOC 07 l.157-174 */
export const sequelleDeMonteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  riderTest: testDuCavalierSchema.optional(),
  /** EDOC 07 l.174 */
  ridingPenalty: z.number().optional(),
  forcedAllure: z.enum(['pas', 'trot', 'galop']).optional(),
  preventsMount: z.boolean().optional(),
  /** EDOC 07 l.159 */
  preventsLoad: z.boolean().optional(),
  notHealedByCare: z.boolean().optional(),
  /** Menée à pied, la bête bride le groupe à la moitié de sa vitesse de marche. EDOC 07 l.159 */
  halfWalkPace: z.boolean().optional(),
  /** Emmenée sur un trajet, la bête l'allonge d'une Étape. EDOC 07 l.159 */
  etapeDePlus: z.boolean().optional(),
  siForcee: siForceeSchema.optional(),
}), {
  riderTest: { label: 'Test du cavalier' }, ridingPenalty: { label: 'Malus de Chevaucher' }, forcedAllure: { label: 'Allure imposée' },
  preventsMount: { label: 'Monture inutilisable' }, preventsLoad: { label: 'Charge interdite' }, notHealedByCare: { label: 'Sans récupération par soins' },
  halfWalkPace: { label: 'Moitié de la vitesse de marche' }, etapeDePlus: { label: 'Une Étape de plus au trajet' }, siForcee: { label: 'Si la bête est forcée' },
}), DE_LA_MONTE);
