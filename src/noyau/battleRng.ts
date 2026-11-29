/**
 * RNG de combat — seedable (déterminisme des tests + future coop réseau). Module partagé par le
 * store et les modules de flux (combat/magie/IA…) : tous tirent du MÊME générateur via `battleRng()`,
 * réensemencé par `seedBattleRng` (action `store.ensemencerLeTirage`).
 */
import { makeRNG, type RNGAGraine } from '../engine/dice';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';

/** Graine du RNG de combat avant que l'hôte ne la pose (`seedBattleRng`, D8). */
const GRAINE_INITIALE_DE_BATAILLE = 1;

let _rng: RNGAGraine = makeRNG(GRAINE_INITIALE_DE_BATAILLE);

/** Le RNG de combat courant, dont la save garde la graine de reprise (`snapshotSave`). */
export function battleRng(): RNGAGraine {
  return _rng;
}

/** Réensemence le RNG de combat (tests déterministes, coop réseau). */
export function seedBattleRng(seed: number): void {
  _rng = makeRNG(seed);
}

/** Pose le RNG de combat `rng`, que garde une partie suspendue (`ouvrirLeProprietaire`, #4862). */
export function poserBattleRng(rng: RNGAGraine): void {
  _rng = rng;
}

export function creerActionsDesDes(_get: Get, _set: Set) {
  return {
    ensemencerLeTirage: (seed) => {
      seedBattleRng(seed);
    },
  } satisfies FabriqueDuNoyau;
}
