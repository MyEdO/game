/**
 * DEUX COMPAGNIES DE BANC (MyEdO/game#5251, #5252) : la partie qu'un test compose crée ses deux compagnies, la première
 * tenant le groupe ; le banc du noyau comme la partie d'un hôte.
 */
import type { IdDeCompagnie } from './designations';
import type { JeuDuNoyau } from './machinerieDuNoyau';

/** Crée dans la partie de `jeu` ses deux compagnies, « Bande » puis « Candidats » ; la première tient le groupe. */
export function deuxCompagnies(jeu: () => Pick<JeuDuNoyau, 'creerLaCompagnie' | 'compagnies'>): { bande: IdDeCompagnie; candidats: IdDeCompagnie } {
  jeu().creerLaCompagnie('Bande');
  jeu().creerLaCompagnie('Candidats');
  const [bande, candidats] = jeu().compagnies.map((c) => c.id);
  return { bande, candidats };
}
