import { cleDesLibelles, baseDe, cleFiltree } from './cle-d-espace';
import type { CleLue } from './cle-d-espace';

/** La clé d'une lecture : l'inverse de `lireCleDEspace`. */
export function cleDeLaLecture(lue: CleLue): string {
  const cle = lue.filtre ? cleFiltree(baseDe(lue), lue.filtre) : baseDe(lue);
  return lue.libelles ? cleDesLibelles(cle, lue.libelles) : cle;
}
