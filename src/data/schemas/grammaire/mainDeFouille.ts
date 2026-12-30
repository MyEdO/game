/**
 * LA MAIN DE DÉS d'une table de sites (`sites.json`, MyEdO/game#5215). Structure du domaine (`structureDuDomaine`).
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps } from './meta';
import { ref } from './ref';

/** La table se lit à une main de dés (`src/noyau/mainDeFouille.ts`) : un dé par fouilleur, `max` gardés ; le nombre des faces égales, puis leur face, lisent
 *  la rangée ; leur somme vaut autant d'exemplaires de `objet` que de `seuils` atteints. MyEdO/game#5215 */
export const mainDeFouilleSchema = structureDuDomaine(nommerChamps(z.strictObject({
  max: z.number().int().min(1),
  objet: ref('trapping'),
  seuils: listeSansCle(z.array(z.number().int().min(1)).min(1).refine((s) => s.every((n, i) => i === 0 || n > s[i - 1]), { message: 'seuils : du plus bas au plus haut.' })),
}), {
  max: { label: 'dés gardés' },
  objet: { label: 'objet ramassé' },
  seuils: { label: 'seuils', hint: 'La somme des dés à partir de laquelle on ramasse un exemplaire de plus' },
}), { raison: 'la main de dés d’une table de sites : leur catalogue (`sites.json`) seul la compose', ticket: 5215 });
