// MyEdO/game#7142
import type { Visite } from '../../hotes/pions/pageDeCampagne';
import { garanti } from '../../src/lib/garanti';
import adresses from './adresses.json';
import arrivees from './arrivees-quartiers.json';

const { scenario, ville } = arrivees;
/** La visite 3D où mène chaque lieu de la carte, et chaque service d'un lieu (`<lieu>/<service>`). */
export const visites = new Map<string, Visite>();
for (const [lieu, vue] of Object.entries(arrivees.vues)) visites.set(lieu, { scenario, ville, vue });
/** La visite qui ouvre la ville. */
export const accueil: Visite = garanti(visites.get(arrivees.accueil), arrivees.accueil, 'vue d’accueil de la ville');
for (const adresse of adresses) {
  if (!adresse.lieu) continue;
  const visite = { scenario, ville, adresse: adresse.id, vue: adresse.vue ?? accueil.vue };
  if (adresse.service) visites.set(`${adresse.lieu}/${adresse.service}`, visite);
  if (!(adresse.lieu in arrivees.vues) && (!adresse.service || !visites.has(adresse.lieu))) visites.set(adresse.lieu, visite);
}
const PLACE = 'marktplatz/marktplatz';
/** La visite à pied depuis l'écran titre, au milieu de la Marktplatz. MyEdO/game#7254 */
export const arrivee: Visite = garanti(visites.get(PLACE), PLACE, 'visite de la place');
