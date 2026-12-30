/** Les jugements de composition que partagent les workers d'un lancement de la suite (`partagerLesJugements`), un fichier
 *  vide par composition jugée dans le dossier `dossier` du lancement (`VARIABLE_JUGEMENTS`, `scripts/test/partition.mjs`), effacé
 *  avec lui : le code et la bibliothèque y sont les mêmes d'un worker à l'autre. MyEdO/game#5041 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JugementsPartages } from './hote/jugementsPartages';

export function jugementsSurDisque(dossier: string): JugementsPartages {
  const fichier = (cle: string): string => join(dossier, createHash('sha256').update(cle).digest('hex'));
  return {
    deja: (cle) => existsSync(fichier(cle)),
    retenir(cle) {
      mkdirSync(dossier, { recursive: true });
      writeFileSync(fichier(cle), '');
    },
  };
}
