/**
 * DEUX COMPAGNIES DE BANC (MyEdO/game#5251, #5252, #5474) : la compagnie du groupe, née avec l'état, et une autre que
 * la partie qu'un test compose crée ; le banc du noyau comme la partie d'un hôte.
 */
import type { IdDeCompagnie } from './designations';
import type { JeuDuNoyau } from './machinerieDuNoyau';

/** Crée dans la partie de `jeu` la compagnie « Candidats » : `bande` est la compagnie du groupe, `candidats` la créée. */
export function deuxCompagnies(jeu: () => Pick<JeuDuNoyau, 'creerLaCompagnie' | 'compagnies' | 'compagnieDuGroupe'>): { bande: IdDeCompagnie; candidats: IdDeCompagnie } {
  jeu().creerLaCompagnie('Candidats');
  const { compagnies, compagnieDuGroupe } = jeu();
  return { bande: compagnieDuGroupe, candidats: compagnies[compagnies.length - 1].id };
}
