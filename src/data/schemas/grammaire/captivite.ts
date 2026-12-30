/**
 * LES FINS DE CAPTIVITÉ d'une faction (`factions.captifs`, MyEdO/game#5215). Structure du domaine (`structureDuDomaine`) : le
 * catalogue des factions seul la compose.
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { refs } from './ref';

/** Les Activités `voies` qui finissent la captivité, au choix de qui garde le prisonnier, la première menée par l'IA, sauf si elle les `renvoie`. */
export const finsDeCaptiviteSchema = structureDuDomaine(nommerChamps(z.strictObject({ voies: refs('activity', { min: 1 }), renvoie: z.literal(true).optional() }), {
  voies: { label: 'fins de captivité', hint: 'Les Activités qui finissent la captivité ; la première est celle que l’IA mène', texte: { regime: 'technique' } },
  renvoie: { label: 'l’IA les renvoie' },
}), { raison: 'les fins de captivité d’une faction : leur catalogue (`factions.json`) seul les compose', ticket: 5215 });
