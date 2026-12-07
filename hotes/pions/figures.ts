/**
 * Les pions et leurs bustes, d'après les apparences projetées par l'hôte.
 * Pied en (0, 0), regard vers la droite.
 */
import { svgDeLEmblemePorte, type CombattantProjete } from '../../src/hote/projection';
import { melange } from '../kit/peinture';

type ApparenceDePion = Pick<CombattantProjete, 'portee' | 'forme'>;
type Portee = NonNullable<ApparenceDePion['portee']>['portees'][number];
type Signe = 'masque' | 'cape' | 'tablier' | 'pelisse' | 'insigne' | 'foulard' | 'baudrier' | 'pourpoint' | 'plumet' | 'tatouages';
type Arme = 'epee' | 'hache' | 'baton' | 'arc' | 'arbalete' | 'fronde' | 'lance' | 'hallebarde' | 'fleau' | 'grande-epee' | 'massue' | 'marteau' | 'dague' | 'pistolet' | 'fusil' | 'fouet';
type Coiffe = 'casque' | 'chapeau' | 'capuche' | 'crete' | 'cornes' | 'casque-a-cornes' | 'capotain' | 'pointu'
  | 'beret' | 'feutre' | 'tonsure' | 'bonnet' | 'voile' | 'calotte' | 'lunettes' | 'tiare' | 'feuilles' | 'ramure' | 'tete-de-loup';
type Museau = 'vert' | 'bouc' | 'crane' | 'troll' | 'mort';
type ArmeDessinee = { arme: Arme; forme: string };
type Bouclier = 'rond' | 'grand';

interface Gabarit {
  taille: number;
  carrure: number;
  /** La couleur de l'étoffe principale, et son dégradé (`degradeDe`), dont elle se peint. */
  teinte: string;
  tenue: string;
  ombre: string;
  peau: string;
  yeux?: string;
  accent?: string;
  cheveux?: string;
  barbe: boolean;
  coiffe?: Coiffe;
  arme?: Arme;
  forme?: string;
  prise?: 'une-main' | 'deux-mains';
  secondaire?: ArmeDessinee;
  bouclier?: Bouclier;
  rangees: (ArmeDessinee & { point: string })[];
  armure: Partial<Record<'torse' | 'bras' | 'jambes', PoidsDArmure>>;
  corps?: 'tunique' | 'robe' | 'voute' | 'os' | 'torse-nu' | 'brute';
  bete?: 'loup' | 'rat' | 'autre';
  museau?: Museau;
  chef: number;
  signes: ReadonlySet<Signe>;
  /** Le document SVG de l'emblème du porteur (`svgDeLEmblemePorte`), sur son insigne et son bouclier. */
  embleme?: string;
}

const ARMES: Readonly<Partial<Record<string, Arme>>> = {
  epee: 'epee', rapiere: 'epee', sabre: 'epee', hache: 'hache', dague: 'dague', couteau: 'dague', main_gauche: 'dague',
  epee_batarde: 'grande-epee', zweihander: 'grande-epee', grande_hache: 'hache', marteau_guerre: 'marteau',
  fleau: 'fleau', fleau_armes: 'fleau', lance: 'lance', demi_lance: 'lance', hallebarde: 'hallebarde', baton: 'baton', arc: 'arc', arc_court: 'arc', arc_long: 'arc',
  arbalete: 'arbalete', arbalete_poing: 'arbalete', fronde: 'fronde', masse: 'massue', massue: 'massue', gourdin: 'massue',
  pique_armes: 'lance', arc_elfique: 'arc', hache_lancer: 'hache',
  pistolet: 'pistolet', pistolet_rep: 'pistolet', arquebuse: 'fusil', arquebus_rep: 'fusil', hochland: 'fusil', fouet: 'fouet',
};

const COIFFES: Readonly<Partial<Record<string, Coiffe>>> = {
  casque: 'casque', chapeau: 'chapeau', capuche: 'capuche', capotain: 'capotain', 'chapeau-pointu': 'pointu',
  beret: 'beret', feutre: 'feutre', bonnet: 'bonnet', voile: 'voile', calotte: 'calotte', lunettes: 'lunettes',
  tiare: 'tiare', 'couronne-de-feuilles': 'feuilles', ramure: 'ramure', 'tete-de-loup': 'tete-de-loup',
};

/** Les ids que montre la pièce portée : le sien, puis celui de sa pièce `racine` s'il est une variante (#3446). */
const idsDeLaPiece = ({ cle }: Portee): string[] => (cle.champ !== 'piece' ? [] : cle.racine === undefined ? [cle.id] : [cle.id, cle.racine]);

const MUSEAU_DE_LA_TETE: Readonly<Partial<Record<string, Museau>>> = {
  gobelin: 'vert', orc: 'vert', snotling: 'vert', 'homme-bete': 'bouc', minotaure: 'bouc',
  squelette: 'crane', troll: 'troll', goule: 'mort', zombie: 'mort',
};

const dessinDeLArme = (p: Portee | undefined): ArmeDessinee | undefined => {
  if (p?.cle.champ !== 'apparence') return undefined;
  const forme = p.cle.racine ?? p.cle.id;
  const arme = ARMES[forme];
  return arme ? { arme, forme } : undefined;
};

const AU_DOS = new Set(['dos', 'charge_dos', 'bandouliere']);
const A_LA_CEINTURE = new Set(['ceinture_d', 'ceinture_g', 'ceinture_avant', 'ceinture_avant_d', 'ceinture_arriere', 'cuisse_d', 'cuisse_g']);

type PoidsDArmure = 'armure-legere' | 'armure-moyenne' | 'armure-lourde';

const POIDS_D_ARMURE: Readonly<Partial<Record<string, PoidsDArmure>>> = {
  'cuir-souple': 'armure-legere', 'cuir-bouilli': 'armure-legere', mailles: 'armure-moyenne',
  plate: 'armure-lourde', 'armure-du-chaos': 'armure-lourde',
};

const ARMURE_DU_BRAS = new Set(['epaulieres', 'brassards']);

/** Les pièces de la garde-robe que la figure montre, chacune par son signe : une pièce, ou la variante dont l'apparence
 *  diffère de sa pièce. */
const SIGNES_DES_PIECES: Readonly<Partial<Record<string, Signe>>> = {
  cape: 'cape', 'col-de-fourrure': 'pelisse', tablier: 'tablier', 'masque-de-cuir': 'masque',
  insigne: 'insigne', foulard: 'foulard', baudrier: 'baudrier', pourpoint: 'pourpoint', plumet: 'plumet', tatouages: 'tatouages',
};

/** Les pièces qui couvrent le torse : sans elles ni armure au torse, qui porte la tenue de sa carrière va torse nu. */
const COUVRENT_LE_TORSE = new Set(['chemise', 'pourpoint', 'tablier']);


function armureDuPion(portees: Portee[]): Gabarit['armure'] {
  const armure: Gabarit['armure'] = {};
  for (const p of portees) {
    if (p.cle.champ !== 'piece' || !p.groupeDArmure) continue;
    const poids = POIDS_D_ARMURE[p.groupeDArmure], ids = idsDeLaPiece(p);
    if (ids.includes('plastron')) armure.torse ??= poids;
    if (ids.some((id) => ARMURE_DU_BRAS.has(id))) armure.bras ??= poids;
    if (ids.includes('tassettes')) armure.jambes ??= poids;
  }
  return armure;
}

function gabaritDe({ portee, forme }: ApparenceDePion): Gabarit {
  const portees = portee?.portees ?? [];
  const tete = portees.find(({ cle }) => cle.champ === 'tete')?.cle.id;
  const coiffure = portees.find(({ cle }) => cle.champ === 'coiffure')?.cle.id;
  const pieces = new Set(portees.flatMap(idsDeLaPiece));
  const chapeau = portees.map((p) => {
    const [id, racine] = idsDeLaPiece(p);
    return id === undefined ? undefined : COIFFES[id] ?? (racine !== undefined && !SIGNES_DES_PIECES[id] ? COIFFES[racine] : undefined);
  }).find((coiffe) => coiffe !== undefined);
  const armes = portees.filter(({ cle }) => cle.champ === 'apparence');
  const main = armes.find(({ point }) => point === 'main');
  const secondaire = armes.find(({ point }) => point === 'secondaire');
  const rondache = secondaire?.cle.champ === 'apparence' ? secondaire.cle.racine ?? secondaire.cle.id : undefined;
  const arme = dessinDeLArme(main);
  const armeSecondaire = dessinDeLArme(secondaire);
  const bouclier = rondache === 'grand' || rondache === 'rond' ? rondache : undefined;
  const anatomie = forme?.corps;
  const bete = anatomie?.famille === 'quadrupede' && anatomie.id === 'rat-geant' ? 'rat'
    : anatomie?.famille === 'quadrupede' && (anatomie.id === 'loup' || anatomie.id === 'chien') ? 'loup'
    : anatomie ? 'autre' : undefined;
  const palette = anatomie?.palette ?? portee?.palette;
  const tenue = bete ? palette?.fourrure ?? palette?.corps ?? (bete === 'rat' ? '#7a6a5a' : '#8a7660') : palette?.vet1 ?? '#8a684d';
  const museau = tete ? MUSEAU_DE_LA_TETE[tete] : undefined;
  const chaos = tete === 'guerrier-du-chaos';
  const armure = armureDuPion(portees);
  const signes = new Set([...pieces].flatMap((id) => SIGNES_DES_PIECES[id] ?? []));
  const torseNu = !armure.torse && ![...pieces].some((id) => COUVRENT_LE_TORSE.has(id)) && (museau === 'bouc' || portees.some(({ par }) => par?.type === 'tenue'));
  const embleme = svgDeLEmblemePorte(portee);

  return {
    taille: forme?.echelle ?? 1, carrure: portee?.facteurs.st ?? 1, chef: portee?.facteurs.head ?? 1,
    teinte: tenue, tenue: `url(#${idDuDegrade(tenue)})`, ombre: palette?.vet2 ?? assombrir(tenue), peau: palette?.peau ?? '#d6b596',
    yeux: palette?.yeux, cheveux: coiffure === 'crane-rase' || coiffure === 'calvitie-et-barbe-rase' ? undefined : palette?.cheveux, accent: palette?.accent,
    barbe: portee?.sex === 'M' && (tete === 'nain' || coiffure === 'barbe-courte'),
    coiffe: chaos ? 'casque-a-cornes' : chapeau ? chapeau
      : coiffure === 'crete' || coiffure === 'tonsure' ? coiffure : museau === 'bouc' ? 'cornes' : undefined,
    corps: museau === 'crane' ? 'os' : museau === 'mort' ? 'voute' : museau === 'troll' || tete === 'minotaure' ? 'brute'
      : pieces.has('robe') ? 'robe' : torseNu ? 'torse-nu' : 'tunique',
    arme: arme?.arme, forme: arme?.forme, prise: (arme || armeSecondaire) && (main?.mains === 2 ? 'deux-mains' : 'une-main'),
    secondaire: armeSecondaire, bouclier, armure, bete, museau, signes, ...(embleme ? { embleme } : {}),
    rangees: armes.flatMap((p) => {
      if (!p.point || (!AU_DOS.has(p.point) && !A_LA_CEINTURE.has(p.point))) return [];
      const dessinee = dessinDeLArme(p);
      return dessinee ? [{ ...dessinee, point: p.point }] : [];
    }),
  };
}

const ENCRE = '#15100c';
const C = `stroke="${ENCRE}" stroke-width=".8" stroke-linejoin="round"`;
const p = (d: string, fill: string, extra = C) => `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
const trait = (d: string, couleur: string, epaisseur: number, extra = '') => `<path d="${d}" stroke="${couleur}" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round" fill="none"${extra ? ` ${extra}` : ''}/>`;
const rond = (x: number, y: number, r: number, fill: string, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
const assombrir = (h: string, k = 0.65) => melange(h, '#000000', 1 - k);
/** L'id du dégradé de l'étoffe de couleur `teinte`. */
const idDuDegrade = (teinte: string) => `f-${teinte.slice(1)}`;
/** Le dégradé d'une étoffe, la lumière en haut à gauche : sa couleur, son ombre puis son creux. */
const degradeDe = (teinte: string) => {
  const ombre = assombrir(teinte, 0.55);
  return `<defs><linearGradient id="${idDuDegrade(teinte)}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${teinte}"/><stop offset=".55" stop-color="${ombre}"/><stop offset="1" stop-color="${assombrir(ombre)}"/></linearGradient></defs>`;
};
/** Un trait cerné : d'encre dessous, de `couleur` dessus (os, hampes, cordes). */
const cerne = (d: string, couleur: string, e: number) => trait(d, ENCRE, e + 1.5) + trait(d, couleur, e);

const ACIER = 'url(#f-acier)', BRONZE = '#c9a14a', LAME = '#d9dce2', HAMPE = '#6b4a2a';

/** L'emblème `svg` peint dans le carré de côté `cote` centré en (`x`, `y`). */
const emblemeEn = (svg: string, x: number, y: number, cote: number) =>
  svg.replace(/^<svg\b/, `<svg x="${+(x - cote / 2).toFixed(2)}" y="${+(y - cote / 2).toFixed(2)}" width="${cote}" height="${cote}"`);

const FRONDE = cerne('M13.5,-35C10.6,-28 11.6,-22 15.4,-17.6M13.5,-35C17.4,-28 19.4,-23 18.4,-17.6', '#d8c39a', 0.9)
  + p('M13.4,-18.6Q17,-15.4 20.4,-18.6Q19.6,-12.6 16.8,-12.4Q14,-12.6 13.4,-18.6Z', '#6b4a2a') + rond(16.9, -17.6, 2.5, '#a8a294', C);

/** Le pistolet passé à la ceinture, crosse vers la main. */
const PISTOLET = cerne('M-9.6,-37.4L-3.4,-29.6', '#5a5e66', 2) + p('M-11.6,-41.6C-13.6,-38.6 -11.6,-35.6 -8.6,-36.6L-7.2,-38.6Z', '#6b4a2a') + rond(-9.4,-37.6, 0.9, BRONZE);
/** L'orbe d'un bâton (halo, cœur) : dorée, ou à la couleur de la tenue de qui le porte. */
function arme(g: Gabarit): string {
  const lame = (d: string) => p(d, LAME, 'stroke="#2a2c30" stroke-width=".7" stroke-linejoin="round"');
  switch (g.arme) {
    case 'epee': return g.forme === 'rapiere'
      ? lame('M13.8,-38.4L15.4,-37.8L23.4,-67.6L23.6,-72.6L21.8,-68.4Z') + cerne('M12.4,-31.6L14.2,-37', '#3a2c1a', 1.8) + p('M10.8,-37.4Q14.6,-33.4 18.4,-39.6Q14.4,-40.6 10.8,-37.4Z', BRONZE)
      : g.forme === 'sabre'
        ? lame('M13,-38.6L16.4,-37.6C21,-47 25.4,-57 22.6,-69C20.4,-58 16.6,-48 13,-38.6Z') + cerne('M11,-36.6L18.2,-39.4', BRONZE, 1.6) + cerne('M12.4,-31.6L14.2,-37', '#3a2c1a', 1.8) + trait('M11.4,-36.4Q8.6,-33 11.8,-31.4', BRONZE, 1.1)
        : lame('M13.2,-38.6L16,-37.6L22.8,-63L22.4,-67.4L19.6,-64Z') + cerne('M11,-36.6L18.2,-39.4', BRONZE, 1.6) + cerne('M12.4,-31.6L14.2,-37', '#3a2c1a', 1.8);
    case 'dague': return lame('M13.4,-38.4L15.8,-37.6L19.4,-50L19.2,-53L17,-50.6Z') + cerne('M11.6,-37L17.4,-39', BRONZE, 1.4) + cerne('M12.6,-32.4L14.2,-37', '#3a2c1a', 1.8);
    case 'grande-epee': return (g.forme === 'epee_batarde' ? lame('M13.8,-44.6L17.2,-43.6L22.6,-71L22.2,-76L19.4,-72Z') : lame('M13.6,-44.6L17.4,-43.6L25,-83L24.4,-88L21,-84Z') + lame('M14.4,-50.6L10.6,-53.4L15.4,-54.4ZM18.4,-49.6L22.6,-50.4L19.2,-53.6Z'))
      + cerne('M9.4,-42L21.6,-46.4', BRONZE, 1.9) + cerne('M11.2,-26L15,-43', '#3a2c1a', 2) + rond(11, -25, 1.8, BRONZE, C);
    case 'hache': return cerne(g.forme === 'hache' ? 'M11.6,-25L19.4,-66' : 'M10.6,-20L19.4,-66', HAMPE, 2.4) + lame('M17.6,-67C25,-72.4 34,-67 34.6,-55C29,-58.6 24,-58 19.4,-55.4Z') + trait('M20.6,-64.6C25,-66.6 29.6,-64 31.6,-59.6', '#f4f6f8', 0.8);
    case 'marteau': return cerne('M10.6,-20L19.4,-64', HAMPE, 2.4) + p('M12.4,-70.4L27.6,-66.6L25.6,-57L10.4,-60.8Z', ACIER) + trait('M19.6,-68.6L17.8,-59', BRONZE, 1.6);
    case 'massue': return p('M11.6,-24L15.6,-23L24.6,-55C26,-61 19,-64 16.6,-58.4Z', '#6a4c2e') + trait('M17.4,-56l-3.4,-1.2M21.6,-48.6l3.6,.6M17,-47l-3.4,-.4M22.6,-57l3,-1.6', '#cfc7b0', 1.5);
    case 'lance': return cerne('M9.6,1L19.4,-86', HAMPE, 1.9) + lame('M19.2,-83.4L15.6,-88.4L20.6,-98L23.4,-87.4Z');
    case 'hallebarde': return cerne('M9.6,1L19.4,-86', HAMPE, 1.9) + lame('M19.2,-83.4L16.6,-87.4L20.8,-100L22.6,-87.4Z')
      + lame('M18.2,-72.6L19.8,-85.6C26,-90 33.4,-85 33.6,-74.6C28.6,-77.4 23.6,-76.4 18.2,-72.6Z') + lame('M18.6,-80.4L11,-82.6L18.2,-76.4Z');
    case 'baton': return cerne('M9.6,1L18.6,-80', '#5a4226', 2.2) + trait('M18.6,-80C16,-88 22,-92.6 25.6,-88.4', '#5a4226', 2.2)
      + rond(21, -86.4, 7, (g.accent ?? '#ffb347'), 'opacity=".3"') + rond(21, -86.4, 3.2, (g.accent ?? '#ffd778'), C);
    case 'arc': return `<g transform="translate(0,-35.5) scale(1,${g.forme === 'arc_court' ? 0.74 : (g.forme === 'arc_long' || g.forme === 'arc_elfique') ? 1.24 : 1}) translate(0,35.5)">${cerne('M8,-63Q21.5,-35.5 8,-8', '#7a5230', 2.2) + trait('M8,-63L8,-8', '#e9dcc0', 0.6)}</g>`;
    case 'arbalete': {
      const dessin = cerne('M6,-36L26,-41.6', '#6b4a2a', 3) + cerne('M23,-53Q31.6,-42.6 25,-30.6', '#3a3c42', 1.8) + trait('M23,-53L12,-37.6L25,-30.6', '#e9dcc0', 0.6);
      return g.forme === 'arbalete_poing' ? `<g transform="translate(8,-36.6) scale(.7) translate(-8,36.6)">${dessin}</g>` : dessin;
    }
    case 'fronde': return FRONDE;
    case 'pistolet': return cerne('M13.5,-35Q13.6,-40 18,-41L27,-41', '#6b4a2a', 2.8) + cerne('M18,-41H30', '#737880', 2.3);
    case 'fusil': return cerne('M4,-32L29,-42', HAMPE, 3.8) + cerne('M15,-36L35,-44', '#737880', 2.1);
    case 'fouet': return cerne('M13.5,-35L18,-41', HAMPE, 2.6) + trait('M18,-41C24,-57 43,-57 39,-43C35,-29 24,-32 27,-38', '#8a623e', 1.4);
    case 'fleau': return cerne('M11,-27L17,-52', '#4a3a28', 2.2) + trait('M17,-52Q23,-60 27,-51', '#8a8e96', 1.3, 'stroke-dasharray="1.6 1.3"')
      + p('M27,-51l2.2,-5.4 1.2,3.6 4,-1.4 -2.2,3.6 3,2.4 -4,.6 .2,4.2 -3,-2.8 -3.4,2 1.2,-3.8 -3,-2Z', '#5a5e66');
    default: return '';
  }
}

/** La rondache ou le pavois tenu au bras gauche. */
function bouclier(g: Gabarit): string {
  const x = -13 * g.carrure;
  if (g.bouclier === 'rond') {
    return `<ellipse cx="${x}" cy="-37" rx="10.6" ry="12.6" fill="${g.tenue}" ${C}/><ellipse cx="${x}" cy="-37" rx="7.6" ry="9.4" fill="none" stroke="${g.ombre}" stroke-width="1.1"/>`
      + (g.embleme ? emblemeEn(g.embleme, x, -37, 12) : rond(x, -37, 2.8, '#9a9488', C));
  }
  return `<g transform="translate(${x},0) translate(0,-38) scale(1.3) translate(0,38)">${p('M-9.4,-50Q0,-52.6 9.4,-50V-38C9.4,-30 0,-24.4 0,-24.4C0,-24.4 -9.4,-30 -9.4,-38Z', g.tenue)}${p('M0,-51.4V-24.4C0,-24.4 9.4,-30 9.4,-38V-50Q4.6,-51.2 0,-51.4Z', '#e9dcc0', 'opacity=".85"')}${g.embleme ? emblemeEn(g.embleme, 0, -40, 10) : rond(0, -40, 2, BRONZE, C)}</g>`;
}

function visage(g: Gabarit): string {
  const o = assombrir(g.peau, 0.72);
  let s = p('M-6.2,-2C-6.4,4 -3.6,8.4 0,8.4C3.6,8.4 6.4,4 6.2,-2C6.2,-9.6 -6.2,-9.6 -6.2,-2Z', g.peau);
  if (g.museau === 'mort') return s + p('M-6.2,-2C-6.4,4 -3.6,8.4 0,8.4C-2.6,5 -3.8,0 -3,-8C-5,-7 -6.2,-5 -6.2,-2Z', '#000', 'opacity=".13"') + `<ellipse cx="-2.6" cy="-.4" rx="1.9" ry="2.1" fill="#1a1410"/><ellipse cx="2.8" cy="-.4" rx="1.9" ry="2.1" fill="#1a1410"/>${rond(-2.4, -0.2, 0.6, '#e9e2c0')}${rond(3, -0.2, 0.6, '#e9e2c0')}`
    + p('M-2.6,4.2Q0,3.2 2.8,4.2Q2,7.4 0,7.4Q-2,7.4 -2.6,4.2Z', '#1a1410', '') + trait('M-1.4,4.2v1.2M1.4,4.2v1.2', '#e9e2c0', 0.7);
  s += rond(-3.8, 3.1, 1.5, '#c8553a', 'opacity=".16"') + rond(3.8, 3.1, 1.5, '#c8553a', 'opacity=".16"')
    + rond(-2.6, 0.3, 0.85, g.yeux ?? '#2a1a12') + rond(2.6, 0.3, 0.85, g.yeux ?? '#2a1a12') + trait('M-3.8,-1.8q1.2,-.7 2.4,0M1.4,-1.8q1.2,-.7 2.4,0', assombrir(g.cheveux ?? '#4a2f1b', 0.8), 0.6)
    + trait('M.3,1.5q.9,1.2 -.5,1.6', o, 0.7) + trait('M-1.4,4.9q1.4,.8 2.8,0', '#8a4632', 0.7);

  if (g.signes.has('masque')) s += p('M-6.3,1.8Q0,3.8 6.3,1.8C6.2,5.4 3.6,8.6 0,8.6C-3.6,8.6 -6.2,5.4 -6.3,1.8Z', '#6a1c12');
  if (g.barbe) {
    const b = g.cheveux ?? '#8a3a12';
    s += p('M-6.4,.6C-8.6,10 -5,19 -1.6,23L0,20.4L1.6,23C5,19 8.6,10 6.4,.6C5,4 2.8,4.4 0,3.4C-2.8,4.4 -5,4 -6.4,.6Z', b)
      + trait('M-3,9v9M3,9v9M0,8v10', assombrir(b, 0.6), 0.6) + trait('M-4,3.9Q-1.6,2.6 0,3.6Q1.6,2.6 4,3.9', assombrir(b, 0.6), 0.9) + rond(0.4, 2, 1.7, o, C);
  }
  return s;
}

const MUSEAUX: Record<'vert' | 'bouc' | 'crane' | 'troll', (g: Gabarit) => string> = {
  vert: (g) => p('M-5.5,-1L-17.6,-6.4L-6,3.4ZM5.5,-1L17.6,-6.4L6,3.4Z', g.peau)
    + p('M-7,-3C-7,-9.4 7,-9.4 7,-3L7.6,4C6,9.4 -6,9.4 -7.6,4Z', g.peau) + p('M-6.8,-2.6H6.8L5,.2H-5Z', '#000', 'opacity=".32"')
    + rond(-2.8, -0.6, 1.1, g.yeux ?? '#f2562c') + rond(2.8, -0.6, 1.1, g.yeux ?? '#f2562c') + trait('M-4.8,5H4.8', '#1a1410', 1) + trait('M-.9,2.2v.1M.9,2.2v.1', '#1a1410', 0.9)
    + p('M-4.4,5.2l1,-3.4 1,3.4ZM2.4,5.2l1,-3.4 1,3.4Z', '#efe6c8', 'stroke="#15100c" stroke-width=".4"'),
  bouc: (g) => p('M-5,-3.4l-7.6,2.4 6.4,2.8Z', assombrir(g.peau, 0.8))
    + p('M-6,-5C-6,-10 5,-10 6.5,-5L11.4,4C11.6,7 7.4,8 5,7.4L3.6,13L1,7.2C-4,7 -6.6,1 -6,-5Z', g.peau)
    + rond(3, -2.8, 1.3, g.yeux ?? '#ffcf5a', 'stroke="#15100c" stroke-width=".4"') + trait('M2.6,-2.8h.9', '#15100c', 0.7) + rond(9.6, 4, 0.7, '#15100c') + trait('M5.4,6L10.8,5.6', '#15100c', 0.7)
    + (g.corps === 'brute' ? `<circle cx="10.4" cy="6.6" r="1.8" fill="none" stroke="${BRONZE}" stroke-width=".9"/>` : ''),
  crane: (g) => p('M-6.2,-2C-6.2,-10 6.2,-10 6.2,-2C6.2,2 5,3.6 4,4.4V8.2H-4V4.4C-5,3.6 -6.2,2 -6.2,-2Z', g.peau)
    + '<ellipse cx="-2.6" cy="-.6" rx="1.9" ry="2.2" fill="#15100c"/><ellipse cx="2.6" cy="-.6" rx="1.9" ry="2.2" fill="#15100c"/>'
    + p('M0,1.8l-1,2.2h2Z', '#15100c', '') + trait('M-3.6,5.8H3.6M-2,4.8v3M0,4.8v3M2,4.8v3', '#15100c', 0.5),
  troll: (g) => p('M-6.6,-3L-15,-8L-8,3Z', g.peau)
    + p('M-7.5,-3C-8,-10.4 6,-11 8,-4L9.4,3C9.4,8.4 3,10.4 -2,9.6C-6,9 -8,4 -7.5,-3Z', g.peau) + p('M4.6,-2.6C9.6,-1.6 12,3 9,5.6C7,5.2 5.2,3 4.6,-2.6Z', assombrir(g.peau, 0.78))
    + rond(1.8, -3.6, 1.1, g.yeux ?? '#ffd24a') + rond(-3.2, -3.4, 1.1, g.yeux ?? '#ffd24a') + trait('M-1,6.8H8', '#15100c', 0.9)
    + p('M1,6.8l1,-2.8 1,2.8ZM5,6.8l1,-2.8 1,2.8Z', '#efe6c8', 'stroke="#15100c" stroke-width=".4"') + rond(-4.6, 3, 0.8, assombrir(g.peau, 0.7)) + rond(-2, -7, 0.7, assombrir(g.peau, 0.7)),
};

/** Le plumet planté au cimier, de combien il monte au-dessus de la coiffe : seules les coiffes sans plume en portent. */
const CIMIERS: Readonly<Partial<Record<Coiffe, number>>> = { casque: 0, chapeau: -1 };
function plumet(g: Gabarit): string {
  const dy = g.coiffe ? CIMIERS[g.coiffe] : undefined;
  if (!g.signes.has('plumet') || dy === undefined) return '';
  return `<g transform="translate(0,${dy})">${p('M-4,-8.6C-13,-10 -19.6,-17 -16.4,-26.4C-11,-21 -6,-17 -1.6,-10.4Z', '#ece4cc')}${trait('M-3,-10C-9,-13 -13.6,-18 -15.4,-23.6', '#8a8068', 0.6)}</g>`;
}

const CORNES = 'M-5,-5.4C-13,-8 -17.4,-16 -13.6,-24.6C-12,-17 -8.6,-12.6 -3,-9ZM5,-5.4C13,-8 17.4,-16 13.6,-24.6C12,-17 8.6,-12.6 3,-9Z';
const BORD = 'M-14,-3.2Q0,-8 14,-3.2Q0,-.4 -14,-3.2Z';

function coiffe(g: Gabarit): string {
  const t = g.tenue;
  switch (g.coiffe) {
    case 'casque': return p('M-7,-2.6C-7.4,-12.6 7.4,-12.6 7,-2.6Z', '#9a9ea6') + p('M-10.8,-2Q0,-6.2 10.8,-2L10,-.2Q0,-3.8 -10,-.2Z', '#c6cad0') + trait('M0,-10.2v5', '#5a5e66', 0.9);
    case 'chapeau': return p('M-6.6,-5C-7,-13 7,-13 6.6,-5Q0,-6.8 -6.6,-5Z', '#4a3524') + p(BORD, '#3a2819') + trait('M-6.4,-6.4Q0,-8.2 6.4,-6.4', '#1c130c', 1.3);
    case 'capotain': return p('M-6.2,-5L-4.6,-18Q0,-19.6 4.6,-18L6.2,-5Q0,-6.8 -6.2,-5Z', '#24202a') + p(BORD, '#1b181f') + trait('M-5.9,-7.6Q0,-9.4 5.9,-7.6', '#6a5a3a', 1.7)
      + `<rect x="-1.7" y="-10" width="3.4" height="3" fill="none" stroke="${BRONZE}" stroke-width=".9"/>`;
    case 'pointu': return p('M-6.6,-5C-5,-12 -3,-19 5.6,-25.4C3.6,-18 6,-11 6.6,-5Q0,-6.8 -6.6,-5Z', t) + p('M-12.6,-3.2Q0,-7.8 12.6,-3.2Q0,-.6 -12.6,-3.2Z', t) + trait('M-6.2,-7.2Q0,-9 6.3,-7.2', BRONZE, 1.4);

    case 'beret': return p('M-8,-8C-14,-11 -17.6,-17 -16,-23C-12,-18.6 -9,-15 -5,-10Z', '#ece4cc') + p('M-5.6,-9C-10,-13 -11.6,-19 -9,-24C-7,-19 -5,-15 -2.6,-10.6Z', '#b0352a')
      + p('M-12.6,-4C-13.6,-11.6 10,-14.6 13.2,-5.4Q0,-2.4 -12.6,-4Z', t) + trait('M-8,-8.6l1.4,3.6M-2,-10.6l1,4.2M4.6,-10.6l.4,4.4M9.6,-8.6l-.4,3', '#7c1f14', 1);
    case 'feutre': return p('M-3,-9.6L-14.6,-20L-8.6,-10.6Z', '#b0503a') + p('M-7,-3C-8,-11 1,-13.6 5,-9.4L15.6,-3L3,-2Q-3,-4 -7,-3Z', t);
    case 'capuche': return p('M-8.8,8.6C-12,-5 -6.6,-13 0,-13.4C6.6,-13 12,-5 8.8,8.6C8.2,1 5.8,-5.4 0,-5.6C-5.8,-5.4 -8.2,1 -8.8,8.6Z', t) + p('M-6,-1.4C-5.4,-5.6 5.4,-5.6 6,-1.4C3,-3.6 -3,-3.6 -6,-1.4Z', '#000', 'opacity=".35"');
    case 'crete': return p('M-2.8,-6.4C-4.6,-13 -3.4,-20 -1.6,-25L.2,-19L2.4,-27L3.6,-19.4L6.2,-23C6.6,-15 5.4,-10 3.4,-6.6Z', g.cheveux ?? '#e8701c');
    case 'tonsure': return p('M-6.3,.6C-7.8,-3.4 -6.8,-6.4 -5.2,-7L-5.2,-1ZM6.3,.6C7.8,-3.4 6.8,-6.4 5.2,-7L5.2,-1Z', g.cheveux ?? '#4a2f1b');
    case 'bonnet': return p('M-6.2,-7.6C-10.6,-8.6 -12.6,-4 -10.6,1C-9.4,-1.4 -8,-3 -5.6,-4Z', '#9a5236') + p('M-7,-2.8C-8,-12 6.4,-13 7,-2.8Q0,-5.4 -7,-2.8Z', '#9a5236') + trait('M-6.8,-3.6Q0,-6.2 6.8,-3.6', '#4a2416', 1.5);
    case 'voile': return p('M-10.8,12L-9.4,-6C-8.6,-14 8.6,-14 9.4,-6L10.8,12L6.6,9.4C7,1 5,-5.4 0,-5.4C-5,-5.4 -7,1 -6.6,9.4Z', '#f6f0dc') + p('M-6,5.4Q0,11.4 6,5.4L6.4,9.8Q0,13.4 -6.4,9.8Z', '#f6f0dc')
      + trait('M-6.1,-3.6Q0,-7.4 6.1,-3.6', '#b0352a', 1);
    case 'calotte': return p('M-6.3,.6C-7.8,-3.4 -6.8,-6.4 -5.2,-7L-5.2,-1ZM6.3,.6C7.8,-3.4 6.8,-6.4 5.2,-7L5.2,-1Z', g.cheveux ?? '#4a2f1b') + p('M-6.6,-3.4C-7.2,-12 7.2,-12 6.6,-3.4Q0,-6 -6.6,-3.4Z', t) + rond(0, -10.4, 1, BRONZE, C);
    case 'lunettes': return p('M-6.8,-1.6C-7.8,-12 7.8,-12 6.8,-1.6Q0,-4.6 -6.8,-1.6Z', '#5a3d2a') + trait('M-6.8,-4.6Q0,-7.4 6.8,-4.6', '#24170e', 1.6)
      + `<g fill="#a9d0dc" stroke="${BRONZE}" stroke-width="1"><circle cx="-2.9" cy="-5.6" r="2.3"/><circle cx="2.9" cy="-5.6" r="2.3"/></g>` + trait('M-3.8,-6.4l1,-.8M2,-6.4l1,-.8', '#ffffff', 0.6);
    case 'tiare': return p('M-6.4,-4.6L-5.6,-17C-4.4,-24 4.4,-24 5.6,-17L6.4,-4.6Q0,-6.8 -6.4,-4.6Z', t) + trait('M-6.2,-7.2Q0,-9.2 6.2,-7.2', BRONZE, 1.5) + rond(0, -15, 2.5, BRONZE, C)
      + trait('M0,-19.2v-1.6M0,-10.8v1M-4.2,-15h-1M4.2,-15h1', BRONZE, 0.8);
    case 'feuilles': return p('M-6.5,-.4C-8.4,-11.4 8.4,-11.4 6.5,-.4C5.4,-4.6 2.4,-6.8 -1,-6.2C-4,-5.8 -5.8,-3.8 -6.5,-.4Z', g.cheveux ?? '#4a2f1b')
      + p('M-8,-4.6q-2.6,-4.4 .6,-7q2.6,3.6 -.6,7ZM-4.2,-7.2q-1.4,-5 2.4,-6.6q1.6,4.4 -2.4,6.6ZM.6,-7.6q.4,-5 4.6,-5.4q.4,4.6 -4.6,5.4ZM5.2,-5.6q1.8,-4.4 5.6,-3.2q-1,4 -5.6,3.2Z', '#5fae5a');
    case 'ramure': return p('M-6.5,-.4C-8.4,-11.4 8.4,-11.4 6.5,-.4C5.4,-4.6 2.4,-6.8 -1,-6.2C-4,-5.8 -5.8,-3.8 -6.5,-.4Z', g.cheveux ?? '#4a2f1b')
      + cerne('M-4,-8.6C-6,-13 -10,-15 -11,-22M-7.4,-13.6L-13,-13M-9.8,-17.4L-6.4,-21.4M4,-8.6C6,-13 10,-15 11,-22M7.4,-13.6L13,-13M9.8,-17.4L6.4,-21.4', '#d8cdb4', 1.5) + trait('M-6.4,-5.4Q0,-8 6.4,-5.4', '#7a4a22', 1.6);
    case 'tete-de-loup': return p('M-6.6,-10.4L-9,-17.6L-2.8,-12.6ZM6.6,-10.4L9,-17.6L2.8,-12.6Z', '#8a8478') + p('M-8.8,7C-11.6,-5 -6.6,-13 0,-13.4C6.6,-13 11.6,-5 8.8,7C8.2,0 5.8,-5.2 0,-5.4C-5.8,-5.2 -8.2,0 -8.8,7Z', '#b4ae9e')
      + p('M-3.4,-10.6L0,-6.2L3.4,-10.6Q0,-12.2 -3.4,-10.6Z', '#8a8478') + rond(0, -7, 0.9, ENCRE) + trait('M-5.4,-10.8l1.6,.8M5.4,-10.8l-1.6,.8', ENCRE, 0.8);

    case 'cornes': return p(CORNES, '#d8cdb4', `${C} transform="scale(${g.corps === 'brute' ? '1.25,1' : g.carrure < 1 ? 0.7 : 1})"`);
    case 'casque-a-cornes': return p(CORNES, '#cfc4a8', C) + p('M-7.6,8.8V-3C-7.6,-12.2 7.6,-12.2 7.6,-3V8.8L0,11.6Z', '#2a2430')
      + trait('M-7.4,-4.6Q0,-7 7.4,-4.6M0,-11.4V11', '#8a6a26', 0.9) + trait('M-5,-1.4L-1.4,-.2M5,-1.4L1.4,-.2', '#ff5a3a', 1.3);
    default: return g.cheveux && !g.museau ? p('M-6.5,-.4C-8.4,-11.4 8.4,-11.4 6.5,-.4C5.4,-4.6 2.4,-6.8 -1,-6.2C-4,-5.8 -5.8,-3.8 -6.5,-.4Z', g.cheveux) : '';
  }
}

/** Où se tient la tête d'un corps : l'œil d'une bête, le centre du visage d'un humanoïde. */
const tete = (g: Gabarit): [number, number] => (g.bete === 'rat' ? [22.6, -14] : g.bete === 'loup' ? [35, -44.4] : g.bete === 'autre' ? [0, -24]
  : g.corps === 'voute' ? [5, -56] : g.corps === 'brute' ? [0, -58] : [0, -62]);

const JAMBES = 'M-8.4,-36L-9.6,-9V0H-.4L-1.6,-3.4L-.8,-36ZM.8,-36L1.6,-9V0H12L10.6,-3.4L8.4,-36Z';
const BOTTES = 'M-9.6,-12V0H-.4L-1.6,-3.4L-1.5,-12ZM1.6,-12V0H12L10.6,-3.4L9.5,-12Z';
const HAUT = 'M-10,-55C-12.6,-48 -12,-40 -11,-34Q0,-32 11,-34C12,-40 12.6,-48 10,-55Q0,-58.4 -10,-55Z';
const JUPE = 'M-11,-34.6L-12.8,-20.6Q0,-18 12.8,-20.6L11,-34.6Q0,-32.6 -11,-34.6Z';
const BRAS_G = 'M-9.6,-54.6C-15,-52 -16.4,-43 -15,-35.4L-10.8,-36C-11.4,-42 -10.4,-48 -8,-51Z';
const BRAS_D = 'M9.6,-54.6C15,-52.6 17,-45 15.8,-37L11.6,-37C11.6,-43 10.6,-48.6 8,-51Z';

const CUIR = '#8a5a34', MAILLE = '#9a9fa8';
const EPAULES = 'M-10,-56C-17.6,-57.6 -19.6,-50 -16,-45.6L-8.6,-49ZM10,-56C17.6,-57.6 19.6,-50 16,-45.6L8.6,-49Z';
const COL = 'M-7,-57Q0,-52.4 7,-57L8.6,-53.2Q0,-47.6 -8.6,-53.2Z';

/** La protection portée sur le torse, du cuir à la plate ; le cuir se porte en justaucorps, sur des manches et une jupe
 *  qui gardent l'étoffe de la tenue (`enArmes`, `tassettes`). */
function cuirasse(g: Gabarit): string {
  const mailles = (d: string) => trait(d, '#4a4e56', 1, 'stroke-dasharray="1.1 .9"');
  switch (g.armure.torse) {
    case 'armure-legere': return p(HAUT, CUIR) + p(COL, assombrir(CUIR, 0.75)) + trait('M0,-52V-35', '#3a2414', 0.8) + trait('M-1.8,-49h3.6M-1.8,-45h3.6M-1.8,-41h3.6M-1.8,-37.4h3.6', '#e6d2a6', 0.7);
    case 'armure-moyenne': return p(JUPE, MAILLE) + p(HAUT, MAILLE) + p(COL, MAILLE)
      + mailles('M-10.6,-50.6Q0,-48 10.6,-50.6M-11.6,-46.6Q0,-44 11.6,-46.6M-11.8,-42.6Q0,-40 11.8,-42.6M-11.4,-38.6Q0,-36 11.4,-38.6M-11.8,-30Q0,-27.6 11.8,-30M-12.2,-26Q0,-23.6 12.2,-26M-7.6,-55Q0,-50.6 7.6,-55');
    case 'armure-lourde': return p(HAUT, ACIER) + p(COL, '#c6cad0') + trait('M0,-51V-35M-10.8,-41Q0,-39 10.8,-41', '#3a3e46', 0.8)
      + trait('M-6.6,-51C-7.8,-47 -7.6,-44 -7,-41.6', '#f4f6f8', 1, 'opacity=".7"');
    default: return '';
  }
}

/** Ce que la figure porte sur le torse, par-dessus l'habit et l'armure : son baudrier, son foulard et son insigne. */
function surLeTorse(g: Gabarit): string {
  let s = '';
  if (g.signes.has('baudrier')) s += trait('M-9.6,-54L10,-36.4', '#2e1d10', 3) + trait('M-7,-51.6L7.6,-38.6', BRONZE, 1.7, 'stroke-dasharray="1.3 2.3"');
  if (g.signes.has('foulard')) {
    const f = g.accent ?? '#7c1f14';
    s += p('M-7.4,-57Q0,-51.6 7.4,-57L6.6,-52.6Q0,-48.6 -6.6,-52.6Z', f) + p('M-2.6,-51.6L-5.6,-44.6L-1,-47.4L1.4,-44L2.2,-51.4Z', f);
  }
  if (g.signes.has('insigne')) {
    s += rond(-4.6, -46.8, 3.4, '#efe2bd', C) + (g.embleme ? emblemeEn(g.embleme, -4.6, -46.8, 5.6) : rond(-4.6, -46.8, 1.5, BRONZE, C));
  }
  return s;
}

/** Les tassettes de mailles ou de plates sur la jupe. */
function tassettes(g: Gabarit): string {
  const poids = g.armure.jambes;
  if (!poids || poids === 'armure-legere') return '';
  if (poids === 'armure-lourde') return p(JUPE, '#8a8e96') + trait('M-4.4,-33.4L-5,-20.4M4.4,-33.4L5,-20.4M-12.2,-27Q0,-24.6 12.2,-27', '#3a3e46', 0.8);
  return p(JUPE, poids === 'armure-moyenne' ? MAILLE : CUIR);
}

/** L'armure aux épaules, par-dessus les bras, quand elle les couvre. */
const epaulieres = (g: Gabarit): string => (g.armure.bras === 'armure-lourde' ? p(EPAULES, ACIER)
  : g.armure.bras === 'armure-legere' ? p(EPAULES, assombrir(CUIR, 0.8)) : '');

/** Les armes rangées gardent le point d'accroche projeté. */
function auDos(g: Gabarit): string {
  const rangees = g.rangees.filter(({ point }) => AU_DOS.has(point));
  const tir = [g.arme, ...rangees.map(({ arme }) => arme)];
  return rangees.map(({ arme: dessin, forme }, rang) => {
    if (dessin === 'arc') return cerne('M-19,-71Q7,-52 17,-17', '#7a5230', 2.2);
    if (dessin === 'arbalete') return cerne('M-3,-41L-22,-30', HAMPE, 3) + cerne('M-16.6,-42Q-28.6,-33 -23.6,-20.6', '#3a3c42', 1.8) + trait('M-16.6,-42L-23.6,-20.6', '#e9dcc0', 0.6);
    return `<g transform="translate(${-18 - rang * 4},-4) scale(.8)">${arme({ ...g, arme: dessin, forme })}</g>`;
  }).join('') + (tir.includes('arc') || tir.includes('arbalete')
    ? p('M-13.6,-60L-7,-40L-3,-41.6L-9.6,-61.6Z', '#5a3d2a') + trait('M-12.6,-61l-1.6,-5M-10.6,-61.6l-.6,-5.6', '#e9dcc0', 1.1) : '');
}

function aLaCeinture(g: Gabarit): string {
  return g.rangees.filter(({ point }) => A_LA_CEINTURE.has(point)).map(({ arme: dessin, forme, point }, rang) => {
    if (dessin === 'fronde') return `<g transform="translate(-19.5,1.6)">${FRONDE}</g>`;
    if (dessin === 'pistolet') return PISTOLET;
    const gauche = point === 'ceinture_g' || point === 'cuisse_g';
    return `<g transform="translate(${(gauche ? -1 : 1) * (8 + rang * 4)},-16) scale(.4,-.4)">${arme({ ...g, arme: dessin, forme })}</g>`;
  }).join('');
}

/** Où chaque dessin d'arme se tient, et de combien il penche sur la verticale. */
const POIGNEES: Record<Arme, [number, number, number]> = {
  epee: [13.5, -35, 15], dague: [13.5, -35, 16], fleau: [12.9, -35, 13.5], fronde: [13.5, -35, 0], arc: [14.7, -35.5, 0], arbalete: [8, -36.6, 74],
  massue: [14, -33, 12], pistolet: [13.5, -35, 75], fusil: [14, -36, 68], fouet: [13.5, -35, 20],
  hache: [12.5, -30, 10.8], marteau: [12.6, -30.4, 11.3], 'grande-epee': [12.15, -30.25, 12.6], lance: [13.9, -37, 6.4], hallebarde: [13.9, -37, 6.4], baton: [13.85, -37, 6.3],
};
const HASTES: ReadonlySet<Arme> = new Set(['lance', 'hallebarde', 'baton']);

/** Les bras d'un héros et ce qu'ils tiennent : `[le bras gauche, l'arme et le bras droit]`. La garde dans le poing,
 *  la lame vers le haut ; l'arme à deux mains tenue des deux, la main gauche en travers du corps. */
function enArmes(g: Gabarit): [string, string] {
  const dx = 10.5 * (g.carrure - 1), bras = g.armure.bras;
  const manche = bras && bras !== 'armure-legere' ? { 'armure-moyenne': MAILLE, 'armure-lourde': '#b4b8c0' }[bras] : g.corps === 'torse-nu' ? g.peau : g.tenue;
  const membre = (cote: 1 | -1, coude: [number, number], poing: [number, number]) => {
    const d = `M${cote * (10.5 + dx)},-52.5L${coude}L${poing}`;
    return trait(d, ENCRE, 6) + trait(d, manche, 4.4) + rond(poing[0], poing[1], 2.5, g.peau, C);
  };
  const poser = (a: Arme, [x, y]: [number, number], pente: number, forme = g.forme) => {
    const [ax, ay, a0] = POIGNEES[a]!;
    return `<g transform="translate(${(x - ax).toFixed(1)},${(y - ay).toFixed(1)}) rotate(${(pente - a0).toFixed(1)},${ax},${ay})">${arme({ ...g, arme: a, forme })}</g>`;
  };
  const auRepos = (cote: 1 | -1) => membre(cote, [cote * (14.6 + dx), -44.5], [cote * (14 + dx), -36]);
  const leve: [number, number] = [19 + dx, -50], coude: [number, number] = [15.6 + dx, -43];
  const bas: [number, number] = [17.6 + dx, -39.6];
  const gauche = g.secondaire ? `<g transform="scale(-1,1)">${poser(g.secondaire.arme, bas, 38, g.secondaire.forme)}${membre(1, [16.4 + dx, -45.6], bas)}</g>` : auRepos(-1);
  const a = g.arme;
  if (!a) return [gauche, auRepos(1)];
  if (a === 'arc' && g.prise === 'une-main') { const poing: [number, number] = [21 + dx, -43]; return [gauche, poser(a, poing, 0) + membre(1, [16 + dx, -46.4], poing)]; }
  if (g.prise === 'une-main') return [gauche, poser(a, leve, a === 'fronde' ? 0 : 10) + membre(1, coude, leve)];
  const pente = HASTES.has(a) || a === 'arbalete' || a === 'fusil' || a === 'arc' ? POIGNEES[a]![2] : 24, r = (pente * Math.PI) / 180;
  const pied: [number, number] = [(HASTES.has(a) ? 14.5 : 8) + dx, -37], haut: [number, number] = [pied[0] + 11 * Math.sin(r), pied[1] - 11 * Math.cos(r)];
  return ['', poser(a, pied, pente) + membre(1, [17.4 + dx, -43.4], haut) + membre(-1, [-8 - dx, -41], pied)];
}

/** Le corps debout : `[derrière la tenue, la tenue, par-dessus la main armée]`. */
function debout(g: Gabarit): [string, string, string] {
  const t = g.tenue, a = (s: Signe) => g.signes.has(s), nu = g.corps === 'torse-nu';
  const chair = nu ? g.peau : t, sombre = g.ombre, greves = g.armure.jambes === 'armure-lourde';
  let dos = '';
  if (a('cape')) dos += p('M-10.6,-55C-18.6,-42 -19,-20 -16.4,-5Q0,-9.6 16.4,-5C19,-20 18.6,-42 10.6,-55Z', assombrir(sombre, 0.85));
  dos += auDos(g);
  let s = p(JAMBES, greves ? '#7a7e86' : g.museau === 'bouc' ? assombrir(g.peau, 0.8) : '#3d2e24') + p(BOTTES, greves ? '#5a5e66' : '#1e1510');
  if (!g.prise) s += p(BRAS_G, chair) + rond(-12.9, -33.6, 2.3, g.peau, C);
  s += p(JUPE, t) + p(HAUT, chair);
  if (nu) s += trait('M-7,-46.4Q-3.4,-44 0,-46.4Q3.4,-44 7,-46.4M0,-46V-37', assombrir(g.peau, 0.7), 0.7);
  if (a('tatouages')) s += trait('M-6.6,-51q3.4,2.6 .4,6M6,-51q-3.4,2 -1,5.6M-4,-40q2,-2 4,0', '#35568a', 1);
  if (a('pourpoint') && !g.armure.torse) s += trait('M0,-55V-35', assombrir(sombre, 0.8), 0.9) + trait('M0,-51v.1M0,-46.6v.1M0,-42.2v.1M0,-37.8v.1', BRONZE, 1.5);

  s += cuirasse(g) + tassettes(g);
  if (a('pourpoint')) s += p('M-9,-56C-17,-57 -19,-48 -15.6,-43L-8.6,-47ZM9,-56C17,-57 19,-48 15.6,-43L8.6,-47Z', t) + trait('M-14.6,-53l2,6M-11.6,-54.4l1.4,5.6M14.6,-53l-2,6M11.6,-54.4l-1.4,5.6', sombre, 1);

  if (a('tablier')) s += p('M-5.4,-52H5.4L7.8,-23.4Q0,-21.4 -7.8,-23.4Z', '#ece4cc') + trait('M-5.4,-52L-8,-56M5.4,-52L8,-56', '#ece4cc', 1.2) + rond(-1.6, -41, 1.5, '#8a2a1c') + rond(2.6, -29.6, 1.9, '#8a2a1c') + rond(1.4, -46.6, 0.8, '#8a2a1c');

  if (a('pelisse')) s += p('M-11,-56C-19.6,-57.6 -21,-48 -16.4,-43.4L-12.4,-47L-9,-43.6L-5,-48L0,-44.6L5,-48L9,-43.6L12.4,-47L16.4,-43.4C21,-48 19.6,-57.6 11,-56Q0,-51.6 -11,-56Z', '#b4ae9e');

  s += trait('M-11.1,-34.4Q0,-32.4 11.1,-34.4', '#24170e', 2.4) + `<rect x="-1.6" y="-35.2" width="3.2" height="3.2" fill="${BRONZE}" stroke="${ENCRE}" stroke-width=".5"/>`;
  return [dos, s + surLeTorse(g) + aLaCeinture(g), g.prise ? '' : p(BRAS_D, chair) + rond(13.6, -35, 2.4, g.peau, C)];
}

function enRobe(g: Gabarit): [string, string, string] {
  const t = g.tenue;
  const s = (g.prise ? '' : p('M-9.6,-54.6C-16,-52 -18.4,-42 -17.4,-33L-10.6,-34.6C-11,-42 -10.4,-48 -8,-51Z', t) + rond(-14, -32, 2.3, g.peau, C))
    + p('M-10,-55C-13,-45 -13.4,-24 -15.6,-2.4Q0,2.8 15.6,-2.4C13.4,-24 13,-45 10,-55Q0,-58.4 -10,-55Z', t)
    + trait('M-5,-30L-6.8,-2M5,-30L6.8,-2M-1,-30L-1.4,0', '#000', 0.8, 'opacity=".22"') + trait('M-15,-6Q0,-.6 15,-6', g.accent ?? BRONZE, 1.3, 'opacity=".8"')
    + cuirasse(g) + tassettes(g) + trait('M-11.7,-35.4Q0,-33 11.7,-35.4M3.4,-33.8L4.8,-24', '#8a6a3a', 1.6) + surLeTorse(g);

  return [auDos(g), s + aLaCeinture(g), g.prise ? '' : p('M9.6,-54.6C16,-52.6 19,-44 17.8,-35L11.2,-37C11.6,-43 10.6,-48.6 8,-51Z', t) + rond(13.6, -35, 2.4, g.peau, C)];
}

function squelette(g: Gabarit): [string, string, string] {
  const o = (d: string, e: number) => cerne(d, g.peau, e);
  return [auDos(g), o('M-4,-32L-5,-16L-4.4,-2M4,-32L5,-16L5.4,-2M-4.4,-1h4.6M5.4,-1h4.6', 2.2) + (g.prise ? '' : o('M-9,-54L-12.6,-44L-12.8,-34', 2))
    + p('M-7,-35L-9,-24L-5,-27L-3,-21L0,-27L3,-22L5,-27L9,-24L7,-35Z', g.tenue) + o('M0,-55V-35', 2.2)
    + o('M-7,-51Q0,-53.8 7,-51M-7.6,-47Q0,-49.8 7.6,-47M-7,-43Q0,-45.8 7,-43M-5.6,-39Q0,-41.6 5.6,-39', 1.5) + o('M-9,-54.4H9', 2.2) + aLaCeinture(g), g.prise ? '' : o('M9,-54L12.8,-45L13.6,-35', 2)];
}

function voute(g: Gabarit): [string, string, string] {
  const t = g.tenue;
  const s = p('M-9,-26L-11,-3V0H-1.6L-2.6,-3L-2,-24ZM2,-24L3,-3V0H12.4L11,-3L10,-26Z', '#3a3228')
    + p('M-11,-27C-15.6,-37 -12,-49 -3,-53C5,-56 13,-51 14.6,-43C15.8,-35 13,-29 11.4,-25L9,-19L6,-24L3,-18L0,-24L-3,-18.6L-6,-24.6L-9,-20Z', t)
    + trait('M-4,-44l5,3M1,-36l4,2', '#000', 0.8, 'opacity=".3"');
  return [auDos(g), s + aLaCeinture(g), g.prise ? '' : p('M10,-48C18,-46 23.6,-40 24.6,-33L20.6,-31.4C19,-37 15,-40.6 9,-42Z', g.peau) + trait('M24.6,-33l3.6,.8M24,-31.4l3.2,2.8M22.4,-30.8l1.6,3.6', ENCRE, 1)];
}

function brute(g: Gabarit): [string, string, string] {
  const o = assombrir(g.peau, 0.72), t = g.tenue;
  const s = p('M-11.6,-30L-13,-3V0H-1.4L-2.6,-3L-1.6,-28ZM1.6,-28L2.4,-3V0H14L12.6,-3L11.6,-30Z', o)
    + (g.prise ? '' : p('M-17,-53C-24,-49 -25.6,-38 -22.6,-28L-16.4,-29.4C-18.4,-37 -16.6,-44 -13,-48.6Z', g.peau) + rond(-19.6, -26.4, 3.5, g.peau, C))
    + p('M-12.6,-34L-14,-19.6L-9,-22L-5,-17L0,-21.6L5,-17L9,-22L14,-19.6L12.6,-34Z', t)
    + p('M-17,-53C-21,-45 -17,-37 -12.6,-32Q0,-29 12.6,-32C17,-37 21,-45 17,-53C10,-59.6 -10,-59.6 -17,-53Z', g.peau)
    + trait('M-10,-45Q-5,-42 0,-45Q5,-42 10,-45M0,-44.6V-33', o, 0.8) + trait('M-13,-56L10,-32.6', '#3a2a1c', 2.6)
    + (g.museau === 'vert' ? p('M9,-56.6C16,-61 23.6,-57 22,-48.6L13.4,-50.6Z', '#4a4640') + trait('M16,-58.6l1.6,-4.4M20.6,-55l4,-2.4', '#9a9488', 1.3) : '')
    + trait('M-12.7,-33Q0,-30 12.7,-33', '#24170e', 2.6);
  return [auDos(g), s + aLaCeinture(g), g.prise ? '' : p('M17,-53C24,-49 25.6,-38 22.6,-28L16.4,-29.4C18.4,-37 16.6,-44 13,-48.6Z', g.peau) + rond(19.6, -26.6, 3.6, g.peau, C)];
}

const CORPS: Record<NonNullable<Gabarit['corps']>, (g: Gabarit) => [string, string, string]> = { tunique: debout, 'torse-nu': debout, robe: enRobe, os: squelette, voute, brute };

function humanoide(g: Gabarit): string {
  const corps = g.corps ?? 'tunique', [hx, hy] = tete(g), c = g.carrure;
  const [dos, tenue, main] = CORPS[corps](g);
  const figure = `<g transform="translate(${hx},${hy}) scale(${g.chef ?? 1})">${g.museau && g.museau !== 'mort' ? MUSEAUX[g.museau](g) : visage(g)}${coiffe(g)}${plumet(g)}</g>`;
  const large = (s: string) => (c === 1 ? s : `<g transform="scale(${c},1)">${s}</g>`);
  if (g.prise) {
    const [gauche, armes] = enArmes(g);
    return large(dos) + large(tenue) + figure + gauche + (g.bouclier ? bouclier(g) : '') + armes + large(epaulieres(g));
  }
  return large(dos) + large(tenue) + figure + (g.bouclier ? bouclier(g) : '') + large(main) + large(epaulieres(g));
}

function bete(g: Gabarit): string {
  const t = g.tenue, sombre = assombrir(g.ombre, 0.8);
  if (g.bete === 'autre') return p('M0,-42L16,-25L12,-8L0,0L-12,-8L-16,-25Z', g.tenue) + rond(...tete(g), 4, g.accent ?? BRONZE, C);
  if (g.bete === 'rat') {
    return trait('M-22,-8C-34,-6 -41,-14 -37,-22C-35,-26 -30,-25 -31.6,-21.6', '#b07a6a', 2.2)
      + p('M-24,-6C-27,-17 -17,-25.6 -3,-25.6C8,-25.6 15,-21 19,-17C24,-16 29.6,-13.6 32.6,-10L30,-7.2L24,-6C20,-2 14,0 6,0H-14C-20,0 -23,-2 -24,-6Z', t)
      + trait('M-12,0h7M7,0h8', '#b07a6a', 1.8) + p('M9.6,-21C8.6,-28.6 16.4,-29.6 17.4,-23Z', '#b07a6a') + trait('M-14,-24l2.6,-3.4 2,3 3,-3.6 1.6,3.4', sombre, 1.1)
      + rond(...tete(g), 1.5, g.yeux ?? '#ff5a3a', 'stroke="#15100c" stroke-width=".4"') + p('M29,-7.6l.7,3 1.5,-2.8Z', '#efe6c8', 'stroke="#15100c" stroke-width=".4"') + trait('M28,-11l6,-2M28.6,-10l6.4,1', '#15100c', 0.4);
  }
  return p('M-28,-18C-39,-17 -47,-22 -45,-32C-40,-27 -35,-26 -29,-25Z', t)
    + p('M-20,-17L-17,-8L-18.4,0H-12L-11.4,-8L-9,-16ZM2,-17L3.4,-7L2,0H8.4L8,-8L9,-16Z', sombre)
    + p('M-31,-22C-30,-31 -16,-35.4 -2,-34.4C8,-34 14,-36.4 19,-41C21,-47 25,-50 28.6,-49.6L30.4,-56.6L34.4,-49C38,-48 42,-44.6 45,-40.4L43.6,-37.6L36.4,-36.4L41.6,-33L40,-30.6C34,-30.6 29,-31 25.6,-33C23,-26 19,-20 12,-17C2,-14 -18,-14 -26,-16C-29,-17 -31,-19 -31,-22Z', t)
    + p('M-27,-19C-30.6,-12 -27.6,-7 -25,-3L-27.4,0H-20L-19.4,-4C-19,-9 -16,-13 -15,-18ZM8,-19L9.8,-7L8.4,0H15.4L15,-7L17,-19Z', t)
    + trait('M-6,-34.4l3,-4 2,3.6 3,-4.6 2,4 3.6,-4.6 1.4,4.8', sombre, 1.3)
    + p('M36.6,-36.2l1.2,2.6 1.2,-2.2 1.4,2.2 .8,-2.4Z', '#efe6c8', 'stroke="#15100c" stroke-width=".3"') + rond(44.4, -40, 1.1, '#15100c')
    + rond(...tete(g), 1.4, g.yeux ?? '#ffcf5a', 'stroke="#15100c" stroke-width=".4"');
}

const dessin = (g: Gabarit) => (g.bete ? bete(g) : humanoide(g));

/** La figurine sur son socle : un `<svg>` dont le pied est au bas, tournée vers la droite (héros) ou la gauche. */
export function figurine(apparence: ApparenceDePion, camp: 'heros' | 'ennemi'): string {
  const g = gabaritDe(apparence);
  const anneau = camp === 'ennemi' ? '#d2553a' : '#e9dcc0';
  return `<svg class="figurine" viewBox="-50 -130 100 150" aria-hidden="true">${degradeDe(g.teinte)}
    <ellipse class="halo" cx="0" cy="0" rx="42" ry="20"/>
    <ellipse cx="7" cy="7" rx="29" ry="12" fill="#000" opacity=".5"/>
    <path d="M-24,0v5a24,11 0 0 0 48,0v-5z" fill="#0b0807"/>
    <ellipse class="socle" cx="0" cy="0" rx="24" ry="11" fill="#2a211b" stroke="${anneau}" stroke-width="2"/>
    <ellipse cx="0" cy="0" rx="17.5" ry="7.8" fill="none" stroke="#000" stroke-opacity=".3"/>
    <g class="corps"><g transform="${camp === 'ennemi' ? 'scale(-1,1) ' : ''}scale(${g.taille})">${dessin(g)}</g></g>
  </svg>`;
}

/** La tête de la figurine de `apparence` dans le repère de son pied, tournée vers la droite (héros) ou la gauche, à
 *  l'échelle de sa figure (`figurine`). */
export function teteDeLaFigurine(apparence: ApparenceDePion, camp: 'heros' | 'ennemi'): [number, number] {
  const g = gabaritDe(apparence);
  const [hx, hy] = tete(g);
  return [(camp === 'ennemi' ? -hx : hx) * g.taille, hy * g.taille];
}

const HAUTES: ReadonlySet<Gabarit['coiffe']> = new Set(['pointu', 'capotain', 'crete', 'beret', 'cornes', 'casque-a-cornes', 'feutre', 'tiare', 'ramure', 'tete-de-loup', 'bonnet']);

/** Le buste d'une figurine : la même figure, cadrée sur sa tête et sa coiffe, pour les portraits. */
export function buste(apparence: ApparenceDePion, camp: 'heros' | 'ennemi'): string {
  const g = gabaritDe(apparence);
  const t = g.taille, sens = camp === 'ennemi' ? -1 : 1, k = g.chef ?? 1, haute = HAUTES.has(g.coiffe);
  const [hx, hy] = tete(g);
  const [cx, haut, r] = g.bete === 'rat' ? [19, -31, 14] : g.bete === 'loup' ? [31, -62, 17] : g.bete === 'autre' ? [0, -45, 22] : [hx, hy - (haute ? 27 : 15) * k, (haute ? 22 : 19) * k];
  return `<svg class="buste-fig" viewBox="${(cx * sens - r) * t} ${haut * t} ${2 * r * t} ${2.3 * r * t}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${degradeDe(g.teinte)}<g transform="${camp === 'ennemi' ? 'scale(-1,1) ' : ''}scale(${t})">${dessin(g)}</g></svg>`;
}

export const DEGRADES_DES_FIGURINES = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
  + '<linearGradient id="f-acier" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c0c4cc"/><stop offset=".55" stop-color="#4a4e56"/><stop offset="1" stop-color="#303338"/></linearGradient>'
  + '</defs></svg>';
