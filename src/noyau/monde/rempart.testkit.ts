import { lineOfSightCover, SANS_VOILE } from './lineOfSight';
import { reachable, tileKey, type Pt } from './path';
import { hauteurDe, type Scene } from './scene';

/** Ce que vaut le chemin de ronde de la scène `scene` à qui s'y tient en `rempart` contre qui l'attaque d'en bas en `dehors` : la hauteur gagnée (m), le couvert que chacun
 *  trouve au tir de l'autre, et si l'on y monte de l'intérieur, depuis `dedans`. */
export const abriDuRempart = (scene: Scene, { rempart, dehors, dedans }: Record<'rempart' | 'dehors' | 'dedans', Pt>) => ({
  hauteurM: hauteurDe(scene, rempart) - hauteurDe(scene, dehors),
  auRempart: lineOfSightCover(scene, dehors, { ...rempart, size: 'moyenne' }, [], SANS_VOILE),
  dehors: lineOfSightCover(scene, rempart, { ...dehors, size: 'moyenne' }, [], SANS_VOILE),
  seMonte: reachable(scene, dedans, 40, { blocked: new Set() }).has(tileKey(rempart.x, rempart.y, rempart.z)),
});
