import type { PoseDuPied } from './appuis.ts';
import { SOL_TOLERANCE_M } from './piedsAuSol.ts';

/** Avance native de la racine sur le cycle et dérive maximale à chaque échantillon. */
export function trajectoire(poses: readonly PoseDuPied[], vitesseDeclaree: number, mode: 'nage' | 'reptation' | 'suspension',
  refuser: (code: string, valeur: number, seuil: number, detail: string) => void) {
  const debut = poses[0], fin = poses[poses.length - 1];
  const duree = fin.t - debut.t;
  const dx = fin.racine[0] - debut.racine[0], dz = fin.racine[2] - debut.racine[2];
  const distance = Math.hypot(dx, dz);
  if (!(distance > SOL_TOLERANCE_M && duree > 0) || !Number.isFinite(distance)) {
    refuser(`${mode}-indetectable`, distance, SOL_TOLERANCE_M, 'déplacement de la racine sur le cycle, en m');
    return undefined;
  }
  const vitesseAuSol = distance / duree;
  const tolerance = 2 * SOL_TOLERANCE_M / duree;
  if (Math.abs(vitesseAuSol - vitesseDeclaree) > tolerance) {
    refuser('vitesse-declaree', Math.abs(vitesseAuSol - vitesseDeclaree), tolerance, `écart à la vitesse de ${mode}, en m/s`);
  }
  const direction = [dx / distance, dz / distance] as const;
  const derive = Math.max(...poses.map(({ racine, t }) => {
    const u = (t - debut.t) / duree;
    return Math.hypot(racine[0] - debut.racine[0] - u * dx, racine[2] - debut.racine[2] - u * dz);
  }));
  if (!(derive <= SOL_TOLERANCE_M)) refuser(`derive-de-${mode}`, derive, SOL_TOLERANCE_M, 'écart horizontal de la racine à la trajectoire, en m');
  return { direction, derive, vitesseAuSol, dx, dz };
}

/** Écart des mêmes sommets aux extrémités du cycle après retrait du trajet horizontal. */
export function raccordDeSurface(debut: PoseDuPied, fin: PoseDuPied, dx: number, dz: number): number {
  return Math.max(0, ...debut.sommets.map((a, i) => {
    const b = fin.sommets[i];
    return b ? Math.hypot(b[0] - a[0] - dx, b[1] - a[1], b[2] - a[2] - dz) : Infinity;
  }));
}
