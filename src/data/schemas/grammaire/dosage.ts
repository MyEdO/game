/**
 * LE DOSAGE D'UNE MENACE PAR TAILLE (#7336) : la menace dont les doses se comptent selon la Taille du sujet, et ce que
 * comptent ses doses à chaque cran de Taille. Lu par `engine/size.ts`. CRB 040 l.11, l.15-21
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { menaceSchema } from './mecanique/tests';

/** Ce que comptent des doses à un cran de Taille : `compte` doses pour `pour` doses données. CRB 040 l.15-21 */
const dosesAuCran = nommerChamps(z.strictObject({
  compte: z.number().int().min(1),
  pour: z.number().int().min(1),
}), {
  compte: { label: 'Doses comptées' },
  pour: { label: 'Pour doses données' },
});

/** Le dosage d'une menace : ce que comptent ses doses à chaque cran de Taille du 5e (`cranCRB`), du plus petit au plus
 *  grand. CRB 040 l.11, l.15-21 */
export const dosage = nommerChamps(z.strictObject({
  menace: menaceSchema,
  parCran: z.array(dosesAuCran).length(5),
}), {
  menace: { label: 'Menace dosée', texte: { regime: 'technique' } },
  parCran: { label: 'Doses par cran de Taille', hint: 'Ce que comptent les doses à chaque cran de Taille du 5e, de Petite à Monstrueuse' },
});
