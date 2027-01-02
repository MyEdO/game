import { Vector3, type Matrix4 } from 'three';
import type { Ecart } from '../ecart.ts';
import type { AppuisDuClip, PoseDuPied } from './appuis.ts';
import { SOL_TOLERANCE_M as marge } from './piedsAuSol.ts';
import { raccordDeSurface, trajectoire } from './trajectoire.ts';

export interface PoseSuspendue extends PoseDuPied {
  readonly versLaRacine: Matrix4;
}

/** En suspension le corps entier garde du jour sous lui. La chaîne mobile doit s'animer
 *  relativement à la racine, même si celle-ci monte et descend pendant le trajet. */
export function mesurerSuspension(poses: readonly PoseSuspendue[], vitesseDeclaree: number, garde: number):
  { mesures: AppuisDuClip[]; ecarts: Ecart[] } {
  const ecarts: Ecart[] = [];
  if (!poses.length) return { mesures: [], ecarts };
  const debut = poses[0], fin = poses[poses.length - 1], { clip, pied: os } = debut;
  const refuser = (code: string, valeur: number, seuil: number, detail: string) =>
    ecarts.push({ garde: 'appuis', clip, code, valeur, seuil, detail });
  if (!Number.isFinite(garde) || garde <= marge) {
    refuser('suspension-au-sol', garde, marge, 'espace minimal sous le corps en déplacement, en m');
  }
  const trajet = trajectoire(poses, vitesseDeclaree, 'suspension', refuser);
  if (!trajet) return { mesures: [], ecarts };
  const { direction, derive, vitesseAuSol, dx, dz } = trajet;
  if (!debut.sommets.length || poses.some(p => p.sommets.length !== debut.sommets.length || p.pied !== os)) {
    refuser('suspension-sans-surface', 0, 1, 'surface de l’extrémité absente ou incomplète');
    return { mesures: [], ecarts };
  }
  const course = Math.max(...poses.map(p => {
    const deplacement = (a: PoseDuPied['os'], b: PoseDuPied['os']) =>
      new Vector3(...a).applyMatrix4(p.versLaRacine).distanceTo(new Vector3(...b).applyMatrix4(debut.versLaRacine));
    const peau = p.sommets.reduce((s, v, i) => s + deplacement(v, debut.sommets[i]), 0) / p.sommets.length;
    return Math.min(peau, deplacement(p.os, debut.os));
  }));
  if (!(course > marge)) refuser('suspension-rigide', course, marge, 'course commune de l’os et de la peau par rapport à la racine, en m');
  const raccord = Math.max(raccordDeSurface(debut, fin, dx, dz), Math.abs(fin.racine[1] - debut.racine[1]),
    Math.hypot(fin.os[0] - debut.os[0] - dx, fin.os[1] - debut.os[1], fin.os[2] - debut.os[2] - dz));
  if (!(raccord <= marge)) refuser('suspension-discontinue', raccord, marge, 'écart de l’extrémité au bouclage, en m');
  return {
    mesures: [{ clip, vitesseDeclaree, vitesseAuSol, direction, pieds: [], suspension: { os, garde, course, derive, raccord } }],
    ecarts,
  };
}
