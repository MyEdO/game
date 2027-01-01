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

/** Le RNG de combat courant, que seule lit la porte des dés (`murs/porte-des-des`). */
export function battleRng(): RNGAGraine {
  return _rng;
}

/** La graine de reprise du tirage de la partie (`RNGAGraine.graine`). */
export const graineDuTirage = (): number => _rng.graine();

/** Réensemence le RNG de combat (tests déterministes, coop réseau). */
export function seedBattleRng(seed: number): void {
  _rng = makeRNG(seed);
}

/** Pose le RNG de combat `rng`, que garde une partie suspendue (`ouvrirLeProprietaire`, #4862). */
export function poserBattleRng(rng: RNGAGraine): void {
  _rng = rng;
}

/** Joue `corps` aux dés de la graine `graine`, puis rend le RNG de combat où il en était. MyEdO/game#7989 */
export function auxDesDe(graine: number, corps: () => void): void {
  const rendu = _rng;
  seedBattleRng(graine);
  try { corps(); } finally { _rng = rendu; }
}

export function creerActionsDesDes(_get: Get, _set: Set) {
  return {
    ensemencerLeTirage: (seed) => {
      seedBattleRng(seed);
    },
  } satisfies FabriqueDuNoyau;
}
