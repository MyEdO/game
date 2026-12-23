// Whitelist du garde « rng vivant → résolveur moteur » (#370, `battleRngEngineLeak.mjs`). RÉUTILISE
// la whitelist du seam de jet (`rollSeamWhitelist.mjs`, #274). Le scanner juge par SIGNATURE (#912,
// cf. en-tête de `battleRngEngineLeak.mjs`) : il ne signale pas un résolveur `resolveXxx` importé dont la
// signature moteur ne prend PAS de paramètre `RNG` — `resolveOpposed` (`src/engine/tests.ts`) et
// `resolveTavernRound` (`src/engine/tavernGame.ts`) sont PURS (`TestResult, TestResult → issue`, jamais de
// rng en paramètre) : `portFlow.ts` et `tavernFlow.ts` ne matchent aucun site et n'y figurent pas.
//
// Quatre entrées AU-DELÀ de la whitelist sœur. `combatSlice.ts` (recensé par le scan #370 — cœur de
// la boucle de combat, même régime que `combatFlow.ts` ci-dessous et `combatManeuvers.ts` déjà listé, mais
// n'appelle jamais `rollTest(`/`d100(` EN DIRECT — seulement via des résolveurs `resolve*` du moteur
// combat, RNG-capables pour de vrai (`resolveAttack`, `resolveMagicMissile`, `resolveCasting`,
// `resolveDistraire`…) — d'où l'absence de cette entrée dans la whitelist SŒUR). Son retrait relève
// d'un arbitrage d'architecture, pas d'une imprécision du scan.
//
// COUPLAGE avec #274 : cette liste RÉUTILISE `ROLL_SEAM_FILE_WHITELIST`, donc tout retrait là-bas
// dé-whiteliste AUSSI ici. Les 5 retraits de #918 lot B (`src/data/mutations.ts`, `landMarketFlow.ts`,
// `shipCrew.ts`, `encounterPsychFlow.ts`, `restFlow.ts`) ne produisent AUCUN offender ici (mesuré).
// Comptes LATENTS mesurés au 2026-07-29 dans les fichiers encore couverts, qui deviendront visibles à
// mesure que la phase 2 de #918 les retirera du stock : `rollFlowSpecs.ts` 10,
// `combat/turnHooks.ts` 1, `combatEffects.ts` 6, `seaVoyageFlow.ts` 1.
//
// Entrées PROPRES à ce garde (au-delà de la whitelist sœur), portant leur dette #370 en propre :
//  - `combatSlice.ts` (cf. ci-dessus).
//  - `combatFlow.ts` : les confrontations et les Critiques du coup, l'incantation et les magnitudes d'un sort, comptés à
//    `ENGINE_DELEGATED_ROLL_STOCK` et à `DES_HORS_PORTE_STOCK`, qui nomment leurs porteurs. Il ne jette plus de Test en direct (#6275).
//  - `riverVoyageFlow.ts` : `resolveRiverImpact` de `heurterLePeril`, la percée et l'échouage d'un péril tirés dans
//    l'applier, comptés à `ENGINE_DELEGATED_ROLL_STOCK`, qui nomme leur porteur.
//  - `medicFlow.ts` : la clôture du soin `appliquerLeSoin`, venue de `combatSlice.ts` avec son
//    `resolveWoundsHeal` (#7415), compté à `DES_HORS_PORTE_STOCK`.

import { RACINE_DU_SEAM, ROLL_SEAM_FILE_WHITELIST } from './rollSeamWhitelist.mjs';

/** @type {Set<string>} */
export const BATTLE_RNG_ENGINE_LEAK_WHITELIST = new Set([
  ...ROLL_SEAM_FILE_WHITELIST,
  'src/noyau/combatSlice.ts',
  'src/noyau/combatFlow.ts',
  'src/noyau/riverVoyageFlow.ts',
  'src/noyau/medicFlow.ts',
]);

/** @param {string} rel @returns {boolean} */
export function battleRngEngineLeakExcluded(rel) {
  return !rel.startsWith(`${RACINE_DU_SEAM}/`) || rel.startsWith('src/engine/') || BATTLE_RNG_ENGINE_LEAK_WHITELIST.has(rel);
}
