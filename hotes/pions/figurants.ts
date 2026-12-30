/**
 * LES FIGURANTS : les pions d'un combat joués par le studio d'animation (`hotes/kit/animation/`). Une figurine à deux bras se
 * tourne de trois quarts (`acteurs.ts`), se tient en garde, court, frappe, pare, plie et tombe à la place de son dessin de face ;
 * les autres pions gardent le leur. Tout se joue sur l'horloge d'une animation de la page, que l'arrêt sur image suspend avec
 * les autres. MyEdO/game#7981
 */
import { armeEnMain, mainEnScene, peindreActeur, surLArme } from '../kit/animation/acteur';
import { assaut, CHUTE, EMOIS, GARDE_DE, RAGE, RECEPTIONS, RELEVE, RUGIT_MS, SOUBRESAUT, type NomDAssaut } from '../kit/animation/assauts';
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
/** Une course : ses instants, et la longueur courue à chacun, aux unités de la figurine. */
interface Course { de: number; a: number; etapes: readonly (readonly [ms: number, chemin: number])[] }
interface Figurant {
  corps: Corps; toile: HTMLCanvasElement; graine: number; finesse: number;
  /** Il tient une arme, de ses deux mains. */
  arme: boolean; deux: boolean;
  /** Le côté où il regarde au départ de son horloge, puis chaque instant où il se tourne. */
  sens: Sens; voltes: (readonly [ms: number, sens: Sens])[];
  jeu: Temps[]; courses: Course[];
  /** L'instant où touche le dernier coup qu'il porte ou reçoit. */
  choc: number;
  /** De combien ses mains remontent sa hampe vers le fer quand il frappe tout près, et l'instant où il touche. */
  prise: readonly [loin: number, ms: number];
  /** Il gît une fois son jeu fini ; l'instant où ses jambes lâchent. */
  couche: boolean; tombe: number | null;
  /** L'instant où il prend souffle pour rugir. */
  rage: number | null;
  /** Ce qui le tient : la peur, ou son courage brisé. */
  emoi: keyof typeof EMOIS | null;
  /** Son dernier tir, l'instant où il part, et de combien sa cible est au-dessus de l'horizon, en radians. */
  tir: readonly [nom: NomDeTir, ms: number, pente: number] | null;
  /** Vrai tant que l'écran n'a pas montré le choc de ce coup : son arme s'y arrête. */
  attend: boolean;
  /** L'arme qui lui est tombée des mains : d'où, dans quel sens, et depuis quand. */
  tombee: { corps: Corps; ou: Point; angle: number; sens: Sens; depuis: number } | null;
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
  if (avant) {
    if (avant.arme && !tient.arme && avant.finesse) { const { place, allure } = enScene(avant, instant(avant) ?? 0), { angle = 0 } = allure.mains![1]; avant.tombee = { corps: avant.corps, ou: mainEnScene(avant.corps, place, allure, 1), angle: angle + (allure.penche ?? 0), sens: allure.versLaGauche ? -1 : 1, depuis: instant(avant) === null ? 0 : performance.now() }; }
    if (tient.arme) avant.tombee = null;
    Object.assign(avant, tient);
    return;
  }
  toile.className = 'figurant';
  toile.style.cssText = `left:${TOILE.x}px;top:${TOILE.y}px;width:${TOILE.largeur}px;height:${TOILE.hauteur}px`;
  el.querySelector(':scope > svg.figurine')!.after(toile);
  figurants.set(el, { ...tient, toile, graine: hash32('figurant', apparence!.id ?? '') % 97, sens, voltes: [], jeu: [], courses: [], choc: 0, prise: [0, 0], couche: false, tombe: null, rage: null, emoi: null, tir: null, attend: false, tombee: null, horloge: null });
}

/** L'instant où en est l'horloge d'un figurant, à la vitesse 1 ; `null` au repos. */
function instant({ horloge }: Figurant): number | null {
  if (!horloge || horloge.playState === 'finished') return null;
  const ms = horloge.currentTime as number | null;
  /** `currentTime` date de la dernière image : lue entre deux, elle retarderait sur les effets. */
  return ms !== null && horloge.playState === 'running' && typeof horloge.startTime === 'number' ? Math.max(ms, (performance.now() - horloge.startTime) * horloge.playbackRate) : ms;
}
/** Le jeu `jeu`, `ms` millisecondes plus tard. */
const plusTard = (jeu: readonly Temps[], ms: number): Temps[] => jeu.map(([t, ...reste]) => [t + ms, ...reste]);
/** Ajoute `jeu` à ce que joue `f`, ses instants comptés de maintenant : ce qui devait suivre son premier temps n'a plus lieu ; interrompu, il enchaîne sans repasser par sa garde. */
function ajouter(f: Figurant, jeu: readonly Temps[], jusqua: number, vitesse: number): void {
  const t0 = depart(f, jusqua, vitesse), neuf = plusTard(jeu, t0);
  if (neuf.length) f.jeu = [...f.jeu.filter(([t]) => t < neuf[0][0]), ...(neuf.length > 1 && neuf[0][2] === 'garde' && f.jeu.some(([t]) => t > neuf[0][0]) ? neuf.slice(1) : neuf)];
}
/** L'écran montre le choc : mène l'horloge du pion `el` à l'instant où son coup touche, qu'elle y soit en retard ou en avance. */
export function auChoc(el: HTMLElement | null): void {
  const f = el && figurants.get(el), ms = f ? instant(f) : null;
  if (!f?.attend) return;
  f.attend = false;
  if (ms !== null && Math.abs(f.choc - ms) < ATTENTE_MS) f.horloge!.currentTime = f.choc;
}
/** Ce que l'arme attend au plus, sur la cible, que l'écran montre son choc. */
const ATTENTE_MS = 400;
/** L'instant de maintenant à l'horloge de `f`, qui tourne encore au moins `jusqua` millisecondes. */
function depart(f: Figurant, jusqua: number, vitesse: number): number {
  const t0 = instant(f);
  if (t0 !== null) { const duree = f.horloge!.effect!.getTiming().duration as number; if (t0 + jusqua > duree) f.horloge!.effect!.updateTiming({ duration: t0 + jusqua }); return t0; }
  Object.assign(f, { jeu: [], courses: [], voltes: [], tombe: null, rage: null, tir: null });
  f.horloge = f.toile.animate([], { duration: jusqua });
  f.horloge.playbackRate = vitesse;
  f.horloge.startTime = performance.now();
  const image = () => {
    if (!f.toile.isConnected) return;
    const ms = instant(f);
    if (ms === null) { f.sens = tourneVers(f); f.finesse = 0; seTenir(f); return; }
    peindre(f, f.attend && ms > f.choc && ms < f.choc + ATTENTE_MS ? f.choc : ms);
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
  return 0;
}

/** Le côté où il regarde pour finir. */
const tourneVers = (f: Figurant): Sens => f.voltes[f.voltes.length - 1]?.[1] ?? f.sens;
/** Le côté où regarde le pion `el`. */
export const regardDe = (el: HTMLElement): Sens => { const f = figurants.get(el); return f ? tourneVers(f) : 1; };
/** Le jeu entier d'un figurant : ses temps, puis sa chute. */
function tous(f: Figurant): readonly Temps[] {
  const { jeu, tombe, couche } = f, dernier = tourneVers(f);
  if (tombe !== null) { const avant = jeu.filter(([t]) => t < tombe); return [...avant, ...plusTard(surPlace(CHUTE, dernier).slice(avant.length ? 1 : 0), tombe)]; }
  return jeu.length ? jeu : [[0, couche ? -DANS_SA_CASE * dernier : 0, couche ? 'surLeDos' : 'garde']];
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
  const jeu = tous(f).map((t): Temps => (f.emoi && t[2] === 'garde' ? [t[0], t[1], GARDE_DE[f.emoi], t[3], t[4]] : t));
  const { x, allure } = jouer(corps, ms, jeu, {
    echelle: 1, versLaGauche: (tourne ? avant : apres) < 0, demiTour: tourne ? volte : undefined, graine: f.graine, ...(f.rage !== null && ms > f.rage + RUGIT_MS[0] && ms < f.rage + RUGIT_MS[1] ? { visage: { colere: 1, ouvre: 1 } } : {}), ...(f.arme ? f.tir ? enMainAuTir(f.tir[0], ms - f.tir[1]) : { objet: 'arme' as const } : {}),
    plusBas: -f.prise[0] * adoucie(fenetre(ms, f.prise[1] - 460, f.prise[1] - 160)) * (1 - adoucie(fenetre(ms, f.prise[1] + 320, f.prise[1] + 720))), aDeux: f.deux && !f.couche ? 1 : f.deux ? 1 - borne(f.tombe === null ? 1 : fenetre(ms, f.tombe, f.tombe + 200)) : 0,
  });
  return { place: { x: PIED[0] + x, y: PIED[1], echelle: 1 }, allure: f.tir ? viser(corps, allure, f.tir[0], ms - f.tir[1], f.tir[2]) : allure };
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
  if (f.tombee) laisserTomber(ctx, f.tombee);
  peindreActeur(ctx, corps, place, allure);
}
/** Le temps que met une arme lâchée à toucher le sol. */
const TOMBE_MS = 320;
/** Peint l'arme lâchée : elle tombe à plat devant lui, et y reste. */
function laisserTomber(ctx: CanvasRenderingContext2D, { corps, ou: [x, y], angle, sens, depuis }: NonNullable<Figurant['tombee']>): void {
  const u = borne((performance.now() - depuis) / TOMBE_MS), chute = u * u;
  ctx.save();
  ctx.translate(x + sens * 4 * u, y + (PIED[1] + 5 - y) * chute); ctx.scale(sens, 1); ctx.rotate(angle + (A_PLAT - angle) * u);
  armeEnMain(corps)(ctx);
  ctx.restore();
}
/** L'angle d'une arme à plat par terre, vue d'en haut. */
const A_PLAT = 1.72;
/** Peint `f` au repos : en garde, ou à terre. */
const seTenir = (f: Figurant) => { Object.assign(f, { jeu: [], courses: [], voltes: [], tombe: null, rage: null, tir: null }); peindre(f, 0); };

/** Le pion `el` à son repos après ce pas : debout ou à terre ; ce qui l'y mène se joue. */
export function tenir(el: HTMLElement, couche: boolean, vitesse: number): void {
  const f = figurants.get(el);
  if (!f) return;
  const neuf = !f.finesse, change = f.couche !== couche && !neuf && !mouvementReduit();
  f.couche = couche;
  /** Touché, il plie d'abord sous le coup. */
  if (change && couche && instant(f) !== null && f.jeu[f.jeu.length - 1]?.[2] === 'surLeDos') return;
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
/** Ce dont il s'écarte au plus du milieu de son socle, d'un côté : un pied y reste, c'est son corps et son arme qui vont à l'autre. */
const DANS_SA_CASE = 5;
const retenu = (x: number): number => Math.max(-DANS_SA_CASE, Math.min(DANS_SA_CASE, x));
/** Le jeu `pas`, compté depuis le milieu de sa case et mené vers `sens`, à la mesure de sa case. */
function surPlace(pas: readonly Temps[], sens: Sens): Temps[] {
  const loin = Math.max(...pas.map(([, x]) => Math.abs(x))), k = Math.min(1, DANS_SA_CASE / (loin || 1));
  return pas.map(([t, x, ...reste]) => [t, x * k * sens, ...reste]);
}
/** Les assauts entre lesquels choisit qui tient une arme à deux mains, à une main, ou aucune. */
const ASSAUTS_A = { deux: ['grandCoup', 'taille', 'remontant'], une: ['taille', 'remontant', 'taille', 'grandCoup'], nue: ['pied', 'epaule'] } as const satisfies Record<string, readonly NomDAssaut[]>;

/** À quelle hauteur l'arme levée arrête celle de l'autre, en part de celle du cœur ; de combien un fer peut passer derrière qui il frappe. */
const HAUT_DE_LA_PARADE = { arme: 1.2, arc: 2, aGenoux: 1.6 } as const, TROP_LOIN = 14;
/** De combien devant lui l'autre lève son arme. */
const DEVANT_LUI = 12;
/** Les prises d'un coup que l'autre arrête ; celles d'un coup à qui est tout près. */
const PARES = [36, 48, 60, 72, 84, 96].flatMap((d) => [0.5, 0.7, 0.85, 1].flatMap((loin) => [-24, 0, 24].map((a) => [d, loin, d + a] as const))), RACCOURCIS = [70, 95, 120, 145].flatMap((d) => [0.6, 0.8, 1].flatMap((loin) => [60, 90, 120, 150].map((a) => [d, loin, a] as const)));
/** À genoux, son courage brisé, il lève encore l'arme au-dessus de lui ; un arc se tient en travers. */
const A_GENOUX = { fond: [-0.3, 0, 90], pres: [-0.42, 0, 90], bassin: [-0.06, 0.5], penche: 4, hoche: -8 } as const, ARC_EN_TRAVERS = { arme: [34, 1, 78], libre: [150, 0.7] } as const;

/** Le pion `el` porte un coup à `vers`, dont le pied est à `[dx, dy]` du sien et le cœur à `coeur` au-dessus, aux unités de la figurine :
 *  il fait le pas qui met son arme à sa portée, touche à `choc` millisecondes, ou s'y arrête sur l'arme qui le `pare`, et revient. Rend où son arme touche, depuis son pied. */
export function frapper(el: HTMLElement, vers: HTMLElement, [dx, dy]: Point, coeur: number, choc: number, graine: number, vitesse: number, pare = false): Point | null {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return null;
  const { corps, arme, deux } = f, sens: Sens = Math.abs(dx) < 1 ? tourneVers(f) : dx < 0 ? -1 : 1, enFace = Math.abs(dx) < EN_FACE, lance = choc < AVANT_LE_CHOC_MS, choix = ASSAUTS_A[deux ? 'deux' : arme ? 'une' : 'nue'];
  /** Derrière ou devant lui, il le touche d'un coup qui y va ; lancé, ou l'autre à terre, il frappe de haut en bas. */
  const abattu = figurants.get(vers), bas = !!abattu && (abattu.couche || abattu.emoi === 'deroute');
  const voulu: NomDAssaut = arme && enFace && dy ? (dy < 0 ? 'versLeFond' : 'versNous') : arme && (lance || bas) ? 'grandCoup' : bas ? 'pied' : choix[graine % choix.length], long = corps.arme?.auDessus ?? 0;
  /** L'assaut `nom` : ses temps, celui où il touche, où est alors son arme, et ce qui le sépare de l'autre. */
  const essai = (nom: NomDAssaut, retouche: (t: Temps) => Temps = (t) => t) => {
    const temps = assaut(nom, 'porte', choc, { x: 0, sens, echelle: 1 }).map((t) => (t[0] === choc ? retouche(t) : t)), touche = temps.find(([t]) => t === choc)!;
    const { allure } = jouer(corps, choc, [touche], { echelle: 1, versLaGauche: sens < 0, objet: 'arme', aDeux: deux ? 1 : 0 }), sur = (loin: number): Point => surLArme(corps, { x: touche[1], y: 0, echelle: 1 }, allure, loin);
    /** Trop près pour toute sa hampe, il la prend plus haut. */
    const [fer, poing] = [0.85, 0].map((part) => sur(long * part)[0] * sens), glisse = deux ? Math.min(0.5, (0.85 * Math.max(0, fer - DANS_SA_CASE - Math.abs(dx))) / Math.max(1, fer - poing)) * long : 0, lame = (part: number): Point => sur(long * part - glisse);
    return { temps, touche, glisse, lame, X: dx - (arme ? lame(0.85)[0] : sens * auContact(corps, abattu?.corps)) };
  };
  /** Où va son coup : au cœur de l'autre, ou sur l'arme que l'autre lève devant lui. */
  const sArrete = pare && arme && !enFace, but: Point = sArrete ? [dx - sens * DEVANT_LUI, dy - coeur * HAUT_DE_LA_PARADE[!abattu?.corps.arme?.corde ? 'arme' : bas ? 'aGenoux' : 'arc']] : [dx, dy - coeur];
  const manqueDe = ({ lame }: ReturnType<typeof essai>) => { const [x, y] = lame(sArrete ? 0.7 : 0.85), X = but[0] - x; return Math.hypot(X - retenu(X), y - but[1]); };
  /** De tous les gestes `prises`, celui dont l'arme arrive au plus près. */
  const auPlusPres = (nom: NomDAssaut, prises: readonly (readonly [direction: number, loin: number, angle: number])[]) => prises.map((prise) => essai(nom, ([t, x, posture, r, q]) => [t, x, posture, r, { ...q, arme: prise }])).reduce((a, b) => (manqueDe(b) < manqueDe(a) ? b : a));
  const droit = sArrete ? auPlusPres('taille', PARES) : essai(voulu);
  /** Un fer qui passerait loin derrière l'autre raccourcit son geste. */
  const { temps: entier, touche, glisse, lame, X } = !sArrete && arme && !enFace && sens * droit.X < -TROP_LOIN ? auPlusPres('grandCoup', RACCOURCIS) : droit, tenue = touche[4]?.arme;
  const temps: readonly Temps[] = sArrete ? [...entier.filter(([t]) => t <= choc), [choc + 120, touche[1], 'fente', 'doux', touche[4]], [choc + 280, touche[1], 'fente', 'jete', { ...touche[4], arme: [tenue![0] - 26, 0.9, tenue![2]! - 40], bassin: [0.3, 0.2], penche: 14 }], [choc + 900, 0, 'garde']]
    : droit.touche === touche ? entier : entier.map(([t, x, posture, r, q]) => [t, x, posture, r, posture === 'abat' ? { ...q, arme: tenue! } : q]);
  const jeu = temps.map(([t, x, ...reste], i, { length }): Temps => [t, i > 0 && i < length - 1 ? retenu(x + X) : x, ...reste]), au = retenu(touche[1] + X) - touche[1];
  const t0 = depart(f, choc + 900, vitesse);
  f.choc = t0 + choc; f.attend = true;
  f.prise = [glisse, t0 + choc];
  tourner(f, sens, t0 + Math.max(VOLTE_MS, choc - AVANT_LE_CHOC_MS));
  /** Lancé, il ne repasse pas par la garde. */
  ajouter(f, lance ? jeu.filter(([t, , posture], i) => t > 40 && !(i < 2 && posture === 'garde')) : jeu, choc + 900, vitesse);
  if (!arme) return null;
  /** De son arme, le point le plus proche de là où va son coup. */
  const ecart = ([x, y]: Point) => Math.hypot(x + au - but[0], y - but[1]);
  const [x, y] = [0.45, 0.55, 0.65, 0.75, 0.85, 0.95].map(lame).reduce((a, b) => (ecart(b) < ecart(a) ? b : a));
  return [x + au, y];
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
  ajouter(f, tir(nom, part, { x: 0, sens, echelle: 1 }), fin, vitesse);
}

/** Ce qu'il reste au sol sous les yeux de tous, avant que le plateau dise qu'il y est. */
const RESTE_A_TERRE_MS = 4000;
/** Le pion `el` reçoit à `choc` millisecondes un coup de qui se tient du côté `dx` : il le prend, le pare ou l'évite, et tombe
 *  s'il gît après lui ; `aTerre`, il ne se relève pas de celui qui l'a renversé. */
export function recevoir(el: HTMLElement, issue: keyof typeof RECEPTIONS, dx: number, choc: number, vitesse: number, aTerre: boolean): void {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return;
  const joue: readonly Temps[] = RECEPTIONS[issue], reste = aTerre && issue === 'critique', pas = reste ? joue.slice(0, joue.findIndex(([, , posture]) => posture === 'assis')) : joue;
  const sens: Sens = dx < 0 ? -1 : dx > 0 ? 1 : f.sens, fin = choc + pas[pas.length - 1][0] + (reste ? RESTE_A_TERRE_MS : 60), t0 = depart(f, fin, vitesse);
  if (f.couche && f.tombe === null) {
    const gite = -DANS_SA_CASE * tourneVers(f);
    if (issue === 'touche' || issue === 'critique') f.jeu = [...f.jeu.filter(([t]) => t < t0 + choc), ...SOUBRESAUT.map(([t, , ...reste]): Temps => [t0 + choc + t, gite, ...reste])];
    return;
  }
  f.choc = t0 + choc; f.attend = true;
  tourner(f, sens, t0 + Math.max(VOLTE_MS, choc - 420));
  if (f.tombe !== null) f.tombe = t0 + choc + 120;
  /** Ce qu'il lève pour parer, debout ou à genoux. */
  const pose = (posture: Temps[2]) => (posture === 'pare' ? { ...(f.corps.arme?.corde ? ARC_EN_TRAVERS : {}), ...(f.emoi === 'deroute' ? A_GENOUX : {}) } : {});
  ajouter(f, surPlace(pas, sens).map(([t, x, posture, rythme, retouches]): Temps => [Math.max(0, choc + t), x, posture, rythme, { ...retouches, ...pose(posture) }]), fin, vitesse);
}
/** Le pion `el` rugit de fureur, `t0` millisecondes plus tard. */
export function rugir(el: HTMLElement, t0: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f || f.couche || mouvementReduit()) return;
  const duree = RAGE[RAGE.length - 1][0], de = depart(f, t0 + duree, vitesse) + t0;
  f.rage = de;
  f.jeu = [...f.jeu.filter(([t]) => t < de), ...plusTard(surPlace(RAGE, f.sens), de)];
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
  f.jeu = [...f.jeu.filter(([t]) => t < de), [de, 0, 'garde'], [course.a, 0, 'garde', 'doux', arrivee], [course.a + 280, 0, 'garde']];
}
