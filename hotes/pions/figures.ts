/**
 * Les pions et leurs bustes, d'après les apparences projetées par l'hôte.
 * Pied en (0, 0), regard vers la droite.
 */
import {
  dessinDuCorpsPorte,
  piecesDessineesPortees,
  svgDeLEmblemePorte,
  teteDessineePortee,
  type CombattantProjete,
  type TeteDessinee,
  type VueDuVehicule,
} from '../../src/hote/projection';
import { cadreDuDessin } from './plateau';
import { SLOTS, type Slot } from '../../src/lib/palette';
import { melange } from '../kit/peinture';

/** L'apparence d'un pion : ce qu'il porte et sa forme, et le dessin du véhicule entier qu'il est, s'il en est un
 *  (`CombattantProjete.vue`) : il remplace sa figure. */
type ApparenceDePion = Pick<CombattantProjete, 'portee' | 'forme'> & Partial<Pick<CombattantProjete, 'vue'>>;
type Portee = NonNullable<ApparenceDePion['portee']>['portees'][number];
type Palette = NonNullable<NonNullable<ApparenceDePion['portee']>['palette']>;
type DessinDuCorps = NonNullable<ReturnType<typeof dessinDuCorpsPorte>>;
type DessinDeLaPiece = ReturnType<typeof piecesDessineesPortees>[number];
type Arme = 'epee' | 'hache' | 'baton' | 'arc' | 'arbalete' | 'fronde' | 'lance' | 'hallebarde' | 'fleau' | 'grande-epee' | 'massue' | 'marteau' | 'dague' | 'pistolet' | 'fusil' | 'fouet';
type ArmeDessinee = { arme: Arme; forme: string };
type Bouclier = 'rond' | 'grand';

interface Gabarit {
  /** L'échelle de la figure entière : l'échelle d'art de son espèce, puis la stature (`sl`) de son gabarit. */
  taille: number;
  /** L'épaisseur (`st`) et l'allongement des jambes (`legs`) et des bras (`arms`) de son gabarit ; l'épaisseur et les
   *  jambes à 1 sous un corps de race, dont le dessin porte les proportions. */
  carrure: number;
  jambes: number;
  bras: number;
  /** La couleur de l'étoffe principale, et son dégradé (`degradeDe`), dont elle se peint. */
  teinte: string;
  tenue: string;
  ombre: string;
  peau: string;
  accent?: string;
  /** La couleur des bras et des mains : celle des manches et des mains de la pièce de plus haut rang qui la déclare,
   *  sinon celle du corps de sa race, sinon la peau, et pour les bras l'étoffe principale sous un torse couvert ; les bras
   *  sous une armure de mailles ou de plates (`MANCHES_D_ARMURE`) prennent sa couleur. */
  manches: string;
  mains: string;
  /** Les mains sont griffues : celles du corps de sa race (`griffes`). */
  griffes: boolean;
  arme?: Arme;
  forme?: string;
  prise?: 'une-main' | 'deux-mains';
  secondaire?: ArmeDessinee;
  bouclier?: Bouclier;
  rangees: (ArmeDessinee & { point: string })[];
  armure: Partial<Record<'torse' | 'bras' | 'jambes', PoidsDArmure>>;
  corps: TeteDessinee['allure'];
  /** La tête portée, dessinée, et ses coiffures (`teteDessineePortee`). */
  tete?: TeteDessinee;
  /** Le dessin du corps de la garde-robe d'une créature sans base humanoïde (`dessinDuCorpsPorte`). */
  creature?: DessinDuCorps;
  /** Les couleurs de la palette, posées en variables CSS sur la figure (`variablesDeLaPalette`). */
  palette?: Palette;
  chef: number;
  /** Les pièces portées, dessinées (`piecesDessineesPortees`), de dessous à dessus (`rang`). */
  pieces: DessinDeLaPiece[];
  /** Le document SVG de l'emblème du porteur (`svgDeLEmblemePorte`), au point `embleme` d'une pièce et sur son bouclier. */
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

/** Les ids que montre la pièce portée : le sien, puis celui de sa pièce `racine` s'il est une variante (#3446). */
const idsDeLaPiece = ({ cle }: Portee): string[] => (cle.champ !== 'piece' ? [] : cle.racine === undefined ? [cle.id] : [cle.id, cle.racine]);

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
  const tete = teteDessineePortee(portee);
  const pieces = piecesDessineesPortees(portee).sort((a, b) => a.rang - b.rang);
  const armes = portees.filter(({ cle }) => cle.champ === 'apparence');
  const main = armes.find(({ point }) => point === 'main');
  const secondaire = armes.find(({ point }) => point === 'secondaire');
  const rondache = secondaire?.cle.champ === 'apparence' ? secondaire.cle.racine ?? secondaire.cle.id : undefined;
  const arme = dessinDeLArme(main);
  const armeSecondaire = dessinDeLArme(secondaire);
  const bouclier = rondache === 'grand' || rondache === 'rond' ? rondache : undefined;
  const creature = dessinDuCorpsPorte(forme);
  const palette = forme?.corps?.palette ?? portee?.palette;
  const tenue = palette?.vet1 ?? '#8a684d';
  const peau = palette?.peau ?? '#d6b596';
  const armure = armureDuPion(portees);
  const torseNu = !armure.torse && !pieces.some(({ couvreLeTorse }) => couvreLeTorse);
  const embleme = svgDeLEmblemePorte(portee);
  /** La couleur de l'emplacement de palette `slot`, l'étoffe principale sans elle. */
  const couleur = (slot: Slot) => (slot === 'peau' ? peau : palette?.[slot] ?? tenue);
  const declaree = (champ: 'manches' | 'mains') => [...pieces].reverse().find((d) => d[champ] !== undefined)?.[champ];
  const corpsDeRace = tete?.corps;
  const [manches, mains] = [declaree('manches'), declaree('mains') ?? corpsDeRace?.mains];
  const facteurs = portee?.facteurs;

  return {
    taille: (forme?.echelle ?? 1) * (facteurs?.sl ?? 1), carrure: corpsDeRace ? 1 : facteurs?.st ?? 1, jambes: corpsDeRace ? 1 : facteurs?.legs ?? 1, bras: facteurs?.arms ?? 1, chef: facteurs?.head ?? 1,
    teinte: tenue, tenue: `url(#${idDuDegrade(tenue)})`, ombre: palette?.vet2 ?? assombrir(tenue), peau, accent: palette?.accent,
    manches: (armure.bras && MANCHES_D_ARMURE[armure.bras]) ?? (manches ? couleur(manches) : torseNu ? couleur(corpsDeRace?.manches ?? 'peau') : tenue), mains: mains ? couleur(mains) : peau,
    griffes: corpsDeRace?.griffes ?? false,
    corps: tete?.allure ?? 'debout',
    arme: arme?.arme, forme: arme?.forme, prise: (arme || armeSecondaire) && (main?.mains === 2 ? 'deux-mains' : 'une-main'),
    secondaire: armeSecondaire, bouclier, armure, pieces, ...(tete ? { tete } : {}), ...(embleme ? { embleme } : {}), ...(creature ? { creature } : {}), ...(palette ? { palette } : {}),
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

/** Les griffes d'une main de `g` de centre (`x`, `y`) et de rayon `r`, s'il en porte (`griffes`). */
const griffes = (g: Gabarit, x: number, y: number, r: number) => {
  const [n, a, b] = [(v: number) => +v.toFixed(2), r * 0.6, r * 1.1];
  return g.griffes ? trait(`M${n(x - a)},${n(y + a)}l${n(r * 0.2)},${n(b)}M${n(x)},${n(y + r * 0.9)}l${n(r * 0.4)},${n(b)}M${n(x + a)},${n(y + a)}l${n(a)},${n(r * 0.9)}`, ENCRE, 1) : '';
};

const ACIER = 'url(#f-acier)', BRONZE = '#c9a14a', LAME = '#d9dce2', HAMPE = '#6b4a2a';

/** Le cadre de la figurine (son `viewBox`), le pied à l'origine : son bord gauche, son haut, sa largeur et sa hauteur. */
const CADRE = { x: -50, y: -130, largeur: 100, hauteur: 150 };

/** Le document `svg` imbriqué dans la boîte de coin (`x`, `y`), de `largeur` × `hauteur`, rogné à cette boîte. */
const imbrique = (svg: string, x: number, y: number, largeur: number, hauteur: number) =>
  svg.replace(/^<svg\b/, `<svg x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${largeur}" height="${hauteur}"`);

/** L'emblème `svg` peint dans le carré de côté `cote` centré en (`x`, `y`). */
const emblemeEn = (svg: string, x: number, y: number, cote: number) => imbrique(svg, x - cote / 2, y - cote / 2, cote, cote);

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

/** La tête dessinée de `g` et ses coiffures, chacune imbriquée dans son repère ; les cheveux de la tête sans couleur
 *  sous une coiffure qui les rase. */
function teteDessinee({ tete }: Gabarit): [string, string] {
  if (!tete) return ['', ''];
  const dessin = imbrique(tete.svg, -20, -30, 40, 40);
  return [
    tete.coiffures.some(({ rase }) => rase) ? `<g style="--cheveux:initial;--cheveux-ombre:initial">${dessin}</g>` : dessin,
    tete.coiffures.flatMap(({ svg }) => (svg ? [imbrique(svg, -20, -30, 40, 60)] : [])).join(''),
  ];
}

/** Le cadre où s'imbrique le dessin de chaque partie du corps : celui de la coiffure pour la tête, celui de la figurine
 *  pour les autres. */
const CADRES_DES_PARTIES = { tete: { x: -20, y: -30, largeur: 40, hauteur: 60 }, torse: CADRE, dos: CADRE, jambes: CADRE } as const;
type Partie = keyof typeof CADRES_DES_PARTIES;

/** La partie du tronc dont chaque partie du corps prend la pose (`pose`) ; la tête n'en prend aucune. */
const TRONC_DE_LA_PARTIE = { tete: undefined, dos: 'torse', torse: 'torse', jambes: 'jambes' } as const satisfies Record<Partie, keyof Flancs | undefined>;

/** La coupe de `piece` sur le corps de `g`, partie par partie : sa coupe de l'allure de `g` pour une partie qu'elle
 *  dessine, sinon sa coupe debout, chacune avec la pose qui la porte sur ce corps (`pose`), la tête sans pose ; ses
 *  points et la taille de l'emblème, ceux de la coupe de l'allure de `g` qui en porte, sinon ceux de sa coupe debout,
 *  chaque point posé comme la première partie que dessine sa coupe. MyEdO/game#6485 */
function coupeSurLeCorps(g: Gabarit, piece: DessinDeLaPiece) {
  const deLAllure = g.corps === 'debout' ? undefined : piece.allures?.[g.corps];
  const poseDe = (nom: Partie, allure: Corps): Pose => {
    const tronc = TRONC_DE_LA_PARTIE[nom];
    return tronc ? pose(g, allure, tronc) : IDENTITE;
  };
  const dessin = (nom: Partie): [string, Pose] | undefined => {
    const coupe = nom === 'tete' ? undefined : deLAllure?.dessins[nom];
    if (coupe !== undefined) return [coupe, poseDe(nom, g.corps)];
    const debout = piece.dessins?.[nom];
    return debout === undefined ? undefined : [debout, poseDe(nom, 'debout')];
  };
  const [dessins, points, taille, allure] = deLAllure?.points
    ? [deLAllure.dessins, deLAllure.points, deLAllure.tailleDeLEmbleme, g.corps]
    : [piece.dessins, piece.points, piece.tailleDeLEmbleme, 'debout' as const];
  const premiere = (Object.keys(CADRES_DES_PARTIES) as Partie[]).find((nom) => dessins?.[nom as keyof typeof dessins] !== undefined);
  const poseDesPoints = premiere ? poseDe(premiere, allure) : IDENTITE;
  const poses = Object.fromEntries(Object.entries(points ?? {}).map(([nom, point]) => [nom, auPoint(poseDesPoints, point)])) as NonNullable<DessinDeLaPiece['points']>;
  return { dessin, points: poses, taille, partieDesPoints: premiere };
}

/** Le point `nom` qu'offre une pièce de `g` sur son corps (`coupeSurLeCorps`), le premier de dessous à dessus. */
const pointOffert = (g: Gabarit, nom: NonNullable<DessinDeLaPiece['pose']>) => g.pieces.map((piece) => coupeSurLeCorps(g, piece).points[nom]).find((point) => point !== undefined);

/** Les pièces de `g` dessinées sur la partie `partie`, chacune à sa coupe sur son corps (`coupeSurLeCorps`), de dessous à
 *  dessus : `armure`, le dessin de l'armure, au rang 50 ; une pièce qui se `pose` au point qu'une autre offre, omise
 *  sans elle ; l'emblème du porteur au point `embleme` de la pièce qui l'offre, sur la partie que ce point suit. */
function partie(g: Gabarit, nom: Partie, armure = ''): string {
  const { x, y, largeur, hauteur } = CADRES_DES_PARTIES[nom];
  let s = '', armee = armure === '';
  for (const piece of g.pieces) {
    const coupe = coupeSurLeCorps(g, piece);
    const dessin = coupe.dessin(nom);
    if (!armee && piece.rang > 50) [s, armee] = [s + armure, true];
    if (dessin === undefined) continue;
    const point = piece.pose && pointOffert(g, piece.pose);
    if (piece.pose && !point) continue;
    const trace = posee(dessin[1], imbrique(dessin[0], x, y, largeur, hauteur));
    s += point ? `<g transform="translate(${n(point.x)},${n(point.y)})">${trace}</g>` : trace;
    const embleme = coupe.points.embleme;
    if (embleme && coupe.taille && g.embleme && coupe.partieDesPoints === nom) s += emblemeEn(g.embleme, embleme.x, embleme.y, coupe.taille);
  }
  return armee ? s : s + armure;
}

/** Le haut de la tête de `g` au repère de sa tête : le plus haut du dessin de sa tête, de ses coiffures et des pièces
 *  dessinées sur sa tête, chacune au point où elle se pose ; le centre du visage sans rien. */
function sommetDeLaTete(g: Gabarit): number {
  return Math.min(
    0,
    ...(g.tete ? [g.tete.sommet, ...g.tete.coiffures.flatMap(({ sommet }) => (sommet === undefined ? [] : [sommet]))] : []),
    ...g.pieces.flatMap(({ sommet, pose }) => {
      const point = pose && pointOffert(g, pose);
      return sommet === undefined || (pose && !point) ? [] : [sommet + (point ? point.y : 0)];
    }),
  );
}

type Corps = Gabarit['corps'];
type Cote = 1 | -1;

/** Un bras en deux couches : sa manche, que l'épaulière couvre, puis ce qui passe devant l'épaulière, l'arme et le poing. */
type Bras = readonly [manche: string, devant: string];

/** Le bras `b`, chacune de ses deux couches enveloppée par `f`. */
const chaque = (b: Bras, f: (s: string) => string): Bras => [f(b[0]), f(b[1])];

/** L'arrière puis l'avant du tronc d'un corps au torse et aux jambes, au repère de la figurine. MyEdO/game#6485 */
type Flancs = Readonly<Record<'torse' | 'jambes', readonly [number, number]>>;

/** Le squelette d'une allure humanoïde : le centre de son visage, l'ordonnée de sa hanche, au-dessus de laquelle tout se
 *  pose sur les jambes, son épaule droite, d'où pend un bras, la gauche en miroir, et les flancs de sa peau unie, tronc
 *  et jambes ; puis sa peau unie : ses jambes, son tronc, et le bras pendant de chaque côté, vide s'il n'en montre pas. */
interface Carrure {
  visage: readonly [number, number];
  hanche: number;
  epaule: readonly [number, number];
  flancs: Flancs;
  jambes: (g: Gabarit) => string;
  tronc: (g: Gabarit) => string;
  bras: (g: Gabarit, cote: Cote) => Bras;
}

/** De combien le haut d'un corps humanoïde descend quand ses jambes s'allongent de `jambes` sous sa hanche. */
const leve = (g: Gabarit): number => +(CARRURES[g.corps].hanche * (g.jambes - 1)).toFixed(2);

/** Où se tient la tête d'un corps : le `pointDeTete` d'une créature, le centre du visage d'un humanoïde, posé sur ses
 *  jambes. */
const tete = (g: Gabarit): readonly [number, number] => {
  if (g.creature) return [g.creature.pointDeTete.x, g.creature.pointDeTete.y];
  const [x, y] = CARRURES[g.corps].visage;
  return [x, y + leve(g)];
};

/** Le bras `s` du côté `cote`, attaché à l'épaule de l'allure de `g`, allongé des `bras` de `g`, et son poing de centre
 *  `poing` et de rayon `rayon`, porté au bout du bras sans s'allonger : la manche, puis le poing. */
const allonge = (g: Gabarit, cote: Cote, s: string, poing: readonly [number, number, number]): Bras => {
  const k = g.bras, [ex, ey] = CARRURES[g.corps].epaule, x = cote * ex;
  const bras = k === 1 ? s : `<g transform="translate(${x},${ey}) scale(1,${k}) translate(${-x},${-ey})">${s}</g>`;
  const y = +(ey + k * (poing[1] - ey)).toFixed(2);
  return [bras, rond(poing[0], y, poing[2], g.mains, C) + griffes(g, poing[0], y, poing[2])];
};

const JAMBES = 'M-8.4,-36L-9.6,-9V0H-.4L-1.6,-3.4L-.8,-36ZM.8,-36L1.6,-9V0H12L10.6,-3.4L8.4,-36Z';
const GREVES = 'M-9.6,-12V0H-.4L-1.6,-3.4L-1.5,-12ZM1.6,-12V0H12L10.6,-3.4L9.5,-12Z';
const HAUT = 'M-10,-55C-12.6,-48 -12,-40 -11,-34Q0,-32 11,-34C12,-40 12.6,-48 10,-55Q0,-58.4 -10,-55Z';
const JUPE = 'M-11,-34.6L-12.8,-20.6Q0,-18 12.8,-20.6L11,-34.6Q0,-32.6 -11,-34.6Z';
const BRAS_G = 'M-9.6,-54.6C-15,-52 -16.4,-43 -15,-35.4L-10.8,-36C-11.4,-42 -10.4,-48 -8,-51Z';
const BRAS_D = 'M9.6,-54.6C15,-52.6 17,-45 15.8,-37L11.6,-37C11.6,-43 10.6,-48.6 8,-51Z';
const BRUTE_G = 'M-17,-53C-24,-49 -25.6,-38 -22.6,-28L-16.4,-29.4C-18.4,-37 -16.6,-44 -13,-48.6Z';
const BRUTE_D = 'M17,-53C24,-49 25.6,-38 22.6,-28L16.4,-29.4C18.4,-37 16.6,-44 13,-48.6Z';

/** Les allures humanoïdes, chacune à son squelette et dans sa peau unie. */
const CARRURES: Readonly<Record<Corps, Carrure>> = {
  debout: {
    visage: [0, -62], hanche: -36, epaule: [10.5, -52.5], flancs: { torse: [-11.8, 11.9], jambes: [-9.4, 9.9] },
    jambes: (g) => p(JAMBES, assombrir(g.peau, 0.8)),
    tronc: (g) => p(HAUT, g.peau) + trait('M-7,-46.4Q-3.4,-44 0,-46.4Q3.4,-44 7,-46.4M0,-46V-37', assombrir(g.peau, 0.7), 0.7),
    bras: (g, cote) => (cote === 1 ? allonge(g, 1, p(BRAS_D, g.manches), [13.6, -35, 2.4]) : allonge(g, -1, p(BRAS_G, g.manches), [-12.9, -33.6, 2.3])),
  },
  voute: {
    visage: [5, -56], hanche: -26, epaule: [10, -48], flancs: { torse: [-13, 14.9], jambes: [-10.2, 11.4] },
    jambes: (g) => p('M-9,-26L-11,-3V0H-1.6L-2.6,-3L-2,-24ZM2,-24L3,-3V0H12.4L11,-3L10,-26Z', assombrir(g.peau, 0.8)),
    tronc: (g) => p('M-11,-27C-15.6,-37 -12,-49 -3,-53C5,-56 13,-51 14.6,-43C15.8,-35 13,-29 11.4,-25L9,-19L6,-24L3,-18L0,-24L-3,-18.6L-6,-24.6L-9,-20Z', g.peau)
      + trait('M-4,-44l5,3M1,-36l4,2', '#000', 0.8, 'opacity=".3"'),
    bras: (g, cote) => (cote === 1
      ? allonge(g, 1, p('M10,-48C18,-46 23.6,-40 24.6,-33L20.6,-31.4C19,-37 15,-40.6 9,-42Z', g.manches), [22.8, -31.6, 2.4])
      : ['', '']),
  },
  brute: {
    visage: [0, -58], hanche: -30, epaule: [15, -51], flancs: { torse: [-18.6, 18.6], jambes: [-12.5, 12.3] },
    jambes: (g) => p('M-11.6,-30L-13,-3V0H-1.4L-2.6,-3L-1.6,-28ZM1.6,-28L2.4,-3V0H14L12.6,-3L11.6,-30Z', assombrir(g.peau, 0.72)),
    tronc: (g) => p('M-17,-53C-21,-45 -17,-37 -12.6,-32Q0,-29 12.6,-32C17,-37 21,-45 17,-53C10,-59.6 -10,-59.6 -17,-53Z', g.peau)
      + trait('M-10,-45Q-5,-42 0,-45Q5,-42 10,-45M0,-44.6V-33', assombrir(g.peau, 0.72), 0.8),
    bras: (g, cote) => (cote === 1 ? allonge(g, 1, p(BRUTE_D, g.manches), [19.6, -26.6, 3.6]) : allonge(g, -1, p(BRUTE_G, g.manches), [-19.6, -26.4, 3.5])),
  },
  os: {
    visage: [0, -62], hanche: -32, epaule: [9, -54], flancs: { torse: [-9.5, 9.5], jambes: [-6.9, 7] },
    jambes: (g) => cerne('M-4,-32L-5,-16L-4.4,-2M4,-32L5,-16L5.4,-2M-4.4,-1h4.6M5.4,-1h4.6', g.peau, 2.2),
    tronc: (g) => cerne('M0,-55V-35', g.peau, 2.2) + cerne('M-7,-51Q0,-53.8 7,-51M-7.6,-47Q0,-49.8 7.6,-47M-7,-43Q0,-45.8 7,-43M-5.6,-39Q0,-41.6 5.6,-39', g.peau, 1.5)
      + cerne('M-9,-54.4H9', g.peau, 2.2),
    bras: (g, cote) => (cote === 1
      ? allonge(g, 1, cerne('M9,-54L12.8,-45L13.6,-35', g.manches, 2), [13.6, -34, 2.2])
      : allonge(g, -1, cerne('M-9,-54L-12.6,-44L-12.8,-34', g.manches, 2), [-12.8, -33, 2.2])),
  },
};

/** L'allure étalon, au squelette de laquelle se dessinent l'armure, les bras armés, les armes rangées et la coupe
 *  debout des pièces. */
const ETALON = CARRURES.debout;

/** Une transformation affine sans rotation : `x ↦ sx·x + tx`, `y ↦ sy·y + ty`. */
type Pose = readonly [sx: number, tx: number, sy: number, ty: number];
const IDENTITE: Pose = [1, 0, 1, 0];
const n = (v: number) => +v.toFixed(3);

/** Les flancs du corps de `g` : ceux du corps de sa race (`flancs`), sinon ceux de son allure. */
const flancsDuCorps = (g: Gabarit): Flancs => g.tete?.corps?.flancs ?? CARRURES[g.corps].flancs;

/** LA pose d'un dessin coupé au corps de l'allure `allure` sur le corps de `g`, au tronc `tronc` : en y, le squelette de
 *  `allure` sur celui de l'allure de `g`, l'épaule et la hanche au torse et à l'épaule, la hanche et le pied aux
 *  jambes ; en x, ses flancs de ce tronc sur ceux du corps de `g` (`flancsDuCorps`), et à l'épaule sa largeur d'épaule
 *  sur celle de l'allure de `g`. MyEdO/game#6485 */
function pose(g: Gabarit, allure: Corps, tronc: keyof Flancs | 'epaule'): Pose {
  const de = CARRURES[allure], vers = CARRURES[g.corps];
  const [a0, a1] = tronc === 'epaule' ? [-de.epaule[0], de.epaule[0]] : de.flancs[tronc];
  const [b0, b1] = tronc === 'epaule' ? [-vers.epaule[0], vers.epaule[0]] : flancsDuCorps(g)[tronc];
  const [y0, y1, z0, z1] = tronc === 'jambes' ? [de.hanche, 0, vers.hanche, 0] : [de.epaule[1], de.hanche, vers.epaule[1], vers.hanche];
  const sx = (b1 - b0) / (a1 - a0), sy = (z1 - z0) / (y1 - y0);
  return [sx, b0 - sx * a0, sy, z0 - sy * y0];
}

/** `s` sous la pose `[sx, tx, sy, ty]`. */
const posee = ([sx, tx, sy, ty]: Pose, s: string) =>
  s === '' || (sx === 1 && tx === 0 && sy === 1 && ty === 0) ? s : `<g transform="matrix(${n(sx)} 0 0 ${n(sy)} ${n(tx)} ${n(ty)})">${s}</g>`;

/** Le point `point` sous la pose `[sx, tx, sy, ty]`. */
const auPoint = ([sx, tx, sy, ty]: Pose, { x, y }: { x: number; y: number }) => ({ x: n(sx * x + tx), y: n(sy * y + ty) });

/** `s`, accroché au point `accroche` du corps étalon, porté par la pose du torse jusqu'au point du corps de `g` qui lui
 *  répond, sans être étiré ni écrasé. */
const accroche = (g: Gabarit, accroche: { x: number; y: number }, s: string) => {
  const { x, y } = auPoint(pose(g, 'debout', 'torse'), accroche);
  const [dx, dy] = [n(x - accroche.x), n(y - accroche.y)];
  return s === '' || (dx === 0 && dy === 0) ? s : `<g transform="translate(${dx},${dy})">${s}</g>`;
};

const CUIR = '#8a5a34', MAILLE = '#9a9fa8';
/** La couleur des bras sous une armure qui les couvre ; le cuir se porte sur des manches qui gardent la leur. */
const MANCHES_D_ARMURE: Readonly<Partial<Record<PoidsDArmure, string>>> = { 'armure-moyenne': MAILLE, 'armure-lourde': '#b4b8c0' };

const EPAULES = 'M-10,-56C-17.6,-57.6 -19.6,-50 -16,-45.6L-8.6,-49ZM10,-56C17.6,-57.6 19.6,-50 16,-45.6L8.6,-49Z';
const COL = 'M-7,-57Q0,-52.4 7,-57L8.6,-53.2Q0,-47.6 -8.6,-53.2Z';

/** La protection portée sur le torse, du cuir à la plate ; le cuir se porte en justaucorps, sur des manches qui gardent
 *  leur couleur (`MANCHES_D_ARMURE`). */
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

/** Les tassettes de mailles ou de plates sur les hanches. */
function tassettes(g: Gabarit): string {
  const poids = g.armure.jambes;
  if (!poids || poids === 'armure-legere') return '';
  if (poids === 'armure-lourde') return p(JUPE, '#8a8e96') + trait('M-4.4,-33.4L-5,-20.4M4.4,-33.4L5,-20.4M-12.2,-27Q0,-24.6 12.2,-27', '#3a3e46', 0.8);
  return p(JUPE, poids === 'armure-moyenne' ? MAILLE : CUIR);
}

/** L'armure aux épaules, sous les bras qui en partent, quand elle les couvre. */
const epaulieres = (g: Gabarit): string => (g.armure.bras === 'armure-lourde' ? p(EPAULES, ACIER)
  : g.armure.bras === 'armure-legere' ? p(EPAULES, assombrir(CUIR, 0.8)) : '');

/** Les armes rangées au dos, accrochées au dos du corps de `g` (`accroche`) : à l'arrière de son torse, à mi-hauteur. */
function auDos(g: Gabarit): string {
  const rangees = g.rangees.filter(({ point }) => AU_DOS.has(point));
  const tir = [g.arme, ...rangees.map(({ arme }) => arme)];
  return accroche(g, { x: ETALON.flancs.torse[0], y: (ETALON.epaule[1] + ETALON.hanche) / 2 }, rangees.map(({ arme: dessin, forme }, rang) => {
    if (dessin === 'arc') return cerne('M-19,-71Q7,-52 17,-17', '#7a5230', 2.2);
    if (dessin === 'arbalete') return cerne('M-3,-41L-22,-30', HAMPE, 3) + cerne('M-16.6,-42Q-28.6,-33 -23.6,-20.6', '#3a3c42', 1.8) + trait('M-16.6,-42L-23.6,-20.6', '#e9dcc0', 0.6);
    return `<g transform="translate(${-18 - rang * 4},-4) scale(.8)">${arme({ ...g, arme: dessin, forme })}</g>`;
  }).join('') + (tir.includes('arc') || tir.includes('arbalete')
    ? p('M-13.6,-60L-7,-40L-3,-41.6L-9.6,-61.6Z', '#5a3d2a') + trait('M-12.6,-61l-1.6,-5M-10.6,-61.6l-.6,-5.6', '#e9dcc0', 1.1) : ''));
}

/** Les armes rangées à la ceinture, chacune accrochée à la hanche du corps de `g` (`accroche`), à son abscisse. */
function aLaCeinture(g: Gabarit): string {
  const aLaHanche = (x: number, s: string) => accroche(g, { x, y: ETALON.hanche }, s);
  return g.rangees.filter(({ point }) => A_LA_CEINTURE.has(point)).map(({ arme: dessin, forme, point }, rang) => {
    if (dessin === 'fronde') return aLaHanche(-19.5, `<g transform="translate(-19.5,1.6)">${FRONDE}</g>`);
    if (dessin === 'pistolet') return aLaHanche(-9.6, PISTOLET);
    const x = (point === 'ceinture_g' || point === 'cuisse_g' ? -1 : 1) * (8 + rang * 4);
    return aLaHanche(x, `<g transform="translate(${x},-16) scale(.4,-.4)">${arme({ ...g, arme: dessin, forme })}</g>`);
  }).join('');
}

/** Où chaque dessin d'arme se tient, et de combien il penche sur la verticale. */
const POIGNEES: Record<Arme, [number, number, number]> = {
  epee: [13.5, -35, 15], dague: [13.5, -35, 16], fleau: [12.9, -35, 13.5], fronde: [13.5, -35, 0], arc: [14.7, -35.5, 0], arbalete: [8, -36.6, 74],
  massue: [14, -33, 12], pistolet: [13.5, -35, 75], fusil: [14, -36, 68], fouet: [13.5, -35, 20],
  hache: [12.5, -30, 10.8], marteau: [12.6, -30.4, 11.3], 'grande-epee': [12.15, -30.25, 12.6], lance: [13.9, -37, 6.4], hallebarde: [13.9, -37, 6.4], baton: [13.85, -37, 6.3],
};
const HASTES: ReadonlySet<Arme> = new Set(['lance', 'hallebarde', 'baton']);

/** Les bras d'un héros et ce qu'ils tiennent : `[le bras gauche, le bras droit]`, chacun en ses deux couches, partis des épaules de son
 *  allure. La garde dans le poing, la lame vers le haut ; l'arme à deux mains tenue des deux, la main gauche en travers du corps. Chaque bras s'allonge
 *  des `bras` de `g` depuis son épaule, l'arme qu'il tient suit son poing sans changer de taille ; l'arme à deux mains
 *  suit le bras droit. */
function enArmes(g: Gabarit): [Bras, Bras] {
  const [x0, y0] = ETALON.epaule, [epx, epy] = CARRURES[g.corps].epaule;
  const dx = epx * g.carrure - x0, k = g.bras;
  const etire = (cote: 1 | -1, [x, y]: [number, number]): [number, number] => {
    const ex = cote * (x0 + dx);
    return k === 1 ? [x, y] : [+(ex + k * (x - ex)).toFixed(2), +(y0 + k * (y - y0)).toFixed(2)];
  };
  /** La manche du bras `cote`, de son épaule à son poing par son coude. */
  const manche = (cote: 1 | -1, coude: [number, number], poing: [number, number]) => {
    const d = `M${cote * (x0 + dx)},${y0}L${etire(cote, coude)}L${poing}`;
    return trait(d, ENCRE, 6) + trait(d, g.manches, 4.4);
  };
  /** Le poing de centre (`x`, `y`) et ses griffes. */
  const poingEn = ([x, y]: [number, number]) => rond(x, y, 2.5, g.mains, C) + griffes(g, x, y, 2.5);
  const poser = (a: Arme, [x, y]: [number, number], pente: number, forme = g.forme) => {
    const [ax, ay, a0] = POIGNEES[a]!;
    const dessin = arme({ ...g, arme: a, forme });
    return `<g transform="translate(${(x - ax).toFixed(1)},${(y - ay).toFixed(1)}) rotate(${(pente - a0).toFixed(1)},${ax},${ay})">${dessin}</g>`;
  };
  /** Le bras `cote` qui tient `a` au poing `poing`, de coude `coude`, l'un et l'autre allongés depuis son épaule : la
   *  manche, l'arme devant elle, puis le poing qui l'enserre. */
  const tient = (cote: 1 | -1, a: Arme, poing: [number, number], pente: number, coude: [number, number], forme = g.forme): Bras => {
    const main = etire(cote, poing);
    return [manche(cote, coude, main), poser(a, main, pente, forme) + poingEn(main)];
  };
  const auRepos = (cote: 1 | -1): Bras => {
    const poing = etire(cote, [cote * (14 + dx), -36]);
    return [manche(cote, [cote * (14.6 + dx), -44.5], poing), poingEn(poing)];
  };
  const brandie: [number, number] = [19 + dx, -50], coude: [number, number] = [15.6 + dx, -43];
  const bas: [number, number] = [17.6 + dx, -39.6];
  const gauche = g.secondaire
    ? chaque(tient(1, g.secondaire.arme, bas, 38, [16.4 + dx, -45.6], g.secondaire.forme), (s) => `<g transform="scale(-1,1)">${s}</g>`)
    : auRepos(-1);
  /** Les bras, tracés à l'épaule de l'allure étalon, posés à celle de l'allure de `g`. */
  const aLEpaule = (b: Bras) => chaque(b, (s) => (s === '' || epy === y0 ? s : `<g transform="translate(0,${+(epy - y0).toFixed(2)})">${s}</g>`));
  const a = g.arme;
  if (!a) return [aLEpaule(gauche), aLEpaule(auRepos(1))];
  if (a === 'arc' && g.prise === 'une-main') return [aLEpaule(gauche), aLEpaule(tient(1, a, [21 + dx, -43], 0, [16 + dx, -46.4]))];
  if (g.prise === 'une-main') return [aLEpaule(gauche), aLEpaule(tient(1, a, brandie, a === 'fronde' ? 0 : 10, coude))];
  const pente = HASTES.has(a) || a === 'arbalete' || a === 'fusil' || a === 'arc' ? POIGNEES[a]![2] : 24, r = (pente * Math.PI) / 180;
  const poing: [number, number] = [(HASTES.has(a) ? 14.5 : 8) + dx, -37], pied = etire(1, poing);
  const haut: [number, number] = [pied[0] + 11 * Math.sin(r), pied[1] - 11 * Math.cos(r)];
  /** La hampe garde sa hauteur, le poing du bras allongé glisse le long d'elle. */
  const glisse = HASTES.has(a) ? (pied[1] - poing[1]) / Math.cos(r) : 0;
  return [['', ''], aLEpaule([manche(1, [17.4 + dx, -43.4], haut) + manche(-1, [-8 - dx, -41], pied),
    poser(a, [pied[0] + glisse * Math.sin(r), pied[1] - glisse * Math.cos(r)], pente) + poingEn(haut) + poingEn(pied)])];
}

/** Les couches d'un corps humanoïde : derrière la tenue, les jambes sous la hanche, puis la tenue. */
interface Couches {
  dos: string;
  jambes: string;
  tenue: string;
}

/** Le corps humanoïde de `g` sous les pièces qu'il porte : le dos, les jambes, puis le torse sous son armure, chacun
 *  sous les pièces dessinées sur sa partie (`partie`), l'armure posée sur son corps (`pose`). La peau
 *  de chaque partie est le dessin qu'en donne le corps de sa race, au repère de la figurine, sinon la peau unie de son
 *  allure. */
function corps(g: Gabarit): Couches {
  const { jambes, tronc } = CARRURES[g.corps];
  const dessins = g.tete?.corps?.dessins;
  const peau = (nom: 'dos' | 'torse' | 'jambes', unie = '') => {
    const dessin = dessins?.[nom];
    return dessin === undefined ? unie : imbrique(dessin, CADRE.x, CADRE.y, CADRE.largeur, CADRE.hauteur);
  };
  const greves = g.armure.jambes === 'armure-lourde' ? posee(pose(g, 'debout', 'jambes'), p(JAMBES, '#7a7e86') + p(GREVES, '#5a5e66')) : '';
  return {
    dos: peau('dos') + partie(g, 'dos') + auDos(g),
    jambes: peau('jambes', jambes(g)) + partie(g, 'jambes', greves),
    tenue: peau('torse', tronc(g)) + partie(g, 'torse', posee(pose(g, 'debout', 'torse'), cuirasse(g) + tassettes(g))) + aLaCeinture(g),
  };
}

/** Un humanoïde : ses jambes allongées sous sa hanche, le reste posé dessus (`leve`), sa tête dessinée à son point de
 *  tête, à la taille de sa tête, ses coiffures et les pièces de sa tête par-dessus. */
function humanoide(g: Gabarit): string {
  const [hx, hy] = tete(g), c = g.carrure, dy = leve(g);
  const { dos, jambes, tenue } = corps(g);
  const [dessin, coiffures] = teteDessinee(g);
  const figure = `<g transform="translate(${hx},${hy}) scale(${g.chef})">${dessin}${coiffures}${partie(g, 'tete')}</g>`;
  const large = (s: string) => (c === 1 ? s : `<g transform="scale(${c},1)">${s}</g>`);
  const surLesJambes = (s: string) => (dy === 0 ? s : `<g transform="translate(0,${dy})">${s}</g>`);
  const bas = c === 1 && g.jambes === 1 ? jambes : `<g transform="scale(${c},${g.jambes})">${jambes}</g>`;
  const epaules = large(posee(pose(g, 'debout', 'epaule'), epaulieres(g)));
  const [[mancheG, gauche], [mancheD, droit]] = g.prise ? enArmes(g) : ([-1, 1] as const).map((cote) => chaque(CARRURES[g.corps].bras(g, cote), large));
  return surLesJambes(large(dos)) + bas + surLesJambes(large(tenue)) + figure
    + surLesJambes(mancheG + mancheD + epaules + gauche + (g.bouclier ? bouclier(g) : '') + droit);
}

/** Le corps d'une créature, dans le repère de la figurine. */
const corpsDeCreature = ({ svg }: DessinDuCorps) => imbrique(svg, CADRE.x, CADRE.y, CADRE.largeur, CADRE.hauteur);

/** Chaque emplacement de palette (`SLOTS`) et son ombre en variables CSS : sa couleur, `initial` sans elle, pour que le
 *  repli de chaque `var()` d'un dessin joue au lieu d'une variable de la page. */
const variablesDeLaPalette = (palette: Palette | undefined) => SLOTS.map((slot) => {
  const couleur = palette?.[slot];
  return `--${slot}:${couleur ?? 'initial'};--${slot}-ombre:${couleur ? assombrir(couleur, 0.7) : 'initial'}`;
}).join(';');

/** La figure de `g`, tournée vers la droite (héros) ou la gauche, à l'échelle `taille`, ses couleurs posées. */
const figure = (g: Gabarit, camp: 'heros' | 'ennemi') =>
  `<g transform="${camp === 'ennemi' ? 'scale(-1,1) ' : ''}scale(${g.taille})" style="${variablesDeLaPalette(g.palette)}">${g.creature ? corpsDeCreature(g.creature) : humanoide(g)}</g>`;

/** Le dessin du véhicule entier `vue` dans le cadre de son empreinte (`cadreDuDessin`), retourné s'il le demande. */
const vehicule = ({ svg, miroir }: VueDuVehicule) => {
  const [x, y, largeur, hauteur] = cadreDuDessin(svg);
  return `<g transform="scale(${miroir ? -1 : 1},1)">${imbrique(svg, x, y, largeur, hauteur)}</g>`;
};

/** La figurine sur son socle : un `<svg>` dont le pied est au bas, tournée vers la droite (héros) ou la gauche ; celle
 *  d'un véhicule, son dessin entier à son cap, sans socle, sur un halo à la largeur de son empreinte. MyEdO/game#6491 */
export function figurine(apparence: ApparenceDePion, camp: 'heros' | 'ennemi'): string {
  if (apparence.vue) {
    const largeur = cadreDuDessin(apparence.vue.svg)[2];
    return `<svg class="figurine" viewBox="${CADRE.x} ${CADRE.y} ${CADRE.largeur} ${CADRE.hauteur}" aria-hidden="true">
    <ellipse class="halo" cx="0" cy="0" rx="${largeur / 4}" ry="${largeur / 8}"/>
    <g class="corps">${vehicule(apparence.vue)}</g>
  </svg>`;
  }
  const g = gabaritDe(apparence);
  const anneau = camp === 'ennemi' ? '#d2553a' : '#e9dcc0';
  return `<svg class="figurine" viewBox="${CADRE.x} ${CADRE.y} ${CADRE.largeur} ${CADRE.hauteur}" aria-hidden="true">${degradeDe(g.teinte)}
    <ellipse class="halo" cx="0" cy="0" rx="42" ry="20"/>
    <ellipse cx="7" cy="7" rx="29" ry="12" fill="#000" opacity=".5"/>
    <path d="M-24,0v5a24,11 0 0 0 48,0v-5z" fill="#0b0807"/>
    <ellipse class="socle" cx="0" cy="0" rx="24" ry="11" fill="#2a211b" stroke="${anneau}" stroke-width="2"/>
    <ellipse cx="0" cy="0" rx="17.5" ry="7.8" fill="none" stroke="#000" stroke-opacity=".3"/>
    <g class="corps">${figure(g, camp)}</g>
  </svg>`;
}

/** La tête de la figurine de `apparence` dans le repère de son pied, tournée vers la droite (héros) ou la gauche, à
 *  l'échelle de sa figure (`figurine`). */
export function teteDeLaFigurine(apparence: ApparenceDePion, camp: 'heros' | 'ennemi'): [number, number] {
  if (apparence.vue) return [0, -hauteurDeLaFigurine(apparence)];
  const g = gabaritDe(apparence);
  const [hx, hy] = tete(g);
  return [(camp === 'ennemi' ? -hx : hx) * g.taille, hy * g.taille];
}

/** La hauteur de la figurine de `apparence` au-dessus de son pied, à l'échelle de sa figure : jusqu'au `sommet` du dessin
 *  d'une créature ou d'un véhicule, jusqu'au haut de la tête d'un humanoïde (`sommetDeLaTete`), à la taille de sa tête. */
export function hauteurDeLaFigurine(apparence: ApparenceDePion): number {
  if (apparence.vue) return -apparence.vue.sommet;
  const g = gabaritDe(apparence);
  return -(g.creature ? g.creature.sommet : tete(g)[1] + g.chef * sommetDeLaTete(g)) * g.taille;
}

/** L'emprise de la figurine de `apparence`, aux unités de son cadre : le cadre, élargi de sa figure à son échelle (la figure
 *  se dessine dans le cadre, centrée sur le pied), et rehaussé de sa hauteur au-dessus du pied (`hauteurDeLaFigurine`). */
export function empriseDeLaFigurine(apparence: ApparenceDePion): { largeur: number; hauteur: number } {
  if (apparence.vue) return { largeur: cadreDuDessin(apparence.vue.svg)[2], hauteur: CADRE.hauteur + Math.max(0, CADRE.y - apparence.vue.sommet) };
  return {
    largeur: CADRE.largeur * Math.max(1, gabaritDe(apparence).taille),
    hauteur: CADRE.hauteur + Math.max(0, hauteurDeLaFigurine(apparence) + CADRE.y),
  };
}

/** Le cadre du buste d'un humanoïde, au repère de sa tête : de combien il monte au-dessus du haut de sa tête, son
 *  demi-côté le plus petit, et jusqu'où il descend au moins sous le centre du visage. */
const BUSTE = { marge: 6, rayon: 19, bas: 20 };
/** La hauteur du cadre d'un buste, en demi-côtés. */
const HAUTEUR_DU_BUSTE = 2.3;

/** Le buste d'une figurine : la même figure, cadrée sur sa tête, pour les portraits ; celle d'un humanoïde depuis le haut
 *  de sa tête (`sommetDeLaTete`), où montent cornes, crêtes et coiffes ; un véhicule entier, de son sommet au bas de son
 *  cadre. */
export function buste(apparence: ApparenceDePion, camp: 'heros' | 'ennemi'): string {
  if (apparence.vue) {
    const [x, y, largeur, hauteur] = cadreDuDessin(apparence.vue.svg);
    const haut = apparence.vue.sommet;
    return `<svg class="buste-fig" viewBox="${x} ${haut} ${largeur} ${y + hauteur - haut}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${vehicule(apparence.vue)}</svg>`;
  }
  const g = gabaritDe(apparence);
  const t = g.taille, sens = camp === 'ennemi' ? -1 : 1, k = g.chef;
  const [hx, hy] = tete(g);
  const sommet = sommetDeLaTete(g) - BUSTE.marge;
  const [haut, r] = g.creature ? [hy - 15 * k, 19 * k] : [hy + sommet * k, Math.max(BUSTE.rayon, (BUSTE.bas - sommet) / HAUTEUR_DU_BUSTE) * k];
  return `<svg class="buste-fig" viewBox="${(hx * sens - r) * t} ${haut * t} ${2 * r * t} ${HAUTEUR_DU_BUSTE * r * t}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${degradeDe(g.teinte)}${figure(g, camp)}</svg>`;
}

export const DEGRADES_DES_FIGURINES = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
  + '<linearGradient id="f-acier" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c0c4cc"/><stop offset=".55" stop-color="#4a4e56"/><stop offset="1" stop-color="#303338"/></linearGradient>'
  + '</defs></svg>';
