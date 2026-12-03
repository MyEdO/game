/**
 * MESURE des sorts NARRATIFS — ceux que `spellSupportOf` (`src/engine/spellspec.ts`) classe
 * `narratif` —, et des ops `narrative` qui PARAPHRASENT leur `desc`. Module PUR, consommé par le
 * recensement (`scripts/qc/spell-support-census.mts`), par la garde (`src/data/spell-narratifs.test.ts`)
 * et par la régénération de ses stocks (`regenerations`).
 */
import { fileURLToPath } from 'node:url';
import { spells, type SpellData } from '../../../src/data/index';
import { spellSupportOf } from '../../../src/engine/spellspec';
import { spellEffectOps } from '../../../src/engine/flowCore';
// @ts-expect-error - résolveur ESM JS (pas de types) — même convention que `vitest.config.ts`
import { resoudreProse } from '../../source/resoudre.mjs';
import type { LecteurDeLivres } from '../../source/lieux.mjs';
import type { Site } from '../../guards/lib/stock.mjs';
import { DECROISSANT, type RegenerationDeStock } from '../../guards/lib/stockDeSites.mjs';

/** Dataset qui DÉCLARE les sorts — le `fichier` de chaque entrée du stock. */
export const FICHIER_DES_SORTS = 'src/data/spells.json';

/** Les sorts narratifs, dans l'ordre de `spells.json`. */
export const sortsNarratifs = () => spells.filter((s) => spellSupportOf(s) === 'narratif');

/** Les sorts narratifs en SITES (`{ fichier, ref }`, `src/lib/stock.d.mts`) : `ref` = l'id. */
export const sitesNarratifs = (): Site[] => sortsNarratifs().map((s) => ({ fichier: FICHIER_DES_SORTS, ref: s.id }));

/** `text` d'une op `narrative` réduit à ce qui doit se lire dans la `desc` : blancs ramenés à une
 *  espace, préfixe de journal `« <label> : »` retiré (il nomme le sort, il ne cite pas la `desc`). */
const corpsNarratif = (texte: string, label: string): string => {
  const t = texte.replace(/\s+/g, ' ').trim();
  return t.startsWith(`${label} : `) ? t.slice(label.length + 3) : t;
};

type Porteur = Pick<SpellData, 'desc' | 'descRef' | 'effects'>;

/** Prose d'un porteur : le texte RÉSOLU de son `descRef` (`resoudreProse`) au lecteur `lire` (le disque par défaut,
 *  celui de la porte du Source sous test), sinon son `desc` en clair. L'adresse fait foi sous les deux formes de la
 *  donnée : DISQUE (tsx, sans `desc`) et MATÉRIALISÉE (Vite, `desc` injecté à côté du `descRef`). */
const proseDe = (p: Porteur, lire?: LecteurDeLivres['lire']): string | undefined => {
  const r = resoudreProse(p.descRef === undefined ? p : { descRef: p.descRef }, lire);
  return r.etat === 'absente' ? undefined : r.md;
};

/** Les ops `narrative` qui PARAPHRASENT : leur `text` n'est pas une sous-chaîne verbatim de la prose
 *  qui les porte (règle 5 d'`AGENTS.md`), en SITES (`ref` = l'id, une occurrence par op). Une variante
 *  n'est mesurée que si elle porte ses propres `effects`, face à sa propre prose. */
export const sitesNarratifsParaphrases = (corpus: readonly SpellData[] = spells, lire?: LecteurDeLivres['lire']): Site[] => corpus.flatMap((s) => [
  s, ...((s as { variants?: Porteur[] }).variants ?? []),
].flatMap((porteur, i) => {
  if (i > 0 && !porteur.effects) return [];
  const desc = (proseDe(porteur, lire) ?? proseDe(s, lire) ?? '').replace(/\s+/g, ' ');
  return spellEffectOps(porteur.effects)
    .filter((o) => o.op === 'narrative' && !desc.includes(corpsNarratif(o.text, s.label)))
    .map(() => ({ fichier: FICHIER_DES_SORTS, ref: s.id }));
}));

/** La RÉGÉNÉRATION de `spellNarratifStock.mjs`, sur des sites (par défaut, la mesure du dépôt). Commande :
 *  `npx tsx scripts/guards/lib/regenStock.mts scripts/data/lib/sortsNarratifs.ts [--check]`. */
export const regenerations = (
  narratifs: readonly Site[] = sitesNarratifs(),
  paraphrases: readonly Site[] = sitesNarratifsParaphrases(),
): RegenerationDeStock[] => [{
  chemin: fileURLToPath(new URL('../../guards/lib/spellNarratifStock.mjs', import.meta.url)),
  politique: DECROISSANT,
  collections: [{
    nom: 'SPELL_NARRATIF_STOCK',
    sites: narratifs,
    motif: "Un sort neuf se MÉCANISE (`effects` qui applique ses effets), il ne s'entérine pas ici.",
  }, {
    nom: 'SPELL_NARRATIF_PARAPHRASE_STOCK',
    sites: paraphrases,
    motif: 'Une op `narrative` recopie sa `desc` VERBATIM (règle 5 d’`AGENTS.md`), elle ne la paraphrase pas.',
  }],
}];
