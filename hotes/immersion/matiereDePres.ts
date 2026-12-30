/** Ce qu'une matière de décor montre de près, au fil de ses pièces : les veines d'un bois, les fils d'une toile, le terni d'un métal,
 *  les fibres d'un papier. MyEdO/game#7949 */
import type { MeshStandardMaterial } from 'three';
import { CHAMP, enrichir, normaleCreusee } from './matieres';

type Genre = 'bois' | 'ecorce' | 'toile' | 'velours' | 'cuir' | 'poli' | 'papier' | 'terre' | 'marbre' | 'cire' | 'corde' | 'viande' | 'eau';

/** Les matières de chaque genre. */
const MATIERES: Record<Genre, readonly string[]> = {
  bois: ['bois-chene', 'noyer', 'bois-blond', 'bois-mort', 'bois-grise', 'bois-blanchi'],
  ecorce: ['ecorce', 'ecorce-pin', 'ecorce-hetre'],
  toile: ['toile-bleue', 'toile-rouge', 'toile-ecrue', 'toile-bleu-vert', 'toile-ecarlate', 'toile-orange', 'toile-chaos', 'toile-de-jute', 'drap-terne', 'laine'],
  velours: ['velours', 'soie'],
  cuir: ['cuir-tanne', 'cuir-use', 'couenne'],
  poli: ['or-fin', 'laiton-dore', 'cuivre', 'argenterie', 'bronze-poli', 'bronze-antique', 'acier-battu'],
  papier: ['papier'],
  terre: ['terre-cuite', 'emaille', 'os', 'corne', 'gres-blond', 'granit-taille', 'prop-ardoise', 'croute', 'terre-battue'],
  marbre: ['albatre'],
  cire: ['cire', 'cire-ambree', 'cire-a-cacheter'],
  corde: ['corde'],
  viande: ['peau-morte'],
  eau: ['eau-dormante'],
};
const GENRE_DE = new Map(Object.entries(MATIERES).flatMap(([genre, noms]) => noms.map((nom) => [`prop--${nom}`, genre as Genre])));

/** Au point `f` (m, son fil d'abord), un pixel couvrant `net` mètres : la teinte `diffuseColor`, la hauteur `creuse` (m) et la
 *  rugosité ajoutée `mat`. */
const DE_PRES: Record<Genre, string> = {
  bois: `
    vec2 v=f+vec2(0.,.018*grain(f*vec2(1.9,5.3))+.006*grain(f*vec2(7.,17.)));
    float veines=grainNet(vec2(v.x*2.3,v.y*47.),net*47.)*.55+grainNet(vec2(v.x*7.1,v.y*151.),net*151.)*.45;
    float pores=smoothstep(.6,.8,grainNet(vec2(f.x*23.,f.y*390.),net*390.)),plage=grain(f*vec2(1.3,4.7));
    diffuseColor.rgb*=(.5+1.0*veines)*(.72+.56*plage)*(1.-.35*pores);
    diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(1.1,1.,.86),.3*smoothstep(.45,.75,grain(f*3.1+7.)));
    creuse=.0009*veines-.0006*pores;mat=.22*(.6-veines);`,
  ecorce: `
    vec2 v=f+vec2(0.,.03*grain(f*vec2(4.,9.)));
    float fentes=grainNet(vec2(v.x*5.3,v.y*27.),net*27.),ecailles=grainNet(vec2(v.x*23.,v.y*71.),net*71.),lichen=smoothstep(.56,.74,grain(f*3.1)*.6+grain(f*17.)*.4);
    float creve=smoothstep(.3,.56,fentes);
    diffuseColor.rgb*=mix(.3,1.05,creve)*(.6+.75*ecailles);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.125,.06)*(.6+.8*ecailles),.45*lichen*creve);
    creuse=.011*creve+.003*ecailles;mat=.1;`,
  toile: `
    vec2 w=f+.0012*vec2(grain(f.yx*61.),grain(f*53.));
    float voir=1.-smoothstep(.0009,.0026,net);
    float trame=.5+.5*sin(w.x*2094.)*sin(w.y*2094.),fils=grainNet(vec2(f.x*19.,f.y*270.),net*270.)*.5+grainNet(vec2(f.x*250.,f.y*17.),net*250.)*.5;
    float plis=grain(f*vec2(3.1,9.7))*.6+grain(f*13.)*.4;
    diffuseColor.rgb*=(.55+.9*fils)*(.66+.68*plis)*mix(1.,.62+.76*trame,voir);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15)))*vec3(1.12,1.,.82),.12+.3*smoothstep(.5,.75,grain(f*4.3+3.)));
    creuse=.0005*trame*voir+.0012*fils+.005*plis;mat=.12;`,
  velours: `
    float poil=grainNet(f*vec2(90.,210.),net*210.),ecrase=grain(f*vec2(4.1,7.3))*.6+grain(f*19.)*.4;
    diffuseColor.rgb*=(.6+.8*poil)*mix(.6,1.42,smoothstep(.3,.7,ecrase));
    creuse=.0008*poil+.005*ecrase;`,
  cuir: `
    float peau=grainNet(f*170.,net*170.)*.6+grainNet(f*410.,net*410.)*.4,use=grain(f*5.7)*.55+grain(f*23.)*.45;
    diffuseColor.rgb*=(.55+.9*peau)*(.62+.76*use);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+vec3(.02,.014,.008),smoothstep(.62,.8,use));
    creuse=.0011*peau+.002*use;mat=.2*(use-.5);`,
  poli: `
    float terni=grain(f*vec2(6.1,8.3))*.45+grainNet(f*31.,net*31.)*.33+grainNet(f*113.,net*113.)*.22,raies=grainNet(vec2(f.x*21.,f.y*520.),net*520.);
    float net2=smoothstep(.3,.78,terni);
    diffuseColor.rgb*=mix(.6,.84,net2)*(.8+.4*raies);
    diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(1.02,.96,.8),.2-.12*net2);
    creuse=.0011*terni;mat=.2*(1.-net2)+.08;`,
  papier: `
    float fibre=grainNet(f*vec2(120.,310.),net*310.),jauni=grain(f*7.)*.5+grain(f*29.)*.5;
    diffuseColor.rgb*=mix(vec3(.6,.5,.34),vec3(.93,.87,.74),smoothstep(.22,.62,jauni))*(.82+.36*fibre);
    creuse=.0004*fibre+.0016*jauni;`,
  terre: `
    float pate=grain(f*9.)*.4+grainNet(f*43.,net*43.)*.35+grainNet(f*170.,net*170.)*.25,tour=grainNet(vec2(f.x*3.,f.y*140.),net*140.);
    diffuseColor.rgb*=(.56+.88*pate)*(.88+.24*tour);
    creuse=.0016*pate+.0004*tour;mat=.2*(pate-.4);`,
  marbre: `
    float fil=grain(f*2.7+vec2(grain(f*6.1),grain(f*5.3+9.))*.9),veine=1.-smoothstep(.0,.045+net,abs(fil-.5)),nue=grain(f*1.7+5.)*.6+grainNet(f*23.,net*23.)*.4;
    float coulure=smoothstep(.5,.78,grainNet(vec2(f.x*13.,f.y*1.6),net*13.)*.6+grain(f*4.3+2.)*.4),grenu=grainNet(f*160.,net*160.);
    diffuseColor.rgb*=(.66+.34*nue)*(.84+.32*grenu)*(1.-.34*veine);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.51,.44),coulure);
    creuse=.0007*grenu-.0004*veine;mat=.22*coulure+.08;`,
  cire: `
    float coule=grainNet(vec2(f.x*13.,f.y*90.),net*90.),nuage=grain(f*17.);
    diffuseColor.rgb*=(.74+.4*coule)*mix(vec3(.82,.72,.52),vec3(1.),smoothstep(.2,.7,nuage));
    creuse=.0014*coule;`,
  corde: `
    float voir=1.-smoothstep(.3,.8,net*76.),lay=2.*fract((f.x*.8+f.y)*60.)-1.,brin=mix(.66,sqrt(max(0.,1.-lay*lay)),voir);
    float poil=grainNet(vec2((f.x*.8+f.y)*90.,(f.x-f.y*.8)*330.),net*330.),sale=grain(f*vec2(3.7,9.));
    diffuseColor.rgb*=(.3+.82*brin)*(.6+.75*poil)*(.68+.5*sale);
    creuse=.0024*brin*voir+.0005*poil;mat=.05;`,
  viande: `
    float chair=grain(f*vec2(11.,29.))*.55+grainNet(f*vec2(47.,130.),net*130.)*.45,gras=smoothstep(.56,.74,grain(f*vec2(7.,17.)+3.));
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.5,1.,.72),chair)*(.6+.75*chair);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.27,.15)*(.7+.5*chair),.5*gras);
    creuse=.002*chair;mat=.25*(chair-.7);`,
  eau: `
    float ride=grain(f*vec2(5.3,7.1))*.6+grainNet(f*23.,net*23.)*.4,depot=smoothstep(.56,.72,grain(f*vec2(3.1,4.7)+7.)*.6+grainNet(f*61.,net*61.)*.4);
    diffuseColor.rgb*=.45+.7*grain(f*2.3);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.115,.05)*(.6+.8*grainNet(f*140.,net*140.)),.65*depot);
    creuse=.0035*ride*(1.-depot)+.0016*depot;mat=.55*depot;`,
};

/** Donne à `m` ce que la matière `nom` montre de près, si elle en a un genre, ses UV à `parMetre` par mètre ; un bois ne garde
 *  ses veines qu'au fil de ses pièces, `auFil`. */
export function voirDePres(m: MeshStandardMaterial, nom: string | undefined, parMetre: number, auFil: boolean): void {
  const genre = nom === undefined ? undefined : GENRE_DE.get(nom);
  if (!genre || (genre === 'bois' && !auFil)) return;
  enrichir(m, `pres:${genre}:${parMetre}`, (s) => {
    s.vertexShader = 'varying vec2 dePres;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n dePres=uv/${parMetre.toFixed(2)};`);
    s.fragmentShader = 'varying vec2 dePres;\n' + CHAMP + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float creuse=0.,mat=0.;
      {
        vec2 f=dePres;
        float net=max(length(dFdx(f)),length(dFdy(f)));
        ${DE_PRES[genre]}
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+mat,.05,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normaleCreusee('creuse')}`);
  });
}
