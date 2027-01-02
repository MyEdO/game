/**
 * UN ACTEUR PEINT sur une toile : un corps (`corpsDe`) à une allure (`Allure`), sous la lumière de la scène. L'ordre des
 * pièces suit la vue : de profil, le bras et la jambe du fond passent derrière le corps, à l'ombre. MyEdO/game#7981
 */
import { adoucie, borne, melange } from '../peinture';
import { estUneJambe, type Corps, type Jambe, type PieceDuCorps, type TraceDuCorps } from './corps';
import { flecheDe, LONGUEUR_DE_FLECHE } from './objets';
import {
  appuisDe,
  bassinPose,
  brasPoses,
  course,
  entre,
  hauteurDuCorps,
  jambesDeProfil,
  jambesJouees,
  phaseDe,
  type Allure,
  type BrasPose,
  type JambePosee,
  type Main,
  type Doigts,
  type Mimique,
  type Objet,
  type Os,
  vuA,
} from './pose';
import { poseDeLaBete } from './betes';
import { composee, parLaMatrice, segmentsDe, type Boite, type Matrice, type Point, type Segment } from './trace';

type Toile = CanvasRenderingContext2D;
/** La lumière d'une scène : sa nuit, une couleur et sa part de 0 à 1 ; le liseré de ce qui éclaire, sa couleur et de quel côté
 *  de l'écran il vient. */
export interface Lumiere { nuit?: readonly [couleur: string, part: number]; lisere?: readonly [couleur: string, cote: -1 | 1] }
/** Où se tient un acteur : ses pieds, et l'échelle de son dessin. */
export interface Place { x: number; y: number; echelle: number }

/** Le côté sombre d'un corps : ce que son fond ajoute à la nuit de la scène. */
const OMBRE_PROPRE = ['#0b0812', 0.26] as const, OMBRE_DE_LA_PEAU = 0.12;
/** L'encre des traits d'une figurine, et le fond d'une bouche ouverte. */
const ENCRE_DES_FIGURINES = '#15100c', FOND_DE_BOUCHE = '#23100c', DENTS = '#e9dfc4';

/** Un tracé en chemin de toile. */
function cheminDe(segments: readonly Segment[]): Path2D {
  const p = new Path2D();
  for (const [lettre, ...v] of segments) {
    if (lettre === 'M') p.moveTo(v[0], v[1]);
    else if (lettre === 'L') p.lineTo(v[0], v[1]);
    else if (lettre === 'Q') p.quadraticCurveTo(v[0], v[1], v[2], v[3]);
    else if (lettre === 'C') p.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5]);
    else if (lettre === 'Z') p.closePath();
  }
  return p;
}
const cheminDeTexte = (d: string): Path2D => cheminDe(segmentsDe(d));
const chemins = new WeakMap<TraceDuCorps, Path2D>();
const cheminDuTrace = (t: TraceDuCorps): Path2D => { let p = chemins.get(t); if (!p) chemins.set(t, p = cheminDe(t.segments)); return p; };
/** Le tracé `t` dont chaque point va où `ou` le mène. */
function cheminPlie(t: TraceDuCorps, ou: (p: Point) => Point): Path2D {
  const p = new Path2D();
  for (const { points, close } of t.lignes) { points.forEach((q, i) => (i ? p.lineTo(...ou(q)) : p.moveTo(...ou(q)))); if (close) p.closePath(); }
  return p;
}

/** Ce qu'un corps vu de profil montre de son côté : le milieu de sa poitrine y glisse de tant de demi-largeurs. */
const QUART_DE_TOUR = 0.42;
const tambours = new WeakMap<TraceDuCorps, Map<number, Path2D>>();
/** Le tracé `t` d'un corps large de deux fois `demi` et tourné de `tour` : un tambour, dont les bords restent en place et dont
 *  le milieu glisse vers son côté. */
function cheminTourne(t: TraceDuCorps, demi: number, tour: number): Path2D {
  const k = Math.round(tour * 50) / 50;
  if (!k) return cheminDuTrace(t);
  let faits = tambours.get(t);
  if (!faits) tambours.set(t, faits = new Map());
  let p = faits.get(k);
  if (!p) faits.set(k, p = cheminPlie(t, ([x, y]) => [x + k * demi * Math.max(0, 1 - (x / demi) ** 2), y]));
  return p;
}

/** Joue `f` dans son propre repère. */
function dans(ctx: Toile, f: () => void): void { ctx.save(); f(); ctx.restore(); }
const tourne = (ctx: Toile, [x, y]: Point, angle: number) => { ctx.translate(x, y); ctx.rotate(angle); ctx.translate(-x, -y); };
const centre = ([x, y, l, h]: Boite): Point => [x + l / 2, y + h / 2];

const regleDuFond = (t: TraceDuCorps): CanvasFillRule => (t.troue ? 'evenodd' : 'nonzero');

/** Le pinceau d'un acteur : sa toile et ce que la lumière fait de chaque couleur. */
class Pinceau {
  constructor(readonly ctx: Toile, private readonly lumiere: Lumiere, private readonly sens: -1 | 1, private readonly peaux: ReadonlySet<string> = new Set(), private readonly fond = false) {}
  /** Le même, du côté sombre du corps. */
  get aLOmbre(): Pinceau { return new Pinceau(this.ctx, { nuit: this.lumiere.nuit }, this.sens, this.peaux, true); }
  teinte(couleur: string): string {
    const { nuit } = this.lumiere, sousLaNuit = nuit ? melange(couleur, ...nuit) : couleur;
    return this.fond ? melange(sousLaNuit, OMBRE_PROPRE[0], this.peaux.has(couleur) ? OMBRE_DE_LA_PEAU : OMBRE_PROPRE[1]) : sousLaNuit;
  }
  trace(t: TraceDuCorps, p = cheminDuTrace(t)): void {
    const { ctx } = this;
    if (t.fond) { ctx.globalAlpha = t.opaciteDuFond; ctx.fillStyle = this.fondDe(t); ctx.fill(p, regleDuFond(t)); ctx.globalAlpha = 1; if (t.bord) this.lisere(p, regleDuFond(t)); }
    if (t.trait) { ctx.globalAlpha = t.opaciteDuTrait; this.trait(p, t.trait, t.epaisseur, t.tirets); ctx.globalAlpha = 1; }
  }
  /** Le fond de `t`, plein ou en dégradé d'un coin à l'autre de sa boîte. */
  private fondDe({ fond, degrade, bord, boite: [x, y, l, h] }: TraceDuCorps): string | CanvasGradient {
    if (!degrade && bord && this.lumiere.lisere && l > 5 && h > 5) {
      const [jour, cote] = this.lumiere.lisere, gauche = cote * this.sens < 0, teinte = this.teinte(fond!);
      const g = this.ctx.createLinearGradient(gauche ? x : x + l, y, gauche ? x + l : x, y + h);
      g.addColorStop(0, melange(teinte, jour, 0.19));
      g.addColorStop(0.42, teinte);
      g.addColorStop(0.7, melange(teinte, OMBRE_PROPRE[0], 0.12));
      g.addColorStop(1, melange(teinte, OMBRE_PROPRE[0], 0.38));
      return g;
    }
    if (!degrade) return this.teinte(fond!);
    const g = this.ctx.createLinearGradient(x, y, x + l, y + h);
    for (const [part, couleur] of degrade) g.addColorStop(part, this.teinte(couleur));
    return g;
  }
  aplat(p: Path2D, couleur: string): void { this.ctx.fillStyle = this.teinte(couleur); this.ctx.fill(p); }
  trait(p: Path2D, couleur: string, epaisseur: number, tirets?: readonly number[]): void {
    const { ctx } = this;
    ctx.strokeStyle = this.teinte(couleur); ctx.lineWidth = epaisseur; ctx.lineCap = ctx.lineJoin = 'round';
    if (!tirets) { ctx.stroke(p); return; }
    ctx.lineCap = 'butt'; ctx.setLineDash([...tirets]); ctx.stroke(p); ctx.setLineDash([]);
  }
  /** La lumière sur le bord d'un aplat, au dedans. */
  private lisere(p: Path2D, regle: CanvasFillRule): void {
    if (!this.lumiere.lisere) return;
    const [couleur, cote] = this.lumiere.lisere, { ctx } = this;
    dans(ctx, () => { ctx.clip(p, regle); ctx.translate(-cote * this.sens * 0.9, 0.6); ctx.strokeStyle = melange(couleur, couleur, 0, 0.6); ctx.lineWidth = 1.2; ctx.stroke(p); });
  }
}

/** L'arme de la main droite de `corps`, sous la `lumiere`, en objet qu'une main tient, qu'on lance ou qui repose ; `plusBas` :
 *  de combien la main glisse vers le bout du manche. */
export const armeEnMain = (corps: Corps, lumiere: Lumiere = {}, plusBas = 0): Objet => (ctx) => {
  const pinceau = new Pinceau(ctx, lumiere, 1), [x, y] = corps.arme!.poing;
  dans(ctx, () => { ctx.translate(0, -plusBas); ctx.rotate(-corps.arme!.angle); ctx.translate(-x, -y); for (const q of corps.pieces) if (q.nom === 'arme-droite') for (const t of q.traces) pinceau.trace(t); });
};

/** De combien ce que tient la `main` monte dans son poing : le pied d'une arme y reste. */
const dePlus = (corps: Corps, { tient, plusBas = 0 }: Main): number => (tient === 'arme' && corps.arme ? Math.max(-0.5 * corps.arme.auDessus, Math.min(plusBas, corps.arme.sousLePoing - 3)) : plusBas);
const largeurDe = ({ vue, mince = 1, quart = 0 }: Allure) => vue === 'profil' ? mince : 1 - 0.26 * Math.abs(quart);
const baisseDuBuste = (corps: Corps, { vue, plie = 0 }: Allure) => vue === 'profil' && corps.jambes ? 0 : plie * -corps.hanche * 0.4;

function matriceDuBuste(corps: Corps, allure: Allure, [x, y] = bassinPose(corps, allure), bas = baisseDuBuste(corps, allure)): Matrice {
  const { penche = 0, souffle = 0 } = allure, s = Math.sin(penche), c = Math.cos(penche), h = corps.hanche;
  const u = 1 + souffle * 0.01, v = 1 + souffle * 0.018;
  return [c * u, s * u, -s * v, c * v, x + h * s * v, y + bas + h * (1 - c * v)];
}

function enScene({ x, y, echelle }: Place, allure: Allure, haut: number, [u, v]: Point): Point {
  return [x + u * largeurDe(allure) * echelle * (allure.versLaGauche ? -1 : 1), y + (v - haut) * echelle];
}

/** L'axe de l'arme, le poing à l'origine et la pointe vers le haut. */
function axeEnMain(corps: Corps, [x, y]: Point, tenue: Main): Matrice {
  const { angle = 0, court = 1 } = tenue, s = Math.sin(angle), c = Math.cos(angle), g = dePlus(corps, tenue) * court;
  return [c, s, -s * court, c * court, x + s * g, y - c * g];
}

function matriceDeLArme(corps: Corps, [x, y]: Point, main: Point, tenue: Main): Matrice {
  const a = corps.arme!.angle, s = Math.sin(a), c = Math.cos(a);
  return composee(axeEnMain(corps, main, tenue), [c, -s, s, c, -x * c - y * s, x * s - y * c]);
}

/** Le bouclier de profil repose sur l'avant-bras, entre poing et coude. */
function poseDuBouclier({ main, coude }: BrasPose, penche: number): Matrice {
  const angle = -0.6 * penche, c = Math.cos(angle), s = Math.sin(angle);
  return [0.74 * c, 0.74 * s, -s, c, main[0] * 0.7 + coude[0] * 0.3, main[1] * 0.7 + coude[1] * 0.3];
}

/** La partie haute du bouclier tournée vers le coup. */
export function bouclierEnScene(donne: Corps, place: Place, allure: Allure): Point | null {
  const corps = vuA(donne, allure), ecu = allure.vue === 'profil' && corps.pieces.find((piece) => piece.nom === 'bouclier');
  if (!ecu) return null;
  const bras = brasPoses(corps, allure)![0], bouclier = composee(matriceDuBuste(corps, allure), poseDuBouclier(bras, allure.penche ?? 0));
  return enScene(place, allure, hauteurDuCorps(corps, allure), parLaMatrice(bouclier, 0.38 * ecu.boite[2], -0.16 * ecu.boite[3]));
}

/** Le fléau pend au bout du manche, jusqu’à ce que sa boule rencontre le sol. */
function poseDuFleau(corps: Corps, allure: Allure, q: PieceDuCorps, tenue: Main, arme: Matrice, haut: number) {
  const { attache: [ax, ay], angle: dessine, long } = corps.arme!.fleau!;
  const [x, y] = parLaMatrice(arme, ax, ay), sol = haut - y, voulu = tenue.balance ?? 0;
  const sens = Math.abs(voulu) > 0.9 ? Math.sign(voulu) : x < parLaMatrice(arme, ...q.pivot)[0] ? -1 : 1;
  const balance = long * Math.cos(voulu) > sol ? sens * Math.acos(borne(sol / long)) : voulu;
  const boule = centre(q.traces.filter((t) => t.arme === 'boule').map((t) => t.boite).reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a)));
  const rotation = Math.PI / 2 - balance - dessine - (allure.penche ?? 0) - ((tenue.angle ?? 0) - corps.arme!.angle);
  const c = Math.cos(rotation), s = Math.sin(rotation);
  const chaine: Matrice = [c, s, -s, c, ax * (1 - c) + ay * s, ay * (1 - c) - ax * s];
  return { chaine, boule };
}

/** Le centre de la boule tel qu’il est peint. */
export function bouleEnScene(donne: Corps, place: Place, allure: Allure): Point {
  const corps = vuA(donne, allure), q = corps.pieces.find((piece) => piece.nom === 'arme-droite')!;
  const haut = hauteurDuCorps(corps, allure), tenue = allure.mains![1], main = brasPoses(corps, allure)![1].main;
  const arme = composee(matriceDuBuste(corps, allure), matriceDeLArme(corps, q.pivot, main, tenue));
  const { chaine, boule } = poseDuFleau(corps, allure, q, tenue, arme, haut);
  return enScene(place, allure, haut, parLaMatrice(composee(arme, chaine), ...boule));
}

/** Où est à l'écran la main `i` de `corps`, à sa place et à l'`allure`. */
export function mainEnScene(donne: Corps, { x, y, echelle }: Place, allure: Allure, i: Cote): Point {
  const corps = vuA(donne, allure);
  const { vue = 'face', quart = 0, versLaGauche = false, plie = 0, penche = 0 } = allure, [X, Y] = brasPoses(corps, allure)![i].main, [bx, by] = bassinPose(corps, allure);
  const profil = vue === 'profil', bas = profil && corps.jambes ? 0 : plie * -corps.hanche * 0.4, s = Math.sin(penche), k = Math.cos(penche), dy = Y - corps.hanche;
  return [x + (bx + X * k - dy * s) * echelle * (versLaGauche ? -1 : 1) * (profil ? 1 : 1 - 0.26 * Math.abs(quart)), y + (by + corps.hanche + X * s + dy * k + bas - hauteurDuCorps(corps, allure)) * echelle];
}

/** La main de `corps` posée au point `[px, py]` de la scène, ou aussi près que son bras le permet, et ce qu'elle y tient,
 *  penché de `angle` depuis la verticale de l'écran. */
export function mainAuPoint(donne: Corps, { x, y, echelle }: Place, allure: Allure, [px, py]: Point, angle = 0): Main {
  const corps = vuA(donne, allure);
  const { vue = 'face', quart = 0, versLaGauche = false, plie = 0, penche = 0 } = allure, [bx, by] = bassinPose(corps, allure), sens = versLaGauche ? -1 : 1;
  const profil = vue === 'profil', bas = profil && corps.jambes ? 0 : plie * -corps.hanche * 0.4, s = Math.sin(penche), k = Math.cos(penche);
  const u = ((px - x) * sens) / echelle / (profil ? 1 : 1 - 0.26 * Math.abs(quart)) - bx, v = (py - y) / echelle - by - corps.hanche - bas + hauteurDuCorps(corps, allure);
  return { ou: [u * k + v * s, corps.hanche - u * s + v * k], angle: angle * sens - penche };
}

/** Où est à l'écran la bouche de `corps`, à sa place et à l'`allure` ; `null` sans visage. */
export function boucheEnScene(donne: Corps, { x, y, echelle }: Place, allure: Allure): Point | null {
  const corps = vuA(donne, allure), tete = corps.pieces.find(({ nom }) => nom === 'tete'), { penche = 0, hoche = 0, versLaGauche = false } = allure, [bx, by] = bassinPose(corps, allure);
  if (!corps.bras) {
    const machoire = corps.pieces.find((q) => q.nom === 'machoire');
    if (!machoire) return null;
    const [u, v, l, h] = machoire.boite, [X, Y] = parLaMatrice(poseDeLaBete(corps, allure)(machoire), u + 0.9 * l, v + 0.2 * h);
    const largeur = allure.vue === 'profil' ? allure.mince ?? 1 : 1 - 0.26 * Math.abs(allure.quart ?? 0);
    return [x + X * largeur * echelle * (versLaGauche ? -1 : 1), y + (Y - hauteurDuCorps(corps, allure)) * echelle];
  }
  if (!tete || !corps.visage?.bouche) return null;
  const [mx, my] = centre(corps.visage.bouche), [px, py] = tete.pivot, u = mx - px, v = my - py;
  const X = px + u * Math.cos(hoche) - v * Math.sin(hoche), dy = py + u * Math.sin(hoche) + v * Math.cos(hoche) - corps.hanche, s = Math.sin(penche), k = Math.cos(penche);
  return [x + (bx + X * k - dy * s) * echelle * (versLaGauche ? -1 : 1), y + (by + corps.hanche + X * s + dy * k - hauteurDuCorps(corps, allure)) * echelle];
}

/** Le regard de `corps` vers le point `cible` de la scène, sa tête à l'`allure` : où vont ses pupilles. */
export function regardVers(donne: Corps, { x, y, echelle }: Place, allure: Allure, [cx, cy]: Point): Point {
  const corps = vuA(donne, allure), oeil = corps.visage?.yeux[0], { penche = 0, hoche = 0, versLaGauche = false } = allure, [bx, by] = bassinPose(corps, allure);
  if (!oeil) return [0, 0];
  const [ox, oy] = centre(oeil), s = Math.sin(penche), k = Math.cos(penche), dy = oy - corps.hanche, sens = versLaGauche ? -1 : 1;
  const u = ((cx - x) * sens) / echelle - (bx + ox * k - dy * s), v = (cy - y) / echelle - (by + corps.hanche + ox * s + dy * k - hauteurDuCorps(corps, allure)), a = Math.atan2(v, u) - penche - hoche;
  return [Math.max(-1, Math.cos(a)), Math.max(-1, Math.min(1, 1.5 * Math.sin(a)))];
}

/** Par-dessus ce qu'il serre, la main du fond de `corps`, `i` 0, ou tout le bras qu'il a du côté de qui regarde, `i` 1. */
export function peindreLaMain(ctx: Toile, donne: Corps, place: Place, allure: Allure, i: 0 | 1, lumiere: Lumiere = {}): void {
  peindreActeur(ctx, donne, place, allure, lumiere, i);
}

/** Par-dessus qui il frappe, l'arme de `corps` et le bras qui l'abat. */
export function peindreSonArme(ctx: Toile, donne: Corps, place: Place, allure: Allure): void {
  peindreActeur(ctx, donne, place, allure, {}, 'arme');
}

/** Où est à l'écran ce que tient la main droite de `corps`, à `loin` unités au-dessus du poing. */
export function surLArme(corps: Corps, place: Place, allure: Allure, loin: number): Point {
  return pointDeLArme(corps, place, allure, loin, 0);
}

function pointDeLArme(donne: Corps, place: Place, allure: Allure, loin: number, travers: number): Point {
  const corps = vuA(donne, allure), main = brasPoses(corps, allure)![1].main;
  const axe = composee(matriceDuBuste(corps, allure), axeEnMain(corps, main, allure.mains![1]));
  return enScene(place, allure, hauteurDuCorps(corps, allure), parLaMatrice(axe, travers, -loin));
}

/** La bouche du canon au bout de l’arme, décalée de l’axe du poing sur un pistolet. */
export function boucheDuCanon(corps: Corps, place: Place, allure: Allure): Point {
  const arme = corps.arme!, piece = corps.pieces.find((q) => q.nom === 'arme-droite')!;
  const canon = piece.traces.find((t) => t.arme === 'canon');
  if (!canon) return surLArme(corps, place, allure, arme.auDessus);
  const [hx, hy] = arme.poing, [cx, cy] = centre(canon.boite), s = Math.sin(arme.angle), c = Math.cos(arme.angle);
  const travers = (cx - hx) * c + (cy - hy) * s;
  const bout = Math.max(...piece.traces.flatMap((t) => t.lignes.flatMap((l) => l.points.map(([x, y]) => (x - hx) * s - (y - hy) * c))));
  return pointDeLArme(corps, place, allure, bout, travers);
}

/** Une main ouverte, le poignet à l'origine, les doigts vers le haut, et les plis de sa paume ; à la taille des poings. */
const PAUME = 'M-2.6,1.2C-3,-.6 -3.6,-2.6 -3.6,-4.2L-4.5,-7.2Q-4.7,-8.4 -3.7,-8.5Q-2.9,-8.5 -2.7,-7.5L-2,-5.7L-2.2,-9.3Q-2.1,-10.4 -1.2,-10.4Q-.4,-10.4 -.3,-9.3L-.1,-5.9L.2,-9.8Q.3,-10.9 1.2,-10.8Q2,-10.7 1.9,-9.6L1.6,-5.8L2.7,-8.6Q3.1,-9.6 3.9,-9.3Q4.6,-9 4.3,-8L3.3,-4.2Q3.4,-3.5 4,-3.8L5.5,-5.3Q6.4,-6 7,-5.3Q7.4,-4.6 6.7,-3.7L4.7,-1.5Q3.2,-.2 2.7,1.2Z';
const PLIS = 'M3.1,-3.7Q1.4,-2.8 1.5,-.4M-2.6,-3.9Q-.6,-4.7 1.6,-4.2';

/** Où commence une botte sous une robe, en part de la hauteur de hanche ; la demi-largeur d'une robe à la taille. */
const BOTTE = 0.22, A_LA_TAILLE = 8.4;
const NOMS = ['gauche', 'droite'] as const;
type Cote = 0 | 1;
const coteDe = (nom: string): Cote => (nom.endsWith('gauche') ? 0 : 1);
const luminance = (couleur: string) => [1, 3, 5].reduce((s, i) => s + parseInt(couleur.slice(i, i + 2), 16), 0) / 765;

const peaux = new WeakMap<Corps, ReadonlySet<string>>();
/** Les couleurs dont la peau de `corps` est peinte. */
const peauxDe = (corps: Corps): ReadonlySet<string> => {
  let les = peaux.get(corps);
  if (!les) peaux.set(corps, les = new Set(corps.pieces.flatMap((q) => q.traces).flatMap((t) => (t.matiere === 'peau' && t.fond ? [t.fond] : []))));
  return les;
};

/** Peint `corps` à sa place, à l'`allure`, sous la `lumiere`. */
export function peindreActeur(ctx: Toile, donne: Corps, { x, y, echelle }: Place, allure: Allure, lumiere: Lumiere = {}, seule?: 0 | 1 | 'arme'): void {
  const corps = vuA(donne, allure);
  const { vue = 'face', versLaGauche = false, quart = 0, penche = 0, hoche = 0, roule = 0, plie = 0, traine = 0, ourlet = traine, souleve = 0, mains, visage = {}, coiffe, plume, tete = quart } = allure;
  const sens = versLaGauche ? -1 : 1, clair = new Pinceau(ctx, lumiere, sens, peauxDe(corps)), haut = hauteurDuCorps(corps, allure), bassin = bassinPose(corps, allure);
  const p = phaseDe(corps, allure.marche), m = allure.marche?.ampleur ?? 0, dos = vue === 'dos', profil = vue === 'profil';
  /** De quel côté il se tourne et de combien : ses traits y glissent, sa poitrine comme son visage. */
  const cote = (dos ? -1 : 1) * (profil ? 1 : quart), glisse = 3.4 * cote, tour = QUART_DE_TOUR * cote, demi = corps.largeur / 2, bras = brasPoses(corps, allure), jambes = profil ? jambesDeProfil(corps, allure) : null;
  /** De combien le buste descend sur les genoux pliés ; de profil, les jambes pliées le portent. */
  const bas = baisseDuBuste(corps, allure), tasse = 1 - bas / -corps.hanche, buste = matriceDuBuste(corps, allure, bassin, bas);
  const les = (choix: (nom: string) => boolean) => corps.pieces.filter((q) => choix(q.nom)), la = (nom: string) => les((q) => q === nom);

  const auBuste = (f: () => void) => dans(ctx, () => {
    ctx.transform(...buste);
    f();
  });
  /** Une pièce du tronc, tournée avec lui ; de dos, ses seuls aplats. */
  const duTronc = (q: PieceDuCorps, pinceau = clair) => auBuste(() => {
    if (q.range && allure.marche?.pivote && donne.deCote) {
      const range = donne.deCote.pieces.find((piece) => piece.range === q.range || (q.range === 'carquois' && piece.nom === 'carquois')) ?? q;
      /** Pendant la volte, le dessin de face regarde à l'inverse de celui de trois quarts. */
      ctx.scale(-allure.marche.pivote.profil, 1);
      for (const t of range.traces) pinceau.trace(t);
      return;
    }
    for (const t of q.traces) {
      if (dos && q.nom !== 'dos' && !(t.large > 0.5 && t.haut > 0.4)) continue;
      pinceau.trace(t, cheminTourne(t, demi, tour));
    }
  });
  /** La tête en bas, ses plumes se couchent derrière son chapeau. */
  const aLEnvers = adoucie(borne(-1.4 * Math.cos(penche + hoche + roule)));
  /** Quand sa tête devance le corps qui se retourne, elle est encore de face, ou déjà de trois quarts, quand il ne l'est pas. */
  const deTete = !donne.deCote || dos || allure.tete === undefined ? corps : Math.abs(allure.tete) < 1 ? donne : donne.deCote, versOu = deTete !== donne && allure.tete === -1 ? -1 : 1;
  const laTete = () => la('tete').forEach(({ pivot: cou }, i) => { const q = deTete.pieces.filter(({ nom }) => nom === 'tete')[i]; auBuste(() => { tourne(ctx, cou, hoche); ctx.translate(...cou); ctx.scale(versOu, 1); ctx.translate(-q.pivot[0], -q.pivot[1]); peindreLaTete(clair, deTete, q, visage, deTete.epaules ? 0 : 3.74 * (deTete === donne ? tete : 1) * (dos ? -1 : 1), dos, (1.3 * couche - 0.5 * ourlet) * (1 - aLEnvers) - 2.7 * aLEnvers - m * (0.05 + 0.09 * Math.sin(2 * p - 1.2) + 0.12 * course(corps, allure.marche)), deTete === donne ? plume : undefined); if (coiffe) coiffer(ctx, deTete, q, coiffe, glisse * 0.3); }); });

  const surLOs = ({ de, vers, tourne: angle, longueur, angle: auRepos }: Os) => {
    ctx.translate(...vers); ctx.rotate(angle); ctx.scale(longueur, 1); ctx.rotate(-auRepos); ctx.translate(-de[0], -de[1]);
  };
  /** Les branches `t` d'une arbalète tenue en `poing`, vues de côté : presque droites, dans l'axe du fût. */
  const parLaTranche = ([x, y]: Point, t: TraceDuCorps, pinceau: Pinceau, lache = 0) => dans(ctx, () => { const a = corps.arme!.angle; ctx.translate(x, y); ctx.rotate(a); ctx.scale(0.34, 1); ctx.rotate(-a); ctx.translate(-x, -y); if (t.arme === 'tendue') { const [b, noix, c] = t.lignes[0].points; pinceau.trace(t, new Path2D(`M${b.join()}L${noix[0] + ((b[0] + c[0]) / 2 - noix[0]) * lache},${noix[1] + ((b[1] + c[1]) / 2 - noix[1]) * lache}L${c.join()}`)); } else pinceau.trace(t); });
  /** La chaîne et la boule d'un fléau, pendues au bout de son manche dans le repère de l'arme : à l'aplomb, à son balancement près, et posées au sol, devant le manche, plutôt que dessous. */
  const cePend = (q: PieceDuCorps, { attache: [ax, ay] }: NonNullable<NonNullable<Corps['arme']>['fleau']>, arme: Matrice, tenue: Main, pinceau: Pinceau) => {
    const { chaine, boule: [bx, by] } = poseDuFleau(corps, allure, q, tenue, composee(buste, arme), haut);
    dans(ctx, () => {
      ctx.transform(...chaine);
      for (const t of q.traces) if (t.arme === 'chaine') pinceau.trace(t, t.lignes[0].close ? undefined : new Path2D(`M${ax},${ay}L${bx},${by}`)); else if (t.arme === 'boule') pinceau.trace(t);
    });
  };
  /** La pièce `q` du bras `i`, sur son os. */
  const duBras = (q: PieceDuCorps, i: Cote, pinceau: Pinceau) => {
    if (!bras || !mains) { for (const t of q.traces) pinceau.trace(t); return; }
    const { haut: os, bas: suivant, main } = bras[i], { tient, angle = 0 } = i || !aDeuxMains ? mains[i] : { ...mains[1], tient: 'hampe' as const }, repos = corps.bras![i];
    if (q.nom.startsWith('arme')) { if (tient !== 'arme') return; }
    if (/^(main|arme)/.test(q.nom)) {
      const doigts = mains[i].doigts ?? (corps.epaules && !tient ? 'laches' : undefined);
      if (doigts && q.nom.startsWith('main')) {
        if (q.traces[0] !== la(q.nom)[0].traces[0]) return;
        dans(ctx, () => { ctx.translate(...main); ctx.rotate(mains?.[i].angle === undefined ? suivant.tourne : angle); peindreLesDoigts(pinceau, doigts, peauDeLaMain(corps, i), tailleDuPoing(q)); });
        return;
      }
      if (tient === 'paume') return;
      if (tient && tient !== 'corde' && !alArc && q.nom.startsWith('main')) { if (q === la(q.nom)[0]) peindreLePoing(pinceau, corps, i, main, typeof tient === 'function' && tient.pend ? suivant.tourne : angle, bras[i].coude); return; }
      dans(ctx, () => {
        if (q.nom === 'arme-gauche') { ctx.translate(...main); ctx.rotate(angle); if (q.boite[0] + q.boite[2] / 2 < q.pivot[0]) ctx.scale(-1, 1); ctx.translate(-q.pivot[0], -q.pivot[1]); for (const t of q.traces) pinceau.trace(t); return; }
        const arme = q.nom.startsWith('arme') ? matriceDeLArme(corps, q.pivot, main, mains[i]) : null;
        if (arme) ctx.transform(...arme);
        else { ctx.translate(...main); ctx.rotate(suivant.tourne - suivant.angle); ctx.translate(-repos.poignet[0], -repos.poignet[1]); }
        for (const t of q.traces) if ((t.arme === 'carreau' && mains[i].parti) || (arme && corps.arme!.fleau && (t.arme === 'chaine' || t.arme === 'boule'))) continue; else if (profil && (t.arme === 'branches' || t.arme === 'tendue')) parLaTranche(q.pivot, t, pinceau, mains[i].lache); else pinceau.trace(t);
        if (arme && corps.arme!.fleau) cePend(q, corps.arme!.fleau, arme, mains[i], pinceau);
      });
      return;
    }
    const immobile = Math.abs(Math.sin((os.tourne - os.angle) / 2)) < 0.06;
    dans(ctx, () => { surLOs(q.nom.startsWith('avant') ? suivant : os); for (const t of q.traces) if (!t.raccord || immobile) pinceau.trace(t); });
  };
  const lObjet = (i: Cote, pinceau: Pinceau) => {
    const tient = mains?.[i].tient;
    if (!bras || !tient || tient === 'arme' || tient === 'hampe' || tient === 'corde') return;
    dans(ctx, () => {
      ctx.translate(...bras[i].main); ctx.rotate(mains[i].angle ?? 0); ctx.translate(0, -(mains[i].plusBas ?? 0));
      if (tient !== 'paume') { tient(ctx); return; }
      ctx.scale(i ? -1 : 1, 1);
      const paume = cheminDeTexte(PAUME);
      pinceau.aplat(paume, peauDeLaMain(corps, i)); pinceau.trait(paume, ENCRE_DES_FIGURINES, 0.8);
      if (!dos) { ctx.globalAlpha = 0.45; pinceau.trait(cheminDeTexte(PLIS), ENCRE_DES_FIGURINES, 0.5); ctx.globalAlpha = 1; }
    });
  };
  /** L'arc dans la main libre de qui tire, et sa corde s'il ne la tend pas. */
  const alArc = !!corps.arme?.corde && mains?.[0].tient === 'arme', tendu = alArc && mains![1].tient === 'corde';
  /** Un arc bandé plie : ses branches reculent vers la main qui tire et se rapprochent, sa corde se tend. `tire` : de combien la corde quitte son repos. */
  const tire = (() => { if (!tendu) return 0; const { angle, poing: [px, py], corde } = corps.arme!, [[x1, y1], [x2, y2]] = corde!, a = (mains![0].angle ?? 0), [X, Y] = bras![0].main, [mx, my] = bras![1].main, large = (x: number, y: number, t: number) => x * Math.cos(t) + y * Math.sin(t); return large(mx - X, my - Y, a) - large((x1 + x2) / 2 - px, (y1 + y2) / 2 - py, angle); })();
  const bande = ([x, y]: Point): Point => {
    if (!tire) return [x, y];
    const { angle: t, poing: [px, py], corde } = corps.arme!, [s, k] = [Math.sin(t), Math.cos(t)], [[x1, y1]] = corde!, bout = Math.abs((y1 - py) * k - (x1 - px) * s) || 1, l = (y - py) * k - (x - px) * s, w = (x - px) * k + (y - py) * s, part = Math.min(1.1, Math.abs(l) / bout) ** 2, recule = 0.24 * tire, reste = Math.min(0.8, Math.abs(tire - recule) / bout), L = l * (1 - 0.5 * part * (1 - Math.sqrt(1 - reste ** 2))), W = w + recule * part;
    return [px + W * k - L * s, py + W * s + L * k];
  };
  /** Où va le point `p` de l'arc. */
  const surLArc = (p: Point): Point => { const [x, y] = bande(p), a = (mains![0].angle ?? 0) - corps.arme!.angle, [px, py] = corps.arme!.poing, [X, Y] = bras![0].main, s = Math.sin(a), k = Math.cos(a); return [X + (x - px) * k - (y - py) * s, Y + (x - px) * s + (y - py) * k]; };
  const lArc = (pinceau: Pinceau) => dans(ctx, () => {
    const [X, Y] = bras![0].main, [px, py] = corps.arme!.poing;
    ctx.translate(X, Y); ctx.rotate((mains![0].angle ?? 0) - corps.arme!.angle); ctx.translate(-px, -py);
    for (const q of la('arme-droite')) for (const t of q.traces) if (t.arme !== 'corde') pinceau.trace(t, tire ? cheminPlie(t, bande) : undefined); else if (!tendu) clair.trace(t);
  });
  /** La corde tirée jusqu'à sa main, et la flèche qu'elle porte, qui dépasse l'arc. */
  const laCorde = () => {
    if (!tendu) return;
    const [haut, bas] = corps.arme!.corde!.map(surLArc), [[x, y], [X, Y]] = [bras![1].main, bras![0].main], corde = new Path2D(`M${haut.join()}L${x},${y}L${bas.join()}`), brin = la('arme-droite').flatMap((q) => q.traces).find((t) => t.arme === 'corde')!;
    clair.trait(corde, brin.trait!, brin.epaisseur);
    dans(ctx, () => { ctx.translate(x, y); ctx.rotate(Math.atan2(X - x, y - Y)); flecheDe(Math.max(LONGUEUR_DE_FLECHE, Math.hypot(X - x, Y - y) + 9))(ctx); });
  };
  /** Une main ; d'un avant-bras nu, sa peau va jusqu'à elle sans trait au poignet, et le poignet qui sort d'une manche rejoint sa main ouverte. */
  const leGant = (i: Cote, pinceau: Pinceau) => {
    const pieces = la(`main-${NOMS[i]}`), peau = peauDeLaMain(corps, i);
    for (const q of pieces) duBras(q, i, pinceau);
    if (!bras || !pieces.length || !corps.epaules) return;
    const nu = plusGrandAplat(corps, `avant-bras-${NOMS[i]}`) === peau;
    if (!nu && (mains?.[i].tient || !auPoignetNu(corps, i, peau))) return;
    const { coude: [cx, cy], main: [x, y] } = bras[i], l = Math.hypot(x - cx, y - cy) || 1, [u, v] = [(x - cx) / l, (y - cy) / l], k = tailleDuPoing(pieces[0]);
    const poignet = (de: number, a: number) => new Path2D(`M${x - de * k * u},${y - de * k * v}L${x - a * k * u},${y - a * k * v}`);
    if (!nu) pinceau.trait(poignet(5.6, 2), ENCRE_DES_FIGURINES, 3.2 * k + 1.8);
    pinceau.trait(poignet(nu ? 4.2 : 6, 0.6), peau, 3 * k);
  };
  const leBrasNu = (i: Cote, pinceau: Pinceau) => { for (const q of les((nom) => /^(bras|avant-bras)-/.test(nom) && coteDe(nom) === i)) duBras(q, i, pinceau); };
  /** Une main, son arme et son objet sous les doigts. */
  const laMain = (i: Cote, pinceau: Pinceau) => {
    if (alArc && !i) lArc(pinceau);
    for (const q of la(`arme-${NOMS[i]}`)) duBras(q, i, i ? pinceau : clair);
    lObjet(i, pinceau);
    leGant(i, pinceau);
  };
  /** Un bras entier, de l'épaule à ce que tient sa main. */
  const leBras = (i: Cote, pinceau: Pinceau) => auBuste(() => { leBrasNu(i, pinceau); laMain(i, pinceau); });
  /** Ses deux mains sur une hampe : ce qu'il tient passe devant lui, entre ses deux bras. */
  const aDeuxMains = mains?.[0].tient === 'hampe';
  const leBouclier = () => { for (const q of la('bouclier')) auBuste(() => dans(ctx, () => {
    if (bras) { const { coude, bas: os } = bras[0]; ctx.translate(...coude); ctx.rotate((os.tourne - os.angle) / 2); ctx.translate(-corps.bras![0].coude[0], -corps.bras![0].coude[1]); }
    for (const t of q.traces) clair.trace(t);
  })); };

  /** Dans une volte, le genou s'ouvre vers le dehors entre la hanche et la botte. */
  const laJambe = (q: PieceDuCorps) => dans(ctx, () => {
    const i = coteDe(q.nom), pas = p + (i ? Math.PI : 0), [hx, hy] = corps.jambes ? corps.jambes[i].hanche : q.pivot;
    const leve = 3.8 + (allure.marche?.pivote ? -corps.hanche * 0.32 * plie : 0);
    ctx.scale(1 + plie * 0.1, tasse); ctx.translate(hx, hy); ctx.rotate(allure.marche?.pivote && Math.cos(pas) <= 0 ? 0 : -Math.sin(pas) * m * 0.16 * (i ? 1 : -1)); ctx.translate(-hx, -hy - Math.max(0, Math.cos(pas)) * leve * m);
    const jambe = allure.marche?.pivote && plie ? corps.jambes?.[i] : undefined;
    const pli = jambe && (([x, y]: Point): Point => {
      const genou = jambe.genou[1], cheville = jambe.cheville[1];
      const part = borne(y < genou ? (y - hy) / (genou - hy) : (cheville - y) / (cheville - genou));
      return [x + (i ? 1 : -1) * -corps.hanche * 0.48 * plie * part, y];
    });
    for (const t of q.traces) if (!dos || t.large >= 0.3 || t.haut >= 0.15) clair.trace(t, pli ? cheminPlie(t, pli) : undefined);
  });
  const laRobe = (q: PieceDuCorps) => dans(ctx, () => {
    const balance = Math.sin(p) * 0.07 * m;
    ctx.translate(...bassin);
    ctx.scale(1 + plie * 0.14, tasse); ctx.transform(1, 0, balance, 1, -balance * corps.hanche, 0);
    for (const t of q.traces) clair.trace(t, cheminTourne(t, demi, tour));
  });
  /** Une jambe que sa robe cache n'est pas dessinée : ses os, de la hanche à la cheville, à son épaisseur. */
  const sesOs = ({ hanche, genou, cheville, unite }: Jambe): Point[] => ([[hanche, genou], [genou, cheville]] as const).flatMap(([de, a]) => Array.from({ length: 9 }, (_, k) => k / 8).flatMap((k) => [-4.5, 4.5].map((e): Point => [entre(de[0], a[0], k) + e * unite, entre(de[1], a[1], k)])));
  /** Les deux bords, à chaque hauteur de `Y`, d'une étoffe qui couvre ses jambes `posees` au-dessus des bottes ; `libre` les donne
   *  quand rien ne la pousse. Poussée par un genou, elle ne revient sous lui qu'à demi. */
  const autourDesJambes = (posees: readonly [JambePosee, JambePosee], Y: readonly (readonly [arriere: number, avant: number])[], libre: (i: number) => readonly [number, number]): [number, number][] => {
    const membres = jambesJouees(corps).flatMap((J, i) => [...(corps.robe ? sesOs(J) : []), ...J.traces.flatMap((t) => t.lignes.flatMap((l) => l.points)).filter(([, y]) => y < BOTTE * corps.hanche)].map(posees[i].ou)), pas = Math.max(...Y.slice(1).map(([a, b], i) => Math.max(Math.abs(a - Y[i][0]), Math.abs(b - Y[i][1]))));
    let [g, d] = [0, 0];
    return Y.map((bords, i) => {
      const [g0, d0] = libre(i), [G, D] = bords.map((y) => membres.filter((q) => Math.abs(q[1] - y) < pas).map(([x]) => x));
      g = Math.min(g * 0.8, ...G.map((x) => x - 1.6 - g0)); d = Math.max(d * 0.8, ...D.map((x) => x + 1.6 - d0));
      return [g0 + g, d0 + d];
    });
  };
  const lesJambesDeProfil = ([loin, pres]: readonly [JambePosee, JambePosee]) => {
    const [duFond, duDevant] = jambesJouees(corps), peinte = (J: Jambe, { ou }: JambePosee, pinceau: Pinceau) => { for (const t of J.traces) pinceau.trace(t, cheminPlie(t, ou)); };
    peinte(duFond, loin, clair.aLOmbre); peinte(duDevant, pres, clair);
    if (!corps.robe) return;
    /** L'étoffe couvre les deux jambes, de la plus avancée à la plus reculée, et flotte avec la foulée ; ses bottes en sortent. */
    const { largeurs, traces } = corps.robe, h = corps.hanche, n = largeurs.length - 1, court = course(corps, allure.marche) * m;
    const haut = h + bassin[1], bords = autourDesJambes([loin, pres], Array.from({ length: n + 1 }, (_, i): [number, number] => [haut * (1 - i / n), haut * (1 - i / n)]), () => [bassin[0] - A_LA_TAILLE, bassin[0] + A_LA_TAILLE]);
    const ou = ([X, Y]: Point): Point => {
      const d = Math.max(0, Math.min(1, 1 - Y / h)), e = d * n, i = Math.min(n - 1, Math.floor(e)), k = e - i, n0 = Math.max(-1, Math.min(1, X / (largeurs[i] + (largeurs[i + 1] - largeurs[i]) * k))), v = n0 + tour * Math.max(0, 1 - n0 ** 2);
      const [g, r] = [0, 1].map((c) => bords[i][c] + (bords[i + 1][c] - bords[i][c]) * k);
      return [g + ((v + 1) / 2) * (r - g) + d * m * (1.5 * Math.sin(2 * p + 2.4 * v) - 1.2), Y + bassin[1] * (1 - d) - d * (m * (1.2 * Math.abs(Math.sin(p)) + 0.9 * Math.sin(2 * p + 3.1 * v + 1)) + 6 * court * d)];
    };
    for (const t of traces) clair.trace(t, cheminPlie(t, ou));
  };
  const leBasDuCorps = () => {
    if (jambes) lesJambesDeProfil(jambes);
    for (const q of les((nom) => estUneJambe(nom) || nom === 'robe' || nom === 'bassin')) {
      if (jambes && q.nom !== 'bassin') continue;
      (estUneJambe(q.nom) ? laJambe : laRobe)(q);
    }
  };
  const DU_TRONC = (nom: string) => !/bras-|main-|arme-|^robe$|^bassin$|^tete$|^bouclier$/.test(nom) && !estUneJambe(nom);

  const deProfil = () => {
    const largeur = corps.largeur, ombre = clair.aLOmbre;
    /** L'épaulière de chaque côté va avec son bras. */
    const lEpauliere = (i: Cote, pinceau: Pinceau) => { for (const q of la('epaules')) auBuste(() => {
      const [de, vers] = [corps.bras![i].epaule[0], bras?.[i].epaule[0] ?? corps.bras![i].epaule[0]];
      ctx.translate(vers - de * 1.2 - 2 * (1 - i), 0); ctx.beginPath(); ctx.rect(i ? 0 : -60, -300, 60, 500); ctx.clip();
      for (const t of q.traces) pinceau.trace(t);
    }); };
    /** Ce qu'il porte au dos pend de l'épaule, d'aplomb quand il se penche, au-dessus du sol, et traîne derrière son élan. */
    for (const q of la('dos')) auBuste(() => {
      const [x0, y0, l, h] = q.boite, X = x0 + l / 2, tombe = Math.cos(penche);
      ctx.translate(-largeur * 0.16, y0); ctx.rotate(-0.75 * penche * tombe + 0.7 * traine);
      ctx.scale(0.85, tombe < 0.3 ? 1 : Math.min(1, (-y0 - 2 - bassin[1] - Math.abs(Math.sin(penche)) * -corps.hanche * 0.25) / h)); ctx.translate(-X * 0.15, -y0);
      for (const t of q.traces) clair.trace(t);
    });
    /** Un bras du fond qui ramène son objet devant le corps, ou le couche vers lui, passe devant. */
    const devant = !!mains?.[1].tient && mains[1].tient !== 'arme' && !mains[1].derriere && (bras![1].main[0] < largeur * 0.3 || (mains[1].angle ?? 0) < -1);
    if (aDeuxMains) { auBuste(() => leBrasNu(1, ombre)); lEpauliere(1, ombre); } else if (!devant) { leBras(1, ombre); lEpauliere(1, ombre); }
    leBasDuCorps();
    dans(ctx, () => { ctx.scale(0.8, 1); for (const q of les((nom) => DU_TRONC(nom) && nom !== 'dos' && nom !== 'epaules')) duTronc(q); });
    if (!corps.voute) laTete();
    if (aDeuxMains) auBuste(() => laMain(1, clair)); else if (devant) leBras(1, clair);
    leBras(0, clair); lEpauliere(0, clair); leBouclier();
    if (corps.voute) laTete();
  };
  /** De combien ses deux pieds ont quitté le sol, de 0 à 1. */
  const quitteLeSol = jambes && corps.epaules && !allure.marche ? borne(Math.min(...jambesJouees(corps).map((J, i) => J.cheville[1] - jambes[i].ou(J.cheville)[1])) / (-0.2 * corps.hanche)) : 0, enLAir = corps.robe ? quitteLeSol : 0;
  /** De combien il est ramassé sur lui-même pour rouler, de 0 à 1. */
  const enBoule = adoucie(borne((Math.PI - Math.abs(Math.PI - roule)) / 1.25));
  /** De combien il est couché, de 0 à 1, tant qu'il ne se ramasse pas ; de combien ce qui pend à sa taille suit alors son dos au lieu de pendre d'aplomb, ou enlevé du sol ; qui plonge les reins hauts le laisse pendre. */
  const deplie = roule < Math.PI ? 1 - adoucie(borne(roule / 0.45)) : 0, couche = deplie * adoucie(borne((Math.abs(penche) - 0.8) / 0.5)), plonge = penche > 0 ? adoucie(borne(((corps.hanche + bassin[1]) / corps.hanche - 0.22) / 0.3)) : 0, suitLeDos = Math.max(couche * (1 - 0.8 * plonge), deplie * enLAir);
  /** Où va le point à `dx` et `dy` de sa taille d'une étoffe qui y pend, à la part `d` de sa longueur : le haut tourne avec le buste, le bas
   *  tombe d'aplomb, raccourci à la part `court` pour ne pas traîner, et rien n'entre dans le sol. */
  const pend = (dx: number, dy: number, d: number, court: number): Point => {
    const a = penche * ((1 - d) ** 2 * (1 - suitLeDos) + suitLeDos), long = dy > 0 ? dy * entre(court, corps.robe ? 0.86 : 1, suitLeDos) : dy, s = Math.sin(a), k = Math.cos(a), x = bassin[0] + dx * k - long * s, y = Math.min(-1.2, corps.hanche + bassin[1] + dx * s + long * k);
    if (!enBoule || dy <= 0) return [x, y];
    /** Ramassé, l'étoffe s'enroule autour de ses reins et de ses jambes. */
    const b = penche - ENROULE * d, H = -corps.hanche, rayon = H * 0.16, w = dx + (dx * 0.3 - H * 0.1 - dx) * Math.min(1, 2.5 * d);
    return [x + (bassin[0] + w * Math.cos(b) - rayon * (Math.cos(b) - Math.cos(penche)) - x) * enBoule, y + (corps.hanche + bassin[1] + w * Math.sin(b) - rayon * (Math.sin(b) - Math.sin(penche)) - y) * enBoule];
  };
  /** De combien le talon qui remonte derrière emporte l'ourlet d'une robe ; à genoux, elle le couvre. */
  const ourletLeve = (posees: readonly [JambePosee, JambePosee]): number =>
    Math.max(0, ...jambesJouees(corps).map(({ genou, cheville }, i) => { const [[, gy], [cx, cy]] = [genou, cheville].map(posees[i].ou); return (cheville[1] - cy) * adoucie(borne((bassin[0] - cx) / 14)) * adoucie(borne(gy / corps.hanche / 0.25 - 0.4)); }));
  /** Une robe épouse la jambe qui se lève devant, et les deux quand il est en l'air, couché ou en boule, où ses reins l'arrondissent. Où va son bord arrière ou avant à la
   *  part `d` de sa longueur, le long de cette jambe, et de combien elle l'épouse. */
  const surSesJambes = (posees: readonly [JambePosee, JambePosee]) => {
    const devant = [Math.cos(penche), Math.sin(penche)], os = jambesJouees(corps).map(({ genou, cheville, unite }, i) => {
      const [k, c] = [genou, cheville].map(posees[i].ou), leve = Math.max(0, cheville[1] - c[1]) * adoucie(borne((Math.max(k[0], c[0]) - bassin[0] - 4) / 12));
      return { k, c, unite, leve: adoucie(borne((leve / -corps.hanche - 0.12) / 0.25)), avance: (k[0] + c[0]) * devant[0] + (k[1] + c[1]) * devant[1] };
    });
    const [arriere, avant] = os[0].avance < os[1].avance ? os : [os[1], os[0]], tout = Math.max(suitLeDos, enBoule), taille: Point = [bassin[0], corps.hanche + bassin[1]];
    /** Couché, elle couvre jusqu'au pied le plus loin des deux. */
    const loin = ({ c }: typeof avant) => c[1] * devant[0] - c[0] * devant[1], fin: Point = loin(arriere) > loin(avant) ? [entre(avant.c[0], arriere.c[0], couche), entre(avant.c[1], arriere.c[1], couche)] : avant.c;
    const bord = ({ k, c, unite }: typeof avant, sens: 1 | -1, large: number) => (d: number): Point => {
      const tire = (d * 2 - 1) * (sens > 0 ? 1 - 0.22 * avant.leve : 1), angles = [[taille, k], [k, c]].map(([[x0, y0], [x1, y1]]) => Math.atan2(y1 - y0, x1 - x0)), dela = d * 2, tibia = adoucie(borne((d - 0.35) / 0.3)), [x0, y0] = dela < 1 ? [entre(taille[0], k[0], dela), entre(taille[1], k[1], dela)] : [entre(k[0], c[0], tire), entre(k[1], c[1], tire)];
      const a = angles[0] + Math.atan2(Math.sin(angles[1] - angles[0]), Math.cos(angles[1] - angles[0])) * tibia, l = sens * entre(large, (6.4 + (sens < 0 ? 6 * enBoule : 0)) * unite, Math.min(1, dela));
      const p: Point = [x0 + Math.sin(a) * l, y0 - Math.cos(a) * l], rond = sens < 0 ? enBoule * (1 - adoucie(borne((d - 0.2) / 0.35))) : 0, reins = Math.PI * Math.min(1, d / 0.45), r = [-Math.cos(reins) * large, Math.sin(reins) * -corps.hanche * 0.24];
      return [entre(p[0], taille[0] + r[0] * devant[0] - r[1] * devant[1], rond), Math.min(-1.2, entre(p[1], taille[1] + r[0] * devant[1] + r[1] * devant[0], rond))];
    };
    const auSol = (a: number, b: number) => entre(a, b, couche), dessous = { ...arriere, k: [auSol(arriere.k[0], (taille[0] + fin[0]) / 2), auSol(arriere.k[1], (taille[1] + fin[1]) / 2)] as Point, c: [auSol(arriere.c[0], fin[0]), auSol(arriere.c[1], fin[1])] as Point };
    return { bords: (large: number) => [bord(dessous, -1, large), bord({ ...avant, c: fin }, 1, large)], poids: [tout, Math.max(tout, os[0].leve, os[1].leve)] };
  };
  /** Une jupe de mailles ou d'étoffe, du bassin au-dessus des bottes : son ourlet s'ouvre sur les genoux et s'arrête au sol. */
  const laJupe = (q: PieceDuCorps, posees: readonly [JambePosee, JambePosee]) => {
    const by = bassin[1], hy = corps.hanche, long = q.boite[1] + q.boite[3] - hy, court = Math.min(1, (-2.2 - hy - by) / long), n = 8, etoffe = corps.robe?.traces ?? q.traces, points = etoffe.flatMap((t) => t.lignes.flatMap((l) => l.points));
    const arriere = corps.robe ? ourletLeve(posees) : 0, leve = (d: number, u: number) => d ** 1.5 * arriere * (1 - u) / 2 * (1 - suitLeDos);
    const demies = Array.from({ length: n + 1 }, (_, i) => Math.max(1, ...points.filter((p) => Math.abs(p[1] - hy - (long * i) / n) < long / n).map(([x]) => Math.abs(x))));
    const libre = (i: number): [number, number] => [pend(-demies[i], (long * i) / n, i / n, court)[0], pend(demies[i], (long * i) / n, i / n, court)[0]];
    /** Une robe se tend de la taille au genou qui la pousse. */
    const pousses = autourDesJambes(posees, demies.map((_, i): [number, number] => { const y = pend(0, (long * i) / n, i / n, court)[1]; return [y - leve(i / n, -1), y - leve(i / n, 1)]; }), libre).map(([g, d], i) => [g - libre(i)[0], d - libre(i)[1]]).map((bords, i, tous) => (corps.robe && i < n ? bords.map((b, c) => (i ? Math[c ? 'max' : 'min'](b, (tous[i - 1][c] + 2 * b + tous[i + 1][c]) / 4) : 0)) : bords));
    const epouse = corps.robe && surSesJambes(posees), bords = epouse && epouse.bords(demies[0]), etalee = corps.robe ? (1 - court) * long * 0.3 * (1 - suitLeDos) : 0;
    const ou = ([px, py]: Point): Point => {
      const d = borne((py - hy) / long), e = d * n, i = Math.min(n - 1, Math.floor(e)), k = e - i, cote = px > 0 ? 1 : 0, u = Math.max(-1, Math.min(1, px / entre(demies[i], demies[i + 1], k)));
      const [x, y] = pend(px, py - hy, d, court);
      const libere: Point = [x + Math.abs(u) * entre(pousses[i][cote], pousses[i + 1][cote], k) * (1 - couche) + u * etalee * d ** 3, y - leve(d, u)];
      if (!epouse || !bords) return libere;
      const flotte = m * d ** 3, milieu = (u + 1) / 2, part = entre(milieu, 1 - (1 - milieu) ** 4, d * (epouse.poids[1] - epouse.poids[0])), poids = entre(epouse.poids[0], epouse.poids[1], part), [g, a] = bords.map((bord) => bord(d));
      const [X, Y] = [entre(libere[0], entre(g[0], a[0], part), poids), entre(libere[1], entre(g[1], a[1], part), poids)];
      return [X + flotte * (1.6 * Math.sin(2 * p + 2.4 * u) - 1), Math.min(-1.2, Y - flotte * 1.3 * (1 + Math.sin(2 * p + 5 * u)))];
    };
    for (const t of etoffe) clair.trace(t, cheminPlie(t, ou));
  };
  /** Le pan d'un manteau ouvert, du fond ou du premier plan : une étoffe qui pend de la taille, que la cuisse pousse devant, le
   *  mollet derrière, et dont l'ourlet traîne sur le pas. */
  const plisDuPan = (q: PieceDuCorps, i: Cote): ((p: Point) => Point) => {
    const [bx, by] = bassin, hy = corps.hanche, [x0, y0, l, h] = q.boite, bas = y0 + h, long = Math.min(1, (-1.5 - hy - by) / (bas - hy)), J = jambesJouees(corps)[i], X = [J.genou, J.cheville].map((a) => jambes![i].ou(a)[0] - bx);
    /** De combien la jambe la plus reculée part en arrière, par la cuisse, ou par le mollet qui l'écarte moins : son dos se couche dessus. */
    const recule = Math.max(0, ...jambesJouees(corps).flatMap(({ genou, cheville }, k) => { const [x, y] = jambes![k].ou(genou), [X_] = jambes![k].ou(cheville); return [Math.atan2(bx - x - 1.5, Math.max(1, y - hy - by)), 0.75 * Math.atan2(bx - X_ - 1.5, -hy)]; })) * i;
    /** Couché, l'étoffe s'étale au sol ; enlevé du sol, elle ne fait que ployer ; assis par terre, il la retient sous lui. */
    const loinDuSol = adoucie(borne(((hy + by) / hy - 0.22) / 0.3)), auSol = 0.72 * couche * (1 - 0.7 * loinDuSol);
    const court = m * course(corps, allure.marche), pousse = [Math.min(0, i ? 0 : Math.min(...X) + 0.1 * l) * 0.6 * (1 - court), Math.max(0, Math.max(X[0], X[1] * 0.5) - 0.08 * l) * 0.62 * (1 - 0.7 * court)];
    return ([X0, Y0]) => {
      const d = Math.max(0, (Y0 - hy) / (bas - hy)), n = borne((X0 - x0) / l), v = d ** 1.4;
      /** Il vole derrière son élan, l'ourlet après la taille, bien plus loin sous qui est emporté en arrière, et s'ouvre quand il retombe. */
      const flotte = d * (0.55 * entre(traine, ourlet, d) + m * (0.04 + 0.05 * Math.sin(2 * p - 2 * d)) + court * (0.3 + 0.16 * Math.sin(2 * p - 0.6 - 2.2 * d + 1.4 * n))) * (1 - suitLeDos) * loinDuSol, recule_ = (recule + 0.25 * Math.max(0, flotte)) * Math.min(1, 2.2 * d) * (1 - n) ** 0.8 * (1 - suitLeDos), vole = flotte < 0 ? entre(0.5, 1.7, quitteLeSol) * flotte + recule_ : Math.max(flotte, recule_), L = (Y0 - hy) * (1 - 0.3 * souleve * d);
      const X = X0 - Math.sin(vole) * L * (1 - 0.35 * n) + (n - 0.4) * 9 * souleve * loinDuSol * v + 0.4 * l * (1 - n) * (1 - loinDuSol) * v, Y = hy + Math.cos(vole) * L;
      const pousse_ = (pousse[0] * (1 - n) + pousse[1] * n) * (1 - suitLeDos), pendu = pend(X + v * (pousse_ + 0.7 * m * Math.sin(2 * p - 2.4 * d + 2.6 * n)), Y - hy - v * 0.12 * Math.abs(pousse_), Math.min(1, d), long);
      if (couche) return [pendu[0], entre(pendu[1], -1.2, auSol * v * (1 - 0.3 * n))];
      if (!enBoule) return pendu;
      /** Il pend encore d'aplomb quand son corps bascule. */
      const a = d * (1 - enBoule) * Math.atan2(-Math.sin(roule), Math.cos(roule)), [dx, dy] = [pendu[0] - bx, pendu[1] - hy - by], [px, py] = [bx + dx * Math.cos(a) - dy * Math.sin(a), hy + by + dx * Math.sin(a) + dy * Math.cos(a)];
      /** Ramassé, il couvre ses reins et ses cuisses, jusqu'au genou. */
      const [dessous, dessus] = surSesJambes(jambes!).bords(0.5 * l).map((bord) => bord(0.78 * Math.min(1, d)));
      return [entre(px, entre(dessous[0], dessus[0], n), enBoule), entre(py, entre(dessous[1], dessus[1], n), enBoule)];
    };
  };
  const lePan = (q: PieceDuCorps, i: Cote, pinceau: Pinceau) => { const ou = plisDuPan(q, i); for (const t of q.traces) pinceau.trace(t, cheminPlie(t, ou)); };
  /** Les rondeurs de qui se ramasse sous une étoffe, et leur rayon en hauteurs de hanche : ses reins, son dos, ses épaules, ses genoux. */
  const boulesDuCocon = (): readonly (readonly [Point, number])[] => {
    const H = -corps.hanche, dos = (haut: number, dx = 0): Point => [bassin[0] + haut * H * Math.sin(penche) + dx * Math.cos(penche), corps.hanche + bassin[1] - haut * H * Math.cos(penche) + dx * Math.sin(penche)];
    return [[dos(0.06, 0.06 * H), 0.26], [dos(0.34, -0.1 * H), 0.25], [dos(0.56, 0.08 * H), 0.2], ...jambes!.map((_, i): [Point, number] => [jambes![i].ou(jambesJouees(corps)[i].genou), 0.15])];
  };
  /** Le tour de l'étoffe qui couvre ces rondeurs, réduit à `part`. */
  const bordDuCocon = (part: number): Point[] => {
    const H = -corps.hanche, boules = boulesDuCocon(), [cx, cy] = [0, 1].map((k) => boules.reduce((n, [c]) => n + c[k], 0) / boules.length), N = 40;
    return Array.from({ length: N }, (_, i): Point => { const a = (i / N) * 2 * Math.PI, [ux, uy] = [Math.cos(a), Math.sin(a)], [[X, Y], r] = boules.reduce((m, b) => (tendue(b) > tendue(m) ? b : m)); return [cx + (X + ux * r * H - cx) * part, cy + (Y + uy * r * H - cy) * part]; function tendue([[x, y], rayon]: readonly [Point, number]) { return x * ux + y * uy + rayon * H; } });
  };
  /** Ramassé en boule, son manteau `q` ne fait qu'une étoffe ronde de ses épaules à ses genoux : son dos, ses reins, ses cuisses ; ses plis en font le tour. */
  const leCocon = (q: PieceDuCorps) => {
    /** Il se referme à mesure que son corps se ramasse. */
    const H = -corps.hanche, taille = 0.62 + 0.38 * enBoule;
    const teintes = q.traces.filter((t) => t.fond).sort((a, b) => b.boite[2] * b.boite[3] - a.boite[2] * a.boite[3]), etoffe = teintes[0]?.fond ?? ENCRE_DES_FIGURINES, ombree = teintes.find((t) => t.fond !== etoffe)?.fond ?? etoffe;
    const lisse = (pts: readonly Point[], ferme: boolean) => { const p = new Path2D(), m = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; p.moveTo(...(ferme ? m(pts[pts.length - 1], pts[0]) : pts[0])); pts.forEach((a, i) => { const b = pts[i + 1] ?? (ferme ? pts[0] : a); p.quadraticCurveTo(...a, ...m(a, b)); }); if (ferme) p.closePath(); return p; };
    clair.aplat(lisse(bordDuCocon(taille), true), etoffe);
    dans(ctx, () => { ctx.clip(lisse(bordDuCocon(taille), true)); ctx.translate(0.12 * H, 0.1 * H); const p = lisse(bordDuCocon(0.86 * taille), true); p.rect(-400, -400, 800, 800); ctx.fillStyle = clair.teinte(ombree); ctx.globalAlpha = 0.55; ctx.fill(p, 'evenodd'); });
    for (const [part, de, a] of q.nom === 'pan' ? [] : [[0.72, 17, 34], [0.46, 20, 32]] as const) clair.trait(lisse(bordDuCocon(part * taille).slice(de, a), false), ENCRE_DES_FIGURINES, 0.8);
    clair.trait(lisse(bordDuCocon(taille), true), ENCRE_DES_FIGURINES, 0.8);
    if (q.nom !== 'pan') return;
    /** Son buste, sa ceinture bouclée, passe sur sa hanche. */
    dans(ctx, () => { ctx.clip(lisse(bordDuCocon(taille), true)); for (const b of la('buste')) auBuste(() => { for (const t of b.traces) clair.trace(t); }); });
    clair.trait(lisse(bordDuCocon(taille), true), ENCRE_DES_FIGURINES, 0.8);
  };
  /** D'un manteau ouvert sort la jambe qu'il ramène contre lui. */
  const saJambe = () => { for (const t of corps.jambes![1].traces) clair.trace(t, cheminPlie(t, jambes![1].ou)); };
  /** Sous un manteau, la cuisse de la jambe `i` ne dépasse pas dans son dos : seul s'en montre son tibia, du genou au pied. */
  const sousLePan = (i: Cote) => {
    const pan = la('pan')[0];
    if (!pan || suitLeDos > 0) return;
    const [, y0, , h] = pan.boite, ou = plisDuPan(pan, 1), bords = pan.traces.flatMap((t) => t.lignes.flatMap((l) => l.points)), dos = Array.from({ length: 9 }, (_, k) => y0 + (h * k) / 8).map((y) => ou([Math.min(...bords.filter((p) => Math.abs(p[1] - y) <= h / 12).map(([x]) => x)) + 0.8, y])), { genou, cheville } = jambesJouees(corps)[i], [gx, gy] = jambes![i].ou(genou), [cx, cy] = jambes![i].ou(cheville), l = Math.hypot(cx - gx, cy - gy) || 1, [ux, uy] = [(cx - gx) / l, (cy - gy) / l], u = corps.jambes![0].unite;
    const dansLeTibia = (long: number, large: number): Point => [gx + ux * long * u - uy * large * u, gy + uy * long * u + ux * large * u];
    ctx.beginPath(); ctx.moveTo(300, 60); ctx.lineTo(dos[8][0], 60); for (const p of [...dos].reverse()) ctx.lineTo(...p); ctx.lineTo(dos[0][0], dos[0][1] - 60); ctx.lineTo(300, dos[0][1] - 60); ctx.closePath(); 
    for (const [k, q] of [dansLeTibia(1, 7), dansLeTibia(-6, -9), dansLeTibia(90, -90), dansLeTibia(90, 20)].entries()) ctx[k ? 'lineTo' : 'moveTo'](...q);
    ctx.closePath(); ctx.clip();
  };
  /** De trois quarts, l'épaulière du côté `i`, qui suit son bras. */
  const lEpauliereDuBras = (nom: string, i: Cote, pinceau: Pinceau) => { for (const q of la(nom)) auBuste(() => { const [ex, ey] = bras?.[i].epaule ?? q.pivot, monte = bras ? borne((ey - bras[i].coude[1]) / 12) * (i ? -0.5 : 0.4) : 0; ctx.translate(ex, ey); ctx.rotate(monte); ctx.translate(-q.pivot[0], -q.pivot[1]); for (const t of q.traces) pinceau.trace(t); }); };
  /** Son bouclier, au bras du fond, vu de biais et d'aplomb, tenu devant lui. */
  const leBouclierDeCote = () => { for (const q of la('bouclier')) auBuste(() => {
    const [x0, y0, l, h] = q.boite;
    ctx.transform(...poseDuBouclier(bras![0], penche)); ctx.translate(-x0 - l / 2, -y0 - h / 2);
    for (const t of q.traces) clair.trace(t);
  }); };
  /** De trois quarts, dessiné tel quel : le bras libre au fond, l'arme du côté de qui regarde. Cet ordre ne change jamais. */
  const deTroisQuarts = () => {
    const ombre = clair.aLOmbre, tels = (nom: string, pinceau = clair) => { for (const q of la(nom)) auBuste(() => { for (const t of q.traces) pinceau.trace(t); }); };
    for (const q of la('dos')) auBuste(() => {
      const [px, py] = q.pivot, libre = Math.cos(penche);
      /** Ce qui tient au dos, sac ou pancarte, suit le buste ; une cape, qui descend sous les hanches, pend. */
      if (q.range || q.boite[1] + q.boite[3] < 0.5 * corps.hanche) { for (const t of q.traces) clair.trace(t); return; }
      ctx.translate(px, py); ctx.rotate(-0.8 * penche * libre + 0.6 * Math.max(-0.4, traine)); ctx.scale(1, Math.min(1, Math.max(0.2, (-py * Math.cos(penche) - Math.abs(Math.sin(penche)) * 9 - bassin[1] - 2) / Math.max(1, q.boite[1] + q.boite[3] - py)))); ctx.translate(-px, -py);
      for (const t of q.traces) clair.trace(t);
    });
    const saMainDevant = (aDeuxMains && !corps.arme?.crosse) || !!mains?.[0].devant;
    /** Qui roule serre contre lui son bras du fond, que son dos cache dès qu'il est ramassé. */
    if (enBoule < 0.3) { if (saMainDevant) auBuste(() => leBrasNu(0, ombre)); else leBras(0, ombre); lEpauliereDuBras('epaule-fond', 0, ombre); }
    for (const q of la('pan-fond')) lePan(q, 0, ombre);
    corps.jambes!.forEach((J, i) => dans(ctx, () => { sousLePan(i as Cote); /** Le genou posé au sol reste sous l'étoffe qui le couvre. */
      const { ou } = jambes![i], sousLEtoffe = corps.robe && !enBoule ? (p: Point): Point => { const [X, Y] = ou(p); return [X, p[1] < J.cheville[1] ? Math.min(-3, Y) : Y]; } : ou;
      for (const t of J.traces) (i ? clair : ombre).trace(t, cheminPlie(t, sousLEtoffe)); }));
    const cocon = enBoule > 0.3 && (la('pan')[0] ?? la('robe')[0]);
    if (cocon) { if (enBoule < 0.98) { for (const q of la('pan')) lePan(q, 1, clair); tels('buste'); } leCocon(cocon); for (const q of la('pan')) { lePan(q, 1, clair); saJambe(); } laTete(); if (!mains?.[1].devant) auBuste(() => { for (const q of la('arme-droite')) duBras(q, 1, clair); }); auBuste(() => leBrasNu(1, clair)); lEpauliereDuBras('epaules', 1, clair); auBuste(() => leGant(1, clair)); return; }
    for (const q of la('bassin')) dans(ctx, () => { ctx.translate(...bassin); tourne(ctx, [0, corps.hanche], penche * 0.45); for (const t of q.traces) clair.trace(t); });
    for (const q of la('robe')) laJupe(q, jambes!);
    for (const q of la('pan')) lePan(q, 1, clair);
    tels('buste');
    for (const q of la('carquois')) auBuste(() => { for (const t of q.traces) clair.trace(t); });
    leBouclierDeCote();
    /** Une lame à l'épaule repose à plat dessus et passe derrière la tête. */
    const lArme = () => auBuste(() => { for (const q of la('arme-droite')) duBras(q, 1, clair); }), derriereLaTete = !!mains?.[1].derriere;
    if (derriereLaTete) { auBuste(() => leBrasNu(1, clair)); lEpauliereDuBras('epaules', 1, clair); lArme(); }
    laTete();
    auBuste(laCorde);
    /** Une arme à l'épaule se pose dessus ; un objet passe devant la manche de qui le tient. */
    const surLEpaule = (mains?.[1].plusBas ?? 0) > 20 || !!mains?.[1].devant;
    if (!surLEpaule && !derriereLaTete) lArme();
    /** Le pied dans l'étrier passe devant lui. */
    const lePied = mains?.[1].etrier ? appuisDe(corps, allure)?.[1] : undefined;
    if (lePied) dans(ctx, () => { ctx.beginPath(); ctx.rect(lePied.x - 2, -0.24 * -corps.hanche, 40, 40); ctx.clip(); for (const t of corps.jambes![1].traces) clair.trace(t, cheminPlie(t, jambes![1].ou)); });
    auBuste(() => { if (saMainDevant) laMain(0, ombre); if (!derriereLaTete) leBrasNu(1, clair); });
    if (!derriereLaTete) lEpauliereDuBras('epaules', 1, clair);
    if (surLEpaule) lArme();
    auBuste(() => { lObjet(1, clair); leGant(1, clair); });
  };
  const deDos = () => {
    leBouclier(); leBras(0, clair); leBras(1, clair); leBasDuCorps();
    for (const q of les((nom) => DU_TRONC(nom) && nom !== 'dos')) duTronc(q);
    laTete();
    for (const q of la('dos')) duTronc(q);
  };
  const deFace = () => {
    const derriere = (i: Cote) => !!mains?.[i].derriere;
    for (const i of [0, 1] as const) if (derriere(i)) auBuste(() => lObjet(i, clair));
    for (const q of corps.pieces) {
      if (estUneJambe(q.nom)) laJambe(q);
      else if (q.nom === 'robe' || q.nom === 'bassin') laRobe(q);
      else if (q.nom === 'tete') { if (q === la('tete')[0]) laTete(); }
      else if (q.nom === 'bouclier') leBouclier();
      else if (DU_TRONC(q.nom)) duTronc(q);
      else if (aDeuxMains && q.nom === 'main-gauche') continue;
      else { const i = coteDe(q.nom); auBuste(() => { if (q.nom.startsWith('main-') && !derriere(i)) lObjet(i, clair); duBras(q, i, clair); }); }
    }
    if (aDeuxMains) auBuste(() => laMain(0, clair));
  };

  dans(ctx, () => {
    ctx.translate(x, y);
    if (seule === undefined) dans(ctx, () => {
      /** Son ombre va de l'un à l'autre de ses pieds, de son bassin et de sa tête ; en l'air, elle se resserre et pâlit. */
      const appuis = (profil && appuisDe(corps, allure)) || [], enVol = appuis.length ? borne(Math.min(...appuis.map(({ leve = 0 }) => leve)) / (-0.4 * corps.hanche)) * borne(1 + bassin[1] / (0.4 * corps.hanche)) : 0;
      const places = enBoule ? [-1, 1].map((cote) => bassin[0] - 0.42 * corps.hanche * Math.sin(penche) + 6 * cote) : [bassin[0], bassin[0] - corps.hanche * Math.sin(penche), ...appuis.map((pied) => pied.x + 8 * couche)], [de, a] = [Math.min(...places), Math.max(...places)];
      ctx.fillStyle = `rgba(0,0,0,${0.4 - 0.18 * enVol})`; ctx.beginPath();
      ctx.ellipse(sens * (de + a) / 2 * echelle, -0.04 * corps.largeur * echelle, (1 - 0.35 * enVol) * Math.max(corps.largeur * 0.74, (a - de) / 2 + corps.largeur * 0.2) * echelle, (1 - 0.35 * enVol) * corps.largeur * 0.14 * echelle, 0, 0, 7); ctx.fill();
    });
    /** Il roule sur la tête, les épaules puis les reins : ce qui passe dessous touche le sol. */
    if (enBoule && jambes) {
      const sousEtoffe = la('pan').length + la('robe').length > 0, H = -corps.hanche, auDos = (haut: number): Point => [bassin[0] + haut * H * Math.sin(penche), corps.hanche + bassin[1] - haut * H * Math.cos(penche)], [cx, cy] = auDos(0.42);
      const corpsRond: readonly (readonly [Point, number])[] = [[auDos(-0.1), corps.robe ? 0.26 : 0.2], [auDos(0.6), 0.01], [auDos(0.8), sousEtoffe ? 0 : 0.13], ...jambesJouees(corps).flatMap((J, i): [Point, number][] => [[jambes[i].ou(J.genou), 0.1], [jambes[i].ou(J.cheville), 0.17]])];
      const plusBas = ([X, Y]: Point) => cy + (X - cx) * Math.sin(roule) + (Y - cy) * Math.cos(roule), etoffe = sousEtoffe ? Math.max(...bordDuCocon(1).map(plusBas)) : -Infinity;
      const bas = Math.log(Math.exp(etoffe / 0.8) + corpsRond.reduce((n, [[X, Y], r]) => n + Math.exp((plusBas([X, Y]) + r * H) / 0.8), 0)) * 0.8;
      /** Il passe d'abord par-dessus sa tête, qu'il rentre. */
      ctx.translate(0, -(bas * adoucie(borne((Math.PI - Math.abs(Math.PI - roule)) / 0.4))) * echelle); tourne(ctx, [sens * cx * echelle, cy * echelle], sens * roule);
    }
    ctx.translate(0, -haut * echelle);
    ctx.scale(echelle * sens * largeurDe(allure), echelle);
    if (seule === undefined && bras) for (const i of [0, 1] as const) { const m = mains?.[i]; if (typeof m?.tient === 'function' && m.tient.lueur) auBuste(() => { ctx.translate(...bras[i].main); ctx.rotate(m.angle ?? 0); (m.tient as Objet).lueur!(ctx); }); }
    if (seule === 1) { auBuste(() => { leBrasNu(1, clair); laMain(1, clair); }); lEpauliereDuBras('epaules', 1, clair); }
    else if (seule === 'arme') { auBuste(() => { for (const q of la('arme-droite')) duBras(q, 1, clair); leBrasNu(1, clair); }); lEpauliereDuBras('epaules', 1, clair); auBuste(() => { lObjet(1, clair); leGant(1, clair); }); }
    else if (seule === 0) auBuste(() => { for (const q of la('main-gauche')) duBras(q, 0, clair.aLOmbre); });
    else if (!corps.bras) peindreLaBete(clair, corps, allure);
    else (corps.epaules ? deTroisQuarts : profil ? deProfil : dos ? deDos : deFace)();
  });
}

/** Une main de trois quarts, le poignet près de l'origine, à la taille d'un poing de cinq unités : le bras en vient de la gauche,
 *  sauf sur une hampe, dressée de bas en haut. Son contour, puis ses plis. */
const LES_DOIGTS: Record<Doigts, readonly [contour: string, plis: string]> = {
  laches: ['M-3,-2.1Q-1,-2.7 .6,-2.6Q2.2,-3.8 3.8,-3.3Q5,-2.4 4,-1.6L5.4,-1.7Q6.9,-1.5 6.9,-.6Q7.9,0 7.3,.9Q7.5,1.9 6.4,2.1Q6,3.1 4.8,2.9L1.2,2.8Q-1.2,2.9 -3,2.1Z', 'M4,-1.6Q3.2,-1 2,-1.1M3.4,-.5H6.9M3.5,.8H7.2M3.2,2H6.3'],
  ouverts: ['M-2.6,-2Q-1.2,-2.8 .2,-2.7Q1.6,-5 3.4,-5.2Q4.6,-5 4.1,-3.9L2.6,-2.3L6.4,-2.2Q7.6,-1.9 7.2,-1Q8.3,-.4 7.6,.4Q8,1.3 6.9,1.5Q6.6,2.4 5.4,2.3L1.4,2.7Q-1.2,3 -2.6,2Z', 'M3.2,-.8H7M3.2,.5H7.4M3,1.6H6.7'],
  offerts: ['M-3.8,-2.3Q-1.2,-2.6 .6,-1.7Q1,-3.4 2.2,-4.2Q3.5,-4.4 3.6,-3.2Q3.4,-1.8 2.9,-.7L7,-1.2Q8.7,-1.8 9.4,-1Q9.6,0 8.2,.7L3.6,2.7Q.6,3.6 -3.8,2.3Z', 'M2.9,-.7Q2.8,.3 1.7,.7M4.4,2.3L7.4,.9Q8.4,.4 8.9,-.6'],
  serres: ['M-5,-1.9L-1.8,-3.2Q-.9,-4.3 .5,-4.1Q1.7,-4.2 1.9,-3.5Q3.6,-3.7 3.7,-2.5Q4.7,-2.1 4.3,-.9Q4.9,-.2 4.2,.7Q4.5,1.8 3.6,2.2Q3.3,3.5 1.8,3.2Q.2,3.7 -1.5,3.1L-5,1.9Z', 'M1.9,-3.5Q2.2,-2.6 1,-2.3Q-.6,-2 -1,-.9M1.4,-2.2H3.7M1.1,-.8H4.2M1.1,.7H4.1M1.2,2.1H3.5M1.1,-2.1Q.5,.4 1.3,3.2'],
  saisis: ['M-2.6,-2Q-1.4,-2.8 0,-2.9Q.8,-4.2 2.2,-4.2Q3.6,-4 3.4,-3L6.2,-2.9Q7.4,-2.6 7.4,-1.2L7.2,2.4Q7,3.7 5.9,3.6Q5.2,4.4 4.2,3.7Q3.2,4.3 2.4,3.4L.8,2.8Q-1.2,2.9 -2.6,2Z', 'M2.7,-1.6L2.5,3.2M4.3,-1.7L4.2,3.5M5.9,-1.6L5.9,3.4'],
};
/** De combien un manteau s'enroule autour de qui roule, en radians. */
const ENROULE = 1.9;
function peindreLesDoigts(pinceau: Pinceau, doigts: Doigts, peau: string, taille: number, ou?: (p: Point) => Point): void {
  const lu = (d: string) => { const segments = segmentsDe(d); return cheminDe(ou ? segments.map(([lettre, ...v]): Segment => [lettre, ...v.flatMap((x, i) => (i % 2 ? [] : ou([x, v[i + 1]])))]) : segments); };
  const { ctx } = pinceau, [contour, plis] = LES_DOIGTS[doigts], p = lu(contour);
  ctx.scale(taille, taille);
  pinceau.aplat(p, peau); pinceau.trait(p, ENCRE_DES_FIGURINES, 0.9);
  ctx.globalAlpha = 0.7; pinceau.trait(lu(plis), ENCRE_DES_FIGURINES, 0.5); ctx.globalAlpha = 1;
}

/** La taille d'un poing fermé, d'après la largeur de sa main, ouverte ou non. */
const tailleDuPoing = ({ boite: [, , l, h] }: PieceDuCorps): number => Math.min(l, h) / 8.5;
/** La couleur du plus grand aplat de la pièce `nom` : pas de ses griffes ni de ses bandes. */
const plusGrandAplat = (corps: Corps, nom: string): string | undefined => corps.pieces.filter((q) => q.nom === nom).flatMap((q) => q.traces).filter((t) => t.fond).reduce<TraceDuCorps | null>((a, t) => (a && a.boite[2] * a.boite[3] >= t.boite[2] * t.boite[3] ? a : t), null)?.fond;
const peauDeLaMain = (corps: Corps, i: Cote): string => plusGrandAplat(corps, `main-${NOMS[i]}`) ?? '#d9a98a';
const canaux = (k: string) => (k.match(/[\da-f]{2}/gi) ?? []).map((v) => parseInt(v, 16));
/** Vrai si la `peau` de sa main, un ton plus bas, dépasse déjà de sa manche. */
const auPoignetNu = (corps: Corps, i: Cote, peau: string): boolean => corps.pieces.some((q) => q.nom === `avant-bras-${NOMS[i]}` && q.traces.some((t) => t.fond && canaux(t.fond).every((v, j) => Math.abs(v - 0.9 * canaux(peau)[j]) < 2.5)));

/** De combien un poignet serré sur une hampe se plie au plus, en radians. */
const POIGNET = 1.6;
/** Où va chaque point d'un poing dessiné sur une hampe dressée, large de deux `rayon`, son poignet vers `de`, quand l'avant-bras
 *  vient de `vers` : ses doigts restent sur elle, son poignet suit le bras, et il se retourne si celui-ci passe de l'autre côté. */
function poingVers(de: Point, vers: Point, rayon: number): (p: Point) => Point {
  const cote = -Math.sign(de[0]) * vers[0] > 0.75 * Math.hypot(...vers) ? -1 : 1, au = Math.atan2(de[1], de[0] * cote), ecart = Math.atan2(vers[1], vers[0]) - au, plie = Math.max(-POIGNET, Math.min(POIGNET, Math.atan2(Math.sin(ecart), Math.cos(ecart))));
  return ([X, y]) => { const x = X * cote, a = plie * borne((x * Math.cos(au) + y * Math.sin(au)) / rayon + 0.2), c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
}
/** `p` vu du point `de` d'une hampe penchée de `a`. */
const surLaHampe = ([x, y]: Point, [X, Y]: Point, a: number): Point => [(x - X) * Math.cos(a) + (y - Y) * Math.sin(a), (y - Y) * Math.cos(a) - (x - X) * Math.sin(a)];
/** La main `i` fermée en `main` sur ce qui penche de `angle`, l'avant-bras venu du `coude` : le poing qui tient l'arme de la
 *  figurine, ou à qui n'en porte pas, un poing à la taille de sa main. */
function peindreLePoing(pinceau: Pinceau, corps: Corps, i: Cote, main: Point, angle: number, coude: Point): void {
  const { ctx } = pinceau, vers = surLaHampe(coude, main, angle), piece = corps.pieces.find((q) => q.nom === (corps.arme ? 'main-droite' : `main-${NOMS[i]}`));
  if (!piece) return;
  const [, , l, h] = piece.boite;
  dans(ctx, () => {
    ctx.translate(...main); ctx.rotate(angle);
    if (!corps.arme || (corps.epaules && !i)) { peindreLesDoigts(pinceau, 'serres', peauDeLaMain(corps, i), tailleDuPoing(piece), poingVers([-1, 0], vers, 5)); return; }
    const { coude: dessine, poignet } = corps.bras![1], ou = poingVers(surLaHampe(dessine, poignet, corps.arme.angle), vers, Math.max(l, h) / 2);
    for (const q of corps.pieces) if (q.nom === 'main-droite') for (const t of q.traces) pinceau.trace(t, cheminPlie(t, (p) => ou(surLaHampe(p, poignet, corps.arme!.angle))));
  });
}

/** Une bête : chaque pièce tourne sur son pivot, portée par celle qui la porte. */
function peindreLaBete(pinceau: Pinceau, corps: Corps, allure: Allure): void {
  const { ctx } = pinceau, poser = poseDeLaBete(corps, allure);
  for (const q of corps.pieces) dans(ctx, () => { ctx.transform(...poser(q)); if (q.nom === 'tete') peindreLaTete(pinceau, corps, q, allure.visage ?? {}, 0, false); else for (const t of q.traces) pinceau.trace(t); });
}

/** La tête, qui joue : sans réglage, celle du modèle ; de dos, ses seuls aplats. */
function peindreLaTete(pinceau: Pinceau, corps: Corps, q: PieceDuCorps, { colere, regard = [0, 0], clos = 0, sourire = 0, ouvre = 0 }: Mimique, glisse: number, dos: boolean, vent = 0, plume?: number): void {
  const { ctx } = pinceau, yeux = corps.visage?.yeux ?? [], bouche = corps.visage?.bouche ?? null;
  const largeur = q.boite[2], parle = !!bouche && (ouvre > 0.03 || sourire !== 0);
  const entreLesYeux = yeux.length > 1 ? (Math.max(...yeux.map(([x]) => x)) + Math.min(...yeux.map(([x, , l]) => x + l))) / 2 : q.pivot[0];
  const leCrane = craneDe(q, yeux[0]), crane = q.traces.indexOf(leCrane), [cx, demi] = [centre(leCrane.boite)[0], leCrane.boite[2] / 2];
  const regardLarge = yeux.length ? Math.max(...yeux.map(([x, , l]) => x + l)) - Math.min(...yeux.map(([x]) => x)) : 0;
  /** L'écart d'un trait au milieu du visage, du côté où il se tourne, en demi-crânes. */
  const ecart = (t: TraceDuCorps) => ((centre(t.boite)[0] - cx) / demi) * Math.sign(glisse);
  const suitLeCrane = 1 - Math.min(1, leCrane.boite[2] / largeur);
  /** Le visage tourne comme un tambour : ses traits glissent au milieu et s'arrêtent à son bord, yeux et sourcils ensemble ;
   *  l'oreille du côté où il se tourne passe derrière la joue, l'autre suit le crâne. */
  const deTravers = (t: TraceDuCorps, rang: number) => {
    if (rang < crane && t.large < 0.35) return glisse * (ecart(t) > 0 ? -0.6 : suitLeCrane);
    if (t.visage && t.visage !== 'bouche') return glisse * (1 - Math.min(1, regardLarge / largeur));
    return glisse * (1 - Math.min(1, (t.visage && bouche ? bouche[2] : t.boite[2]) / largeur)) * Math.max(0, 1 - ecart(t) ** 2);
  };
  /** Une mèche qui pend du côté où il se tourne, une queue de cheval : elle tombe derrière lui. */
  const derriere = (t: TraceDuCorps, rang: number) => rang > crane && t.matiere === 'cheveux' && glisse !== 0 && ecart(t) > 0.95;
  const premiere = q.traces.find((t) => t.visage === 'bouche'), plumes = q.traces.filter((t) => t.visage === 'plume').map((t) => t.boite);
  /** Le pied d'une plume, piquée au chapeau : elle s'y couche derrière son élan. */
  const pied: Point = [(Math.min(...plumes.map(([x]) => x)) + Math.max(...plumes.map(([x, , l]) => x + l))) / 2, Math.max(...plumes.map(([, y, , h]) => y + h))];
  /** Qui se retourne montre ses plumes derrière son chapeau, là où elles passent. */
  if (plume !== undefined && plumes.length) for (const t of q.traces) if (t.visage === 'plume') dans(ctx, () => { ctx.translate(cx + plume - pied[0], 0); tourne(ctx, pied, vent); pinceau.trace(t); });
  if (dos) { peindreLaNuque(pinceau, q, yeux[0]); return; }
  for (const [rang, t] of q.traces.entries()) if (derriere(t, rang)) dans(ctx, () => { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0); pinceau.trace(t); });
  /** Une barbe pend à la mâchoire : elle descend avec elle. */
  const chute = premiere && parle ? chuteDeLaMachoire(premiere, bouche!, largeur, ouvre) : 0, aLaMachoire = (t: TraceDuCorps) => chute > 0 && !t.visage && t.boite[1] > bouche![1] + 0.4 * bouche![3] && t.boite[0] < bouche![0] + bouche![2] && t.boite[0] + t.boite[2] > bouche![0];
  for (const [rang, t] of q.traces.entries()) {
    if (derriere(t, rang) || (plume !== undefined && t.visage === 'plume')) continue;
    dans(ctx, () => {
      ctx.translate(deTravers(t, rang), aLaMachoire(t) ? chute : 0);
      if (t.visage === 'plume') { tourne(ctx, pied, vent); pinceau.trace(t); return; }
      if (t.visage === 'oeil' || t.visage === 'pupille') {
        const [X] = centre(t.boite), oeil = yeux.find(([x, , l]) => X >= x && X <= x + l), Y = oeil ? centre(oeil)[1] : centre(t.boite)[1];
        /** Écarquillé, l'œil s'arrondit, quelle que soit la moue de son dessin. */
        if (clos < -0.3 && t.visage === 'oeil') {
          if (!t.fond) return;
          const [, , l, h] = t.boite, rond = new Path2D(); rond.ellipse(X, Y, l * 0.46, Math.max(h * (0.5 - 0.6 * clos), l * 0.4), 0, 0, 7);
          pinceau.aplat(rond, t.fond); pinceau.trait(rond, ENCRE_DES_FIGURINES, 0.45); return;
        }
        ctx.translate(0, Y); ctx.scale(1, clos < 0 ? 1 : Math.max(0.08, 1 - clos)); ctx.translate(0, -Y);
        if (t.visage === 'pupille') ctx.translate(regard[0] * 0.13 * (oeil?.[2] ?? t.boite[2]), regard[1] * 0.12 * (oeil?.[3] ?? t.boite[3]));
        pinceau.trace(t);
      } else if (t.visage === 'sourcil' && (colere !== undefined || clos < 0)) lesSourcils(pinceau, t, entreLesYeux, colere ?? 0, clos);
      else if (t.visage === 'bouche' && parle) laBouche(pinceau, t, t === premiere, premiere!, bouche!, largeur, ouvre, sourire);
      else pinceau.trace(t);
    });
  }
}

/** Le crâne de la tête `q` : le plus haut aplat où tient l'`oeil`, de peau d'abord. */
function craneDe(q: PieceDuCorps, oeil?: Boite): TraceDuCorps {
  const autour = q.traces.filter(({ fond, boite: [x, y, l, h] }) => fond && oeil && x <= oeil[0] && x + l >= oeil[0] + oeil[2] && y <= oeil[1] && y + h >= oeil[1] + oeil[3]).sort((a, b) => b.boite[3] - a.boite[3]);
  return autour.find((t) => t.matiere === 'peau') ?? autour[0] ?? q.traces.find((t) => t.bord) ?? q.traces[0];
}

/** Pose la `coiffe` sur le crâne de la tête `q`, glissée de `glisse`. */
function coiffer(ctx: Toile, corps: Corps, q: PieceDuCorps, coiffe: Objet, glisse: number): void {
  const [x, y, l] = craneDe(q, corps.visage?.yeux[0]).boite;
  dans(ctx, () => { ctx.translate(x + l / 2 + glisse, y); ctx.scale(l / 10, l / 10); coiffe(ctx); });
}

/** La tête `q` vue de dos : le crâne de la couleur de ce qui le couvre, capuche ou cheveux, et la coiffe ; rien de son
 *  visage ni de sa barbe. */
function peindreLaNuque(pinceau: Pinceau, q: PieceDuCorps, oeil?: Boite): void {
  const crane = craneDe(q, oeil), y = oeil?.[1] ?? centre(crane.boite)[1], apres = q.traces.slice(q.traces.indexOf(crane) + 1).filter((t) => (!t.visage || t.visage === 'plume') && t.matiere !== 'peau');
  const couvrant = (t: TraceDuCorps) => !!t.fond && t.boite[2] > crane.boite[2] * 0.7 && t.boite[1] < y - 2 && t.boite[1] + t.boite[3] > y - 3;
  const capuche = q.traces.find((t) => !t.matiere && couvrant(t) && t.boite[3] > crane.boite[3] * 0.7), dessus = capuche ?? q.traces.find((t) => t.matiere === 'cheveux' && couvrant(t));
  for (const t of q.traces.slice(0, q.traces.indexOf(crane))) pinceau.trace(t);
  pinceau.trace({ ...crane, fond: dessus?.fond ?? crane.fond }, cheminDuTrace(crane));
  pinceau.trait(cheminDuTrace(crane), ENCRE_DES_FIGURINES, 0.8);
  for (const t of apres) {
    const [, haut, l, h] = t.boite;
    if (capuche && t.matiere) continue;
    if (haut + h < y || haut < y - 2 && l > crane.boite[2] * 0.6 && (t.fond || t.boite[3] > crane.boite[3] * 0.7)) pinceau.trace(t);
  }
}

/** Le tracé `t` des sourcils, chaque côté de `axe` tourné par l'humeur et levé par la surprise. */
function lesSourcils(pinceau: Pinceau, t: TraceDuCorps, axe: number, colere: number, clos: number): void {
  const { ctx } = pinceau, [x, y, l, h] = t.boite, deux = x < axe && x + l > axe;
  for (const s of deux ? [-1, 1] : [centre(t.boite)[0] < axe ? -1 : 1]) dans(ctx, () => {
    const X = deux ? axe + (s * l) / 3.4 : x + l / 2, Y = y + h / 2;
    if (deux) { ctx.beginPath(); ctx.rect(s < 0 ? axe - 40 : axe, y - 40, 40, 80); ctx.clip(); }
    ctx.translate(X, Y + colere * 0.35 + clos * (clos < 0 ? 0.5 : 1.6)); ctx.rotate(s * colere * (colere < 0 ? -0.62 : -0.32)); ctx.translate(-X, -Y);
    pinceau.trace(t);
  });
}

const montreSesDents = ({ fond }: TraceDuCorps): boolean => !!fond && luminance(fond) > 0.7;
/** De combien descend la mâchoire d'une bouche ouverte de `ouvre`. */
const chuteDeLaMachoire = ({ fond, boite: [, , pl, ph] }: TraceDuCorps, [, , l]: Boite, largeurDeTete: number, ouvre: number): number => ouvre * (fond && ph > pl * 0.35 ? Math.min(largeurDeTete * 0.2, l * 0.62) : largeurDeTete * 0.14);
/** Le tracé `t` d'une bouche qui parle ou sourit. Une gueule dessinée ouverte s'étire et se resserre ; une mâchoire et ses
 *  crocs descendent sur le noir de la bouche ; une bouche d'un trait s'ouvre ou se courbe. */
function laBouche(pinceau: Pinceau, t: TraceDuCorps, enTete: boolean, premiere: TraceDuCorps, boite: Boite, largeurDeTete: number, ouvre: number, sourire: number): void {
  const { ctx } = pinceau, [, y, l, h] = boite, bee = !!premiere.fond && luminance(premiere.fond) < 0.2;
  if (bee) { ctx.translate(0, y); ctx.scale(1, 0.24 + 1.5 * ouvre); ctx.translate(0, -y); pinceau.trace(t); return; }
  const [px, py, pl, ph] = premiere.boite, cx = px + pl / 2, chute = chuteDeLaMachoire(premiere, boite, largeurDeTete, ouvre);
  /** Des dents serrées restent à la mâchoire d'en haut : le noir s'ouvre dessous. */
  if (montreSesDents(premiere) && ouvre > 0.03) {
    if (t.fond) { const p = new Path2D(), [x0, y0, lt, ht] = t.boite, demi = lt * (0.5 - 0.06 * borne(ouvre)); p.moveTo(x0 + lt / 2 - demi, y0 + ht * 0.4); p.lineTo(x0 + lt / 2 + demi, y0 + ht * 0.4); p.bezierCurveTo(x0 + lt / 2 + demi, y0 + ht + chute * 1.25, x0 + lt / 2 - demi, y0 + ht + chute * 1.25, x0 + lt / 2 - demi, y0 + ht * 0.4); pinceau.aplat(p, FOND_DE_BOUCHE); pinceau.trait(p, ENCRE_DES_FIGURINES, 0.5); }
    ctx.translate(0, t.boite[1]); ctx.scale(1, 0.62); ctx.translate(0, -t.boite[1]); pinceau.trace(t); return;
  }
  const enChair = !!premiere.fond && ph > pl * 0.35;
  if (enChair) {
    if (enTete && chute > 0) { ctx.fillStyle = pinceau.teinte(FOND_DE_BOUCHE); ctx.beginPath(); ctx.ellipse(cx, y + h * 0.3 + chute / 2, l * 0.42, h * 0.3 + chute / 2, 0, 0, 7); ctx.fill(); /** Ses dents d'en haut. */ if (ouvre > 0.3) { ctx.clip(); ctx.fillStyle = pinceau.teinte(DENTS); ctx.fillRect(cx - l * 0.3, y, l * 0.6, h * 0.12 + chute * 0.3); } }
    ctx.translate(0, chute); pinceau.trace(t); return;
  }
  if (!enTete) { if (t.boite[2] > pl * 0.7 && t.boite[3] < pl * 0.4) return; ctx.translate(0, chute); pinceau.trace(t); return; }
  const demi = (pl / 2) * (1 + 0.25 * Math.max(0, sourire) - 0.3 * borne(ouvre)), Y = py + ph / 2, coin = -sourire * pl * 0.2, encre = premiere.trait ?? ENCRE_DES_FIGURINES;
  const levres = new Path2D();
  levres.moveTo(cx - demi, Y + coin); levres.quadraticCurveTo(cx, Y - coin * 0.9, cx + demi, Y + coin);
  if (ouvre > 0.03) {
    levres.quadraticCurveTo(cx + demi * 0.7, Y + chute * 1.3, cx, Y + chute * 1.3); levres.quadraticCurveTo(cx - demi * 0.7, Y + chute * 1.3, cx - demi, Y + coin); levres.closePath();
    pinceau.aplat(levres, FOND_DE_BOUCHE);
  } else if (premiere.fond) { levres.quadraticCurveTo(cx, Y - coin * 0.9 + ph, cx - demi, Y + coin); levres.closePath(); pinceau.aplat(levres, premiere.fond); }
  pinceau.trait(levres, encre, Math.max(0.45, premiere.trait ? premiere.epaisseur * 0.8 : 0.45));
}
