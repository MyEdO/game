/**
 * La matière du sol d'une ville : ses terrains (`ChampDuSol`) fondus l'un dans l'autre, et ce que la distance aux murs fait
 * d'une rue. Un sol dur bombe entre deux caniveaux et porte une bordure ; un sol meuble garde des ornières ; la terre et la
 * mousse montent au pied des murs. MyEdO/game#7264
 */
import {
  Color, DataArrayTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NearestFilter, NoColorSpace, RepeatWrapping, RGFormat, SRGBColorSpace, type Texture,
  Vector3,
} from 'three';
import { ABRIS, FORME_DE_LA_RUE, type Atmosphere } from './atmosphere';
import { BORD_AU_PLUS_M, type ChampDuSol } from './champDuSol';
import { CHAMP } from './matieres';

/** Ce que la matière peint d'un terrain : ses images, sa teinte, et s'il est dur (`terrains.built`). */
export interface TerrainPeint { albedo: Texture | null; relief: Texture | null; teinte: string; dur: boolean }

const COTE_DES_IMAGES = 1024;

/** Les images `images`, une par couche, `defaut` peignant celle qui manque. */
function couches(images: readonly (Texture | null)[], defaut: string, couleur: boolean): DataArrayTexture {
  const toile = document.createElement('canvas');
  toile.width = toile.height = COTE_DES_IMAGES;
  const pinceau = toile.getContext('2d', { willReadFrequently: true })!;
  const taille = COTE_DES_IMAGES * COTE_DES_IMAGES * 4, octets = new Uint8Array(taille * images.length);
  images.forEach((image, i) => {
    pinceau.fillStyle = defaut;
    pinceau.fillRect(0, 0, COTE_DES_IMAGES, COTE_DES_IMAGES);
    if (image) pinceau.drawImage(image.image as CanvasImageSource, 0, 0, COTE_DES_IMAGES, COTE_DES_IMAGES);
    octets.set(pinceau.getImageData(0, 0, COTE_DES_IMAGES, COTE_DES_IMAGES).data, i * taille);
  });
  const pile = new DataArrayTexture(octets, COTE_DES_IMAGES, COTE_DES_IMAGES, images.length);
  pile.wrapS = pile.wrapT = RepeatWrapping;
  pile.magFilter = LinearFilter;
  pile.minFilter = LinearMipmapLinearFilter;
  pile.generateMipmaps = true;
  pile.anisotropy = 8;
  pile.colorSpace = couleur ? SRGBColorSpace : NoColorSpace;
  pile.needsUpdate = true;
  return pile;
}

/** Les textures du champ `champ` : la distance au mur et l'usure, lues entre les texels, puis le rang du terrain et la
 *  distance à sa limite. */
function texturesDuChamp({ cote, distances, usures, rangs, bords }: ChampDuSol): { mesures: DataTexture; terrains: DataTexture } {
  const mesures = new Uint16Array(cote * cote * 2), sols = new Uint8Array(cote * cote * 2);
  for (let k = 0; k < distances.length; k++) {
    mesures[2 * k] = DataUtils.toHalfFloat(distances[k]);
    mesures[2 * k + 1] = DataUtils.toHalfFloat(usures[k]);
    sols[2 * k] = rangs[k];
    sols[2 * k + 1] = Math.round(bords[k] / BORD_AU_PLUS_M * 255);
  }
  const deux = new DataTexture(mesures, cote, cote, RGFormat, HalfFloatType), terrains = new DataTexture(sols, cote, cote, RGFormat);
  deux.minFilter = deux.magFilter = LinearFilter;
  terrains.minFilter = terrains.magFilter = NearestFilter;
  terrains.unpackAlignment = 1;
  deux.needsUpdate = terrains.needsUpdate = true;
  return { mesures: deux, terrains };
}

const SOMMETS = `
 varying vec3 site;
`;
const FRAGMENTS = (n: number) => `
 varying vec3 site;
 uniform highp sampler2D terrainsDuSol;
 uniform highp sampler2DArray albedos;
 uniform highp sampler2DArray reliefs;
 uniform sampler2D humus;
 uniform vec3 origine;
 uniform vec3 teintes[${n}];
 uniform float durs[${n}];
 vec3 couleurDuSol;
 vec3 bosseDuSol;
 float durDuSol;
 /* Le rang du terrain d'un texel, puis la distance (m) à sa limite. */
 vec2 solDuTexel(ivec2 i) {
   return texelFetch(terrainsDuSol,clamp(i,ivec2(0),textureSize(terrainsDuSol,0)-1),0).rg*vec2(255.,${BORD_AU_PLUS_M.toFixed(1)});
 }
 /* Un sol meuble se lit deux fois, tourné, pour que son motif ne se répète pas à l'œil. */
 void couche(int k,float part,vec2 p,vec2 dx,vec2 dy) {
   const mat2 biais=mat2(.79,.61,-.61,.79);
   vec3 vu=textureGrad(albedos,vec3(p*.5,k),dx*.5,dy*.5).rgb,relief=textureGrad(reliefs,vec3(p*.5,k),dx*.5,dy*.5).xyz*2.-1.;
   if(durs[k]<.5) {
     float autre=smoothstep(.35,.65,grain(p*.31));
     vu=mix(vu,textureGrad(albedos,vec3(biais*p*.37,k),biais*dx*.37,biais*dy*.37).rgb,autre);
     relief.xy*=1.-.5*autre;
   }
   couleurDuSol+=part*vu*teintes[k];
   bosseDuSol+=part*relief;
   durDuSol+=part*durs[k];
 }
`;
const PEINTURE = `
 vec2 lieu=site.xz;
 vec2 pasX=dFdx(lieu),pasY=dFdy(lieu);
 float finesse=max(length(pasX),length(pasY));
 vec2 mesure=murEtUsure(lieu);
 float mur=mesure.x,use=mesure.y;
 const float ECART=.45;
 vec2 versLaRue=vec2(murEtUsure(lieu+vec2(ECART,0.)).x-murEtUsure(lieu-vec2(ECART,0.)).x,murEtUsure(lieu+vec2(0.,ECART)).x-murEtUsure(lieu-vec2(0.,ECART)).x)/(2.*ECART);
 float net=smoothstep(.55,.9,length(versLaRue));
 vec2 dehors=versLaRue/max(length(versLaRue),.001);
 float leLong=dot(lieu,vec2(-dehors.y,dehors.x));
 float large=grain(lieu*.17),moyen=grain(lieu*.9),menu=grain(lieu*3.7),fin=grain(lieu*14.);
 couleurDuSol=vec3(0.);bosseDuSol=vec3(0.);durDuSol=0.;
 vec2 dansLeChamp=(lieu-cadreDuChamp.xy)/cadreDuChamp.z*vec2(textureSize(terrainsDuSol,0))-.5+(vec2(grain(lieu*1.9),grain(lieu*1.9+17.))-.5)*mix(.3,1.9,smoothstep(.1,.5,use));
 ivec2 coin=ivec2(floor(dansLeChamp));
 vec2 part=fract(dansLeChamp);
 vec2 sols[4]=vec2[4](solDuTexel(coin),solDuTexel(coin+ivec2(1,0)),solDuTexel(coin+ivec2(0,1)),solDuTexel(coin+ivec2(1,1)));
 float poids[4]=float[4]((1.-part.x)*(1.-part.y),part.x*(1.-part.y),(1.-part.x)*part.y,part.x*part.y);
 /* La limite passe où la distance signée, d'un terrain à l'autre, s'annule entre les texels. */
 float rang=sols[0].x,autre=rang,versLaLimite=0.,plus=0.;
 for(int i=0;i<4;i++) {
   bool meme=abs(sols[i].x-rang)<.5;
   versLaLimite+=poids[i]*(meme?sols[i].y:-sols[i].y);
   if(!meme&&poids[i]>=plus) { autre=sols[i].x;plus=poids[i]; }
 }
 float fondu=mix(.05,.24,smoothstep(.1,.5,use))+finesse*.5;
 float siens=abs(autre-rang)<.5?1.:smoothstep(-fondu,fondu,versLaLimite);
 if(siens>0.) couche(int(rang+.5),siens,lieu,pasX,pasY);
 if(siens<1.) couche(int(autre+.5),1.-siens,lieu,pasX,pasY);
 vec3 terreux=texture2D(humus,lieu*.37).rgb*vec3(.98,.9,.74);
 vec2 pente=vec2(0.);
 float presDeLOeil=1.-smoothstep(.02,.12,finesse);
 couleurDuSol*=(.56+.34*large+.26*moyen)*(.85+.3*menu);
 /* La crotte des rues : elle réchauffe la pierre, elle noircit la boue qu'on piétine. */
 float gadoue=(1.-durDuSol)*smoothstep(.55,1.,use);
 couleurDuSol*=mix(vec3(1.),vec3(.78,.66,.5),durDuSol*(.6+.4*use))*mix(vec3(1.),vec3(.42,.32,.23),gadoue);
 /* La terre entre les pavés, puis les pavés manquants. */
 float voile=durDuSol*smoothstep(.42,.9,moyen*.5+menu*.3+fin*.2+.32*use-.08)*(.25+.6*use);
 float trou=durDuSol*smoothstep(1.03-.4*use,1.1-.4*use,grain(lieu*.83)*.5+grain(lieu*2.9)*.5);
 couleurDuSol=mix(couleurDuSol,terreux,max(voile*.7,trou));
 bosseDuSol.xy*=1.-.8*trou;
 /* La bordure : un rang de longues pierres. */
 float flou=max(.012,finesse);
 float bordure=durDuSol*net*(1.-smoothstep(.55,.8,use))*smoothstep(.40-flou,.40+flou,mur)*(1.-smoothstep(.64-flou,.64+flou,mur));
 float pierre=leLong/.86,rangPierre=floor(pierre);
 float jointDePierre=smoothstep(.5-(.03+flou)/.86,.5-.01/.86,abs(fract(pierre)-.5));
 vec3 taille=vec3(.142,.122,.094)*(.62+.6*rand2(vec2(rangPierre,3.)))*(.5+.4*menu+.3*fin+.35*grain(lieu*41.));
 taille*=1.-.65*jointDePierre*presDeLOeil;
 taille*=1.-.5*presDeLOeil*(1.-smoothstep(.0,.03,min(mur-.40,.64-mur)));
 couleurDuSol=mix(couleurDuSol,taille,bordure);
 bosseDuSol.xy*=1.-.7*bordure;
 pente-=bordure*dehors*.9*smoothstep(.57,.63,mur);
 /* Le caniveau et le bombement. */
 float auFond=(mur-.86)/.19,rigole=durDuSol*exp(-auFond*auFond);
 pente+=versLaRue*rigole*5.*(mur-.86);
 couleurDuSol=mix(couleurDuSol*(1.-.5*rigole),terreux*.4,rigole*(.25+.6*use)*smoothstep(.25,.7,moyen*.6+menu*.4));
 pente+=versLaRue*step(1.,mur)*.17*exp(-(mur-1.)/1.7)*(.4+.6*durDuSol);
 /* Les ornières d'un sol meuble, le long des murs. */
 float ecartRoue=mur+.35*(grain(vec2(leLong*.21,7.))-.5);
 vec2 roue=vec2(ecartRoue-1.6,ecartRoue-2.95)/.14;
 vec2 fond=exp(-roue*roue);
 float orniere=(1.-durDuSol)*net*(fond.x+fond.y)*smoothstep(.3,.55,use)*smoothstep(.25,.5,grain(vec2(leLong*.13,mur*.4)));
 pente+=versLaRue*orniere*dot(roue,vec2(fond.x>fond.y?1.:0.,fond.x>fond.y?0.:1.))*.3;
 couleurDuSol*=1.-.42*orniere;
 /* La terre et la mousse au pied des murs. */
 float pied=1.-smoothstep(.04,.16+(.25+.75*use)*moyen*.9,mur);
 couleurDuSol=mix(couleurDuSol,terreux*.72,pied*.85);
 float mousse=(1.-smoothstep(.1,.5+.9*large,mur))*smoothstep(.45,.72,menu*.55+fin*.25+large*.3);
 couleurDuSol=mix(couleurDuSol,vec3(.052,.072,.022)*(.6+.9*fin),mousse*(.7-.5*bordure));
 /* La paille qu'on a perdue en route. */
 float eparse=smoothstep(.62,.9,grain(lieu*.37+5.)*.6+grain(lieu*1.3+9.)*.4+.22*use-.05)*smoothstep(.25,.6,use)*(1.-smoothstep(.006,.03,finesse));
 if(eparse>.01) for(int i=0;i<3;i++) {
   vec2 maille=lieu/.17+float(i)*vec2(.37,.71),carre=floor(maille);
   float sort=rand2(carre+float(i)*31.),cap=6.283*sort;
   vec2 brin=mat2(cos(cap),sin(cap),-sin(cap),cos(cap))*(fract(maille)-.5);
   float la=step(1.-eparse*.7,rand2(carre+7.+float(i)))*(1.-smoothstep(.028,.028+.17*finesse/.17+.012,abs(brin.y+.08*brin.x*brin.x)))*(1.-smoothstep(.3,.42,abs(brin.x)));
   couleurDuSol=mix(couleurDuSol,vec3(.30,.225,.085)*(.5+.8*fract(sort*7.)),la*.9);
 }
 /* L'ombre des murs, puis l'eau. */
 couleurDuSol*=mix(.42,1.,smoothstep(-.1,1.5,mur));
 float humidite=wet*expositionAuCiel(site-origine);
 float eau=flaque(lieu)*expositionAuCiel(site-origine)*(1.-bordure);
 eau=max(eau,smoothstep(.2,.7,humidite)*smoothstep(.45,.75,orniere+trou*.8+moyen*.25));
 eau=max(eau,gadoue*smoothstep(.45,.62,large)*smoothstep(.35,.7,orniere+.35*moyen)*(1.-pied));
 float moite=clamp(humidite*(.75+.5*large)+.2*rigole+.45*gadoue,0.,1.);
 couleurDuSol*=mix(vec3(1.),vec3(.52,.51,.5),moite)*mix(1.,.55,eau);
 diffuseColor.rgb=couleurDuSol;
`;

/** La matière du sol au champ `champ`, qu'elle pose dans `atmosphere`, ses `terrains` aux rangs de ceux du champ, `humus` la
 *  terre des joints et des pieds de mur, `origine` celle de la scène au relevé. */
export function matiereDuSol(champ: ChampDuSol, terrains: readonly TerrainPeint[], humus: Texture, atmosphere: Atmosphere, origine: { x: number; z: number }): MeshStandardMaterial {
  const { mesures, terrains: terrainsDuSol } = texturesDuChamp(champ);
  atmosphere.champDuSol.value = mesures;
  atmosphere.cadreDuChamp.value.set(champ.x, champ.z, champ.largeurM);
  const albedos = couches(terrains.map((t) => t.albedo), '#fff', true), reliefs = couches(terrains.map((t) => t.relief), 'rgb(128,128,255)', false);
  const m = new MeshStandardMaterial({ name: 'sol', roughness: 0.9 });
  m.customProgramCacheKey = () => 'sol:' + terrains.length;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, atmosphere, {
      terrainsDuSol: { value: terrainsDuSol }, albedos: { value: albedos }, reliefs: { value: reliefs }, humus: { value: humus },
      origine: { value: new Vector3(origine.x, 0, origine.z) },
      teintes: { value: terrains.map((t) => new Color(t.teinte)) }, durs: { value: terrains.map((t) => Number(t.dur)) },
    });
    s.vertexShader = 'uniform vec3 origine;\n' + SOMMETS + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n site=(modelMatrix*vec4(transformed,1.)).xyz+origine;');
    s.fragmentShader = 'uniform float wet,clock,rain;\n' + CHAMP + ABRIS + FORME_DE_LA_RUE + FRAGMENTS(terrains.length) + s.fragmentShader
      .replace('#include <map_fragment>', PEINTURE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.62,moite),.09,eau);')
      .replace('#include <normal_fragment_maps>', `
       vec3 debout=inverseTransformDirection(normal,viewMatrix);
       vec3 bosse=normalize(bosseDuSol);
       debout=normalize(debout+vec3(bosse.x*1.1-pente.x,0.,-bosse.y*1.1-pente.y));
       debout=normalize(mix(debout,vec3(0.,1.,0.),eau*.92));
       normal=normalize((viewMatrix*vec4(debout,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `
       float rasance=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
       outgoingLight+=vec3(.23,.315,.38)*eau*(.10+.76*rasance)*(.14+min(1.,dot(reflectedLight.indirectDiffuse,vec3(3.))));
       #include <opaque_fragment>`);
  };
  return m;
}
