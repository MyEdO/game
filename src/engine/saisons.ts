/** Les saisons du calendrier. EDOC 08 l.52-59 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { saisonSchema } from '../data/schemas/grammaire/valeurs/meteo';
import { garanti } from '../lib/garanti';
import { fromDate, periodeALaDate, toDate } from './clock';

/** EDOC 08 l.52-59 */
export type Season = (typeof saisonSchema.options)[number];

/** La saison du calendrier à la minute `gameTime` : celle des saisons de `saisonSchema` dont le début (`weather.json`)
 *  est le plus récent (`periodeALaDate`). EDOC 08 l.52-59 */
export function currentSeason(gameTime: number, cat: Catalogue = catalogueDuProcessus()): Season {
  const saisons = saisonSchema.options.map((id) => ({ id, debut: garanti(entreeDe('weather', id, cat)?.debut, id, 'début de la saison du calendrier') }));
  return periodeALaDate(gameTime, saisons, cat).id;
}

/** La minute où finit la `n`-ième saison qui suit celle de `gameTime`, celle-ci à 0. EDOC 08 l.52-59 */
export function finDeSaison(gameTime: number, n: number, cat: Catalogue = catalogueDuProcessus()): number {
  const { annee: year } = toDate(gameTime, cat);
  const annees = Array.from({ length: Math.ceil((n + 1) / saisonSchema.options.length) + 1 }, (_, i) => year + i);
  const debuts = annees.flatMap((an) => saisonSchema.options.map((id) => {
    const { mois: month, jour: day } = garanti(entreeDe('weather', id, cat)?.debut, id, 'début de la saison du calendrier');
    return fromDate({ annee: an, mois: month, jour: day, heure: 0, minute: 0 }, cat);
  }));
  return garanti(debuts.filter((d) => d > gameTime).sort((a, b) => a - b)[n], String(n), 'saison à venir');
}
