/**
 * MESURE des sorts NARRATIFS : ceux que `spellSupportOf` (`src/engine/spellspec.ts`) classe `narratif`. Module PUR,
 * consommé par le recensement (`scripts/qc/spell-support-census.mts`), par la garde (`src/data/spell-narratifs.test.ts`)
 * et par la régénération du stock des sorts narratifs (`regenerations`).
 */
import { fileURLToPath } from 'node:url';
import { spells } from '../../../src/data/index';
import { spellSupportOf } from '../../../src/engine/spellspec';
import type { Site } from '../../guards/lib/stock.mjs';
import { DECROISSANT, type RegenerationDeStock } from '../../guards/lib/stockDeSites.mjs';

/** Dataset qui DÉCLARE les sorts — le `fichier` de chaque entrée du stock. */
export const FICHIER_DES_SORTS = 'src/data/spells.json';

/** Les sorts narratifs, dans l'ordre de `spells.json`. */
export const sortsNarratifs = () => spells.filter((s) => spellSupportOf(s) === 'narratif');

/** Les sorts narratifs en SITES (`{ fichier, ref }`, `src/lib/stock.d.mts`) : `ref` = l'id. */
export const sitesNarratifs = (): Site[] => sortsNarratifs().map((s) => ({ fichier: FICHIER_DES_SORTS, ref: s.id }));

/** La RÉGÉNÉRATION de `spellNarratifStock.mjs`, sur des sites (par défaut, la mesure du dépôt). Commande :
 *  `npx tsx scripts/guards/lib/regenStock.mts scripts/data/lib/sortsNarratifs.ts [--check]`. */
export const regenerations = (narratifs: readonly Site[] = sitesNarratifs()): RegenerationDeStock[] => [{
  chemin: fileURLToPath(new URL('../../guards/lib/spellNarratifStock.mjs', import.meta.url)),
  politique: DECROISSANT,
  collections: [{
    nom: 'SPELL_NARRATIF_STOCK',
    sites: narratifs,
    motif: "Un sort neuf se MÉCANISE (`effects` qui applique ses effets), il ne s'entérine pas ici.",
  }],
}];
