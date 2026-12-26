/** Les oiseaux d'un ciel : des bandes de freux et des hirondelles qui tournent, chacune autour de son lieu. MyEdO/game#7264 */
import { type Box3, BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';
import type { Atmosphere } from './atmosphere';
import { tirage } from './jardin';

/** Une bande par carré de ce côté (m), un oiseau sur `freux` d'une demi-envergure de freux, les autres d'hirondelle (m). */
const BANDE_M = 190, DEMI_ENVERGURES = { freux: 0.48, hirondelle: 0.17 };

/** Un oiseau de demi-envergure un, le bec vers -z : le corps, la queue et deux ailes en deux plumes. */
function oiseau(): BufferGeometry {
  const g = new BufferGeometry(), corps = [0, 0, -0.5, -0.09, 0, 0, 0.09, 0, 0, -0.09, 0, 0, 0, 0, 0.42, 0.09, 0, 0, 0, 0, 0.3, -0.13, 0, 0.62, 0.13, 0, 0.62];
  const ailes = [-1, 1].flatMap((s) => [0, 0, -0.16, s * 0.5, 0, -0.22, 0, 0, 0.16, s * 0.5, 0, -0.22, s * 0.5, 0, 0.1, 0, 0, 0.16, s * 0.5, 0, -0.22, s, 0, 0.06, s * 0.5, 0, 0.1]);
  g.setAttribute('position', new Float32BufferAttribute([...corps, ...ailes], 3));
  return g;
}

/** Les oiseaux au-dessus d'`etendue`, en mètres de la scène. */
export function volDesOiseaux(etendue: Box3, atmosphere: Atmosphere): InstancedMesh {
  const rand = tirage(8123), places: number[][] = [], vols: number[] = [];
  const { min, max } = etendue;
  for (let x = min.x; x < max.x; x += BANDE_M) for (let z = min.z; z < max.z; z += BANDE_M) {
    const freux = rand() < 0.45, nombre = 3 + Math.floor(rand() * 6), centre = [x + rand() * BANDE_M, (freux ? 26 : 12) + 14 * rand(), z + rand() * BANDE_M], rayon = (freux ? 22 : 12) + 20 * rand(), sens = rand() < 0.5 ? -1 : 1;
    for (let i = 0; i < nombre; i++) {
      places.push([centre[0] + 9 * (rand() - 0.5), centre[1] + 6 * (rand() - 0.5), centre[2] + 9 * (rand() - 0.5), freux ? DEMI_ENVERGURES.freux : DEMI_ENVERGURES.hirondelle]);
      vols.push(rayon * (0.8 + 0.4 * rand()), sens * (freux ? 8 : 13) / rayon, i * 0.35 + rand(), freux ? 11 : 24);
    }
  }
  const matiere = new MeshBasicMaterial({ name: 'oiseau', color: '#17171a', side: DoubleSide });
  matiere.customProgramCacheKey = () => 'oiseau';
  matiere.onBeforeCompile = (s) => {
    s.uniforms.clock = atmosphere.clock;
    s.vertexShader = 'uniform float clock;\nattribute vec4 vol;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      float tour = clock * vol.y + vol.z * 2., bat = sin(clock * vol.w + vol.z * 9.) * smoothstep(-.5, .3, sin(clock * .7 + vol.z * 5.));
      float taille = length(instanceMatrix[0].xyz), penche = .45 * sign(vol.y);
      vec3 transformed = position;
      transformed.y += abs(position.x) * (.18 + .75 * bat);
      transformed.xy = mat2(cos(penche), sin(penche), -sin(penche), cos(penche)) * transformed.xy;
      vec2 avance = sign(vol.y) * vec2(-sin(tour), cos(tour));
      transformed = vec3(-avance.y * transformed.x - avance.x * transformed.z, transformed.y, avance.x * transformed.x - avance.y * transformed.z);
      transformed += vec3(vol.x * cos(tour), 1.6 * sin(tour * 1.7 + vol.z), vol.x * sin(tour)) / taille;`);
  };
  const g = oiseau(), m = new InstancedMesh(g, matiere, places.length), pose = new Matrix4();
  g.setAttribute('vol', new InstancedBufferAttribute(new Float32Array(vols), 4));
  places.forEach(([x, y, z, taille], i) => m.setMatrixAt(i, pose.makeScale(taille, taille, taille).setPosition(x, y, z)));
  m.name = 'oiseaux';
  m.frustumCulled = false;
  return m;
}
