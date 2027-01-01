/** LE COFFRE D'UNE BANDE au tour de campagne (`ReglageDuTour.coffre`, MyEdO/game#5215). */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { refs } from './ref';

const part = z.int().min(0).max(100);

const pillageDuCoffreSchema = nommerChamps(z.strictObject({ bataille: part, repaire: part }), {
  bataille: { label: 'à qui la bat (%)' },
  repaire: { label: 'à qui prend son repaire (%)' },
});

/** Les objets qu'une bande garde à son coffre, et ce qu'on lui en pille. */
export const reglageDuCoffreSchema = nommerChamps(z.strictObject({ objets: refs('trapping'), pillage: pillageDuCoffreSchema }), {
  objets: { label: 'objets gardés' },
  pillage: { label: 'part pillée' },
});
