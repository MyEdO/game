// Types de `livreForge.testkit.mjs` pour ses consommateurs TypeScript — même convention que `porteDuSource.d.mts`.
import type { LecteurDesFolios } from '../../source/lieux.mjs';

/** Les livres `livres` (dossier du registre → nom de fichier → texte) posés sous une racine jetable. */
export function livresForges(livres: Record<string, Record<string, string>>): { racine: string; lecteur: Readonly<LecteurDesFolios>; effacer: () => void };
/** `fn` joué au lecteur des livres forgés `livres`, effacés ensuite. */
export function avecLivresForges<T>(livres: Record<string, Record<string, string>>, fn: (lecteur: Readonly<LecteurDesFolios>) => T): T;
