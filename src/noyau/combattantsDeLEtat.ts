/**
 * LES COMBATTANTS DE L'ÉTAT, aux chemins de `CHEMINS_DES_COMBATTANTS` (`combattantsDeLEtat.generated.ts`, dérivés du type
 * `EtatDeJeu`) : l'écriture où chaque combattant que porte l'état, ou ce que l'écriture a remplacé depuis l'état
 * précédent, devient ce qu'en fait une fonction. Seule marche de ces chemins : la transition (`blessuresSuivies`,
 * `transitionDuJeu.ts`) et l'élagage de la save (`elaguerSave`, `persistance/save.ts`) la partagent.
 */
import type { Combatant } from '../engine/types';
import { CHEMINS_DES_COMBATTANTS } from './combattantsDeLEtat.generated';

/** Un champ de premier niveau de l'état qui porte un combattant. */
export type ChampAuxCombattants = (typeof CHEMINS_DES_COMBATTANTS)[number][0];

/** Ce que rend `f` d'un combattant qu'elle a écrit en place : il garde son objet, ses conteneurs sont neufs. */
export const ECRIT_EN_PLACE = Symbol('combattant écrit en place');

/** `valeur` dont chaque combattant au bout de `chemin` devient `f(combattant)` ; la MÊME référence si rien ne bouge. Un
 *  conteneur absent, ou qui n'est pas un tableau là où le chemin en attend un, est rendu tel quel : une save lue passe
 *  ici avant tout jugement de sa forme. `avant` est la valeur à la même position dans l'état précédent : un pas de
 *  champ est toujours descendu, un élément de tableau identique (`===`) à celui de `avant` ne l'est pas, sauf s'il est
 *  lui-même le combattant au bout : le combattant au bout d'un conteneur descendu est toujours vu. */
function auBoutDuChemin(valeur: unknown, avant: unknown, chemin: readonly string[], f: (c: Combatant) => Combatant | typeof ECRIT_EN_PLACE): unknown {
  if (valeur == null) return valeur;
  if (!chemin.length) return f(valeur as Combatant);
  const [pas, ...reste] = chemin;
  if (pas === '[]') {
    if (!Array.isArray(valeur)) return valeur;
    const precedents: readonly unknown[] = Array.isArray(avant) ? avant : [];
    const suivis = valeur.map((e, i) => (reste.length && e === precedents[i] ? e : auBoutDuChemin(e, precedents[i], reste, f)));
    return suivis.some((e, i) => e !== valeur[i]) ? suivis.map((e, i) => (e === ECRIT_EN_PLACE ? valeur[i] : e)) : valeur;
  }
  const objet = valeur as Record<string, unknown>;
  const suivi = auBoutDuChemin(objet[pas], (avant as Record<string, unknown> | null | undefined)?.[pas], reste, f);
  return suivi === objet[pas] ? objet : { ...objet, ...(suivi === ECRIT_EN_PLACE ? {} : { [pas]: suivi }) };
}

/** L'écriture de `etat` où chaque combattant devient `f(combattant)`, ou celui que `f` a écrit en place (`ECRIT_EN_PLACE`), chemin après chemin dans l'ordre de
 *  `CHEMINS_DES_COMBATTANTS` : seuls les champs qui changent, chacun remplacé. Sans `avant`, `f` voit chaque combattant
 *  une fois, dans cet ordre ; avec `avant`, l'état précédent, `f` ne voit que les combattants des champs de premier
 *  niveau que `etat` a remplacés, hors ceux d'un élément de tableau intermédiaire identique à celui de la même
 *  position dans `avant`. */
export function combattantsReecrits<E extends Readonly<Record<ChampAuxCombattants, unknown>>>(
  etat: E,
  f: (c: Combatant, champ: ChampAuxCombattants) => Combatant | typeof ECRIT_EN_PLACE,
  avant?: E,
): Partial<Pick<E, ChampAuxCombattants>> {
  const ecriture: Partial<Record<ChampAuxCombattants, unknown>> = {};
  for (const [champ, ...chemin] of CHEMINS_DES_COMBATTANTS) {
    const courant = champ in ecriture ? ecriture[champ] : etat[champ];
    if (avant && courant === avant[champ]) continue;
    const suivi = auBoutDuChemin(courant, avant?.[champ], chemin, (c) => f(c, champ));
    if (suivi !== courant) ecriture[champ] = suivi;
  }
  return ecriture as Partial<Pick<E, ChampAuxCombattants>>;
}

/** L'écriture de `etat` où `f` a muté EN PLACE chaque combattant qu'elle dit changé (`ECRIT_EN_PLACE`). `avant` comme
 *  `combattantsReecrits`. */
export const combattantsMutes = <E extends Readonly<Record<ChampAuxCombattants, unknown>>>(etat: E, f: (c: Combatant) => boolean, avant?: E): Partial<Pick<E, ChampAuxCombattants>> =>
  combattantsReecrits(etat, (c) => (f(c) ? ECRIT_EN_PLACE : c), avant);
