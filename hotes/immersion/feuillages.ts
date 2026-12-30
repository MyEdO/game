/** Les feuilles d'un feuillage servi : ses masses pleines se couvrent de rameaux découpés, que le vent agite. MyEdO/game#7264 */
import {
  Box3,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  MeshLambertMaterial,
  type MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Atmosphere } from './atmosphere';
import { tirage } from './jardin';

/** Le côté (m) d'un rameau, à la racine du rayon (m) du modèle, combien de fois les rameaux couvrent sa surface, les parts de ce
 *  côté dont ils s'en écartent et s'y enfoncent, et celle dont ses masses se retirent sous eux. */
export const RAMEAUX = { coteM: 0.36, couvert: 5, saillie: 0.6, fond: 0.9, retrait: 1.5 };
/** Les feuillages, au nom de la matière servie qui les porte : la part du côté d'un rameau que tient l'un des leurs, ses brins, la largeur
 *  et la longueur de l'un d'eux, et la part de l'olive dans sa couleur. */
export const ESSENCES = {
  feuillage: { cote: 1, brins: 62, large: 0.75, long: 1, olive: 0.6 },
  aiguilles: { cote: 0.5, brins: 190, large: 0.16, long: 1.25, olive: 0.1 },
};
export type Essence = keyof typeof ESSENCES;
/** Le feuillage de la matière servie `nom`, ou rien. */
export const essenceDe = (nom: string): Essence | undefined => (nom in ESSENCES ? nom as Essence : undefined);
/** L'éclat des masses pleines sous leurs rameaux. */
export const OMBRE_DES_MASSES = 0.4;

/** Les rameaux d'`essence` sur `geometrie`, d'un côté `grossis` fois plus grand. */
export function rameauxDe(geometrie: BufferGeometry, essence: Essence, grossis = 1): BufferGeometry {
  const source = geometrie.index ? geometrie.toNonIndexed() : geometrie, p = source.getAttribute('position'), rand = tirage(4335);
  const cote = coteDUnRameau(source, essence) * grossis, { center } = source.boundingSphere!;
  const positions: number[] = [], normales: number[] = [], images: number[] = [];
  const [a, b, c, u, v, n, m, face, droite, haut] = Array.from({ length: 10 }, () => new Vector3());
  let du = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.crossVectors(u.subVectors(b, a), v.subVectors(c, a));
    const double = n.length();
    n.divideScalar(double || 1);
    for (du += RAMEAUX.couvert * double / 2 / cote ** 2; du > 0; du--) {
      let s = rand(), t = rand();
      if (s + t > 1) [s, t] = [1 - s, 1 - t];
      m.copy(a).addScaledVector(u, s).addScaledVector(v, t).addScaledVector(n, cote * (RAMEAUX.saillie - (RAMEAUX.saillie + RAMEAUX.fond) * rand()));
      // Le plan du rameau s'écarte au hasard de la surface ; la lumière, elle, le prend comme la boule du houppier.
      face.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(2.4).addScaledVector(n, 0.7).normalize();
      droite.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(face).normalize();
      haut.crossVectors(face, droite);
      const demi = cote * (0.36 + 0.28 * rand()), jour = m.clone().sub(center).normalize().multiplyScalar(0.7).addScaledVector(n, 0.5).add(new Vector3(0, 0.35, 0)).normalize();
      const image = Math.floor(4 * rand()), x0 = image % 2 / 2, y0 = Math.floor(image / 2) / 2;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        const q = m.clone().addScaledVector(droite, x * demi).addScaledVector(haut, y * demi);
        positions.push(q.x, q.y, q.z);
        normales.push(jour.x, jour.y, jour.z);
        images.push(x0 + (x + 1) / 4, y0 + (y + 1) / 4);
      }
    }
  }
  const rameaux = new BufferGeometry();
  rameaux.setAttribute('position', new Float32BufferAttribute(positions, 3));
  rameaux.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  rameaux.setAttribute('uv', new Float32BufferAttribute(images, 2));
  return rameaux;
}

/** Le côté (m) d'un rameau d'`essence` sur `geometrie`. */
function coteDUnRameau(geometrie: BufferGeometry, essence: Essence): number {
  if (!geometrie.boundingSphere) geometrie.computeBoundingSphere();
  return ESSENCES[essence].cote * RAMEAUX.coteM * Math.sqrt(geometrie.boundingSphere!.radius);
}

/** Les masses pleines de `geometrie`, retirées sous leurs rameaux : chacune se resserre sur son milieu, une masse plus mince que son retrait s'y perd. */
export function massesSousLesRameaux(geometrie: BufferGeometry, essence: Essence): BufferGeometry {
  const plans = geometrie.clone(), p = geometrie.getAttribute('position'), index = geometrie.index, lieux = new Map<string, number>();
  const parents = Array.from({ length: p.count }, (_, i) => {
    const cle = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e3)).join();
    return lieux.get(cle) ?? (lieux.set(cle, i), i);
  });
  const racine = (i: number): number => { while (parents[i] !== i) i = parents[i] = parents[parents[i]]; return i; };
  for (let i = 0; i < (index ?? p).count; i += 3) {
    const [r, s, t] = [0, 1, 2].map((k) => racine(index ? index.getX(i + k) : i + k));
    parents[s] = parents[racine(t)] = r;
  }
  const masses = new Map<number, Box3>(), a = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const r = racine(i);
    if (!masses.has(r)) masses.set(r, new Box3());
    masses.get(r)!.expandByPoint(a.fromBufferAttribute(p, i));
  }
  const retrait = coteDUnRameau(geometrie, essence) * RAMEAUX.retrait, retirees = new Float32Array(3 * p.count);
  const resserrees = new Map([...masses].map(([r, boite]) => {
    const part = boite.getSize(new Vector3()).toArray().map((d) => 1 - 2 * retrait / d);
    return [r, { milieu: boite.getCenter(new Vector3()), part: new Vector3(...(part.every((k) => k > 0) ? part : [0, 0, 0])) }];
  }));
  for (let i = 0; i < p.count; i++) {
    const { milieu, part } = resserrees.get(racine(i))!;
    a.fromBufferAttribute(p, i).sub(milieu).multiply(part).add(milieu).toArray(retirees, 3 * i);
  }
  plans.setAttribute('position', new Float32BufferAttribute(retirees, 3));
  return plans;
}

/** Quatre rameaux d'`essence` sur un canevas, gris clair, que la couleur du feuillage teinte. */
function planche(essence: Essence): CanvasTexture {
  const { brins, large, long } = ESSENCES[essence];
  const toile = document.createElement('canvas');
  toile.width = toile.height = 512;
  const c = toile.getContext('2d')!, rand = tirage(151);
  const feuille = (x: number, y: number, r: number, cap: number, clarte: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(cap);
    c.beginPath();
    c.moveTo(-r * 0.8 * long, 0);
    c.quadraticCurveTo(-0.2 * r, large * r, 1.1 * r * long, 0);
    c.quadraticCurveTo(-0.2 * r, -large * r, -r * 0.8 * long, 0);
    // Un limbe s'éclaircit d'un bord à l'autre, sa nervure en creux.
    const [ton, force] = [52 + rand() * 26, 18 + rand() * 20], limbe = c.createLinearGradient(0, -large * r / 2, 0, large * r / 2);
    [[0, 0.72], [0.48, 1.02], [0.52, 0.84], [1, 1.14]].forEach(([part, k]) => limbe.addColorStop(part, `hsl(${ton} ${force}% ${clarte * k}%)`));
    c.fillStyle = limbe;
    c.fill();
    c.beginPath();
    c.moveTo(-r * 0.7 * long, 0);
    c.lineTo(0.9 * r * long, 0);
    c.lineWidth = 1.1;
    c.strokeStyle = `hsl(${ton} ${force * 0.7}% ${clarte * 0.6}%)`;
    c.stroke();
    c.restore();
  };
  for (const [cx, cy] of [[128, 128], [384, 128], [128, 384], [384, 384]]) for (let i = 0; i < brins; i++) {
    const cap = rand() * 2 * Math.PI, d = 100 * Math.sqrt(rand()), fond = i / brins;
    feuille(cx + d * Math.cos(cap), cy + d * Math.sin(cap), 15 + 10 * rand(), cap + (rand() - 0.5) * 1.8, 34 + 46 * fond + 14 * rand());
  }
  const map = new CanvasTexture(toile);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

const planches = new Map<Essence, CanvasTexture>();
const plancheDe = (essence: Essence) => planches.get(essence) ?? planches.set(essence, planche(essence)).get(essence)!;

/** L'olive que tient tout feuillage ; l'éclat d'un rameau sur la couleur moyenne de ses masses. */
const OLIVE = new Color('#5f6a36'), ECLAT = 1.12;

/** La couleur moyenne d'une matière servie : sa teinte, sur son image. */
function couleurMoyenne({ color, map }: MeshStandardMaterial): Color {
  if (!map) return color.clone();
  const toile = document.createElement('canvas');
  toile.width = toile.height = 16;
  const c = toile.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(map.image as CanvasImageSource, 0, 0, 16, 16);
  const { data } = c.getImageData(0, 0, 16, 16), somme = new Color(0, 0, 0), un = new Color();
  for (let i = 0; i < data.length; i += 4) somme.add(un.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, SRGBColorSpace));
  return somme.multiplyScalar(4 / data.length).multiply(color);
}

/** Le vent : un sommet s'écarte de sa place `lieu`, en mètres de la scène, de `force` mètres au plus. */
export const VENT = `
 uniform float clock;
 vec3 souffle(vec3 lieu, float force) {
   float rafale = .55 + .45 * sin(clock * .37 + lieu.x * .031 + lieu.z * .023);
   return force * rafale * vec3(sin(clock * 1.7 + lieu.x * .8 + lieu.y * .5), .35 * sin(clock * 2.3 + lieu.z * .9), cos(clock * 1.3 + lieu.z * .7 + lieu.y * .4));
 }
`;

/** La matière des rameaux d'`essence` aux masses de matière `masses`, agités par le vent d'`atmosphere`. */
export function matiereDesRameaux(masses: MeshStandardMaterial, essence: Essence, atmosphere: Atmosphere): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ name: 'rameaux', map: plancheDe(essence), color: couleurMoyenne(masses).multiplyScalar(ECLAT).lerp(OLIVE, ESSENCES[essence].olive), side: DoubleSide, alphaTest: 0.42 });
  m.customProgramCacheKey = () => 'rameaux';
  m.onBeforeCompile = (s) => {
    s.uniforms.clock = atmosphere.clock;
    s.vertexShader = VENT + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        transformed += souffle((instanceMatrix * vec4(position, 1.)).xyz, .035);
      #endif`);
    // Une feuille ne s'assombrit pas de se montrer à l'envers.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  return m;
}
