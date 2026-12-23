/**
 * LES SORTES D'AMBITION (MyEdO/game#7318) : ce qu'une Ambition d'une sorte rapporte et la place qu'elle prend
 * (`sortesDAmbition.json`). LDB 05 l.793-841 ; CRB 017 l.13-25, l.68-70
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe, mecaniqueDe, REGIMES_DES_HEROS_VISES } from './mecanique';
import { nommerChamps } from './meta';
import { ref } from './ref';

const opsDuHerosPaye = executeesDe(mecaniqueDe(REGIMES_DES_HEROS_VISES).gameOp);

/** Une sorte d'Ambition sous un cœur de règles : la sorte dont elle prend la place (`aLaPlaceDe`), ce que chaque héros
 *  payé reçoit à la séance où elle avance (`auProgres`) et quand elle s'accomplit (`auSolde`), et si l'accomplie garde sa
 *  place jusqu'à la fin de la séance (`suivanteALaSeance`). LDB 05 l.795-799, l.837-841 ; CRB 017 l.23-25, l.68-70 */
export const ambitionDUnCoeurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  aLaPlaceDe: ref('sorteDAmbition').optional(),
  auProgres: opsDuHerosPaye.optional(),
  auSolde: opsDuHerosPaye,
  suivanteALaSeance: z.literal(true).optional(),
}), {
  aLaPlaceDe: { label: 'À la place de', hint: 'La sorte d’Ambition dont elle prend la place ; absente, elle a la sienne' },
  auProgres: { label: 'À la séance où elle avance', hint: 'Ce que reçoit chaque héros payé' },
  auSolde: { label: 'Une fois accomplie', hint: 'Ce que reçoit chaque héros payé' },
  suivanteALaSeance: { label: 'La suivante à la fin de la séance', hint: 'Accomplie, elle garde sa place jusqu’à la fin de la séance' },
}), { raison: 'ce que vaut une sorte d’Ambition sous un cœur de règles, que seul leur catalogue compose', ticket: 7318 });
