/**
 * LES ISSUES D'UNE ACTIVITÉ (`activities.json › issues`) : la bande qu'ouvre le Test, ce qu'elle joue, et ce qu'elle pèse
 * sur une Bataille de masse. LDB 23, EDOC 8, MDG 15, ADE II 8
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { enumNomme, equipeSchema, palierDuJetSchema } from './valeurs/enums';
import { REGIMES_DES_HEROS_VISES, REGIMES_DU_MONDE } from './mecanique/regimes';
import { executeesDe, mecaniqueDe } from './mecanique/opsRecursives';
import { stageOutcomeSchema } from './mecanique/valeursDOp';
import { testFixeSchema } from './mecanique/tests';
import { ref, refs } from './ref';

const D_UNE_ACTIVITE = { raison: 'l’issue d’une Activité, que le seul catalogue des Activités compose', ticket: 1463 } as const;

/** Le Test que passe d'abord, pour tenir une Activité, qui souffre de l'État `etat`. DSLF 119 l.55 */
export const epreuveSousLEtatSchema = structureDuDomaine(nommerChamps(z.strictObject({ etat: ref('etat'), test: testFixeSchema }), {
  etat: { label: 'État' }, test: { label: 'Test' },
}), { raison: 'le Test que l’État du porteur impose avant une Activité, que le seul catalogue des Activités compose', ticket: 8014 });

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

const battleOutcomeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  side: equipeSchema.optional(),
  target: battleOutcomeTargetSchema,
  echelle: battleOutcomeScaleSchema,
  amount: z.number(),
}), { side: { label: "côté" }, target: { label: "cible" }, echelle: { label: "échelle" }, amount: { label: "quantité" } }), D_UNE_ACTIVITE);

export const battleCondSchema = enumNomme({
  generalDown: 'Général ennemi tombé',
  intervention: 'Un autre PJ a frappé',
  noIntervention: 'Aucune intervention',
  combatWon: 'Combat gagné',
  combatLost: 'Combat perdu',
});

/** `ActivityResolver` (`src/engine/activities.ts`) — VOCABULAIRE FERMÉ des résolveurs bespoke
 *  d'Activité (dispatch `runActivityResolver`/`seaActivities`/`travelPostes`/`battleActivities`).
 *  Un résolveur de plus = une ligne ici ET sa branche moteur. */
export const activityResolverSchema = z.enum([
  // Interlude — socle (LDB 23, ACE Annexe I)
  'income', 'learnTalent', 'identify', 'entrainement', 'mecenat',
  // Interlude — bespoke
  'ritualFocus', 'masterWeapon', 'identifyByResearch', 'memorizeDiscount', 'combatTraining',
  'punchausen', 'knowledgeResearch', 'reputation', 'dissensionScout',
  'dissensionEmeute', 'invention', 'dressageAnimal', 'reparationDArmure',
  // Interlude — Activités que joue un verbe hors du catalogue (CRB 048)
  'passageDeNiveau', 'changementDeCarriere', 'commande', 'rachatDeFaveur',
  // Interlude — Test étendu ouvert à part (DSLF 095)
  'evasion',
  // Interlude — l'amende d'un détenu, sans Test (DSLF 090)
  'amende',
  // Voyage (EDOC 8) · Mer (MDG)
  'forage', 'seaChart', 'opportunityTrade', 'crewTraining', 'shipMaintenance',
]);

/** Issue du Test qui ouvre une bande (absente = toute issue). */
export const outcomeOnSchema = enumNomme({ reussite: 'Succès', critique: 'Réussite critique', echec: 'Échec', maladresse: 'Maladresse' });

export const outcomeBandSchema = structureDuDomaine(nommerChamps(z.strictObject({
  on: outcomeOnSchema.optional(),
  drMin: z.number().optional(),
  drMax: z.number().optional(),
  palier: palierDuJetSchema.optional(),
  jet: z.number().int().min(1).max(100).optional(),
  /** Les ops du monde y sont jouées sur le héros qui pratique (`appliquerLActivite`, `noyau/interlude/resolution.ts`), en
   *  interlude seul. LSS 41 l.33 */
  ops: executeesDe(mecaniqueDe(REGIMES_DES_HEROS_VISES).gameOp).optional(),
  /** Ce que la bande joue par `runFlow`, porté par le destinataire, après son constat. ADE II 04 l.104-115 */
  consequence: mecaniqueDe(REGIMES_DU_MONDE).flow.optional(),
  resolver: activityResolverSchema.optional(),
  payoutPct: z.number().optional(),
  note: z.string().optional(),
  battle: z.array(battleOutcomeSchema).optional(),
  when: battleCondSchema.optional(),
  chains: refs('sceneDeBataille').optional(),
  /** L'issue de portée Étape que la bande donne, à la place de celle de l'Activité. Lustria 83 l.80 */
  stageOutcome: stageOutcomeSchema.optional(),
}).refine((b) => b.palier === undefined || (b.drMin === undefined && b.drMax === undefined), { path: ['palier'], message: 'Une bande d’issue se borne par son palier ou par ses DR minimum et maximum, jamais les deux.' }), { on: { label: "issue du Test" }, drMin: { label: "DR minimum" }, drMax: { label: "DR maximum" }, palier: { label: "palier du jet" }, jet: { label: "résultat du d100" }, ops: { label: "opérations" }, consequence: { label: "conséquence" }, resolver: { label: "résolveur" }, payoutPct: { label: "pourcentage de paiement" }, note: { label: "note" }, battle: { label: "bataille" }, when: { label: "condition" }, chains: { label: "enchaînements" }, stageOutcome: { label: "issue par étape" } }), D_UNE_ACTIVITE);
