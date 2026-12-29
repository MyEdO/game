/** Les manœuvres que déclare une attaque d'arme (`maneuvers.json`, `surLAttaque`). AA 85 l.7-30 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';

/** Un palier de DR du Test d'un coup déclaré, tous cumulés. AA 85 l.11-16 */
export const palierDuCoupSchema = structureDuDomaine(nommerChamps(z.strictObject({
  dr: z.number().int().positive(),
  localisationAuChoix: z.literal(true).optional(),
  coupCritique: z.literal(true).optional(),
  atout: ref('quality').optional(),
  degatsSiDejaPorte: z.number().int().positive().optional(),
  atoutSiDejaPorte: ref('quality').optional(),
}).refine((p) => p.atout || (p.degatsSiDejaPorte === undefined && !p.atoutSiDejaPorte), { path: ['atout'], message: 'Ce que vaut un Atout déjà porté suppose l’Atout du palier.' }), {
  dr: { label: 'DR atteint' },
  localisationAuChoix: { label: 'Localisation au choix', hint: 'L’attaquant choisit la Localisation des Dégâts' },
  coupCritique: { label: 'Coup Critique', hint: 'La touche est un Coup Critique d’office' },
  atout: { label: 'Atout gagné', hint: 'L’arme le gagne pour ce coup' },
  degatsSiDejaPorte: { label: 'Dégâts s’il est déjà porté' },
  atoutSiDejaPorte: { label: 'Atout s’il est déjà porté' },
}), { raison: 'le DR d’une seule attaque d’arme déclarée y gradue l’arme et la touche : aucun autre jet ne porte ces gains', ticket: 7696 });

/** Une manœuvre déclarée sur une attaque d'arme : ce qui l'ouvre, ce qu'elle ôte à la défense et ses paliers. AA 85 l.7-30 */
export const surLAttaqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  apres: enumNomme({ visee: 'un Round à viser la cible', engagement: 'un Round Engagé contre la cible' }),
  acquisAdversesSuspendus: z.literal(true).optional(),
  paliers: z.array(palierDuCoupSchema).min(1).optional(),
}), {
  apres: { label: 'Après' },
  acquisAdversesSuspendus: { label: 'Défense sans acquis', hint: 'La cible se défend sans ses Talents ni ses Augmentations de Compétence' },
  paliers: { label: 'Paliers de DR', hint: 'Cumulés, au DR du Test d’attaque' },
}), { raison: 'la déclaration d’une manœuvre sur le Test d’une attaque d’arme, que nulle autre donnée ne porte', ticket: 7696 });
