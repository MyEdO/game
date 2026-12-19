// LES ÉCRANS DES MAQUETTES (#4411, #5022) : ceux du commun, `hotes/godot/cibles/propositions/sources/maquettes/<écran>.ts`,
// puis ceux qu'un projet écrit pour lui seul, `projets/<projet>/cibles/maquettes/<écran>.ts` (`MAQUETTES_DES_PROJETS`),
// déclarés UNE fois : le rendu (`rendre.mjs`), la matrice des cibles (`scripts/recette/cibles.mjs`), la page de
// jugement (`scripts/maquettes/page.mjs`) et les pixels (`scripts/maquettes/pixels.mjs`) les lisent ICI, jamais dans un
// dossier qu'ils nomment. Un nom d'écran porté par deux racines LÈVE : la passe et `validees.json` clé un état par
// `<écran>-<état>`. La lecture des projets passe la porte des projets (`porteDesProjets.mjs`, #5037) sous la passe de
// tous les projets.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listerDossier, listerEntrees } from './lister.mjs';
import { porteDeTousLesProjets } from './porteDesProjets.mjs';

/** Racine du dépôt, déduite de l'emplacement de ce module (`scripts/guards/lib`). */
const RACINE_DEPOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** Le dossier des écrans du commun, relatif à la racine du dépôt. */
const MAQUETTES_DU_COMMUN = 'hotes/godot/cibles/propositions/sources/maquettes';

/** Les écrans d'un projet, en descripteur : `<dossier>/<projet>/<sousDossier>/<écran><suffixe>`, relatif à la racine. */
const MAQUETTES_DES_PROJETS = Object.freeze({ dossier: 'projets', sousDossier: 'cibles/maquettes', suffixe: '.ts' });

/** Les modules d'écran, nom → chemin ABSOLU : le commun d'abord, puis chaque projet dans l'ordre de `lister.mjs`. Un
 *  module de support (`maquette.ts`, `elements.ts`…) y figure aussi : un écran est un module qui porte des `etats`.
 *  Un nom porté deux fois LÈVE. @returns {Map<string, string>} */
export function ecransDesMaquettes() {
  const { dossier, sousDossier, suffixe } = MAQUETTES_DES_PROJETS;
  const projets = path.join(RACINE_DEPOT, dossier);
  const commun = path.join(RACINE_DEPOT, MAQUETTES_DU_COMMUN);
  const racines = [
    [commun, listerEntrees(commun)],
    ...listerDossier(projets, { porte: porteDeTousLesProjets }).map((p) => path.join(projets, p, sousDossier))
      .map((racine) => [racine, listerEntrees(racine, { absent: 'vide', porte: porteDeTousLesProjets })]),
  ];
  const ecrans = new Map();
  for (const [racine, { entrees }] of racines) for (const { nom } of entrees.filter((f) => f.nom.endsWith(suffixe))) {
    const ecran = nom.slice(0, -suffixe.length);
    const chemin = path.join(racine, nom);
    if (ecrans.has(ecran)) throw new Error(`écran ${ecran} porté deux fois : ${ecrans.get(ecran)} et ${chemin}`);
    ecrans.set(ecran, chemin);
  }
  return ecrans;
}
