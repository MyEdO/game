import type { Jeu } from '../etat';
import type { Suite } from '../pendings/cloture';

/** Les slots de l'état dont la valeur porte une `suite` confiée (`Suite`) : chacun est un geste hors cascade. */
type PorteSuite<V> = string extends keyof V ? false : 'suite' extends keyof V ? (V extends { suite?: Suite } ? true : false) : false;
type SlotAPorteur = { [K in keyof Jeu]-?: PorteSuite<NonNullable<Jeu[K]>> extends true ? K : never }[keyof Jeu];

/**
 * Les GESTES JOUEUR hors cascade (#2689) : le slot ouvert tient la main, et porte la suite qu'on lui confie
 * jusqu'à sa clôture (sortie du document, choix de la désignation, choix du Destin). Registre EXHAUSTIF par le type : tout slot de
 * `Jeu` qui porte une `suite` y figure (`_registreExhaustif`). Un geste tenu par une étape de cascade (Test, Test
 * étendu, porte, choix) n'y figure pas : son étape est marquée `differeLaSuite`.
 */
export const PORTEURS_DE_GESTE = ['document', 'pendingDesignationHeros', 'pendingFateSave'] as const satisfies readonly SlotAPorteur[];
const _registreExhaustif: [Exclude<SlotAPorteur, (typeof PORTEURS_DE_GESTE)[number]>] extends [never] ? true : never = true;
void _registreExhaustif;

/** Le geste hors cascade ouvert, s'il y en a un. Deux à la fois n'ont pas d'ordre : ils lèvent. */
export function gesteOuvert(s: Jeu): (typeof PORTEURS_DE_GESTE)[number] | undefined {
  const ouverts = PORTEURS_DE_GESTE.filter((k) => s[k] != null);
  if (ouverts.length > 1) throw new Error(`#2689 — deux gestes ouverts ensemble (${ouverts.join(', ')}) : la suite n'aurait pas de porteur unique.`);
  return ouverts[0];
}

/** Ouvrir un geste hors cascade quand un geste l'est déjà écraserait sa suite, ou la rendrait sans porteur : lève. */
export function refuserUnSecondGeste(s: Jeu, geste: (typeof PORTEURS_DE_GESTE)[number]): void {
  const ouvert = gesteOuvert(s);
  if (ouvert) throw new Error(`#2689 — « ${geste} » s'ouvre alors que « ${ouvert} » tient la main : sa suite serait perdue.`);
}
