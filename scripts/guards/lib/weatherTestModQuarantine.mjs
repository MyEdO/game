// QUARANTAINE d'import du CANAL de la météo (EDOC 052 l.33, #341 ; MDG 63 l.26, #1936 ; #6655). Les étages
// propriétaires de son LECTEUR vivent dans deux couches (`src/engine`, `src/noyau`) qu'aucun dossier
// `interne/` ne regroupe (#2724) : seuls ces étages l'importent.
// Module ESM pur (node nu).

/** Détecte un symbole `symbol` figurant dans une CLAUSE d'import nommé (`import { … symbol … } from '…'`,
 *  valeur OU type) — renvoie les lignes fautives. @param {string} contenu @param {string} symbol */
export function scanNamedImport(contenu, symbol) {
  const findings = [];
  const rx = /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
  let m;
  while ((m = rx.exec(contenu)) !== null) {
    const names = m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0].replace(/^type\s+/, '').trim());
    if (names.includes(symbol)) {
      const line = contenu.slice(0, m.index).split('\n').length;
      findings.push({ line, symbol, source: m[2] });
    }
  }
  return findings;
}

/** Le LECTEUR du canal : seuls les étages de Test canoniques peuvent l'importer. POSIX relatifs à la racine du repo. */
export const CHANNEL_SYMBOL = 'lignesDuCiel';
export const CHANNEL_ALLOWED = ['src/engine/modificateursDAttaque.ts', 'src/noyau/ligneDeJet.ts', 'src/noyau/travelPostes.ts'];
