/**
 * LES FIGURANTS : les pions d'un combat joués par le studio d'animation (`hotes/kit/animation/`). Une figurine à deux bras se
 * tourne de trois quarts (`acteurs.ts`), se tient en garde, court, frappe, pare, plie et tombe à la place de son dessin de face ;
 * les bêtes articulées de la gueule aux pattes jouent sur les mêmes temps. Tout se joue sur l'horloge d'une animation de la page, que l'arrêt sur image suspend avec
 * les autres. MyEdO/game#7981
 */
import {
  armeEnMain,
  boucheEnScene,
  bouclierEnScene,
  bouleEnScene,
  mainAuPoint,
  mainEnScene,
  peindreActeur,
  peindreSonArme,
  surLArme,
} from '../kit/animation/acteur';
import {
  assaut,
  CHANGE_MS,
  changerArme,
  CHUTE,
  DE_HAUT,
  DEPIT,
  EMOIS,
  GARDE_DE,
  HARANGUE,
  RAGE,
  RAGE_A_TERRE,
  RAMASSE,
  RECEPTIONS,
  RELEVE,
  ROMPT,
  ROULADE,
  RUGIT_MS,
  S_ASSOIT_MS,
  seTraine,
  SOIGNE,
  SOUBRESAUT,
  SUR_UN_COUDE,
  TOUCHE_A_DISTANCE,
  TRESSAILLE,
  BRAVE,
  type NomDAssaut,
} from '../kit/animation/assauts';
import { aUneGueule, allureDeLaBete, estQuadrupede, griffeDeLaBete, poseDeLaBete } from '../kit/animation/betes';
import type { Corps } from '../kit/animation/corps';
import { aUneHampe, aUneTeteLourde, estVoute, gardeDe, poidsDe, tenueDe, type Situation } from '../kit/animation/gardes';
import { enMarche, porter } from '../kit/animation/gestes';
import {
  appuisDe,
  bassinPose,
  chasseEnArriere,
  course,
  hauteurDuCorps,
  pasDe,
  pasDeLaBete,
  vuA,
  type Allure,
  type Main,
  type Mimique,
} from '../kit/animation/pose';
import { jouer, peindreLeSillage, POSTURES, saisir, type Posture, type Temps } from '../kit/animation/postures';
import { suivre, trajet } from '../kit/animation/temps';
import { apresLeTir, AVANT_LE_TIR_MS, enMainAuTir, pointerLeCanon, tir, viser, type NomDeTir } from '../kit/animation/tirs';
import { parLaMatrice, type Point } from '../kit/animation/trace';
import { densiteDeLEcran, mouvementReduit, type NomDeProjectile } from '../kit/effets';
import { adoucie, borne, cloche, fenetre } from '../kit/peinture';
import { vitesseDuCombat } from '../../src/hote/preferences';
import { hash32 } from '../../src/lib/hash';
import { acteurDe } from './acteurs';
import { cleDeLArme, type figurine } from './figures';
import { type Dessin } from '../kit/encre';

type ApparenceDePion = Parameters<typeof figurine>[0];
/** Le corps qui joue la figurine de `apparence` : une garde de trois quarts ou une gueule articulée. */
export function corpsAJouer(apparence: ApparenceDePion): Corps | null {
  const corps = apparence.vue || apparence.monture ? null : acteurDe(apparence);
  return corps && (corps.deCote || aUneGueule(corps)) ? corps : null;
}

type Sens = -1 | 1;
/** Une course : ses instants, la longueur courue à chacun, aux unités de la figurine, et si c'est une charge. */
interface Course { de: number; a: number; charge: boolean; recul: Point | null; origine: { x: number; allure: Allure } | null; etapes: readonly (readonly [ms: number, chemin: number])[] }
/** Un corps d'aplomb sur ses deux pieds : sa place, et l'avancée de chacun. */
interface Appuis { x: number; fond: number; pres: number }
/** Sa situation, sa peur à part (`emoi`). */
type Entourage = Omit<Situation, 'peur'>;
interface Figurant {
  corps: Corps; toile: HTMLCanvasElement; graine: number; finesse: number;
  /** Il tient une arme, de ses deux mains. */
  arme: boolean; deux: boolean; cleArme?: string;
  /** Le côté où il regarde au départ de son horloge, puis chaque instant où il se tourne. */
  sens: Sens; voltes: (readonly [ms: number, sens: Sens])[];
  jeu: Temps[]; courses: Course[];
  /** L'instant où touche le dernier coup qu'il porte ou reçoit, et le dernier qu'il porte. */
  choc: number; porte: number | null;
  /** De combien ses mains remontent sa hampe vers le fer quand il frappe tout près, l'instant où il touche, et celui où elles se mettent à glisser. */
  prise: readonly [loin: number, ms: number, des: number];
  /** Son dernier assaut. */
  assaut: NomDAssaut | null;
  /** La translation d'un bond interrompu, jusqu'au retour sur son socle. */
  retour?: { de: number; a: number; ecart: Point };
  /** Un autre coup suit son dernier : les appuis qu'il garde d'ici là. */
  appuis: Appuis | null;
  /** Il gît une fois son jeu fini, sur un coude s'il a sa tête ; l'instant où ses jambes lâchent. */
  couche: boolean; eveille: boolean; tombe: number | null;
  /** Ce qui l'entoure et ce qu'il endure, qui fait sa garde. */
  situation: Entourage;
  /** Celle qu'il prendra, tourné de ce côté, son jeu fini. */
  aPrendre: readonly [situation: Entourage, sens: Sens] | null;
  /** De quand à quand il est au contact : l'arme de sa garde se redresse, pour ne pas barrer qui lui fait face. */
  contact: readonly [de: number, a: number] | null;
  /** L'instant où ses crocs se referment. */
  mord: number | null;
  /** Le pas de la bête qui arrête le fer entre ses crocs. */
  parade?: Point;
  /** Le pas en profondeur pour atteindre un corps au sol. */
  fenteAuSol?: Point;
  /** Le bond qui porte ses griffes ou ses crocs sur le corps visé. */
  bond?: { pente: number; griffe: boolean; balaie?: boolean; ecart: Point };
  esquive?: Sens;
  /** L'instant où il prend souffle pour rugir. */
  rage: number | null;
  /** Ce qui le tient : la peur, ou son courage brisé. */
  emoi: keyof typeof EMOIS | null;
  /** Son dernier tir, l'instant où il part, et de combien sa cible est au-dessus de l'horizon, en radians. */
  tir: readonly [nom: NomDeTir, ms: number, pente: number, demiVisee?: number] | null;
  /** Vrai tant que l'écran n'a pas montré le choc de ce coup : son arme s'y arrête. */
  attend: boolean;
  /** L'instant que montre sa toile. */
  vu: number;
  /** L'image de l'écran qui se peint, et l'instant que tous y montrent de lui. */
  image: readonly [image: CSSNumberish, ms: number];
  /** L'arme qui lui est tombée des mains : d'où, dans quel sens, et depuis quand. */
  tombee: { corps: Corps; ou: Point; angle: number; sens: Sens; depuis: number; duree: number } | null;
  /** Ce qu'il tenait avant l'arme qu'il sort, et l'instant où l'une prend la place de l'autre. */
  range: { de: Pick<Figurant, 'corps' | 'arme' | 'deux'>; a: number; fin: number; jeu: Temps[]; poseAvant?: Main; poseApres?: Main } | null;
  horloge: Animation | null;
}
const figurants = new WeakMap<HTMLElement, Figurant>();
/** Le studio joue-t-il ce pion ? */
export const estJoue = (el: HTMLElement | null): boolean => !!el && figurants.has(el);

/** Son dessin suivant lui ôte l’arme avec laquelle il frappe encore. */
export function perdSonArme(el: HTMLElement | null, apres: ApparenceDePion): boolean {
  return !!el && !!figurants.get(el)?.arme && corpsAJouer(apres)?.arme === null;
}

/** La toile d'un figurant dans le repère de son pion, à la place d'un pas de côté et d'une arme au bout du bras, et son pied
 *  dans ce repère (`PIED_DU_PION`). */
const TOILE = { x: -100, y: -60, largeur: 300, hauteur: 230 } as const, PIED = [50, 130] as const;

/** Le même trait du manche dans les deux dessins donne la place du poing et le raccourci de la hampe au dos. */
function priseAuDos(enMain: Corps, auDos: Corps, cleArme: string | undefined): Main | undefined {
  if (!cleArme || !aUneHampe(enMain)) return;
  const bras = enMain.deCote, arme = bras?.arme, tenue = bras?.pieces.find((q) => q.nom === 'arme-droite'), rangee = auDos.deCote?.pieces.find((q) => q.range === cleArme);
  if (!arme || !tenue || !rangee) return;
  const [x, y] = tenue.pivot;
  let long = 0, prise: Main | undefined;
  for (const [i, t] of tenue.traces.entries()) {
    const a = t.lignes[0], b = rangee.traces[i]?.lignes[0];
    if (!a || !b || a.close || b.close) continue;
    const [u, v] = a.points[0], [U, V] = a.points[a.points.length - 1], [p, q] = b.points[0], [P, Q] = b.points[b.points.length - 1];
    const l = Math.hypot(U - u, V - v), r = Math.hypot(P - p, Q - q);
    if (l <= long || !r) continue;
    const tour = Math.atan2(Q - q, P - p) - Math.atan2(V - v, U - u), court = r / l, c = court * Math.cos(tour), s = court * Math.sin(tour);
    prise = { ou: parLaMatrice([c, s, -s, c, p, q], x - u, y - v), angle: arme.angle + tour, court, tient: 'arme' };
    long = l;
  }
  return prise;
}

/** Confie le pion `el` au studio, tourné vers `sens`, ou lui rend son dessin (`null`). */
export function confier(el: HTMLElement, apparence: ApparenceDePion | null, sens: Sens): void {
  const avant = figurants.get(el), corps = apparence && corpsAJouer(apparence), toile = avant?.toile ?? document.createElement('canvas');
  const joue = !!corps && !!toile.getContext('2d');
  el.classList.toggle('en-jeu', joue);
  if (!joue) { avant?.horloge?.cancel(); el.classList.remove('en-bond'); toile.remove(); figurants.delete(el); return; }
  const portees = apparence!.portee?.portees ?? [], main = portees.find(({ cle, point }) => cle.champ === 'apparence' && point === 'main'), tient = { corps: corps!, arme: !!corps!.arme, cleArme: main && cleDeLArme(portees, main), deux: (main?.mains === 2 && !corps!.arme?.corde) || aUneHampe(corps!), finesse: 0 };
  if (avant) {
    if (avant.arme && !tient.arme && avant.finesse) {
      const { place, allure } = enScene(avant, instant(avant) ?? 0), { angle = 0 } = allure.mains![1];
      const vitesse = vitesseDuCombat(), duree = mouvementReduit() ? 0 : TOMBE_MS / vitesse;
      avant.tombee = { corps: avant.corps, ou: mainEnScene(avant.corps, place, allure, 1), angle: angle + (allure.penche ?? 0), sens: allure.versLaGauche ? -1 : 1, depuis: performance.now(), duree };
      if (duree) depart(avant, TOMBE_MS, vitesse);
    }
    if (tient.arme) avant.tombee = null;
    const { arme, deux } = avant, change = !!avant.corps.bras && tient.arme && !avant.couche && !!avant.finesse && !mouvementReduit() && JSON.stringify(avant.corps.arme) !== JSON.stringify(corps!.arme), de = { corps: avant.corps, arme, deux };
    if (!avant.corps.bras && tient.corps.bras) { toile.style.translate = ''; el.classList.remove('en-bond'); }
    if (change) {
      const jeu = changerArme(aUneHampe(de.corps), aUneHampe(tient.corps)), fin = jeu[jeu.length - 1][0], vitesse = vitesseDuCombat(), t0 = depart(avant, fin, vitesse);
      ajouter(avant, jeu, fin, vitesse);
      avant.range = { de, a: t0 + CHANGE_MS, fin: t0 + fin, jeu: avant.jeu, poseAvant: priseAuDos(de.corps, tient.corps, avant.cleArme), poseApres: priseAuDos(tient.corps, de.corps, tient.cleArme) };
    }
    Object.assign(avant, tient);
    return;
  }
  toile.className = 'figurant';
  toile.style.cssText = `left:${TOILE.x}px;top:${TOILE.y}px;width:${TOILE.largeur}px;height:${TOILE.hauteur}px`;
  el.querySelector(':scope > svg.figurine')!.after(toile);
  const graine = hash32('figurant', apparence!.id ?? '') % VARIANTES;
  /** Chacun respire à son rythme. */
  toile.style.setProperty('--souffle', `${3 + (graine % 7) / 5}s`); toile.style.setProperty('--retard', `${-graine / 20}s`);
  figurants.set(el, { ...tient, toile, graine, sens, voltes: [], jeu: [], courses: [], choc: 0, porte: null, prise: [0, 0, 0], assaut: null, appuis: null, contact: null, mord: null, vu: 0, image: [NaN, 0], couche: false, eveille: false, situation: { cernes: 0, blesse: false }, aPrendre: null, tombe: null, rage: null, emoi: null, tir: null, attend: false, tombee: null, range: null, horloge: null });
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
/** Ajoute `jeu` à ce que joue `f`, ses instants comptés de maintenant : ce qui devait suivre son premier temps n'a plus lieu ; interrompu, il enchaîne de la pose où il est pris. */
function ajouter(f: Figurant, jeu: readonly Temps[], jusqua: number, vitesse: number): void {
  const enJeu = instant(f) !== null, t0 = depart(f, jusqua, vitesse), neuf = plusTard(jeu, t0);
  if (!neuf.length) return;
  const { place, allure } = enScene(f, t0);
  f.esquive = undefined;
  f.bond = undefined;
  f.mord = null;
  f.parade = undefined;
  f.fenteAuSol = undefined;
  f.retour = undefined;
  const pris = f.corps.bras && enJeu && neuf.length > 1 && allure.vue === 'profil' ? [[t0, place.x - PIED[0], 'garde', 'doux', saisir(f.corps, allure)] as Temps] : [];
  f.jeu = [...f.jeu.filter(([t]) => t < (pris.length ? t0 : neuf[0][0])), ...pris, ...(pris.length && neuf[0][0] <= t0 ? neuf.slice(1) : neuf)];
  const dx = f.corps.bras ? 0 : place.x - PIED[0], dy = place.y - PIED[1];
  if (dx || dy) f.retour = { de: t0, a: Math.min(t0 + 180, neuf[neuf.length - 1][0]), ecart: [dx, dy] };
}
/** L'écran montre le choc : mène l'horloge du pion `el` à l'instant où son coup touche, qu'elle y soit en retard ou en avance. */
export function auChoc(el: HTMLElement | null): void {
  const f = el && figurants.get(el), ms = f ? instant(f) : null;
  if (!f?.attend) return;
  f.attend = false;
  if (ms !== null && Math.abs(f.choc - ms) < ATTENTE_MS) {
    f.horloge!.currentTime = f.choc;
    f.image = [document.timeline?.currentTime ?? NaN, f.choc];
    peindre(f, f.choc);
  }
}
/** Ce que l'arme attend au plus, sur la cible, que l'écran montre son choc. */
const ATTENTE_MS = 400;
/** L'instant que `f` montre à `ms` : son choc, tant que l'écran ne l'a pas montré. */
const montre = (f: Figurant, ms: number): number => (f.attend && ms > f.choc && ms < f.choc + ATTENTE_MS ? f.choc : ms);
/** Celui qu'il montre à l'image qui se peint, qu'il y soit déjà peint ou non : ce qu'on y ajoute de lui tombe sur lui. */
function vuCetteImage(f: Figurant): number {
  /** Le premier qui le demande à une image en fixe l'instant pour tous ceux qui la peignent. */
  const image = document.timeline?.currentTime ?? NaN, ms = instant(f);
  if (f.image[0] !== image) f.image = [image, ms === null ? f.vu : montre(f, ms)];
  return f.image[1];
}
/** L'instant de maintenant à l'horloge de `f`, qui tourne encore au moins `jusqua` millisecondes. */
function depart(f: Figurant, jusqua: number, vitesse: number): number {
  const t0 = instant(f);
  if (t0 !== null) { const duree = f.horloge!.effect!.getTiming().duration as number; if (t0 + jusqua > duree) f.horloge!.effect!.updateTiming({ duration: t0 + jusqua }); return t0; }
  Object.assign(f, { jeu: [], courses: [], voltes: [], contact: auRepos(f), mord: null, bond: undefined, parade: undefined, fenteAuSol: undefined, esquive: undefined, retour: undefined, porte: null, tombe: null, rage: null, tir: null, range: null });
  f.horloge = f.toile.animate([], { duration: jusqua });
  f.horloge.playbackRate = vitesse;
  f.horloge.startTime = performance.now();
  const image = () => {
    if (!f.toile.isConnected) return;
    const ms = instant(f);
    if (ms === null) { f.sens = tourneVers(f); f.finesse = 0; seTenir(f); if (f.aPrendre) prendreSaGarde(f, ...f.aPrendre, vitesse); return; }
    peindre(f, vuCetteImage(f));
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
  return 0;
}

/** Le côté où il regarde pour finir. */
const tourneVers = (f: Figurant): Sens => f.voltes[f.voltes.length - 1]?.[1] ?? f.sens;
/** Son animation porte déjà le poids du corps jusqu’au sol. */
export function resteAuSol(el: HTMLElement, aTerre: boolean): boolean {
  const f = figurants.get(el);
  return !!f && (f.couche || (!f.corps.bras && (aTerre || f.tombe !== null)));
}
/** Le côté où regarde le pion `el`. */
export const regardDe = (el: HTMLElement): Sens => { const f = figurants.get(el); return f ? tourneVers(f) : 1; };
/** La chute de qui plie déjà sous le coup : il ne se redresse pas avant de tomber. */
const SES_JAMBES_CEDENT = plusTard(CHUTE.slice(5), -CHUTE[4][0]);
/** Ce qu'il met à se redresser sur un coude une fois tombé. */
const SE_REDRESSE_MS = 420;
/** Le jeu entier d'un figurant : ses temps, puis sa chute ; à terre, qui a sa tête finit sur un coude. */
function tous(f: Figurant): readonly Temps[] {
  const { jeu, tombe, couche, eveille } = f, gite = -DANS_SA_CASE * tourneVers(f), auSol = (ms: number): Temps => (eveille ? [ms, 0.7 * gite, 'assis', 'doux', { ...SUR_UN_COUDE, penche: SUR_UN_COUDE.penche + (f.graine % 19) - 9, hoche: SUR_UN_COUDE.hoche + (f.graine % 23) - 11 }] : [ms, gite, 'surLeDos']);
  if (tombe !== null) { const avant = jeu.filter(([t]) => t < tombe), chute = plusTard(surPlace(avant.length ? SES_JAMBES_CEDENT : CHUTE, tourneVers(f)), tombe), fin = chute[chute.length - 1][0]; return [...avant, ...chute, ...(eveille ? [[fin + 120, gite, 'surLeDos'] as Temps, auSol(fin + SE_REDRESSE_MS)] : [])]; }
  if (!jeu.length) return [couche ? auSol(0) : [0, 0, 'garde']];
  /** Un geste fait à terre part de là où il gît, et y revient. */
  const [premier, dernier] = [jeu[0], jeu[jeu.length - 1]], aTerre = ([, , posture]: Temps) => posture === 'surLeDos';
  return !eveille ? jeu : [aTerre(premier) ? auSol(premier[0]) : premier, ...jeu.slice(1, -1), ...(jeu.length < 2 ? [] : [couche && aTerre(dernier) ? auSol(dernier[0]) : dernier])];
}
/** Le temps que met son arme à passer de sa garde à sa course. */
const ELAN_MS = 260;
/** Le temps d'une volte, de part et d'autre de son milieu, tel que le montre le studio. */
const VOLTE_MS = 110;
/** Le temps qu'il reste sur place quand son chemin part dans son dos : sa volte s'achève dans sa première foulée. */
const SE_RETOURNE_MS = 110;
/** Une arme à deux mains brandie derrière la tête, avant de s'abattre. */
const LEVEE_DE_HAUT = [-62, 1.05, -100] as const;
/** Le temps que pèse son arme sur qui elle écrase. */
const PESE_MS = 110;
/** De combien un voûté se penche en chargeant, en radians. */
const SE_JETTE = 0.24;
/** La main `b`, à la part `k` de son chemin depuis `a` ; ce qu'elle tient tourne par le plus court. */
const entreDeux = ({ ou: [x, y], angle: d }: Main, b: Main, k: number): Main => { const angle = d ?? b.angle; return { ...b, ou: [x + (b.ou[0] - x) * k, y + (b.ou[1] - y) * k], ...(b.angle === undefined ? {} : { angle: angle! + Math.atan2(Math.sin(b.angle - angle!), Math.cos(b.angle - angle!)) * k }) }; };
/** Une arme redressée contre soi, le fer en l'air : penché en avant, un voûté la ramène d'autant. */
function redressee({ corps, graine, deux }: Figurant, tenue?: Partial<Posture>): Partial<Posture> {
  const biais = deux || aUneHampe(corps) || corps.arme?.corde || corps.arme?.crosse ? 0 : (graine % 5) / 2 - 1;
  if (tenue && corps.arme) {
    if (estVoute(corps)) return { arme: [198 - 4 * biais, 0.8, -32 + 6 * biais] };
    if (corps.arme.baton && aUneHampe(corps)) {
      const [direction, loin] = gardeDe(corps).deux;
      return { arme: [direction, loin, -(tenue.penche ?? POSTURES.garde.penche)] };
    }
    if (aUneTeteLourde(corps)) return { arme: [154 - 6 * biais, 0.8, 76 + 5 * biais] };
    if (deux && tenue.arme) return {};
  }
  return { arme: estVoute(corps) ? [192 - 8 * biais, 0.72, -44 + 19 * biais] : [172 - 14 * biais, 0.62 + 0.08 * biais, -6 + 23 * biais] };
}
/** Son contact une fois son jeu fini : il dure jusqu'à ce qu'il s'en aille. */
const auRepos = ({ contact }: Figurant): Figurant['contact'] => (contact?.[1] === Infinity ? [0, Infinity] : null);
/** Ce que dit son visage entre deux gestes : la peur, la douleur d'une blessure grave, l'ennemi à portée de bras. */
const humeurDe = ({ emoi, situation: { blesse, cernes } }: Figurant): Mimique | undefined => (emoi === 'effroi' ? { colere: -1, clos: -0.5, ouvre: 0.3 } : blesse ? { colere: 0.4, clos: 0.4, ouvre: 0.25 } : cernes ? { colere: 0.6 } : undefined);
const VARIANTES = 97;
/** Chacun a ses appuis, plus larges et plus bas ou plus serrés, selon sa `graine`. */
function campe({ fond = [0], pres = [0], bassin = [0, 0], ...q }: Partial<Posture>, { corps, graine, deux, arme }: Figurant): Partial<Posture> {
  const e = (2 * graine) / (VARIANTES - 1) - 1;
  if (estVoute(corps) && arme && !deux && !corps.arme?.crosse && !corps.arme?.corde) {
    const [direction, loin, angle = 0] = q.arme ?? gardeDe(corps).arme;
    q.arme = e > 0.35 ? [186, 0.78, -36 - 28 * e] : [direction + 20 * e, loin - 0.12 * Math.abs(e), angle + 38 * e];
    q.libre = [116 - 42 * e, 0.82 + 0.15 * e];
    q.hoche = (q.hoche ?? 0) - 16 * e;
    bassin = [bassin[0] + 0.08 * e, bassin[1] + Math.max(0, e * 0.14)];
  }
  return { ...q, fond: [fond[0] + 0.07 * e, fond[1] ?? 0, fond[2] ?? 0], pres: [pres[0] - 0.07 * e, pres[1] ?? 0, pres[2] ?? 0], bassin: [bassin[0], Math.max(0, bassin[1] + 0.05 * e)] };
}
/** Le jeu entier d'un figurant, sa garde celle de son émoi, de sa situation ou du contact. */
const jeuDe = (f: Figurant): Temps[] => {
  const tenue = campe(tenueDe(f.corps, f.deux, { ...f.situation, peur: f.emoi === 'effroi' }), f);
  return tous(f).map(([t, x, posture, rythme, q]): Temps => {
    if (posture !== 'garde') return [t, x, posture, rythme, q];
    if (f.emoi && GARDE_DE[f.emoi] !== 'garde') return [t, x, GARDE_DE[f.emoi], rythme, q];
    const contact = f.contact && t >= f.contact[0] && t < f.contact[1];
    return [t, x, posture, rythme, { ...tenue, ...(contact ? redressee(f, tenue) : {}), ...q }];
  });
};
/** La place et l'allure de `f` à `ms`. */
function enScene(f: Figurant, ms: number, deProfil = false): { place: { x: number; y: number; echelle: 1 }; allure: Allure } {
  const pose = jouerLeGeste(f, ms, deProfil);
  if (f.retour && ms >= f.retour.de && ms < f.retour.a) {
    const { de, a, ecart } = f.retour, k = 1 - adoucie(fenetre(ms, de, a));
    pose.place.x += k * ecart[0];
    pose.place.y += k * ecart[1];
  }
  return pose;
}
function jouerLeGeste(f: Figurant, ms: number, deProfil: boolean): ReturnType<typeof enScene> {
  const { corps, voltes, courses } = f, i = voltes.reduce((n, [t], k) => (t <= ms + VOLTE_MS ? k : n), -1), avant = i > 0 ? voltes[i - 1][1] : f.sens, [volte, apres] = voltes[i] ?? [Infinity, avant];
  const court = courses.find(({ de, a }) => ms >= de && ms < a), tourne = apres !== avant;
  if (!corps.bras) {
    const versLaGauche = (ms >= volte ? apres : avant) < 0, pivot = tourne ? adoucie(1 - Math.abs(ms - volte) / VOLTE_MS) : 0;
    const allure: Allure = court ? { vue: 'profil', marche: trajet(ms, court.etapes, 1).marche, visage: { ouvre: court.charge ? 0.8 : 0.15 } } : allureDeLaBete(corps, ms, tous(f), f.assaut === 'cornes' ? null : f.mord);
    const quadrupede = estQuadrupede(corps);
    if (court && quadrupede && allure.marche) {
      const lance = adoucie(fenetre(ms, court.de, court.de + 100)), freine = adoucie(fenetre(court.a - ms, 0, 110));
      allure.marche.ampleur = allure.marche.ampleur > 0 ? lance * freine : 0;
      allure.queue = 0.26 * allure.marche.ampleur;
      if (court.charge) {
        const u = fenetre(ms, Math.max(court.de, court.a - 180), court.a);
        const elan = cloche(u), vol = cloche(fenetre(u, 0.18, 0.72));
        allure.bassin = [0, -Math.min(5, 0.11 * pasDeLaBete(corps)) * vol];
        allure.detente = 0.42 * vol;
        allure.plie = 0.16 * cloche(fenetre(u, 0.7, 1));
        allure.penche = -0.12 * Math.sin(2 * Math.PI * u);
        allure.hoche = -0.65 * allure.penche;
        allure.queue -= 0.14 * elan;
      }
    } else if (court?.charge) {
      const u = fenetre(ms, Math.max(court.de, court.a - 240), court.a);
      const bond = cloche(u), hauteur = Math.min(12, 0.48 * pasDeLaBete(corps));
      allure.bassin = [0, -hauteur * bond];
      allure.penche = -0.16 * Math.sin(2 * Math.PI * u);
      allure.plie = 0.26 * bond;
      allure.detente = 0.34 * Math.sin(2 * Math.PI * u) * bond;
      allure.hoche = -0.65 * allure.penche;
      allure.queue = -0.26 * Math.sin(2 * Math.PI * u - 0.8) * bond;
    }
    const place = { x: PIED[0] as number, y: PIED[1] as number, echelle: 1 as const };
    if (!court && f.mord !== null && f.bond) {
      const t = ms - f.mord, { pente, griffe, balaie, ecart: [dx, dy] } = f.bond;
      const [avance, plonge, patte, leve] = suivre(t, [
        [-260, 0, 0, 0, 0], [-190, 0, -0.12, -0.25, 0], [-90, 0.46, 0.24, -0.96, 1],
        [0, 1, 1, balaie ? -0.94 : -0.25, 0], [65, 1, 1, balaie ? -0.72 : 0.08, 0], [175, 0.96, 0.75, -0.12, 0],
        [255, 0.69, 0.28, 0, 0.86], [315, 0.39, 0.08, 0, 1],
        [405, 0.04, 0, 0, 0.22], [445, 0, 0, 0, 0],
      ]);
      const [pli, tete, detente, queue] = suivre(t, [
        [-270, 0, 0, 0, 0], [-184, 0.2, -0.18, -0.21, -0.22], [-98, 0, -0.14, 0.45, -0.06],
        [-24, 0.02, 0.06, 0.34, 0.21], [45, 0.16, -0.08, 0.12, 0.38],
        [160, 0.29, -0.24, -0.42, 0.12], [230, 0.01, -0.32, -0.58, -0.18],
        [305, 0.22, -0.11, 0.08, -0.39], [398, 0, 0.12, 0.46, -0.12],
        [482, 0.32, 0.26, 0.08, 0.21], [551, 0.2, 0.17, -0.08, 0.14], [710, 0, 0, 0, 0],
      ]);
      const cabre = quadrupede ? Math.min(0, pente) * 0.85 : 0;
      allure.penche = (allure.penche ?? 0) + (0.64 * pente + cabre) * plonge - 0.17 * detente;
      allure.hoche = (allure.hoche ?? 0) + tete - (0.39 * pente + 0.55 * cabre) * plonge;
      allure.plie = (allure.plie ?? 0) + pli;
      allure.detente = detente;
      allure.queue = queue;
      if (griffe) allure.griffe = patte;
      if (quadrupede && t > 35 && t < 760) {
        const [pli, inclinaison, tete, pousse, queue] = suivre(t, [
          [35, 0.22, 0.14, 0.02, 0, 0.3], [145, 0.29, 0.21, -0.23, -0.19, 0.17],
          [205, 0.04, -0.12, -0.27, 0.57, -0.16], [282, 0.2, -0.2, 0.02, -0.22, -0.29],
          [365, 0, -0.11, 0.1, 0.08, -0.08], [440, 0.24, 0.09, 0.23, -0.12, 0.2],
          [535, 0.08, -0.02, 0.06, 0, 0.09], [650, 0, 0, 0, 0, 0],
        ]);
        const prise = adoucie(fenetre(t, 35, 145)) * (1 - adoucie(fenetre(t, 535, 760))), vol = fenetre(t, 115, 365);
        const garde = (v = 0, cible = 0) => v + (cible - v) * prise;
        allure.bassin = [garde(allure.bassin?.[0]), garde(allure.bassin?.[1])];
        allure.penche = garde(allure.penche, inclinaison + cabre * (1 - adoucie(vol)));
        allure.hoche = garde(allure.hoche, tete);
        allure.plie = garde(allure.plie, pli);
        allure.detente = garde(detente, pousse);
        allure.queue = garde(allure.queue, queue);
        if (!balaie) allure.griffe = garde(allure.griffe);
        place.x += dx * (1 - adoucie(vol));
        place.y += dy * (1 - vol) - (Math.abs(dy) + Math.min(24, 0.62 * Math.hypot(dx, dy))) * vol * (1 - vol);
      } else {
        const retour = fenetre(t, 145, 490);
        if (retour > 0 && retour < 1) allure.marche = { chemin: -pasDeLaBete(corps) * 1.65 * retour, ampleur: Math.sin(Math.PI * retour) };
        place.x += dx * avance;
        place.y += dy * avance - Math.min(t < 0 ? 16 : 6, 0.24 * Math.hypot(dx, dy)) * leve;
      }
    }
    if (!court && f.parade && ms >= f.choc - 320) {
      const [avance, elan, penche, hoche, plie, ouvre, queue] = suivre(ms - f.choc, [
        [-320, 0, 0, 0, 0, 0, 0, 0], [-170, 0, -0.13, 0.06, -0.14, 0.28, 0.35, -0.18],
        [-65, 0.62, 0.12, -0.06, -0.38, 0.12, 0.82, -0.08],
        [0, 1, 0.23, 0.07, -0.32, 0.14, 0.24, 0.22], [60, 1, 0.23, 0.07, -0.32, 0.14, 0.24, 0.32],
        [165, 0.44, -0.16, -0.09, -0.18, 0.23, 0.44, 0.12],
        [280, 0, -0.21, 0.06, 0.16, 0.32, 0.18, -0.16], [540, 0, 0, 0, 0, 0, 0, 0],
      ]);
      place.x += avance * f.parade[0];
      place.y += avance * f.parade[1];
      allure.bassin = [elan * pasDeLaBete(corps), 0];
      Object.assign(allure, { penche, hoche, plie, visage: { ouvre }, queue });
    }
    if (!court && f.esquive) {
      const [retrait, rotation, leve, pli] = suivre(ms - f.choc, [
        [-235, 0, 0, 0, 0], [-170, 0.04, 0.08, 0, 0.17], [-68, 0.92, -0.17, 1, 0],
        [0, 1, -0.08, 0.22, 0.02], [65, 1.08, 0.07, 0, 0.17], [155, 1.08, 0, 0, 0], [280, 1.08, 0.04, 0, 0.08],
        [438, 0.65, -0.12, 0.72, 0], [590, 0.12, 0.08, 0, 0.18], [740, 0, 0, 0, 0],
      ]);
      const pas = pasDeLaBete(corps);
      place.x -= f.esquive * 54 * retrait;
      place.y -= Math.min(13, pas * 0.44) * leve;
      allure.penche = (allure.penche ?? 0) + rotation;
      allure.hoche = (allure.hoche ?? 0) - 0.75 * rotation;
      allure.plie = (allure.plie ?? 0) + pli;
      allure.detente = -0.34 * leve;
      allure.queue = -1.6 * rotation;
    }
    if (corps.jambes && f.couche && f.jeu.some(([, , , , q]) => q?.paume !== undefined)) {
      const [poussee] = suivre(ms, f.jeu.map(([t, , , rythme, q]) => [t, q?.paume === undefined ? 0 : rythme === 'jete' ? 1 : -1]));
      allure.pousseeAuSol = poussee;
      allure.penche = (allure.penche ?? 0) - 0.12 * poussee;
      allure.hoche = (allure.hoche ?? 0) + 0.21 * poussee;
      allure.queue = 0.19 * poussee;
      allure.bassin = [(allure.bassin?.[0] ?? 0) - 0.1 * pasDeLaBete(corps) * poussee, 0];
    }
    if (pivot && !f.couche) {
      allure.torse = ms < volte ? pivot : -pivot;
      if (allure.marche) allure.marche.ampleur *= 1 - pivot;
      if (corps.jambes) {
        allure.hoche = (allure.hoche ?? 0) + 0.18 * pivot;
        allure.queue = -0.32 * pivot;
      } else {
        const plante = allure.torse * (1 - pivot);
        if (court) allure.plie = (allure.plie ?? 0) + 0.16 * pivot;
        allure.hoche = (allure.hoche ?? 0) + 0.22 * plante;
        allure.queue = (allure.queue ?? 0) - 0.37 * plante;
      }
    }
    return { place, allure: { ...allure, versLaGauche } };
  }
  const ecart = Math.abs(ms - volte);
  const suite = tourne && ecart <= VOLTE_MS ? courses.findIndex(({ de }) => de >= volte) : -1;
  const precedente = courses[suite - 1];
  const reprise = suite >= 0 && courses[suite].de - volte <= SE_RETOURNE_MS && (!precedente || precedente.a <= volte && courses[suite].de - precedente.a <= SE_RETOURNE_MS) ? courses[suite] : null;
  const allureDuPas = ({ de, a, etapes }: Course) => etapes[etapes.length - 1][1] / (a - de);
  const trajetDuTour = reprise ?? court;
  const vitesse = trajetDuTour ? course(corps, { chemin: 0, ampleur: 1, vitesse: allureDuPas(trajetDuTour) }) : 0;
  const duree = reprise ? Math.max(precedente ? volte - precedente.a : 0, reprise.de - volte, VOLTE_MS * 0.8) : VOLTE_MS * (0.7 - 0.2 * vitesse);
  const elan = court ?? reprise;
  if (elan && !elan.recul) {
    const { marche } = trajet(ms, elan.etapes, 1), versLaGauche = (ms >= volte ? apres : avant) < 0;
    const origine = elan.origine!;
    const k = adoucie(fenetre(ms, elan.de, Math.min(elan.a, elan.de + ELAN_MS))), x = origine.x * (1 - k);
    /** La longueur du pas reste la même aux changements de vitesse. */
    marche.vitesse = allureDuPas(elan);
    const freine = tourne && corps.deCote && ecart < VOLTE_MS ? 1 - adoucie(fenetre(ecart, duree, VOLTE_MS)) : 0;
    marche.ampleur = 1 - 0.8 * freine;
    marche.depart = origine.allure;
    marche.chemin = Math.max(0, marche.chemin + (origine.allure.versLaGauche ? -1 : 1) * (x - origine.x));
    const a = enMarche(corps, marche, versLaGauche);
    if (freine) a.plie = 0.32 * vitesse * freine;
    /** Au bout d'une charge, l'arme se lève pour s'abattre ; ce qui se tient à deux mains passe derrière la tête. */
    const arme = elan.charge && f.arme && f.deux ? adoucie(fenetre(ms, elan.a - 480, elan.a - 60)) : 0;
    const haute = arme ? jouer(corps, 0, [[0, 0, 'elanHaut', 'doux', estVoute(corps) ? { arme: LEVEE_DE_HAUT } : {}]], { echelle: 1, versLaGauche, objet: 'arme', aDeux: 1 }).allure.mains : null;
    const basse = porter(corps, a, f.emoi === 'deroute' ? [['couvre'], f.arme ? ['garde', 'arme'] : ['couvre']] : corps.arme?.corde ? [['garde', 'arme'], null] : [f.deux ? 'hampe' : null, f.arme ? [f.deux || !elan.charge ? 'garde' : 'charge', 'arme'] : null]);
    const mains = haute && basse ? ([0, 1] as const).map((i) => entreDeux(basse[i], haute[i], arme)) as [Main, Main] : basse;
    /** Il part de ce qu'il faisait, le corps comme les mains. */
    const avantLui = k < 1 ? origine.allure : null;
    const de = (m: Main, i: 0 | 1): Main => (avantLui ? entreDeux(avantLui.mains![i], m, k) : m), reste = (p = 0, q = 0) => p * (1 - k) + q * k;
    /** Un voûté qui charge baisse la tête et se jette en avant. */
    const jete = elan.charge && estVoute(corps) ? SE_JETTE * (1 - arme) : 0;
    const buste = (avantLui || jete) && { penche: reste(avantLui?.penche, (a.penche ?? 0) + jete), hoche: reste(avantLui?.hoche, (a.hoche ?? 0) - 0.4 * jete), torse: reste(avantLui?.torse, a.torse) };
    const place = { x: PIED[0] + x, y: PIED[1] as number, echelle: 1 as const };
    const allure: Allure = { ...a, ...buste, visage: elan.charge ? { colere: 1, ouvre: 0.5 } : humeurDe(f), mains: mains && [de(mains[0], 0), de(mains[1], 1)] };
    if (deProfil || !tourne || ecart >= duree) return { place, allure };
    const pivot = jouer(corps, volte + (ms - volte) * VOLTE_MS / duree, [[0, 0, 'garde', 'doux', saisir(corps, allure)]], {
      echelle: 1, versLaGauche: avant < 0, demiTour: volte, visage: allure.visage, objet: f.arme ? 'arme' : undefined, aDeux: f.deux ? 1 : 0, traineDe: false,
    });
    const face = pivot.allure;
    if (face.marche?.pivote) {
      /** Le dessin change de côté, le pied qui porte reste du même côté à l'écran. */
      const phase = (ms - volte) / duree, appui = 1 - Math.abs(phase);
      face.marche.chemin = pasDe(corps, 0) * (0.32 * phase + (ms >= volte ? 1 : 0));
      face.plie = vitesse * (0.25 + 0.24 * adoucie(appui));
      /** Les deux mains rejoignent la prise de face depuis leurs positions à l'écran. */
      const rejoint = adoucie(appui / 0.65);
      face.quart = (face.quart ?? 0) * rejoint;
      const raccorder = (i: 0 | 1) => {
        const main = allure.mains![i], angle = ((main.angle ?? 0) + (allure.penche ?? 0)) * (versLaGauche ? -1 : 1);
        const profil = mainAuPoint(corps, place, face, mainEnScene(corps, place, allure, i), angle);
        return entreDeux(profil, face.mains![i], rejoint);
      };
      face.mains = [raccorder(0), raccorder(1)];
      if (volte - duree >= elan.de && volte + duree <= elan.a) place.x -= avant * 0.5 * Math.min(-corps.hanche * 0.6, marche.vitesse * duree) * appui ** 2;
    }
    return { place, allure: face };
  }
  const jeu = jeuDe(f);
  const depuis = f.tir ? ms - f.tir[1] : 0;
  const auTir = f.tir?.[3] ? -Math.max(1, Math.abs(depuis) * AVANT_LE_TIR_MS / f.tir[3]) : depuis;
  const { x, allure } = jouer(corps, ms, jeu, {
    echelle: 1, versLaGauche: (tourne ? avant : apres) < 0, demiTour: tourne && !deProfil ? volte : undefined, graine: f.graine, humeur: humeurDe(f), ...((f.rage !== null && ms > f.rage + RUGIT_MS[0] && ms < f.rage + RUGIT_MS[1]) || (f.mord !== null && ms > f.mord - 280 && ms < f.mord + 60) ? { visage: { colere: 1, ouvre: 1 } } : {}), ...(f.arme ? f.tir ? enMainAuTir(f.tir[0], auTir) : { objet: 'arme' as const } : {}),
    plusBas: -f.prise[0] * adoucie(fenetre(ms, f.prise[2], f.prise[1] - 160)) * (1 - adoucie(fenetre(ms, f.prise[1] + 60, f.prise[1] + 340))), aDeux: f.deux && !f.couche ? 1 : f.deux ? 1 - borne(f.tombe === null ? 1 : fenetre(ms, f.tombe, f.tombe + 200)) : 0,
  });
  const place = { x: PIED[0] + x, y: PIED[1] as number, echelle: 1 as const };
  if (court?.recul) {
    const { marche } = trajet(ms, court.etapes, 1), u = marche.chemin / court.etapes[1][1], origine = court.origine!;
    const fin = jouer(corps, court.a, jeu, { echelle: 1, versLaGauche: allure.versLaGauche, objet: 'arme', aDeux: f.deux ? 1 : 0, traineDe: false });
    chasseEnArriere(corps, allure, origine.allure, fin.allure, court.recul, u, origine.x, x);
    return { place, allure };
  }
  if (f.fenteAuSol && f.porte !== null) {
    const t = ms - f.porte;
    const pas = adoucie(fenetre(t, -210, -15)) * (1 - adoucie(fenetre(t, AU_FER_MS, 340)));
    place.x += pas * f.fenteAuSol[0];
    place.y += pas * f.fenteAuSol[1];
    if (corps.arme?.fleau && allure.mains) {
      const main = allure.mains[1], tend = adoucie(fenetre(t, -125, 0)) * (1 - adoucie(fenetre(t, AU_FER_MS, 210)));
      main.balance = (main.balance ?? 0) * (1 - tend);
    }
  }
  if (f.bond && f.porte !== null) {
    const [dx, dy] = f.bond.ecart;
    const [avance, leve] = suivre(ms - f.porte, [
      [-200, 0, 0], [-95, 0.52, 1], [-25, 1, 0.14], [0, 1, 0], [205, 1, 0],
      [300, 0.94, 0.15], [440, 0.48, 0.7], [585, 0, 0],
    ]);
    place.x += dx * avance;
    place.y += dy * avance - Math.min(14, 0.22 * Math.hypot(dx, dy)) * leve;
  }
  return { place, allure: f.tir ? viser(corps, allure, f.tir[0], auTir, f.tir[2]) : allure };
}

const SILLAGE = '#fff4d6';
/** Autour du choc d'un coup, le temps où son arme fend l'air. */
const FEND_L_AIR_MS = [-320, 160] as const;
/** Peint `f` à `ms` sur sa toile, à la finesse où l'écran la montre. */
function peindre(lui: Figurant, ms: number): void {
  lui.vu = ms;
  const f = lui.range && ms < lui.range.a ? { ...lui, ...lui.range.de } : lui, { toile, corps } = f, ctx = toile.getContext('2d')!;
  if (!f.finesse) {
    f.finesse = lui.finesse = Math.min(4, Math.max(1.5, (toile.getBoundingClientRect().width / TOILE.largeur) * densiteDeLEcran(window.devicePixelRatio) || 1));
    toile.width = Math.ceil(TOILE.largeur * f.finesse); toile.height = Math.ceil(TOILE.hauteur * f.finesse);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, toile.width, toile.height);
  ctx.setTransform(f.finesse, 0, 0, f.finesse, -TOILE.x * f.finesse, -TOILE.y * f.finesse);
  const { place, allure } = enScene(f, ms);
  const change = lui.range;
  if (change && change.jeu === f.jeu && ms < change.fin && allure.vue === 'profil' && allure.mains) {
    const avant = ms < change.a, prise = avant ? change.poseAvant : change.poseApres;
    if (prise) {
      const k = adoucie(avant ? fenetre(ms, change.a - CHANGE_MS, change.a) : 1 - fenetre(ms, change.a, change.fin)), main = allure.mains[1];
      Object.assign(main, entreDeux(main, prise, k), { court: 1 + (prise.court! - 1) * k });
    }
  }
  if (!corps.bras || f.bond || (f.retour && ms < f.retour.a)) {
    const dx = place.x - PIED[0], dy = place.y - PIED[1];
    toile.style.translate = dx || dy ? `${dx}px ${dy}px` : '';
    toile.parentElement?.classList.toggle('en-bond', Math.hypot(dx, dy) > 3);
    place.x = PIED[0]; place.y = PIED[1];
  } else if (toile.style.translate) {
    toile.style.translate = '';
    toile.parentElement?.classList.remove('en-bond');
  }
  if (corps.arme && f.porte !== null && f.mord !== f.porte && f.assaut !== 'cornes' && ms > f.porte + FEND_L_AIR_MS[0] && ms < f.porte + FEND_L_AIR_MS[1]) peindreLeSillage(ctx, corps, ms, (t) => enScene(f, Math.max(0, t)), corps.arme.auDessus, SILLAGE);
  peindreActeur(ctx, corps, place, allure, { lisere: ['#ebc48e', -1] });
  if (f.tombee) laisserTomber(ctx, f.tombee);
}
/** L'arme de `el`, le pied où l'écran le montre (`pied`), à l'échelle `s`, et le bras qui l'abat, `ms` millisecondes par-dessus qui il frappe, sauf sa `jauge` de vie : son corps reste derrière lui. */
export function armePardevant(el: HTMLElement, pied: () => Point, s: number, ms: number, jauge: readonly [x: number, y: number, large: number, haut: number]): Dessin {
  return { dureeMs: ms, peindre(ctx) {
    const f = figurants.get(el);
    if (!f) return;
    const { place, allure } = enScene(f, vuCetteImage(f));
    if (!f.corps.bras || allure.vue !== 'profil') return;
    const [px, py] = pied();
    ctx.save();
    ctx.beginPath(); ctx.rect(px - 2000, py - 2000, 4000, 4000); ctx.rect(...jauge); ctx.clip('evenodd');
    ctx.translate(px, py); ctx.scale(s, s); ctx.translate(-PIED[0], -PIED[1]);
    peindreSonArme(ctx, f.corps, place, allure);
    ctx.restore();
  } };
}
/** La pointe de la griffe en fin de bond, dans le repère du pion. */
export function griffeAuChoc(el: HTMLElement): Point | null {
  const f = figurants.get(el);
  if (!f?.bond?.griffe || mouvementReduit()) return null;
  if (f.corps.bras) return mainAuChoc(f);
  const { place, allure } = enScene(f, f.choc), griffe = griffeDeLaBete(f.corps, allure);
  return griffe && [place.x - PIED[0] + griffe[0], place.y - PIED[1] + griffe[1]];
}
function mainAuChoc(f: Figurant): Point {
  const { place, allure } = enScene(f, f.choc), [x, y] = mainEnScene(f.corps, place, allure, 1);
  return [x - PIED[0], y - PIED[1]];
}
/** Où est la gueule du pion `el`, telle que l'écran la montre, de son pied, aux unités de la figurine. */
export function gueuleDe(el: HTMLElement): Point | null {
  const f = figurants.get(el);
  return f ? gueuleA(f, vuCetteImage(f)) : null;
}
function gueuleA(f: Figurant, ms: number): Point | null {
  const { place, allure } = enScene(f, ms), la = boucheEnScene(f.corps, place, allure);
  return la && [la[0] - PIED[0], la[1] - PIED[1]];
}
function frontAuChoc(f: Figurant): Point | null {
  const { place, allure } = enScene(f, f.choc), corps = vuA(f.corps, allure), tete = corps.pieces.find((q) => q.nom === 'tete');
  if (!tete) return gueuleA(f, f.choc);
  const [x, y, l, h] = tete.boite, sens = allure.versLaGauche ? -1 : 1;
  const depuisLePied = (u: number, v: number): Point => [place.x - PIED[0] + sens * u, place.y - PIED[1] + v - hauteurDuCorps(corps, allure)];
  if (!corps.bras) {
    const [u, v] = parLaMatrice(poseDeLaBete(corps, allure)(tete), x + 0.8 * l, y + 0.25 * h);
    return depuisLePied(u * (allure.mince ?? 1), v);
  }
  const [bx, by] = bassinPose(corps, allure), [cx, cy] = tete.pivot, { penche = 0, hoche = 0 } = allure;
  const cou = cy - corps.hanche, front = cy - (y + 0.25 * h);
  return depuisLePied(
    bx + cx * Math.cos(penche) - cou * Math.sin(penche) + front * Math.sin(penche + hoche),
    by + corps.hanche + cx * Math.sin(penche) + cou * Math.cos(penche) - front * Math.cos(penche + hoche),
  );
}
/** Le temps que met une arme lâchée à toucher le sol. */
const TOMBE_MS = 500;
/** Peint l'arme lâchée : elle tombe à plat devant lui, et y reste. */
function laisserTomber(ctx: CanvasRenderingContext2D, { corps, ou: [x, y], angle, sens, depuis, duree }: NonNullable<Figurant['tombee']>): void {
  const t = duree ? borne((performance.now() - depuis) / duree) : 1, u = borne(t / 0.72);
  const rebond = cloche(fenetre(t, 0.72, 1)), sol = PIED[1] + 8;

  ctx.save();
  ctx.translate(x + sens * 9 * t, y + (sol - y) * u * u - 5 * rebond);
  ctx.scale(sens, 1);
  ctx.rotate(angle + (A_PLAT - angle) * u + 0.08 * rebond);
  armeEnMain(corps)(ctx);
  ctx.restore();
}
/** L'angle d'une arme à plat par terre, vue d'en haut. */
const A_PLAT = 1.72;
/** Peint `f` au repos : en garde, ou à terre. */
const seTenir = (f: Figurant) => { Object.assign(f, { jeu: [], courses: [], voltes: [], contact: auRepos(f), mord: null, bond: undefined, parade: undefined, fenteAuSol: undefined, esquive: undefined, retour: undefined, tombe: null, rage: null, tir: null, range: null }); peindre(f, 0); };

/** Ce qu'il plie sous le coup avant que ses jambes lâchent. */
const PLIE_MS = 120;
/** Le coup qui l'achève lui jette la tête et le buste en arrière : il ne se redresse pas avant de tomber. */
const ACHEVE = { penche: -4, hoche: 30, bassin: [-0.2, 0.24] } as const;
/** Le pion `el` à son repos après ce pas : debout ou à terre ; ce qui l'y mène se joue. */
export function tenir(el: HTMLElement, couche: boolean, eveille: boolean, vitesse: number): void {
  const f = figurants.get(el);
  if (!f) return;
  const neuf = !f.finesse, change = f.couche !== couche && !neuf && !mouvementReduit();
  if (couche && f.couche && f.eveille && !eveille && !neuf && !mouvementReduit() && instant(f) === null) { f.eveille = false; f.jeu = [[depart(f, 400, vitesse), -0.7 * DANS_SA_CASE * tourneVers(f), 'assis', 'doux', SUR_UN_COUDE], [400, -DANS_SA_CASE * tourneVers(f), 'surLeDos', 'tombe']]; return; }
  f.couche = couche; f.eveille = eveille;
  /** Touché, il plie d'abord sous le coup. */
  if (change && couche && instant(f) !== null && (f.tombe !== null || f.jeu[f.jeu.length - 1]?.[2] === 'surLeDos')) return;
  if (change && couche) { const plie = instant(f) !== null && f.jeu.length ? PLIE_MS : 0; f.tombe = depart(f, plie + FIN_DE_LA_CHUTE_MS + (eveille ? SE_REDRESSE_MS : 0), vitesse) + plie; }
  else if (change) { f.tombe = null; ajouter(f, surPlace(RELEVE, f.sens), RELEVE[RELEVE.length - 1][0], vitesse); }
  else if (instant(f) === null) { f.finesse = 0; seTenir(f); }
}
/** Le pion `el` attend dans cette `situation`, tourné du côté `dx` de qui le menace ; il en prend la garde dès que son jeu finit. */
export function seCamper(el: HTMLElement, situation: Entourage, dx: number, vitesse: number): void {
  const f = figurants.get(el);
  if (!f) return;
  const sens: Sens = dx ? dx < 0 ? -1 : 1 : tourneVers(f);
  if (instant(f) !== null) f.aPrendre = [situation, sens];
  else if (f.finesse && !f.couche && !mouvementReduit()) prendreSaGarde(f, situation, sens, vitesse);
  else { Object.assign(f, { situation, sens }); if (f.finesse) seTenir(f); }
}
/** `f`, au repos, passe à la garde de `situation`, et se tourne vers `sens`. */
function prendreSaGarde(f: Figurant, situation: Entourage, sens: Sens, vitesse: number): void {
  f.aPrendre = null;
  if (f.couche) { f.situation = situation; return; }
  if (sens === f.sens && JSON.stringify(situation) === JSON.stringify(f.situation)) return;
  const avant = f.corps.bras ? saisir(f.corps, enScene(f, 0).allure) : undefined;
  f.situation = situation;
  depart(f, SE_CAMPE_MS, vitesse);
  f.jeu = [[0, 0, 'garde', 'doux', avant], [SE_CAMPE_MS, 0, 'garde']];
  tourner(f, sens, 2 * VOLTE_MS);
}
/** Le temps de changer sa garde. */
const SE_CAMPE_MS = 420;
/** Hors de l'échange, il plie les jambes et ramène son arme sous la ligne du coup. */
export function baisserLaGarde(el: HTMLElement, ms: number, cote: Sens) {
  const f = figurants.get(el);
  if (!f?.corps.bras || f.couche || mouvementReduit() || instant(f) !== null) return;
  const vitesse = vitesseDuCombat(), fin = ms * vitesse;
  if (fin < 560) return;
  const abri: Partial<Posture> = { penche: 39, bassin: [-0.08, 0.55], hoche: -20, arme: [139, 0.6, 76] };
  ajouter(f, [[0, 0, 'garde'], [235, 17 * cote, 'baisse', 'doux', abri], [fin - 275, 17 * cote, 'baisse', 'doux', abri], [fin, 0, 'garde']], fin, vitesse);
}
/** Ce que dure une chute. */
export const FIN_DE_LA_CHUTE_MS = CHUTE[CHUTE.length - 1][0] + 60;
/** Quand qui tombe touche le sol, une fois plié sous le coup. */
export const TOUCHE_LE_SOL_MS = PLIE_MS + SES_JAMBES_CEDENT.find(([, , posture]) => posture === 'surLeDos')![0];

/** Arrête ce que joue le pion `el` : il est à son repos. */
export function immobiliser(el: HTMLElement): void {
  const f = figurants.get(el);
  if (f) { f.horloge?.finish(); seTenir(f); }
}

/** Le temps d'un coup d'un figurant avant qu'il touche. */
export const AVANT_LE_CHOC_MS = 760;
/** Le même quand il finit sa course : le coup part dans son élan. */
export const CHOC_DE_LA_CHARGE_MS = 210;
/** Le pion `el` finit-il sa course dans le sens du coup ? */
export function sElance(el: HTMLElement, dx: number): boolean {
  const f = figurants.get(el), ms = f ? instant(f) : null;
  return !!f && ms !== null && dx * tourneVers(f) > -1 && f.courses.some(({ a }) => Math.abs(ms - a) < 200);
}
/** La distance de pied à pied où deux corps se touchent sans arme, aux unités de la figurine. */
const auContact = (a: Corps, b: Corps | undefined) => 34 + 0.28 * (a.largeur + (b ?? a).largeur);
/** L'un est devant l'autre, ou derrière, quand moins les sépare de côté. */
export const EN_FACE = 30;
/** Ce dont il s'écarte au plus du milieu de son socle, d'un côté : un pied y reste, c'est son corps et son arme qui vont à l'autre. */
const DANS_SA_CASE = 5, PAS_DE_FENTE = 22;
const retenu = (x: number): number => Math.max(-DANS_SA_CASE, Math.min(DANS_SA_CASE, x));
/** Le jeu `pas`, compté depuis le milieu de sa case et mené vers `sens`, à la mesure de sa case. */
function surPlace(pas: readonly Temps[], sens: Sens): Temps[] {
  const loin = Math.max(...pas.map(([, x]) => Math.abs(x))), k = Math.min(1, DANS_SA_CASE / (loin || 1));
  return pas.map(([t, x, ...reste]) => [t, x * k * sens, ...reste]);
}

/** Les assauts entre lesquels choisit qui tient une hampe, une autre arme à deux mains, une arme à une main, ou aucune ; un voûté griffe. */
const ASSAUTS_A = { hampe: ['estoc', 'grandCoup', 'estoc'], deux: ['grandCoup', 'taille', 'remontant'], une: ['taille', 'remontant', 'estoc', 'grandCoup'], nue: ['pied', 'epaule'], griffes: ['taille'] } as const satisfies Record<string, readonly NomDAssaut[]>;

/** À quelle hauteur l'arme levée arrête celle de l'autre, en part de celle du cœur ; de combien un fer peut passer derrière qui il frappe. */
const HAUT_DE_LA_PARADE = { arme: 1.2, arc: 2, aGenoux: 1.6 } as const, TROP_LOIN = 14;
/** De combien devant lui l'autre lève son arme. */
const DEVANT_LUI = 19;
/** Les prises d'un coup que l'autre arrête ; celles d'un coup à qui est tout près. */
const PARES = [36, 48, 60, 72, 84, 96].flatMap((d) => [0.5, 0.7, 0.85, 1].flatMap((loin) => [-24, 0, 24].map((a) => [d, loin, d + a] as const))), RACCOURCIS = [70, 95, 120, 145].flatMap((d) => [0.6, 0.8, 1].flatMap((loin) => [60, 90, 120, 150].map((a) => [d, loin, a] as const)));
/** À genoux, son courage brisé, il lève encore l'arme au-dessus de lui ; un arc se tient en travers. */
const A_GENOUX = { fond: [-0.3, 0, 90], pres: [-0.42, 0, 90], bassin: [-0.06, 0.5], penche: 4, hoche: -8 } as const, ARC_EN_TRAVERS = { arme: [34, 1, 78], libre: [150, 0.7] } as const, HAMPE_DRESSEE = -10;

/** Le temps qu'il tient ses appuis, au plus, avant le coup qui suit. */
const ENCHAINE_MS = 2000;
/** Le fer reste au point de contact pendant l’éclat, puis rattrape le temps pris avant la garde. */
const AU_FER_MS = 60;
/** Le temps `t` joué sur ces `appuis` : seul son poids passe d'un pied à l'autre, et le talon arrière se lève quand il frappe. */
function surSesAppuis([ms, , nom, rythme, retouches]: Temps, { x, fond, pres }: Appuis): Temps {
  const { bassin, pres: [, , talon = 0] }: Pick<Posture, 'bassin' | 'pres'> = { bassin: [0, 0], pres: [0], ...POSTURES[nom], ...retouches };
  return [ms, x, nom, rythme, { ...retouches, fond: [fond], pres: [pres, 0, talon], bassin: [Math.max(0.02, bassin[0]), bassin[1]] }];
}
/** Le pion `el` porte un coup à `vers`, dont le pied est à `[dx, dy]` du sien et le cœur à `coeur` au-dessus, aux unités de la figurine :
 *  il fait le pas qui met son arme à sa portée, touche à `choc` millisecondes, ou s'y arrête sur l'arme qui le `pare`, et revient ; s'il frappe `encore` après, il tient ses appuis ; il `mord`, `encorne`, ou frappe `deHaut` bien plus petit que lui, et l'`ecrase` : son arme y pèse. Rend où son arme touche, sa gueule ou son front, depuis son pied. */
export function frapper(el: HTMLElement, vers: HTMLElement, [dx, dy]: Point, coeur: number, choc: number, graine: number, vitesse: number, { manque = false, pare = false, echelleCible = 1, encore = false, mord = false, encorne = false, deHaut = false, ecrase = false, flanc }: { flanc?: number; manque?: boolean; pare?: boolean; echelleCible?: number; encore?: boolean; mord?: boolean; encorne?: boolean; deHaut?: boolean; ecrase?: boolean } = {}): Point | null {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return null;
  const { corps, deux } = f, tete = mord || encorne, arme = f.arme && !tete, sens: Sens = Math.abs(dx) < 1 ? tourneVers(f) : dx < 0 ? -1 : 1, enFace = Math.abs(dx) < EN_FACE, lance = choc < AVANT_LE_CHOC_MS, choix = ASSAUTS_A[aUneHampe(corps) && !estVoute(corps) ? 'hampe' : deux ? 'deux' : arme ? 'une' : estVoute(corps) ? 'griffes' : 'nue'];
  const abattu = figurants.get(vers);
  const arret = pare ? ouIlPare(vers, choc) : null;
  if (arret) { dx += arret[0] * echelleCible; dy += arret[1] * echelleCible; }
  if (!corps.bras) {
    const nom = encorne ? 'cornes' : 'gueule', jeu = assaut(nom, 'porte', choc, { x: 0, sens, echelle: 1 }), fin = jeu[jeu.length - 1][0], t0 = depart(f, fin, vitesse);
    f.choc = f.porte = t0 + choc;
    f.attend = true;
    tourner(f, sens, t0 + Math.min(choc, VOLTE_MS));
    ajouter(f, jeu.filter(([t]) => t >= 0), fin, vitesse);
    f.mord = f.choc;
    f.assaut = nom;
    const contact = () => encorne ? frontAuChoc(f)! : gueuleA(f, f.choc)!;
    const hauteur = arret ? dy : dy - coeur, pente = 0.46 * Math.atan2(hauteur + 0.6 * pasDeLaBete(corps), Math.max(12, Math.abs(dx)));
    const balaie = !tete && !arret && !manque && estQuadrupede(corps);
    f.bond = { pente, griffe: !tete && !arret, balaie, ecart: [0, 0] };
    if (arret) {
      const [x, y] = contact();
      f.bond.ecart = [dx - x, dy - y];
      return contact();
    }
    const { allure } = enScene(f, f.choc);
    const [x, y] = (!tete && griffeDeLaBete(corps, allure)) || contact();
    const flanc = tete ? 0 : Math.min(Math.abs(dx) * 0.28, coeur * (balaie ? 0.22 : 0.43));
    const bond = [dx - x - sens * flanc, dy - coeur - y + flanc * 0.48] as const;
    const portee = manque ? Math.min(0.52, pasDeLaBete(corps) * 0.47 / Math.max(1, Math.hypot(...bond))) : 1;
    /** Dans l'axe du regard, la gueule passe devant le corps esquivé. La profondeur du saut reste celle d'un pas. */
    const deFace = manque && enFace && dy < 0;
    f.bond.ecart = [deFace ? dx - contact()[0] : bond[0] * portee, bond[1] * portee];
    return tete ? contact() : null;
  }
  const vise = arme && (flanc !== undefined || !!arret);
  const grand = arme && flanc !== undefined && flanc > 0 && !pare && !manque;
  if (grand && abattu) {
    const { place, allure } = enScene(abattu, abattu.choc), cible = abattu.corps;
    const portee = -corps.hanche * 1.35;
    const jambes = !cible.bras && cible.jambes && dy + portee < coeur ? cible.pieces.filter((q) => q.nom.startsWith('jambe-')) : [];
    if (jambes.length) {
      const pose = poseDeLaBete(cible, allure), direction = (allure.versLaGauche ? -1 : 1) * (allure.mince ?? 1);
      const points = jambes.map((q): Point => {
        const [x, y, l, h] = q.boite, pied = cible.pieces.find((piece) => piece.parent === q.nom && piece.nom.startsWith('pied-'));
        const [u, v] = parLaMatrice(pose(q), pied ? 0.8 * pied.pivot[0] + 0.2 * q.pivot[0] : x + 0.5 * l, pied ? 0.8 * pied.pivot[1] + 0.2 * q.pivot[1] : y + 0.72 * h);
        return [dx + (place.x - PIED[0] + direction * u) * echelleCible, dy + (place.y - PIED[1] + v - hauteurDuCorps(cible, allure)) * echelleCible];
      });
      const distance = ([x, y]: Point) => Math.hypot(x - sens * 0.55 * portee, y + portee);
      const [x, y] = points.reduce((a, b) => distance(a) < distance(b) ? a : b);
      dx = x; coeur = dy - y;
    } else {
      dx -= sens * Math.min(flanc, Math.abs(dx) * 0.4);
      coeur = Math.max(0.28 * coeur, Math.min(1.35 * coeur, dy + portee));
    }
  }
  /** Derrière ou devant lui, il le touche d'un coup qui y va ; lancé, ou l'autre à terre, il frappe de haut en bas. */
  const bas = !!abattu && (abattu.couche || abattu.emoi === 'deroute');
  const auSol = vise && abattu?.couche;
  const voulu: NomDAssaut = encorne ? 'cornes' : mord ? 'gueule' : arme && enFace && dy ? (dy < 0 ? 'versLeFond' : 'versNous') : arme && (lance || bas) ? 'grandCoup' : bas ? 'pied' : choix[(graine + (choix[graine % choix.length] === f.assaut ? 1 : 0)) % choix.length], long = corps.arme?.auDessus ?? 0;
  /** L'assaut `nom` : ses temps, celui où il touche, où est alors son arme, et ce qui le sépare de l'autre. */
  const essai = (nom: NomDAssaut, retouche: (t: Temps) => Temps = (t) => t) => {
    const temps = assaut(nom, 'porte', choc, { x: 0, sens, echelle: 1, poids: arme ? poidsDe(corps, deux) : undefined }).filter(([t, , posture]) => !(deHaut && posture === 'garde' && t < choc && t > choc - 700)).map((t): Temps => (t[2] === 'elanHaut' ? [t[0] < choc - 400 ? choc - 340 : lance ? choc - 100 : t[0], t[1], t[2], 'doux', deHaut ? { ...t[4], arme: LEVEE_DE_HAUT } : t[4]] : deHaut && t[2] === 'abat' ? [t[0], t[1], t[2], t[3], { ...t[4], ...DE_HAUT, ...(bas ? { penche: 30, bassin: [0.24, 0.26] } : {}) }] : t)).map((t) => (t[0] === choc ? retouche(t) : t)), touche = temps.find(([t]) => t === choc)!;
    const { allure } = jouer(corps, choc, [touche], { echelle: 1, traineDe: false, versLaGauche: sens < 0, objet: 'arme', aDeux: deux ? 1 : 0 }), sur = (loin: number): Point => surLArme(corps, { x: touche[1], y: 0, echelle: 1 }, allure, loin);
    /** Trop près pour toute sa hampe, il la prend plus haut. */
    const [fer, poing] = [0.85, 0].map((part) => sur(long * part)[0] * sens), glisse = arme && deux ? Math.min(0.5, (0.85 * Math.max(0, fer - DANS_SA_CASE - Math.abs(dx))) / Math.max(1, fer - poing)) * long : 0, lame = (part: number): Point => corps.arme?.fleau ? bouleEnScene(corps, { x: touche[1], y: 0, echelle: 1 }, allure) : sur(long * part - glisse);
    return { temps, touche, glisse, lame, gueule: mord ? boucheEnScene(corps, { x: touche[1], y: 0, echelle: 1 }, allure) : null, X: dx - (arme ? lame(0.85)[0] : sens * auContact(corps, abattu?.corps)) };
  };
  /** Où va son coup : au cœur de l'autre, ou sur l'arme que l'autre lève devant lui. */
  const sArrete = pare && arme && !enFace, but: Point = arret ? [dx, dy] : sArrete ? [dx - sens * DEVANT_LUI, dy - coeur * HAUT_DE_LA_PARADE[!abattu?.corps.arme?.corde ? 'arme' : bas ? 'aGenoux' : 'arc']] : [dx, dy - coeur];
  const manqueDe = ({ lame }: ReturnType<typeof essai>) => { const [x, y] = lame(sArrete && !arret ? 0.7 : 0.85), X = but[0] - x; return Math.hypot(X - retenu(X), y - but[1]); };
  /** De tous les gestes `prises`, celui dont l'arme arrive au plus près. */
  const auPlusPres = (nom: NomDAssaut, prises: readonly (readonly [direction: number, loin: number, angle: number])[]) => prises.map((prise) => essai(nom, ([t, x, posture, r, q]) => [t, x, posture, r, { ...q, arme: prise }])).reduce((a, b) => (manqueDe(b) < manqueDe(a) ? b : a));
  const droit = sArrete ? auPlusPres('taille', PARES) : essai(voulu);
  /** Un fer qui passerait loin derrière l'autre raccourcit son geste ; de haut, il tombe juste. */
  const basSurPattes = vise && !pare && !auSol && abattu && estQuadrupede(abattu.corps);
  const court = !basSurPattes && !grand && !sArrete && arme && !enFace && (auSol || sens * droit.X < -TROP_LOIN || deHaut);
  const ajuste = basSurPattes ? auPlusPres('taille', RACCOURCIS) : grand ? auPlusPres('taille', PARES) : vise && !enFace && !court && manqueDe(droit) > TROP_LOIN ? auPlusPres(voulu, PARES) : droit;
  const { temps: entier, touche, glisse, lame, gueule, X } = court ? auPlusPres('grandCoup', RACCOURCIS) : ajuste !== droit && manqueDe(ajuste) < manqueDe(droit) ? ajuste : droit, tenue = touche[4]?.arme;
  const joues: readonly Temps[] = sArrete ? [...entier.filter(([t]) => t <= choc), [choc + 120, touche[1], 'fente', 'doux', touche[4]], [choc + 290, touche[1], 'fente', 'jete', { ...touche[4], arme: [tenue![0] + 14, Math.min(0.52, tenue![1]), tenue![2]!], bassin: [-0.08, 0.17], penche: 4 }], [choc + 520, 0, 'fente', 'doux', { ...touche[4], arme: [120, 0.58, 24], bassin: [-0.12, 0.12], penche: 2 }], [choc + 900, 0, 'garde']]
    : !court ? entier : entier.map(([t, x, posture, r, q]) => [t, x, posture, r, posture === 'abat' ? { ...q, arme: tenue! } : q]);
  /** Une massue ne pèse pas sur qui gît : elle s'en relève aussitôt. */
  const ramene = deHaut && abattu?.couche;
  const temps = ramene ? joues.filter(([t, , posture]) => posture !== 'abat' || t <= choc + 200).map(([t, x, posture, rythme, q]): Temps => [t, x, posture, posture === 'garde' && t > choc ? 'jete' : rythme, q]) : joues;
  /** Son arme rebondit sur qui gît : on le voit encaisser ; elle quitte vite qui tient debout, qu'on voie ce que le coup lui fait. Sa gueule le secoue, et lâche sans hâte. */
  const rebond = tete ? 1 : abattu?.couche ? 0.36 : pare ? 0.5 : 0.62;
  const tenus = f.choc === f.porte && tourneVers(f) === sens && instant(f) !== null ? f.appuis : null, t0 = depart(f, choc + (encore ? ENCHAINE_MS : 900), vitesse), { fond, pres }: Pick<Posture, 'fond' | 'pres'> = { fond: [0], pres: [0], ...POSTURES[touche[2]], ...touche[4] };
  /** D'un coup au suivant, il reprend son élan sur ses pieds, qui ne bougent pas. */
  const avance = touche[1] + X;
  const appuis = tenus ?? { x: vise ? Math.max(-PAS_DE_FENTE, Math.min(PAS_DE_FENTE, avance)) : retenu(avance), fond: fond[0], pres: pres[0] };
  const au = appuis.x - touche[1], dernier = temps.length - 1;
  const finDuCoup = temps[dernier][0] - choc;
  const jeu = temps.flatMap(([t, x, ...reste], i): Temps[] => {
    const pas = !i || i === dernier ? x : vise && t >= choc ? appuis.x : retenu(x + X);
    if (t <= choc) return vise && t === choc ? [[t, pas, ...reste], [t + AU_FER_MS, pas, ...reste]] : [[t, pas, ...reste]];
    const maintien = vise ? AU_FER_MS * (1 - (t - choc) / finDuCoup) : 0;
    const quand = choc + (t - choc) * rebond + maintien + (ecrase ? PESE_MS : 0);
    /** Il ramène le coude contre la hanche avant de relever la pointe. */
    if (i === dernier - 1 && vise && !pare && !auSol && !deux && !corps.arme?.fleau && !aUneHampe(corps) && (reste[0] === 'abat' || reste[0] === 'suite' || reste[0] === 'fente')) {
      return [[quand, pas, reste[0], 'doux', { ...reste[2], arme: [183, 0.56, 103], bassin: [-0.08, 0.2], penche: 8, hoche: -4, torse: -0.5 }]];
    }
    return [[quand, pas, ...reste]];
  });
  /** Il lève son arme sans hâte, son dernier coup à peine fini ; pour se tourner, il se redresse d'abord. */
  const vire = !lance && instant(f) !== null && tourneVers(f) !== sens, armer = choc - (vire ? (mord ? 300 : 330) : 350);
  const suite: Temps[] = !tenus && !vire ? jeu.map((t, i) => (encore && i === jeu.length - 1 ? surSesAppuis(t, appuis) : t))
    : [...(vire ? [[120, 0, 'garde'] as Temps] : []), ...jeu.flatMap((t, i): Temps[] => {
      if (i === jeu.length - 1) return [encore ? surSesAppuis(t, appuis) : t];
      if (t[2] === 'garde' || (t[0] < choc && jeu[i + 1][2] === t[2] && jeu[i + 1][0] < choc)) return [];
      const pas: Temps = t[0] < choc ? [Math.max(t[0], armer), t[1], t[2], 'doux', t[4]] : t;
      return [tenus ? surSesAppuis(pas, appuis) : pas];
    })];
  /** Lancé, il ne repasse pas par la garde. */
  ajouter(f, lance ? suite.filter(([t, , posture], i) => t > 40 && !(i < 2 && posture === 'garde')) : suite, choc + 900, vitesse);
  const origine = f.jeu[f.jeu.length - 1][0] - suite[suite.length - 1][0];
  f.appuis = encore && (arme || tete) ? appuis : null; f.assaut = voulu;
  f.choc = f.porte = origine + choc; f.attend = true;
  f.prise = [glisse, f.choc, origine + Math.max(0, choc - 460)];
  if (f.arme && !corps.arme?.crosse && !corps.arme?.corde && !encore && f.contact?.[1] !== Infinity) f.contact = [f.choc, Infinity];
  tourner(f, sens, t0 + Math.max(vire ? 300 : VOLTE_MS, choc - AVANT_LE_CHOC_MS));
  if (encorne) {
    const front = frontAuChoc(f);
    if (!front || manque) return front;
    const bord = arret ? 0 : pare ? DEVANT_LUI : flanc ?? 0;
    f.fenteAuSol = [dx - sens * Math.min(bord, Math.abs(dx) * 0.4) - front[0], arret ? dy - front[1] : dy];
    return frontAuChoc(f);
  }
  if (mord) f.mord = f.choc;
  const griffe = !mord && choix === ASSAUTS_A.griffes && voulu === 'taille';
  if ((mord || griffe) && !manque && (arret || flanc !== undefined)) {
    const contact = () => griffe ? mainAuChoc(f) : gueuleA(f, f.choc);
    const point = contact();
    if (point) {
      const bord = arret ? 0 : Math.min(flanc ? flanc * 0.65 : 12 * echelleCible, Math.abs(dx) * 0.4);
      f.bond = { pente: 0, griffe, ecart: [dx - sens * bord - point[0], dy - (arret ? 0 : Math.min(coeur, -point[1])) - point[1]] };
      return contact();
    }
  }
  if (!arme) return gueule && [gueule[0] + au, gueule[1]];
  if (vise) {
    if (auSol || corps.arme?.fleau) f.fenteAuSol = [0, 0];
    const fer = (): Point => {
      const { place, allure } = enScene(f, f.choc);
      return corps.arme?.fleau ? bouleEnScene(corps, place, allure) : surLArme(corps, place, allure, long * 0.85);
    };
    if (auSol || (arret && !abattu?.parade)) {
      const [x, y] = fer();
      f.fenteAuSol = [but[0] - (x - PIED[0]), but[1] - (y - PIED[1])];
    }
    const [x, y] = fer();
    if (arret && abattu?.parade) abattu.parade = [(x - PIED[0] - dx) / echelleCible, (y - PIED[1] - dy) / echelleCible];
    return [x - PIED[0], y - PIED[1]];
  }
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
function tirDe({ corps, deux }: Figurant, projectile: NomDeProjectile | null): NomDeTir {
  if (projectile === 'jet-de-flammes' && aUneGueule(corps)) return 'souffle';
  const { arme } = corps;
  const nom = projectile ? TIR_DE[projectile] : 'sort';
  return nom === 'arc' && !arme?.corde ? 'fronde' : (nom === 'epaule' || nom === 'arbalete') && !(arme?.crosse && deux) ? 'poing' : nom;
}
function ajusterLeCanon(f: Figurant, cible: Point): Point {
  const [nom, instant, , demiVisee] = f.tir!, { place, allure } = enScene(f, instant);
  const { pente, bouche } = pointerLeCanon(f.corps, { ...place, x: place.x - PIED[0], y: place.y - PIED[1] }, allure, nom, cible);
  f.tir = [nom, instant, pente, demiVisee];
  return bouche;
}

/** L'amorce d'un tir, à rebours une fois la cible en joue. */
export function mettreEnJoue(el: HTMLElement, cible: Point | null, t0: number, vitesse: number, duree: number): void {
  const f = figurants.get(el);
  if (!f?.arme || !f.corps.bras || f.couche || mouvementReduit()) return;
  const { arme, pieces } = f.corps;
  const nom = arme?.corde ? 'arc' : arme?.crosse ? 'epaule' : pieces.some((q) => q.nom === 'arme-droite' && q.traces.some((t) => t.arme === 'canon')) ? 'poing' : null;
  if (!nom) return;
  const [dx, dy] = cible ?? [0, 0], sens = Math.abs(dx) < 1 ? tourneVers(f) : dx < 0 ? -1 : 1;
  const demi = duree / 2, milieu = t0 + demi, fin = t0 + duree, debut = depart(f, fin, vitesse);
  tourner(f, sens, debut + t0 + VOLTE_MS);
  const levee = tir(nom, 0, { x: 0, sens, echelle: 1 }).filter(([t]) => t <= 0);
  const geste = [...levee, ...levee.slice(0, -1).reverse().map(([t, ...pose]): Temps => [-t, ...pose])];
  ajouter(f, geste.map(([t, ...pose]): Temps => [milieu + t * demi / AVANT_LE_TIR_MS, ...pose]), fin, vitesse);
  f.tir = [nom, debut + milieu, 0, demi];
  if (!cible) return;
  if (nom === 'arc') {
    const { place, allure } = enScene(f, debut + milieu), [x, y] = mainEnScene(f.corps, place, allure, 0);
    f.tir = [nom, debut + milieu, Math.atan2(y - PIED[1] - dy, Math.abs(dx - x + PIED[0])), demi];
  } else ajusterLeCanon(f, cible);
}

/** Le temps que prend le pion `el`, si le studio le joue, avant que parte ce qu'il envoie. */
export const avantLeTir = (el: HTMLElement | null): number => (estJoue(el) ? AVANT_LE_TIR_MS : 0);
/** Le pion `el` envoie à `part` millisecondes `projectile`, ou un sort, vers qui se tient à `[dx, dy]` de son pied ; rend la bouche du canon, la gueule qui souffle ou la main qui lâche la flèche ou projette le sort, depuis son pied, aux unités de la figurine. */
export function tirer(el: HTMLElement, projectile: NomDeProjectile | null, [dx, dy]: Point, part: number, vitesse: number, reussie = true): Point | null {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return null;
  const sens: Sens = Math.abs(dx) < 1 ? tourneVers(f) : dx < 0 ? -1 : 1, nom = reussie ? tirDe(f, projectile) : 'echec', fin = part + apresLeTir(nom), t0 = depart(f, fin, vitesse);
  const poudre = projectile === 'balle' && f.arme && f.corps.arme;
  f.tir = [nom, t0 + part, poudre ? 0 : Math.atan2(-dy, Math.abs(dx))];
  tourner(f, sens, t0 + Math.max(VOLTE_MS, part - AVANT_LE_TIR_MS));
  const jeu = tir(nom, part, { x: 0, sens, echelle: 1 });
  if (nom === 'sort' && projectile && Math.hypot(dx, dy) < 70) {
    for (const [i, [t, , pose, rythme]] of jeu.entries()) {
      if (pose === 'projette') jeu[i] = [t, -3 * sens, pose, rythme, { libre: [55, 0.64], penche: 5, bassin: [0.04, 0.16] }];
    }
  }
  ajouter(f, jeu, fin, vitesse);
  if (!f.corps.bras) return nom === 'souffle' ? gueuleA(f, t0 + part) : null;
  if (poudre) return ajusterLeCanon(f, [dx, dy]);
  if (nom !== 'arc' && nom !== 'echec' && (nom !== 'sort' || projectile === 'boulet')) return null;
  const { place, allure } = enScene(f, t0 + part), [x, y] = mainEnScene(f.corps, place, allure, 0);
  return [x - PIED[0], y - PIED[1]];
}

/** Où passe l'arme que tient le pion `el`, du poing à la pointe, de son pied, aux unités de la figurine. */
export function leLongDeLArme(el: HTMLElement): Point[] {
  const f = figurants.get(el);
  if (!f?.arme || f.couche) return [];
  const { place, allure } = enScene(f, instant(f) ?? 0), long = f.corps.arme?.auDessus ?? 0;
  return allure.mains ? [0, 0.25, 0.5, 0.75, 1].map((part) => surLArme(f.corps, { ...place, x: place.x - PIED[0], y: place.y - PIED[1] }, allure, long * part)) : [];
}
/** Où est la main libre du pion `el`, de son pied, aux unités de la figurine. */
export function mainLibre(el: HTMLElement): Point | null {
  const f = figurants.get(el);
  if (!f?.corps.bras) return null;
  const { place, allure } = enScene(f, vuCetteImage(f)), [x, y] = mainEnScene(f.corps, place, allure, 0);
  return [x - PIED[0], y - PIED[1]];
}
/** Le milieu d'un corps à terre, en arrière de son pied et au-dessus du sol, aux unités de la figurine. */
export const DU_GISANT = [14, 9] as const;
/** Ce qu'il reste au sol sous les yeux de tous, avant que le plateau dise qu'il y est. */
const RESTE_A_TERRE_MS = 4000;
/** Sa chute finie à `ms`, `f` gît : ce qu'il fait ensuite part de là. */
function finirDeTomber(f: Figurant, ms: number): void {
  if (f.tombe !== null && f.tombe + FIN_DE_LA_CHUTE_MS <= ms) Object.assign(f, { jeu: [...tous(f)], tombe: null });
}
/** Le pion `el` reçoit à `choc` millisecondes un coup de qui se tient du côté `dx` : il le prend, le pare ou l'évite, et tombe
 *  s'il gît après lui ; `aTerre`, il ne se relève pas de celui qui l'a renversé. */
export function recevoir(el: HTMLElement, issue: keyof typeof RECEPTIONS, dx: number, choc: number, vitesse: number, aTerre: boolean, aDistance = false): void {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return;
  const joue: readonly Temps[] = RECEPTIONS[issue], reste = aTerre && issue === 'critique', abattu = aTerre && issue === 'touche', pas = reste ? joue.slice(0, joue.findIndex(([, , posture]) => posture === 'assis')) : issue === 'critique' ? [...joue, [joue[joue.length - 1][0] + 260, 0, 'garde'] as Temps] : abattu ? joue.map(([t, x, posture, rythme, q]): Temps => [t, x, posture, rythme, posture === 'plie' ? { ...q, ...ACHEVE } : q]) : joue;
  const sens: Sens = dx < 0 ? -1 : dx > 0 ? 1 : tourneVers(f), fin = choc + pas[pas.length - 1][0] + (reste || abattu ? RESTE_A_TERRE_MS : 60), t0 = depart(f, fin, vitesse);
  finirDeTomber(f, t0 + choc);
  if (f.couche && f.tombe === null) {
    const gite = -DANS_SA_CASE * tourneVers(f);
    if (issue === 'touche' || issue === 'critique') f.jeu = [...f.jeu.filter(([t]) => t < t0 + choc), ...SOUBRESAUT.map(([t, , ...reste]): Temps => [t0 + choc + t, gite, ...reste])];
    return;
  }
  f.choc = t0 + choc; f.attend = issue !== 'manque';
  const parade = issue === 'pare' && !f.corps.bras;
  tourner(f, sens, t0 + Math.max(parade ? Math.min(VOLTE_MS, choc) : VOLTE_MS, choc - 420));
  if (abattu || f.tombe !== null) f.tombe = t0 + choc + PLIE_MS;
  /** Ce qu'il lève pour parer, debout ou à genoux ; le coup paré, une hampe se dresse contre lui au lieu de pencher sur l'autre. */
  const pose = (posture: Temps[2]) => (posture === 'pare' ? { ...(f.corps.arme?.corde ? ARC_EN_TRAVERS : {}), ...(f.emoi === 'deroute' ? A_GENOUX : {}) } : {});
  const trait = aDistance && issue === 'touche' && !aTerre && f.tombe === null && f.corps.bras;
  const mouvement: readonly Temps[] = parade || (issue === 'manque' && !f.corps.bras) ? [[pas[0][0], 0, 'garde'], [pas[pas.length - 1][0], 0, 'garde']] : issue === 'manque' && f.corps.bras ? pas.map(([t, x, ...suite]): Temps => [t, x * sens, ...suite]) : surPlace(trait ? TOUCHE_A_DISTANCE : pas, sens);
  ajouter(f, mouvement.flatMap(([t, x, posture, rythme, retouches]): Temps[] => {
    const tenu: Temps = [Math.max(0, choc + t), x, posture, rythme, { ...retouches, ...pose(posture), ...(issue === 'pare' && t > 200 && retouches?.arme && aUneHampe(f.corps) ? { arme: [retouches.arme[0], retouches.arme[1], HAMPE_DRESSEE] } : {}) }];
    return posture === 'pare' && t === 0 ? [tenu, [choc + AU_FER_MS, x, posture, 'doux', tenu[4]]] : [tenu];
  }), fin, vitesse);
  if (issue === 'manque' && !f.corps.bras) f.esquive = sens;
  if (parade) f.parade = [0, 0];
}
/** Où le pion `el` tient à `ms` millisecondes l'arme ou la gueule qui pare, de son pied, aux unités de la figurine. */
export function ouIlPare(el: HTMLElement, ms: number): Point | null {
  const f = figurants.get(el);
  if (f?.parade && !f.couche && !mouvementReduit()) return gueuleA(f, f.choc);
  if (!f?.arme || f.couche) return null;
  const { place, allure } = enScene(f, f.attend ? f.choc : (instant(f) ?? 0) + ms);
  if (!allure.mains) return null;
  const [x, y] = bouclierEnScene(f.corps, place, allure) ?? surLArme(f.corps, place, allure, 0.45 * (f.corps.arme?.auDessus ?? 0));
  return [x - PIED[0], y - PIED[1]];
}
/** Le pion `el` rugit, `t0` millisecondes plus tard, tourné vers `sens` ; il se ramasse pour s'élancer `elan` millisecondes après, au lieu de se remettre en garde. */
export const rugir = (el: HTMLElement, t0: number, vitesse: number, sens?: Sens, elan?: number): void => clamer(el, elan === undefined ? RAGE : [...RAGE.filter(([t]) => t < RUGIT_MS[1]), [elan, 0, ...RAMASSE]], t0, vitesse, sens);
/** Le pion `el` encourage les siens, `t0` millisecondes plus tard. */
export const haranguer = (el: HTMLElement, t0: number, vitesse: number): void => clamer(el, HARANGUE, t0, vitesse);
/** Le pion `el`, debout, joue `jeu` à la suite de ce qu'il fait, `t0` millisecondes plus tard, tourné du côté `dx`. */
function enchainer(el: HTMLElement | null, jeu: readonly Temps[], t0: number, vitesse: number, dx = 0): void {
  const f = el && figurants.get(el);
  if (!f || f.couche || mouvementReduit()) return;
  const fin = t0 + jeu[jeu.length - 1][0], sens: Sens = dx ? dx < 0 ? -1 : 1 : tourneVers(f);
  tourner(f, sens, depart(f, fin, vitesse) + t0 + VOLTE_MS);
  ajouter(f, plusTard(surPlace(jeu, sens), t0), fin, vitesse);
}
/** Le pion `el` manque ce qu'il tentait : il en baisse la tête. */
export const depiter = (el: HTMLElement | null, vitesse: number): void => enchainer(el, DEPIT, 0, vitesse);
/** Le pion `el` panse qui se tient du côté `dx`, ou se panse (`null`). */
export const soigner = (el: HTMLElement, dx: number | null, t0: number, vitesse: number): void => enchainer(el, dx === null ? SOIGNE.soi : SOIGNE.autre, t0, vitesse, dx ?? 0);
/** Le pion `el` répond au cri qui vient du côté `dx` : il le `brave`, ou il en sursaute. */
export const repondre = (el: HTMLElement, brave: boolean, dx: number, t0: number, vitesse: number): void => enchainer(el, brave ? BRAVE : TRESSAILLE, t0, vitesse, dx);
/** Il roule dans sa case et reprend sa garde au milieu du socle. */
export function rouler(el: HTMLElement, t0: number, vitesse: number, duree: number): void {
  const f = figurants.get(el);
  if (!f || f.couche || mouvementReduit()) return;
  const menace = tourneVers(f), [fin, trajet] = ROULADE[ROULADE.length - 1];
  const departDuTour = depart(f, t0 + duree + VOLTE_MS, vitesse) + t0;
  tourner(f, menace === 1 ? -1 : 1, departDuTour + VOLTE_MS);
  tourner(f, menace, departDuTour + duree - 1.5 * VOLTE_MS);
  const jeu = ROULADE.map(([t, x, pose, ...suite]): Temps => {
    const u = t / fin, ramasse = adoucie(fenetre(u, 0.18, 0.4)), redresse = adoucie(fenetre(u, 0.67, 1));
    const appui = menace * PAS_DE_FENTE * (ramasse - x / trajet) * (1 - redresse);
    return [t0 + u * duree, appui, pose, ...suite];
  });
  ajouter(f, jeu, t0 + duree, vitesse);
}
/** Le pion `el` rompt le combat avec qui se tient du côté `dx`. */
export const rompre = (el: HTMLElement, dx: number, t0: number, vitesse: number): void => enchainer(el, ROMPT, t0, vitesse, dx);
/** Le pion `el` joue `debout`, ou crie d'où il gît, la bouche ouverte pendant `RUGIT_MS`. */
function clamer(el: HTMLElement, debout: readonly Temps[], t0: number, vitesse: number, sens?: Sens): void {
  const f = figurants.get(el);
  if (!f || mouvementReduit()) return;
  const jeu = f.couche ? RAGE_A_TERRE : debout, duree = jeu[jeu.length - 1][0], de = depart(f, t0 + duree, vitesse) + t0;
  finirDeTomber(f, de);
  /** À terre, il crie du côté où il est tombé. */
  if (sens && !f.couche) tourner(f, sens, de + VOLTE_MS);
  f.rage = de;
  f.jeu = [...f.jeu.filter(([t]) => t < de), ...plusTard(surPlace(jeu, tourneVers(f)), de)];
}
export type Emoi = keyof typeof EMOIS;
/** L'émoi que disent les `marques` d'un combattant : sa déroute, à défaut sa peur. */
export const emoiDe = (marques: readonly { visuel: string | null }[]): Emoi | null => (['deroute', 'effroi'] as const).find((emoi) => marques.some(({ visuel }) => visuel === emoi)) ?? null;
/** Le pion `el` vit cet `emoi`, qui change sa garde ; il le `joue` quand il en est saisi, tourné vers qui le cause, du côté `dx`. */
export function eprouver(el: HTMLElement, emoi: Emoi | null, joue: boolean, vitesse: number, dx = 0): void {
  if (emoi) el.dataset.emoi = emoi; else delete el.dataset.emoi;
  const f = figurants.get(el);
  if (!f || f.emoi === emoi) return;
  const avant = f.emoi ? GARDE_DE[f.emoi] : 'garde';
  f.emoi = emoi;
  if (emoi && joue && !f.couche && !mouvementReduit()) {
    const pas: readonly Temps[] = EMOIS[emoi], t0 = depart(f, pas[pas.length - 1][0], vitesse);
    if (dx) tourner(f, dx < 0 ? -1 : 1, t0 + VOLTE_MS);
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
/** Le temps que prend qui charge pour se ramasser avant de partir. */
export const ELAN_DE_CHARGE_MS = 380;
/** Ce que tient son élan, l'arme levée, qui charge tant que son coup n'est pas parti. */
const ATTEND_SON_COUP_MS = 260;
const reculeEnGarde = (f: Figurant, segments: number, metres: number, dx: number) =>
  segments === 1 && metres > 0 && metres <= 2 * Math.SQRT2 && dx * tourneVers(f) < -1 && f.arme && !!f.corps.deCote?.jambes && !!f.corps.bras && !f.couche && f.tombe === null;
/** Le temps que prend le pion `el` pour se retourner avant de partir par les abscisses `xs`, quand elles le mènent d'abord dans son dos. */
export function seRetourne(el: HTMLElement, xs: readonly number[], metres: number): number {
  const f = figurants.get(el), dx = xs.slice(1).map((x, i) => x - xs[i]).find((d) => Math.abs(d) > 1);
  if (f?.couche && f.corps.bras) return S_ASSOIT_MS;
  return f && dx !== undefined && Math.sign(dx) !== tourneVers(f) && !reculeEnGarde(f, xs.length - 1, metres, dx) ? SE_RETOURNE_MS : 0;
}
/** Le pion `el` court le long de `pas`, ou s'y traîne s'il gît, la durée de chacun, ses mètres et leur déplacement projeté, à partir de `t0` ; qui charge se ramasse d'abord (`ELAN_DE_CHARGE_MS`). */
export function courir(el: HTMLElement, pas: readonly (readonly [ms: number, metres: number, dx: number, dy?: number])[], t0: number, vitesse: number, charge = false): void {
  const f = figurants.get(el);
  if (!f || !pas.length || mouvementReduit()) return;
  const duree = pas.reduce((d, [ms]) => d + ms, 0), de = depart(f, t0 + duree + 300 + (charge ? ATTEND_SON_COUP_MS : 0), vitesse) + t0, etapes: [number, number][] = [[de, 0]];
  const echelle = Number(el.style.getPropertyValue('--s')) || 1;
  if (f.couche) {
    const traine = Math.max(0, de - S_ASSOIT_MS), dx = pas.reduce((x, [, , d]) => x + d, 0);
    finirDeTomber(f, traine);
    if (Math.abs(dx) > 1) tourner(f, dx < 0 ? 1 : -1, traine + S_ASSOIT_MS / 2);
    const cycle = seTraine(duree);
    const sol = (instant: number): Point => {
      let x = 0, y = 0, debut = de;
      for (const [ms, , ex, ey = 0] of pas) {
        if (instant <= debut) break;
        const u = ms ? fenetre(instant, debut, debut + ms) : 1;
        x += ex * u; y += ey * u; debut += ms;
      }
      return [x / echelle, y / echelle];
    };
    /** La paume et les talons restent au même point du plateau pendant la poussée. */
    const gestes = cycle.slice();
    for (let i = 1; i < cycle.length; i++) {
      const [t, , , rythme] = cycle[i];
      if (rythme !== 'jete') continue;
      const poseLaMain = traine + cycle[i - 1][0], lache = traine + t;
      const [ax, ay] = sol((poseLaMain + lache) / 2);
      const paume = (ms: number): Point => {
        const [x, y] = sol(Math.max(poseLaMain, Math.min(ms, lache)));
        return [ax - x, ay - y];
      };
      for (const j of [i - 1, i]) {
        const [a, x, pose, loi, q] = cycle[j];
        gestes[j] = [a, x, pose, loi, { ...q, paume }];
      }
    }
    const jeu = plusTard(surPlace(gestes, tourneVers(f)), traine);
    f.horloge!.effect!.updateTiming({ duration: Math.max(f.horloge!.effect!.getTiming().duration as number, jeu[jeu.length - 1][0]) });
    f.jeu = [...f.jeu.filter(([t]) => t < traine), ...jeu];
    return;
  }
  /** Au moins trois images par appui à 20 images/s, même en accélérant entre deux cases. */
  const avanceParMs = f.corps.bras ? Infinity : pasDeLaBete(f.corps) / (150 * vitesse);
  const [, distance, x, y = 0] = pas[0];
  const recul: Point | null = !charge && reculeEnGarde(f, pas.length, distance, x) ? [x / echelle, y / echelle] : null;
  const part = charge ? Math.max(0, de - ELAN_DE_CHARGE_MS) : de;
  let droit = true;
  for (const [ms, metres, dx] of pas) {
    const [t, chemin] = etapes[etapes.length - 1];
    /** Il part tourné du côté où son chemin le mène d'abord. */
    if (!recul && Math.abs(dx) > 1) { tourner(f, dx < 0 ? -1 : 1, droit ? (charge ? part + 2 * VOLTE_MS : Math.max(VOLTE_MS, de - SE_RETOURNE_MS / 3)) : Math.max(t, de + VOLTE_MS)); droit = false; }
    etapes.push([t + ms, chemin + Math.min(metres * FOULEE_PAR_METRE, ms * avanceParMs)]);
  }
  const avant = f.jeu.filter(([t]) => t < part);
  if (charge) {
    const debut = f.corps.bras ? enScene(f, part, true) : null;
    const ramasse = f.deux ? [RAMASSE[0], RAMASSE[1], { ...RAMASSE[2], ...redressee(f) }] as const : RAMASSE;
    f.jeu = [...avant, [part, debut ? debut.place.x - PIED[0] : 0, 'garde', 'doux', debut ? saisir(f.corps, debut.allure) : undefined],
      [Math.max(part + 1, de - 130), 0, ...ramasse], [Math.max(part + 2, de), 0, ...ramasse]];
  }
  const pose = f.corps.bras ? enScene(f, de, true) : null, origine = pose && { x: pose.place.x - PIED[0], allure: pose.allure };
  const course = { de, a: de + duree, etapes, charge, origine, recul };
  f.courses.push(course);
  const precedente = f.courses[f.courses.length - 2];
  if (origine && precedente && de - precedente.a <= SE_RETOURNE_MS && f.voltes.some(([t]) => t >= precedente.a && t <= de)) {
    const fin = enScene(f, precedente.a - 1, true).allure;
    origine.allure = { ...fin, marche: undefined, appuis: appuisDe(f.corps, fin) ?? undefined, bassin: bassinPose(f.corps, fin) };
  }
  if (!charge) f.jeu = [...avant, [de, origine?.x ?? 0, 'garde', 'doux', origine ? saisir(f.corps, origine.allure) : undefined]];
  if (f.contact) f.contact = [f.contact[0], course.de + 1];
  const arrivee = origine && !recul ? saisir(f.corps, enScene(f, course.a - 1, true).allure) : undefined;
  f.jeu = [...f.jeu, [course.a, 0, 'garde', 'doux', arrivee], ...(charge ? [[course.a + ATTEND_SON_COUP_MS, 0, 'garde', 'doux', arrivee] as Temps] : []), [course.a + (charge ? ATTEND_SON_COUP_MS : 0) + 280, 0, 'garde']];
}
