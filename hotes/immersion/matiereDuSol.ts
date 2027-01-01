/**
 * La matière du sol d'une ville : ses terrains (`ChampDuSol`) fondus l'un dans l'autre, et ce que la distance aux murs fait
 * d'une rue. Un sol dur bombe entre deux caniveaux et porte une bordure ; un sol meuble garde des ornières ; la terre et la
 * mousse montent au pied des murs. MyEdO/game#7264
 */
import {
  Color, CompressedArrayTexture, type CompressedPixelFormat, CompressedTexture, DataArrayTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NearestFilter, NoColorSpace, RepeatWrapping, RGFormat, SRGBColorSpace, type Texture,
  Vector2, Vector3,
} from 'three';
import { ABRIS, FORME_DE_LA_RUE, type Atmosphere } from './atmosphere';
import { BORD_AU_PLUS_M, type ChampDuSol } from './champDuSol';
import { CHAMP } from './matieres';
import { rendreALEnvoi } from './texturesCompressees';
import { CHEMIN, type NatureDuSol, RIVE_M } from './prairie';

/** Ce que la matière peint d'un terrain : ses images, sa teinte, s'il est dur (`terrains.built`), et sa nature : une nappe d'eau,
 *  qui ride et reflète entre ses rives, un chemin, que les roues creusent, un pré, une terre battue, ou la boue d'une ruelle, sa rigole au milieu. */
export interface TerrainPeint { albedo: Texture | null; relief: Texture | null; teinte: string; dur: boolean; nature?: NatureDuSol }

const COTE_DES_IMAGES = 1024;

/** Les `images` décodées, une par couche, la première ligne en bas comme celle d'une texture lue seule. */
function pileDecodee(images: readonly Texture[]): DataArrayTexture {
  const toile = document.createElement('canvas');
  toile.width = toile.height = COTE_DES_IMAGES;
  const pinceau = toile.getContext('2d', { willReadFrequently: true })!;
  pinceau.setTransform(1, 0, 0, -1, 0, COTE_DES_IMAGES);
  const taille = COTE_DES_IMAGES * COTE_DES_IMAGES * 4, octets = new Uint8Array(taille * Math.max(1, images.length));
  images.forEach((image, i) => {
    pinceau.drawImage(image.image as CanvasImageSource, 0, 0, COTE_DES_IMAGES, COTE_DES_IMAGES);
    octets.set(pinceau.getImageData(0, 0, COTE_DES_IMAGES, COTE_DES_IMAGES).data, i * taille);
  });
  const pile = new DataArrayTexture(octets, COTE_DES_IMAGES, COTE_DES_IMAGES, Math.max(1, images.length));
  pile.generateMipmaps = true;
  return rendreALEnvoi(pile);
}

/** Les `images` compressées, une par couche, toutes du même côté. */
export function pileCompressee(images: readonly CompressedTexture[]): CompressedArrayTexture {
  const [{ width: cote }] = images[0].mipmaps!;
  if (images.some((t) => t.mipmaps![0].width !== cote)) throw new Error('Des images de sol de côtés différents : ' + images.map((t) => t.mipmaps![0].width).join(', '));
  const mipmaps = images[0].mipmaps!.map(({ width, height }, i) => {
    const couches = images.map((t) => t.mipmaps![i].data as unknown as Uint8Array), data = new Uint8Array(couches[0].length * couches.length);
    couches.forEach((couche, rang) => data.set(couche, rang * couche.length));
    return { data, width, height };
  });
  const { format, type } = images[0];
  return rendreALEnvoi(new CompressedArrayTexture(mipmaps as unknown as ImageData[], cote, cote, images.length, format as CompressedPixelFormat, type));
}

/** Les `images` d'un sol, une par couche. */
function pileDe(images: readonly Texture[], couleur: boolean): Texture {
  const pile = images.length && images.every((t) => t instanceof CompressedTexture) ? pileCompressee(images) : pileDecodee(images);
  pile.wrapS = pile.wrapT = RepeatWrapping;
  pile.magFilter = LinearFilter;
  pile.minFilter = LinearMipmapLinearFilter;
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
  return { mesures: rendreALEnvoi(deux), terrains: rendreALEnvoi(terrains) };
}

const SOMMETS = `
 varying vec3 site;
`;
const FRAGMENTS = (n: number) => `
 varying vec3 site;
 uniform highp sampler2D terrainsDuSol;
 uniform float campagne;
 uniform highp sampler2DArray albedos;
 uniform highp sampler2DArray reliefs;
 uniform sampler2D humus;
 uniform vec3 origine;
 uniform vec3 teintes[${n}];
 uniform float durs[${n}];
 uniform float nappes[${n}];
 uniform float chemins[${n}];
 uniform float pres[${n}];
 uniform float terres[${n}];
 uniform float boues[${n}];
 /* La couche de l'albédo d'un terrain et celle de son relief, négative s'il n'en a pas. */
 uniform vec2 rangs[${n}];
 vec3 couleurDuSol;
 vec3 bosseDuSol;
 float durDuSol;
 float nappeDuSol;
 float cheminDuSol;
 float preDuSol;
 float terreDuSol;
 float boueDuSol;
 /* Le rang du terrain d'un texel, puis la distance (m) à sa limite. */
 vec2 solDuTexel(ivec2 i) {
   if(any(lessThan(i,ivec2(0)))||any(greaterThanEqual(i,textureSize(terrainsDuSol,0)))) return vec2(campagne,${BORD_AU_PLUS_M.toFixed(1)});
   return texelFetch(terrainsDuSol,i,0).rg*vec2(255.,${BORD_AU_PLUS_M.toFixed(1)});
 }
 /* Un sol meuble se lit deux fois, tourné, pour que son motif ne se répète pas à l'œil. */
 void couche(int k,float part,vec2 p,vec2 dx,vec2 dy) {
   /* La première ligne des images est en bas. */
   const mat2 droit=mat2(1.,0.,0.,-1.),biais=droit*mat2(.79,.61,-.61,.79);
   vec2 rang=rangs[k];
   vec3 vu=rang.x<0.?vec3(1.):textureGrad(albedos,vec3(droit*p*.5,rang.x),droit*dx*.5,droit*dy*.5).rgb,relief=rang.y<0.?vec3(0.,0.,1.):textureGrad(reliefs,vec3(droit*p*.5,rang.y),droit*dx*.5,droit*dy*.5).xyz*2.-1.;
   if(durs[k]<.5) {
     float autre=smoothstep(.35,.65,grain(p*.31));
     if(rang.x>=0.) vu=mix(vu,textureGrad(albedos,vec3(biais*p*.37,rang.x),biais*dx*.37,biais*dy*.37).rgb,autre);
     relief.xy*=1.-.5*autre;
   }
   couleurDuSol+=part*vu*teintes[k];
   bosseDuSol+=part*relief;
   durDuSol+=part*durs[k];
   nappeDuSol+=part*nappes[k];
   cheminDuSol+=part*chemins[k];
   preDuSol+=part*pres[k];
   terreDuSol+=part*terres[k];
   boueDuSol+=part*boues[k];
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
 /* Le fil du mur, au seizième de demi-tour près : à mille mètres de l'origine, un rien sur sa direction brouillerait la mesure. */
 float fil=floor(atan(dehors.y,dehors.x)*16./3.14159265+.5)*3.14159265/16.;
 float leLong=dot(lieu,vec2(-sin(fil),cos(fil)));
 float large=grain(lieu*.17),moyen=grain(lieu*.9),menu=grain(lieu*3.7),fin=grain(lieu*14.);
 couleurDuSol=vec3(0.);bosseDuSol=vec3(0.);durDuSol=0.;nappeDuSol=0.;cheminDuSol=0.;preDuSol=0.;terreDuSol=0.;boueDuSol=0.;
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
 vec3 terreux=dot(texture2D(humus,lieu*.37).rgb,vec3(.3,.55,.15))*vec3(1.16,.92,.66);
 vec2 pente=vec2(0.);
 float presDeLOeil=1.-smoothstep(.02,.12,finesse);
 /* Le grain de près : les miettes de terre, de deux centimètres à trois millimètres. */
 float miettes=grainNet(lieu*53.,finesse*53.)*.6+grainNet(lieu*131.,finesse*131.)*.4;
 couleurDuSol*=(.56+.34*large+.26*moyen)*(.85+.3*menu);
 /* Un pré, sous ses touffes et au-delà d'elles : fauché, gras, brûlé de soleil. */
 float prairial=preDuSol*smoothstep(.3,2.5,mur),sec=smoothstep(.3,.7,grain(lieu*.021)*.7+grain(lieu*.07)*.3);
 couleurDuSol=mix(couleurDuSol,mix(vec3(.036,.052,.014),vec3(.066,.07,.022),sec)*(.32+.36*moyen+.3*menu+.26*fin)*(.45+1.1*miettes),prairial*.94);
 /* Un chemin : la terre que les roues creusent, la bande d'herbe qu'elles épargnent, ses bords mangés, ses cailloux. */
 float versLeBord=abs(versLaLimite)+.3*(moyen-.5)+.22*(menu-.5);
 vec2 ornieres=vec2(versLeBord-.76,versLeBord-2.55)/.2;
 vec2 creux=exp(-ornieres*ornieres);
 float roues=cheminDuSol*(creux.x+creux.y)*(.55+.45*large);
 float enherbe=cheminDuSol*max(1.-smoothstep(${CHEMIN.bordM.toFixed(2)}-.2,${CHEMIN.bordM.toFixed(2)}+.05,versLeBord),smoothstep(${CHEMIN.bandeM[0].toFixed(2)},${CHEMIN.bandeM[0].toFixed(2)}+.2,versLeBord)*(1.-smoothstep(${CHEMIN.bandeM[1].toFixed(2)}-.2,${CHEMIN.bandeM[1].toFixed(2)},versLeBord))*smoothstep(.36,.52,grain(lieu*.23)));
 couleurDuSol=mix(couleurDuSol,vec3(.085,.057,.032)*(.6+.55*moyen+.4*menu)*(.8+.4*fin)*(.5+miettes),max(cheminDuSol,terreDuSol*.8)*.92);
 couleurDuSol=mix(couleurDuSol,vec3(.055,.072,.02)*(.55+.6*menu+.4*fin),enherbe*(.55+.45*menu));
 couleurDuSol*=1.-.62*roues;
 /* La boue d'une ruelle : des mottes piétinées, des pas qui gardent l'eau, une rigole au milieu, où les murs sont le plus loin. */
 vec2 pas=vec2(grain(lieu*3.1+vec2(.22,0.))-grain(lieu*3.1-vec2(.22,0.)),grain(lieu*3.1+vec2(0.,.22))-grain(lieu*3.1-vec2(0.,.22)));
 vec2 motte=vec2(grain(lieu*9.3+vec2(.25,0.))-grain(lieu*9.3-vec2(.25,0.)),grain(lieu*9.3+vec2(0.,.25))-grain(lieu*9.3-vec2(0.,.25)));
 float petrie=boueDuSol*smoothstep(.25,.8,use);
 float axe=petrie*(1.-smoothstep(.3,.85,length(versLaRue)+.35*(menu-.5)))*smoothstep(.55,.95,mur+.6*(moyen-.5))*(1.-smoothstep(3.,4.4,mur))*smoothstep(.3,.52,grain(lieu*.55+11.)*.7+menu*.3);
 float flanc=(mur+.5*(moyen-.5)+.22*(menu-.5))*11.4,creuse=petrie*smoothstep(.3,.6,grain(lieu*.31+23.))*smoothstep(.5,.9,mur);
 float sillon=creuse*smoothstep(.35,.95,-cos(flanc));
 couleurDuSol=mix(couleurDuSol,mix(vec3(.052,.034,.019),vec3(.118,.08,.047),menu*.35+fin*.65)*(.75+.45*moyen)*(.45+1.1*miettes),petrie*.9);
 couleurDuSol*=(1.-.55*axe)*(1.-.22*sillon);
 pente+=petrie*(.28*pas+.6*motte*presDeLOeil+.5*vec2(grainNet(lieu*37.,finesse*37.)-.5,grainNet(lieu*37.+19.,finesse*37.)-.5))+.3*creuse*sin(flanc)*dehors;
 /* Les galets et les cailloux, un par maille. */
 float rivage=nappeDuSol*(1.-smoothstep(${RIVE_M.toFixed(2)}-.1,${RIVE_M.toFixed(2)}+.5,versLeBord)),cailloute=max(max(cheminDuSol*(1.-enherbe)*.34,max(terreDuSol*.22*smoothstep(.35,.6,large),boueDuSol*.04)),rivage*.8);
 vec2 roule=vec2(0.);
 if(cailloute>.01&&finesse<.05) for(int i=0;i<2;i++) {
   vec2 maille=lieu/(i==0?.13:.071)+float(i)*vec2(.37,.71),carre=floor(maille),au=fract(maille)-.5-.3*(vec2(rand2(carre),rand2(carre+3.))-.5);
   float sort=rand2(carre+11.),gros=.16+.2*sort,d=length(au*vec2(1.,.8+.6*rand2(carre+5.)))/gros*(.72+.6*grain(au*7.+carre*3.7)),la=step(rand2(carre+17.),cailloute)*(1.-smoothstep(.85,1.05+finesse*6.,d))*(1.-smoothstep(.02,.05,finesse));
   couleurDuSol=mix(couleurDuSol,mix(vec3(.15,.128,.095),vec3(.09,.072,.052),fract(sort*9.))*(.6+.7*fin)*(1.-.35*d*d),la*.85);
   roule+=la*au/gros*.42;
 }
 pente+=roule;
 /* La crotte des rues : elle réchauffe la pierre, elle noircit la boue qu'on piétine. */
 float gadoue=(1.-durDuSol)*smoothstep(.55,1.,use)*(1.-.75*petrie);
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
 vec3 taille=vec3(.142,.122,.094)*(.62+.6*rand2(vec2(rangPierre,3.)))*(.5+.4*menu+.3*fin+.35*grainNet(lieu*41.,finesse*41.));
 taille=mix(taille,couleurDuSol*1.12,.45);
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
 float orniere=(1.-durDuSol)*(1.-cheminDuSol)*net*(fond.x+fond.y)*smoothstep(.3,.55,use)*smoothstep(.25,.5,grain(vec2(leLong*.13,mur*.4)));
 pente+=versLaRue*orniere*dot(roue,vec2(fond.x>fond.y?1.:0.,fond.x>fond.y?0.:1.))*.3;
 couleurDuSol*=1.-.42*orniere;
 /* La terre et la mousse au pied des murs. */
 float pied=1.-smoothstep(.04,.16+(.25+.75*use)*moyen*.9,mur);
 couleurDuSol=mix(couleurDuSol,terreux*.72,pied*.85);
 float mousse=(1.-smoothstep(.1,.5+.9*large,mur))*smoothstep(.45,.72,menu*.55+fin*.25+large*.3);
 couleurDuSol=mix(couleurDuSol,vec3(.052,.072,.022)*(.6+.9*fin),mousse*(.7-.5*bordure)*(1.-.75*petrie));
 /* La paille qu'on a perdue en route. */
 float eparse=(1.-.8*petrie)*smoothstep(.62,.9,grain(lieu*.37+5.)*.6+grain(lieu*1.3+9.)*.4+.22*use-.05)*smoothstep(.25,.6,use)*(1.-smoothstep(.006,.03,finesse));
 /* Le pré garde entre ses touffes les brins couchés, verts et secs. */
 float couches=max(eparse,prairial*(1.-smoothstep(.006,.03,finesse)));
 if(couches>.01) for(int i=0;i<3+int(prairial*6.);i++) {
   vec2 maille=lieu/.17+float(i)*vec2(.37,.71),carre=floor(maille);
   float sort=rand2(carre+float(i)*31.),cap=6.283*sort;
   vec2 brin=mat2(cos(cap),sin(cap),-sin(cap),cos(cap))*(fract(maille)-.5);
   float la=step(1.-couches*mix(.7,.95,prairial),rand2(carre+7.+float(i)))*(1.-smoothstep(.028,.028+.17*finesse/.17+.012,abs(brin.y+.08*brin.x*brin.x)))*(1.-smoothstep(.3,.42,abs(brin.x)));
   couleurDuSol=mix(couleurDuSol,mix(vec3(.30,.225,.085),mix(vec3(.05,.085,.018),vec3(.13,.105,.04),step(.72,fract(sort*13.))),prairial)*(.5+.8*fract(sort*7.)),la*.9);
 }
 /* L'ombre des murs, puis l'eau. */
 couleurDuSol*=mix(.42,1.,smoothstep(-.1,1.5,mur));
 float humidite=wet*expositionAuCiel(site-origine);
 float eau=(1.-.8*petrie)*flaque(lieu)*expositionAuCiel(site-origine)*(1.-bordure);
 eau=max(eau,smoothstep(.2,.7,humidite)*smoothstep(.45,.75,orniere+.8*roues+trou*.8+moyen*.25));
 eau=max(eau,gadoue*smoothstep(.45,.62,large)*smoothstep(.35,.7,orniere+.35*moyen)*(1.-pied));
 eau=max(eau,petrie*(1.-pied)*max(max(smoothstep(.5,.78,axe*(.5+.45*large+.4*menu)),sillon*smoothstep(.5,.66,grain(lieu*.8+41.)*.7+menu*.3)),smoothstep(.66,.74,grain(lieu*.62+3.)*.5+grain(lieu*2.3+8.)*.4+.1*fin)*.8));
 float moite=clamp(humidite*(.75+.5*large)+.2*rigole+.45*gadoue+.35*petrie,0.,1.);
 couleurDuSol*=mix(vec3(1.),vec3(.52,.51,.5),moite)*mix(1.,.55,eau);
 /* Une nappe : sa rive de vase et de galets, son fond clair au bord, sombre au large, ses rides au fil du temps, plates au loin. */
 float mouille=nappeDuSol*smoothstep(${RIVE_M.toFixed(2)}-.12,${RIVE_M.toFixed(2)}+.12,versLeBord),profonde=smoothstep(${RIVE_M.toFixed(2)},${RIVE_M.toFixed(2)}+1.1,versLeBord);
 couleurDuSol=mix(couleurDuSol,mix(terreux*(.5+.4*moyen),couleurDuSol,.35+.5*step(.001,dot(roule,roule))),nappeDuSol*(1.-mouille));
 couleurDuSol=mix(couleurDuSol,mix(couleurDuSol*vec3(.42,.44,.34),vec3(.044,.038,.024)*(.7+.6*moyen),.35+.65*profonde),mouille);
 moite=max(moite,nappeDuSol*smoothstep(.2,.7,versLeBord));
 eau=max(eau,mouille);
 vec2 onde=lieu*2.3+clock*vec2(.21,.13),onde2=lieu*5.1-clock*vec2(.17,.31);
 vec2 rides=mouille*(1.-smoothstep(.05,.6,finesse))*(.09*(vec2(grain(onde),grain(onde+31.))-.5)+.05*(vec2(grain(onde2),grain(onde2+17.))-.5));
 diffuseColor.rgb=couleurDuSol;
`;

/** La matière du sol au champ `champ`, qu'elle pose dans `atmosphere`, ses `terrains` aux rangs de ceux du champ, `humus` la
 *  terre des joints et des pieds de mur, `origine` celle de la scène au relevé. */
export function matiereDuSol(champ: ChampDuSol, terrains: readonly TerrainPeint[], humus: Texture, atmosphere: Atmosphere, origine: { x: number; z: number }): MeshStandardMaterial {
  const { mesures, terrains: terrainsDuSol } = texturesDuChamp(champ);
  const { auLoin } = champ;
  atmosphere.champDuSol.value = mesures;
  atmosphere.cadreDuChamp.value.set(champ.x, champ.z, champ.largeurM);
  const peints = [...new Set(terrains.flatMap((t) => t.albedo ?? []))], bosses = [...new Set(terrains.flatMap((t) => t.relief ?? []))];
  const albedos = pileDe(peints, true), reliefs = pileDe(bosses, false);
  const m = new MeshStandardMaterial({ name: 'sol', roughness: 0.9 });
  m.customProgramCacheKey = () => 'sol:' + terrains.length;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, atmosphere, {
      campagne: { value: auLoin },
      terrainsDuSol: { value: terrainsDuSol }, albedos: { value: albedos }, reliefs: { value: reliefs }, rangs: { value: terrains.map((t) => new Vector2(t.albedo ? peints.indexOf(t.albedo) : -1, t.relief ? bosses.indexOf(t.relief) : -1)) }, humus: { value: humus },
      origine: { value: new Vector3(origine.x, 0, origine.z) },
      teintes: { value: terrains.map((t) => new Color(t.teinte)) }, durs: { value: terrains.map((t) => Number(t.dur)) },
      ...Object.fromEntries((['nappe', 'chemin', 'pre', 'terre', 'boue'] as const).map((nature) => [`${nature}s`, { value: terrains.map((t) => Number(t.nature === nature)) }])),
    });
    s.vertexShader = 'uniform vec3 origine;\n' + SOMMETS + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n site=(modelMatrix*vec4(transformed,1.)).xyz+origine;');
    s.fragmentShader = 'uniform float wet,clock,rain;\n' + CHAMP + ABRIS + FORME_DE_LA_RUE + FRAGMENTS(terrains.length) + s.fragmentShader
      .replace('#include <map_fragment>', PEINTURE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.62,moite),mix(.09,.24,petrie),eau);')
      .replace('#include <normal_fragment_maps>', `
       vec3 debout=inverseTransformDirection(normal,viewMatrix);
       vec3 bosse=normalize(bosseDuSol);
       debout=normalize(debout+vec3(bosse.x*1.1-pente.x,0.,-bosse.y*1.1-pente.y));
       debout=normalize(mix(debout,vec3(0.,1.,0.),eau*.92)+vec3(rides.x,0.,rides.y));
       normal=normalize((viewMatrix*vec4(debout,0.)).xyz);`)
      // L'herbe et la terre sèche ne renvoient presque rien du ciel, une eau vaseuse la moitié.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=mix(.12,1.,max(durDuSol,max(eau,moite))*(1.-.55*max(nappeDuSol,eau))*(1.-.85*petrie));\n reflectedLight.directSpecular*=1.-.8*petrie;')
      .replace('#include <opaque_fragment>', `
       float rasance=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
       outgoingLight+=mix(vec3(.23,.315,.38),vec3(.17,.155,.13),petrie)*eau*mix(.04+.6*rasance,.05+.55*rasance,nappeDuSol)*(.14+min(1.,dot(reflectedLight.indirectDiffuse,vec3(3.))));
       #include <opaque_fragment>`);
  };
  return m;
}
