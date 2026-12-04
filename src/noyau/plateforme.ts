/**
 * Services que le noyau demande à l'environnement d'exécution (#2817, D6) : un appel différé, l'état
 * de son jeton et la persistance d'un héros. L'hôte pose UNE plateforme (`poserLaPlateforme`) ; tout appel
 * sans plateforme posée lève.
 */
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

declare const marqueDuJeton: unique symbol;

/** Jeton d'un appel différé, rendu par `programmer` : type NOMINAL, aucune autre valeur ne s'y assigne. Minteur :
 *  `jetonNeuf`. */
export type Jeton = { readonly [marqueDuJeton]: true };

/** Un jeton neuf, distinct de tout autre par son identité. */
export const jetonNeuf = (): Jeton =>
  // eslint-disable-next-line murs/marques -- #5509 : l'unique cast de la marque de jeton — un objet gelé neuf EST le jeton, son identité seule compte.
  Object.freeze({}) as Jeton;

/** Les services d'un hôte dont l'appel différé rend des jetons `J` (en propriétés : paramètres contravariants). */
export interface PlateformeDe<J> {
  programmer: (suite: () => void, delai: number, apresDeplacement?: readonly string[]) => J;
  /** Vrai tant que l'appel du jeton n'a ni tiré ni été annulé par l'hôte. */
  enAttente: (jeton: J) => boolean;
  /** Persiste le héros `heros`, jugé sous le catalogue `cat` de la partie (MyEdO/game#5218). */
  persisterLeHeros: (heros: Combatant, cat: Catalogue) => void;
}

export type Plateforme = PlateformeDe<Jeton>;

let posee: Plateforme | null = null;

function plateforme(): Plateforme {
  if (!posee) throw new Error('Plateforme absente : le noyau a besoin d’un hôte qui l’a posée par `poserLaPlateforme` (src/noyau/plateforme.ts).');
  return posee;
}

export function poserLaPlateforme(p: Plateforme): void {
  posee = p;
}

/** Retire la plateforme posée et la rend, pour qu'on la repose. */
export function retirerLaPlateforme(): Plateforme {
  const p = plateforme();
  posee = null;
  return p;
}

export function programmer(suite: () => void, delai: number, apresDeplacement?: readonly string[]): Jeton {
  return plateforme().programmer(suite, delai, apresDeplacement);
}

export function enAttente(jeton: Jeton): boolean {
  return plateforme().enAttente(jeton);
}

export function persisterLeHeros(heros: Combatant, cat: Catalogue): void {
  plateforme().persisterLeHeros(heros, cat);
}
