import type { Finding } from './commentPoison.mjs';

/** Le juge des renvois morts d'un arbre : les fichiers de script que ses commentaires nomment et qu'il n'a pas. */
export function jugeDesRenvois(arbre: {
  chemins: Iterable<string>;
  corpus: Iterable<{ text: string }>;
  estInstalle: (paquet: string) => boolean;
}): (rel: string, contenu: string) => Finding[];
