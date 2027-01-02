/**
 * Les images d'une matière (`<domaine>--<id>`) servies sous `textures/`, pour le volume et pour les surfaces d'un kit.
 * L'existence d'une image se lit à la liste des fichiers servis, jamais par une requête.
 */
import {
  CanvasTexture,
  Color,
  DoubleSide,
  type Material,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
  type Texture,
  type TextureLoader,
  Vector2,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { dessinDeLEmbleme, MOTIF_DE_LOQUE_M, sourceDuBati, type Catalogue, type EmblemeResolu } from '../../src/noyau/index';
import { ABRIS, ENERGIE_EN_THREE, SOL_LEVE, type Atmosphere } from './atmosphere';
import { lierre } from './jardin';
import { auMotif, type LireUneImage } from './texturesCompressees';
import { enVerre, suivreLaNuit } from './verreDeLanterne';

/** Un motif de texture tous les `METRES_PAR_MOTIF` mètres. */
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

/** La finesse des textures vues de biais, la même partout : une image d'une autre finesse s'enverrait deux fois à la carte graphique. */
const DE_BIAIS = 8;

/** Les textures lues sous `adresse`, chacune une fois, répétées au motif métrique. */
export function texturesServies(image: LireUneImage, adresse: string): (fichier: string, couleur: boolean) => Promise<Texture> {
  const lues = new Map<string, Promise<Texture>>();
  return (fichier, couleur) => {
    const deja = lues.get(fichier);
    if (deja) return deja;
    const lue = image(adresse, fichier).then((t) => {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.repeat.setScalar(1 / METRES_PAR_MOTIF);
      t.anisotropy = DE_BIAIS;
      t.colorSpace = couleur ? SRGBColorSpace : NoColorSpace;
      return t;
    }).catch((cause: unknown) => {
      throw new Error(`Image illisible : ${adresse}/${fichier}`, { cause });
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

/** Ce que `patina` ajoute à une matière : le bois (son grain délavé), la pierre, l'enduit ou la toile. */
type Patine = 'bois' | 'pierre' | 'enduit' | 'toile';
/** Les matières texturées de `patina` (`optics.js`) : leur relief en bosse, leur patine, et la surface du volume dont elles prennent les images, à défaut de celles du prototype ;
 *  `grain`, la surface dont le grain se pose sur chaque bloc de leur appareil ; `repete`, combien de fois l'image tient dans l'étendue de son motif. */
const PATINES: Readonly<Record<string, { profondeur: number; patine: Patine; images?: string; fond?: number; filDebout?: true; mouillee?: true; grain?: string; repete?: number }>> = {
  stone: { profondeur: 0.5, patine: 'pierre', images: 'appareil--moellons', fond: 0xceb799 }, brick: { profondeur: 0.16, patine: 'pierre' }, roof: { profondeur: 0.18, patine: 'pierre' },
  lime: { profondeur: 0.08, patine: 'pierre' }, fieldstone: { profondeur: 1.04, patine: 'pierre' }, clay: { profondeur: 0.88, patine: 'pierre' }, mortar: { profondeur: 0.9, patine: 'pierre' },
  moellon: { profondeur: 0.6, patine: 'pierre', images: 'prop--pierre-atre' },
  pierreNaine: { profondeur: 0.8, patine: 'pierre', images: 'structure--mur-de-forteresse-naine', grain: 'prop--gres-blond', repete: 2.2 },
  ashlar: { profondeur: 0.4, patine: 'pierre', images: 'structure--mur-de-chateau' },
  dallage: { profondeur: 0.7, patine: 'pierre', images: 'structure--mur-de-chateau' }, dalleMouillee: { profondeur: 0.38, patine: 'pierre', images: 'structure--mur-de-forteresse-naine', grain: 'prop--pierre-atre', mouillee: true },
  platre: { profondeur: 0.12, patine: 'pierre', images: 'prop--albatre' }, torchis: { profondeur: 0.8, patine: 'enduit', images: 'prop--terre-battue', fond: 0xe8d3b6 }, planche: { profondeur: 0.6, patine: 'bois', images: 'terrain--plancher' },
  oak: { profondeur: 0.09, patine: 'bois', filDebout: true }, door: { profondeur: 0.11, patine: 'bois', filDebout: true }, ash: { profondeur: 0.84, patine: 'bois', filDebout: true }, worn: { profondeur: 0.8, patine: 'bois' },
  linge: { profondeur: 0.3, patine: 'toile', images: 'prop--toile-ecrue' },
};

/** La matière `nom` du prototype d'Ubersreik (`city.js`, `patina`, `joinery`, `foliage`), ses cartes lues sous leur nom
 *  du prototype (`<nom>.webp`, `<nom>N.webp`, `<nom>A.webp`), sans répétition, `enseigne-peinte:<texte>` la toile de `fascia` (`joinery.js`), `embleme:<id>` l'emblème `id` de la
 *  garde-robe (`texturesDEmblemes`) ; aucune si `nom` n'en est pas une. */
async function matiereDuPrototype(nom: string, lire: ReturnType<typeof texturesServies>, milieu: MilieuDuPrototype): Promise<Material | null> {
  const carte = async (fichier: string, couleur: boolean, repetition = 1, lecture = lire) => auMotif(await lecture(fichier, couleur), repetition);
  const origine = new Vector3(milieu.origine.x, 0, milieu.origine.z);
  if (nom.startsWith('enseigne-image:')) {
    if (!milieu.lireReleve) throw new Error('Dossier du relevé absent pour ' + nom);
    const map = await carte(nom.slice('enseigne-image:'.length), true, 1, milieu.lireReleve);
    return new MeshLambertMaterial({ name: nom, vertexColors: true, map, alphaTest: 0.4 });
  }
  if (nom.startsWith('embleme:')) {
    const map = await milieu.emblemes(nom.slice('embleme:'.length));
    map.anisotropy = DE_BIAIS;
    return new MeshLambertMaterial({ name: nom, side: DoubleSide, vertexColors: true, map, alphaTest: 0.4 });
  }
  if (nom.startsWith('enseigne-peinte:')) return enseignePeinte(nom.slice('enseigne-peinte:'.length));
  switch (nom) {
    case 'verreDeLanterne': {
      const verre = new MeshStandardMaterial({ name: nom });
      enVerre(verre, new Color(sourceDuBati({ ton: 'lanterne', foyer: [0, 0, 0] }, 1).couleur), ENERGIE_EN_THREE);
      suivreLaNuit(verre, milieu.atmosphere, false);
      return verre;
    }
    case 'iron':
      return Object.assign(fer(), { name: nom });
    case 'ivy':
      return Object.assign(lierre(), { name: nom });
    case 'lattice':
      return lattice();
    case 'filet':
      return filetDEau(milieu.atmosphere);
    case 'vitrail':
      return vitrail();
  }
  const texturee = PATINES[nom];
  if (!texturee) return null;
  const { profondeur, patine, images, fond = 0xffffff, filDebout = false, mouillee = false, grain, repete = 1 } = texturee;
  const [albedo, normale, arm] = images ? [`${images}.neutre.jpg`, `${images}.normale.jpg`] : [`${nom}.webp`, `${nom}N.webp`, `${nom}A.webp`];
  const [map, relief, surface, teinteDuGrain, reliefDuGrain] = await Promise.all([carte(albedo, true, repete), normale ? carte(normale, false, repete) : null, arm ? carte(arm, false) : null, grain ? carte(`${grain}.neutre.jpg`, true) : null, grain ? carte(`${grain}.normale.jpg`, false) : null]);
  const m = new MeshStandardMaterial({ name: nom, color: fond, map, bumpMap: relief ? null : map, normalMap: relief, normalScale: new Vector2().setScalar(images ? profondeur : 0.97), bumpScale: profondeur, roughness: 0.82, vertexColors: true, side: DoubleSide });
  patina(m, patine, { surface, filDebout, mouillee, grain: teinteDuGrain && reliefDuGrain && { teinte: teinteDuGrain, relief: reliefDuGrain, maille: 2.3 / repete } }, milieu.atmosphere, origine);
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
  map.anisotropy = DE_BIAIS;
  return new MeshStandardMaterial({ name: `enseigne-peinte:${words}`, map, alphaTest: 0.29, roughness: 0.58, side: DoubleSide });
}

/** Le grain de `patina` et de `lens`, en coordonnées monde du prototype : un bruit de gradient, sans la maille carrée d'un bruit de valeur,
 *  à l'étendue et à l'écart-type de celui de `field` (`optics.js`). */
export const CHAMP = `
#ifndef CHAMP
#define CHAMP
float rand2(vec2 p) {
 vec3 a=fract(vec3(p.xyx)*.1031);
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
vec2 pente2(vec2 p) {
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.xx+a.yz)*a.zy)*2.-1.;
}
float grain(vec2 p) {
 vec2 i=floor(p),f=fract(p),s=f*f*(3.-2.*f);
 float bas=mix(dot(pente2(i),f),dot(pente2(i+vec2(1,0)),f-vec2(1,0)),s.x),haut=mix(dot(pente2(i+vec2(0,1)),f-vec2(0,1)),dot(pente2(i+1.),f-1.),s.x);
 return clamp(.5+1.24*mix(bas,haut,s.y),0.,1.);
}
/** \`grain\`, qui rend sa moyenne quand sa maille, dont un pixel couvre la part \`part\`, est trop fine pour l'écran. */
float grainNet(vec2 p,float part) {
 return part>.75?.5:mix(grain(p),.5,smoothstep(.3,.75,part));
}
#endif
`;

/** Ce que l'enduit tombé découvre, au point `mur` (m) d'une façade : la brique au pied et par endroits, ailleurs l'osier tressé du clayonnage. */
const SOUS_L_ENDUIT = `vec2 maille=vec2(mur.x/.27,mur.y/.05);
         float rang=floor(maille.y),loin=clamp(length(fwidth(maille))*.7,0.,1.),rond=2.*fract(maille.y)-1.,brin=sqrt(max(0.,1.-rond*rond))*(.42+.58*smoothstep(-.9,.7,cos(3.1416*(maille.x+rang))));
         vec3 osier=vec3(.2,.128,.066)*mix(brin,.5,loin)*(.55+.9*grain(vec2(mur.x*7.,rang*3.7)));
         vec2 assise=vec2(mur.x/.25+.5*mod(floor(mur.y/.08),2.),mur.y/.08),joint=min(fract(assise),1.-fract(assise))*vec2(.25,.08);
         vec3 brique=mix(vec3(.1,.086,.066),vec3(.2,.058,.032)*(.45+1.1*grain(floor(assise)*3.7+.5)),mix(smoothstep(.003,.011,min(joint.x,joint.y)),.8,clamp(length(fwidth(assise))*.7,0.,1.)))*(.7+.6*grain(mur*29.));
         terre=mix(osier,brique,smoothstep(.5,.54,grain(mur*.55+soil.y*.1+11.)+.3*(1.-smoothstep(.3,2.2,surLeSol))));`;
const murEnRuine = (dessous = '') => `if(vUsure.z>.01) {
         float ruine=vUsure.z,plaques=grain(soil*.9+site.y*.7)*.6+grain(soil*3.7+site.y*2.9)*.4;
         float couleM=filDuMur,coule=grain(vec2(couleM*5.1,site.y*.42))*.6+grainNet(vec2(couleM*17.,site.y*.9),17.*pas)*.4;
         diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.48,.42),ruine*.85*smoothstep(.42,.72,coule));
         diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.69,.63),ruine*smoothstep(.5,.62,plaques)*.8);
         vec2 mur=vec2(couleM,site.y);
         #define LEVE(m) (grain((m)*1.3+soil.x*.2)*.44+grain((m)*4.7+7.)*.3+grainNet((m)*17.,17.*pas)*.17+grainNet((m)*61.,61.*pas)*.09+.16*(1.-smoothstep(0.,1.7,surLeSol)))
         float leve=LEVE(mur),bord=clamp(fwidth(leve),.006,.06),ecaille=ruine*smoothstep(.62-bord,.62+bord,leve),dessus=1.-smoothstep(.62-bord,.62+bord,LEVE(mur+vec2(.006,.024)));
         vec3 terre=vec3(.062,.042,.026)*(.6+.5*grainNet(mur*vec2(7.,43.),43.*pas)+.35*grainNet(mur*37.,37.*pas));
         ${dessous}
         diffuseColor.rgb=mix(diffuseColor.rgb,terre*(1.-.72*dessus),ecaille);
         creuse-=.016*ruine*smoothstep(.62-3.*bord,.62+2.*bord,leve);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.066,.025)*(.5+plaques),.6*ruine*smoothstep(.55,.95,plaques*.6+.6*(1.-smoothstep(0.,1.9,surLeSol))));
       }`;
/** Ce que le délabrement (`vUsure.z`) fait d'une matière : le bois grisonne, se fend le long de son fil et pourrit par le pied et par plaques ;
 *  la pierre et l'enduit se tachent de coulures, verdissent et s'effritent, l'enduit blanchi à la chaux ; la toile s'effiloche du bas, se troue et garde ses auréoles. Chacune dit dans `creuse` son relief (m). */
const DELABREMENT: Readonly<Record<Patine, string>> = {
  bois: `if(vUsure.z>.01) {
         float ruine=vUsure.z,clair=dot(diffuseColor.rgb,vec3(.3,.55,.15)),lum=mix(.2,1.12*clair/(1.+2.6*clair),.4),debout=1.-abs(normalize(cross(dFdx(site),dFdy(site))+vec3(0.,1e-12,0.)).y);
         vec2 fil=fibre*vec2(3.2,46.)+vec2(0.,.75*grain(fibre*vec2(2.6,5.)));
         float serre=fwidth(fil.y),net=1.-smoothstep(.12,.5,serre);
         float veine=mix(.5,grain(fil),1.-smoothstep(.3,1.1,serre))*.55+mix(.5,grain(fil*vec2(2.3,2.7)+9.),net)*.45,plaques=grain(soil*1.1+site.y*.83)*.6+grain(soil*4.3+site.y*3.1)*.4;
         veine=smoothstep(.15,.85,veine);
         float piece=grain(vec2(filDuMur*.11+site.y*.07,fibre.y*7.3));
         vec3 gris=mix(vec3(.165,.095,.048),vec3(.3,.205,.12),plaques)*(.1+2.5*lum)*(.12+1.6*veine)*(.5+.9*piece);
         diffuseColor.rgb=mix(diffuseColor.rgb,gris,ruine*(.86+.14*plaques));
         float fente=smoothstep(.3,.16,grain(vec2(fibre.x*1.7,fil.y*1.9)+3.))*smoothstep(.3,.55,grain(fibre*vec2(2.1,9.)))*(.25+.75*net);
         diffuseColor.rgb*=1.-.9*ruine*fente;
         creuse=ruine*net*(.005*veine-.008*fente)+ruine*.006*grain(fibre*vec2(3.,8.));
         float pourri=smoothstep(.52,.76,plaques*.75+.42*debout*(1.-smoothstep(0.,2.4,surLeSol))+.4*smoothstep(.2,.8,1.-debout)*smoothstep(.38,.6,plaques));
         diffuseColor.rgb*=mix(vec3(1.),vec3(.26,.23,.19),ruine*pourri);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.07,.026)*(.4+veine),.62*ruine*smoothstep(.56,.82,grain(soil*2.1+site.y*1.4+31.)*.7+.45*debout*(1.-smoothstep(0.,1.8,surLeSol))));
       }`,
  pierre: `diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(1.12,.86,.68),.62*vUsure.z);
       ${murEnRuine()}`,
  enduit: `vec2 pan=vec2(filDuMur,site.y);
       float crasse=grain(pan*vec2(2.4,.8))*.46+grain(pan*vec2(8.,3.1))*.34+grainNet(pan*31.,31.*pas)*.2;
       diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(2.05,1.5,.93),.82*vUsure.z);
       float file=pan.x+.05*grain(pan*vec2(2.7,1.9))+.018*grain(pan*9.),ruissele=grain(vec2(file*3.1,pan.y*.21+7.))*.5+grain(vec2(file*11.,pan.y*.34))*.32+grainNet(vec2(file*31.,pan.y*.5),31.*pas)*.18;
       diffuseColor.rgb*=1.-vUsure.z*(.06+.36*smoothstep(.62,.3,crasse)+.46*smoothstep(.44,.8,ruissele)*vec3(.9,.98,1.08));
       // La peau de l'enduit s'écaille en plaques minces et se fendille.
       float peau=grain(pan*1.6)*.55+grain(pan*7.)*.28+grainNet(pan*41.,41.*pas)*.17,flou=max(.015,2.*fwidth(peau)),levee=smoothstep(.555-flou,.555+flou,peau)*vUsure.z,fendille=grain(pan*vec2(2.3,1.5)+.22*grain(pan*9.)+.1*grainNet(pan*37.,37.*pas));
       float sable=grainNet(pan*140.,140.*pas)*.55+grainNet(pan*370.+3.,370.*pas)*.45-.5;
       diffuseColor.rgb*=1.+.5*sable;
       float fil=max(.0045,1.3*fwidth(fendille));
       fendille=vUsure.z*min(1.,.0065/fil)*smoothstep(fil+.0045,0.,abs(fendille-.5))*smoothstep(.5,.66,grain(pan*1.7+5.));
       diffuseColor.rgb*=1.-.2*levee-.55*fendille;
       creuse=-.007*levee-.007*fendille+.0035*grainNet(pan*31.,31.*pas)*vUsure.z+.0016*sable;
       ${murEnRuine(SOUS_L_ENDUIT)}`,
  toile: `float lez=${MOTIF_DE_LOQUE_M.toFixed(1)}*vMapUv.x,bas=${MOTIF_DE_LOQUE_M.toFixed(1)}*vMapUv.y,brin=grain(vec2((lez+.006*sin(bas*40.+lez*9.))*150.,3.)),pixel=fwidth(lez)+fwidth(bas);
       float effile=.02+.15*grain(vec2(lez*6.,2.))*grain(vec2(lez*21.,5.));
       float use=grain(vec2(lez*2.1,bas*1.8))*.6+grain(vec2(lez*7.,bas*6.))*.27+grain(vec2(lez*29.,bas*25.))*.13,fendu=grain(vec2(lez*7.+.6*grain(vec2(lez,bas)*5.),bas*.8+3.));
       if(bas<effile&&(pixel>.012||brin<.3+.65*(1.-bas/effile))) discard;
       if(use>.735||fendu>.945||(use>.705&&brin<.5&&pixel<.012)) discard;
       // Une pièce rapportée, cousue à grands points.
       vec2 rang=floor(vec2(lez/.52,bas/.46)),coin=(vec2(lez/.52,bas/.46)-rang-.5)*vec2(.52,.46);
       vec2 demi=vec2(.07,.06)+.09*vec2(rand2(rang),rand2(rang+3.7));
       float bord=max(abs(coin.x)-demi.x,abs(coin.y)-demi.y),piece=step(.62,rand2(rang+9.1));
       diffuseColor.rgb*=mix(vec3(1.),.55+.7*vec3(rand2(rang+1.),rand2(rang+1.2),rand2(rang+1.4)),piece*step(bord,0.)*.7);
       diffuseColor.rgb*=1.-.75*piece*smoothstep(.006,.002,abs(bord+.008))*step(.45,fract((coin.x+coin.y)*34.));
       float aureole=grain(soil*2.6+site.y*1.9)*.65+grain(soil*8.+site.y*6.1)*.35,coule=grain(vec2(lez*13.,bas*1.1+4.))*.6+grain(vec2(lez*37.,bas*2.3))*.4;
       diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(1.05,1.,.88),.35);
       diffuseColor.rgb*=1.-.5*smoothstep(.42,.72,aureole)-.34*smoothstep(.42,.7,coule);
       diffuseColor.rgb*=mix(vec3(.34,.29,.23),vec3(1.),smoothstep(-.05,.42,bas+.2*(aureole-.5)));
       diffuseColor.rgb*=1.-.55*smoothstep(.66,.73,use)-.5*smoothstep(.9,.94,fendu);
       creuse=.014*grain(vec2(lez*7.,bas*3.))+.005*grain(vec2(lez*23.,bas*13.));`,
};

/** La normale penchée par la hauteur de la variable `creuse` (m), qui s'efface au loin (`perturbNormalArb` de three). */
export const normaleCreusee = (creuse: string) => `{
         vec3 enX=dFdx(-vViewPosition),enY=dFdy(-vViewPosition),r1=cross(enY,normal),r2=cross(normal,enX);
         float det=dot(enX,r1)*faceDirection,pres=1.-smoothstep(.002,.009,length(enX)+length(enY));
         if(det!=0.) {
           vec2 pente=vec2(dFdx(${creuse}),dFdy(${creuse}));
           pente*=min(1.,.6/max(1e-5,length(pente/vec2(length(enX),length(enY)))));
           normal=normalize(abs(det)*normal-pres*sign(det)*(pente.x*r1+pente.y*r2));
         }
       }`;

/** Ajoute au programme de `m` ce que `faire` y écrit, après ce qu'il porte déjà, sous la clé `cle`. */
export function enrichir(m: Material, cle: string, faire: (s: WebGLProgramParametersWithUniforms) => void): void {
  const avant = m.onBeforeCompile, cleDAvant = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${cleDAvant}|${cle}`;
  m.onBeforeCompile = (s, rendu) => {
    avant.call(m, s, rendu);
    faire(s);
  };
}

/** La part de ciel distingue les matières réunies par `signatureDe`, qui partagent le même programme. */
export function reglerLaPartDuCiel(m: Material, { auDedans }: Pick<Atmosphere, 'auDedans'>, abrite: boolean): void {
  m.userData.abrite = abrite;
  enrichir(m, 'dedans', (s) => {
    s.uniforms.auDedans = abrite ? auDedans : { value: 1 };
    s.fragmentShader = 'uniform float auDedans;\n' + s.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=auDedans;reflectedLight.indirectSpecular*=auDedans;');
  });
}

/** Salit la matière `m` d'un décor : boue au pied, crasse et coulures, au repère du monde. */
export function salir(m: MeshStandardMaterial): void {
  enrichir(m, 'sale', (s) => {
    s.vertexShader = 'varying vec3 sali;varying float duPied;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
       mat4 pose=modelMatrix;
       #ifdef USE_BATCHING
         pose=modelMatrix*batchingMatrix;
       #endif
       sali=(pose*vec4(transformed,1.)).xyz;duPied=sali.y-pose[3].y;`);
    s.fragmentShader = 'varying vec3 sali;varying float duPied;\n' + CHAMP + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
       vec2 pose=sali.xz+sali.y*vec2(.37,.61);
       float taches=grain(pose*3.7)*.45+grain(pose*11.)*.33+grain(pose*37.)*.22,file=grain(vec2((sali.x+sali.z)*19.,sali.y*2.1))*.6+grain(vec2((sali.x-sali.z)*47.,sali.y*4.3))*.4;
       diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(1.08,1.,.86),.3);
       diffuseColor.rgb*=1.-.55*smoothstep(.4,.68,taches)-.36*smoothstep(.45,.72,file);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.031,.019)*(.6+.8*taches),.88*(1.-smoothstep(.02,.1+.55*taches,duPied)));
       float creuseDeCrasse=.004*grain(pose*41.)+.006*taches;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=max(roughnessFactor,.62+.3*taches);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normaleCreusee('creuseDeCrasse')}`);
  });
}

/** `patina` du prototype (`optics.js`) posée sur la matière `m`, selon sa `patine` : vieillissement, suie et humidité au repère du
 *  relevé (la position monde plus `origine`), relief de la carte `surface` (`<id>A`), lueur des fenêtres peintes de
 *  la façade, flaques d'un sol `mouillee`, `grain` posé sur l'appareil. */
function patina(m: MeshStandardMaterial, patine: Patine, { surface: arm, filDebout, mouillee, grain }: { surface: Texture | null; filDebout: boolean; mouillee: boolean; grain: { teinte: Texture; relief: Texture; maille: number } | null }, atmosphere: Atmosphere, origine: Vector3): void {
  m.customProgramCacheKey = () => `patina:${patine}:${filDebout}:${arm !== null}:${mouillee}:${grain?.maille}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, atmosphere);
    s.uniforms.origine = { value: origine };
    if (arm) s.uniforms.surface = { value: arm };
    if (grain) Object.assign(s.uniforms, { teinteDuGrain: { value: grain.teinte }, reliefDuGrain: { value: grain.relief } });

    s.vertexShader =
      'uniform vec3 origine;varying vec3 site;varying vec3 wallAxis;attribute vec3 usure;varying vec3 vUsure;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       vec4 place=vec4(transformed,1.);
       #ifdef USE_BATCHING
         place=batchingMatrix*place;
       #endif
       vUsure=usure*vec3(1.,smoothstep(.25,.6,abs(normal.y)),1.);
       site=(modelMatrix*place).xyz+origine;wallAxis=normalize(vec3(normal.z,.00001,-normal.x));`,
      );
    s.fragmentShader =
      (arm ? 'uniform sampler2D surface;\n' : '') + (grain ? 'uniform sampler2D teinteDuGrain,reliefDuGrain;\n' : '') +
      'uniform vec3 origine;\n' + ABRIS + SOL_LEVE +
      'uniform float night,wet,clock,rain;varying vec3 site;varying vec3 wallAxis;varying vec3 vUsure;\n' +
      CHAMP +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
       vec2 soil=site.xz;
       // Une normale lissée tourne d'un pixel à l'autre : le fil du mur suit alors l'axe de la ville le plus proche.
       bool courbe=length(fwidth(wallAxis))*length(soil)>.5*length(fwidth(site));
       float filDuMur=!courbe?dot(site,wallAxis):abs(wallAxis.x)>abs(wallAxis.z)?site.x:site.z;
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
       float leLong=${patine === 'toile' ? 'soil.x+soil.y' : 'filDuMur'};
       float coulure=grain(vec2(leLong*2.7,site.y*.31))*.52+grain(vec2(leLong*9.,site.y*.9))*.2+age*.28;
       float suie=vUsure.x*(1.-.62*vUsure.z),noir=smoothstep(0.,.1,suie)*smoothstep(.87-.85*suie,1.17-.7*suie,coulure+.12);
       diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.15,.143,.138)+vec3(.005),noir*.94);
       float creuse=0.;
       float pas=length(fwidth(vec2(filDuMur,site.y)));
       vec2 fibre=vMapUv${filDebout ? '.yx' : ''};
       ${DELABREMENT[patine]}
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.041,.025)*(.6+.8*grain(soil*7.+site.y*5.)),.9*vUsure.z*(1.-smoothstep(.12,.75,surLeSol+.5*(plaque-.4))));`,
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
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${patine === 'bois' ? 'normal=normalize(mix(normal,nonPerturbedNormal,.8*vUsure.z));' : ''}${normaleCreusee('creuse')}`);
    if (mouillee)
      s.fragmentShader = s.fragmentShader
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
       float flaque=smoothstep(.38,.92,grain(soil*.55)*.78+grain(soil*1.9)*.22);
       diffuseColor.rgb*=1.-.24*flaque;roughnessFactor=mix(.74,.36,flaque);`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=.2;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(mix(normal,nonPerturbedNormal,.75*flaque));');
    if (grain)
      s.fragmentShader = s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
       vec3 motifDuGrain=texture2D(teinteDuGrain,vMapUv*${grain.maille.toFixed(3)}).rgb;
       float valeurDuGrain=dot(motifDuGrain,vec3(.333))/max(.05,dot(textureLod(teinteDuGrain,vec2(.5),9.).rgb,vec3(.333)));
       diffuseColor.rgb*=clamp(pow(valeurDuGrain,2.2),.42,1.6);
       float rangDuBloc=floor((1.-fract(vMapUv.y))*4.),decalageDuRang=rangDuBloc==1.?.165:rangDuBloc==2.?.334:0.;
       vec2 blocDuMur=vec2(floor((vMapUv.x-decalageDuRang)*2.),floor(vMapUv.y)*4.-rangDuBloc);
       float tonDuBloc=fract(sin(dot(blocDuMur,vec2(127.1,311.7)))*43758.5453),chaleurDuBloc=fract(tonDuBloc*37.7);
       diffuseColor.rgb*=(.74+.44*tonDuBloc)*mix(vec3(.93,.98,1.06),vec3(1.1,1.,.88),chaleurDuBloc);`)
        .replace('#include <normal_fragment_maps>', ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', `mapN.xy=(mapN.xy+1.5*(texture2D(reliefDuGrain,vMapUv*${grain.maille.toFixed(3)}).xy*2.-1.))*normalScale;`));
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

/** Le fer : poli où sa teinte est claire, noirci et mat où elle est sombre, terni et piqué par plaques. */
function fer(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, metalness: 0.67, roughness: 0.36, side: DoubleSide });
  enrichir(m, 'fer', (s) => {
    s.vertexShader = 'varying vec3 forge;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n forge=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 forge;\n' + CHAMP + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
       vec2 martele=vec2(forge.x+forge.z*.73,forge.y+forge.z*.31);
       float net=max(length(dFdx(martele)),length(dFdy(martele))),coups=grainNet(martele*61.,net*61.)*.6+grainNet(martele*173.,net*173.)*.4;
       float terni=smoothstep(.36,.66,grain(martele*9.)*.5+coups*.5),creuse=.0016*coups;
       diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(1.06,.96,.82),.42)*mix(.4,.86,terni);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float poli=smoothstep(.035,.2,dot(vColor.rgb,vec3(.3,.59,.11)));roughnessFactor=mix(.88,mix(.72,roughnessFactor+.12,terni),poli);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor*=mix(.4,1.,poli);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normaleCreusee('creuse')}`);
  });
  return m;
}

/** Le verre peint d'un vitrail, tracé dans ses UV en largeurs de baie : une lancette au-dessus de zéro, ses médaillons dorés sous une
 *  bordure rouge et bleue ; une rose au-dessous, le marteau de Sigmar entre huit pétales, ou, sous moins deux, le portail de Morr entre des pétales violets et cendrés.
 *  Chaque verre a sa teinte et ses bulles ; du dehors, en plein jour, il paraît sombre et prend le ciel. */
function vitrail(): MeshStandardMaterial {
  const verre = new MeshStandardMaterial({ name: 'vitrail', roughness: 0.2, metalness: 0, side: DoubleSide, transparent: true, depthWrite: false });
  verre.forceSinglePass = true;
  verre.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vitre;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vitre=uv;');
    s.fragmentShader = 'varying vec2 vitre;\n' + s.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 rouge=vec3(.62,.035,.03),bleu=vec3(.03,.13,.6),dore=vec3(.95,.58,.1),vert=vec3(.05,.36,.16),laiteux=vec3(.93,.86,.66),teinte;
      float plomb,ep=.018,eclat=fract(sin(floor(vitre.y*5.)*12.9898+floor(vitre.x*4.)*78.233)*43758.5453);
      if (vitre.y<0.) {
        bool morr=vitre.y<-2.;
        vec2 q=vec2(vitre.x,vitre.y+(morr?3.:1.))*2.;
        float r=length(q),a=atan(q.y,q.x)/6.2831853+.5,petale=fract(a*8.),bille=fract(a*16.+.5);
        bool marteau=(abs(q.x)<.045&&q.y>-.24&&q.y<.2)||(abs(q.x)<.17&&abs(q.y-.13)<.075);
        bool portail=(abs(abs(q.x)-.115)<.035&&q.y>-.2&&q.y<.12)||(abs(q.x)<.2&&abs(q.y-.155)<.04);
        vec3 violet=vec3(.2,.05,.34),cendre=vec3(.2,.22,.3),nuit=vec3(.03,.035,.09);
        teinte=morr
          ?(r<.32?(portail?laiteux:nuit):r<.78?mix(violet,cendre,step(.5,fract(a*4.))):mix(nuit,violet,step(.5,fract(a*8.+.25))))
          :(r<.32?(marteau?dore:bleu):r<.78?mix(rouge,laiteux,step(.5,fract(a*4.))):mix(dore,vert,step(.5,fract(a*8.+.25))));
        float coeur=abs(r-.55-.05*cos(petale*6.2831853));
        plomb=min(min(abs(r-.32),abs(r-.78)),r>.78?min(bille,1.-bille)*r*.39:r>.32?min(min(petale,1.-petale)*r*.78,coeur):1.);
        eclat=fract(sin(floor(a*8.)*12.9898+floor(a*16.+.5)*step(.78,r)*7.31+step(.55,r)*4.1)*43758.5453);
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
      float bulles=.5+.5*sin(vitre.x*61.+sin(vitre.y*47.)*2.1)*sin(vitre.y*53.+sin(vitre.x*39.)*1.7);
      teinte*=(.62+.5*eclat)*(.86+.22*bulles)*(gl_FrontFacing?.34:1.);
      diffuseColor.rgb=mix(teinte,vec3(.02,.018,.016),trait);
      diffuseColor.a=mix(.78,1.,trait);`,
    ).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(gl_FrontFacing?.04:.22);');
  };
  return verre;
}

/** Un filet d'eau qui tombe d'un toit percé tant qu'il pleut : d'un bord à l'autre puis sa hauteur (m) dans les UV. */
function filetDEau(atmosphere: Atmosphere): MeshStandardMaterial {
  const eau = new MeshStandardMaterial({ name: 'filet', color: 0xbfd2dc, roughness: 0.15, side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
  eau.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, atmosphere);
    s.vertexShader = 'varying vec2 chute;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n chute=uv;');
    s.fragmentShader = 'uniform float clock,rain;varying vec2 chute;\n' + s.fragmentShader.replace(
      '#include <map_fragment>',
      `float passe=fract(chute.y*1.3+clock*4.),fil=4.*chute.x*(1.-chute.x);
      diffuseColor.a=smoothstep(0.,.3,rain)*fil*(.05+.42*smoothstep(.45,.9,passe)*(1.-smoothstep(.93,1.,passe)));`,
    ).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.14,.17,.19);');
  };
  return eau;
}

/** Verre au plomb des croisées. Les losanges sont tracés dans les UV de la vitre. */
function lattice(): MeshStandardMaterial {
  const verre = new MeshStandardMaterial({
    name: 'lattice', roughness: 0.235, metalness: 0.08, side: DoubleSide, transparent: true, depthWrite: false,
  });
  verre.forceSinglePass = true;
  verre.customProgramCacheKey = () => verre.name;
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
      float fresnel=pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),3.);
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
