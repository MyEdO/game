/** Le cadre du plateau de combat : son zoom, sa vue et son champ. */
import { releveDuCombat, type Pas } from '../../src/hote/combat';
import { type PanneauDeLHote } from '../../src/hote/elements';
import { type CoupJoue } from '../../src/hote/jouerLeJeu';
import { temoinDeLaRencontre, type RencontreClose } from '../../src/hote/rencontre';
import { type PageDeLaFiche } from './mainDuJoueur';
import { type SolDuTourEnVue } from '../../src/hote/projection';
import { zoomDuChamp } from '../kit/gestes';
import { majuscule } from '../kit/kit';
import { mouvementReduit, type CalqueDEffets } from '../kit/effets';
import { type Point } from '../kit/encre';
import { placeDuPion } from './plateau';
import { vitesseDuCombat } from '../../src/hote/preferences';
import { ouvrirLaPauseDeScene } from './pauseDeScene';
import { type CombatDuProjet, plateau, type SourceFigee, type SourceVivante } from './figurinesDuCombat';
import type { HabitDuCombat } from './habitDuCombat';
import { type Echeances } from './echeances';
import {
  cadrerLePlateau,
  poserLeChampSousLOrdre,
  type Fenetre,
  libreDuChamp,
  defilementPour,
  auBordDuChamp,
  glisserVers,
  seVoit,
  arreterLaVue,
  gaucheCouverte,
  droiteCouverte,
  basDegage,
  tientAuChamp,
} from './champDegage';
import {
  LE_CHAMP_SE_POSE_MS,
  viseDeLaMarche,
  type Effet,
  approcheDe,
  rugitSurEux,
  prisEnsemble,
} from './tempsDesEffets';
import { taire } from './gestesDesPions';
import {
  figuresDuCalque,
  impactDe,
  piedDe,
  deSesPiedsASaRage,
  adversairesDe,
} from './mesuresDesPions';

/** Un coup joué dans la partie, mené reprise par reprise de l'horloge. */
export type CoupEnTrain = Generator<void, CoupJoue>;

/** La source vivante ouverte : la partie, le coup qui s'y joue encore (`enTrain`, mené par `menerLaPartie`), le relevé de son combat, le témoin de sa rencontre et la rencontre close qu'il a
 *  rendue (`null` avant), le panneau tenu et le refus du dernier geste ; les clés des valeurs que la fenêtre retient avant de
 *  les jouer (`clesARetenir`) et celle que le joueur a retenue ; celui des siens qu'il tient au déploiement (`tenu`) et le piège qu'il lui fait poser (`piege`) ; ce que la barre de l'actif `actif` tient ouvert (`barre`) :
 *  l'onglet pressé, et la liste d'une offre par candidat ou l'emplacement rapide qu'on garnit, jusqu'au geste suivant. */
export interface Vivant extends SourceVivante {
  enTrain: CoupEnTrain | null;
  releve: ReturnType<typeof releveDuCombat>;
  clore: ReturnType<typeof temoinDeLaRencontre>;
  close: RencontreClose | null;
  panneau: PanneauDeLHote;
  refus: string | null;
  aRetenir: ReadonlySet<string>;
  retenue: string | null;
  tenu: string | null;
  piege: string | null;
  barre: { actif: string | null; onglet: string | null; liste: string | null; garnie: string | null };
  /** Où la fiche ouverte (`panneau`) se lit. */
  page: PageDeLaFiche;
}

/** Ce que l'écran de combat a posé du pas `pas` : son `dessin`, ses longueurs de lignes du journal, de coups et d'effets (`poserDeLaFile`). */
export interface Vus { pas: Pas | null; dessin: Pas | null; journal: number; coups: number; effets: number }

/** L'écran de combat ouvert : ses défauts surchargés, sa file de pas et sa source, figée ou vivante, le rang du pas posé et ce
 *  qui en est posé, le journal ouvert en entier (`journalOuvert`), la pause (`pause`, `null` sans elle), le minuteur du pas suivant, celui qui rend la vue tenue sur un impact (`tenirLaVue`, 0 sans), tous ses minuteurs en vol (`differer`), que
 *  `arreterLesEffets` annule ensemble, l'avis posé tant que le sol se dresse (`attente`, `dresserLeSol`), les calques qui peignent les effets sur le plateau, par leur rang, l'instant du coup que chaque pion attend pour montrer ce qu'il lui fait (`poserLesRetenus`), les animations des pions arrêtées
 *  sur image, l'arrêt du son en boucle de chaque marque qui dure, par sa clé (`bouclerLesMarques`) ; au sol d'un combat sans
 *  cases, ses dessins en train (`dessinerParACoups`), ce que l'actif du joueur peut en faire (`porterLeTour`) et le point visé
 *  (`viserLeSol`) ; si le joueur `regarde` ailleurs que son actif, la vue menée par lui ; où finit le défilement qui l'a amenée (`amenerEnVue`), `null` quand le joueur ou le zoom l'a reprise ; l'instant où la main a été posée (ms). */
export let enCours: (Required<Pick<CombatDuProjet, 'gloser' | 'stockage'>> & {
  scene: HTMLElement; habit: HabitDuCombat | undefined; pas: Pas[]; fige: SourceFigee | null; vivant: Vivant | null; i: number; vus: Vus; journalOuvert: boolean; pause: ReturnType<typeof ouvrirLaPauseDeScene> | null; minuteur: number; impact: number;
  minuteurs: Echeances; attente: HTMLElement | null; calques: Map<number, CalqueDEffets>; figees: Animation[]; boucles: Map<string, () => void>;
  travaux: Map<string, Iterator<void, void>>; tour: SolDuTourEnVue | null; vise: { x: number; y: number } | null; regarde: boolean; mainPosee: number; retenus: Map<string, number>;
}) | null = null;
/** La scène et le plateau du dernier écran de combat, que `mettreALEchelle` cadre encore après sa fermeture. */
export let scene: HTMLElement | null = null;
/** Le zoom du champ du dernier écran de combat (`zoomDuChamp`) : son cran, gardé quand l'écran se recadre
 *  (`mettreALEchelle`), naît à 1 avec chaque combat. */
export let zoom: ReturnType<typeof zoomDuChamp> | null = null;

/** Les zones de la scène ouverte, par sélecteur : le gabarit de `ouvrirLeCombat` les pose une fois, et `poserLePas` le
 *  calque des pions à sa première pose ; aucune n'est remplacée tant que la scène reste ouverte. */
export let zones = new Map<string, HTMLElement>();

/** Pose l'écran de combat ouvert, `null` à sa fermeture. */
export function poserLEcranEnCours(ecran: typeof enCours): void { enCours = ecran; }
/** Tient `ecran` pour scène, ses zones à trouver ; `null` la lâche. */
export function tenirLaScene(ecran: typeof scene): void { scene = ecran; zones = new Map(); }
/** Pose le zoom du champ ouvert ; `null` le lâche. */
export function poserLeZoom(duChamp: typeof zoom): void { zoom = duChamp; }

export const $ = <T extends HTMLElement>(sel: string): T => {
  const zone = zones.get(sel) ?? scene!.querySelector<HTMLElement>(sel);
  if (zone) zones.set(sel, zone);
  return zone as T;
};

/** La figurine de l'id au plateau ouvert. */
export const figureDe = (id: string) => figuresDuCalque($('.pions')).get(id) ?? null;

/** Où porte l'effet `e` au plateau ouvert (`impactDe`). */
export const impactAuPlateau = (e: Effet, tous?: readonly string[]) => impactDe(e, figureDe, plateau!.centre, tous);

/** Quand le coup de chaque pion, son échec, ou la vue qui s'en va, fait taire sa vignette. */
export const tues = new WeakMap<HTMLElement, number>();

/** L'échelle du plateau de l'écran de combat (`cadrerLePlateau`). */
export function mettreALEchelle() {
  const cadrePlateau = scene?.querySelector<HTMLElement>('.plateau-cadre');
  if (cadrePlateau && plateau && zoom) {
    placerLeChamp();
    cadrerLePlateau(cadrePlateau, plateau, zoom, scene);
    garderLActifEnVue();
  }
}

export const placerLeChamp = () => poserLeChampSousLOrdre($('.champ-de-bataille'), scene, recitPose());

/** Ce que la main laisse voir du plateau, là où défile le champ pour montrer des pieds, et si l'un d'eux s'y voit (`champDegage.ts`). */
export const fenetreDuChamp = (champ = $('.champ-de-bataille')): Fenetre => ({ champ, cadre: $('.plateau-cadre'), k: echelleDuCadre(), coin: plateau!.cadrage, libre: libreDuChamp(champ, scene) });

export const defilementVers = (pieds: readonly Point[]) => defilementPour(fenetreDuChamp(), pieds);

/** Amène les pieds `pieds` en vue (`defilementVers`) ; trop loin pour s'y voir tous deux, qui agit à son bord, sa cible du côté qui s'ouvre (`auBordDuChamp`). */
export function amenerEnVue(pieds: readonly Point[], anime: boolean, vise = false, duree = LE_CHAMP_SE_POSE_MS) {
  const la = vise ? auBordDuChamp(fenetreDuChamp(), pieds[0], pieds[1], MARGE_D_UNE_ACTION, MARGE_D_UN_DUO) : defilementVers(pieds);
  if (!la) return;
  const champ = $('.champ-de-bataille');
  const traversee = Math.hypot(la.left - champ.scrollLeft, la.top - champ.scrollTop) / Math.max(1, champ.clientWidth);
  const trajet = duree === LE_CHAMP_SE_POSE_MS ? duree * (1 + Math.min(0.65, Math.max(0, traversee - 0.42))) : duree;
  glisserVers(champ, la, anime && !mouvementReduit() ? trajet / vitesseDuCombat() : 0, quitterLaVue);
}

/** À quelle distance des bords du champ se joue une action, en part de lui, celle d'un groupe qu'un même mal prend, celle de deux qui vont s'affronter, et celle de qui prend son tour. */
export const MARGE_D_UNE_ACTION = 0.22, MARGE_D_UN_GROUPE = 0.14, MARGE_D_UN_DUO = 0.2, MARGE_D_UN_TOUR = 0.2;

/** De combien une figure mord sur le chrome sans qu'on la perde. */
export const AU_BORD = -0.04;

export const enVue = (pied: Point, marge = 0, fenetre = fenetreDuChamp()): boolean => seVoit(fenetre, pied, marge);

export const tousEnVue = (pieds: readonly Point[], marge = 0, fenetre = fenetreDuChamp()): boolean => pieds.every((p) => enVue(p, marge, fenetre));

export const unEnVue = (pieds: readonly Point[], marge = 0, fenetre = fenetreDuChamp()): boolean => pieds.some((p) => enVue(p, marge, fenetre));

/** Ce qui se dit encore se tait quand la vue part ailleurs. */
function quitterLaVue() {
  taire($('.pions'), 140 / vitesseDuCombat());
  for (const q of figuresDuCalque($('.pions')).values()) tues.set(q, performance.now());
}

export const pionActif = () => scene?.querySelector<HTMLElement>('.pion.actif') ?? null;

/** Les pieds `pieds` rangés du plus proche au plus loin du pied `de`. */
const duPlusProche = (pieds: readonly Point[], de: Point): Point[] => {
  const loin = ([x, y]: Point) => Math.hypot(x - de[0], y - de[1]);
  return [...pieds].sort((a, b) => loin(a) - loin(b));
};

/** Les pieds de l'actif et de l'adversaire debout le plus proche de lui, quand le champ peut les montrer ensemble. */
function actifEtSonAdversaire(actif: HTMLElement): Point[] {
  const autre = actif.classList.contains('camp-groupe') ? 'ennemis' : 'groupe', pied = piedDe(actif);
  const duo = [pied, ...duPlusProche([...$('.pions').querySelectorAll<HTMLElement>(`.pion.camp-${autre}:not(.gisant)`)].map(piedDe), pied).slice(0, 1)];
  return tientAuChamp(fenetreDuChamp(), duo) ? duo : [pied];
}

export function garderLActifEnVue(anime = false) {
  const actif = pionActif();
  if (!actif || !plateau) return;
  const eux = anime ? cadreDuTour() : [], duo = anime && !eux.length ? duDepart(actif) : null, cadre = duo ?? eux;
  if (cadre.length > 1) return tousEnVue(cadre, duo ? MARGE_D_UN_DUO : MARGE_D_UN_GROUPE) ? undefined : amenerEnVue(cadre, anime, !!duo);
  const pieds = actifEtSonAdversaire(actif);
  if (!(anime && enVue(pieds[0], MARGE_D_UN_TOUR) && tousEnVue(pieds, MARGE_D_UN_GROUPE))) amenerEnVue(pieds, anime);
}

/** Le pied du pion `el` et celui de qui il va frapper au bout de sa marche, quand on le sait déjà : son départ se cadre vers lui, la vue ne revient pas sur ses pas. */
export function duDepart(el: HTMLElement): Point[] | null { const cible = viseDeLaMarche(enCours!.pas, enCours!.i, el.dataset.id!), vise = cible === null ? null : figureDe(cible); return vise && [piedDe(el), piedDe(vise)]; }

/** Ceux que montre l'effet de rang `i` qui brise des courages, avec qui les brise, ou dont l'auteur rugit, avec ceux qui lui font face ; aucun pour un autre. */
export function cadreDe(effets: readonly Effet[], i: number): Point[] {
  const e = effets[i], approche = approcheDe(effets, i), la = approche && figureDe(approche.qui), lui = rugitSurEux(e) && figureDe(e.de), pris = impactAuPlateau(e, prisEnsemble(effets, i)) ?? [];
  /** Sous qui se brise, la place de son mot ; au-dessus de qui le brise, là d'où il part, celle de sa rage. */
  return la ? [...pris.flatMap((p): Point[] => [p, [p[0], p[1] + 40]]), ...deSesPiedsASaRage(la, plateau!.centre(approche.cases[0].x, approche.cases[0].y, 1, approche.cases[0].z ?? 0))] : lui ? [...pris, ...adversairesDe(lui, figuresDuCalque($('.pions')).values())] : [];
}

/** Qui prend son tour se montre d'emblée avec ceux que prendra ce qu'il fait ensuite, quand on le sait déjà : la vue ne part qu'une fois. */
function cadreDuTour(): Point[] {
  const { pas, i } = enCours!, actif = pas[i].actif, effets = pas.slice(i + 1, i + 3).find((q) => q.actif === actif && q.effets.length)?.effets ?? [];
  const rang = effets.findIndex((e, j) => (rugitSurEux(e) && e.de === actif) || approcheDe(effets, j)?.qui === actif);
  return rang < 0 ? [] : rugitSurEux(effets[rang]) ? cadreDe(effets, rang) : cadreDe(effets, rang).reverse();
}

/** Un geste de l'actif attend-il sa cible, ou l'endroit où il se joue (ce que `desarmerLeMode` désarme) ? */
export const gesteArme = (v: Vivant): boolean => { const { battle, localIntent } = v.partie.partie.etat(); return localIntent !== null || !!battle?.action; };

/** Garde en vue ce que la barre demande : l'actif, avec son adversaire le plus proche, ou les cibles du geste armé (`gesteArme`), la plus
 *  proche de lui en premier, amenés quand le champ n'en montre aucun, l'actif tant que le joueur ne regarde pas ailleurs. La fenêtre
 *  d'un jet montre ses `jeteurs` et l'actif ; toute autre fenêtre, ou un impact, laisse la vue où elle est. */
export function suivreLaMain(anime = false, jeteurs: readonly string[] = []) {
  if (enCours!.impact) return;
  if (!scene!.querySelector('.main [data-piece="socle"]')) {
    const duel = [...$('.pions').querySelectorAll<HTMLElement>('.pion')].filter((e) => jeteurs.includes(e.dataset.id ?? '')).concat(pionActif() ?? []).map(piedDe);
    return jeteurs.length && $('.main').querySelector('.gs-fenetre') && !tousEnVue(duel) ? amenerEnVue(duel, anime) : undefined;
  }
  const cibles = gesteArme(enCours!.vivant!) ? [...$('.pions').querySelectorAll<HTMLElement>('.pion.ciblable')].map(piedDe) : [];
  const actif = pionActif();
  if (!cibles.length) return !actif || enCours!.regarde || tousEnVue(actifEtSonAdversaire(actif)) ? undefined : garderLActifEnVue(anime);
  if (unEnVue(cibles)) return;
  amenerEnVue(duPlusProche(cibles, actif ? piedDe(actif) : cibles[0]), true);
}

/** Rend la vue tenue sur un impact, là où elle est. */
export function lacherLaVue() {
  const r = enCours!;
  r.minuteurs.lever(r.impact);
  r.impact = 0;
}

/** Tient la vue aux impacts d'un pas pendant `ms` millisecondes de l'écran de combat, puis la rend à la main. */
export function tenirLaVue(ms: number) {
  lacherLaVue();
  enCours!.impact = differer(() => {
    enCours!.impact = 0;
    suivreLaMain(true);
  }, ms / vitesseDuCombat());
}

/** L'échelle du plateau à l'écran. */
export const echelleDuCadre = () => Number($('.plateau-cadre').style.getPropertyValue('--k')) || 1;

/** Laisse la vue au joueur jusqu'à ce que l'actif change ou bouge. */
export function menerLaVue() {
  lacherLaVue();
  enCours!.regarde = true;
  arreterLaVue();
}

/** Ce qu'une flèche vers un but laisse libre : aux bords du champ, et sous l'ordre du tour. */
const BORDS_DES_FLECHES = { bord: 40, haut: 112 };

/** Ce que le joueur cherche au champ, chacun à ses pieds (`piedDe`) : les buts au sol (`TerrainEnVue.buts`), et l'adversaire debout le plus
 *  proche de l'actif quand le champ n'en montre aucun. */
function reperesDuChamp(): { pieds: Point[]; camp?: string | null; banniere?: { camp: string } | null; nom: string }[] {
  const sol = plateau!, adverses = [...$('.pions').querySelectorAll<HTMLElement>('.pion.camp-ennemis:not(.gisant)')].map(piedDe), actif = pionActif();
  const proche = unEnVue(adverses) ? undefined : duPlusProche(adverses, actif ? piedDe(actif) : [0, 0])[0];
  return [
    ...sol.terrain.buts.map(({ cases, camp, banniere, nom }) => ({
      pieds: cases.map(([cx, cy, cz]): Point => { const { px, py } = placeDuPion(sol, cx, cy, 1, cz); return [px, py]; }), camp, banniere, nom: nom ?? 'but de la bataille',
    })),
    ...(proche ? [{ pieds: [proche], camp: 'ennemis', nom: 'l’adversaire' }] : []),
  ];
}

/** Au bord du champ, une flèche vers chaque repère (`reperesDuChamp`) dont le champ ne montre aucune case ; la toucher y mène la vue. MyEdO/game#5215 */
export function flecherLesReperes() {
  const couche = $('.fleches-des-reperes'), reperes = reperesDuChamp();
  if (!reperes.length) return couche.replaceChildren();
  const champ = $('.champ-de-bataille');
  const { x, y } = plateau!.cadrage, cadre = $('.plateau-cadre'), k = echelleDuCadre();
  const [gauche, droite] = [gaucheCouverte(champ, scene) + BORDS_DES_FLECHES.bord, champ.clientWidth - droiteCouverte(champ, scene) - BORDS_DES_FLECHES.bord];
  const [haut, bas] = [BORDS_DES_FLECHES.haut, basDegage(champ, scene) - BORDS_DES_FLECHES.bord];
  couche.replaceChildren(...reperes.flatMap(({ pieds, camp, banniere, nom }) => {
    const vus = pieds.map(([px, py]): Point => [cadre.offsetLeft + (px - x) * k - champ.scrollLeft, cadre.offsetTop + (py - y) * k - champ.scrollTop]);
    if (!vus.length || droite <= gauche || vus.some(([vx, vy]) => vx >= 0 && vx <= champ.clientWidth && vy >= 0 && vy <= basDegage(champ, scene))) return [];
    const [vx, vy] = [0, 1].map((axe) => vus.reduce((somme, v) => somme + v[axe], 0) / vus.length);
    const [ax, ay] = [Math.min(droite, Math.max(gauche, vx)), Math.min(bas, Math.max(haut, vy))];
    const fleche = Object.assign(document.createElement('button'), { type: 'button', className: `fleche-du-repere${banniere ? ` du-${banniere.camp}` : ''}`, innerHTML: '<i></i>' });
    fleche.dataset.camp = camp ?? 'aucun';
    fleche.dataset.bulle = majuscule(nom);
    fleche.setAttribute('aria-label', `Voir : ${nom}`);
    fleche.style.transform = `translate(${ax}px, ${champ.offsetTop + ay}px) translate(-50%, -50%)`;
    fleche.style.setProperty('--vers', `${Math.atan2(vy - ay, vx - ax)}rad`);
    fleche.onclick = () => { menerLaVue(); amenerEnVue([pieds[Math.floor(pieds.length / 2)]], true); };
    return [fleche];
  }));
}

/** Dit au sol ce que le champ en montre (`SolDuCombat.montrer`), et au joueur où sont les repères qu'il ne voit pas. */
export function montrerLeChamp() {
  // Un défilement se dit à l'image suivante : la scène a pu finir entre les deux.
  if (!scene) return;
  flecherLesReperes();
  const [champ, cadre, k] = [$('.champ-de-bataille'), $('.plateau-cadre'), echelleDuCadre()];
  const { x, y } = plateau!.cadrage;
  plateau!.montrer?.({ x: x + (champ.scrollLeft - cadre.offsetLeft) / k, y: y + (champ.scrollTop - cadre.offsetTop) / k, largeur: champ.clientWidth / k, hauteur: champ.clientHeight / k });
}

/** Pose un minuteur tenu par l'écran de combat ouvert : `f` jouée dans `ms` millisecondes, sauf si `arreterLesEffets` passe
 *  avant. */
export const differer = (f: () => void, ms: number): number => enCours!.minuteurs.poser(f, ms);

/** Une page tient-elle l'écran de combat ouvert : le récit de sa fin (`recitDeScene`), ou la fiche d'un combattant ? */
export const recitPose = (): boolean => !!enCours && [...$('.combat-ecran').children].some((e) => (e.classList.contains('main') ? [...e.children] : [e]).some((x) => x.matches('.ecran-plein, .gs-recit, .gs-fiche')));
