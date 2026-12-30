/**
 * L'humeur d'un visage : ce qu'elle redessine d'une tête ou d'une barbe, aux yeux, aux sourcils et à la bouche que marque leur
 * dessin (`data-visage`). MyEdO/game#6425
 */
import type { TeteDessinee } from '../../src/hote/projection';
import { ENCRE, p, trait } from './trace';

type Humeur = NonNullable<TeteDessinee['humeur']>;
type Trait = 'oeil' | 'pupille' | 'sourcil' | 'bouche';

const GUEULE = '#5a1a14', DENTS = '#efe6d2', LANGUE = '#b0564a', BLANC = '#ece5d5';

/** Un œil à droite du nez, son centre à l'origine : le blanc, la paupière, la pupille (décalage et rayon) ; sans blanc, un œil clos. */
interface Oeil { blanc?: string; paupiere: string; pupille?: readonly [number, number, number]; cerne?: string }
/** Les traits d'une humeur, au repère d'un visage humain : l'œil droit, chacun des deux sourcils depuis le milieu des yeux, de la
 *  tempe au nez, et la bouche depuis son milieu. */
interface TraitsDeLHumeur { oeil: Oeil; sourcils: readonly [string, string]; bouche: string; rides?: string }

/** La couleur des lèvres d'un trait, remplacée par celle de la bouche qu'elle redessine. */
const LEVRES = '#5e2c20';
const levre = (d: string) => trait(d, LEVRES, 0.8);
const ouverte = (d: string, dents = '', langue = '') => p(d, GUEULE, `stroke="${ENCRE}" stroke-width=".55" stroke-linejoin="round"`) + (langue && p(langue, LANGUE, '')) + (dents && p(dents, DENTS, ''));
const pareils = (d: string): readonly [string, string] => [d, d];

const HUMEURS: Readonly<Record<Humeur, TraitsDeLHumeur>> = {
  crie: {
    oeil: { blanc: 'M-1.7,.1C-1.3,-1.5 1.1,-1.7 1.8,-.3C1.6,1.2 -1.1,1.5 -1.7,.1Z', paupiere: 'M-1.8,.1C-1.3,-1.6 1.1,-1.8 2,-.4', pupille: [0, -0.1, 0.62] },
    sourcils: pareils('M5,-3.2L.9,-1.4'),
    bouche: ouverte('M-3.4,-1.3Q0,-2.2 3.4,-1.3C3.5,1.1 2.3,2.5 0,2.5C-2.3,2.5 -3.5,1.1 -3.4,-1.3Z', 'M-2.9,-1.2Q0,-1.9 2.9,-1.2L2.5,-.3Q0,-.9 -2.5,-.3Z', 'M-1.8,1.8Q0,.5 1.8,1.8Q1.1,2.3 0,2.3Q-1.1,2.3 -1.8,1.8Z'),
    rides: 'M3.5,3L3.9,5.4',
  },
  harangue: {
    oeil: { blanc: 'M-1.5,.1Q0,-1.5 1.7,-.2Q.2,1.1 -1.5,.1Z', paupiere: 'M-1.6,.1Q0,-1.7 1.9,-.3', pupille: [0, -0.1, 0.62] },
    sourcils: ['M5,-3Q3.2,-4.1 1.2,-2.9', 'M4.9,-2.3Q3,-2.9 1.1,-1.8'],
    bouche: ouverte('M-2,-.8Q0,-1.6 2,-.8C2.2,.8 1.3,1.6 0,1.6C-1.3,1.6 -2.2,.8 -2,-.8Z', 'M-1.6,-.7Q0,-1.3 1.6,-.7L1.3,-.1Q0,-.5 -1.3,-.1Z', 'M-1.1,1.1Q0,.2 1.1,1.1Q.6,1.4 0,1.4Q-.6,1.4 -1.1,1.1Z'),
  },
  rit: {
    oeil: { paupiere: 'M-1.6,.5Q0,-1.5 1.7,.4' },
    sourcils: pareils('M5,-2.2Q3.2,-3.8 1.2,-2.7'),
    bouche: ouverte('M-2.8,-1.4Q0,-.7 2.8,-1.4C2.5,.4 1.5,1.2 0,1.2C-1.5,1.2 -2.5,.4 -2.8,-1.4Z', 'M-2.4,-1.1Q0,-.5 2.4,-1.1L2,-.3Q0,.2 -2,-.3Z'),
    rides: 'M4.4,1.5L5.2,1.2M3.5,3.2Q4,4 3.6,5',
  },
  jubile: {
    oeil: { blanc: 'M-1.6,.4Q0,-1.7 1.7,.3Q.1,.7 -1.6,.4Z', paupiere: 'M-1.7,.5Q0,-1.9 1.9,.4', pupille: [0, -0.2, 0.62], cerne: 'M-1.4,1Q.1,1.5 1.6,.9' },
    sourcils: pareils('M5,-2.6Q3.2,-4.2 1.2,-3.1'),
    bouche: ouverte('M-3,-1.4Q0,-.8 3,-1.4C2.9,.8 1.7,1.9 0,1.9C-1.7,1.9 -2.9,.8 -3,-1.4Z', 'M-2.6,-1.1Q0,-.6 2.6,-1.1L2.2,-.3Q0,.1 -2.2,-.3Z', 'M-1.5,1.3Q0,.3 1.5,1.3Q.9,1.7 0,1.7Q-.9,1.7 -1.5,1.3Z'),
    rides: 'M4.4,1.5L5.2,1.2M3.6,3.2Q4.1,4 3.7,5',
  },
  sourit: {
    oeil: { blanc: 'M-1.5,.3Q-.1,-1.3 1.6,.1Q.1,1 -1.5,.3Z', paupiere: 'M-1.6,.3Q-.1,-1.5 1.8,0', pupille: [0, 0, 0.62] },
    sourcils: pareils('M4.9,-1.9Q3.2,-3.2 1.2,-2.2'),
    bouche: levre('M-2,-.6Q0,.9 2,-.6M-2.3,-.9L-1.9,-.5M2.3,-.9L1.9,-.5'),
  },
  serein: {
    oeil: { blanc: 'M-1.5,.2Q0,-1 1.7,-.1Q.2,.9 -1.5,.2Z', paupiere: 'M-1.7,.2Q0,-1.5 1.9,-.3M-1.4,-.7Q0,-1.8 1.6,-1.1', pupille: [0, 0, 0.6] },
    sourcils: pareils('M5,-2.4Q3.4,-3.5 1.2,-2.6'),
    bouche: levre('M-1.6,-.2Q0,.4 1.6,-.3'),
  },
  plaint: {
    oeil: { blanc: 'M-1.5,-.2Q0,-1.2 1.6,.4Q.1,1.4 -1.5,.5Z', paupiere: 'M-1.6,-.3Q0,-1.3 1.8,.5', pupille: [-0.1, 0.1, 0.62], cerne: 'M-1,1.6Q.2,2.2 1.4,1.4' },
    sourcils: pareils('M4.8,-1.2Q3,-1.9 1.2,-3.1'),
    bouche: ouverte('M-2.4,1.3Q-2.2,-1.3 0,-1.4Q2.2,-1.3 2.4,1.3Q0,.7 -2.4,1.3Z', 'M-1.5,-.7Q0,-1.4 1.5,-.7L1.3,-.2Q0,-.7 -1.3,-.2Z'),
    rides: 'M3.2,2.8Q3.7,4 3.2,5.6',
  },
  veille: {
    oeil: { blanc: 'M-1.5,.1Q0,-1.4 1.7,0Q.1,1.2 -1.5,.1Z', paupiere: 'M-1.7,0Q0,-1.6 1.9,0', pupille: [0, 0, 0.6], cerne: 'M-1.1,1.5Q.2,2.2 1.5,1.4' },
    sourcils: pareils('M5,-1.6Q3.2,-2.9 1,-2'),
    bouche: levre('M-1.6,.1Q0,-.2 1.6,.2'),
  },
  ruse: {
    oeil: { blanc: 'M-1.5,0Q0,-1 1.6,-.2Q.2,1.1 -1.5,0Z', paupiere: 'M-1.7,0Q0,-1.2 1.9,-.3', pupille: [0.4, 0, 0.55] },
    sourcils: ['M4.9,-2.8Q3.2,-4.2 1.2,-2.6', 'M4.9,-1.5L1,-1'],
    bouche: levre('M-1.9,.2Q.6,.9 2.2,-.5'),
  },
  gronde: {
    oeil: { blanc: 'M-1.5,.1L1.6,-.5Q1.1,.8 -.2,.8Q-1.1,.7 -1.5,.1Z', paupiere: 'M-1.7,.2L1.9,-.7', pupille: [0, 0.1, 0.5] },
    sourcils: pareils('M5,-2.6L.9,-.8'),
    bouche: p('M-2.6,-.7Q0,-1.5 2.6,-.7L2.3,1.1Q0,.6 -2.3,1.1Z', DENTS, `stroke="${ENCRE}" stroke-width=".55" stroke-linejoin="round"`) + trait('M-2.4,.1Q0,-.5 2.4,.1M-1.3,-.9L-1.2,.8M0,-1V.6M1.3,-.9L1.2,.8', ENCRE, 0.3),
    rides: 'M3.2,2.8Q3.9,3.8 3.6,5.2',
  },
};

/** Où commence et finit chaque élément de `svg` que marque `data-visage`, les plus extérieurs seuls, dans leur ordre. */
function traitsMarques(svg: string): { nom: Trait; de: number; a: number }[] {
  const marques: { nom: Trait; de: number; a: number }[] = [];
  const balises = /<(\/?)[a-z]+([^>]*?)(\/?)>/gi;
  let ouvert: { nom: Trait; de: number; fond: number } | undefined, fond = 0;
  for (let b = balises.exec(svg); b; b = balises.exec(svg)) {
    const [entiere, ferme, attributs, seule] = b, nom = /data-visage="(\w+)"/.exec(attributs!)?.[1] as Trait | undefined;
    if (ferme) {
      fond--;
      if (ouvert?.fond === fond) { marques.push({ nom: ouvert.nom, de: ouvert.de, a: b.index + entiere.length }); ouvert = undefined; }
      continue;
    }
    if (nom && !ouvert) {
      if (seule) marques.push({ nom, de: b.index, a: b.index + entiere.length });
      else ouvert = { nom, de: b.index, fond };
    }
    if (!seule) fond++;
  }
  return marques;
}

const nombre = (v: number) => +v.toFixed(2);
/** Les traits `dessin` portés au point (`x`, `y`), agrandis de `kx` et `ky` : tracés et cercles à coordonnées absolues. */
const portes = (dessin: string, x: number, y: number, kx: number, ky: number) => dessin.replace(/ d="([^"]*)"/g, (_, d: string) =>
  ` d="${d.replace(/([MLQC ])(-?[\d.]+),(-?[\d.]+)/g, (__, c: string, a: string, b: string) => `${c}${nombre(x + kx * +a)},${nombre(y + ky * +b)}`)
    .replace(/([HV])(-?[\d.]+)/g, (__, c: string, v: string) => `${c}${nombre(c === 'H' ? x + kx * +v : y + ky * +v)}`)}"`);

const milieu = (valeurs: readonly number[]) => (Math.min(...valeurs) + Math.max(...valeurs)) / 2;
/** Le milieu et la largeur de la bouche que trace `dessin`. */
const milieuDuTrace = (dessin: string): [number, number, number] => {
  let ici: readonly [number, number] = [0, 0];
  const points = [...dessin.matchAll(/([a-zA-Z])([^a-zA-Z"]*)(?=[a-zA-Z"])/g)].flatMap(([, c, suite]) => {
    const [ox, oy] = c === c!.toLowerCase() ? ici : [0, 0];
    const siens = 'MLQCTS'.includes(c!.toUpperCase()) ? [...suite!.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(([, a, b]) => [ox + Number(a), oy + Number(b)] as const) : [];
    ici = siens[siens.length - 1] ?? ici;
    return siens;
  });
  const xs = points.map(([a]) => a);
  return [milieu(xs), milieu(points.map(([, b]) => b)), Math.max(...xs) - Math.min(...xs)];
};

/** L'écart du nez au centre de l'œil d'un visage humain, auquel se mesurent les autres. */
const ECART_DES_YEUX = 2.5;
/** La largeur de la bouche d'un visage humain. */
const LARGEUR_DE_LA_BOUCHE = 3.8;

/** Le dessin `svg` d'une tête ou d'une barbe à l'humeur `humeur` : une tête sans yeux marqués garde ses traits, une barbe y ouvre sa bouche. */
export function aLHumeur(svg: string, humeur: Humeur): string {
  const marques = traitsMarques(svg), { oeil, sourcils, bouche, rides } = HUMEURS[humeur];
  const du = (...noms: Trait[]) => marques.filter(({ nom }) => noms.includes(nom)).map(({ de, a }) => svg.slice(de, a)).join('');
  const regard = du('oeil', 'pupille'), pupilles = [...regard.matchAll(/<(?:circle|ellipse)[^>]* cx="(-?[\d.]+)" cy="(-?[\d.]+)"/g)].map(([, x, y]) => [Number(x), Number(y)] as const);
  const droite = Math.max(...pupilles.map(([x]) => x)), gauche = Math.min(...pupilles.map(([x]) => x)), yeux = pupilles.length > 1 && gauche < droite;
  const cx = yeux ? (gauche + droite) / 2 : 0, ey = yeux ? milieu(pupilles.map(([, y]) => y)) : 0, k = yeux ? (droite - gauche) / 2 / ECART_DES_YEUX : 1;
  const iris = / fill="(var\(--yeux[^"]*)"/.exec(regard)?.[1] ?? / fill="(#[\da-f]+)"/i.exec(du('pupille') || regard.slice(regard.indexOf('"pupille"')))?.[1] ?? 'var(--yeux, #5c6a72)';
  /** Les lèvres pleines d'un visage de femme : ses sourcils restent fins, ses cils s'allongent, sa peau reste lisse. */
  const femme = / fill="#[6-9a-f][\da-f]{5}"/i.test(du('bouche')) && yeux;
  const encre = femme ? 0.62 : Math.max(0.7, ...[...du('sourcil').matchAll(/ stroke-width="([\d.]+)"/g)].map(([, e]) => Number(e)));
  const [bx, by, large] = milieuDuTrace(du('bouche'));
  /** Une bouche étroite s'ouvre moins qu'une large. */
  const kb = Math.min(k, 0.4 + (0.6 * large) / LARGEUR_DE_LA_BOUCHE);
  const unOeil = (cote: -1 | 1) => {
    const x = cx + cote * ECART_DES_YEUX * k, en = (s: string) => portes(s, x, ey, cote * k, k);
    const [px, py, r] = oeil.pupille ?? [0, 0, 0];
    return `<g data-visage="oeil">${oeil.blanc ? en(p(oeil.blanc, BLANC, '')) : ''}${r ? `<g data-visage="pupille"><circle cx="${nombre(x + k * px)}" cy="${nombre(ey + k * py)}" r="${nombre(k * r)}" fill="${iris}"/><circle cx="${nombre(x + k * px)}" cy="${nombre(ey + k * py)}" r="${nombre(k * r * 0.55)}" fill="${ENCRE}"/></g>` : ''}${
      en(trait(oeil.paupiere, ENCRE, oeil.blanc ? 0.55 : 0.8))}${femme ? en(trait('M1.6,-.4L2.7,-1.1M1.1,-.9L1.9,-1.8', ENCRE, 0.45)) : ''}${oeil.cerne && !femme ? en(trait(oeil.cerne, ENCRE, 0.4, 'opacity=".5"')) : ''}</g>`;
  };
  const neufs: Readonly<Record<Trait, string>> = {
    oeil: yeux ? unOeil(-1) + unOeil(1) : '',
    pupille: '',
    sourcil: yeux ? sourcils.map((d, i) => portes(trait(d, ENCRE, encre, 'data-visage="sourcil"'), cx, ey, (i ? -1 : 1) * k, k)).join('') : '',
    bouche: `<g data-visage="bouche">${portes(bouche.split(LEVRES).join(/(?:fill|stroke)="(#[\da-f]+)"/i.exec(du('bouche'))?.[1] ?? LEVRES), bx, by, kb, kb)}</g>` + (rides && yeux && !femme ? [-1, 1].map((c) => portes(trait(rides, ENCRE, 0.4, 'opacity=".5"'), cx, ey, c * k, k)).join('') : ''),
  };
  /** Les yeux se posent au dernier de leurs traits : rien du dessin ne les recouvre. */
  const dernierOeil = marques.map(({ nom }) => nom).lastIndexOf('oeil'), poses = new Set<Trait>();
  let suite = '', depuis = 0;
  for (const [i, { nom, de, a }] of marques.entries()) {
    const garde = nom !== 'bouche' && !yeux;
    suite += svg.slice(depuis, de) + (garde ? svg.slice(de, a) : poses.has(nom) || (nom === 'oeil' && i !== dernierOeil) ? '' : neufs[nom]);
    if (nom !== 'oeil') poses.add(nom); depuis = a;
  }
  return suite + svg.slice(depuis);
}
