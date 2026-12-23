/** Kit de TEST des dés d'une maladie : la porte les tire sur-le-champ. LDB 20 l.10-14 ; Lustria 79 l.111-126 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { rollDice, type RNG } from './dice';
import { contractDisease, differerLeTestDeFinTire, poserLeTemps, type Disease, type OuvreurDeTemps, type PorteurDeMaladies } from './disease';
import type { Applique } from './faits';
import type { Combatant, UpkeepDeferTest } from './types';

/** L'ouvreur qui tire chaque temps dû par `rng` et le pose sur-le-champ ; les entrées de la pose vont à `sortie`. */
export const auxDes = (rng: RNG, cat: Catalogue = catalogueDuProcessus(), sortie: Applique = []): OuvreurDeTemps => (p, maladieId, du) => {
  sortie.push(...poserLeTemps(p, maladieId, du.sur, rollDice(du.temps.dice, rng), auxDes(rng, cat, sortie), undefined, cat));
};

/** Ce que rend `geste`, puis les entrées des temps qu'il ouvre, tirés par `rng`. */
export function avecSesTemps(rng: RNG, cat: Catalogue, geste: (ouvrir: OuvreurDeTemps) => Applique): Applique {
  const sortie: Applique = [];
  return [...geste(auxDes(rng, cat, sortie)), ...sortie];
}

/** `defer`, où l'épreuve qu'une maladie de `c` tire tombe par `rng` et doit son Test de fin sur-le-champ. */
export const epreuvesAuxDes = (c: Combatant, rng: RNG, defer: UpkeepDeferTest, cat: Catalogue): UpkeepDeferTest => (spec) => {
  if (spec.kind !== 'epreuve-de-maladie') return defer(spec);
  const id = spec.tirage.epreuve;
  differerLeTestDeFinTire(c, id, rollDice(garanti(entreeDe('maladies', id, cat)?.epreuveTiree, id, 'épreuve tirée').die, rng), defer, cat);
};

/** La maladie `id` neuve, ses temps tirés par `rng` ; `null` hors des données. */
export function maladieAuxDes(id: string, rng: RNG, opts: { incubation?: number; duration?: number } | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Disease | null {
  const dz = contractDisease(id, opts, cat);
  if (!dz?.tempsDus) return dz;
  const porteur: PorteurDeMaladies = { id: 'porteur', label: 'Porteur', kind: 'heros', diseases: [dz] };
  auxDes(rng, cat)(porteur, id, dz.tempsDus[0]);
  return dz;
}
