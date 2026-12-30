/**
 * LE COFFRE D'UNE BANDE au tour de campagne (`ReglageDuTour.coffre`, MyEdO/game#5215). Structures du domaine (`structureDuDomaine`) : le
 * réglage du tour seul les compose.
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { refs } from './ref';

const part = z.int().min(0).max(100);

const pillageDuCoffreSchema = structureDuDomaine(nommerChamps(z.strictObject({ bataille: part, repaire: part }), {
  bataille: { label: 'à qui la bat (%)' },
  repaire: { label: 'à qui prend son repaire (%)' },
}), { raison: 'les parts pillées du coffre : le réglage du coffre seul les compose', ticket: 5215 });

/** Les objets qu'une bande garde à son coffre, et ce qu'on lui en pille. */
export const reglageDuCoffreSchema = structureDuDomaine(nommerChamps(z.strictObject({ objets: refs('trapping'), pillage: pillageDuCoffreSchema }), {
  objets: { label: 'objets gardés' },
  pillage: { label: 'part pillée' },
}), { raison: 'le coffre des bandes : le réglage du tour seul le compose', ticket: 5215 });
