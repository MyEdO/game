/**
 * Marche PARTAGÉE des `skills[].spec` / `talents[].spec` d'une entrée de catalogue (créature, niveau
 * de Carrière, espèce) et bornage du périmètre « livre EXTRAIT dans `Source/` » (#1342 L2-a).
 *
 * UNE implémentation, DEUX consommateurs de la marche : la migration `scripts/migrations/
 * 2026-08-23-specs-livres-autorises.mjs` et la garde `src/data/specsNommees.testkit.ts`.
 * Une marche dupliquée entre le geste et sa garde, c'est une garde qui mesure autre chose que le geste.
 *
 * Module ESM chargé par Node nu — typé par `skillSpecWalk.d.mts`. Le Source s'y lit au lecteur du disque (`LECTEUR_DU_DISQUE`,
 * `scripts/source/lieux.mjs`) ; le repli des libellés vient de `src/lib/normalize.ts`.
 */
import { LECTEUR_DU_DISQUE } from '../../source/lieux.mjs';
import { norm } from '../../../src/lib/normalize.ts';

/** Sentinelle « (Au choix) » : un emplacement de spéc, pas une spéc. */
export function isSentinel(s) {
  return norm(s) === 'au choix';
}

/**
 * Le tableau `of` d'un `{ pick, of }` PROLONGE son porteur : ses branches sont des références du
 * MÊME champ (`skills`). Toute autre clé-tableau ouvre un nouveau porteur, tout autre objet le ferme.
 */
const porteurDe = (k, v, arrKey) => (Array.isArray(v) ? (k === 'of' ? arrKey : k) : null);

/**
 * Visite tout nœud `{ id, spec?, choix? }` vivant sous un tableau `arrName` de `entry` (branches d'un
 * `{ pick, of }` comprises). `visit(node)` reçoit le nœud MUTABLE. `arrName` PARAMÈTRE le porteur :
 * `skills` (défaut) ou `talents` — même marche, même vocabulaire de nœud (#1457 B1).
 */
export function walkSkillRefs(entry, visit, arrName = 'skills') {
  const walk = (node, arrKey) => {
    if (Array.isArray(node)) return node.forEach((x) => walk(x, arrKey));
    if (!node || typeof node !== 'object') return;
    if (arrKey === arrName && typeof node.id === 'string') visit(node);
    for (const [k, v] of Object.entries(node)) walk(v, porteurDe(k, v, arrKey));
  };
  walk(entry, null);
}

/** Le tableau `skills` PORTEUR d'un nœud donné, pour un retrait par `splice` (jamais `delete`). */
export function skillArraysOf(entry) {
  const out = [];
  const walk = (node, arrKey) => {
    if (Array.isArray(node)) {
      if (arrKey === 'skills') out.push(node);
      return node.forEach((x) => walk(x, arrKey));
    }
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) walk(v, porteurDe(k, v, arrKey));
  };
  walk(entry, null);
  return out;
}

/**
 * Ids des livres dont l'extraction EXISTE au lecteur du disque (`LECTEUR_DU_DISQUE`, `books.json#dir` dont le dossier porte des
 * chapitres). Le `dir` seul ne suffit pas : un clone sans `Source/` rendrait le périmètre vide en silence — d'où
 * `dirManquant`, la contre-mesure du même passage. Une lecture refusée lève.
 * @param {readonly { id: string, dir?: string | null }[]} books
 */
export function extractedBooks(books) {
  const extraits = new Set();
  const dirManquant = [];
  for (const b of books) {
    if (!b.dir) continue;
    if (LECTEUR_DU_DISQUE.chapitres(b.id).length) extraits.add(b.id);
    else dirManquant.push(b.id);
  }
  return { extraits, dirManquant };
}
