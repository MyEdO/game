import { FAMILLES_DE_COUCHES } from './_registry.generated';
import type { CoucheDePaysage } from './types';
import type { IdDeCoucheGenere } from '../paysages.generated';

export type { CoucheDePaysage } from './types';

/** L'id d'une couche de paysage : union générée depuis les defs (`npm run gen`). */
export type IdDeCouche = IdDeCoucheGenere;

/** Le libellé de chaque couche du registre, par id : les valeurs du nœud `idDeCoucheSchema` (`schemas/grammaire/valeurs/motifs.ts`). */
export const LIBELLES_DES_COUCHES = Object.fromEntries(FAMILLES_DE_COUCHES.flat().map((c) => [c.id, c.label])) as Readonly<Record<IdDeCouche, string>>;

/** Lookup par id, table dérivée du registre. */
export const COUCHES_DE_PAYSAGE: Record<string, CoucheDePaysage> = Object.fromEntries(FAMILLES_DE_COUCHES.flat().map((c) => [c.id, c]));
