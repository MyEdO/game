/**
 * LES COMBATTANTS DE L'ÉTAT, aux chemins de `CHEMINS_DES_COMBATTANTS` (`combattantsDeLEtat.generated.ts`, dérivés du type
 * `EtatDeJeu`) : l'écriture où chaque combattant que porte un champ retenu devient ce qu'en fait une fonction. Seule
 * marche de ces chemins : la transition (`blessuresSuivies`, `transitionDuJeu.ts`) et l'élagage de la save
 * (`elaguerSave`, `persistance/save.ts`) la partagent.
 */
import type { Combatant } from '../engine/types';
import { CHEMINS_DES_COMBATTANTS } from './combattantsDeLEtat.generated';

/** Un champ de premier niveau de l'état qui porte un combattant. */
export type ChampAuxCombattants = (typeof CHEMINS_DES_COMBATTANTS)[number][0];

/** `valeur` dont chaque combattant au bout de `chemin` devient `f(combattant)` ; la MÊME référence si rien ne bouge. Un
 *  conteneur absent, ou qui n'est pas un tableau là où le chemin en attend un, est rendu tel quel : une save lue passe
 *  ici avant tout jugement de sa forme. */
function auBoutDuChemin(valeur: unknown, chemin: readonly string[], f: (c: Combatant) => Combatant): unknown {
  if (valeur == null) return valeur;
  if (!chemin.length) return f(valeur as Combatant);
  const [pas, ...reste] = chemin;
  if (pas === '[]') {
    if (!Array.isArray(valeur)) return valeur;
    const suivis = valeur.map((e) => auBoutDuChemin(e, reste, f));
    return suivis.some((e, i) => e !== valeur[i]) ? suivis : valeur;
  }
  const objet = valeur as Record<string, unknown>;
  const suivi = auBoutDuChemin(objet[pas], reste, f);
  return suivi === objet[pas] ? objet : { ...objet, [pas]: suivi };
}

/** L'écriture de `etat` où chaque combattant d'un champ que `retenu` garde devient `f(combattant)`, chemin après chemin
 *  dans l'ordre de `CHEMINS_DES_COMBATTANTS` : seuls les champs qui changent, chacun remplacé ; `f` voit chaque
 *  combattant une fois, dans cet ordre. */
export function combattantsReecrits<E extends Readonly<Record<ChampAuxCombattants, unknown>>>(
  etat: E,
  f: (c: Combatant) => Combatant,
  retenu: (champ: ChampAuxCombattants) => boolean,
): Partial<E> {
  const ecriture: Partial<Record<ChampAuxCombattants, unknown>> = {};
  for (const [champ, ...chemin] of CHEMINS_DES_COMBATTANTS) {
    if (!retenu(champ)) continue;
    const courant = champ in ecriture ? ecriture[champ] : etat[champ];
    const suivi = auBoutDuChemin(courant, chemin, f);
    if (suivi !== courant) ecriture[champ] = suivi;
  }
  return ecriture as Partial<E>;
}
