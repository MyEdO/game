/**
 * UN FIGURANT : l'état d'un pion que joue le studio d'animation, l'horloge où se tiennent ses gestes, la pose qu'ils lui donnent à
 * chaque instant et la toile où elle se peint. Les gestes sont à `figurants.ts`. MyEdO/game#7981
 */
import { armeEnMain, boucheEnScene, mainAuPoint, mainEnScene, peindreActeur } from '../kit/animation/acteur';
import { CHANGE_MS, CHUTE, EMOIS, GARDE_DE, RUGIT_MS, SUR_UN_COUDE, type NomDAssaut } from '../kit/animation/assauts';
import { allureDeLaBete, estQuadrupede } from '../kit/animation/betes';
import type { Corps } from '../kit/animation/corps';
import { aUneHampe, aUneTeteLourde, estVoute, gardeDe, tenueDe, type Situation } from '../kit/animation/gardes';
import { enMarche, porter } from '../kit/animation/gestes';
import { chasseEnArriere, course, pasDe, pasDeLaBete, type Allure, type Main, type Mimique } from '../kit/animation/pose';
import { jouer, peindreLeSillage, POSTURES, saisir, type Posture, type Temps } from '../kit/animation/postures';
import { suivre, trajet } from '../kit/animation/temps';
import { AVANT_LE_TIR_MS, enMainAuTir, viser, type NomDeTir } from '../kit/animation/tirs';
import type { Point } from '../kit/animation/trace';
import { densiteDeLEcran } from '../kit/effets';
import { adoucie, borne, cloche, fenetre } from '../kit/peinture';

export type Sens = -1 | 1;
/** Une course : ses instants, la longueur courue à chacun, aux unités de la figurine, et si c'est une charge. */
interface Course { de: number; a: number; charge: boolean; recul: Point | null; origine: { x: number; allure: Allure } | null; etapes: readonly (readonly [ms: number, chemin: number])[] }
/** Un corps d'aplomb sur ses deux pieds : sa place, et l'avancée de chacun. */
export interface Appuis { x: number; fond: number; pres: number }
/** Sa situation, sa peur à part (`emoi`). */
export type Entourage = Omit<Situation, 'peur'>;
export interface Figurant {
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
export const figurants = new WeakMap<HTMLElement, Figurant>();
/** Le studio joue-t-il ce pion ? */
export const estJoue = (el: HTMLElement | null): boolean => !!el && figurants.has(el);

/** La toile d'un figurant dans le repère de son pion, à la place d'un pas de côté et d'une arme au bout du bras, et son pied
 *  dans ce repère (`PIED_DU_PION`). */
export const TOILE = { x: -100, y: -60, largeur: 300, hauteur: 230 } as const, PIED = [50, 130] as const;

/** L'instant où en est l'horloge d'un figurant, à la vitesse 1 ; `null` au repos. */
export function instant({ horloge }: Figurant): number | null {
  if (!horloge || horloge.playState === 'finished') return null;
  const ms = horloge.currentTime as number | null;
  /** `currentTime` date de la dernière image : lue entre deux, elle retarderait sur les effets. */
  return ms !== null && horloge.playState === 'running' && typeof horloge.startTime === 'number' ? Math.max(ms, (performance.now() - horloge.startTime) * horloge.playbackRate) : ms;
}
/** Le jeu `jeu`, `ms` millisecondes plus tard. */
export const plusTard = (jeu: readonly Temps[], ms: number): Temps[] => jeu.map(([t, ...reste]) => [t + ms, ...reste]);
/** Ce que l'arme attend au plus, sur la cible, que l'écran montre son choc. */
export const ATTENTE_MS = 400;
/** L'instant que `f` montre à `ms` : son choc, tant que l'écran ne l'a pas montré. */
const montre = (f: Figurant, ms: number): number => (f.attend && ms > f.choc && ms < f.choc + ATTENTE_MS ? f.choc : ms);
/** Celui qu'il montre à l'image qui se peint, qu'il y soit déjà peint ou non : ce qu'on y ajoute de lui tombe sur lui. */
export function vuCetteImage(f: Figurant): number {
  /** Le premier qui le demande à une image en fixe l'instant pour tous ceux qui la peignent. */
  const image = document.timeline?.currentTime ?? NaN, ms = instant(f);
  if (f.image[0] !== image) f.image = [image, ms === null ? f.vu : montre(f, ms)];
  return f.image[1];
}
/** L'instant de maintenant à l'horloge de `f`, qui tourne encore au moins `jusqua` millisecondes. */
export function depart(f: Figurant, jusqua: number, vitesse: number): number {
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
export const tourneVers = (f: Figurant): Sens => f.voltes[f.voltes.length - 1]?.[1] ?? f.sens;
/** La chute de qui plie déjà sous le coup : il ne se redresse pas avant de tomber. */
export const SES_JAMBES_CEDENT = plusTard(CHUTE.slice(5), -CHUTE[4][0]);
/** Ce qu'il met à se redresser sur un coude une fois tombé. */
export const SE_REDRESSE_MS = 420;
/** Le jeu entier d'un figurant : ses temps, puis sa chute ; à terre, qui a sa tête finit sur un coude. */
export function tous(f: Figurant): readonly Temps[] {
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
export const VOLTE_MS = 110;
/** Le temps qu'il reste sur place quand son chemin part dans son dos : sa volte s'achève dans sa première foulée. */
export const SE_RETOURNE_MS = 110;
/** Une arme à deux mains brandie derrière la tête, avant de s'abattre. */
export const LEVEE_DE_HAUT = [-62, 1.05, -100] as const;
/** De combien un voûté se penche en chargeant, en radians. */
const SE_JETTE = 0.24;
/** La main `b`, à la part `k` de son chemin depuis `a` ; ce qu'elle tient tourne par le plus court. */
const entreDeux = ({ ou: [x, y], angle: d }: Main, b: Main, k: number): Main => { const angle = d ?? b.angle; return { ...b, ou: [x + (b.ou[0] - x) * k, y + (b.ou[1] - y) * k], ...(b.angle === undefined ? {} : { angle: angle! + Math.atan2(Math.sin(b.angle - angle!), Math.cos(b.angle - angle!)) * k }) }; };
/** Une arme redressée contre soi, le fer en l'air : penché en avant, un voûté la ramène d'autant. */
export function redressee({ corps, graine, deux }: Figurant, tenue?: Partial<Posture>): Partial<Posture> {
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
export const VARIANTES = 97;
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
export function enScene(f: Figurant, ms: number, deProfil = false): { place: { x: number; y: number; echelle: 1 }; allure: Allure } {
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
export function peindre(lui: Figurant, ms: number): void {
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
export function gueuleA(f: Figurant, ms: number): Point | null {
  const { place, allure } = enScene(f, ms), la = boucheEnScene(f.corps, place, allure);
  return la && [la[0] - PIED[0], la[1] - PIED[1]];
}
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
export const seTenir = (f: Figurant) => { Object.assign(f, { jeu: [], courses: [], voltes: [], contact: auRepos(f), mord: null, bond: undefined, parade: undefined, fenteAuSol: undefined, esquive: undefined, retour: undefined, tombe: null, rage: null, tir: null, range: null }); peindre(f, 0); };
/** `f`, au repos, passe à la garde de `situation`, et se tourne vers `sens`. */
export function prendreSaGarde(f: Figurant, situation: Entourage, sens: Sens, vitesse: number): void {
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
/** Ce dont il s'écarte au plus du milieu de son socle, d'un côté : un pied y reste, c'est son corps et son arme qui vont à l'autre. */
export const DANS_SA_CASE = 5, PAS_DE_FENTE = 22;
/** Le jeu `pas`, compté depuis le milieu de sa case et mené vers `sens`, à la mesure de sa case. */
export function surPlace(pas: readonly Temps[], sens: Sens): Temps[] {
  const loin = Math.max(...pas.map(([, x]) => Math.abs(x))), k = Math.min(1, DANS_SA_CASE / (loin || 1));
  return pas.map(([t, x, ...reste]) => [t, x * k * sens, ...reste]);
}
/** Le fer reste au point de contact pendant l’éclat, puis rattrape le temps pris avant la garde. */
export const AU_FER_MS = 60;
/** Tourne `f` vers `sens` à l'instant `ms` de son horloge. */
export function tourner(f: Figurant, sens: Sens, ms: number): void {
  f.voltes = f.voltes.filter(([t]) => t < ms);
  if (sens !== tourneVers(f)) f.voltes.push([ms, sens]);
}
