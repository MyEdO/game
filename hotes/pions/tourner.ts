/**
 * LA FACE TOURNÉE : la figurine de face d'un pion, tournée vers la droite. Chaque pièce y est un relief dont la ligne médiane avance et dont les
 * bords restent en place ; un objet rangé (`data-rigide`) s'y déplace d'un bloc ; le bras du fond passe derrière le corps, celui de devant avance. MyEdO/game#6425
 */
import { aplati, attributs, boite, coupe, nombres, pointsDe } from './aplat';
import type { Point } from '../kit/animation/trace';
import type { dessinDuCorpsPorte } from '../../src/hote/projection';
import { rene } from './enSelle';
import type { Deformation } from './posture';
import { n } from './trace';

const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Le dessin à plat `plat` passé par la déformation que `de` donne à chacun de ses tracés ; un objet rangé suit son point d'accroche, d'un bloc. */
const deplace = (plat: string, de: (points: Point[]) => Deformation): string =>
  plat.replace(/<path d="([^"]*)"(?: data-rigide="([^"]*)")?/g, (_, d: string, accroche?: string) => {
    const f = de(pointsDe(d)), [ax, ay] = accroche ? nombres(accroche) : [0, 0], [bx, by] = f(ax, ay);
    const g: Deformation = accroche ? (x, y) => [x + bx - ax, y + by - ay] : f;
    return `<path d="${d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_p, x: string, y: string) => g(+x, +y).map(n).join(','))}"`;
  });

/** De combien avance un point à `u` rayons de la ligne médiane : tout au milieu, rien au bord, jamais serré de plus de moitié. */
const AVANCEE = 3.4, avance = (u: number) => AVANCEE * (1 - borne(Math.abs(u)) ** 1.35);
const RAYON_DE_LA_TETE = 8.6;
/** La tête : le visage avance vers la joue du fond, l'oreille du fond s'efface. */
const teteTournee: Deformation = (x, y) => [(x > RAYON_DE_LA_TETE ? RAYON_DE_LA_TETE + (x - RAYON_DE_LA_TETE) * 0.62 : x) + avance(x / RAYON_DE_LA_TETE) + 0.6 * borne(-x / RAYON_DE_LA_TETE), y + 0.025 * x];
/** La tête à plat `plat`, tournée ; le nez qui dépasse du visage ou le bec (`data-visage="nez"`) avance d'un bloc et passe devant ce qui la coiffe. */
function teteTourneeDe(plat: string): string {
  const nez = /<path [^>]*data-visage="nez"[^>]*>/g;
  return deplace(plat.replace(nez, ''), () => teteTournee) + deplace((plat.match(nez) ?? []).join(''), () => (x, y) => [x + avance(0), y + 0.025 * x]);
}
/** Le tronc, plus étroit de biais, son épaule du fond plus haute. */
const troncTourne: Deformation = (x, y) => [(x + avance(x / 15)) * 0.96, y + 0.03 * x * borne((-y - 30) / 25)];

/** Les points d'un contour, resserrés à moins d'une unité l'un de l'autre. */
const serre = (points: readonly Point[]): Point[] => points.flatMap(([x, y], i) => {
  const [a, b] = points[i + 1] ?? [x, y], pas = Math.ceil(Math.hypot(a - x, b - y)) || 1;
  return Array.from({ length: pas }, (_, k): Point => [x + ((a - x) * k) / pas, y + ((b - y) * k) / pas]);
});
/** De combien le bord du fond rentre au plus d'une hauteur à la suivante. */
const PENTE_DU_BORD = 1.5;

/** Le buste à plat `plat`, tourné : ce qui le barre, baudrier ou col, se coupe au bord du fond de ses vêtements, le bras
 *  qui le cachait de face étant passé derrière ; ce qui le dépasse par le haut, une ramure, reste entier. */
function busteTourne(plat: string): string {
  const libres = [...plat.matchAll(/<path d="([^"]*)"(?! data-rigide)/g)].map(([, d]) => d), traces = libres.map(pointsDe);
  const centre = (points: Point[]) => { const { g, d } = boite(points); return d - g > 12 && Math.abs(d + g) < 5; };
  const tenue = (d: string) => { const points = pointsDe(d); return d.lastIndexOf('M') === 0 && centre(points) && boite(points).haut > 14; };
  const vetements = libres.filter(tenue).map(pointsDe).flatMap(serre);
  const { h: encolure, haut } = boite(vetements), ourlet = encolure + haut;
  /** Le bord du fond à la hauteur `y`, sans fin là où nul vêtement ne couvre le corps ; il ne saute pas d'un point au suivant. */
  const bords = new Map<number, number>(), bord = (y: number) => {
    const cran = Math.round(Math.min(y, ourlet) * 2) / 2;
    if (!bords.has(cran)) {
      const la = vetements.some(([, v]) => Math.abs(v - cran) < 4) ? Math.max(...vetements.map(([x, v]) => x - PENTE_DU_BORD * Math.abs(v - cran))) : 0;
      bords.set(cran, la > 5 ? la : Infinity);
    }
    return bords.get(cran)!;
  };
  /** Ce qui va par paire, un trait de chaque côté, appartient au corps et le suit. */
  const cotes = traces.map(boite), parPaire = (g: number, d: number, h: number) => Math.abs(d + g) > 3 && cotes.some((c) => Math.abs(c.g + d) < 1.5 && Math.abs(c.d + g) < 1.5 && Math.abs(c.h - h) < 1.5);
  const dehors = ([x, y]: Point) => x > bord(y), ramene = ([x, y]: Point): Point => [Math.min(x, bord(y)), y];
  const coupee = plat.replace(/<path d="([^"]*)"(?! data-rigide)([^>]*?)\/?>/g, (trace, d: string, reste: string) => {
    const points = pointsDe(d), { g, d: droite, h } = boite(points);
    if (!points.some(dehors) || tenue(d) || parPaire(g, droite, h) || h < encolure - 4 || (droite - g < 8 && (droite + g) / 2 < bord(points[0]![1]))) return trace;
    if (points.every(dehors)) return '';
    const { plein, trait } = coupe(d, dehors, ramene), nu = (a: string) => reste.replace(new RegExp(` ${a}="[^"]*"`), '');
    return (/ fill="none"/.test(reste) ? '' : `<path d="${plein}"${nu('stroke')} stroke="none"/>`) + (/ stroke="none"/.test(reste) || !trait ? '' : `<path d="${trait}"${nu('fill')} fill="none"/>`);
  });
  return deplace(coupee, () => troncTourne);
}
const dans = ([x, y]: Point, contour: readonly Point[]) => contour.reduce((oui, [a, b], i) => {
  const [c, e] = contour[(i || contour.length) - 1]!;
  return b > y !== e > y && x < a + ((y - b) * (c - a)) / (e - b) ? !oui : oui;
}, false);
type Contour = readonly Point[];
/** Un contour et sa boîte, hors de laquelle il ne couvre rien. */
interface Cache extends ReturnType<typeof boite> { contour: Contour }
const contours = (svg: string): Cache[] => [...aplati(svg, 0).matchAll(/<path d="([^"]*)"(?![^>]* fill="none")/g)].map(([, d]) => { const contour = pointsDe(d); return { contour, ...boite(contour) }; });
const tracesDe = (plat: string) => [...plat.matchAll(/<path d="([^"]*)"/g)].map(([, d]) => pointsDe(d));
/** La part de `points` que couvrent les contours `caches`. */
const couverte = (points: Contour, caches: readonly Cache[]) => points.filter((p) => caches.some(({ contour, g, d, h, haut }) => p[0] >= g && p[0] <= d && p[1] >= h && p[1] <= h + haut && dans(p, contour))).length / (points.length || 1);
/** Le dessin à plat `plat` sans les tracés dont `caches` couvrait de face le plus gros : bout de sangle, reflet ou doublure. */
const sansLeCache = (plat: string, caches: readonly Cache[]) => plat.replace(/<path d="([^"]*)"[^>]*>/g, (trace, d: string) => (couverte(serre(pointsDe(d)), caches) > 0.6 ? '' : trace));

/** Une jambe de rayon `rayon` autour de `milieu` : son relief avance, la pointe de son pied vers la droite, celle du fond posée plus loin. */
const jambeTournee = (milieu: number, rayon: number): Deformation => (x, y) => {
  const fond = milieu >= 0, sol = 1 - borne(-y / 40), pointe = borne((x - milieu + rayon) / (2 * rayon));
  return [x + avance((x - milieu) / rayon) * 0.4 + borne(1 + y / 8) * (fond ? 2 * pointe : 2.6 + pointe) + (fond ? 0.6 : -0.6) * sol, y - (fond ? 1.6 * sol : 0)];
};
/** De combien la jambe en selle d'un cavalier qui tourne avec sa monture s'écarte, à la hanche, au genou, à la cheville et à la semelle, en part de sa longueur. */
const EN_SELLE = [[0, -0.045], [0.27, 0.112], [0.85, 0.056], [1, 0.067]] as const;
/** Une jambe pliée sur le flanc d'une monture, ou la robe qui la couvre, de la hanche `hanche` à la semelle `sol`. */
const jambeEnSelleTournee = (hanche: number, sol: number): Deformation => (x, y) => {
  const t = borne((y - hanche) / (sol - hanche)), i = EN_SELLE.findIndex(([a], k) => k > 0 && t <= a), [[a, ga], [b, gb]] = [EN_SELLE[i - 1]!, EN_SELLE[i]!], u = (t - a) / (b - a);
  return [0.906 * x + (ga + (gb - ga) * u * u * (3 - 2 * u)) * (sol - hanche), y - 0.05 * x];
};
/** Ce qui, d'un cavalier, repose sur les flancs de sa monture : ses jambes et la robe qui les couvre. */
const DE_LA_SELLE = /^(?:jambe-|bassin$)/;
/** De combien le haut du corps d'un cavalier recule avec sa selle. */
const RECUL = -1.9;
/** Une robe ou un bassin, dont le relief avance comme celui du tronc qui le surmonte, les pieds qui en sortent comme deux jambes. */
const robeTournee: Deformation = (x, y) => {
  const pied = borne(1 + y / 8), t = borne((x + 5) / 10), [[gx, gy], [dx, dy]] = [-6, 6].map((milieu) => jambeTournee(milieu, 6)(x, y)), jx = gx! + (dx! - gx!) * t, jy = gy! + (dy! - gy!) * t;
  return [(x + avance(x / 15) * 0.96) * (1 - pied) + jx * pied, jy];
};

/** De combien le bras du fond, qui pend, dépasse du corps qui le cache. */
const BRAS_DU_FOND = 3;

/** Les membres qu'une pièce suit, d'après son nom ou celui d'une pièce qui la porte (`data-parent`). */
const MEMBRES = [['tete', /^tete$/], ['jambes', /^(?:jambe|pied|tibia|bassin)/], ['fond', /^bras-droite?\b/], ['devant', /^bras-gauche\b/], ['dos', /^dos$/]] as const;
/** Ce qui porte un tronc de face, déjà vu de côté : une monture, le corps d'une bête à quatre pattes. */
const MONTURE = /^monture$/, QUATRE_PATTES = /^(?:corps|patte|queue)/;
interface Piece { nom: string; porteur?: string; tete: string; pivot: Point; svg: string; membre?: (typeof MEMBRES)[number][0] }
type Contenu = { pieces: Piece[]; groupes: { de: number; a: number }[] };

/** Les groupes de premier rang de `dessin` : ses pièces (`data-piece`), dans leur ordre, et l'intérieur de ceux qui n'en sont pas. */
function lire(dessin: string): Contenu {
  const pieces: Piece[] = [], groupes: Contenu['groupes'] = [], balises = /<(\/?)(?:g|svg)\b[^>]*>/g;
  let fond = 0, de = 0, tete = '';
  for (let b = balises.exec(dessin); b; b = balises.exec(dessin)) {
    if (!b[1]) { if (!fond++) { tete = b[0]; de = balises.lastIndex; } }
    else if (!--fond) {
      const { 'data-piece': nom, 'data-parent': porteur, 'data-pivot': pivot = '0,0' } = attributs(tete), [x, y] = nombres(pivot);
      if (nom) pieces.push({ nom, porteur, tete, pivot: [x, y], svg: dessin.slice(de, b.index) });
      else groupes.push({ de, a: b.index });
    }
  }
  return { pieces, groupes };
}

/** Une figure d'un dessin : ses pièces, leur nom sans le numéro qu'elle leur donne, et son axe. */
interface Figure { pieces: Piece[]; axe: number }
/** Les couches d'une monture vue de biais (`DessinDuCorps.montee`). */
type Couches = NonNullable<NonNullable<ReturnType<typeof dessinDuCorpsPorte>>['montee']>['tournee'];
const COUCHES = { 'monture-fond': 'fond', monture: 'tronc', 'monture-devant': 'devant' } as const;
/** Ce qui passe sous le cavalier vu de biais, de dessous à dessus : la croupe de sa monture, sa jambe du fond, le corps de la bête, puis ce que porte son dos. */
const SOUS_LE_CAVALIER = { 'monture-fond': -4, 'jambe-droite': -3, monture: -2, dos: -1 } as const;

/** Les figures de face parmi `pieces`, chacune à une tête entre ses deux bras, ou au-dessus de son buste quand il lui en manque un, et les pièces d'aucune ; une figure dont la tête sort de ses bras est
 *  déjà vue de biais ou de côté. */
function figuresDe(pieces: readonly Piece[]): { figures: Figure[]; reste: Piece[] } {
  const numeros = [...new Set(pieces.map(({ nom }) => /(?:-\d+)?$/.exec(nom)![0]))], axes = new Map<string, number>();
  for (const numero of numeros) {
    const la = (nom: string) => pieces.find((p) => p.nom === nom + numero)?.pivot[0];
    const tete = la('tete'), gauche = la('bras-gauche'), droite = la('bras-droite') ?? la('bras-droit');
    const milieu = gauche === undefined || droite === undefined ? (gauche ?? droite) && la('buste') : (gauche + droite) / 2;
    if (tete === undefined || milieu === undefined || Math.abs(tete - milieu) > 4.5) continue;
    axes.set(numero, Math.abs(milieu) < 1 ? 0 : milieu);
  }
  const aPart = numeros.filter((numero) => numero && !axes.has(numero) && pieces.some(({ nom }) => /^(?:corps|buste)-/.test(nom) && nom.endsWith(numero)));
  /** Une pièce suit la figure qui porte son numéro, sinon celle qui n'en a pas. */
  const deLaFigure = (nom: string) => [...axes.keys()].find((numero) => numero && nom.endsWith(numero)) ?? (axes.has('') && !aPart.some((numero) => nom.endsWith(numero)) ? '' : undefined);
  const figures = [...axes].map(([numero, axe]) => {
    const sans = (nom: string) => nom.slice(0, nom.length - (nom.endsWith(numero) ? numero.length : 0));
    return { axe, pieces: pieces.filter(({ nom }) => deLaFigure(nom) === numero).map((p) => ({ ...p, nom: sans(p.nom), porteur: p.porteur && deLaFigure(p.porteur) === numero ? sans(p.porteur) : undefined })) };
  });
  return { figures, reste: pieces.filter(({ nom }) => deLaFigure(nom) === undefined) };
}

/** Le même dessin `s`, déplacé de (`x`, `y`) et mis à l'échelle (`l`, `k`), et où il envoie un point. */
const place = (s: string, x: number, y: number, k = 1, l = k): [string, Deformation] =>
  [`<g transform="translate(${x},${y})${k === 1 && l === 1 ? '' : ` scale(${l},${k})`}">${s}</g>`, (a, b) => [a * l + x, b * k + y]];

/** Ce que porte le dos, sans ce que `caches` en couvrait de face ; ce qui n'y dépasse que du côté du fond, un carquois, s'écarte de la tête qui
 *  tourne vers lui. */
const auDosTourne = (dos: string, caches: readonly Cache[]) => [...lire(dos).groupes].reverse().reduce((s, { de, a }) => {
  const objet = s.slice(de, a), traces = tracesDe(aplati(objet, 0)), deplacee = boite(traces.flat()).g > 2 ? `<g transform="translate(5.5,0)">${objet}</g>` : objet;
  return `${s.slice(0, de)}${couverte(traces.flatMap(serre), caches) > 0.97 ? '' : deplacee}${s.slice(a)}`;
}, dos);

/** Les pièces d'une figure de face, tournées, chacune à son pivot, de dessous à dessus. */
function tourne({ pieces, axe }: Figure, biais?: Couches): string {
  const la = (nom: string) => pieces.find((p) => p.nom === nom), porteurs = new Map(pieces.map(({ nom, porteur }) => [nom, porteur]));
  const membres = pieces.map((p) => {
    for (let nom: string | undefined = p.nom, porteur = p.porteur; nom; nom = porteur, porteur = nom && porteurs.get(nom)) {
      const membre = MEMBRES.find(([, forme]) => forme.test(nom!));
      if (membre) return { ...p, membre: membre[0] };
    }
    return p;
  });
  const quatrePattes = pieces.some(({ nom }) => nom.startsWith('patte'));
  /** Le bras du fond passe derrière le corps, main comprise ; s'il se replie sur le corps, son avant-bras et sa main
   *  restent devant, sauf ce qu'il serre sous l'aisselle ; de même quand ce que tient sa main le barre. */
  const main = la('main-droite'), epaule = la('bras-droite') ?? la('bras-droit'), coude = la('avant-bras-droite');
  const barre = (p?: Piece) => p !== undefined && pointsDe(aplati(p.svg, 0)).some(([x, y]) => x < axe - 5 && y > la('tete')!.pivot[1]);
  const replie = barre(main) || barre(epaule) || (main !== undefined && epaule !== undefined && coude !== undefined && main.pivot[0] < epaule.pivot[0] + 5 && (main.pivot[0] < coude.pivot[0] - 3 || main.pivot[1] < coude.pivot[1] + 2));
  const aisselle = pieces.findIndex(({ nom }) => /^(?:(?:avant-)?bras|main)-droite?$/.test(nom)), montee = la('monture') !== undefined;
  const duTronc = la('buste') ? /^(?:buste|jupe)$/ : /^(?:corps|jupe)$/, buste = pieces.findIndex(({ nom }) => duTronc.test(nom));
  const tronc = membres.findIndex(({ nom, membre }) => (membre === 'jambes' && !montee) || duTronc.test(nom));
  /** La main levée du bras du fond, et ce qu'elle tient, passent devant l'épaulière et la fourrure qu'elles recouvrent de face, sauf sous une manche qui les coiffe. */
  const arme = la('arme-droite'), leve = !replie && main !== undefined && coude !== undefined
    && (main.pivot[1] < coude.pivot[1] - 1 || (arme !== undefined && boite(pointsDe(aplati(arme.svg, 0))).h < epaule!.pivot[1]))
    && pieces.map(({ nom }) => nom).lastIndexOf('bras-droite') < pieces.map(({ nom }) => nom).lastIndexOf('avant-bras-droite');
  /** De combien le bras du fond doit sortir pour que se lise la main qui pend derrière le corps ; trop loin, il reste devant lui. */
  const bout = main ?? epaule, cachee = () => {
    if (replie || leve || !bout) return 0;
    const { g, d, h, haut } = boite(pointsDe(aplati(bout.svg, 0))), corps = membres.filter(({ nom, membre }) => membre === 'jambes' || duTronc.test(nom)).flatMap(({ svg }) => pointsDe(aplati(svg, 1)));
    return Math.max(...corps.filter(([, y]) => y > h - 2 && y < h + haut + 2).map(([x]) => x)) + 0.6 * (d - g) - d;
  };
  const manque = cachee(), couvert = manque > 9, duFond = replie ? 2 : couvert ? 0 : borne(manque, BRAS_DU_FOND, 6);
  const tete = pieces.findIndex(({ nom }) => nom === 'tete');
  const devantLEpaule = ({ nom, membre }: Piece) => leve && membre === 'fond' && !/bras/.test(nom);
  const derriere = ({ nom, membre }: Piece, i: number) => membre === 'fond' && !couvert && (/^bras-droite?$/.test(nom) || !replie || i < aisselle);
  /** Les couleurs du bras du fond, que l'ombre du corps assombrit ; ce que tient sa main garde les siennes. */
  const teintes = new Set(membres.filter(({ nom, membre }) => membre === 'fond' && /bras/.test(nom)).flatMap(({ svg }) => [...svg.matchAll(/ fill="([^"]*)"/g)].map(([, t]) => t)));
  const assombrie = (nom: string, s: string) => /bras/.test(nom) ? `<g style="filter:brightness(.9)">${s}</g>` : nom === 'main-droite'
    ? s.replace(/<path\b[^>]*\/>/g, (t) => (teintes.has(/ fill="(?!none)([^"]*)"/.exec(t)?.[1] ?? '') ? `<g style="filter:brightness(.9)">${t}</g>` : t)) : s;
  const caches = membres.filter(({ nom, membre }) => membre === 'fond' && /bras|main/.test(nom)).flatMap(({ svg }) => contours(svg));
  /** L'arme à deux mains s'écarte du visage qui tourne vers elle. */
  const ecartee = (s: string, [x, y]: Point) => replie && boite(pointsDe(aplati(s, 0))).h < la('tete')!.pivot[1] ? `<g transform="rotate(4 ${n(x)} ${n(y)})">${s}</g>` : s;
  const { h: assise, haut: jambe } = boite(pointsDe(aplati(la('jambe-gauche')?.svg ?? '', 0))), assis = jambeEnSelleTournee(assise, assise + jambe);
  const tournee = ({ nom, membre, svg: s, pivot }: Piece): [string, Deformation] => {
    if (biais && nom in COUCHES) return [`${/^<g[^>]*>/.exec(s)![0]}${biais[COUCHES[nom as keyof typeof COUCHES]].replace(/<\/?svg[^>]*>/g, '')}</g>`, (x, y) => [x, y]];
    if (biais && DE_LA_SELLE.test(nom)) return [deplace(aplati(s), () => assis), assis];
    if (MONTURE.test(nom) || (quatrePattes && QUATRE_PATTES.test(nom))) return [s, (x, y) => [x, y]];
    if (membre === 'dos') return place(auDosTourne(s, membres.filter((p) => p.membre !== 'dos' && !(p.nom in COUCHES)).flatMap((p) => contours(p.svg))), -2, 0, 1, 0.96);
    if (membre === 'jambes') {
      const plat = aplati(s), { g, d } = boite(pointsDe(plat)), f = /^(?:jambes|bassin)$/.test(nom) || g > d ? robeTournee : jambeTournee((g + d) / 2, Math.max(4, (d - g) / 2));
      return [deplace(plat, () => f), f];
    }
    if (membre === 'tete') { const [t, f] = place(teteTourneeDe(aplati(s)), 1.6, 0.3); return [t, (x, y) => f(...teteTournee(x, y))]; }
    if (membre === 'devant') return place(s, 1.8, 0.4, 1.02);
    if (membre === 'fond') return place(assombrie(nom, nom === 'arme-droite' ? ecartee(s, pivot) : s), duFond, -2.6, 0.95);
    /** L'épaulière que recouvre un bras levé de cavalier passe devant lui. */
    const plat = biais && nom === 'epaules' ? aplati(s) : sansLeCache(aplati(s), caches);
    return [nom === 'buste' ? busteTourne(plat) : deplace(plat, () => troncTourne), troncTourne];
  };
  const situee = (p: Piece) => {
    const pivot: Point = [p.pivot[0] - axe, p.pivot[1]], [s, f] = tournee(axe ? { ...p, pivot, svg: `<g transform="translate(${-axe},0)">${p.svg}</g>` } : p), [x, y] = f(...pivot);
    const decale = axe + (biais && !(p.nom in COUCHES) && !DE_LA_SELLE.test(p.nom) ? RECUL : 0);
    return { dessin: decale ? `<g transform="translate(${decale},0)">${s}</g>` : s, au: [x + decale, y] as Point };
  };
  const unite = +(/scale\(([\d.]+)\)/.exec(la('monture')?.svg ?? '')?.[1] ?? 1), aLUnite = ({ x, y }: Couches['garrot']): Point => [x * unite + axe, y * unite];
  /** La rêne `p` retendue du mors de biais à la main qui la tenait de face, à son pivot, ou au garrot. */
  const retendue = (p: Piece, { mors, garrot }: Couches) => {
    const main = membres.find(({ nom, pivot }) => /^main-/.test(nom) && pivot.join() === p.pivot.join()), au = main ? situee(main).au : aLUnite(garrot), droite = p.nom === 'renes-droite';
    return { dessin: `${/^<g[^>]*>/.exec(p.svg)![0]}${rene(aLUnite(mors[droite ? 1 : 0]), au, droite ? 1 : -1, unite, !main)}</g>`, au };
  };
  const posee = (p: Piece) => {
    const { dessin, au: [x, y] } = biais && p.nom.startsWith('renes-') ? retendue(p, biais) : situee(p);
    return `${p.tete.replace(/ data-pivot="[^"]*"/, ` data-pivot="${n(x)},${n(y)}"`)}${dessin}</g>`;
  };
  const rang = (p: Piece, i: number) => (biais && p.nom in SOUS_LE_CAVALIER ? SOUS_LE_CAVALIER[p.nom as keyof typeof SOUS_LE_CAVALIER] : derriere(p, i) ? 1 : p.membre === 'dos' || i < (p.membre || duTronc.test(p.nom) ? tronc : buste) ? 0 : 2);
  return membres.map((p, i) => ({ p, rang: devantLEpaule(p) ? 2 + (tete - 0.5) / pieces.length : rang(p, i) + i / pieces.length })).sort((a, b) => a.rang - b.rang).map(({ p }) => posee(p)).join('');
}

/** `dessin`, chacune de ses figures de face tournée, celles d'une troupe une à une. */
function dessinTourne(dessin: string, biais?: Couches): string {
  const { pieces, groupes } = lire(dessin), { figures, reste } = figuresDe(pieces);
  if (figures.length && !groupes.length) {
    const debut = pieces.findIndex(({ nom }) => reste.every((r) => r.nom !== nom)), telles = (quelles: Piece[]) => quelles.map(({ tete, svg }) => `${tete}${svg}</g>`).join('');
    const avant = reste.filter((r) => pieces.indexOf(r) < debut);
    return telles(avant) + figures.map((figure) => tourne(figure, biais)).join('') + telles(reste.slice(avant.length));
  }
  return [...groupes].reverse().reduce((s, { de, a }) => s.slice(0, de) + dessinTourne(s.slice(de, a), biais) + s.slice(a), dessin);
}

/** La figure de face `svg` (`figurine`, `deFace`) tournée vers la droite, chaque pièce à son pivot ; une bête déjà vue de biais ou de côté reste la
 *  même ; un cavalier tourne avec les couches de biais de sa monture (`montee`). */
export function figureTournee(svg: string, montee?: { tournee: Couches }): string {
  const corps = /(<g class="corps">\s*)([\s\S]*)(<\/g>\s*<\/svg>)\s*$/.exec(svg);
  return corps ? svg.slice(0, corps.index) + corps[1] + dessinTourne(corps[2], montee?.tournee) + corps[3] : svg;
}
