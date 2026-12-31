import type { Ecart } from '../ecart.ts';
import type { AppuisDuClip, PoseDuPied } from './appuis.ts';
import { SOL_TOLERANCE_M } from './piedsAuSol.ts';

/** #2982. La translation native de la racine donne la distance horizontale de la nage.
 *  L'extrémité de la chaîne doit battre de part et d'autre de sa trajectoire et revenir en phase. */
export function mesurerNage(poses: readonly PoseDuPied[], vitesseDeclaree: number): { mesures: AppuisDuClip[]; ecarts: Ecart[] } {
  if (!poses.length) return { mesures: [], ecarts: [] };
  const ecarts: Ecart[] = [];
  const debut = poses[0], fin = poses[poses.length - 1], { clip } = debut;
  const refuser = (code: string, valeur: number, seuil: number, detail: string) =>
    ecarts.push({ garde: 'appuis', clip, code, valeur, seuil, detail });
  const duree = fin.t - debut.t;
  const dx = fin.racine[0] - debut.racine[0], dz = fin.racine[2] - debut.racine[2];
  const distance = Math.hypot(dx, dz);
  if (!(distance > SOL_TOLERANCE_M && duree > 0) || !Number.isFinite(distance)) {
    refuser('nage-indetectable', distance, SOL_TOLERANCE_M, 'déplacement de la racine sur le cycle, en m');
    return { mesures: [], ecarts };
  }
  const vitesseAuSol = distance / duree;
  const tolerance = 2 * SOL_TOLERANCE_M / duree;
  if (Math.abs(vitesseAuSol - vitesseDeclaree) > tolerance) {
    refuser('vitesse-declaree', Math.abs(vitesseAuSol - vitesseDeclaree), tolerance, 'écart à la vitesse de nage, en m/s');
  }
  const direction = [dx / distance, dz / distance] as const;
  const derive = Math.max(...poses.map(({ racine, t }) => {
    const u = (t - debut.t) / duree;
    return Math.hypot(racine[0] - debut.racine[0] - u * dx, racine[2] - debut.racine[2] - u * dz);
  }));
  if (!(derive <= SOL_TOLERANCE_M)) refuser('derive-de-nage', derive, SOL_TOLERANCE_M, 'écart horizontal de la racine à la trajectoire, en m');
  if (!debut.sommets.length || poses.some(p => p.sommets.length !== debut.sommets.length)) {
    refuser('nage-sans-surface', 0, 1, 'surface de la caudale absente ou incomplète');
  } else {
    const centres = poses.map(({ sommets, racine }) => sommets.reduce((somme, point) =>
      somme + (point[0] - racine[0]) * direction[1] - (point[2] - racine[2]) * direction[0], 0) / sommets.length);
    const amplitude = Math.max(...centres) - Math.min(...centres);
    if (!(amplitude > 2 * SOL_TOLERANCE_M)) refuser('caudale-immobile', amplitude, 2 * SOL_TOLERANCE_M, 'course latérale du centre des sommets de la caudale, en m');
  }
  const ecartsLateraux = poses.map(({ os, racine }) => (os[0] - racine[0]) * direction[1] - (os[2] - racine[2]) * direction[0]);
  const battement = Math.min(Math.max(...ecartsLateraux), -Math.min(...ecartsLateraux));
  if (!(battement > SOL_TOLERANCE_M)) refuser('battement-absent', battement, SOL_TOLERANCE_M, 'excursion de la caudale de chaque côté, en m');
  const raccord = Math.max(0, ...debut.sommets.map((a, i) => {
    const b = fin.sommets[i];
    return b ? Math.hypot(b[0] - a[0] - dx, b[1] - a[1], b[2] - a[2] - dz) : Infinity;
  }));
  if (!(raccord <= SOL_TOLERANCE_M)) refuser('nage-discontinue', raccord, SOL_TOLERANCE_M, 'écart de surface de la caudale au bouclage, en m');
  return {
    mesures: [{ clip, vitesseDeclaree, vitesseAuSol, direction, pieds: [], nage: { os: debut.pied, battement, derive, raccord } }],
    ecarts,
  };
}
