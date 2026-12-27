/**
 * Les TÉNÈBRES que tient la règle d'un lieu (`regles.json › tenebres`) : le Test de qui y court sans voir où il met les
 * pieds (`course`) et ce que subit le porteur de la seule lumière (`seulPorteur`). Lu par `noyau/tenebres.ts`.
 * LSS 38 l.47, l.76
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { flowSchema, passifsDe } from './mecanique/opsRecursives';
import { structureDuDomaine } from './interne/domaine';

export const tenebresSchema = structureDuDomaine(nommerChamps(z.strictObject({
  course: flowSchema,
  seulPorteur: passifsDe(),
}), {
  course: { label: 'Course à l’aveugle', hint: 'Joué sur qui Court ou Charge jusqu’à une case qu’il ne voit pas' },
  seulPorteur: { label: 'Porteur de la seule lumière', hint: 'Ce qu’il subit tant qu’aucune autre n’éclaire la scène ; une lumière dirigée l’épargne' },
}), { raison: 'l’obscurité d’un lieu, que seule la règle qui le décrit compose', ticket: 7490 });
export type Tenebres = z.output<typeof tenebresSchema>;
