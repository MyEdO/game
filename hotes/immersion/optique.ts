/**
 * La passe plein écran du prototype d'Ubersreik (`lens` et `grade`, `ubersreik/dist/optics.js`) : la scène dessinée
 * dans une cible half-float, sa profondeur à côté, puis reprise à l'écran par `grade`. Le miroir de la rivière (`stream`)
 * n'a pas de rivière dans la zone.
 */
import {
  DepthTexture, HalfFloatType, Matrix3, Mesh, NearestFilter, NoToneMapping, OrthographicCamera, PlaneGeometry, RGFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2,
  Vector3, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import { ABRIS, FORME_DE_LA_RUE, SOL_LEVE, type Atmosphere } from './atmosphere';
import { CHAMP } from './matieres';

/** Le point et la normale que la profondeur de l'image donne à un pixel, au repère de l'œil. */
const PROFONDEUR = `
 varying vec2 uv0;
 uniform sampler2D zmap;
 uniform vec2 pitch,frustum,clip;
 uniform bool orthographique;
 uniform float scale,hauteur;
 float depthAt(vec2 xy){
    float d=texture2D(zmap,xy).x;
    return orthographique ? mix(clip.x,clip.y,d) : clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
 }
 vec3 getPos(vec2 xy){float d=depthAt(xy);return vec3((xy*2.-1.)*frustum*(orthographique?1.:d),-d);}
 /** De chaque côté, le voisin de la même face : au bord d'un objet, l'autre est derrière lui. */
 vec3 versLeVoisin(vec3 ctr,vec2 uv,vec2 pas){
   vec3 avant=getPos(uv+pas)-ctr,arriere=ctr-getPos(uv-pas);
   return abs(avant.z)<abs(arriere.z)?avant:arriere;
 }
 vec3 normaleDe(vec3 ctr,vec2 uv){
   return normalize(cross(versLeVoisin(ctr,uv,vec2(pitch.x,0.)),versLeVoisin(ctr,uv,vec2(0.,pitch.y)))+vec3(0.,0.,.000000001));
 }
 float altitude(){return smoothstep(3.,32.,hauteur);}
 float aerien(float recul){return altitude()*smoothstep(12.,90.,recul);}
`;

/** L'ombre de contact d'un pixel, puis sa profondeur (m). Ses seize essais tournent d'un seizième de tour à l'autre dans un
 *  carré de quatre pixels, que `GRADE` moyenne. */
const CONTACT = `${PROFONDEUR}
 void main() {
   vec3 ctr=getPos(uv0),n=normaleDe(ctr,uv0);
   float recul=length(ctr),aerial=aerien(recul),ao=0.;
   if(-ctr.z<clip.y*.91){
     float radius=clamp(-ctr.z*.075,.42,2.75+17.*aerial);
     float pixels=clamp(radius/(2.*(orthographique?1.:-ctr.z)*frustum.y*pitch.y),6.,68.*scale);
     vec2 rang=mod(floor(gl_FragCoord.xy),4.);
     float phi=6.283*mod(rang.x*5.+rang.y*4.+.5,16.)/16.;
     vec2 dir=vec2(cos(phi),sin(phi));
     for(int i=0;i<16;i++){
       dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
       float len=(float(i)+.7)/16.;
       vec3 v=getPos(uv0+pitch*round(dir*(2.+pixels*len*len)))-ctr;
       float d=length(v);
       ao+=max(0.,dot(n,v)/(d+.0001)-.087)*(1.-smoothstep(.0,radius*1.5,d));
     }
     float attenuation=1.-aerial*smoothstep(192.,550.,recul);
     ao=clamp(ao*.19,0.,.76)*(1.-smoothstep(.24,.62,-ctr.z/clip.y))*attenuation;
   }
   gl_FragColor=vec4(ao,-ctr.z,0.,1.);
 }`;

/** `grade` (`optics.js`). */
const GRADE = `${PROFONDEUR}
 uniform sampler2D plate,contact;
 uniform float wet,clock,rain,venelle;
 uniform vec2 portrait;
 uniform mat3 toWorld;
 uniform vec3 eye,origine;
 ${CHAMP}
 ${ABRIS}
 ${SOL_LEVE}
 ${FORME_DE_LA_RUE}
 /** L'ombre de contact du carré de quatre pixels autour de uv, sur la face à loin mètres. */
 float ombreDeContact(vec2 uv,float loin){
   vec2 somme=vec2(0.,.0001);
   for(int i=0;i<16;i++){
     vec2 c=texture2D(contact,uv+pitch*(vec2(i%4,i/4)-2.)).xy;
     somme+=vec2(c.x,1.)*(1.-smoothstep(.02,.06,abs(c.y-loin)/(1.+.5*loin)));
   }
   return somme.x/somme.y;
 }
 float random1(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 void main() {
   vec2 uv=uv0;
   vec3 ctr=getPos(uv);
   vec3 col=clamp(texture2D(plate,uv).rgb,vec3(0.),vec3(8.));
   float rnd=random1(gl_FragCoord.xy);
   vec3 n=normaleDe(ctr,uv);
   float recul=length(ctr),aerial=aerien(recul),ao=ombreDeContact(uv,-ctr.z);
   // Reflets en espace écran, réservés aux pavés humides.
   vec3 posW=eye+toWorld*ctr;
   float proximite=(1.-altitude())*(1.-smoothstep(22.,34.,recul));
   if(wet>.2 && !orthographique && proximite>0. && abs(posW.y-altitudeDuSol(posW.xz))<.045 && (toWorld*n).y>.86) {
     vec2 ground=posW.xz;
     float variation=grain(ground*.63)*.54+grain(ground*2.7)*.30+grain(ground*14.)*.16;
     float puddle=flaque(ground)*expositionAuCiel(posW-origine)*proximite;
     if(puddle>.01){
       vec2 splash=fract(ground*1.43)-.5;
       float ripple=sin(length(splash)*45.-clock*19.)*(1.-smoothstep(.0,.44,length(splash)))*rain;
       vec2 shift=vec2(variation-.51,grain(ground*11.)-.48)*.018+ripple*.004;
       vec3 ray=reflect(normalize(ctr),normalize(n+vec3(shift*1.8,0.)));
       vec3 spec=vec3(.11,.145,.2);
       float dist=.21;
       for(int k=0;k<15;k++){
         vec3 guess=ctr+ray*dist;
         vec2 test=.5-guess.xy/(guess.z*2.*frustum)+shift;
         if(any(lessThanEqual(test,vec2(.004)))||any(greaterThanEqual(test,vec2(.996))))break;
         float gap=-guess.z-depthAt(test);
         if(gap>0. && gap<.84+dist*.29){
           spec=texture2D(plate,test).rgb;
           break;
         }
         dist=dist*1.32+.19;
       }
       float fres=pow(1.-clamp(dot(n,-normalize(ctr)),0.,1.),2.);
       col=mix(col,spec*vec3(.85,.89,.92),puddle*wet*(.18+.49*fres));
       col+=ripple*ripple*.036*puddle;
     }
   }
   vec3 bloom=vec3(0.);
   vec3 local=vec3(0.);
   for(int i=0;i<8;i++){
     float ang=float(i)*.7854;
     vec2 off=vec2(cos(ang),sin(ang))*pitch*scale;
     vec3 small=texture2D(plate,uv+off*1.52).rgb;
     local+=small;
     bloom+=max(vec3(0.),small-.77)+max(vec3(0.),texture2D(plate,uv+off*6.).rgb-.81);
   }
   // Adoucir seulement les contours à fort contraste, dans leur direction.
   vec2 px=pitch;
   vec3 luma=vec3(.2126,.7152,.0722);
   float west=dot(texture2D(plate,uv-vec2(px.x,0.)).rgb,luma);
   float east=dot(texture2D(plate,uv+vec2(px.x,0.)).rgb,luma);
   float north=dot(texture2D(plate,uv+vec2(0.,px.y)).rgb,luma);
   float south=dot(texture2D(plate,uv-vec2(0.,px.y)).rgb,luma);
   vec2 edge=vec2(south-north,east-west);
   float contrast=smoothstep(.04,.31,length(edge)/(.1+dot(col,luma)));
   vec2 along=px*normalize(edge+vec2(.0001))*.68;
   vec3 soften=(texture2D(plate,uv+along).rgb+texture2D(plate,uv-along).rgb)*.5;
   col=mix(max(.0*col,col+(col-local*.125)*.051),soften,.46*contrast);
   if(portrait.x>.001 && !orthographique) {
     float space=-ctr.z-portrait.y;
     float coc=smoothstep(.38,6.,space)*portrait.x*(1.-aerial);
     if(coc>.01) {
       vec3 acc=col;
       float w=1.;
       for(int i=0;i<16;i++){
         float a=float(i)*2.39996;
         vec2 p=uv+pitch*scale*coc*sqrt(float(i)+1.)*vec2(cos(a),sin(a))*1.36;
         float k=smoothstep(.17,.61,depthAt(p)-portrait.y);
         acc+=texture2D(plate,p).rgb*k;
         w+=k;
       }
       col=mix(col,acc/w,.94*coc);
       ao*=1.-.6*coc;
     }
   }
   col=col*(1.-ao*.89)+bloom*.012;
   float lum=dot(col,vec3(.2126,.7152,.0722));
   col=mix(vec3(lum),col,.95);
   col*=mix(vec3(.945,1.013,1.08),vec3(1.06,1.025,.965),smoothstep(.015,.42,lum));
   // Au fond d'une venelle, les creux se noient et ce qui brille ressort.
   col*=mix(1.,clamp(pow(max(lum,.0005)/.0115,.7),.25,3.2),min(1.,1.35*venelle))*mix(vec3(1.),vec3(1.16,1.,.8),venelle);
   vec2 pos=uv-.5;
   col*=1.30*(1.-.49*dot(pos,pos));
   col=(col*(1.93*col+.32))/(col*(1.95*col+1.14)+.297);
   col+=vec3(.002,.003,.004);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(rnd-.5)*.012;
 }`;

/** La courbe de ton de `GRADE`. */
const COURBE_DU_PROTOTYPE = 'col=(col*(1.93*col+.32))/(col*(1.95*col+1.14)+.297);';

/** `GRADE` sous la courbe de l'écran de `rendu` : la sienne sans courbe three (`NoToneMapping`), sinon celle de three à
 *  la place de la sienne. */
function gradeSous(rendu: WebGLRenderer): string {
  if (rendu.toneMapping === NoToneMapping) return GRADE;
  return GRADE.replace(COURBE_DU_PROTOTYPE, '').replace('#include <colorspace_fragment>', '#include <tonemapping_fragment>\n   #include <colorspace_fragment>');
}

export function dansLaCible<T>(rendu: WebGLRenderer, cible: WebGLRenderTarget | null, deposer: () => T) {
  const precedente = rendu.getRenderTarget(), face = rendu.getActiveCubeFace(), niveau = rendu.getActiveMipmapLevel();
  try {
    rendu.setRenderTarget(cible);
    return deposer();
  } finally {
    rendu.setRenderTarget(precedente, face, niveau);
  }
}

export function cibleDuMonde(rendu: WebGLRenderer) {
  return new WebGLRenderTarget(1, 1, {
    type: rendu.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType,
    depthTexture: new DepthTexture(1, 1, UnsignedIntType),
    samples: 4,
  });
}

/** `lens` (`optics.js`) : rend le dessin d'une image de `scene` vue par `camera`, à travers `GRADE`, sous les uniformes
 *  d'`atmosphere` ; l'œil au repère du relevé (sa position plus `origine`), le portrait éteint. */
export function lens(rendu: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, atmosphere: Atmosphere, origine: { x: number; z: number }) {
  const rt = cibleDuMonde(rendu);
  const contact = new WebGLRenderTarget(1, 1, { type: rt.texture.type, format: RGFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  const ecran = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    ...atmosphere,
    toWorld: { value: new Matrix3() },
    eye: { value: new Vector3() },
    hauteur: { value: 0 },
    origine: { value: new Vector3(origine.x, 0, origine.z) },
    portrait: { value: new Vector2() },
    plate: { value: rt.texture },
    zmap: { value: rt.depthTexture },
    contact: { value: contact.texture },
    pitch: { value: new Vector2() },
    frustum: { value: new Vector2() },
    clip: { value: new Vector2() },
    scale: { value: 1 },
    orthographique: { value: false },
  };
  const passe = (fragmentShader: string) => new Scene().add(new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader,
  })));
  const ombres = passe(CONTACT), etalonnage = passe(gradeSous(rendu));
  const programmes = Promise.all([
    dansLaCible(rendu, contact, () => rendu.compileAsync(ombres, ecran)),
    dansLaCible(rendu, null, () => rendu.compileAsync(etalonnage, ecran)),
  ]);
  const taille = new Vector2();
  const peindre = () => {
    camera.updateMatrixWorld();
    uniforms.toWorld.value.setFromMatrix4(camera.matrixWorld);
    uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
    uniforms.hauteur.value = camera.position.y;
    uniforms.eye.value.x += origine.x;
    uniforms.eye.value.z += origine.z;
    rendu.getDrawingBufferSize(taille);
    const { x: w, y: h } = taille;
    rt.setSize(w, h);
    contact.setSize(w, h);
    uniforms.pitch.value.set(1 / w, 1 / h);
    uniforms.clip.value.set(camera.near, camera.far);
    uniforms.frustum.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
    uniforms.orthographique.value = camera.projectionMatrix.elements[15] === 1;
    uniforms.scale.value = Math.max(0.65, h / 900);
    rendu.setRenderTarget(rt);
    rendu.render(scene, camera);
    rendu.setRenderTarget(contact);
    rendu.render(ombres, ecran);
    rendu.setRenderTarget(null);
    rendu.render(etalonnage, ecran);
  };
  return { peindre, programmes, rt };
}
