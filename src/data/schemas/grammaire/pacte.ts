/** LE SOMBRE PACTE : ce qu'une règle y ajoute aux personnages de certains Groupes. HEPG 48 l.29 */
import { z } from 'zod';
import { triggeredEffectSchema } from './mecanique/declarationsRecursives';
import { nommerChamps } from './meta';
import { refs } from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { chaosAlignSchema, effetDurableSchema } from './valeurs/enums';

/** Ce que la règle du Sombre Pacte ajoute à certains Groupes. */
export const faveurDuPacteSchema = nommerChamps(z.strictObject({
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
});
