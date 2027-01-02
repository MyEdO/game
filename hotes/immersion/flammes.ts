/**
 * Les flammes et les halos des feux allumés, port de `hearths.js` : un halo par foyer, et sur un foyer de bûches ou de braises
 * les langues d'une flamme, d'où montent dehors des braises volantes. Un seul tirage de points les dessine tous.
 */
import {
  Box3,
  BufferGeometry,
  Color,
  CustomBlending,
  CylinderGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  type MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  type Object3D,
  type Scene,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Atmosphere } from './atmosphere';
import { LANTERNES, toutesAllumees } from './lanternes';
import { ALLUMAGE, enVerre } from './verreDeLanterne';

/** Un foyer où brûle quelque chose : sa place (m), sa largeur, la hauteur `cireM` de la chandelle à poser sous lui, et `feu` (bûches, braises), `flammeche` (mèche), `lampe` (vitres) ou `vapeur` (un brassin chaud). */
export interface Foyer { place: Vector3; largeurM: number; cireM?: number; genre: 'feu' | 'flammeche' | 'lampe' | 'vapeur' }
export interface FoyerPose extends Foyer { abrite: boolean; couleur: string }

/** Le nœud d'un GLB qui porte ce qui luit (`gabarit.NOEUD_EMISSIF`), et le genre de foyer de ses matières. */
const NOEUD_EMISSIF = 'emet';
const GENRES: Readonly<Record<string, Foyer['genre']>> = { flamme: 'flammeche', vitres: 'lampe', braises: 'feu' };

/** La matière d'un GLB qui dit d'où monte une vapeur ; sa forme ne se dessine pas. */
export const VAPEUR = 'vapeur';
/** La lueur que prend une vapeur, sous un toit où brûle toujours un feu. */
const BUEE = '#8a7c69';

/** La matière propre à la pose, déjà clonée par le peintre du décor ; la forme d'une flamme ne se dessine pas, elle dit où brûle la vraie. */
export function eclairerLaMatiere(matiere: MeshStandardMaterial, couleur: string | undefined, energie: number) {
  const genre = GENRES[matiere.name];
  if (genre === 'flammeche') { matiere.visible = false; return; }
  if (genre === 'lampe') return enVerre(matiere, couleur === undefined ? undefined : new Color(couleur), couleur === undefined ? 0 : energie);
  matiere.emissiveIntensity = couleur === undefined ? 0 : energie;
  if (couleur === undefined) return;
  matiere.color.set(couleur);
  matiere.emissive.set(couleur);
  matiere.emissiveMap = null;
}

/** Du milieu d'une lanterne au sommet de sa chandelle (m). */
const SOUS_LA_FLAMME_M = 0.045;

/** L'écart (m) sous lequel deux morceaux qui luisent sont d'un même foyer : les mèches d'un lustre font chacune le leur. */
const ECART_M: Readonly<Record<Foyer['genre'], number>> = { flammeche: 0.01, lampe: 0.12, feu: Infinity, vapeur: Infinity };

/** La hauteur (m) d'une flamme modelée au-delà de laquelle elle brûle en feu, et non sur une mèche. */
const FLAMME_HAUTE_M = 0.14;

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
      const haute = genre === 'flammeche' && taille.y > FLAMME_HAUTE_M;
      if (genre === 'feu') place.y = boite.min.y + 0.6 * taille.y;
      if (haute) place.y = boite.min.y + 0.1 * taille.y;
      foyers.push({ place, largeurM: haute ? taille.y : Math.max(taille.x, taille.z), genre: haute ? 'feu' : genre, ...(genre === 'lampe' && { cireM: taille.y / 2 - SOUS_LA_FLAMME_M }) });
    }
  });
  return foyers;
}

/** Les vapeurs d'un modèle à chacune des `poses` : une par matière `VAPEUR`, à son dessus. */
export function vapeursPosees(racine: Object3D, poses: readonly Matrix4[], abrite: boolean): FoyerPose[] {
  racine.updateMatrixWorld(true);
  const vapeurs: Foyer[] = [];
  racine.traverse((o) => {
    if (!(o instanceof Mesh) || o.material.name !== VAPEUR) return;
    const boite = new Box3().setFromObject(o), taille = boite.getSize(new Vector3());
    vapeurs.push({ place: boite.getCenter(new Vector3()).setY(boite.max.y), largeurM: Math.max(taille.x, taille.z), genre: 'vapeur' });
  });
  return foyersPoses(vapeurs, poses, abrite, BUEE);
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
/** Les volutes d'une vapeur, chacune à son âge. */
const VOLUTES = 9;
/** La hauteur (m) de la flamme d'une mèche. */
const MECHE_M = 0.085;
/** Celle d'une lanterne, qui tient dans son verre. */
const FLAMME_DE_LAMPE_M = 0.075;
/** Ce que vaut la pénombre d'un foyer qui ne s'allume qu'à la nuit. */
const A_LA_NUIT = -1;
/** Le rayon (m) d'une chandelle de lanterne, et sa cire. */
const CHANDELLE = { rayonM: 0.022, cire: 0xb9a06c };
/** Les langues d'un brasero et celles qu'un foyer porte au plus, et les braises volantes d'un feu du dehors (`hearths.js`). */
const LANGUES = 5, LANGUES_AU_PLUS = 17, BRAISES = 14;
/** La largeur (m) du brasero de `hearths.js`, dont les autres feux gardent les proportions. */
const BRASERO_M = 0.56;
/** La hauteur (m) de la plus haute langue d'un brasero. */
const LANGUE_M = 0.8;
/** Ce qu'une langue cache de ce qui est derrière elle, de 0 à 1 : une flamme se lit devant une pierre qu'elle éclaire. */
const COUVRE = 0.9;
/** Ce que la nuit donne au halo d'un foyer abrité, à toute heure. */
const PENOMBRE = 0.55;

/** Les points des flammes, des halos et des volutes des `foyers`. */
function pointsDesFoyers(foyers: readonly FoyerPose[]) {
  const places: number[] = [], formes: number[] = [], teintes: number[] = [];
  for (const { place, largeurM, genre, abrite, couleur } of foyers) {
    const taille = genre === 'feu' ? Math.min(2.1, Math.max(0.35, largeurM / BRASERO_M)) : 1, penombre = abrite ? PENOMBRE : genre === 'lampe' ? A_LA_NUIT : 0;
    const teinte = new Color(couleur);
    const poser = (id: number, rayon: number, hauteur = 0) => {
      places.push(place.x, place.y, place.z);
      formes.push(id, rayon, taille, penombre);
      teintes.push(teinte.r, teinte.g, teinte.b, hauteur);
    };
    if (genre === 'vapeur') {
      for (let j = 1; j <= VOLUTES; j++) poser(-1 - j, largeurM);
      continue;
    }
    poser(0, HALO_M[genre] * taille);
    if (genre === 'flammeche') poser(-1, MECHE_M);
    if (genre === 'lampe') poser(-1, FLAMME_DE_LAMPE_M);
    if (genre !== 'feu') continue;
    // Les langues d'un foyer s'écartent du cœur en tournesol, la plus haute au milieu.
    const langues = Math.min(LANGUES_AU_PLUS, Math.max(3, Math.round(LANGUES * taille ** 1.6)));
    for (let j = 1; j <= langues; j++) poser(j, Math.sqrt((j - 1) / langues) * 0.36 * BRASERO_M * taille, LANGUE_M * taille ** 0.7 * (1 - 0.55 * Math.sqrt((j - 1) / langues)));
    if (!abrite) for (let j = 1; j <= BRAISES; j++) poser(LANGUES_AU_PLUS + j, 0.052, taille * 0.57);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometrie.setAttribute('forme', new Float32BufferAttribute(formes, 4));
  geometrie.setAttribute('teinte', new Float32BufferAttribute(teintes, 4));
  return geometrie;
}

/** Dessine dans `scene` les flammes des `foyers` ; celles des lanternes du dehors, où `lanternes` les dit allumées. */
export function brulerLesFoyers(scene: Scene, foyers: readonly FoyerPose[], lanternes: Atmosphere['lanternes'] = { value: toutesAllumees() }) {
  const uniforms = { t: { value: 0 }, night: { value: 0 }, hauteur: { value: 1 }, couvre: { value: COUVRE }, lanternes };
  const matiere = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms,
    vertexShader: `
      uniform float t,night,hauteur;attribute vec4 forme,teinte;
      varying vec3 flamme;varying float langue,naissance;
      ${ALLUMAGE}
      ${LANTERNES}
      void main(){
        vec3 p=position;
        float id=forme.x,r=forme.y,k=forme.z;
        float graine=id*13.623+p.x*.732+p.z*.323;
        float pouls=.91+.08*sin(t*8.+graine)+.055*sin(t*16.+graine);
        langue=0.;naissance=graine;
        float large=2.*r;
        if(id>${LANGUES_AU_PLUS}.5){
          float vie=fract(graine+t*(.77+.23*sin(graine)));
          p.xz+=k*min(1.,k*.57/teinte.w)*(vec2(.26*sin(graine),.26*cos(graine))*(1.-vie)+vec2(.23,.042)*vie*vie+.067*sin(1.7*graine+t*6.+7.*vie));
          p.y+=vie*(teinte.w*(2.+sin(graine))/3.+1.15);
          large*=(1.-vie)*.42+.034;
          flamme=mix(2.6*pow(teinte.rgb,vec3(.82)),.9*pow(teinte.rgb,vec3(1.7)),sqrt(vie))*pouls;
        }else if(id>0.){
          float tour=id*2.39996+p.x;
          p.xz+=r*vec2(cos(tour),sin(tour));
          large=teinte.w*(.94+.06*sin(t*5.+graine));
          p.y+=.44*large;
          langue=2.;flamme=pow(teinte.rgb,vec3(.6));
        }else if(id<-1.5){
          // Une volute : elle naît au ras du brassin, s'élargit et se défait en montant.
          float vie=fract(graine*.37+t*.085),tour=id*2.39996+floor(graine*.37+t*.085)*1.7;
          p.xz+=r*(.3*vec2(cos(tour),sin(tour))+vie*vec2(.16*sin(t*.31+graine),.16*cos(t*.27+graine)));
          p.y+=.06+1.35*vie;
          large=r*(.75+1.1*vie);
          langue=3.;naissance=graine+t*.05;flamme=teinte.rgb*.34*smoothstep(0.,.18,vie)*pow(1.-vie,1.5);
        }else if(id<0.){langue=1.;flamme=vec3(1.,.96+.04*sin(graine),.9)*pouls;}
        else flamme=teinte.rgb*(.14+.55*max(night,forme.w))*pouls;
        float brule=forme.w<0.?allumage(night)*lanterneAllumee(position.xz):1.;
        flamme*=brule;langue*=brule;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*(v+vec4(0.,0.,.03,0.));
        gl_PointSize=clamp(hauteur*large*projectionMatrix[1][1]*(langue>1.5?.5:.34)/max(.55,-v.z),1.,langue>1.5?1024.:384.);
        if(langue<1.5)flamme*=1.-smoothstep(44.,87.,-v.z);
        if(-v.z>87.)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float couvre,t;varying vec3 flamme;varying float langue,naissance;
      float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float bruit(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),mix(grain(i+vec2(0.,1.)),grain(i+vec2(1.,1.)),f.x),f.y);
      }
      void main(){
        vec2 q=(gl_PointCoord-.5)*2.;
        if(langue>2.5){
          float rond=max(0.,1.-length(q)),volute=bruit(q*1.9+naissance*3.)*.6+bruit(q*4.3-naissance*5.)*.4;
          float voile=smoothstep(0.,.7,rond)*smoothstep(.22,.8,volute);
          gl_FragColor=vec4(flamme*voile,dot(flamme,vec3(1.1))*voile);
          return;
        }
        if(langue>1.5){
          // Une langue de feu : une goutte que le bruit tord et effiloche en montant, du rouge de son bord au jaune de son cœur.
          float y=1.-gl_PointCoord.y;
          vec2 air=vec2(q.x*1.7+naissance*7.3,y*2.3-t*1.9+naissance*3.1);
          float n=bruit(air)*.6+bruit(air*2.3)*.28+bruit(air*5.1)*.12;
          float x=q.x+(n-.5)*1.5*y+.16*sin(t*2.7+naissance*5.)*y*y;
          float ventre=.62*pow(y+.015,.42)*pow(max(0.,1.-y),.75);
          float chaleur=1.-abs(x)/max(ventre,.001)-(n-.35)*1.5*y;
          float nette=smoothstep(0.,.13,chaleur)*smoothstep(0.,.05,y);
          float coeur=clamp(chaleur*(1.25-.75*y),0.,1.);
          vec3 feu=mix(vec3(.62,.07,.004),vec3(1.5,.42,.035),smoothstep(0.,.32,coeur));
          feu=mix(feu,vec3(2.3,1.25,.3),smoothstep(.3,.8,coeur));
          float voile=nette*mix(.55,couvre,coeur);
          gl_FragColor=vec4(feu*flamme*voile,voile);
          return;
        }
        if(langue>.01){
          // La flamme d'une mèche : une goutte nette, bleue à son pied, blanche au cœur, orangée à sa pointe.
          float y=(1.-gl_PointCoord.y-.12)/.76,x=q.x+.1*sin(t*2.3+naissance*5.)*y*y;
          float ventre=.52*pow(clamp(y,0.,1.)+.004,.5)*pow(clamp(1.-y,0.,1.),.8);
          float chaleur=1.-abs(x)/max(ventre,.001),nette=smoothstep(0.,.22,chaleur)*step(0.,y)*step(y,1.);
          float coeur=clamp(chaleur*1.5,0.,1.)*smoothstep(.04,.3,y);
          vec3 feu=mix(vec3(1.5,.5,.06),vec3(2.7,2.05,1.05),coeur*(1.-.45*y));
          feu=mix(vec3(.16,.3,.9),feu,smoothstep(.02,.2,y));
          float voile=nette*mix(.7,1.,coeur)*langue;
          gl_FragColor=vec4(feu*flamme*voile,voile);
          return;
        }
        float bord=max(0.,1.-length(q));
        gl_FragColor=vec4(flamme*pow(bord,2.85),0.);
      }`,
  });
  const points = new Points(pointsDesFoyers(foyers), matiere), cire = new CylinderGeometry(CHANDELLE.rayonM, CHANDELLE.rayonM, 1, 8), cireTeinte = new MeshLambertMaterial({ color: CHANDELLE.cire });
  points.frustumCulled = false;
  points.renderOrder = 1;
  scene.add(points);
  let chandelles: InstancedMesh | undefined;
  const planter = (portees: readonly FoyerPose[]) => {
    chandelles?.removeFromParent();
    chandelles?.dispose();
    const cierges = portees.filter((f) => f.cireM !== undefined && f.cireM > 0);
    chandelles = cierges.length ? new InstancedMesh(cire, cireTeinte, cierges.length) : undefined;
    cierges.forEach(({ place, cireM }, i) => chandelles!.setMatrixAt(i, new Matrix4().makeScale(1, cireM!, 1).setPosition(place.x, place.y - SOUS_LA_FLAMME_M - cireM! / 2, place.z)));
    if (chandelles) scene.add(chandelles);
  };
  planter(foyers);
  return {
    /** Les foyers allumés deviennent `neufs`. */
    tenir(neufs: readonly FoyerPose[]) {
      points.geometry.dispose();
      points.geometry = pointsDesFoyers(neufs);
      planter(neufs);
    },
    /** Les flammes à l'instant `t` (s), la nuit tombée de 0 à 1, sur un écran haut de `hauteur` pixels. */
    animer(t: number, nuit: number, hauteur: number) {
      uniforms.t.value = t;
      uniforms.night.value = nuit;
      uniforms.hauteur.value = hauteur;
    },
    demonter() {
      points.removeFromParent();
      planter([]);
      for (const chose of [cire, cireTeinte, points.geometry, matiere]) chose.dispose();
    },
  };
}
export type Flammes = ReturnType<typeof brulerLesFoyers>;
