/** LE SOMBRE PACTE : ce qu'une règle y ajoute aux personnages de certains Groupes. HEPG 48 l.29 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { triggeredEffectSchema } from './mecanique/opsRecursives';
import { nommerChamps } from './meta';
import { refs } from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { chaosAlignSchema, effetDurableSchema } from './valeurs/enums';

export const faveurDuPacteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }),
  skills: refs('skill', { min: 1 }),
  dr: z.number().int().positive(),
  align: chaosAlignSchema,
  effet: effetDurableSchema,
  effects: z.array(triggeredEffectSchema).min(1),
}), {
  onlyGroups: { label: 'Groupes', texte: { regime: 'technique' } },
  skills: { label: 'Compétences', hint: 'Les Compétences dont la relance reçoit la faveur' },
  dr: { label: 'DR de la relance' },
  align: { label: 'Puissance du Chaos', hint: 'Celle dont vient le Point de Corruption du Pacte' },
  effet: { label: 'effet durable', hint: 'Ce que le Pacte laisse au personnage' },
  effects: { label: 'Effets déclenchés' },
}), { raison: 'ce que la règle du Sombre Pacte ajoute à certains Groupes : seule une règle le déclare', ticket: 7494 });
