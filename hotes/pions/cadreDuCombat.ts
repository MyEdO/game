/** Le cadre du plateau de combat : son zoom, sa vue et son champ. */
import { releveDuCombat, type Coup, type Pas } from '../../src/hote/combat';
import { type PanneauDeLHote } from '../../src/hote/elements';
import { type CoupJoue } from '../../src/hote/jouerLeJeu';
import { temoinDeLaRencontre, type RencontreClose } from '../../src/hote/rencontre';
import { type PageDeLaFiche } from './mainDuJoueur';
import { redigerLEntree } from '../../src/hote/journal';
import { gisant, seCouche } from './pionCouche';
import { type SolDuTourEnVue } from '../../src/hote/projection';
import { type CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { zoomDuChamp } from '../kit/gestes';
import { mouvementReduit, type CalqueDEffets } from '../kit/effets';
import { type Point } from '../kit/encre';
import { ouvertureDuPlateau, PLUS_PRES, TETE, type SolDuCombat, placeDuPion } from './plateau';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';
import { vitesseDuCombat } from '../../src/hote/preferences';
import { ouvrirLaPauseDeScene } from './pauseDeScene';
import { type CombatDuProjet, pionsDu, plateau, type SourceFigee, type SourceVivante } from './figurinesDuCombat';
import type { HabitDuCombat } from './habitDuCombat';

/** Un coup joué dans la partie, mené reprise par reprise de l'horloge. */
export type CoupEnTrain = Generator<void, CoupJoue>;

/** La source vivante ouverte : la partie, le coup qui s'y joue encore (`enTrain`, mené par `menerLaPartie`), le relevé de son combat, le témoin de sa rencontre et la rencontre close qu'il a
 *  rendue (`null` avant), le panneau tenu et le refus du dernier geste ; les clés des valeurs que la fenêtre retient avant de
 *  les jouer (`clesARetenir`) et celle que le joueur a retenue ; celui des siens qu'il tient au déploiement (`tenu`) ; ce que la barre de l'actif `actif` tient ouvert (`barre`) :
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
  barre: { actif: string | null; onglet: string | null; liste: string | null; garnie: string | null };
  /** Où la fiche ouverte (`panneau`) se lit. */
  page: PageDeLaFiche;
}

/** Ce que l'écran de combat a posé du pas `pas` : ses longueurs de lignes du journal, de coups et d'effets (`poserDeLaFile`). */
export interface Vus { pas: Pas | null; journal: number; coups: number; effets: number }

/** L'écran de combat ouvert : ses défauts surchargés, sa file de pas et sa source, figée ou vivante, le rang du pas posé et ce
 *  qui en est posé, le journal ouvert en entier (`journalOuvert`), la pause (`pause`, `null` sans elle), le minuteur du pas suivant, celui qui rend la vue tenue sur un impact (`tenirLaVue`, 0 sans), tous ses minuteurs en vol (`differer`), que
 *  `arreterLesEffets` annule ensemble, l'avis posé tant que le sol se dresse (`attente`, `dresserLeSol`), le calque qui peint les effets sur le plateau, les animations des pions arrêtées
 *  sur image, l'arrêt du son en boucle de chaque marque qui dure, par sa clé (`bouclerLesMarques`) ; au sol d'un combat sans
 *  cases, ses dessins en train (`dessinerParACoups`), ce que l'actif du joueur peut en faire (`porterLeTour`) et le point visé
 *  (`viserLeSol`) ; si le joueur `regarde` ailleurs que son actif, la vue menée par lui ; où finit le défilement qui l'a amenée (`amenerEnVue`), `null` quand le joueur ou le zoom l'a reprise ; l'instant où la main a été posée (ms). */
export let enCours: (Required<Pick<CombatDuProjet, 'gloser' | 'stockage'>> & {
  scene: HTMLElement; habit: HabitDuCombat | undefined; pas: Pas[]; fige: SourceFigee | null; vivant: Vivant | null; i: number; vus: Vus; journalOuvert: boolean; pause: ReturnType<typeof ouvrirLaPauseDeScene> | null; minuteur: number; impact: number;
  minuteurs: Set<number>; attente: HTMLElement | null; calque: CalqueDEffets | null; figees: Animation[]; boucles: Map<string, () => void>;
  travaux: Map<string, Iterator<void, void>>; tour: SolDuTourEnVue | null; vise: { x: number; y: number } | null; regarde: boolean; amenee: { left: number; top: number } | null; mainPosee: number;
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

/** Un pion du plateau : un combattant projeté posé sur une case (`CombattantProjete`), gisant s'il est hors de combat
 *  (`gisant`). */
export interface PionDuPlateau extends Pick<CombattantProjete, 'portee' | 'forme' | 'vue'> {
  id: string;
  label: string;
  camp: CombattantProjete['camp'];
  sien?: NonNullable<CombattantProjete['banniere']>['camp'];
  pv: number;
  max: number;
  x: number;
  y: number;
  z: number;
  hors: boolean;
  /** Sa figure est couchée (`seCouche`). */
  couche: boolean;
}

/** Les pions du plateau d'un pas, du camp des héros ou de leurs adversaires. */
export function pionsDuPlateau(p: Pas): PionDuPlateau[] {
  return pionsDu(p).map((c) => ({
    id: c.id, label: c.nom, camp: c.camp, sien: c.banniere?.camp, pv: Math.max(0, c.pb[0]), max: c.pb[1],
    x: c.pos![0], y: c.pos![1], z: c.pos![2], hors: gisant(c), couche: seCouche(c, p.marques[c.id]), portee: c.portee, forme: c.forme, vue: c.vue,
  }));
}

/** Ce que l'écran de combat annonce d'un coup d'arme porté sur une figure de son propre camp (`Coup.allie`), `null` pour tout autre
 *  coup : le fait (`flash`, s'il touche), et pour ruban la ligne rédigée de ce coup, seule à en dire la cause (tir
 *  dévié…). */
export function annonceDuCoupSurUnAllie(c: Coup): { flash: string | null; ruban: string } | null {
  const ruban = c.coup && redigerLEntree(c.coup);
  if (!c.allie || c.genre === 'spell' || c.de === c.vers || !ruban) return null;
  return { flash: c.touche ? 'Touche un allié !' : null, ruban };
}

/** L'échelle du plateau de l'écran de combat (`cadrerLePlateau`). */
export function mettreALEchelle() {
  const cadrePlateau = scene?.querySelector<HTMLElement>('.plateau-cadre');
  if (cadrePlateau && plateau && zoom) {
    poserLeChampSousLOrdre();
    cadrerLePlateau(cadrePlateau, plateau, zoom);
    garderLActifEnVue();
  }
}

/** L'ordre des tours d'un combat en panneaux (`habit`), le seul qui prenne de la place au champ. */
const rectDeLOrdre = () => (enCours?.habit ? scene?.querySelector<HTMLElement>('#ordre')?.getBoundingClientRect() : undefined);

/** Pose le haut du champ sous l'ordre des tours (`rectDeLOrdre`) quand il tient la largeur de l'écran, en haut de l'écran sous le récit de la
 *  fin (`recitPose`), sans bouger ce que le champ montre. */
export function poserLeChampSousLOrdre() {
  const champ = $('.champ-de-bataille');
  const cadre = champ.parentElement!.getBoundingClientRect();
  const ordre = rectDeLOrdre(), chrome = scene?.querySelector<HTMLElement>('.chrome-du-combat')?.getBoundingClientRect();
  const haut = ordre && chrome && !recitPose() && ordre.width > cadre.width / 2 ? Math.max(0, Math.round(Math.min(ordre.bottom, chrome.bottom) - cadre.top)) : 0;
  const avant = champ.offsetTop;
  if (haut === avant) return;
  champ.style.top = `${haut}px`;
  champ.scrollTop += haut - avant;
}

/** La droite du champ `champ` que couvre la fenêtre d'un jet posée au bord de l'écran. */
function droiteCouverte(champ: HTMLElement): number {
  const cadre = champ.getBoundingClientRect(), panneau = scene?.querySelector<HTMLElement>('.main .gs-fenetre > .gs-panneau')?.getBoundingClientRect();
  return panneau && panneau.width && panneau.left > cadre.left + cadre.width / 2 ? Math.max(0, cadre.right - panneau.left) : 0;
}

/** Le bas du champ `champ` que la main laisse voir, depuis son haut : au-dessus d'elle quand elle est au pied de l'écran,
 *  sinon de sa barre ou de sa fenêtre, tout entier quand celle-ci en tient la droite (`droiteCouverte`). */
function basDegage(champ: HTMLElement): number {
  if (droiteCouverte(champ)) return champ.clientHeight;
  const cadre = champ.getBoundingClientRect();
  const rect = (s: string) => scene?.querySelector<HTMLElement>(s)?.getBoundingClientRect();
  const main = rect(':is(.main, .attente-du-tour):has([data-piece="socle"], #jet)'), barre = rect(':is(.main, .attente-du-tour) :is([data-piece="socle"], #jet, .gs-fenetre > .gs-panneau)');
  return champ.clientHeight - (main && main.top > cadre.top ? cadre.bottom - main.top : barre?.height ?? 0);
}

/** La gauche du champ `champ` que l'ordre des tours couvre, quand il en tient la colonne. */
function gaucheCouverte(champ: HTMLElement): number {
  const cadre = champ.getBoundingClientRect(), ordre = rectDeLOrdre();
  return ordre && ordre.width && ordre.width < Math.min(ordre.height, cadre.width / 2) ? Math.max(0, ordre.right - cadre.left) : 0;
}

/** Amène les pieds `pieds` (`piedDe`) au milieu de ce que la main laisse voir du champ : l'ensemble s'il y tient, sinon le
 *  premier. */
export function amenerEnVue(pieds: readonly Point[], anime: boolean) {
  const champ = $('.champ-de-bataille'), cadre = $('.plateau-cadre');
  if (!champ.clientWidth) return;
  const k = echelleDuCadre(), bas = basDegage(champ), couverte = gaucheCouverte(champ), largeur = champ.clientWidth - couverte - droiteCouverte(champ), { x, y } = plateau!.cadrage;
  const { emprise: e } = ouvertureDuPlateau(pieds, { largeur, hauteur: bas });
  if (pieds.length > 1 && (e.largeur * k > largeur || e.hauteur * k > bas)) return amenerEnVue([pieds[0]], anime);
  const amenee = {
    left: cadre.offsetLeft + (e.x + e.largeur / 2 - x) * k - couverte - largeur / 2,
    top: cadre.offsetTop + (e.y + e.hauteur / 2 - y) * k - bas / 2,
  };
  enCours!.amenee = amenee;
  champ.scrollTo({ ...amenee, behavior: anime && !mouvementReduit() ? 'smooth' : 'auto' });
}

/** Le milieu de la figurine de pied `pied` est-il dans ce que la main laisse voir du champ, là où il s'arrête de défiler (`amenee`) ? */
export function enVue([px, py]: Point): boolean {
  const champ = $('.champ-de-bataille'), cadre = $('.plateau-cadre'), k = echelleDuCadre(), { x, y } = plateau!.cadrage;
  const { left, top } = enCours!.amenee ?? { left: champ.scrollLeft, top: champ.scrollTop };
  const gauche = cadre.offsetLeft + (px - x) * k - left, haut = cadre.offsetTop + (py - TETE / 2 - y) * k - top;
  return gauche >= gaucheCouverte(champ) && gauche <= champ.clientWidth - droiteCouverte(champ) && haut >= 0 && haut <= basDegage(champ);
}

const pionActif = () => scene?.querySelector<HTMLElement>('.pion.actif') ?? null;

export function garderLActifEnVue(anime = false) {
  const actif = pionActif();
  if (actif && plateau) amenerEnVue([piedDe(actif)], anime);
}

/** Un geste de l'actif attend-il sa cible, ou l'endroit où il se joue (ce que `desarmerLeMode` désarme) ? */
export const gesteArme = (v: Vivant): boolean => {
  const { battle, localIntent } = v.partie.partie.etat();
  return localIntent !== null || !!battle?.action;
};

/** Garde en vue ce que la barre demande : l'actif, ou les cibles du geste armé (`gesteArme`), la plus
 *  proche de lui en premier, amenés quand le champ n'en montre aucun, l'actif tant que le joueur ne regarde pas ailleurs. La fenêtre
 *  d'un jet montre ses `jeteurs` et l'actif ; toute autre fenêtre, ou un impact, laisse la vue où elle est. */
export function suivreLaMain(anime = false, jeteurs: readonly string[] = []) {
  if (enCours!.impact) return;
  if (!scene!.querySelector('.main [data-piece="socle"]')) {
    const duel = [...$('.pions').querySelectorAll<HTMLElement>('.pion')].filter((e) => jeteurs.includes(e.dataset.id ?? '')).concat(pionActif() ?? []).map(piedDe);
    return jeteurs.length && $('.main').querySelector('.gs-fenetre') && !duel.every(enVue) ? amenerEnVue(duel, anime) : undefined;
  }
  const cibles = gesteArme(enCours!.vivant!) ? [...$('.pions').querySelectorAll<HTMLElement>('.pion.ciblable')].map(piedDe) : [];
  const actif = pionActif();
  if (!cibles.length) return enCours!.regarde || (actif && enVue(piedDe(actif))) ? undefined : garderLActifEnVue(anime);
  if (cibles.some(enVue)) return;
  const [ax, ay] = actif ? piedDe(actif) : cibles[0];
  const loin = ([x, y]: Point) => Math.hypot(x - ax, y - ay);
  amenerEnVue(cibles.sort((a, b) => loin(a) - loin(b)), true);
}

/** Rend la vue tenue sur un impact, là où elle est. */
export function lacherLaVue() {
  const r = enCours!;
  clearTimeout(r.impact);
  r.minuteurs.delete(r.impact);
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

/** Cadre le plateau `plateau` dans son cadre `cadrePlateau` au zoom `zoom` de son champ : à l'échelle de son ouverture
 *  dans le champ (`ouvertureDuPlateau`), fois le cran du joueur, et le champ défile jusqu'au milieu de l'emprise des
 *  pions, dans la part que la main (`basDegage`) et l'ordre (`gaucheCouverte`) laissent voir ; quand elle n'y tient pas, jusqu'au milieu de celle du groupe. */
export function cadrerLePlateau(cadrePlateau: HTMLElement, { cadrage: { x, y }, recul }: SolDuCombat, zoom: ReturnType<typeof zoomDuChamp>) {
  const champ = cadrePlateau.parentElement!, gauche = gaucheCouverte(champ);
  const entier = { largeur: champ.clientWidth - gauche, hauteur: champ.clientHeight }, vu = { ...entier, hauteur: basDegage(champ) }, bornes = { loin: recul.ouverture / ECHELLE_DES_FIGURINES, pres: PLUS_PRES };
  const pieds = (pions: string) => [...cadrePlateau.querySelectorAll<HTMLElement>(`.pions > ${pions}`)].map(piedDe);
  const tous = ouvertureDuPlateau(pieds('.pion'), entier, bornes), groupe = pieds('.pion.camp-groupe');
  const k = zoom.cadrer(tous.k);
  const tient = tous.emprise.largeur * k <= vu.largeur && tous.emprise.hauteur * k <= vu.hauteur;
  const { emprise } = tient || !groupe.length ? tous : ouvertureDuPlateau(groupe, vu, bornes);
  champ.scrollLeft = cadrePlateau.offsetLeft + (emprise.x + emprise.largeur / 2 - x) * k - gauche - vu.largeur / 2;
  champ.scrollTop = cadrePlateau.offsetTop + (emprise.y + emprise.hauteur / 2 - y) * k - vu.hauteur / 2;
}

/** L'échelle du plateau à l'écran. */
export const echelleDuCadre = () => Number($('.plateau-cadre').style.getPropertyValue('--k')) || 1;

/** Laisse la vue au joueur jusqu'à ce que l'actif change ou bouge. */
export function menerLaVue() {
  lacherLaVue();
  enCours!.regarde = true;
  enCours!.amenee = null;
}

/** Ce qu'une flèche vers un but laisse libre : aux bords du champ, et sous l'ordre du tour. */
const BORDS_DES_FLECHES = { bord: 40, haut: 112 };

/** Au bord du champ, une flèche vers chaque but au sol (`TerrainEnVue.buts`) dont le champ ne montre aucune case ; la toucher y mène la vue. MyEdO/game#5215 */
export function flecherLesButs() {
  const couche = $('.fleches-des-buts'), sol = plateau!;
  if (!sol.terrain.buts.length) return couche.replaceChildren();
  const champ = $('.champ-de-bataille');
  const { x, y } = sol.cadrage, cadre = $('.plateau-cadre'), k = echelleDuCadre();
  const [gauche, droite] = [gaucheCouverte(champ) + BORDS_DES_FLECHES.bord, champ.clientWidth - droiteCouverte(champ) - BORDS_DES_FLECHES.bord];
  const [haut, bas] = [BORDS_DES_FLECHES.haut, basDegage(champ) - BORDS_DES_FLECHES.bord];
  couche.replaceChildren(...sol.terrain.buts.flatMap(({ cases, camp, banniere, nom }) => {
    const pieds = cases.map(([cx, cy, cz]): Point => { const { px, py } = placeDuPion(sol, cx, cy, 1, cz); return [px, py]; });
    const vus = pieds.map(([px, py]): Point => [cadre.offsetLeft + (px - x) * k - champ.scrollLeft, cadre.offsetTop + (py - y) * k - champ.scrollTop]);
    if (!vus.length || droite <= gauche || vus.some(([vx, vy]) => vx >= 0 && vx <= champ.clientWidth && vy >= 0 && vy <= basDegage(champ))) return [];
    const [vx, vy] = [0, 1].map((axe) => vus.reduce((somme, v) => somme + v[axe], 0) / vus.length);
    const [ax, ay] = [Math.min(droite, Math.max(gauche, vx)), Math.min(bas, Math.max(haut, vy))];
    const fleche = Object.assign(document.createElement('button'), { type: 'button', className: `fleche-du-but${banniere ? ` du-${banniere.camp}` : ''}`, innerHTML: '<i></i>' });
    fleche.dataset.camp = camp ?? 'aucun';
    fleche.dataset.bulle = nom ?? 'But de la bataille';
    fleche.setAttribute('aria-label', `Voir : ${nom ?? 'but de la bataille'}`);
    fleche.style.transform = `translate(${ax}px, ${champ.offsetTop + ay}px) translate(-50%, -50%)`;
    fleche.style.setProperty('--vers', `${Math.atan2(vy - ay, vx - ax)}rad`);
    fleche.onclick = () => { menerLaVue(); amenerEnVue([pieds[Math.floor(pieds.length / 2)]], true); };
    return [fleche];
  }));
}

/** Dit au sol ce que le champ en montre (`SolDuCombat.montrer`), et au joueur où sont les buts qu'il ne voit pas. */
export function montrerLeChamp() {
  flecherLesButs();
  const [champ, cadre, k] = [$('.champ-de-bataille'), $('.plateau-cadre'), echelleDuCadre()];
  const { x, y } = plateau!.cadrage;
  plateau!.montrer?.({ x: x + (champ.scrollLeft - cadre.offsetLeft) / k, y: y + (champ.scrollTop - cadre.offsetTop) / k, largeur: champ.clientWidth / k, hauteur: champ.clientHeight / k });
}

/** Pose un minuteur tenu par l'écran de combat ouvert : `f` jouée dans `ms` millisecondes, sauf si `arreterLesEffets` passe
 *  avant. */
export function differer(f: () => void, ms: number): number {
  const enVol = enCours!.minuteurs;
  const id = window.setTimeout(() => {
    enVol.delete(id);
    f();
  }, ms);
  enVol.add(id);
  return id;
}
/** Le pied d'un pion sur le plateau. */
export const piedDe = (el: HTMLElement): Point => [Number(el.dataset.px), Number(el.dataset.py)];

/** Une page tient-elle l'écran de combat ouvert : le récit de sa fin (`recitDeScene`), ou la fiche d'un combattant ? */
export const recitPose = (): boolean => !!enCours && [...$('.combat-ecran').children].some((e) => (e.classList.contains('main') ? [...e.children] : [e]).some((x) => x.matches('.ecran-plein, .gs-recit, .gs-fiche')));
