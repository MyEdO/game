/**
 * UN ACTEUR PEINT sur une toile : un corps (`corpsDe`) à une allure (`Allure`), sous la lumière de la scène. L'ordre des
 * pièces suit la vue : de profil, le bras et la jambe du fond passent derrière le corps, à l'ombre. MyEdO/game#7981
 */
import { borne, melange } from '../peinture';
import { estUneJambe, type Corps, type Jambe, type PieceDuCorps, type TraceDuCorps } from './corps';
import {
  anglesDeLaBete,
  bassinPose,
  brasPoses,
  hauteurDuCorps,
  jambesDeProfil,
  jambesJouees,
  phaseDe,
  type Allure,
  type JambePosee,
  type Main,
  type Doigts,
  type Mimique,
  type Objet,
  type Os,
  vuA,
} from './pose';
import { segmentsDe, type Boite, type Point, type Segment } from './trace';

type Toile = CanvasRenderingContext2D;
/** La lumière d'une scène : sa nuit, une couleur et sa part de 0 à 1 ; le liseré de ce qui éclaire, sa couleur et de quel côté
 *  de l'écran il vient. */
export interface Lumiere { nuit?: readonly [couleur: string, part: number]; lisere?: readonly [couleur: string, cote: -1 | 1] }
/** Où se tient un acteur : ses pieds, et l'échelle de son dessin. */
export interface Place { x: number; y: number; echelle: number }

/** Le côté sombre d'un corps : ce que son fond ajoute à la nuit de la scène. */
const OMBRE_PROPRE = ['#0b0812', 0.26] as const;
/** L'encre des traits d'une figurine, et le fond d'une bouche ouverte. */
const ENCRE_DES_FIGURINES = '#15100c', FOND_DE_BOUCHE = '#23100c';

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

/** Le pinceau d'un acteur : sa toile et ce que la lumière fait de chaque couleur. */
class Pinceau {
  constructor(readonly ctx: Toile, private readonly lumiere: Lumiere, private readonly sens: -1 | 1, private readonly fond = false) {}
  /** Le même, du côté sombre du corps. */
  get aLOmbre(): Pinceau { return new Pinceau(this.ctx, { nuit: this.lumiere.nuit }, this.sens, true); }
  teinte(couleur: string): string {
    const { nuit } = this.lumiere, sousLaNuit = nuit ? melange(couleur, ...nuit) : couleur;
    return this.fond ? melange(sousLaNuit, ...OMBRE_PROPRE) : sousLaNuit;
  }
  trace(t: TraceDuCorps, p = cheminDuTrace(t)): void {
    const { ctx } = this;
    if (t.fond) { ctx.globalAlpha = t.opaciteDuFond; ctx.fillStyle = this.fondDe(t); ctx.fill(p); ctx.globalAlpha = 1; if (t.bord) this.lisere(p); }
    if (t.trait) { ctx.globalAlpha = t.opaciteDuTrait; this.trait(p, t.trait, t.epaisseur); ctx.globalAlpha = 1; }
  }
  /** Le fond de `t`, plein ou en dégradé d'un coin à l'autre de sa boîte. */
  private fondDe({ fond, degrade, boite: [x, y, l, h] }: TraceDuCorps): string | CanvasGradient {
    if (!degrade) return this.teinte(fond!);
    const g = this.ctx.createLinearGradient(x, y, x + l, y + h);
    for (const [part, couleur] of degrade) g.addColorStop(part, this.teinte(couleur));
    return g;
  }
  aplat(p: Path2D, couleur: string): void { this.ctx.fillStyle = this.teinte(couleur); this.ctx.fill(p); }
  trait(p: Path2D, couleur: string, epaisseur: number): void {
    const { ctx } = this;
    ctx.strokeStyle = this.teinte(couleur); ctx.lineWidth = epaisseur; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(p);
  }
  /** La lumière sur le bord d'un aplat, au dedans. */
  private lisere(p: Path2D): void {
    if (!this.lumiere.lisere) return;
    const [couleur, cote] = this.lumiere.lisere, { ctx } = this;
    dans(ctx, () => { ctx.clip(p); ctx.translate(-cote * this.sens * 0.9, 0.6); ctx.strokeStyle = melange(couleur, couleur, 0, 0.6); ctx.lineWidth = 1.2; ctx.stroke(p); });
  }
}

/** L'arme de la main droite de `corps`, sous la `lumiere`, en objet qu'une main tient, qu'on lance ou qui repose ; `plusBas` :
 *  de combien la main glisse vers le bout du manche. */
export const armeEnMain = (corps: Corps, lumiere: Lumiere = {}, plusBas = 0): Objet => (ctx) => {
  const pinceau = new Pinceau(ctx, lumiere, 1), [x, y] = corps.bras![1].poignet;
  dans(ctx, () => { ctx.translate(0, -plusBas); ctx.rotate(-corps.arme!.angle); ctx.translate(-x, -y); for (const q of corps.pieces) if (q.nom === 'arme-droite') for (const t of q.traces) pinceau.trace(t); });
};

/** De combien ce que tient la `main` monte dans son poing : le pied d'une arme y reste. */
const dePlus = (corps: Corps, { tient, plusBas = 0 }: Main): number => (tient === 'arme' ? Math.max(0, Math.min(plusBas, corps.arme!.sousLePoing - 3)) : plusBas);
/** Où est à l'écran la main `i` de `corps`, à sa place et à l'`allure`. */
export function mainEnScene(donne: Corps, { x, y, echelle }: Place, allure: Allure, i: Cote): Point {
  const corps = vuA(donne, allure);
  const { vue = 'face', quart = 0, versLaGauche = false, plie = 0, penche = 0 } = allure, [X, Y] = brasPoses(corps, allure)![i].main, [bx, by] = bassinPose(corps, allure);
  const profil = vue === 'profil', bas = profil && corps.jambes ? 0 : plie * -corps.hanche * 0.4, s = Math.sin(penche), k = Math.cos(penche), dy = Y - corps.hanche;
  return [x + (bx + X * k - dy * s) * echelle * (versLaGauche ? -1 : 1) * (profil ? 1 : 1 - 0.26 * quart), y + (by + corps.hanche + X * s + dy * k + bas - hauteurDuCorps(corps, allure)) * echelle];
}

/** La main de `corps` posée au point `[px, py]` de la scène, ou aussi près que son bras le permet, et ce qu'elle y tient,
 *  penché de `angle` depuis la verticale de l'écran. */
export function mainAuPoint(donne: Corps, { x, y, echelle }: Place, allure: Allure, [px, py]: Point, angle = 0): Main {
  const corps = vuA(donne, allure);
  const { vue = 'face', quart = 0, versLaGauche = false, plie = 0, penche = 0 } = allure, [bx, by] = bassinPose(corps, allure), sens = versLaGauche ? -1 : 1;
  const profil = vue === 'profil', bas = profil && corps.jambes ? 0 : plie * -corps.hanche * 0.4, s = Math.sin(penche), k = Math.cos(penche);
  const u = ((px - x) * sens) / echelle / (profil ? 1 : 1 - 0.26 * quart) - bx, v = (py - y) / echelle - by - corps.hanche - bas + hauteurDuCorps(corps, allure);
  return { ou: [u * k + v * s, corps.hanche - u * s + v * k], angle: angle * sens - penche };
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

/** Où est à l'écran ce que tient la main droite de `corps`, à `loin` unités au-dessus du poing. */
export function surLArme(corps: Corps, place: Place, allure: Allure, loin: number): Point {
  const [x, y] = mainEnScene(corps, place, allure, 1), a = (allure.mains![1].angle ?? 0) + (allure.penche ?? 0);
  loin += dePlus(corps, allure.mains![1]);
  return [x + Math.sin(a) * loin * place.echelle * (allure.versLaGauche ? -1 : 1), y - Math.cos(a) * loin * place.echelle];
}

/** Une main ouverte, le poignet à l'origine, les doigts vers le haut, et les plis de sa paume ; à la taille des poings. */
const PAUME = 'M-2.6,1.2C-3,-.6 -3.6,-2.6 -3.6,-4.2L-4.5,-7.2Q-4.7,-8.4 -3.7,-8.5Q-2.9,-8.5 -2.7,-7.5L-2,-5.7L-2.2,-9.3Q-2.1,-10.4 -1.2,-10.4Q-.4,-10.4 -.3,-9.3L-.1,-5.9L.2,-9.8Q.3,-10.9 1.2,-10.8Q2,-10.7 1.9,-9.6L1.6,-5.8L2.7,-8.6Q3.1,-9.6 3.9,-9.3Q4.6,-9 4.3,-8L3.3,-4.2Q3.4,-3.5 4,-3.8L5.5,-5.3Q6.4,-6 7,-5.3Q7.4,-4.6 6.7,-3.7L4.7,-1.5Q3.2,-.2 2.7,1.2Z';
const PLIS = 'M3.1,-3.7Q1.4,-2.8 1.5,-.4M-2.6,-3.9Q-.6,-4.7 1.6,-4.2';

const NOMS = ['gauche', 'droite'] as const;
type Cote = 0 | 1;
const coteDe = (nom: string): Cote => (nom.endsWith('gauche') ? 0 : 1);
const luminance = (couleur: string) => [1, 3, 5].reduce((s, i) => s + parseInt(couleur.slice(i, i + 2), 16), 0) / 765;

/** Peint `corps` à sa place, à l'`allure`, sous la `lumiere`. */
export function peindreActeur(ctx: Toile, donne: Corps, { x, y, echelle }: Place, allure: Allure, lumiere: Lumiere = {}, seule?: 0 | 1): void {
  const corps = vuA(donne, allure);
  const { vue = 'face', versLaGauche = false, quart = 0, penche = 0, hoche = 0, roule = 0, souffle = 0, plie = 0, traine = 0, mains, visage = {}, coiffe } = allure;
  const sens = versLaGauche ? -1 : 1, clair = new Pinceau(ctx, lumiere, sens), haut = hauteurDuCorps(corps, allure), bassin = bassinPose(corps, allure);
  const p = phaseDe(corps, allure.marche), m = allure.marche?.ampleur ?? 0, dos = vue === 'dos', profil = vue === 'profil';
  /** De quel côté il se tourne et de combien : ses traits y glissent, sa poitrine comme son visage. */
  const cote = (dos ? -1 : 1) * (profil ? 1 : quart), glisse = 3.4 * cote, tour = QUART_DE_TOUR * cote, demi = corps.largeur / 2, bras = brasPoses(corps, allure), jambes = profil ? jambesDeProfil(corps, allure) : null;
  /** De combien le buste descend sur les genoux pliés ; de profil, les jambes pliées le portent. */
  const bas = jambes ? 0 : plie * -corps.hanche * 0.4, tasse = 1 - bas / -corps.hanche;
  const les = (choix: (nom: string) => boolean) => corps.pieces.filter((q) => choix(q.nom)), la = (nom: string) => les((q) => q === nom);

  const auBuste = (f: () => void) => dans(ctx, () => {
    ctx.translate(bassin[0], bassin[1] + bas);
    tourne(ctx, [0, corps.hanche], penche);
    if (souffle) { ctx.translate(0, corps.hanche); ctx.scale(1 + souffle * 0.01, 1 + souffle * 0.018); ctx.translate(0, -corps.hanche); }
    f();
  });
  /** Une pièce du tronc, tournée avec lui ; de dos, ses seuls aplats. */
  const duTronc = (q: PieceDuCorps, pinceau = clair) => auBuste(() => {
    for (const t of q.traces) {
      if (dos && q.nom !== 'dos' && !(t.large > 0.5 && t.haut > 0.4)) continue;
      pinceau.trace(t, cheminTourne(t, demi, tour));
    }
  });
  const laTete = () => { for (const q of la('tete')) auBuste(() => { tourne(ctx, q.pivot, hoche); peindreLaTete(clair, corps, q, visage, corps.epaules ? 0 : glisse * 1.1, dos); if (coiffe) coiffer(ctx, corps, q, coiffe, glisse * 0.3); }); };

  const surLOs = ({ de, vers, tourne: angle, longueur, angle: auRepos }: Os) => {
    ctx.translate(...vers); ctx.rotate(angle); ctx.scale(longueur, 1); ctx.rotate(-auRepos); ctx.translate(-de[0], -de[1]);
  };
  /** La pièce `q` du bras `i`, sur son os. */
  const duBras = (q: PieceDuCorps, i: Cote, pinceau: Pinceau) => {
    if (!bras || !mains) { for (const t of q.traces) pinceau.trace(t); return; }
    const { haut: os, bas: suivant, main } = bras[i], { tient, angle = 0 } = i || !aDeuxMains ? mains[i] : { ...mains[1], tient: 'hampe' as const }, repos = corps.bras![i];
    if (q.nom.startsWith('arme')) { if (tient !== 'arme') return; }
    if (/^(main|arme)/.test(q.nom)) {
      const doigts = mains[i].doigts;
      if (doigts && q.nom.startsWith('main')) {
        if (q.traces[0] !== la(q.nom)[0].traces[0]) return;
        dans(ctx, () => { ctx.translate(...main); ctx.rotate(mains?.[i].angle === undefined ? suivant.tourne : angle); peindreLesDoigts(pinceau, doigts, peauDeLaMain(corps, i), Math.sqrt(q.boite[2] * q.boite[3]) / 6.4); });
        return;
      }
      if (tient === 'paume') return;
      const serre = tient && corps.arme;
      if (serre && !i && tient !== 'arme') { peindreLePoingRetourne(pinceau, corps, main, angle); return; }
      dans(ctx, () => {
        ctx.translate(...main);
        ctx.rotate(serre && i ? angle - corps.arme!.angle : suivant.tourne - suivant.angle);
        if (q.nom.startsWith('arme')) { const g = dePlus(corps, mains[i]), a = corps.arme!.angle; ctx.translate(Math.sin(a) * g, -Math.cos(a) * g); }
        ctx.translate(-repos.poignet[0], -repos.poignet[1]);
        for (const t of q.traces) pinceau.trace(t);
      });
      return;
    }
    const immobile = Math.abs(Math.sin((os.tourne - os.angle) / 2)) < 0.06;
    dans(ctx, () => { surLOs(q.nom.startsWith('avant') ? suivant : os); for (const t of q.traces) if (!t.raccord || immobile) pinceau.trace(t); });
  };
  const lObjet = (i: Cote, pinceau: Pinceau) => {
    const tient = mains?.[i].tient;
    if (!bras || !tient || tient === 'arme' || tient === 'hampe') return;
    dans(ctx, () => {
      ctx.translate(...bras[i].main); ctx.rotate(mains[i].angle ?? 0); ctx.translate(0, -(mains[i].plusBas ?? 0));
      if (tient !== 'paume') { tient(ctx); return; }
      ctx.scale(i ? -1 : 1, 1);
      const paume = cheminDeTexte(PAUME);
      pinceau.aplat(paume, peauDeLaMain(corps, i)); pinceau.trait(paume, ENCRE_DES_FIGURINES, 0.8);
      if (!dos) { ctx.globalAlpha = 0.45; pinceau.trait(cheminDeTexte(PLIS), ENCRE_DES_FIGURINES, 0.5); ctx.globalAlpha = 1; }
    });
  };
  const leBrasNu = (i: Cote, pinceau: Pinceau) => { for (const q of les((nom) => /^(bras|avant-bras)-/.test(nom) && coteDe(nom) === i)) duBras(q, i, pinceau); };
  /** Une main, son arme et son objet sous les doigts. */
  const laMain = (i: Cote, pinceau: Pinceau) => {
    for (const q of la(`arme-${NOMS[i]}`)) duBras(q, i, pinceau);
    lObjet(i, pinceau);
    for (const q of la(`main-${NOMS[i]}`)) duBras(q, i, pinceau);
  };
  /** Un bras entier, de l'épaule à ce que tient sa main. */
  const leBras = (i: Cote, pinceau: Pinceau) => auBuste(() => { leBrasNu(i, pinceau); laMain(i, pinceau); });
  /** Ses deux mains sur une hampe : ce qu'il tient passe devant lui, entre ses deux bras. */
  const aDeuxMains = mains?.[0].tient === 'hampe';
  const leBouclier = () => { for (const q of la('bouclier')) auBuste(() => dans(ctx, () => {
    if (bras) { const { coude, bas: os } = bras[0]; ctx.translate(...coude); ctx.rotate((os.tourne - os.angle) / 2); ctx.translate(-corps.bras![0].coude[0], -corps.bras![0].coude[1]); }
    for (const t of q.traces) clair.trace(t);
  })); };

  /** Une jambe vue de face ou de dos, qui balance d'un bloc. */
  const laJambe = (q: PieceDuCorps) => dans(ctx, () => {
    const i = coteDe(q.nom), pas = p + (i ? Math.PI : 0), [hx, hy] = corps.jambes ? corps.jambes[i].hanche : q.pivot;
    ctx.scale(1 + plie * 0.1, tasse); ctx.translate(hx, hy); ctx.rotate(-Math.sin(pas) * m * 0.16 * (i ? 1 : -1)); ctx.translate(-hx, -hy - Math.max(0, Math.cos(pas)) * 3.8 * m);
    for (const t of q.traces) if (!dos || t.large >= 0.4) clair.trace(t);
  });
  const laRobe = (q: PieceDuCorps) => dans(ctx, () => {
    const balance = Math.sin(p) * 0.07 * m;
    ctx.translate(...bassin);
    ctx.scale(1 + plie * 0.14, tasse); ctx.transform(1, 0, balance, 1, -balance * corps.hanche, 0);
    for (const t of q.traces) clair.trace(t, cheminTourne(t, demi, tour));
  });
  const lesJambesDeProfil = ([loin, pres]: readonly [JambePosee, JambePosee]) => {
    const [duFond, duDevant] = jambesJouees(corps), peinte = (J: Jambe, { ou }: JambePosee, pinceau: Pinceau) => { for (const t of J.traces) pinceau.trace(t, cheminPlie(t, ou)); };
    peinte(duFond, loin, clair.aLOmbre); peinte(duDevant, pres, clair);
    if (!corps.robe) return;
    /** Chaque point de l'étoffe suit la foulée, ou l'écart de ses appuis, davantage vers l'ourlet, et descend avec le bassin. */
    const { demi: ourlet, traces } = corps.robe, [X0, X1] = allure.appuis?.map((a) => a.x) ?? [0, 0], milieu = allure.appuis ? (X0 + X1) / 2 : 0;
    const ouverte = allure.appuis ? Math.min(2.2, Math.abs(X1 - X0) / (-corps.hanche * 0.5)) : Math.abs(Math.sin(p)) * m;
    const ou = ([X, Y]: Point): Point => {
      const d = Math.max(0, 1 - Y / corps.hanche), n0 = X / (ourlet * (0.66 + 0.34 * Math.min(1, d))), n = n0 + tour * Math.max(0, 1 - n0 ** 2);
      return [bassin[0] * (1 - d) + milieu * d + n * (8.4 + (8.6 * ouverte - 0.8) * d) + d * m * (1.5 * Math.sin(2 * p + 2.4 * n) - 1.2), Y + bassin[1] * (1 - d) - d * m * (1.2 * Math.abs(Math.sin(p)) + 0.9 * Math.sin(2 * p + 3.1 * n + 1))];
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
  /** Une jupe de mailles ou d'étoffe, du bassin au-dessus des bottes : son ourlet s'ouvre sur les genoux et s'arrête au sol. */
  const laJupe = (q: PieceDuCorps, posees: readonly [JambePosee, JambePosee]) => {
    const [bx, by] = bassin, hy = corps.hanche, bout = q.boite[1] + q.boite[3], demie = q.boite[2] / 2, X = corps.jambes!.flatMap((J, i) => [posees[i].ou(J.genou)[0], posees[i].ou(J.cheville)[0] * 0.55 + posees[i].ou(J.genou)[0] * 0.45]);
    const [avant, arriere] = [Math.max(...X) + demie * 0.42, Math.min(...X) - demie * 0.42], court = Math.min(1, (-2.2 - hy - by) / (bout - hy)), ou = ([px, py]: Point): Point => {
      const d = Math.max(0, (py - hy) / (bout - hy)), n = px / demie, pousse = n > 0 ? n * Math.max(0, avant - bx - demie) : -n * Math.min(0, arriere - bx + demie);
      return [px + bx + pousse * d, hy + by + (py - hy) * court];
    };
    for (const t of q.traces) clair.trace(t, cheminPlie(t, ou));
  };
  /** De trois quarts, l'épaulière du côté `i`, qui suit son bras. */
  const lEpauliereDuBras = (nom: string, i: Cote, pinceau: Pinceau) => { for (const q of la(nom)) auBuste(() => { const [ex, ey] = bras?.[i].epaule ?? q.pivot, monte = bras ? borne((ey - bras[i].coude[1]) / 12) * (i ? -0.5 : 0.4) : 0; ctx.translate(ex, ey); ctx.rotate(monte); ctx.translate(-q.pivot[0], -q.pivot[1]); for (const t of q.traces) pinceau.trace(t); }); };
  /** Son bouclier, au bras du fond, vu de biais et d'aplomb, tenu devant lui. */
  const leBouclierDeCote = () => { for (const q of la('bouclier')) auBuste(() => {
    const [x0, y0, l, h] = q.boite, { coude, main } = bras![0];
    ctx.translate(main[0] * 0.7 + coude[0] * 0.3, main[1] * 0.7 + coude[1] * 0.3); ctx.rotate(-0.6 * penche); ctx.scale(0.74, 1); ctx.translate(-x0 - l / 2, -y0 - h / 2);
    for (const t of q.traces) clair.trace(t);
  }); };
  /** De trois quarts, dessiné tel quel : le bras libre au fond, l'arme du côté de qui regarde. Cet ordre ne change jamais. */
  const deTroisQuarts = () => {
    const ombre = clair.aLOmbre, tels = (nom: string, pinceau = clair) => { for (const q of la(nom)) auBuste(() => { for (const t of q.traces) pinceau.trace(t); }); };
    for (const q of la('dos')) auBuste(() => {
      const [px, py] = q.pivot, libre = Math.cos(penche);
      ctx.translate(px, py); ctx.rotate(-0.8 * penche * libre + 0.6 * Math.max(-0.4, traine)); ctx.scale(1, Math.min(1, Math.max(0.2, (-py * Math.cos(penche) - Math.abs(Math.sin(penche)) * 9 - bassin[1] - 2) / q.boite[3]))); ctx.translate(-px, -py);
      for (const t of q.traces) clair.trace(t);
    });
    if (aDeuxMains) auBuste(() => leBrasNu(0, ombre)); else leBras(0, ombre);
    lEpauliereDuBras('epaule-fond', 0, ombre);
    const [duFond, duDevant] = corps.jambes!;
    for (const [J, { ou }, pinceau] of [[duFond, jambes![0], ombre], [duDevant, jambes![1], clair]] as const) for (const t of J.traces) pinceau.trace(t, cheminPlie(t, ou));
    for (const q of la('bassin')) dans(ctx, () => { ctx.translate(...bassin); tourne(ctx, [0, corps.hanche], penche * 0.45); for (const t of q.traces) clair.trace(t); });
    for (const q of la('robe')) laJupe(q, jambes!);
    tels('buste');
    leBouclierDeCote();
    laTete();
    auBuste(() => { for (const q of la('arme-droite')) duBras(q, 1, clair); lObjet(1, clair); if (aDeuxMains) for (const q of la('main-gauche')) duBras(q, 0, ombre); leBrasNu(1, clair); for (const q of la('main-droite')) duBras(q, 1, clair); });
    lEpauliereDuBras('epaules', 1, clair);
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
    const enBoule: Point = [sens * bassin[0] * echelle, corps.hanche * 0.56 * echelle];
    if (seule === undefined) dans(ctx, () => {
      /** Son ombre suit son bassin, et s'allonge sous un buste qui se couche. */
      const couche = Math.abs(Math.sin(penche)), long = -corps.hanche * 0.7 * couche;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath();
      ctx.ellipse(sens * (bassin[0] + Math.sign(penche) * long) * echelle, -0.04 * corps.largeur * echelle, (corps.largeur * 0.74 + long * 0.6) * echelle, corps.largeur * 0.14 * echelle, 0, 0, 7); ctx.fill();
    });
    /** Il roule sur la tête, les épaules puis les reins : son milieu monte, puis descend. */
    if (roule) { ctx.translate(0, 0.3 * Math.sin(roule) * corps.hanche * echelle); tourne(ctx, enBoule, sens * roule); }
    ctx.translate(0, -haut * echelle);
    ctx.scale(echelle * sens * (profil ? 1 : 1 - 0.26 * quart), echelle);
    if (seule === 1) { auBuste(() => { leBrasNu(1, clair); laMain(1, clair); }); lEpauliereDuBras('epaules', 1, clair); }
    else if (seule === 0) auBuste(() => { for (const q of la('main-gauche')) duBras(q, 0, clair.aLOmbre); });
    else if (!corps.bras) peindreLaBete(clair, corps, allure);
    else (corps.epaules ? deTroisQuarts : profil ? deProfil : dos ? deDos : deFace)();
  });
}

/** Une main de trois quarts, le poignet près de l'origine, à la taille d'un poing de cinq unités : le bras en vient de la gauche,
 *  sauf sur une hampe, dressée de bas en haut. Son contour, puis ses plis. */
const LES_DOIGTS: Record<Doigts, readonly [contour: string, plis: string]> = {
  ouverts: ['M-2.6,-2Q-1.2,-2.8 .2,-2.7Q1.6,-5 3.4,-5.2Q4.6,-5 4.1,-3.9L2.6,-2.3L6.4,-2.2Q7.6,-1.9 7.2,-1Q8.3,-.4 7.6,.4Q8,1.3 6.9,1.5Q6.6,2.4 5.4,2.3L1.4,2.7Q-1.2,3 -2.6,2Z', 'M3.2,-.8H7M3.2,.5H7.4M3,1.6H6.7'],
  offerts: ['M-2.6,-1.4Q-.8,-1.6 .6,-1.2Q1.6,-3.6 3.2,-3.8Q4.4,-3.4 3.8,-2.4L2.9,-.7Q5.4,-.9 7.4,-2.2Q8.6,-2.4 8.4,-1.2Q6.6,1.8 2.6,2.5Q-.8,3 -2.6,2Z', 'M3,-.6Q4.6,.2 6.4,-.6'],
  serres: ['M-2.9,-1.6Q-2.8,-3.2 -1.4,-3.2L-.6,-4.4Q.6,-5.2 1.9,-4.2Q3.2,-3.4 2.9,-1.9L3,1.7Q2.9,3 1.6,3H-1.6Q-2.9,2.9 -2.9,1.6Z', 'M.4,-1.6H2.9M.2,-.1H3M.4,1.5H2.9M-1.4,-3.2Q.4,-3.4 1.6,-2.6'],
  saisis: ['M-2.6,-2Q-1.4,-2.8 0,-2.9Q.8,-4.2 2.2,-4.2Q3.6,-4 3.4,-3L6.2,-2.9Q7.4,-2.6 7.4,-1.2L7.2,2.4Q7,3.7 5.9,3.6Q5.2,4.4 4.2,3.7Q3.2,4.3 2.4,3.4L.8,2.8Q-1.2,2.9 -2.6,2Z', 'M2.7,-1.6L2.5,3.2M4.3,-1.7L4.2,3.5M5.9,-1.6L5.9,3.4'],
};
function peindreLesDoigts(pinceau: Pinceau, doigts: Doigts, peau: string, taille: number): void {
  const { ctx } = pinceau, [contour, plis] = LES_DOIGTS[doigts], p = cheminDeTexte(contour);
  ctx.scale(taille, taille);
  pinceau.aplat(p, peau); pinceau.trait(p, ENCRE_DES_FIGURINES, 0.9);
  ctx.globalAlpha = 0.7; pinceau.trait(cheminDeTexte(plis), ENCRE_DES_FIGURINES, 0.5); ctx.globalAlpha = 1;
}

const peauDeLaMain = (corps: Corps, i: Cote): string => corps.pieces.find((q) => q.nom === `main-${NOMS[i]}`)?.traces.find((t) => t.fond)?.fond ?? '#d9a98a';

/** La main gauche fermée sur un objet : le poing qui tient l'arme, retourné. */
function peindreLePoingRetourne(pinceau: Pinceau, corps: Corps, main: Point, angle: number): void {
  const { ctx } = pinceau, [x, y] = corps.bras![1].poignet;
  dans(ctx, () => {
    ctx.translate(...main); ctx.scale(-1, 1); ctx.rotate(-angle - corps.arme!.angle); ctx.translate(-x, -y);
    for (const q of corps.pieces) if (q.nom === 'main-droite') for (const t of q.traces) pinceau.trace(t);
  });
}

/** Une bête : chaque pièce tourne sur son pivot, portée par celle qui la porte. */
function peindreLaBete(pinceau: Pinceau, corps: Corps, allure: Allure): void {
  const { ctx } = pinceau, angle = anglesDeLaBete(corps, allure), nommee = new Map(corps.pieces.map((q) => [q.nom, q]));
  const poser = (q: PieceDuCorps) => { const porteuse = q.parent === undefined ? undefined : nommee.get(q.parent); if (porteuse) poser(porteuse); tourne(ctx, q.pivot, angle(q.nom)); };
  for (const q of corps.pieces) dans(ctx, () => { poser(q); if (q.nom === 'tete') peindreLaTete(pinceau, corps, q, allure.visage ?? {}, 0, false); else for (const t of q.traces) pinceau.trace(t); });
}

/** La tête, qui joue : sans réglage, celle du modèle ; de dos, ses seuls aplats. */
function peindreLaTete(pinceau: Pinceau, corps: Corps, q: PieceDuCorps, { colere, regard = [0, 0], clos = 0, sourire = 0, ouvre = 0 }: Mimique, glisse: number, dos: boolean): void {
  const { ctx } = pinceau, yeux = corps.visage?.yeux ?? [], bouche = corps.visage?.bouche ?? null;
  const largeur = q.boite[2], parle = !!bouche && (ouvre > 0.03 || sourire !== 0);
  const entreLesYeux = yeux.length > 1 ? (Math.max(...yeux.map(([x]) => x)) + Math.min(...yeux.map(([x, , l]) => x + l))) / 2 : q.pivot[0];
  const leCrane = craneDe(q, yeux[0]), crane = q.traces.indexOf(leCrane), [cx, demi] = [centre(leCrane.boite)[0], leCrane.boite[2] / 2];
  const regardLarge = yeux.length ? Math.max(...yeux.map(([x, , l]) => x + l)) - Math.min(...yeux.map(([x]) => x)) : 0;
  /** L'écart d'un trait au milieu du visage, du côté où il se tourne, en demi-crânes. */
  const ecart = (t: TraceDuCorps) => ((centre(t.boite)[0] - cx) / demi) * Math.sign(glisse);
  /** Le visage tourne comme un tambour : ses traits glissent au milieu et s'arrêtent à son bord, yeux et sourcils ensemble ;
   *  l'oreille du côté où il se tourne passe derrière la joue. */
  const deTravers = (t: TraceDuCorps, rang: number) => {
    if (rang < crane && t.large < 0.35) return ecart(t) > 0 ? -glisse * 0.6 : 0;
    if (t.visage && t.visage !== 'bouche') return glisse * (1 - Math.min(1, regardLarge / largeur));
    return glisse * (1 - Math.min(1, (t.visage && bouche ? bouche[2] : t.boite[2]) / largeur)) * Math.max(0, 1 - ecart(t) ** 2);
  };
  /** Une mèche qui pend du côté où il se tourne, une queue de cheval : elle tombe derrière lui. */
  const derriere = (t: TraceDuCorps, rang: number) => rang > crane && t.matiere === 'cheveux' && glisse !== 0 && ecart(t) > 0.95;
  const premiere = q.traces.find((t) => t.visage === 'bouche');
  if (dos) { peindreLaNuque(pinceau, q, yeux[0]); return; }
  for (const [rang, t] of q.traces.entries()) if (derriere(t, rang)) dans(ctx, () => { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0); pinceau.trace(t); });
  for (const [rang, t] of q.traces.entries()) {
    if (derriere(t, rang)) continue;
    dans(ctx, () => {
      ctx.translate(deTravers(t, rang), 0);
      if (t.visage === 'oeil' || t.visage === 'pupille') {
        const [X] = centre(t.boite), oeil = yeux.find(([x, , l]) => X >= x && X <= x + l), Y = oeil ? centre(oeil)[1] : centre(t.boite)[1];
        ctx.translate(0, Y); ctx.scale(1, Math.max(0.08, 1 - clos)); ctx.translate(0, -Y);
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
  const crane = craneDe(q, oeil), y = oeil?.[1] ?? centre(crane.boite)[1], apres = q.traces.slice(q.traces.indexOf(crane) + 1).filter((t) => !t.visage && t.matiere !== 'peau');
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
    ctx.translate(X, Y + colere * 0.35 + clos * 1.6); ctx.rotate(s * colere * -0.32); ctx.translate(-X, -Y);
    pinceau.trace(t);
  });
}

/** Le tracé `t` d'une bouche qui parle ou sourit. Une gueule dessinée ouverte s'étire et se resserre ; une mâchoire et ses
 *  crocs descendent sur le noir de la bouche ; une bouche d'un trait s'ouvre ou se courbe. */
function laBouche(pinceau: Pinceau, t: TraceDuCorps, enTete: boolean, premiere: TraceDuCorps, boite: Boite, largeurDeTete: number, ouvre: number, sourire: number): void {
  const { ctx } = pinceau, [, y, l, h] = boite, bee = !!premiere.fond && luminance(premiere.fond) < 0.2;
  if (bee) { ctx.translate(0, y); ctx.scale(1, 0.24 + 1.02 * ouvre); ctx.translate(0, -y); pinceau.trace(t); return; }
  const chute = ouvre * largeurDeTete * 0.14, [px, py, pl, ph] = premiere.boite, cx = px + pl / 2, enChair = !!premiere.fond && ph > pl * 0.35;
  if (enChair) {
    if (enTete && chute > 0) { ctx.fillStyle = pinceau.teinte(FOND_DE_BOUCHE); ctx.beginPath(); ctx.ellipse(cx, y + h * 0.3 + chute / 2, l * 0.42, h * 0.3 + chute / 2, 0, 0, 7); ctx.fill(); }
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
