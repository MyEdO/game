/**
 * Les TABLES DE VOYAGE (EDOC 043 l.15-39, EDOC 044 l.78-83) : les champs communs de leurs rangées et la séquelle d'un Incident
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

/** Test du cavalier d'un Incident de monte, sous peine de chute de `fallM` mètres. EDOC 043 l.32, l.39 */
const testDuCavalierSchema = structureDuDomaine(porteurDeTestFixe(nommerChamps(z.strictObject({
  test: testFixeSchema,
  fallM: z.number(),
}), { test: { label: 'Test' }, fallM: { label: 'hauteur de chute' } }), 'skill', 'difficulty'), DE_LA_MONTE);

/** Ce que coûte la bête forcée par son maître malgré la séquelle, ou menée chargée : le Flow joué sur elle, au plus une fois
 *  par jour (`price`), et la séquelle qu'elle prend, menée au-delà de l'allure imposée (`devient`). EDOC 043 l.24, l.32 */
const siForceeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  price: flowSchema.optional(),
  devient: ref('incidentDeMonte').optional(),
}), { price: { label: 'prix' }, devient: { label: 'séquelle prise', texte: { regime: 'technique' } } }), DE_LA_MONTE);

/** Séquelle d'un Incident de monte (`MountIncidentEffects`, `src/engine/travelTables.ts`). EDOC 043 l.22-39 */
export const sequelleDeMonteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  riderTest: testDuCavalierSchema.optional(),
  /** EDOC 043 l.39 */
  ridingPenalty: z.number().optional(),
  forcedAllure: z.enum(['pas', 'trot', 'galop']).optional(),
  preventsMount: z.boolean().optional(),
  /** EDOC 043 l.24 */
  preventsLoad: z.boolean().optional(),
  notHealedByCare: z.boolean().optional(),
  /** Menée à pied, la bête bride le groupe à la moitié de sa vitesse de marche. EDOC 043 l.24 */
  halfWalkPace: z.boolean().optional(),
  /** Emmenée sur un trajet, la bête l'allonge d'une Étape. EDOC 043 l.24 */
  etapeDePlus: z.boolean().optional(),
  siForcee: siForceeSchema.optional(),
}), {
  riderTest: { label: 'Test du cavalier' }, ridingPenalty: { label: 'malus de Chevaucher' }, forcedAllure: { label: 'allure imposée' },
  preventsMount: { label: 'monture inutilisable' }, preventsLoad: { label: 'charge interdite' }, notHealedByCare: { label: 'sans récupération par soins' },
  halfWalkPace: { label: 'moitié de la vitesse de marche' }, etapeDePlus: { label: 'une Étape de plus au trajet' }, siForcee: { label: 'bête forcée' },
}), DE_LA_MONTE);
