import {
  Color, DepthTexture, DoubleSide, Float32BufferAttribute, type Group, InstancedBufferGeometry,
  Mesh, MeshDepthMaterial, OrthographicCamera, type PerspectiveCamera, type Scene, ShaderMaterial,
  UnsignedIntType, Vector2, Vector3, type WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { meteoSurLesBandes } from '../../src/noyau/index';
import type { Atmosphere, InstantDuCiel } from './atmosphere';

const LARGEUR_M = 80;
const ZONE_M = 16;
const DEMI_CARTE_M = LARGEUR_M / 2 + ZONE_M;
const RESOLUTION = 1024;

const CHUTE = `
  uniform float clock, largeur, plafond;
  uniform vec3 vitesse;
  uniform vec2 taille;
  uniform mat4 versAbri;
  varying vec2 coin;
  varying vec3 abri;
  varying float fondu;

  vec3 graine(float id) {
    vec3 p = fract(vec3(id + 1.) * vec3(.1031, .1030, .0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  void main() {
    vec3 g = graine(float(gl_InstanceID));
    float flocon = smoothstep(.15, .4, taille.x / taille.y);
    vec3 site = g * vec3(largeur, plafond, largeur) + vitesse * clock;
    site.xz += flocon * taille.x * vec2(sin(clock * 2. + 24. * g.x), cos(clock * 1.7 + 31. * g.z));
    vec2 ecart = mod(site.xz - cameraPosition.xz + largeur * .5, largeur) - largeur * .5;
    site.xz = cameraPosition.xz + ecart;
    float bas = max(0., cameraPosition.y - .55 * plafond);
    site.y = bas + mod(site.y - bas, plafond);
    vec3 axe = mat3(viewMatrix) * normalize(vitesse);
    vec2 sens = length(axe.xy) > .001 ? normalize(axe.xy) : vec2(0., -1.);
    vec3 travers = vec3(sens.y, -sens.x, 0.);
    vec3 bout = travers * (position.x * taille.x * mix(.2, 1., flocon)) + mix(axe, vec3(sens, 0.), flocon) * (position.y * taille.y);
    vec3 p = site + bout * mat3(viewMatrix);
    abri = (versAbri * vec4(p, 1.)).xyz * .5 + .5;
    coin = position.xy * 2.;
    fondu = (1. - smoothstep(.41, .5, length(ecart) / largeur)) * smoothstep(1., 4., distance(site, cameraPosition));
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }
`;

const GOUTTE = `
  uniform sampler2D toit;
  uniform vec3 teinte;
  uniform float opacite;
  varying vec2 coin;
  varying vec3 abri;
  varying float fondu;
  void main() {
    if (abri.z > 0. && abri.z < 1. && all(greaterThan(abri.xy, vec2(0.))) && all(lessThan(abri.xy, vec2(1.)))) {
      if (abri.z >= texture2D(toit, abri.xy).r) discard;
    }
    float alpha = (1. - smoothstep(.35, 1., dot(coin, coin))) * fondu;
    gl_FragColor = vec4(teinte, alpha * opacite);
  }
`;

/** La passe verticale ne conserve que la profondeur de la première surface rencontrée depuis le ciel. */
function carteDesAbris(scene: Scene, rendu: WebGLRenderer, ensemble: Group, atmosphere: Atmosphere) {
  const d = DEMI_CARTE_M;
  const vue = new OrthographicCamera(-d, d, d, -d, 0, 144);
  vue.rotation.x = -Math.PI / 2;
  const cible = new WebGLRenderTarget(RESOLUTION, RESOLUTION, {
    depthTexture: new DepthTexture(RESOLUTION, RESOLUTION, UnsignedIntType),
  });
  const profondeur = new MeshDepthMaterial({ side: DoubleSide, colorWrite: false });
  const projection = atmosphere.versAbri.value;
  let dernierX: number | undefined, dernierZ: number | undefined;
  function actualiser({ x, z }: Vector3) {
    const cx = Math.round(x / ZONE_M) * ZONE_M, cz = Math.round(z / ZONE_M) * ZONE_M;
    if (cx === dernierX && cz === dernierZ) return;
    vue.position.set(cx, 128, cz);
    vue.updateMatrixWorld();
    projection.multiplyMatrices(vue.projectionMatrix, vue.matrixWorldInverse);
    const precedent = rendu.getRenderTarget(), face = rendu.getActiveCubeFace(), niveau = rendu.getActiveMipmapLevel();
    const ombres = rendu.shadowMap.enabled, matiere = scene.overrideMaterial, fond = scene.background;
    const masques = scene.children.filter((objet) => objet !== ensemble && objet.visible);
    try {
      for (const objet of masques) objet.visible = false;
      scene.background = null;
      scene.overrideMaterial = profondeur;
      rendu.shadowMap.enabled = false;
      rendu.setRenderTarget(cible);
      rendu.clear(false, true, false);
      rendu.render(scene, vue);
      dernierX = cx;
      dernierZ = cz;
    } finally {
      rendu.setRenderTarget(precedent, face, niveau);
      rendu.shadowMap.enabled = ombres;
      scene.overrideMaterial = matiere;
      scene.background = fond;
      for (const objet of masques) objet.visible = true;
    }
  }
  return {
    profondeur: cible.depthTexture, hauteur: vue.far - vue.near, actualiser,
    /** Les toits ont changé : la carte se relève à la prochaine image. */
    perimer() { dernierX = undefined; },
    demonter() { cible.dispose(); profondeur.dispose(); },
  };
}

function nappe(scene: Scene, rendu: WebGLRenderer, ensemble: Group, atmosphere: Atmosphere) {
  const abris = carteDesAbris(scene, rendu, ensemble, atmosphere);
  const geometrie = new InstancedBufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute([
    -.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0,
  ], 3));
  geometrie.setIndex([0, 1, 2, 0, 2, 3]);
  const uniformes = {
    clock: atmosphere.clock, plafond: { value: 0 }, largeur: { value: LARGEUR_M },
    vitesse: { value: new Vector3() }, taille: { value: new Vector2() },
    teinte: { value: new Color() }, opacite: { value: 0 },
    versAbri: atmosphere.versAbri, toit: atmosphere.toit,
  };
  const matiere = new ShaderMaterial({
    uniforms: uniformes, vertexShader: CHUTE, fragmentShader: GOUTTE, transparent: true, depthWrite: false,
  });
  const gouttes = new Mesh(geometrie, matiere);
  gouttes.frustumCulled = false;
  gouttes.renderOrder = 20;
  scene.add(gouttes);
  return {
    gouttes, perimerLesAbris: abris.perimer,
    actualiser(camera: PerspectiveCamera, pluie: NonNullable<ReturnType<typeof meteoSurLesBandes>['pluie']>) {
      const bande = pluie.averses[0];
      abris.actualiser(camera.position);
      atmosphere.toit.value = abris.profondeur;
      atmosphere.profondeurAbri.value = abris.hauteur;
      geometrie.instanceCount = bande.nombre;
      uniformes.plafond.value = bande.centre[1];
      uniformes.vitesse.value.copy(pluie.sens).multiplyScalar(pluie.vitesseMs);
      uniformes.taille.value.set(pluie.largeurM, pluie.traineeM);
      uniformes.teinte.value.set(pluie.couleur);
      uniformes.opacite.value = pluie.opacite;
      gouttes.visible = true;
    },
    demonter() {
      gouttes.removeFromParent();
      geometrie.dispose();
      matiere.dispose();
      abris.demonter();
    },
  };
}

export function precipitations(scene: Scene, rendu: WebGLRenderer, ensemble: Group, atmosphere: Atmosphere) {
  function desactiverLesAbris() {
    atmosphere.profondeurAbri.value = 0;
    atmosphere.toit.value = null;
  }
  let active: ReturnType<typeof nappe> | undefined;
  let definition: NonNullable<InstantDuCiel['fx']['temps']>['precip'];
  let pluie: ReturnType<typeof meteoSurLesBandes>['pluie'] = null;
  return {
    actualiser(camera: PerspectiveCamera, { fx }: InstantDuCiel) {
      desactiverLesAbris();
      if (definition !== fx.temps?.precip) {
        definition = fx.temps?.precip;
        pluie = meteoSurLesBandes(fx, [{ x0: 0, x1: 0, y: 0 }], LARGEUR_M, { groundM: 0, topGroundM: 0 }, 'immersion').pluie;
      }
      if (!pluie?.averses.length || camera.projectionMatrix.elements[15] === 1) {
        if (active) active.gouttes.visible = false;
        return;
      }
      active ??= nappe(scene, rendu, ensemble, atmosphere);
      active.actualiser(camera, pluie);
    },
    perimerLesAbris() { active?.perimerLesAbris(); },
    demonter() { desactiverLesAbris(); active?.demonter(); active = undefined; },
  };
}
