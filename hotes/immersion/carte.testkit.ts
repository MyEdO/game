/** Un rendu de papier : ce que three demanderait à la carte graphique. */
import type { Camera, Mesh, WebGLRenderer } from 'three';
import { OrthographicCamera } from 'three';
import { gl } from '../kit/webgl.testkit';

/** Un rendu sur cette carte, son contexte complété de `gestes`, et ce que chaque appel de `dessiner` y demande de triangles. */
export function renduDePapier(gestes: Record<string, unknown> = {}) {
  const contexte = new Proxy(gestes, { get: (siens, nom) => siens[nom as string] ?? (gl as Record<string | symbol, unknown>)[nom] });
  let triangles = 0;
  const rendu = { getContext: () => contexte, extensions: { get: () => null }, info: { update: (n: number) => { triangles += n / 3; } } } as unknown as WebGLRenderer;
  return {
    rendu,
    /** Les triangles que dessine le `maillage`, ou l'ombre qu'il porte, vu de `vue`. */
    dessiner(maillage: Mesh, vue: Camera): number {
      triangles = 0;
      if (maillage.castShadow) {
        (maillage.onBeforeShadow as (...a: unknown[]) => void)(rendu, null, null, vue);
        (maillage.onAfterShadow as (...a: unknown[]) => void)(rendu, null, null, vue);
        return triangles;
      }
      (maillage.onBeforeRender as (...a: unknown[]) => void)(rendu, null, vue);
      (maillage.onAfterRender as (...a: unknown[]) => void)(rendu, null, vue);
      return triangles;
    },
  };
}
/** Un œil au-dessus du point (`x`, `z`), qui voit à `rayonM` mètres de côté. */
export function oeilAuDessusDe(x: number, z: number, rayonM: number): OrthographicCamera {
  const vue = new OrthographicCamera(-rayonM, rayonM, rayonM, -rayonM, 0, 200);
  vue.position.set(x, 100, z);
  vue.rotation.x = -Math.PI / 2;
  vue.updateMatrixWorld();
  return vue;
}
