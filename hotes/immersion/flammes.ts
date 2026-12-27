/**
 * Les flammes et les halos des feux allumés, port de `hearths.js` : un halo par foyer, et sur un foyer de bûches ou de braises
 * les langues d'une flamme, d'où montent dehors des braises volantes. Un seul tirage de points les dessine tous.
 */
import {
  Box3,
  BufferGeometry,
  Color,
  CustomBlending,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  type Object3D,
  type Scene,
  ShaderMaterial,
  Vector3,
} from 'three';

/** Un foyer où brûle quelque chose : sa place (m), sa largeur, et `feu` (bûches, braises), `flammeche` (mèche) ou `lampe` (vitres). */
export interface Foyer { place: Vector3; largeurM: number; genre: 'feu' | 'flammeche' | 'lampe' }
export interface FoyerPose extends Foyer { abrite: boolean; couleur: string }

/** Le nœud d'un GLB qui porte ce qui luit (`gabarit.NOEUD_EMISSIF`), et le genre de foyer de ses matières. */
const NOEUD_EMISSIF = 'emet';
const GENRES: Readonly<Record<string, Foyer['genre']>> = { flamme: 'flammeche', vitres: 'lampe', braises: 'feu' };

/** La matière propre à la pose, déjà clonée par le peintre du décor. */
export function eclairerLaMatiere(matiere: MeshStandardMaterial, couleur: string | undefined, energie: number) {
  const meche = GENRES[matiere.name] === 'flammeche';
  if (meche) matiere.visible = couleur !== undefined;
  matiere.emissiveIntensity = couleur === undefined ? 0 : energie;
  if (couleur === undefined) return;
  matiere.color.set(meche ? 0 : couleur);
  matiere.emissive.set(couleur);
  matiere.emissiveMap = null;
}

/** L'écart (m) sous lequel deux morceaux qui luisent sont d'un même foyer : les mèches d'un lustre font chacune le leur. */
const ECART_M: Readonly<Record<Foyer['genre'], number>> = { flammeche: 0.01, lampe: 0.12, feu: Infinity };

/** Les foyers d'un modèle, à son repère. */
export function foyersDuModele(racine: Object3D): Foyer[] {
  racine.updateMatrixWorld(true);
  const foyers: Foyer[] = [];
  racine.getObjectByName(NOEUD_EMISSIF)?.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const genre = GENRES[(Array.isArray(o.material) ? o.material[0] : o.material).name];
    if (!genre) return;
    for (const boite of boites(o, ECART_M[genre])) {
      const taille = boite.getSize(new Vector3()), place = boite.getCenter(new Vector3());
      if (genre === 'feu') place.y = boite.min.y + 0.6 * taille.y;
      foyers.push({ place, largeurM: Math.max(taille.x, taille.z), genre });
    }
  });
  return foyers;
}

/** Les boîtes des triangles de `maillage`, réunies tant que moins de `ecartM` les sépare. */
function boites(maillage: Mesh, ecartM: number): Box3[] {
  const points = maillage.geometry.getAttribute('position'), rangs = maillage.geometry.index;
  const reunies: Box3[] = [], combien = rangs?.count ?? points.count;
  for (let i = 0; i < combien; i += 3) {
    let boite = new Box3().setFromPoints([0, 1, 2].map((k) => new Vector3().fromBufferAttribute(points, rangs ? rangs.getX(i + k) : i + k).applyMatrix4(maillage.matrixWorld)));
    for (let k = reunies.length - 1; k >= 0; k--) {
      if (!boite.clone().expandByScalar(ecartM).intersectsBox(reunies[k])) continue;
      boite = boite.union(reunies[k]);
      reunies.splice(k, 1);
      k = reunies.length;
    }
    reunies.push(boite);
  }
  return reunies;
}

/** Les foyers de `modele` à chacune des `poses`. */
export const foyersPoses = (modele: readonly Foyer[], poses: readonly Matrix4[], abrite: boolean, couleur: string): FoyerPose[] =>
  poses.flatMap((pose) => modele.map((f) => ({ ...f, place: f.place.clone().applyMatrix4(pose), abrite, couleur })));

/** L'étendue (m) du halo d'un genre de foyer ; celui d'un feu suit sa largeur, et reste au-dessus du plancher qui le porte. */
const HALO_M = { flammeche: 0.42, lampe: 1, feu: 1.3 };
/** La hauteur (m) de la flamme d'une mèche. */
const MECHE_M = 0.2;
/** Les langues d'un feu, et les braises volantes d'un feu du dehors (`hearths.js`). */
const LANGUES = 37, BRAISES = 14;
/** La largeur (m) du brasero de `hearths.js`, dont les autres feux gardent les proportions. */
const BRASERO_M = 0.56;
/** Au-delà de deux largeurs de brasero, les langues se resserrent au cœur et montent plus haut. */
const GRANDE_VASQUE_M = 2 * BRASERO_M;
/** Ce qu'une langue cache de ce qui est derrière elle, de 0 à 1 : une flamme se lit devant une pierre qu'elle éclaire. */
const COUVRE = 0.9;
/** Ce que la nuit donne au halo d'un foyer abrité, à toute heure. */
const PENOMBRE = 0.55;

/** Dessine dans `scene` les flammes des `foyers`. */
export function brulerLesFoyers(scene: Scene, foyers: readonly FoyerPose[]) {
  const places: number[] = [], formes: number[] = [], teintes: number[] = [];
  for (const { place, largeurM, genre, abrite, couleur } of foyers) {
    const taille = genre === 'feu' ? Math.min(2.1, Math.max(0.35, largeurM / BRASERO_M)) : 1, penombre = abrite ? PENOMBRE : 0;
    const feu = genre === 'feu', teinte = new Color(couleur);
    const grand = feu && largeurM > GRANDE_VASQUE_M;
    const poser = (id: number, rayon: number, hauteur = taille * 0.57) => {
      places.push(place.x, place.y, place.z);
      formes.push(id, rayon, taille, penombre);
      teintes.push(teinte.r, teinte.g, teinte.b, hauteur);
    };
    poser(0, HALO_M[genre] * taille);
    if (genre === 'flammeche') poser(-1, MECHE_M);
    if (!feu) continue;
    for (let j = 1; j <= LANGUES; j++) {
      poser(j, taille);
      if (grand) poser(j - 0.5, taille, taille * 0.9);
    }
    if (!abrite) for (let j = 1; j <= BRAISES; j++) poser(LANGUES + j, 0.052);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometrie.setAttribute('forme', new Float32BufferAttribute(formes, 4));
  geometrie.setAttribute('teinte', new Float32BufferAttribute(teintes, 4));
  const uniforms = { t: { value: 0 }, night: { value: 0 }, hauteur: { value: 1 }, couvre: { value: COUVRE } };
  const matiere = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms,
    vertexShader: `
      uniform float t,night,hauteur;attribute vec4 forme,teinte;
      varying vec3 flamme;varying float langue;
      void main(){
        vec3 p=position;
        float id=forme.x,r=forme.y,k=forme.z;
        float graine=id*13.623+p.x*.732+p.z*.323;
        float pouls=.91+.08*sin(t*8.+graine)+.055*sin(t*16.+graine);
        langue=0.;
        if(id>0.){
          float vie=fract(graine+t*(.77+.23*sin(graine))),braise=step(${LANGUES}.5,id);
          langue=1.-braise;
          p.xz+=k*min(1.,k*.57/teinte.w)*(vec2(.26*sin(graine),.26*cos(graine))*(1.-vie)+vec2(.06+.17*braise,.042)*vie*vie+.067*sin(1.7*graine+t*6.+7.*vie));
          p.y+=vie*(teinte.w*(2.+sin(graine))/3.+1.15*braise);
          r*=(1.-vie)*.42+.034;
          flamme=mix(2.6*pow(teinte.rgb,vec3(.82)),.9*pow(teinte.rgb,vec3(1.7)),sqrt(vie))*pouls;
        }else if(id<0.){langue=1.;flamme=1.9*teinte.rgb*pouls;}
        else flamme=teinte.rgb*(.14+.55*max(night,forme.w))*pouls;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*(v+vec4(0.,0.,.03,0.));
        gl_PointSize=clamp(hauteur*r*projectionMatrix[1][1]*.68/max(.55,-v.z),1.,384.);
        flamme*=1.-smoothstep(44.,87.,-v.z);
        if(-v.z>87.)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float couvre;varying vec3 flamme;varying float langue;
      void main(){
        vec2 q=(gl_PointCoord-.5)*2.;
        q.x*=1.+langue*max(0.,.5-q.y)*1.1;
        float bord=max(0.,1.-length(q));
        gl_FragColor=vec4(flamme*pow(bord,2.85),pow(bord,1.7)*langue*couvre);
      }`,
  });
  const points = new Points(geometrie, matiere);
  points.frustumCulled = false;
  points.renderOrder = 1;
  scene.add(points);
  return {
    /** Les flammes à l'instant `t` (s), la nuit tombée de 0 à 1, sur un écran haut de `hauteur` pixels. */
    animer(t: number, nuit: number, hauteur: number) {
      uniforms.t.value = t;
      uniforms.night.value = nuit;
      uniforms.hauteur.value = hauteur;
    },
    demonter() {
      scene.remove(points);
      geometrie.dispose();
      matiere.dispose();
    },
  };
}
