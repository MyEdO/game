/** Ce que partagent les workers d'un lancement de la suite, dans le dossier du lancement (`VARIABLE_PARTAGE`,
 *  `scripts/test/partition.mjs`), effacé avec lui : le code et la bibliothèque y sont les mêmes d'un worker à l'autre. MyEdO/game#5041 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JugementsPartages } from './jugementsPartages';

/** Les textes partagés d'une sorte, chacun sous sa clé. */
export interface PartageSurDisque {
  lire(cle: string): string | undefined;
  poser(cle: string, texte: string): void;
}

/** Le partage que tient le dossier `dossier`. */
export function partageDuDossier(dossier: string): PartageSurDisque {
  const fichier = (cle: string): string => join(dossier, createHash('sha256').update(cle).digest('hex'));
  return {
    lire: (cle) => (existsSync(fichier(cle)) ? readFileSync(fichier(cle), 'utf8') : undefined),
    poser(cle, texte) {
      mkdirSync(dossier, { recursive: true });
      const brouillon = `${fichier(cle)}.${randomUUID()}`;
      writeFileSync(brouillon, texte);
      renameSync(brouillon, fichier(cle));
    },
  };
}

/** Le dossier que le lanceur de la suite ouvre à ses workers, hors de l'arbre ; absent hors de lui. */
const dossierDuLancement = (): string | undefined => process.env.WFRP_TESTS_PARTAGE;
export const CONTRATS_DE_DERIVATION = [{ fonction: dossierDuLancement, namespace: '/tmp' }];

/** Le partage de la sorte `sorte` du lancement ; `null` hors du lanceur de la suite. */
export function partageSurDisque(sorte: string): PartageSurDisque | null {
  const dossier = dossierDuLancement();
  return dossier ? partageDuDossier(join(dossier, sorte)) : null;
}

/** Les jugements de composition (`partagerLesJugements`) que tient le partage `p`, un texte vide par composition jugée. */
export const jugementsDuPartage = (p: PartageSurDisque): JugementsPartages => ({ deja: (cle) => p.lire(cle) !== undefined, retenir: (cle) => p.poser(cle, '') });
