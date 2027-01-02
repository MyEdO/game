/** Ce que les murs cachent à l'œil : la boîte de chaque cellule est interrogée contre la profondeur de l'image, et celle dont rien
 *  n'a paru ne se dessine plus, son ombre gardée, jusqu'à ce qu'une question la retrouve. MyEdO/game#7374 */
import {
  Box3,
  BoxGeometry,
  DoubleSide,
  type Frustum,
  Mesh,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  Sphere,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { type Cellule, type Cellules, regardDe } from './cellules';

export const OCCULTATION = {
  /** Ce dont grossit une boîte : tant de mètres, et tant par mètre qui la sépare de l'œil. */
  marge: { m: 0.6, parM: 0.03 },
  /** Les images au bout desquelles une cellule vue se redemande. */
  imagesDUneVue: 8,
  /** Celles au bout desquelles une cellule cachée se redemande : tant de près, et une de plus tous les tant de mètres. */
  imagesDUneCachee: { pres: 3, tousLesM: 30 },
  /** De combien (cosinus) l'œil se tourne avant qu'une cellule qui débordait du cadre ne reparaisse. */
  tour: Math.cos(3 * Math.PI / 180),
  /** L'œil qui saute de tant (m) d'une image à l'autre n'est plus où ses questions ont été posées. */
  sautM: 3,
};

interface Suivi { question?: WebGLQuery; image: number; entiere: boolean; vers: Vector3; origineQuestion: Vector3; origineMasque: Vector3 }

/** Suit ce que cachent les murs de `scene` à `camera`, d'une image de `rendu` à la suivante. */
export function suivreLesOccultations(rendu: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, cellules: Cellules) {
  const gl = rendu.getContext() as WebGL2RenderingContext, suivis = new Map<Cellule, Suivi>(), libres: WebGLQuery[] = [];
  const sonde = new Mesh(new BoxGeometry(), new ShaderMaterial({
    colorWrite: false, depthWrite: false, transparent: true, forceSinglePass: true, side: DoubleSide,
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
  }));
  sonde.frustumCulled = false;
  sonde.renderOrder = Infinity;
  const place = new Vector3(), avant = new Vector3(), sens = new Vector3(), centre = new Vector3(), taille = new Vector3(), grossie = new Box3(), sphere = new Sphere();
  const cachees = OCCULTATION.imagesDUneCachee, margeCarree = OCCULTATION.marge.m ** 2;
  let image = 0, perime = false;

  function oublier(cellule: Cellule, { question }: Suivi) {
    cellule.cachee = false;
    if (question) libres.push(question);
    suivis.delete(cellule);
  }
  /** Lit ce qui a répondu, et montre ce dont la réponse ne vaut plus. */
  const { onBeforeRender } = scene;
  scene.onBeforeRender = (...arguments_) => {
    onBeforeRender.apply(scene, arguments_);
    if (arguments_[2] !== camera) return;
    image++;
    camera.getWorldDirection(sens);
    cellules.oeil.copy(regardDe(camera));
    const saute = avant.distanceTo(place.setFromMatrixPosition(camera.matrixWorld)) > OCCULTATION.sautM;
    avant.copy(place);
    for (const [cellule, s] of suivis) {
      if (saute || perime || (cellule.cachee && place.distanceToSquared(s.origineMasque) > margeCarree)
        || (s.question && place.distanceToSquared(s.origineQuestion) > margeCarree)) {
        oublier(cellule, s);
        continue;
      }
      if (s.question && gl.getQueryParameter(s.question, gl.QUERY_RESULT_AVAILABLE)) {
        cellule.cachee = !gl.getQueryParameter(s.question, gl.QUERY_RESULT);
        if (cellule.cachee) s.origineMasque.copy(s.origineQuestion);
        libres.push(s.question);
        s.question = undefined;
      }
      if (!cellules.toutes.has(cellule) || !cellules.oeil.intersectsBox(cellule.boite) || (!s.entiere && sens.dot(s.vers) < OCCULTATION.tour)) oublier(cellule, s);
    }
    perime = false;
    cellules.perimer();
  };
  /** Interroge la boîte des cellules que l'œil a devant lui ; celle où il est se voit. */
  sonde.onAfterRender = (_, dessinee, vueDe) => {
    if (vueDe !== camera || dessinee !== scene) return;
    place.setFromMatrixPosition(camera.matrixWorld);
    for (const cellule of cellules.toutes) {
      const { boite } = cellule;
      let s = suivis.get(cellule);
      if (s?.question || !cellules.oeil.intersectsBox(boite)) continue;
      const distanceM = boite.distanceToPoint(place);
      if (s && image - s.image < (cellule.cachee ? cachees.pres + distanceM / cachees.tousLesM : OCCULTATION.imagesDUneVue)) continue;
      grossie.copy(boite).expandByScalar(OCCULTATION.marge.m + OCCULTATION.marge.parM * distanceM);
      if (grossie.containsPoint(place)) { if (s) oublier(cellule, s); continue; }
      grossie.getBoundingSphere(sphere);
      if (!s) suivis.set(cellule, s = { image, entiere: false, vers: new Vector3(), origineQuestion: new Vector3(), origineMasque: new Vector3() });
      Object.assign(s, { image, question: libres.pop() ?? gl.createQuery()!, entiere: dansLeCadre(cellules.oeil, sphere) });
      s.vers.copy(sens);
      s.origineQuestion.copy(place);
      sonde.matrixWorld.makeScale(...grossie.getSize(taille).toArray()).setPosition(grossie.getCenter(centre));
      sonde.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sonde.matrixWorld);
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, s.question!);
      rendu.renderBufferDirect(camera, scene, sonde.geometry, sonde.material, sonde, null as never);
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
    }
  };
  scene.add(sonde);
  return {
    perimer() { perime = true; },
    demonter() {
      for (const [cellule, s] of suivis) oublier(cellule, s);
      for (const q of libres) gl.deleteQuery(q);
      scene.onBeforeRender = onBeforeRender;
      scene.remove(sonde);
      sonde.geometry.dispose();
      sonde.material.dispose();
    },
  };
}
/** `sphere` tient tout entière dans `cadre`. */
const dansLeCadre = (cadre: Frustum, { center, radius }: Sphere) => cadre.planes.every((p) => p.distanceToPoint(center) >= radius);
