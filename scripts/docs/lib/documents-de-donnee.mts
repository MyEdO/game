/** Les documents de donnée du commun, et les paquets qu'on leur joint : leur liste, leur nom, leur contenu. */
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { listerArbre } from '../../guards/lib/lister.mjs';
import { paquetsDuCommun } from '../../guards/lib/paquetsDuCommun.mjs';
import type { RacineDocument } from '../../../src/data/schemas/types';

/** Le dossier des documents de donnée : ses `*.json`, sans ses sous-dossiers. */
export const RACINE_DES_DONNEES: RacineDocument = 'src/data';
/** La racine documentaire des paquets de scène, où leurs defs vivent. */
export const RACINE_DES_PAQUETS: RacineDocument = 'src/scenes';

export type Document = { readonly racine: RacineDocument; readonly chemin: string; readonly nom: string };

/** Le NOM d'un document, son basename : une def de `src/scenes` déclare un chemin relatif à sa racine. */
export const nomDeDocument = (file: string): string => file.split(/[\\/]/).pop() ?? file;

/** Les documents de `RACINE_DES_DONNEES`, puis les `paquets` ; chemins POSIX relatifs à la racine du dépôt. */
export function listerDocuments(root: string, paquets: readonly string[] = paquetsDuCommun(root)): Document[] {
  const donnees = listerArbre(join(root, RACINE_DES_DONNEES), {
    descendre: () => false,
    filtre: (r) => r.endsWith('.json') && !basename(r).startsWith('_'),
  });
  return [
    ...donnees.map((nom) => ({ racine: RACINE_DES_DONNEES, chemin: `${RACINE_DES_DONNEES}/${nom}`, nom })),
    ...paquets.map((chemin) => ({ racine: RACINE_DES_PAQUETS, chemin, nom: basename(chemin) })),
  ];
}

/** Les documents de `listerDocuments`, et leur contenu par nom. */
export function lireDocuments(root: string, paquets?: readonly string[]) {
  const docs = listerDocuments(root, paquets);
  const brutParNom: ReadonlyMap<string, unknown> = new Map(docs.map((d) => [d.nom, JSON.parse(readFileSync(join(root, d.chemin), 'utf8')) as unknown]));
  return { docs, brutParNom };
}
