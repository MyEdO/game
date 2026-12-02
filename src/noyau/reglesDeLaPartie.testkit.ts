/**
 * LES RÈGLES D'UNE SUITE QUI JOUE UNE PARTIE (#5081) : la règle réglée recompose le catalogue de la partie branchée
 * sous sa composition (`composer`), comme l'hôte le recompose ; sans partie branchée, elle se pose hors partie (`setRule`).
 */
import { resetRule, setRule, type RegleOptionnelleId } from '../engine/policy';
import type { ValeurDeRegle } from '../data/schemas/_ids.generated';
import { jeuBranche, type Branchement } from './branchement';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Le catalogue `catalogue` posé dans l'état de la partie branchée `b`, comme `Partie.recomposer` le pose. */
const recomposer = (b: Branchement, catalogue: Catalogue): void => (b.set as (patch: { catalogue: Catalogue }) => void)({ catalogue });

/** Règle la règle `id` à `valeur` dans le catalogue de la partie branchée. */
export function reglerLaPartie<I extends RegleOptionnelleId>(id: I, valeur: ValeurDeRegle[I]): void {
  const b = jeuBranche();
  if (!b) return setRule(id, valeur);
  const { composition } = b.get().catalogue;
  recomposer(b, composer(BIBLIOTHEQUE, { ...composition, regles: { ...composition.regles, [id]: valeur } }));
}

/** Retire la règle `id` du catalogue de la partie branchée, s'il la règle. */
export function retablirLaPartie(id: RegleOptionnelleId): void {
  const b = jeuBranche();
  if (!b) return resetRule(id);
  const { composition } = b.get().catalogue;
  const { [id]: retiree, ...reste } = composition.regles;
  if (retiree !== undefined) recomposer(b, composer(BIBLIOTHEQUE, { ...composition, regles: reste }));
}
