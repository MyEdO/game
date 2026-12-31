/** La feuille `ops` d'un arbre de Flow, sur la famille d'opérations qu'elle joue. */
import { z } from 'zod';
import { nommerChamps, variante } from '../meta';
import { marquerProduit } from '../interne/produits';
import { formulaSchema } from '../valeurs/formules';
import { cibleDeFeuilleSchema } from './conditions';
import { cibleDeRoleSchema, cibleDeVolontairesSchema } from './declencheurs';
import { controlerLaCibleDeLaFeuille } from './fabrique';
import { executeesDe } from './opsPorteuses';
import { CIBLES_DU_SORT, type Regimes, TEMOINS_DE_L_EVENEMENT } from './regimes';
import { porteeDeCotisationSchema } from './valeursDOp';

export function effetDOperations<S extends z.ZodType>(operations: S, regimes: Regimes) {
  return marquerProduit(nommerChamps(z.strictObject({
    type: z.literal('ops'),
    ops: executeesDe(operations),
    on: z.union([variante('Cible désignée', cibleDeFeuilleSchema), cibleDeRoleSchema, cibleDeVolontairesSchema]).optional(),
    heroId: z.string().optional(),
    portee: porteeDeCotisationSchema.optional(),
    untilTime: z.number().optional(),
    label: z.string().optional(),
    pendantJours: formulaSchema.optional(),
  }).refine((v) => v.untilTime === undefined || v.pendantJours === undefined, { message: 'durée EXCLUSIVE : « untilTime » (échéance bakée) OU « pendantJours » (jours tirés à l’application), jamais les deux.' })
    .refine((v) => v.on !== 'participants' || v.heroId === undefined, { path: ['heroId'], message: 'cible EXCLUSIVE : « participants » vise les héros qui ont participé au Test, sans « heroId ».' })
    .refine((v) => v.on !== TEMOINS_DE_L_EVENEMENT || regimes[TEMOINS_DE_L_EVENEMENT] === 'admis', { path: ['on'], message: 'cible « compagnonsTemoins » hors d’un effet déclenché : elle vise les compagnons qui voient l’événement.' })
    .refine((v) => v.on !== CIBLES_DU_SORT || regimes[CIBLES_DU_SORT] === 'admis', { path: ['on'], message: 'cible « ciblesDuSort » hors d’un Sort : elle vise la cible du Sort qui offre le geste.' })
    .check(controlerLaCibleDeLaFeuille(regimes)), { type: { label: "type"  }, ops: { label: "opérations" }, on: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} }, portee: { label: "Membres hors scène" }, untilTime: { label: "échéance" }, label: { label: "libellé" , texte: { regime: "designation"} }, pendantJours: { label: "pendant (jours)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }), 'construire', 'effectOp');
}
