import { raccordDeSurface, trajectoire } from './trajectoire.ts';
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
  const trajet = trajectoire(poses, vitesseDeclaree, 'nage', refuser);
  if (!trajet) return { mesures: [], ecarts };
  const { direction, derive, vitesseAuSol, dx, dz } = trajet;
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
  const raccord = raccordDeSurface(debut, fin, dx, dz);
  if (!(raccord <= SOL_TOLERANCE_M)) refuser('nage-discontinue', raccord, SOL_TOLERANCE_M, 'écart de surface de la caudale au bouclage, en m');
  return {
    mesures: [{ clip, vitesseDeclaree, vitesseAuSol, direction, pieds: [], nage: { os: debut.pied, battement, derive, raccord } }],
    ecarts,
  };
}
