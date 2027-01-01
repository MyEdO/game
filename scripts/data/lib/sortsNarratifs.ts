/**
 * MESURE des sorts NARRATIFS — ceux que `spellSupportOf` (`src/engine/spellspec.ts`) classe
 * `narratif` —, et des ops `narrative` qui PARAPHRASENT leur `desc`. Module PUR, consommé par le
 * recensement (`scripts/qc/spell-support-census.mts`) et par la garde (`src/data/spell-narratifs.test.ts`),
 * qui refuse tout sort narratif et toute paraphrase.
 */
import { spells, type SpellData } from '../../../src/data/index';
import { opsDuSort, spellSupportOf } from '../../../src/engine/spellspec';
// @ts-expect-error - résolveur ESM JS (pas de types) — même convention que `vitest.config.ts`
import { resoudreProse } from '../../source/resoudre.mjs';
import { aligner, unitesDuTexte } from '../../../src/data/schemas/source/decoupe/unites';
import type { LecteurDeLivres } from '../../source/lieux.mjs';
import type { Site } from '../../guards/lib/stock.mjs';

/** Le dataset qui déclare les sorts : le `fichier` de chaque site. */
const FICHIER_DES_SORTS = 'src/data/spells.json';

/** Les sorts narratifs, dans l'ordre de `spells.json`. */
export const sortsNarratifs = () => spells.filter((s) => spellSupportOf(s) === 'narratif');

/** `text` d'une op `narrative` réduit à ce qui doit se lire dans la `desc` : blancs ramenés à une
 *  espace, préfixe de journal `« <label> : »` retiré (il nomme le sort, il ne cite pas la `desc`). */
const corpsNarratif = (texte: string, label: string): string => {
  const t = texte.replace(/\s+/g, ' ').trim();
  return t.startsWith(`${label} : `) ? t.slice(label.length + 3) : t;
};

type Porteur = Pick<SpellData, 'desc' | 'descRef' | 'effects' | 'surincantation'>;

/** Prose d'un porteur : le texte RÉSOLU de son `descRef` (`resoudreProse`) au lecteur `lire` (le disque par défaut,
 *  celui de la porte du Source sous test), sinon son `desc` en clair. L'adresse fait foi sous les deux formes de la
 *  donnée : DISQUE (tsx, sans `desc`) et MATÉRIALISÉE (Vite, `desc` injecté à côté du `descRef`). */
const proseDe = (p: Porteur, lire?: LecteurDeLivres['lire']): string | undefined => {
  const r = resoudreProse(p.descRef === undefined ? p : { descRef: p.descRef }, lire);
  return r.etat === 'absente' ? undefined : r.md;
};

/** Les ops `narrative` qui PARAPHRASENT : leur `text` n'est pas une sous-chaîne de la prose qui les porte (règle 5
 *  d'`AGENTS.md`), à l'emphase et à la typographie près (`aligner`), en SITES (`ref` = l'id, une occurrence par op). Une variante
 *  n'est mesurée que si elle porte ses propres `effects`, face à sa propre prose. */
export const sitesNarratifsParaphrases = (corpus: readonly SpellData[] = spells, lire?: LecteurDeLivres['lire']): Site[] => corpus.flatMap((s) => [
  s, ...((s as { variants?: Porteur[] }).variants ?? []),
].flatMap((porteur, i) => {
  if (i > 0 && !porteur.effects) return [];
  const prose = unitesDuTexte(proseDe(porteur, lire) ?? proseDe(s, lire) ?? '');
  return opsDuSort(porteur)
    .filter((o) => o.op === 'narrative' && !aligner(unitesDuTexte(corpsNarratif(o.texte, s.label)), prose))
    .map(() => ({ fichier: FICHIER_DES_SORTS, ref: s.id }));
}));
