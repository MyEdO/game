/**
 * LES FIGURANTS : les pions d'un combat joués par le studio d'animation (`hotes/kit/animation/`). Une figurine à deux bras se
 * tourne de trois quarts (`acteurs.ts`), se tient en garde, court, frappe, pare, plie et tombe à la place de son dessin de face ;
 * les autres pions gardent le leur. Tout se joue sur l'horloge d'une animation de la page, que l'arrêt sur image suspend avec
 * les autres. MyEdO/game#7981
 */
import { peindreActeur } from '../kit/animation/acteur';
import { assaut, CHUTE, RAGE, RECEPTIONS, RELEVE, RUGIT_MS, type NomDAssaut } from '../kit/animation/assauts';
import type { Corps } from '../kit/animation/corps';
import { enMarche, porter } from '../kit/animation/gestes';
import type { Allure } from '../kit/animation/pose';
import { jouer, peindreLeSillage, saisir, type NomDePosture, type Rythme, type Temps } from '../kit/animation/postures';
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
  figurants.set(el, { ...tient, toile, graine: hash32('figurant', apparence!.id ?? '') % 97, sens, voltes: [], jeu: [], courses: [], couche: false, tombe: null, rage: null, tir: null, horloge: null });
}

/** L'instant où en est l'horloge d'un figurant, à la vitesse 1 ; `null` au repos. */
const instant = (f: Figurant): number | null => (f.horloge?.playState === 'finished' ? null : (f.horloge?.currentTime as number | null | undefined) ?? null);
/** Ajoute `jeu` à ce que joue `f`, ses instants comptés de maintenant : ce qui devait suivre son premier temps n'a plus lieu. */
function ajouter(f: Figurant, jeu: readonly Joue[], jusqua: number, vitesse: number): void {
  const t0 = depart(f, jusqua, vitesse), neuf = jeu.map(([[t, ...reste], y]): Joue => [[t + t0, ...reste] as unknown as Temps, y]);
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
    if (ms === null) { f.sens = f.voltes[f.voltes.length - 1]?.[1] ?? f.sens; f.finesse = 0; seTenir(f); return; }
    peindre(f, ms);
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
  return 0;
}

/** Le jeu entier d'un figurant : ses temps, puis sa chute. */
function tous({ jeu, tombe, couche }: Figurant): readonly Joue[] {
  if (tombe !== null) { const avant = jeu.filter(([[t]]) => t < tombe), [[, x], y] = avant[avant.length - 1] ?? [[0, 0], 0]; return [...avant, ...CHUTE.map(([t, dx, posture, rythme]: readonly [number, number, NomDePosture, Rythme?]): Joue => [[t + tombe, x + dx, posture, rythme], y])]; }
  return jeu.length ? jeu : [[[0, 0, couche ? 'surLeDos' : 'garde'], 0]];
}
/** Le temps d'une volte, de part et d'autre de son milieu, tel que le montre le studio. */
const VOLTE_MS = 110;
/** La place et l'allure de `f` à `ms`. */
function enScene(f: Figurant, ms: number): { place: { x: number; y: number; echelle: 1 }; allure: Allure } {
  const { corps, voltes, courses } = f, i = voltes.reduce((n, [t], k) => (t <= ms + VOLTE_MS ? k : n), -1), avant = i > 0 ? voltes[i - 1][1] : f.sens, [volte, apres] = voltes[i] ?? [Infinity, avant];
  const court = courses.find(({ de, a }) => ms >= de && ms < a), tourne = apres !== avant;
  if (court) {
    const a = enMarche(corps, trajet(ms, court.etapes, 1).marche, (ms >= volte ? apres : avant) < 0);
    return { place: { x: PIED[0], y: PIED[1], echelle: 1 }, allure: { ...a, mains: porter(corps, a, corps.arme?.corde ? [['garde', 'arme'], null] : [f.deux ? 'hampe' : null, f.arme ? [f.deux ? 'garde' : 'charge', 'arme'] : null]) } };
  }
  const jeu = tous(f), n = jeu.findIndex(([[t]]) => t > ms), b = jeu[n < 0 ? jeu.length - 1 : n], a = n < 0 ? b : jeu[Math.max(0, n - 1)];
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
  /** Son socle le suit : le pion se décale de ce dont il a quitté sa place. */
  const { place, allure } = enScene(f, ms), dx = place.x - PIED[0], dy = place.y - PIED[1], pion = toile.parentElement!, s = Number(pion.style.getPropertyValue('--s')) || 1;
  pion.style.translate = `${dx * s}px ${dy * s}px`;
  ctx.translate(-dx, -dy);
  if (corps.arme && f.jeu.length) peindreLeSillage(ctx, corps, ms, (t) => enScene(f, t), corps.arme.auDessus, SILLAGE);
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
  if (change && couche) f.tombe = depart(f, FIN_DE_LA_CHUTE_MS, vitesse);
  else if (change) { f.tombe = null; ajouter(f, RELEVE.map((t): Joue => [t, 0]), RELEVE[RELEVE.length - 1][0], vitesse); }
  else if (instant(f) === null) { f.finesse = 0; seTenir(f); }
}
const FIN_DE_LA_CHUTE_MS = CHUTE[CHUTE.length - 1][0] + 60;

/** Arrête ce que joue le pion `el` : il est à son repos. */
export function immobiliser(el: HTMLElement): void {
  const f = figurants.get(el);
  if (f) { f.horloge?.finish(); seTenir(f); }
}

/** Le temps d'un coup d'un figurant avant qu'il touche. */
export const AVANT_LE_CHOC_MS = 760;
/** La distance où deux corps croisent le fer, de pied à pied, aux unités de la figurine : plus loin s'ils sont larges, moins
 *  si l'un est devant l'autre, à `dx` de côté. */
const auContact = (a: Corps, b: Corps | undefined, dx: number) => (Math.abs(dx) < 30 ? 32 : 34 + 0.28 * (a.largeur + (b ?? a).largeur));
/** Les assauts entre lesquels choisit qui tient une arme à deux mains, à une main, ou aucune. */
const ASSAUTS_A = { deux: ['grandCoup', 'taille', 'remontant'], une: ['taille', 'remontant', 'taille', 'grandCoup'], nue: ['pied', 'epaule'] } as const satisfies Record<string, readonly NomDAssaut[]>;

/** Le pion `el` porte un coup à `vers`, qui se tient à `[dx, dy]` de son pied, aux unités de la figurine : il fait le pas qui le met à
 *  sa portée, touche à `choc` millisecondes, et revient. */
export function frapper(el: HTMLElement, vers: HTMLElement, [dx, dy]: Point, choc: number, graine: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return;
  const sens: Sens = Math.abs(dx) < 1 ? f.voltes[f.voltes.length - 1]?.[1] ?? f.sens : dx < 0 ? -1 : 1, X = dx - sens * auContact(f.corps, figurants.get(vers)?.corps, dx), choix = ASSAUTS_A[f.deux ? 'deux' : f.arme ? 'une' : 'nue'];
  const jeu = assaut(choix[graine % choix.length], 'porte', choc, { x: 0, sens, echelle: 1 }).map(([t, x, ...reste], i, { length }): Joue => { const pres = i > 0 && i < length - 1; return [[t, x + (pres ? X : 0), ...reste] as Temps, pres ? dy * (Math.abs(dx) < 30 ? 0.45 : 0.8) : 0]; });
  tourner(f, sens, depart(f, choc + 900, vitesse) + Math.max(0, choc - AVANT_LE_CHOC_MS));
  ajouter(f, jeu, choc + 900, vitesse);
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
  const sens: Sens = Math.abs(dx) < 1 ? f.voltes[f.voltes.length - 1]?.[1] ?? f.sens : dx < 0 ? -1 : 1, nom = tirDe(f, projectile), fin = part + apresLeTir(nom), t0 = depart(f, fin, vitesse);
  f.tir = [nom, t0 + part, Math.atan2(-dy, Math.abs(dx))];
  tourner(f, sens, t0 + Math.max(0, part - AVANT_LE_TIR_MS));
  ajouter(f, tir(nom, part, { x: 0, sens, echelle: 1 }).map((t): Joue => [t, 0]), fin, vitesse);
}

/** Le pion `el` reçoit à `choc` millisecondes un coup de qui se tient du côté `dx` : il le prend, le pare ou l'évite, et tombe
 *  s'il gît après lui. */
export function recevoir(el: HTMLElement, issue: keyof typeof RECEPTIONS, dx: number, choc: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return;
  const sens: Sens = dx < 0 ? -1 : dx > 0 ? 1 : f.sens, pas: readonly (readonly [number, number, NomDePosture, Rythme?])[] = RECEPTIONS[issue], fin = choc + pas[pas.length - 1][0] + 60, t0 = depart(f, fin, vitesse);
  if (f.couche && f.tombe === null) return;
  tourner(f, sens, t0 + Math.max(0, choc - 420));
  if (f.tombe !== null) f.tombe = t0 + choc + 120;
  ajouter(f, pas.map(([t, x, posture, rythme]): Joue => [[Math.max(0, choc + t), x * sens, posture, rythme], 0]), fin, vitesse);
}
/** Le pion `el` rugit de fureur, `t0` millisecondes plus tard. */
export function rugir(el: HTMLElement, t0: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || f.couche || mouvementReduit()) return;
  const duree = RAGE[RAGE.length - 1][0], de = depart(f, t0 + duree, vitesse) + t0;
  f.rage = de;
  f.jeu = [...f.jeu.filter(([[t]]) => t < de), ...(RAGE as readonly (readonly [number, number, NomDePosture, Rythme?])[]).map(([t, x, posture, rythme]): Joue => [[de + t, x * f.sens, posture, rythme], 0])];
}
/** Tourne `f` vers `sens` à l'instant `ms` de son horloge. */
function tourner(f: Figurant, sens: Sens, ms: number): void {
  f.voltes = f.voltes.filter(([t]) => t < ms);
  if (sens !== (f.voltes[f.voltes.length - 1]?.[1] ?? f.sens)) f.voltes.push([ms, sens]);
}

/** Ce qu'une foulée couvre d'un mètre, aux unités de la figurine : le même quel que soit le sens du chemin à l'écran. */
const FOULEE_PAR_METRE = 32;
/** Le pion `el` court le long de `pas`, la durée de chacun, ses mètres et de combien il va à droite de l'écran, à partir de `t0`. */
export function courir(el: HTMLElement, pas: readonly (readonly [ms: number, metres: number, dx: number])[], t0: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || !pas.length || mouvementReduit()) return;
  const duree = pas.reduce((d, [ms]) => d + ms, 0), de = depart(f, t0 + duree + 300, vitesse) + t0, etapes: [number, number][] = [[de, 0]];
  for (const [ms, metres, dx] of pas) {
    const [t, chemin] = etapes[etapes.length - 1];
    if (Math.abs(dx) > 1) tourner(f, dx < 0 ? -1 : 1, t);
    etapes.push([t + ms, chemin + metres * FOULEE_PAR_METRE]);
  }
  const course = { de, a: de + duree, etapes };
  f.courses.push(course);
  const arrivee = saisir(f.corps, enScene(f, course.a - 1).allure);
  f.jeu = [...f.jeu.filter(([[t]]) => t < de), [[course.a, 0, 'garde', 'doux', arrivee], 0], [[course.a + 280, 0, 'garde'], 0]];
}
