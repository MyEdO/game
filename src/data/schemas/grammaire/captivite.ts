/**
 * LES FINS DE CAPTIVITÉ d'une faction (`factions.captifs`, MyEdO/game#5215). Le
 * catalogue des factions seul les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { refs } from './ref';

/** Les Activités `voies` qui finissent la captivité, au choix de qui garde le prisonnier, la première menée par l'IA, sauf si elle les `renvoie`. */
export const finsDeCaptiviteSchema = nommerChamps(z.strictObject({ voies: refs('activity', { min: 1 }), renvoie: z.literal(true).optional() }), {
  voies: { label: 'fins de captivité', hint: 'Les Activités qui finissent la captivité ; la première est celle que l’IA mène', texte: { regime: 'technique' } },
  renvoie: { label: 'l’IA les renvoie' },
});
