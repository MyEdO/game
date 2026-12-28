/**
 * Les images d'une matière (`<domaine>--<id>`) servies sous `textures/` : jumeau du choix de l'hôte Godot pour le volume
 * (`VolumeDeScene._matiere`, `albedo_de`, `texturer`) et pour les surfaces d'un kit (`MontageDeComposition.peindre`).
 * L'existence d'une image se lit à la liste des fichiers servis, jamais par une requête.
 */
import {
  CanvasTexture,
  Color,
  DoubleSide,
  type Material,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  type TextureLoader,
  Vector2,
  Vector3,
} from 'three';
import { dessinDeLEmbleme, type Catalogue, type EmblemeResolu } from '../../src/noyau/index';
import { ABRIS, SOL_LEVE, type Atmosphere } from './atmosphere';
import { lierre } from './jardin';

/** Un motif de texture tous les `METRES_PAR_MOTIF` mètres (`MiseEnPage.METRES_PAR_MOTIF`). */
export const METRES_PAR_MOTIF = 2;
/** La rugosité des matières du volume. */
const RUGOSITE = 0.85;

/** Les images d'une matière : l'albédo, s'il est teint par la couleur de la surface (une neutre), le relief et la carte
 *  ARM (occlusion, rugosité et métal dans ses canaux rouge, vert et bleu, comme les `_arm_` de Poly Haven). */
export interface ImagesDeMatiere {
  albedo: string | null;
  teinte: boolean;
  relief: string | null;
  arm: string | null;
}

const neutreDe = (nom: string) => `${nom}.neutre.jpg`;
const textureDe = (nom: string) => `${nom}.jpg`;
const reliefDe = (nom: string) => `${nom}.normale.jpg`;
const armDe = (nom: string) => `${nom}.arm.jpg`;

/** Les images de la matière `nom` d'une surface du volume parmi les fichiers `presents` : sa neutre, teinte par la
 *  couleur des sommets, sinon sa texture, non teinte, son relief et sa carte ARM ; sans albédo, la couleur des sommets
 *  seule. */
export function imagesDuVolume(nom: string, presents: ReadonlySet<string>): ImagesDeMatiere {
  const albedo = presents.has(neutreDe(nom)) ? neutreDe(nom) : presents.has(textureDe(nom)) ? textureDe(nom) : null;
  if (albedo === null) return { albedo, teinte: true, relief: null, arm: null };
  return { albedo, teinte: albedo === neutreDe(nom), relief: presents.has(reliefDe(nom)) ? reliefDe(nom) : null, arm: presents.has(armDe(nom)) ? armDe(nom) : null };
}

/** Les images de la matière `nom` d'une surface de kit, s'il en a une, parmi les fichiers `presents`, sa surface `coloree` ou non par
 *  la palette de son arête : texturée si sa texture est servie, sa neutre à la place sous une couleur, son relief et sa
 *  carte ARM. */
export function imagesDuKit(nom: string | undefined, coloree: boolean, presents: ReadonlySet<string>): ImagesDeMatiere {
  if (nom === undefined || !presents.has(textureDe(nom))) return { albedo: null, teinte: coloree, relief: null, arm: null };
  const albedo = coloree && presents.has(neutreDe(nom)) ? neutreDe(nom) : textureDe(nom);
  return { albedo, teinte: coloree, relief: presents.has(reliefDe(nom)) ? reliefDe(nom) : null, arm: presents.has(armDe(nom)) ? armDe(nom) : null };
}

/** Les textures lues sous `adresse`, chacune une fois, répétées au motif métrique. */
export function texturesServies(chargeur: TextureLoader, adresse: string): (fichier: string, couleur: boolean) => Promise<Texture> {
  const lues = new Map<string, Promise<Texture>>();
  return (fichier, couleur) => {
    const deja = lues.get(fichier);
    if (deja) return deja;
    const url = `${adresse}/${fichier}`;
    const lue = chargeur.loadAsync(url).then((t) => {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.repeat.set(1 / METRES_PAR_MOTIF, 1 / METRES_PAR_MOTIF);
      if (couleur) t.colorSpace = SRGBColorSpace;
      return t;
    }).catch((cause: unknown) => {
      throw new Error('Image illisible : ' + url, { cause });
    });
    lues.set(fichier, lue);
    return lue;
  };
}

/** La texture de l'emblème `id` de la garde-robe : son document SVG rastérisé à 512 × 512. */
export function texturesDEmblemes(chargeur: TextureLoader, catalogue: Catalogue): (id: string) => Promise<Texture> {
  return async (id) => {
    // l'id lu du nom de la matière, vérifié au catalogue sur la ligne suivante
    const svg = dessinDeLEmbleme({ id: id as EmblemeResolu['id'] }, catalogue);
    if (svg === undefined) throw new Error('Emblème absent : ' + id);
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    doc.documentElement.setAttribute('width', '512');
    doc.documentElement.setAttribute('height', '512');
    const xml = new XMLSerializer().serializeToString(doc);
    const t = await chargeur.loadAsync('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
    t.colorSpace = SRGBColorSpace;
    return t;
  };
}

/** Les cartes de la carte ARM `arm` d'une matière three : son occlusion, sa rugosité et son métal lus de ses canaux
 *  rouge, vert et bleu, aux scalaires 1 qui les prennent tels quels ; aucune sans carte. */
async function cartesARM(arm: string | null, lire: ReturnType<typeof texturesServies>): Promise<Partial<Pick<MeshStandardMaterial, 'aoMap' | 'roughnessMap' | 'metalnessMap' | 'roughness' | 'metalness'>>> {
  if (arm === null) return {};
  const carte = await lire(arm, false);
  return { aoMap: carte, roughnessMap: carte, metalnessMap: carte, roughness: 1, metalness: 1 };
}

/** La matière `nom` d'une surface du volume : celle du prototype d'Ubersreik si `nom` en est une (`matiereDuPrototype`,
 *  sous `milieu`), sinon celle du jeu aux images `images`, texturée, teinte par ses sommets sous une neutre, sinon la
 *  couleur de ses sommets, sa rugosité celle des matières du volume sans carte ARM ; visible des deux côtés. */
export async function matiereDuVolume(nom: string, images: ImagesDeMatiere, lire: ReturnType<typeof texturesServies>, milieu: MilieuDuPrototype): Promise<Material> {
  const prototype = await matiereDuPrototype(nom, lire, milieu);
  if (prototype) return prototype;
  const [map, normalMap, arm] = await Promise.all([images.albedo ? lire(images.albedo, true) : null, images.relief ? lire(images.relief, false) : null, cartesARM(images.arm, lire)]);
  return new MeshStandardMaterial({ name: nom, map, normalMap, vertexColors: images.teinte, roughness: RUGOSITE, side: DoubleSide, ...arm });
}

/** Ce que lisent les matières du prototype : les uniformes d'atmosphère, l'origine du relevé (`Scene.origineDuReleve`,
 *  le point du prototype qu'est l'origine de la scène) et les textures des emblèmes (`texturesDEmblemes`). */
type MilieuDuPrototype = {
  atmosphere: Atmosphere;
  origine: { x: number; z: number };
  lireReleve?: ReturnType<typeof texturesServies>;
  emblemes: ReturnType<typeof texturesDEmblemes>;
};

/** Ce que `patina` ajoute à une matière : le bois (son grain délavé) ou la pierre. */
type Patine = 'bois' | 'pierre';
/** Les matières texturées de `patina` (`optics.js`) : leur relief en bosse, leur patine, et la surface du volume dont elles prennent les images, à défaut de celles du prototype. */
const PATINES: Readonly<Record<string, { profondeur: number; patine: Patine; images?: string; fond?: number }>> = {
  stone: { profondeur: 0.19, patine: 'pierre' }, brick: { profondeur: 0.16, patine: 'pierre' }, roof: { profondeur: 0.18, patine: 'pierre' },
  lime: { profondeur: 0.08, patine: 'pierre' }, fieldstone: { profondeur: 1.04, patine: 'pierre' }, clay: { profondeur: 0.88, patine: 'pierre' }, mortar: { profondeur: 0.9, patine: 'pierre' },
  moellon: { profondeur: 1, patine: 'pierre', images: 'prop--pierre-atre' },
  ashlar: { profondeur: 0.4, patine: 'pierre', images: 'structure--mur-de-chateau' },
  platre: { profondeur: 0.12, patine: 'pierre', images: 'prop--albatre' }, torchis: { profondeur: 0.8, patine: 'pierre', images: 'prop--terre-battue', fond: 0xe8d3b6 }, planche: { profondeur: 0.6, patine: 'bois', images: 'terrain--plancher' },
  oak: { profondeur: 0.09, patine: 'bois' }, door: { profondeur: 0.11, patine: 'bois' }, ash: { profondeur: 0.84, patine: 'bois' }, worn: { profondeur: 0.8, patine: 'bois' },
};

/** La matière `nom` du prototype d'Ubersreik (`city.js`, `patina`, `joinery`, `foliage`), ses cartes lues sous leur nom
 *  du prototype (`<nom>.webp`, `<nom>N.webp`, `<nom>A.webp`), sans répétition, `enseigne-peinte:<texte>` la toile de `fascia` (`joinery.js`), `embleme:<id>` l'emblème `id` de la
 *  garde-robe (`texturesDEmblemes`) ; aucune si `nom` n'en est pas une. */
async function matiereDuPrototype(nom: string, lire: ReturnType<typeof texturesServies>, milieu: MilieuDuPrototype): Promise<Material | null> {
  const carte = async (fichier: string, couleur: boolean, lecture = lire) => {
    const t = await lecture(fichier, couleur);
    t.repeat.set(1, 1);
    t.anisotropy = 8;
    return t;
  };
  const origine = new Vector3(milieu.origine.x, 0, milieu.origine.z);
  if (nom.startsWith('enseigne-image:')) {
    if (!milieu.lireReleve) throw new Error('Dossier du relevé absent pour ' + nom);
    const map = await carte(nom.slice('enseigne-image:'.length), true, milieu.lireReleve);
    return new MeshLambertMaterial({ name: nom, vertexColors: true, map, alphaTest: 0.4 });
  }
  if (nom.startsWith('embleme:')) {
    const map = await milieu.emblemes(nom.slice('embleme:'.length));
    map.anisotropy = 8;
    return new MeshLambertMaterial({ name: nom, side: DoubleSide, vertexColors: true, map, alphaTest: 0.4 });
  }
  if (nom.startsWith('enseigne-peinte:')) return enseignePeinte(nom.slice('enseigne-peinte:'.length));
  switch (nom) {
    case 'flat':
      return new MeshLambertMaterial({ name: nom, side: DoubleSide, vertexColors: true });
    case 'fente':
      return new MeshBasicMaterial({ name: nom, vertexColors: true });
    case 'glow':
      return new MeshBasicMaterial({ name: nom, vertexColors: true, side: DoubleSide });
    case 'iron':
      return new MeshStandardMaterial({ name: nom, vertexColors: true, metalness: 0.67, roughness: 0.36, side: DoubleSide });
    case 'ivy':
      return Object.assign(lierre(), { name: nom });
    case 'lattice':
      return lattice();
    case 'vitrail':
      return vitrail();
  }
  const texturee = PATINES[nom];
  if (!texturee) return null;
  const { profondeur, patine, images, fond = 0xffffff } = texturee;
  const [albedo, normale, arm] = images ? [`${images}.neutre.jpg`, `${images}.normale.jpg`] : [`${nom}.webp`, `${nom}N.webp`, `${nom}A.webp`];
  const [map, relief, surface] = await Promise.all([carte(albedo, true), normale ? carte(normale, false) : null, arm ? carte(arm, false) : null]);
  const m = new MeshStandardMaterial({ name: nom, color: fond, map, bumpMap: relief ? null : map, normalMap: relief, normalScale: new Vector2().setScalar(images ? profondeur : 0.97), bumpScale: profondeur, roughness: 0.82, vertexColors: true, side: DoubleSide });
  patina(m, patine, { surface }, milieu.atmosphere, origine);
  return m;
}

/** La toile de `fascia` (`joinery.js`) qui porte `words` : lettres d'or en Cinzel sur deux cadres, deux losanges, usée ;
 *  peinte une fois chargée la police Cinzel que déclare le kit (`hotes/kit/jetons.css`). */
async function enseignePeinte(words: string): Promise<MeshStandardMaterial> {
  await document.fonts.load('bold 174px "Cinzel"');
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.fillStyle = '#ffda91';
  g.strokeStyle = '#e2b569';
  g.lineWidth = 7;
  g.strokeRect(16, 19, 2016, 282);
  g.lineWidth = 3;
  g.strokeRect(28, 30, 1992, 259);
  g.font = 'bold 174px "Cinzel",Georgia,serif';
  g.fillText(words, 1024, 215, 1730);
  for (const k of [87, 1961]) {
    g.save();
    g.translate(k, 160);
    g.rotate(Math.PI / 4);
    g.fillRect(-18, -18, 36, 36);
    g.restore();
  }
  for (let i = 1; i < 9600; i++) g.clearRect(1024 + 1023 * Math.sin(i * 74.08), 160 + 159 * Math.sin(i * 2.045), 1 + (i % 9), 1 + (i % 3));
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ name: `enseigne-peinte:${words}`, map, alphaTest: 0.29, roughness: 0.58, side: DoubleSide });
}

/** Le grain de bruit de `patina` et de `lens` (`field`, `optics.js`), en coordonnées monde du prototype. */
export const CHAMP = `
float rand2(vec2 p) {
 vec3 a=fract(vec3(p.xyx)*.1031);
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float grain(vec2 p) {
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(rand2(i),rand2(i+vec2(1,0)),f.x),mix(rand2(i+vec2(0,1)),rand2(i+1.),f.x),f.y);
}
`;

/** `patina` du prototype (`optics.js`) posée sur la matière `m`, selon sa `patine` : vieillissement, suie et humidité au repère du
 *  relevé (la position monde plus `origine`), relief de la carte `surface` (`<id>A`), lueur des fenêtres peintes de
 *  la façade. */
function patina(m: MeshStandardMaterial, patine: Patine, cartes: { surface: Texture | null }, atmosphere: Atmosphere, origine: Vector3): void {
  const arm = cartes.surface;
  m.customProgramCacheKey = () => 'patina:' + patine;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, atmosphere);
    s.uniforms.origine = { value: origine };
    if (arm) s.uniforms.surface = { value: arm };

    s.vertexShader =
      'uniform vec3 origine;varying vec3 site;varying vec3 wallAxis;attribute vec2 usure;varying vec2 vUsure;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       vec4 place=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         place=instanceMatrix*place;
       #endif
       vUsure=usure*vec2(1.,smoothstep(.25,.6,abs(normal.y)));
       site=(modelMatrix*place).xyz+origine;wallAxis=normalize(vec3(normal.z,.00001,-normal.x));`,
      );
    s.fragmentShader =
      (arm ? 'uniform sampler2D surface;\n' : '') +
      'uniform vec3 origine;\n' + ABRIS + SOL_LEVE +
      'uniform float night,wet,clock,rain;varying vec3 site;varying vec3 wallAxis;varying vec2 vUsure;\n' +
      CHAMP +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
       vec2 soil=site.xz;
       float surLeSol=site.y-altitudeDuSol(soil);
       float age=grain(soil*.52+site.y*.33)*.57+grain(soil*2.7+site.y*1.67)*.28+grain(soil*14.+site.y*7.)*.15;
       float lowWall=1.-smoothstep(-.4,.75+age*1.8,surLeSol);
       float soot=grain((site.xz+site.y*.025)*3.25);
       diffuseColor.rgb*=mix(vec3(.50,.564,.539),vec3(1.05),1.-lowWall*(.62+soot*.6));
       diffuseColor.rgb*=.68+.54*age+.17*soot;
       `,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       float plaque=grain(soil*.8+site.y*.9)*.5+grain(soil*2.9+site.y*2.3)*.32+grain(soil*13.)*.18;
       float mousse=vUsure.y*smoothstep(.7-.22*vUsure.y,.96-.22*vUsure.y,plaque);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.112,.058)*(.35+.7*age+3.*dot(diffuseColor.rgb,vec3(.33))),mousse*.72);
       float coulure=grain(vec2(dot(site,wallAxis)*2.7,site.y*.31))*.52+grain(vec2(dot(site,wallAxis)*9.,site.y*.9))*.2+age*.28;
       float noir=smoothstep(0.,.1,vUsure.x)*smoothstep(.87-.85*vUsure.x,1.17-.7*vUsure.x,coulure+.12);
       diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.15,.143,.138)+vec3(.005),noir*.94);`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <fog_fragment>',
      `
       #ifdef USE_FOG
         float hazeAltitude=1.-.56*smoothstep(12.,73.,site.y);
         float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*hazeAltitude*hazeAltitude);
         gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
       #endif`,
    );
    if (arm) {
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          vec3 reliefPack=texture2D(surface,vMapUv).rgb;
          float cavity=reliefPack.r;
          diffuseColor.rgb*=max(.125,cavity*cavity)*${patine === 'bois' ? '1.43' : '1.08'};
          float sunwear=grain(site.xz*.76+site.y*.13);
          diffuseColor.rgb*=mix(vec3(.84,.80,.74),vec3(1.16,1.18,1.18),sunwear);
          ${
            patine === 'bois'
              ? `float timber=dot(diffuseColor.rgb,vec3(.27,.58,.15));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(timber*1.14,timber*1.05,timber*.91),.22*sunwear);`
              : ''
          }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
         roughnessFactor=clamp(.36+.61*reliefPack.g-wet*.12*expositionAuCiel(site-origine),.56,.98);`,
        );
    }
  };
}

/** Le verre peint d'un vitrail, tracé dans ses UV en largeurs de baie : une lancette au-dessus de zéro, ses médaillons dorés sous une
 *  bordure rouge et bleue ; une rose au-dessous, le marteau de Sigmar entre huit pétales. */
function vitrail(): MeshStandardMaterial {
  const verre = new MeshStandardMaterial({ name: 'vitrail', roughness: 0.2, metalness: 0, side: DoubleSide, transparent: true, depthWrite: false });
  verre.forceSinglePass = true;
  verre.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vitre;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vitre=uv;');
    s.fragmentShader = 'varying vec2 vitre;\n' + s.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 rouge=vec3(.62,.035,.03),bleu=vec3(.03,.13,.6),dore=vec3(.95,.58,.1),vert=vec3(.05,.36,.16),laiteux=vec3(.93,.86,.66),teinte;
      float plomb,ep=.018;
      if (vitre.y<0.) {
        vec2 q=vec2(vitre.x,vitre.y+1.)*2.;
        float r=length(q),a=atan(q.y,q.x)/6.2831853+.5,petale=fract(a*8.),bille=fract(a*16.+.5);
        bool marteau=(abs(q.x)<.045&&q.y>-.24&&q.y<.2)||(abs(q.x)<.17&&abs(q.y-.13)<.075);
        teinte=r<.32?(marteau?dore:bleu):r<.78?mix(rouge,laiteux,step(.5,fract(a*4.))):mix(dore,vert,step(.5,fract(a*8.+.25)));
        plomb=min(min(abs(r-.32),abs(r-.78)),r>.78?min(bille,1.-bille)*r*.39:r>.32?min(petale,1.-petale)*r*.78:1.);
        ep=.03;
      } else {
        float bord=.5-abs(vitre.x),rang=vitre.y*5.,m=mod(vitre.y,.82)-.46;
        vec2 q=vec2(vitre.x,m);
        float r=length(q);
        if (bord<.13) { teinte=mix(rouge,bleu,step(.5,fract(rang*.5))); plomb=min(abs(bord-.13),min(fract(rang),1.-fract(rang))*.2); }
        else if (r<.3) {
          float flamme=length(vec2(q.x*1.5,q.y+.06)-vec2(.05*sin(q.y*18.),0.));
          teinte=r>.235?dore:flamme<.13?laiteux:bleu;
          plomb=min(min(abs(r-.3),abs(r-.235)),abs(flamme-.13));
        } else {
          vec2 d=vec2(q.x+q.y,q.x-q.y)*4.5,c=abs(fract(d)-.5);
          teinte=mix(vert,laiteux,step(.5,fract(dot(floor(d),vec2(.5)))));
          plomb=min((.5-max(c.x,c.y))*.157,min(r-.3,bord-.13));
        }
      }
      float aa=max(.004,fwidth(plomb)),trait=1.-smoothstep(ep*.5-aa,ep*.5+aa,plomb);
      trait*=1.-smoothstep(.02,.08,fwidth(vitre.x));
      diffuseColor.rgb=mix(teinte,vec3(.02,.018,.016),trait);
      diffuseColor.a=mix(.78,1.,trait);`,
    ).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.22;');
  };
  return verre;
}

/** Verre au plomb des croisées. Les losanges sont tracés dans les UV de la vitre. */
function lattice(): MeshStandardMaterial {
  const verre = new MeshStandardMaterial({
    name: 'lattice', roughness: 0.235, metalness: 0.08, side: DoubleSide, transparent: true, depthWrite: false,
  });
  verre.forceSinglePass = true;
  verre.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vitre;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vitre=uv;');
    s.fragmentShader = 'varying vec2 vitre;\n' + s.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 diag=vec2(vitre.x+vitre.y*.76,vitre.x-vitre.y*.76)*5.5;
      float cell=fract(62.37*fract(dot(floor(diag),vec2(.3567,.1471))));
      vec2 line=abs(fract(diag)-.5);
      float rim=max(line.x,line.y);
      float aa=max(.008,.5*fwidth(rim));
      float lead=smoothstep(.467-aa,.467+aa,rim)*(1.-smoothstep(.15,.55,length(fwidth(diag))));
      float fresnel=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
      diffuseColor.rgb=mix(vec3(.21,.30,.32)*(.76+.33*cell),vec3(.029,.025,.02),lead);
      diffuseColor.a=mix(.13+.055*cell+.34*fresnel,.94,lead);`,
    ).replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n roughnessFactor+=.39*lead+.09*cell;',
    );
  };
  return verre;
}

/** La matière `base` d'une surface de kit peinte de la couleur `couleur` (`#rrggbb` de la palette, ou aucune) et de
 *  ses images `images`, son opacité gardée, sa rugosité et son métal ceux du kit sans carte ARM. */
export async function matiereDuKit(base: MeshStandardMaterial, couleur: string | undefined, images: ImagesDeMatiere, lire: ReturnType<typeof texturesServies>): Promise<MeshStandardMaterial> {
  const peinte = base.clone();
  const [map, normalMap, arm] = await Promise.all([images.albedo ? lire(images.albedo, true) : null, images.relief ? lire(images.relief, false) : null, cartesARM(images.arm, lire)]);
  Object.assign(peinte, arm);
  if (map) {
    peinte.map = map;
    peinte.color = new Color(1, 1, 1);
  }
  if (normalMap) peinte.normalMap = normalMap;
  if (couleur !== undefined) peinte.color = new Color(couleur);
  peinte.side = DoubleSide;
  return peinte;
}
