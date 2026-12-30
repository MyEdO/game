/**
 * LES FIGURANTS : les pions d'un combat joués par le studio d'animation (`hotes/kit/animation/`). Une figurine à deux bras se
 * tourne de trois quarts (`acteurs.ts`), se tient en garde, court, frappe, pare, plie et tombe à la place de son dessin de face ;
 * les autres pions gardent le leur. Tout se joue sur l'horloge d'une animation de la page, que l'arrêt sur image suspend avec
 * les autres. MyEdO/game#7981
 */
import { peindreActeur, surLArme } from '../kit/animation/acteur';
import { assaut, CHUTE, EMOIS, GARDE_DE, RAGE, RECEPTIONS, RELEVE, RUGIT_MS, type NomDAssaut } from '../kit/animation/assauts';
import type { Corps } from '../kit/animation/corps';
import { enMarche, porter } from '../kit/animation/gestes';
import type { Allure, Main } from '../kit/animation/pose';
import { jouer, peindreLeSillage, saisir, type Temps } from '../kit/animation/postures';
import { trajet } from '../kit/animation/temps';
import { apresLeTir, AVANT_LE_TIR_MS, enMainAuTir, tir, viser, type NomDeTir } from '../kit/animation/tirs';
import type { Point } from '../kit/animation/trace';
import { mouvementReduit, type NomDeProjectile } from '../kit/effets';
import { adoucie, borne, fenetre } from '../kit/peinture';
import { hash32 } from '../../src/lib/hash';
import { acteurDe } from './acteurs';
import type { figurine } from './figures';

type ApparenceDePion = Parameters<typeof figurine>[0];
/** Le corps qui joue la figurine de `apparence` ; `null` pour une bête, un corps couché ou une monture. */
export function corpsAJouer(apparence: ApparenceDePion): Corps | null {
  const corps = apparence.vue ? null : acteurDe(apparence);
  return corps?.deCote ? corps : null;
}

type Sens = -1 | 1;
/** Un temps du jeu d'un figurant, et de combien il est monté ou descendu à l'écran quand il y arrive. */
type Joue = readonly [temps: Temps, y: number];
/** Une course : ses instants, et la longueur courue à chacun, aux unités de la figurine. */
interface Course { de: number; a: number; etapes: readonly (readonly [ms: number, chemin: number])[] }
interface Figurant {
  corps: Corps; toile: HTMLCanvasElement; graine: number; finesse: number;
  /** Il tient une arme, de ses deux mains. */
  arme: boolean; deux: boolean;
  /** Le côté où il regarde au départ de son horloge, puis chaque instant où il se tourne. */
  sens: Sens; voltes: (readonly [ms: number, sens: Sens])[];
  jeu: Joue[]; courses: Course[];
  /** Il gît une fois son jeu fini ; l'instant où ses jambes lâchent. */
  couche: boolean; tombe: number | null;
  /** L'instant où il prend souffle pour rugir. */
  rage: number | null;
  /** Ce qui le tient : la peur, ou son courage brisé. */
  emoi: keyof typeof EMOIS | null;
  /** Son dernier tir, l'instant où il part, et de combien sa cible est au-dessus de l'horizon, en radians. */
  tir: readonly [nom: NomDeTir, ms: number, pente: number] | null;
  horloge: Animation | null;
}
const figurants = new WeakMap<HTMLElement, Figurant>();
/** Le studio joue-t-il ce pion ? */
export const estJoue = (el: HTMLElement | null): boolean => !!el && figurants.has(el);

/** La toile d'un figurant dans le repère de son pion, à la place d'un pas de côté et d'une arme au bout du bras, et son pied
 *  dans ce repère (`PIED_DU_PION`). */
const TOILE = { x: -100, y: -60, largeur: 300, hauteur: 230 } as const, PIED = [50, 130] as const;

/** Confie le pion `el` au studio, tourné vers `sens`, ou lui rend son dessin (`null`). */
export function confier(el: HTMLElement, apparence: ApparenceDePion | null, sens: Sens): void {
  const avant = figurants.get(el), corps = apparence && corpsAJouer(apparence), toile = avant?.toile ?? document.createElement('canvas');
  const joue = !!corps && !!toile.getContext('2d');
  el.classList.toggle('en-jeu', joue);
  if (!joue) { avant?.horloge?.cancel(); toile.remove(); figurants.delete(el); return; }
  const main = apparence!.portee?.portees.find(({ cle, point }) => cle.champ === 'apparence' && point === 'main'), tient = { corps: corps!, arme: !!corps!.arme, deux: main?.mains === 2 && !corps!.arme?.corde, finesse: 0 };
  if (avant) { Object.assign(avant, tient); return; }
  toile.className = 'figurant';
  toile.style.cssText = `left:${TOILE.x}px;top:${TOILE.y}px;width:${TOILE.largeur}px;height:${TOILE.hauteur}px`;
  el.querySelector(':scope > svg.figurine')!.after(toile);
  figurants.set(el, { ...tient, toile, graine: hash32('figurant', apparence!.id ?? '') % 97, sens, voltes: [], jeu: [], courses: [], couche: false, tombe: null, rage: null, emoi: null, tir: null, horloge: null });
}

/** L'instant où en est l'horloge d'un figurant, à la vitesse 1 ; `null` au repos. */
const instant = (f: Figurant): number | null => (f.horloge?.playState === 'finished' ? null : (f.horloge?.currentTime as number | null | undefined) ?? null);
/** Ajoute `jeu` à ce que joue `f`, ses instants comptés de maintenant : ce qui devait suivre son premier temps n'a plus lieu. */
function ajouter(f: Figurant, jeu: readonly Joue[], jusqua: number, vitesse: number): void {
  const t0 = depart(f, jusqua, vitesse), neuf = jeu.map(([[t, ...reste], y]): Joue => [[t + t0, ...reste] as Temps, y]);
  if (neuf.length) f.jeu = [...f.jeu.filter(([[t]]) => t < neuf[0][0][0]), ...neuf];
}
/** L'instant de maintenant à l'horloge de `f`, qui tourne encore au moins `jusqua` millisecondes. */
function depart(f: Figurant, jusqua: number, vitesse: number): number {
  const t0 = instant(f);
  if (t0 !== null) { const duree = f.horloge!.effect!.getTiming().duration as number; if (t0 + jusqua > duree) f.horloge!.effect!.updateTiming({ duration: t0 + jusqua }); return t0; }
  Object.assign(f, { jeu: [], courses: [], voltes: [], tombe: null, rage: null, tir: null });
  f.horloge = f.toile.animate([], { duration: jusqua });
  f.horloge.playbackRate = vitesse;
  const image = () => {
    if (!f.toile.isConnected) return;
    const ms = instant(f);
    if (ms === null) { f.sens = tourneVers(f); f.finesse = 0; seTenir(f); return; }
    peindre(f, ms);
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
  return 0;
}

/** Le côté où il regarde pour finir. */
const tourneVers = (f: Figurant): Sens => f.voltes[f.voltes.length - 1]?.[1] ?? f.sens;
/** Le jeu entier d'un figurant : ses temps, puis sa chute. */
function tous(f: Figurant): readonly Joue[] {
  const { jeu, tombe, couche } = f, dernier = tourneVers(f);
  if (tombe !== null) { const avant = jeu.filter(([[t]]) => t < tombe); return [...avant, ...surPlace(CHUTE, dernier).slice(avant.length ? 1 : 0).map(([[t, ...reste], y]): Joue => [[t + tombe, ...reste] as Temps, y])]; }
  return jeu.length ? jeu : [[[0, couche ? -DANS_SA_CASE[0] * dernier : 0, couche ? 'surLeDos' : 'garde'], 0]];
}
/** Le temps que met son arme à passer de sa garde à sa course. */
const ELAN_MS = 180;
/** Le temps d'une volte, de part et d'autre de son milieu, tel que le montre le studio. */
const VOLTE_MS = 110;
/** La place et l'allure de `f` à `ms`. */
function enScene(f: Figurant, ms: number): { place: { x: number; y: number; echelle: 1 }; allure: Allure } {
  const { corps, voltes, courses } = f, i = voltes.reduce((n, [t], k) => (t <= ms + VOLTE_MS ? k : n), -1), avant = i > 0 ? voltes[i - 1][1] : f.sens, [volte, apres] = voltes[i] ?? [Infinity, avant];
  const court = courses.find(({ de, a }) => ms >= de && ms < a), tourne = apres !== avant;
  if (court) {
    const { marche } = trajet(ms, court.etapes, 1), versLaGauche = (ms >= volte ? apres : avant) < 0, ecart = Math.abs(ms - volte);
    /** Il se retourne sans s'arrêter : on le voit de face au passage. */
    const a: Allure = tourne && ecart < VOLTE_MS ? { vue: 'face', quart: (0.8 * ecart) / VOLTE_MS, marche, versLaGauche } : enMarche(corps, marche, versLaGauche);
    const mains = porter(corps, a, f.emoi === 'deroute' ? [['couvre'], f.arme ? ['garde', 'arme'] : ['couvre']] : corps.arme?.corde ? [['garde', 'arme'], null] : [f.deux ? 'hampe' : null, f.arme ? [f.deux ? 'garde' : 'charge', 'arme'] : null]);
    /** Il part de sa garde. */
    const k = a.vue === 'face' ? 1 : adoucie(fenetre(ms, court.de, court.de + ELAN_MS)), garde = k < 1 && jouer(corps, 0, [[0, 0, f.emoi ? GARDE_DE[f.emoi] : 'garde']], { echelle: 1, versLaGauche, graine: f.graine, objet: f.arme ? 'arme' : undefined, aDeux: f.deux ? 1 : 0 }).allure.mains!;
    const de = (m: Main, i: 0 | 1): Main => { if (!garde) return m; const { ou: [x, y], angle = m.angle } = garde[i]; return { ...m, ou: [x + (m.ou[0] - x) * k, y + (m.ou[1] - y) * k], ...(m.angle === undefined ? {} : { angle: angle! + (m.angle - angle!) * k }) }; };
    return { place: { x: PIED[0], y: PIED[1], echelle: 1 }, allure: { ...a, mains: mains && [de(mains[0], 0), de(mains[1], 1)] } };
  }
  const jeu = tous(f).map(([t, y]): Joue => (f.emoi && t[2] === 'garde' ? [[t[0], t[1], GARDE_DE[f.emoi], t[3], t[4]], y] : [t, y])), n = jeu.findIndex(([[t]]) => t > ms), b = jeu[n < 0 ? jeu.length - 1 : n], a = n < 0 ? b : jeu[Math.max(0, n - 1)];
  const { x, allure } = jouer(corps, ms, jeu.map(([t]) => t), {
    echelle: 1, versLaGauche: (tourne ? avant : apres) < 0, demiTour: tourne ? volte : undefined, graine: f.graine, ...(f.rage !== null && ms > f.rage + RUGIT_MS[0] && ms < f.rage + RUGIT_MS[1] ? { visage: { colere: 1, ouvre: 1 } } : {}), ...(f.arme ? f.tir ? enMainAuTir(f.tir[0], ms - f.tir[1]) : { objet: 'arme' as const } : {}),
    aDeux: f.deux && !f.couche ? 1 : f.deux ? 1 - borne(f.tombe === null ? 1 : fenetre(ms, f.tombe, f.tombe + 200)) : 0,
  });
  return { place: { x: PIED[0] + x, y: PIED[1] + a[1] + (b[1] - a[1]) * (a === b ? 0 : adoucie(fenetre(ms, a[0][0], b[0][0]))), echelle: 1 }, allure: f.tir ? viser(corps, allure, f.tir[0], ms - f.tir[1], f.tir[2]) : allure };
}

const SILLAGE = '#fff4d6';
/** Peint `f` à `ms` sur sa toile, à la finesse où l'écran la montre. */
function peindre(f: Figurant, ms: number): void {
  const { toile, corps } = f, ctx = toile.getContext('2d')!;
  if (!f.finesse) {
    f.finesse = Math.min(4, Math.max(1, (toile.getBoundingClientRect().width / TOILE.largeur) * window.devicePixelRatio || 1));
    toile.width = Math.ceil(TOILE.largeur * f.finesse); toile.height = Math.ceil(TOILE.hauteur * f.finesse);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, toile.width, toile.height);
  ctx.setTransform(f.finesse, 0, 0, f.finesse, -TOILE.x * f.finesse, -TOILE.y * f.finesse);
  const { place, allure } = enScene(f, ms);
  if (corps.arme && f.jeu.length) peindreLeSillage(ctx, corps, ms, (t) => enScene(f, Math.max(0, t)), corps.arme.auDessus, SILLAGE);
  peindreActeur(ctx, corps, place, allure);
}
/** Peint `f` au repos : en garde, ou à terre. */
const seTenir = (f: Figurant) => { Object.assign(f, { jeu: [], courses: [], voltes: [], tombe: null, rage: null, tir: null }); peindre(f, 0); };

/** Le pion `el` à son repos après ce pas : debout ou à terre ; ce qui l'y mène se joue. */
export function tenir(el: HTMLElement, couche: boolean, vitesse: number): void {
  const f = figurants.get(el);
  if (!f) return;
  const neuf = !f.finesse, change = f.couche !== couche && !neuf && !mouvementReduit();
  f.couche = couche;
  /** Touché, il plie d'abord sous le coup. */
  if (change && couche) { const plie = instant(f) !== null && f.jeu.length ? 120 : 0; f.tombe = depart(f, plie + FIN_DE_LA_CHUTE_MS, vitesse) + plie; }
  else if (change) { f.tombe = null; ajouter(f, surPlace(RELEVE, f.sens), RELEVE[RELEVE.length - 1][0], vitesse); }
  else if (instant(f) === null) { f.finesse = 0; seTenir(f); }
}
/** Ce que dure une chute. */
export const FIN_DE_LA_CHUTE_MS = CHUTE[CHUTE.length - 1][0] + 60;

/** Arrête ce que joue le pion `el` : il est à son repos. */
export function immobiliser(el: HTMLElement): void {
  const f = figurants.get(el);
  if (f) { f.horloge?.finish(); seTenir(f); }
}

/** Le temps d'un coup d'un figurant avant qu'il touche. */
export const AVANT_LE_CHOC_MS = 760;
/** Le même quand il finit sa course : le coup part dans son élan. */
export const CHOC_DE_LA_CHARGE_MS = 340;
/** Le pion `el` finit-il de courir ? */
export function sElance(el: HTMLElement | null): boolean {
  const f = el && figurants.get(el), ms = f ? instant(f) : null;
  return !!f && ms !== null && f.courses.some(({ a }) => Math.abs(ms - a) < 200);
}
/** La distance de pied à pied où deux corps se touchent sans arme, aux unités de la figurine. */
const auContact = (a: Corps, b: Corps | undefined) => 34 + 0.28 * (a.largeur + (b ?? a).largeur);
/** L'un est devant l'autre, ou derrière, quand moins les sépare de côté. */
const EN_FACE = 30;
/** Ce dont il s'écarte au plus du milieu de sa case, d'un côté et vers le fond : ses pieds y restent, c'est son corps et son arme
 *  qui vont à l'autre. */
const DANS_SA_CASE: Point = [9, 4];
const retenu = (v: number, i: 0 | 1): number => Math.max(-DANS_SA_CASE[i], Math.min(DANS_SA_CASE[i], v));
/** Le jeu `pas`, compté depuis le milieu de sa case et mené vers `sens`, à la mesure de sa case. */
function surPlace(pas: readonly Temps[], sens: Sens): Joue[] {
  const loin = Math.max(...pas.map(([, x]) => Math.abs(x))), k = Math.min(1, DANS_SA_CASE[0] / (loin || 1));
  return pas.map(([t, x, ...reste]): Joue => [[t, x * k * sens, ...reste], 0]);
}
/** Les assauts entre lesquels choisit qui tient une arme à deux mains, à une main, ou aucune. */
const ASSAUTS_A = { deux: ['grandCoup', 'taille', 'remontant'], une: ['taille', 'remontant', 'taille', 'grandCoup'], nue: ['pied', 'epaule'] } as const satisfies Record<string, readonly NomDAssaut[]>;

/** Le pion `el` porte un coup à `vers`, dont le pied est à `[dx, dy]` du sien et le cœur à `coeur` au-dessus, aux unités de la figurine :
 *  il fait le pas qui met son arme à sa portée, touche à `choc` millisecondes, et revient. Rend où son arme touche, depuis son pied. */
export function frapper(el: HTMLElement, vers: HTMLElement, [dx, dy]: Point, coeur: number, choc: number, graine: number, vitesse: number): Point | null {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return null;
  const { corps, arme, deux } = f, sens: Sens = Math.abs(dx) < 1 ? tourneVers(f) : dx < 0 ? -1 : 1, enFace = Math.abs(dx) < EN_FACE, lance = choc < AVANT_LE_CHOC_MS, choix = ASSAUTS_A[deux ? 'deux' : arme ? 'une' : 'nue'];
  /** Derrière ou devant lui, il le touche d'un coup qui y va ; lancé, il frappe du haut de son élan. */
  const nom: NomDAssaut = arme && enFace && dy ? (dy < 0 ? 'versLeFond' : 'versNous') : arme && lance ? 'grandCoup' : choix[graine % choix.length], temps = assaut(nom, 'porte', choc, { x: 0, sens, echelle: 1 }), auChoc = temps.find(([t]) => t === choc)!;
  const { allure } = jouer(corps, choc, [auChoc], { echelle: 1, versLaGauche: sens < 0, objet: 'arme', aDeux: deux ? 1 : 0 }), long = corps.arme?.auDessus ?? 0, lame = (part: number): Point => surLArme(corps, { x: auChoc[1], y: 0, echelle: 1 }, allure, long * part);
  const X = dx - (arme ? lame(0.85)[0] : sens * auContact(corps, figurants.get(vers)?.corps)), Y = retenu(dy * 0.2, 1);
  const jeu = temps.map(([t, x, ...reste], i, { length }): Joue => { const pres = i > 0 && i < length - 1; return [[t, pres ? retenu(x + X, 0) : x, ...reste] as Temps, pres ? Y : 0]; }), au = retenu(auChoc[1] + X, 0) - auChoc[1];
  tourner(f, sens, depart(f, choc + 900, vitesse) + Math.max(VOLTE_MS, choc - AVANT_LE_CHOC_MS));
  /** Lancé, il ne repasse pas par la garde. */
  ajouter(f, lance ? jeu.filter(([[t, , posture]], i) => t > 40 && !(i < 2 && posture === 'garde')) : jeu, choc + 900, vitesse);
  if (!arme) return null;
  /** De son arme, le point le plus proche du cœur de l'autre. */
  const ecart = ([x, y]: Point) => Math.hypot(x + au - dx, y + Y - (dy - coeur));
  const [x, y] = [0.45, 0.55, 0.65, 0.75, 0.85, 0.95].map(lame).reduce((a, b) => (ecart(b) < ecart(a) ? b : a));
  return [x + au, y + Y];
}

/** Ce que joue qui envoie chaque projectile : l'arc et l'arme qui s'épaule suivent l'arme en main. */
const TIR_DE = {
  fleche: 'arc', carreau: 'arbalete', balle: 'epaule', boulet: 'sort', pierre: 'fronde', 'objet-lance': 'jet', 'trait-magique': 'sort', 'jet-de-flammes': 'sort', 'jet-de-souffle': 'souffle', eclair: 'sort', rayon: 'sort',
} as const satisfies Record<NomDeProjectile, NomDeTir>;
/** Le tir de `f` qui envoie `projectile`, ou un sort sans vol. */
function tirDe({ corps: { arme }, deux }: Figurant, projectile: NomDeProjectile | null): NomDeTir {
  const nom = projectile ? TIR_DE[projectile] : 'sort';
  return nom === 'arc' && !arme?.corde ? 'fronde' : (nom === 'epaule' || nom === 'arbalete') && !(arme?.crosse && deux) ? 'poing' : nom;
}
/** Le temps que prend le pion `el`, si le studio le joue, avant que parte ce qu'il envoie. */
export const avantLeTir = (el: HTMLElement | null): number => (estJoue(el) ? AVANT_LE_TIR_MS : 0);
/** Le pion `el` envoie à `part` millisecondes `projectile`, ou un sort, vers qui se tient à `[dx, dy]` de son pied. */
export function tirer(el: HTMLElement, projectile: NomDeProjectile | null, [dx, dy]: Point, part: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return;
  const sens: Sens = Math.abs(dx) < 1 ? tourneVers(f) : dx < 0 ? -1 : 1, nom = tirDe(f, projectile), fin = part + apresLeTir(nom), t0 = depart(f, fin, vitesse);
  f.tir = [nom, t0 + part, Math.atan2(-dy, Math.abs(dx))];
  tourner(f, sens, t0 + Math.max(VOLTE_MS, part - AVANT_LE_TIR_MS));
  ajouter(f, tir(nom, part, { x: 0, sens, echelle: 1 }).map((t): Joue => [t, 0]), fin, vitesse);
}

/** Le pion `el` reçoit à `choc` millisecondes un coup de qui se tient du côté `dx` : il le prend, le pare ou l'évite, et tombe
 *  s'il gît après lui. */
export function recevoir(el: HTMLElement, issue: keyof typeof RECEPTIONS, dx: number, choc: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return;
  const sens: Sens = dx < 0 ? -1 : dx > 0 ? 1 : f.sens, pas: readonly Temps[] = RECEPTIONS[issue], fin = choc + pas[pas.length - 1][0] + 60, t0 = depart(f, fin, vitesse);
  if (f.couche && f.tombe === null) return;
  tourner(f, sens, t0 + Math.max(VOLTE_MS, choc - 420));
  if (f.tombe !== null) f.tombe = t0 + choc + 120;
  ajouter(f, surPlace(pas, sens).map(([[t, ...reste], y]): Joue => [[Math.max(0, choc + t), ...reste] as Temps, y]), fin, vitesse);
}
/** Le pion `el` rugit de fureur, `t0` millisecondes plus tard. */
export function rugir(el: HTMLElement, t0: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || f.couche || mouvementReduit()) return;
  const duree = RAGE[RAGE.length - 1][0], de = depart(f, t0 + duree, vitesse) + t0;
  f.rage = de;
  f.jeu = [...f.jeu.filter(([[t]]) => t < de), ...surPlace(RAGE, f.sens).map(([[t, ...reste], y]): Joue => [[de + t, ...reste] as Temps, y])];
}
export type Emoi = keyof typeof EMOIS;
/** L'émoi que disent les `marques` d'un combattant : sa déroute, à défaut sa peur. */
export const emoiDe = (marques: readonly { visuel: string | null }[]): Emoi | null => (['deroute', 'effroi'] as const).find((emoi) => marques.some(({ visuel }) => visuel === emoi)) ?? null;
/** Le pion `el` vit cet `emoi`, qui change sa garde ; il le `joue` quand il en est saisi. */
export function eprouver(el: HTMLElement, emoi: Emoi | null, joue: boolean, vitesse: number): void {
  if (emoi) el.dataset.emoi = emoi; else delete el.dataset.emoi;
  const f = figurants.get(el);
  if (!f || f.emoi === emoi) return;
  const avant = f.emoi ? GARDE_DE[f.emoi] : 'garde';
  f.emoi = emoi;
  if (emoi && joue && !f.couche && !mouvementReduit()) {
    const pas: readonly Temps[] = EMOIS[emoi];
    ajouter(f, surPlace(pas.map(([t, x, posture, ...reste]): Temps => [t, x, t ? posture : avant, ...reste]), tourneVers(f)), pas[pas.length - 1][0], vitesse);
  } else if (instant(f) === null && f.finesse) seTenir(f);
}
/** Tourne `f` vers `sens` à l'instant `ms` de son horloge. */
function tourner(f: Figurant, sens: Sens, ms: number): void {
  f.voltes = f.voltes.filter(([t]) => t < ms);
  if (sens !== tourneVers(f)) f.voltes.push([ms, sens]);
}

/** Ce qu'une foulée couvre d'un mètre, aux unités de la figurine : le même quel que soit le sens du chemin à l'écran. */
const FOULEE_PAR_METRE = 32;
/** Le pion `el` court le long de `pas`, la durée de chacun, ses mètres et de combien il va à droite de l'écran, à partir de `t0`. */
export function courir(el: HTMLElement, pas: readonly (readonly [ms: number, metres: number, dx: number])[], t0: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || !pas.length || mouvementReduit()) return;
  const duree = pas.reduce((d, [ms]) => d + ms, 0), de = depart(f, t0 + duree + 300, vitesse) + t0, etapes: [number, number][] = [[de, 0]];
  let droit = true;
  for (const [ms, metres, dx] of pas) {
    const [t, chemin] = etapes[etapes.length - 1];
    /** Il part tourné du côté où son chemin le mène d'abord. */
    if (Math.abs(dx) > 1) { tourner(f, dx < 0 ? -1 : 1, droit ? de + VOLTE_MS : Math.max(t, de + VOLTE_MS)); droit = false; }
    etapes.push([t + ms, chemin + metres * FOULEE_PAR_METRE]);
  }
  const course = { de, a: de + duree, etapes };
  f.courses.push(course);
  const arrivee = saisir(f.corps, enScene(f, course.a - 1).allure);
  f.jeu = [...f.jeu.filter(([[t]]) => t < de), [[de, 0, 'garde'], 0], [[course.a, 0, 'garde', 'doux', arrivee], 0], [[course.a + 280, 0, 'garde'], 0]];
}
