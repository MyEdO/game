import { coeurDeLaPartie, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Applique } from './faits';
import { nomDe } from './nom';
import type { Combatant } from './types';

/** CRB 038 l.31. Le risque dépend du cœur, y compris sous les blessures alternatives. */
export function plaiesOuvertesActives(cat: Catalogue): boolean {
  return coeurDeLaPartie(cat) === '5e' && regle('maladie-mode', cat) === 'full';
}

/** CRB 039 l.175. Le traitement de la plaie laisse intacts les symptômes des maladies. */
export function infectionsDePlaie(c: Combatant): number {
  return c.infectionsDePlaie ?? 0;
}

/** Retire une Infection de plaie sans modifier celles d’une maladie. CRB 039 l.175 */
export function traiterUneInfectionDePlaie(c: Combatant): Applique {
  const n = infectionsDePlaie(c);
  if (!n) return [];
  c.infectionsDePlaie = n - 1 || undefined;
  return [{ sorte: 'plaie', issue: 'traitee', nom: nomDe(c) }];
}

/** CRB 038 l.31. Une perte ultérieure, y compris d'une maladresse, réouvre le risque. */
export function panserLaPlaie(c: Combatant): Applique {
  if (!c.plaieOuverte) return [];
  delete c.plaieOuverte;
  return [{ sorte: 'plaie', issue: 'pansee', nom: nomDe(c) }];
}
