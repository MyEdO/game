/**
 * La sauvegarde dans le navigateur : seule la version de l'état en cours se charge, toute autre est refusée.
 */

import { stockageWeb } from '../../../../src/hote/stockageWeb';
import { Etat } from './etat';

const CLE = 'grisefosse-v1';
export function sauver(e: Etat): void {
  try { stockageWeb('localStorage')?.setItem(CLE, JSON.stringify(e)); } catch { /* stockage indisponible : la partie vit en mémoire */ }
}

export function charger(): Etat | null {
  try {
    const brut = stockageWeb('localStorage')?.getItem(CLE);
    const e = brut ? JSON.parse(brut) as { version?: unknown; roster?: unknown } : null;
    return e && e.version === 6 && Array.isArray(e.roster) ? e as Etat : null;
  } catch { return null; }
}
export function effacer(): void {
  try { stockageWeb('localStorage')?.removeItem(CLE); } catch { /* idem */ }
}
