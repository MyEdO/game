/** Ce qui tourne d'un décor : la partie de son modèle au nœud `tourne`, autour de l'axe debout du modèle. MyEdO/game#7264 */
import type { Material, Object3D } from 'three';
import type { Atmosphere } from './atmosphere';

const NOEUD_TOURNANT = 'tourne';
/** Radians par seconde : l'armille du faiseur de sphères (`echoppes.js`). */
const VITESSE = 0.243;

/** Si `o`, ou un nœud au-dessus de lui, tourne. */
export function estTournant(o: Object3D | null): boolean {
  return o !== null && ((o.userData.name ?? o.name) === NOEUD_TOURNANT || estTournant(o.parent));
}

/** Fait tourner ce que peint `matiere`, à l'horloge d'`atmosphere`. */
export function faireTourner(matiere: Material, { clock }: Pick<Atmosphere, 'clock'>): void {
  matiere.customProgramCacheKey = () => NOEUD_TOURNANT;
  matiere.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader = `uniform float clock;\n${s.vertexShader}`
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float tour = clock * ${VITESSE}, cosTour = cos(tour), sinTour = sin(tour);
        objectNormal.xz = mat2(cosTour, -sinTour, sinTour, cosTour) * objectNormal.xz;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.xz = mat2(cosTour, -sinTour, sinTour, cosTour) * transformed.xz;`);
  };
}
