/**
 * Fabrique générique des « flux de jet différé ».
 *
 * Chaque jet suit le MÊME cycle de vie :
 *
 *   ouvrir (pending posé) → Lancer (`lancer`) → Chance : relancer (`relancer`) ou +1 DR (`ajouterUnDR`) →
 *   réussite forcée (`forcerLaReussite`), chaque dépense telle que sa réserve l'offre (`characteristics.options`) →
 *   Appliquer / Annuler. LDB 12 l.40 ; LDB 17 l.23-24, l.68 ; CRB 025 l.10, l.32
 *
 * La fabrique centralise la plomberie commune (gardes, dépense de Chance/Résilience, drapeau
 * `rerolled`, patch de re-rendu) ; chaque flux ne déclare QUE sa partie métier via `RollFlowSpec`
 * (cf. `rollFlowSpecs.ts`). Le corps de « Appliquer » (`CloturesDuJet`, joué par `jetValider(flux)`) reste écrit à la
 * main : ses effets sont tous différents — c'est la règle, pas la plomberie.
 *
 * Garde-fou : les primitives de résolution (RNG, moteur) ne sont appelées QUE par `resolve`/`reresolve`/`bonus.derive`/
 * `force.derive`, que seuls les résolveurs générés ici invoquent (`roll-modal-invariant.hors-store.test.ts`).
 */
import type { PendingBase, RollFlowHandlers, RollFlowSpec } from './fluxDeJet/contrat';
import { gestesAvantLeJet, influencesSurLeJet, issuesDuJet, lecturesDuFlux } from './fluxDeJet/verbes';


/**
 * Fabrique UNIQUE des flux de jet (mono ET multi). `locate(p, pid)` trouve le SLOT ciblé + un
 * `commit` qui ré-injecte le patch au bon endroit : MONO → le slot EST le pending (`pid` ignoré) ;
 * MULTI → `participants[pid]` (ou le 1er), ré-inséré via la lentille `spec.multi`. Le câblage des
 * 7 verbes est écrit UNE fois — plus de `makeMultiRollFlow` qui recopiait la structure.
 */
export function makeRollFlow<P extends PendingBase, Slot extends PendingBase = P>(spec: RollFlowSpec<P, Slot>): RollFlowHandlers {
  return { ...lecturesDuFlux(spec), ...gestesAvantLeJet(spec), ...influencesSurLeJet(spec), ...issuesDuJet(spec) };
}
