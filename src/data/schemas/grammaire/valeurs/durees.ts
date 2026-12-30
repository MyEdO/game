import { nommerChamps, nommerNoeud } from '../meta';
import { z } from 'zod';
import { formulaSchema } from './formules';
import { enumNomme } from './enums';

/** MDG 12 l.232, l.293 ; MSRC 16 l.82, l.136 ; MDG 15 l.160 */
export const dureeEnJoursSchema = z.union([
  nommerNoeud(z.number(), { label: 'Jours' }),
  nommerChamps(z.strictObject({ semaines: z.number() }), { semaines: { label: 'Semaines' } }),
  nommerChamps(z.strictObject({ ans: z.number() }), { ans: { label: 'Années' } }),
]);
export type DureeEnJours = z.infer<typeof dureeEnJoursSchema>;

/** Période d'un effet d'horloge (`echeancesFranchies`, `engine/clock.ts`) ; `heure` : celle du jour où elle échoit, minuit sans elle. */
export const periodeDHorlogeSchema = z.union([
  nommerChamps(z.strictObject({ minutes: z.number().int().positive() }), { minutes: { label: 'Minutes' } }),
  nommerChamps(z.strictObject({ jours: z.number().int().positive(), heure: z.number().int().min(1).max(23).optional() }), { jours: { label: 'Jours' }, heure: { label: 'Heure du jour' } }),
  nommerChamps(z.strictObject({ semaines: z.number().int().positive() }), { semaines: { label: 'Semaines' } }),
  nommerChamps(z.strictObject({ mois: z.number().int().positive() }), { mois: { label: 'Mois' } }),
]);
export type PeriodeDHorloge = z.infer<typeof periodeDHorlogeSchema>;

/** `ConsumableDuration` (`src/engine/consumables.ts`) — UNE durée par objet (minutes/heures/jours). */
export const consumableDurationSchema = nommerChamps(z.strictObject({
  minutes: formulaSchema.optional(),
  heures: formulaSchema.optional(),
  jours: formulaSchema.optional(),
}).refine((d) => d.minutes !== undefined || d.heures !== undefined || d.jours !== undefined, { message: 'La durée d’un consommable se dit en minutes, en heures ou en jours.' }), { minutes: { label: 'Minutes' }, heures: { label: 'Heures' }, jours: { label: 'Jours' } });

/** `RegimeDeDose` (`src/engine/consumables.ts`). LDB 72 l.22-30 ; #4839 */
export const periodeDeDoseSchema = enumNomme({
  rencontre: 'Une par rencontre',
  jour: 'Une par jour',
  blessureCritique: 'Une par Blessure Critique',
  comptee: 'Sans limite, comptées dans la journée',
});

export const motCleDAttaqueSchema = enumNomme({ magic: 'magique' });

/** La période d'un « premier » évité (`eviterLePremier`). CRB 021 l.624 ; ADE II 04 l.485 */
export const periodeDuPremierEviteSchema = enumNomme({ rencontre: 'de la rencontre', jour: 'du jour', aube: 'jusqu’à l’aube, l’effet dissipé', /** DPG 34 l.201 */ toujours: 'à chaque fois' });
