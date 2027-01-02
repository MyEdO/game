// L'OUTILLAGE HORS DES ZONES (#4903 L3) : le seul code du dépôt qui n'est dans aucune zone de `COUCHES`
// (`couches.mjs`). `murs/zone` (`couchesLint.mjs`) refuse tout autre fichier de code hors des zones.
import { posix as cheminPosix } from 'node:path';
import { couvre } from './couches.mjs';

/** L'outillage hors des zones, chaque clé au sens de `couvre` : les scripts, le relais coop, les workflows, les
 *  actions qu'ils jouent, les configurations de la racine. */
const OUTILLAGE_HORS_DES_ZONES = Object.freeze(['scripts/', 'server/', '.claude/workflows/', '.github/actions/', 'oxlint.config.mjs', 'oxlint.noms-par-ligne.config.mjs', 'oxlint.types.config.mjs', 'vitest.config.ts']);

/** Les dossiers d'un mod (`.claude/skills/<mod>/`, #2278) qui portent son code. */
export const DOSSIERS_DE_CODE_DE_MOD = Object.freeze(['hooks', 'types', 'tests']);

/** Le chemin POSIX `rel` (relatif à la racine) est-il de l'outillage hors des zones (`OUTILLAGE_HORS_DES_ZONES`, ou le
 *  code d'un mod sous l'un de ses `DOSSIERS_DE_CODE_DE_MOD`) ? PURE. */
export function estOutillageHorsDesZones(rel, racinesDeMods) {
  const chemin = cheminPosix.normalize(rel);
  if (OUTILLAGE_HORS_DES_ZONES.some((cle) => couvre(cle, chemin))) return true;
  return racinesDeMods.some((racine) =>
    DOSSIERS_DE_CODE_DE_MOD.some((dossier) => couvre(`${racine}${dossier}/`, chemin)));
}
