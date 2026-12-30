/** Le banc des dés de monde. */
import { beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';

export let banc: Banc;

/**
 * LE DÉ DE MONDE SOUS CONTRÔLE DU SIÈGE ENVIRONNEMENT (#1426).
 *
 * UN SEUL prédicat décide qu'un jet se joue dans une fenêtre : `surfaceDesJets.surfaceOf`, keyé par le
 * PORTEUR. Le monde (`WORLD_STEP_OWNER`) est toujours tenu par un siège humain — le siège MJ s'il
 * existe, l'hôte sinon (`sieges.worldSeat`) — donc son dé se VOIT et se JOUE comme celui d'un
 * héros. L'option de confort « Dés fixés » n'entre pas dans cette surface : elle n'ajoute que la POSE
 * du dé (`canFixDie`). Seule la cadence déférée à un automate rend le monde muet.
 *
 * Ce que ces cas verrouillent, dans l'ordre où ils peuvent casser :
 *  1. la surface d'un jet de monde en solo — la fenêtre s'ouvre, option OFF comme ON ;
 *  2. la DOMINATION de la cadence auto, qui ne se renverse pas ;
 *  3. la coop — la fenêtre suit le siège MJ, jamais « l'hôte par défaut » ;
 *  4. la PARITÉ terre/mer du commerce (`vendreALaHalle`), passé par la porte ;
 *  5. le FLUX RNG, identique quelle que soit l'option de pose.
 */

export const get = () => banc.getState();
export const set: Banc['setState'] = (e) => banc.setState(e);

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc(); });
}
