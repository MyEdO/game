/**
 * LES RÈGLES D'UNE SUITE QUI JOUE UNE PARTIE (#5081) : la règle réglée recompose le catalogue de la partie branchée
 * sous sa composition (`composer`), comme l'hôte le recompose ; sans partie branchée, elle se pose hors partie (`setRule`).
 */
import { resetRule, setRule, type RegleOptionnelleId } from '../engine/policy';
import type { ValeurDeRegle } from '../data/schemas/_ids.generated';
import { jeuBranche, type Branchement } from './branchement';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ProfilDeVoyage } from '../engine/travelStages';
import { avecLArrivee, avecLesProfils } from '../engine/profilsDeVoyageDeTest.testkit';
import { garanti } from '../lib/garanti';

/** Le catalogue `catalogue` posé dans l'état de la partie branchée `b`, comme `Partie.recomposer` le pose. */
const recomposer = (b: Branchement, catalogue: Catalogue): void => (b.set as (patch: { catalogue: Catalogue }) => void)({ catalogue });

/** Règle la règle `id` à `valeur` dans le catalogue de la partie branchée, sur les documents qu'il porte déjà. */
export function reglerLaPartie<I extends RegleOptionnelleId>(id: I, valeur: ValeurDeRegle[I]): void {
  const b = jeuBranche();
  if (!b) return setRule(id, valeur);
  const { composition } = b.get().catalogue;
  recomposer(b, composer(bibliothequeDe(b.get().catalogue), { ...composition, regles: { ...composition.regles, [id]: valeur } }));
}

/** Retire la règle `id` du catalogue de la partie branchée, s'il la règle. */
export function retablirLaPartie(id: RegleOptionnelleId): void {
  const b = jeuBranche();
  if (!b) return resetRule(id);
  const { composition } = b.get().catalogue;
  const { [id]: retiree, ...reste } = composition.regles;
  if (retiree !== undefined) recomposer(b, composer(bibliothequeDe(b.get().catalogue), { ...composition, regles: reste }));
}

/** Allume la règle « Voyage par Étapes » dans la partie branchée, sous les profils de voyage de la fixture
 *  (`avecLesProfils`) : l'Empire par défaut, sans Test au départ. */
export function allumerLesEtapes(): void {
  reglerLaPartie('voyage-etapes', true);
  const b = garanti(jeuBranche(), 'voyage-etapes', 'partie branchée');
  recomposer(b, avecLesProfils(b.get().catalogue));
}

/** Pose la Phase d'arrivée `arrivee` à chaque profil de voyage de la partie branchée (`avecLArrivee`). */
export function poserLArrivee(arrivee: ProfilDeVoyage['arrivee']): void {
  const b = garanti(jeuBranche(), 'voyage-etapes', 'partie branchée');
  recomposer(b, avecLArrivee(b.get().catalogue, arrivee));
}
