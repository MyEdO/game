/** Ce que l'écran d'un choix dit de ce qu'il offre : une entrée du catalogue, une compagnie à mener. MyEdO/game#5215 ; MyEdO/game#6587 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { idDeCoucheSchema } from './valeurs/motifs';

const rang = z.int().positive();
const nomCourt = z.string().min(1);
const propos = z.string().min(1);
const figures = refs('creature', { min: 1 });
const LIBELLES = { nomCourt: { label: 'nom sous l’écu', texte: { regime: 'designation' } }, propos: { label: 'propos', texte: { regime: 'narration' } }, rang: { label: 'rang' } } as const;

/** Ce que l'écran qui offre une compagnie en dit au joueur : son nom sous l'écu, son propos, son rang parmi celles qu'il
 *  offre, et les créatures qu'elle engage plus tard, montrées avec sa bande (`figures`). MyEdO/game#5215 */
export const presentationDeCompagnieSchema = nommerChamps(
  z.strictObject({ nomCourt, propos, rang, figures: figures.optional() }),
  { ...LIBELLES, figures: { label: 'créatures à venir' } },
);

/** Ce que l'écran d'un choix important montre de l'entrée : son rang parmi celles qu'il offre, son nom quand son libellé la distingue d'une autre sorte, son `nomCourt` sous son écu, sa gravure, ce qu'il en dit au joueur, les créatures qui s'y tiennent avec lui, ou la carrière sous laquelle il s'y voit né de cette race. */
export const presentationDuChoixSchema = nommerChamps(
  z.strictObject({ rang, nom: z.string().min(1).optional(), nomCourt: nomCourt.optional(), gravure: idDeCoucheSchema, propos, figures: figures.optional(), carriere: ref('career').optional() }),
  { ...LIBELLES, nom: { label: 'nom', texte: { regime: 'designation' } }, gravure: { label: 'gravure' }, figures: { label: 'figures' }, carriere: { label: 'carrière' } },
);
export type PresentationDuChoix = z.infer<typeof presentationDuChoixSchema>;
