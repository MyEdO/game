/** LES PARASITES d'une maladie (`maladies.json`, `parasite`) : le poison qui les éprouve. Lustria 79 l.169 */
import type { Disease, PorteurDeMaladies } from './disease';
import type { Applique } from './faits';
import { entreeDeDureeDeMaladie } from './faitsDeMaladie';
import { MINUTES_PER_DAY } from './clock';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { bonus } from './characteristics';

/** L'Endurance du parasite de `dz`, quand le poison l'a tenu autant de Rounds qu'il a de Bonus d'Endurance. Lustria 79 l.169 */
export function parasiteEprouve(dz: Disease, cat: Catalogue): number | undefined {
  const parasite = dz.roundsDePoison && entreeDe('maladies', dz.id, cat)?.parasite;
  if (!parasite) return undefined;
  const endurance = garanti(entreeDe('creatures', parasite.id, cat)?.char.endurance ?? undefined, parasite.id, 'Endurance du parasite');
  return dz.roundsDePoison! >= bonus(endurance) ? endurance : undefined;
}

/** Le parasite de la maladie `maladieId` de `p` est mort : elle guérit le lendemain. Mute `p`. Lustria 79 l.169 */
export function tuerLeParasite(p: PorteurDeMaladies, maladieId: string): Applique {
  const dz = p.diseases?.find((d) => d.id === maladieId);
  if (dz?.roundsDePoison === undefined) return [];
  delete dz.roundsDePoison;
  dz.fin = 'echeance';
  dz.minutesLeft = MINUTES_PER_DAY;
  dz.durationMinutes = MINUTES_PER_DAY;
  return [entreeDeDureeDeMaladie(p, dz.id, 1)];
}
