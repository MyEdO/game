/** L’animation d’un coup, d’une incantation et d’un déplacement. */
import { type Coup } from '../../src/hote/combat';
import { poserCeQuiCache, retirerCeQuiCache } from './devantLesPions';
import { libelleDeLaSource } from '../../src/hote/desAuJournal';
import { poserLeCamp } from './campDuPion';
import { dessinDeLaCorde } from './cordeDuGrappin';
import { coucher, gisant, poseGisante, seCouche } from './pionCouche';
import { esc} from '../kit/kit';
import { calqueDEffets, densiteDeLEcran, mouvementReduit, PROJECTILES, secouer, TRAINEES, vignetteDuGeste, VISUELS, type CalqueDEffets } from '../kit/effets';
import { type Dessin, type Point } from '../kit/encre';
import { PIED_DU_PION, placeDuPion, type SolDuCombat } from './plateau';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';
import {
  type Effet,
  type DuCoup,
  type CaseDEffet,
  type VisuelDuRendu,
  type DuDeplacement,
  CRENEAU_MS,
  CONTACT_MS,
  ELAN_MS,
  RETOUR_MS,
  ARRET_MS,
  REACTION_PX,
  PIXELS_PAR_METRE,
  ECART_DES_FLOTTANTS_MS,
  GLISSE_DU_PION_MS,
  dureeDesEffets,
  dureeDuVol,
  creneauDe,
  metresDuChemin,
  dureeDeLaMarche,
} from './tempsDesEffets';
import { hauteurDeLaFigurine, teteDeLaFigurine } from './figures';
import { vitesseDuCombat } from '../../src/hote/preferences';
import { type Son } from '../kit/sons';
import {
  cleDuPlateau,
  dessines,
  pionsDu,
  plateau,
  type PlateauDuPas,
  poserALaPlace,
  poserAuPlan,
  poserLaFigurine,
  poserLeSol,
  sons,
} from './figurinesDuCombat';
import {
  $,
  amenerEnVue,
  annonceDuCoupSurUnAllie,
  differer,
  echelleDuCadre,
  enCours,
  enVue,
  garderLActifEnVue,
  piedDe,
  type PionDuPlateau,
  tenirLaVue,
} from './cadreDuCombat';
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { garanti } from '../../src/lib/garanti';
import { objetPeint } from './objetsPeints';

/** Les figurines du calque des pions `calque`, par id de pion : ses enfants `.pion` (`poserLePas`). */
const figuresDuCalque = (calque: HTMLElement): Map<string, HTMLElement> =>
  new Map([...calque.children].flatMap((el) => (el instanceof HTMLElement && el.classList.contains('pion') ? [[el.dataset.id!, el] as const] : [])));

/** Pose sur le pion `el` l'enseigne `insigne` de son combattant : son objet peint, le compte dès deux, au camp de qui la mène ; aucune à `null`. */
function poserLInsigne(el: HTMLElement, insigne: CombattantProjete['insigne']) {
  const avant = el.querySelector<HTMLElement>(':scope > .insigne');
  if (!insigne) return void avant?.remove();
  const { icone, nombre, meneur } = insigne, cle = [icone, nombre, meneur].join('·');
  if (avant?.dataset.cle === cle) return;
  avant?.remove();
  el.insertAdjacentHTML('beforeend', `<span class="insigne${meneur ? ` mene-par-${meneur}` : ''}" data-cle="${esc(cle)}">${garanti(objetPeint(icone), icone, 'objet peint de l’enseigne')}${nombre > 1 ? `<b>${nombre}</b>` : ''}</span>`);
}

/** Pose le pas `pas` dans le conteneur `conteneur` (un `.plateau`) : son plateau, redessiné si
 *  le terrain a changé (`SolDuCombat.reprendre`), puis chaque pion à sa case (`data-id`, `data-px`/`data-py` : son centre au sol), créé à sa
 *  première pose, retiré quand le pas ne le montre plus, réduit à son jeton (`jeton`) pour un corps que le plateau
 *  montre lui-même (`TerrainEnVue.parLeMonde`), sa corde tendue s'il est une ligne tenue (`dessinDeLaCorde`), avec son nom en bulle, sa jauge de Blessures et sa marque
 *  d'actif, sans jauge pour un corps qui n'a pas de Blessures (`pb` à 0 au plus), estompé derrière les autres à un étage que
 *  la coupe ne montre pas (`SolDuCombat.auPlan`) ; sans le dessin de la carte si `dessine` est faux ; rend le sol posé. */
export function poserLePas(conteneur: HTMLElement, pas: PlateauDuPas, { dessine = true } = {}): SolDuCombat {
  let plateau = dessines.get(conteneur);
  if (plateau?.terrain !== pas.terrain && !plateau?.reprendre?.(pas.terrain)) {
    plateau = poserLeSol(conteneur, pas.terrain, plateau, dessine);
    dessines.set(conteneur, plateau);
  }
  const calque = conteneur.querySelector<HTMLElement>(':scope > .pions')!;
  const pions = pionsDu(pas);
  plateau.suivre?.(pions.map((c) => c.pos!), pions.find((c) => c.id === pas.actif)?.pos ?? null);
  const figures = figuresDuCalque(calque);
  for (const [id, el] of figures) if (!pions.some((c) => c.id === id)) {
    retirerCeQuiCache(el);
    el.remove();
  }
  for (const c of pions) {
    let el = figures.get(c.id);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = c.id;
      el.className = 'pion';
      calque.append(el);
    }
    poserLeCamp(el, c);
    poserLaFigurine(el, c, pas.terrain.parLeMonde.includes(c.id));
    const [x, y, z] = c.pos!;
    const place = placeDuPion(plateau, x, y, c.empreinte, z, c.rayonM, c.avance);
    el.style.transition = '';
    poserALaPlace(el, place, z);
    poserAuPlan(plateau, el);
    const echelle = c.vue ? ECHELLE_DES_FIGURINES : place.echelle;
    el.style.setProperty('--s', String(echelle));
    if (dessine && !pas.terrain.parLeMonde.includes(c.id)) poserCeQuiCache(calque, plateau, el, c, echelle, cleDuPlateau(conteneur), c.id === pas.actif);
    const tenue = pions.find((l) => l.id === c.lanceur);
    const mains = tenue && placeDuPion(plateau, tenue.pos![0], tenue.pos![1], tenue.empreinte, tenue.pos![2], tenue.rayonM, tenue.avance);
    el.querySelector(':scope > svg.corde')?.remove();
    if (mains) el.insertAdjacentHTML('afterbegin', dessinDeLaCorde(c, [(mains.px - place.px) / place.echelle, (mains.py - place.py) / place.echelle]));
    el.classList.toggle('gisant', gisant(c));
    el.classList.toggle('inapercu', c.inapercu !== null);
    el.classList.toggle('couche', seCouche(c, pas.marques[c.id]));
    el.style.setProperty('--gisant', poseGisante(c.camp === 'groupe' ? 1 : -1));
    el.classList.toggle('sorti', c.sorti);
    el.classList.toggle('sans-blessures', c.pb[1] === 0 || (pas.terrain.parLeMonde.includes(c.id) && c.pb[0] === c.pb[1]));
    el.classList.toggle('actif', c.id === pas.actif);
    el.dataset.bulle = c.banniere ? `${c.nom} · ${c.banniere.nom}` : c.nom;
    el.style.setProperty('--haut', `${hauteurDeLaFigurine(c) + 14}px`);
    poserLInsigne(el, c.insigne);
    if (!el.querySelector('.pv-fig')) el.insertAdjacentHTML('beforeend', '<span class="pv-fig"><i></i></span>');
    el.querySelector<HTMLElement>('.pv-fig i')!.style.width = `${(100 * Math.max(0, c.pb[0])) / Math.max(1, c.pb[1])}%`;
  }
  return plateau;
}

/** Le temps d'un pas après ses effets. */
export const SUITE_DES_EFFETS_MS = 380;

/** Joue une animation de pion : efface les autres, la pose, la retire à sa fin. */
function animer(el: HTMLElement, classe: 'tire' | 'frappe' | 'esquive') {
  el.classList.remove('tire', 'frappe', 'esquive');
  void el.offsetWidth;
  el.classList.add(classe);
  el.addEventListener('animationend', () => el.classList.remove(classe), { once: true });
}

export const figureDe = (id: string) => figuresDuCalque($('.pions')).get(id) ?? null;

/** La vie d'un texte flottant. */
const VIE_DU_FLOTTANT_MS = 1500;

/** Un repère sans figure à la place d'un pion sur la case `c`, d'où monte un flottant porté par une case. */
function repere(c: CaseDEffet): HTMLElement {
  const place = placeDuPion(plateau!, c.x, c.y, 1, c.z ?? 0);
  const el = document.createElement('div');
  el.className = 'repere';
  el.style.left = `${place.gauche}px`;
  el.style.top = `${place.haut}px`;
  el.style.setProperty('--s', String(place.echelle));
  $('.pions').append(el);
  return el;
}

/** Fait monter `texte` du pion `sur`, ou de la case `sur` par un repère retiré avec lui. */
function flotter(sur: HTMLElement | CaseDEffet | null, texte: string, genre: string, couleur = '') {
  if (!sur) return;
  const el = sur instanceof HTMLElement ? sur : repere(sur);
  const f = document.createElement('span');
  f.className = `flottant ${genre}${/\d/.test(texte) ? ' chiffres' : ''}`;
  f.textContent = texte;
  if (couleur) f.style.color = couleur;
  el.append(f);
  differer(() => (el === sur ? f : el).remove(), VIE_DU_FLOTTANT_MS);
}

// ─── Les effets d'un pas ──────────────────────────────────────────────────────────────────────────────────────

/** L'échelle d'un pion sur le plateau. */
const echelleDe = (el: HTMLElement) => Number(el.style.getPropertyValue('--s')) || 1;
/** L'échelle des effets peints sur un pion d'échelle `s` : à la mesure de sa figurine. */
const aLaMesure = (s: number) => 1.8 * s;

/** La finesse des marques de l'écran de combat ouvert : l'échelle du plateau à l'écran, fois la densité de l'écran. */
export function finesseDesMarques(): number {
  return Math.min(4096 / plateau!.cadrage.largeur, echelleDuCadre() * densiteDeLEcran(window.devicePixelRatio));
}

/** La finesse du calque des effets, qui couvre tout le plateau : celle des marques, bornée aux pixels d'une image. */
export function finesseDuCalque(): number {
  const { largeur, hauteur } = plateau!.cadrage;
  return Math.min(finesseDesMarques(), densiteDeLEcran(Infinity, largeur * hauteur));
}

/** Le calque des effets de l'écran de combat ouvert, posé sur le plateau à la finesse de son échelle à l'écran. */
function calque(): CalqueDEffets {
  const r = enCours!;
  if (r.calque?.toile.isConnected) return r.calque;
  r.calque = calqueDEffets($('.plateau'), plateau!.cadrage, finesseDuCalque());
  r.calque.vitesse = vitesseDuCombat();
  return r.calque;
}

/** Pose `dessin` sur le calque dans `ms` millisecondes de l'écran de combat (à la vitesse 1). */
const peindre = (dessin: Dessin, ms: number) => plusTard(ms, () => calque().poser(dessin));

/** Joue `faire` dans `ms` millisecondes de l'écran de combat (à la vitesse 1) ; « Passer » et la fermeture l'annulent. */
function plusTard(ms: number, faire: () => void) {
  differer(faire, ms / vitesseDuCombat());
}

/** Arrête sur image, `ms` millisecondes de l'écran de combat, le calque et les animations des pions du plateau. */
function arreterSurImage(ms: number) {
  const r = enCours!;
  calque().figer(ms / vitesseDuCombat());
  const prises = $('.plateau').getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
  prises.forEach((a) => a.pause());
  r.figees.push(...prises);
  plusTard(ms, relancer);
}

/** Relance les animations des pions arrêtées sur image. */
export function relancer() {
  const r = enCours!;
  for (const a of r.figees) if (a.playState === 'paused') a.play();
  r.figees = [];
}

/** Le sens du coup de la figure `de` sur la figure `vers` (unitaire, nul sans attaquant en vue), que la cible reçoit
 *  pour réagir à l'opposé de l'attaquant, de `reactionPx` pixels. */
function orienterLeCoup(de: HTMLElement | null, vers: HTMLElement, reactionPx: number): Point {
  const [[x0, y0], [x1, y1]] = [de ? piedDe(de) : piedDe(vers), piedDe(vers)];
  const n = Math.hypot(x1 - x0, y1 - y0) || 1;
  const sens: Point = [(x1 - x0) / n, (y1 - y0) / n];
  vers.style.setProperty('--ux', String(sens[0]));
  vers.style.setProperty('--uy', String(sens[1]));
  vers.style.setProperty('--reaction', `${reactionPx}px`);
  return sens;
}

/** La fente du pion `el` dans le sens `[ux, uy]` : l'élan à rebours, la détente jusqu'au plus fort de la pose au
 *  contact, le retour en garde ; aucune sous mouvement réduit. */
function fendre(el: HTMLElement, [ux, uy]: Point) {
  if (mouvementReduit()) return;
  const duree = CONTACT_MS + RETOUR_MS;
  const pose = (d: number, s: number) => `translate(${ux * d}px, ${uy * d}px) scale(${s})`;
  el.querySelector('.figurine')!.animate([
    { offset: 0, transform: 'none', easing: 'ease-out' },
    { offset: ELAN_MS / duree, transform: pose(-8, 0.97), easing: 'cubic-bezier(.6, 0, .9, .5)' },
    { offset: CONTACT_MS / duree, transform: pose(26, 1.06), easing: 'ease-out' },
    { offset: 1, transform: 'none' },
  ], { duration: duree / vitesseDuCombat() });
}

/** Joue le son `son` (aucun : rien) dans `ms` millisecondes de l'écran de combat (à la vitesse 1). */
const sonner = (son: Son | null | undefined, ms: number) => {
  if (son) plusTard(ms, () => sons.jouer(son));
};

/** Le visuel `nom` du rendu, peint au pied `p`, teint de `couleur`, à l'échelle `k`, dans `ms`. */
const visuel = (nom: VisuelDuRendu, [x, y]: Point, couleur: string, k: number, ms: number, graine: number) =>
  peindre(VISUELS[nom](x, y, { couleur, echelle: k, graine }), ms);

/** Les flottants d'un effet sur la figure ou la case `sur`, l'un après l'autre, dans `ms`. */
function flottants(sur: HTMLElement | CaseDEffet | null, fs: Extract<Effet, { flottants: unknown }>['flottants'], ms: number) {
  fs.forEach((f, i) => plusTard(ms + i * ECART_DES_FLOTTANTS_MS, () => flotter(sur, f.texte, `${f.genre}${f.critique ? ' critique' : ''}`, f.couleur)));
}

/** Un coup : le départ et la fente ou le tir de l'attaquant, le vol, puis l'arrivée sur la cible (son visuel), la cible
 *  frappée ou qui se dérobe à l'opposé de l'attaquant, ses flottants ; une touche arrête le plateau sur image, un
 *  Critique plus longtemps, et l'ébranle. */
function jouerLeCoup(e: DuCoup, t0: number, graine: number) {
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de);
  const k = aLaMesure(echelleDe(vers));
  const cible = piedDe(vers);
  const vol = e.trajet && de ? dureeDuVol(e.trajet) : CONTACT_MS;
  const sens = orienterLeCoup(de, vers, REACTION_PX[e.issue]);
  if (de) {
    const pied = piedDe(de);
    if (e.depart?.visuel) visuel(e.depart.visuel, pied, e.couleur, k, t0, graine);
    sonner(e.depart?.son, t0);
    if (e.trajet) {
      peindre(PROJECTILES[e.trajet.projectile](pied, cible, { couleur: e.couleur, echelle: k, graine, dureeMs: vol, cloche: e.trajet.hauteurM * PIXELS_PAR_METRE }), t0);
    }
    plusTard(t0, () => (e.trajet ? animer(de, 'tire') : fendre(de, sens)));
  }
  const impact = t0 + vol;
  plusTard(t0, () => vers.classList.add('cible'));
  plusTard(impact + 500, () => vers.classList.remove('cible'));
  const touche = e.issue === 'touche' || e.issue === 'critique';
  if (e.arrivee?.visuel) visuel(e.arrivee.visuel, cible, e.couleur, k, impact, graine + 1);
  sonner(e.arrivee?.son, impact);
  plusTard(impact, () => {
    animer(vers, touche ? 'frappe' : 'esquive');
    if (touche) arreterSurImage(ARRET_MS[e.issue]);
    if (e.issue === 'critique') secouer($('.plateau-cadre'), 7);
  });
  flottants(vers, e.flottants, impact);
}

/** Une incantation : la canalisation du lanceur, puis, réussie, son arrivée sur la cible ; ses flottants. */
function jouerLIncantation(e: Extract<Effet, { quoi: 'incantation' }>, t0: number, graine: number) {
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de);
  const k = aLaMesure(echelleDe(vers));
  if (de && e.depart?.visuel) visuel(e.depart.visuel, piedDe(de), e.couleur, k, t0, graine);
  if (de) {
    sonner(e.depart?.son, t0);
    plusTard(t0, () => animer(de, 'tire'));
  }
  const arrivee = t0 + CRENEAU_MS / 2;
  if (e.arrivee?.visuel) visuel(e.arrivee.visuel, piedDe(vers), e.couleur, k, arrivee, graine + 1);
  sonner(e.arrivee?.son, arrivee);
  flottants(vers, e.flottants, arrivee);
}

/** Un geste : sa vignette au-dessus de son auteur, au nom de l'entité qui le cause, et le visuel de son rendu sur lui. */
function jouerLeGeste(e: Extract<Effet, { quoi: 'geste' }>, t0: number, graine: number) {
  const de = figureDe(e.de);
  if (!de) return;
  const k = aLaMesure(echelleDe(de));
  const [x, pied] = piedDe(de);
  peindre(vignetteDuGeste(x, pied, libelleDeLaSource({ entite: e.entite }), { couleur: e.couleur, echelle: k / aLaMesure(1), graine }), t0);
  if (e.rendu?.visuel) visuel(e.rendu.visuel, [x, pied], e.couleur, k, t0, graine + 1);
  sonner(e.rendu?.son, t0);
}

/** Une zone : le départ de son auteur, le vol jusqu'à son centre, puis sa nappe sur chacune de ses `cases`. */
function jouerLaZone(e: Extract<Effet, { quoi: 'zone' }>, t0: number, graine: number) {
  const de = e.de === null ? null : figureDe(e.de);
  const k = aLaMesure(de ? echelleDe(de) : ECHELLE_DES_FIGURINES);
  const centre = plateau!.centre(e.centre.x, e.centre.y, 1, e.centre.z ?? 0);
  let arrivee = t0;
  if (de) {
    const pied = piedDe(de);
    if (e.depart?.visuel) visuel(e.depart.visuel, pied, e.couleur, k, t0, graine);
    sonner(e.depart?.son, t0);
    plusTard(t0, () => animer(de, 'tire'));
    if (e.trajet) {
      const vol = dureeDuVol(e.trajet);
      peindre(PROJECTILES[e.trajet.projectile](pied, centre, { couleur: e.couleur, echelle: k, graine, dureeMs: vol, cloche: e.trajet.hauteurM * PIXELS_PAR_METRE }), t0);
      arrivee += vol;
    }
  }
  const nappe = e.nappe?.visuel;
  if (nappe) e.cases.forEach((c, i) => visuel(nappe, plateau!.centre(c.x, c.y, 1, c.z ?? 0), e.couleur, k * 0.8, arrivee + (i % 5) * 40, graine + 2 + i));
  sonner(e.nappe?.son, arrivee);
}

/** La traînée d'un déplacement : son son à son départ, et son visuel peint le long des cases de son chemin, de pied en
 *  pied, pendant `dureeMs`, le temps que son pion les parcourt ; aucun sans pion posé. */
function jouerLaTrainee(e: DuDeplacement, t0: number, graine: number, dureeMs: number) {
  sonner(e.trainee?.son, t0);
  const qui = figureDe(e.qui);
  const nom = e.trainee?.visuel;
  if (!qui || !nom) return;
  const chemin = e.cases.map((c): Point => plateau!.centre(c.x, c.y, 1, c.z ?? 0));
  peindre(TRAINEES[nom](chemin, { couleur: e.trainee!.couleur, echelle: aLaMesure(echelleDe(qui)), graine, dureeMs }), t0);
}

/** Mène le pion d'un déplacement point par point le long de son chemin, à partir de `t0`, posé d'emblée à son départ s'il
 *  est le premier du pas (`depuisLeDepart`) ; l'étage montré est celui que l'actif gagne, et le
 *  champ le suit. Sans effet sous `prefers-reduced-motion`. */
function suivreLeChemin(e: DuDeplacement, t0: number, depuisLeDepart: boolean) {
  const el = figureDe(e.qui);
  if (!el || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const sol = plateau!;
  const aller = ({ x, y, z = 0 }: CaseDEffet, ms: number) => {
    el.style.transition = ms ? `left ${ms}ms linear, top ${ms}ms linear` : 'none';
    poserALaPlace(el, placeDuPion(sol, x, y, 1, z), z);
    if (el.classList.contains('actif') && Number.isInteger(z)) sol.suivre?.([], [x, y, z]);
    for (const pion of figuresDuCalque($('.pions')).values()) poserAuPlan(sol, pion);
    if (ms && el.classList.contains('actif')) garderLActifEnVue(true);
  };
  if (depuisLeDepart) {
    aller(e.cases[0], 0);
    void el.offsetWidth;
  }
  const duree = dureeDeLaMarche(e), metres = metresDuChemin(e) || 1;
  let parcourus = 0;
  for (const c of e.cases.slice(1)) {
    const ms = duree * c.metres / metres;
    plusTard(t0 + duree * parcourus / metres, () => aller(c, ms / vitesseDuCombat()));
    parcourus += c.metres;
  }
}

/** Où porte l'effet `e` et d'où il part, `null` pour celui qui ne porte sur personne. */
export function impactDe(e: Effet): Point[] | null {
  if (e.quoi !== 'coup' && e.quoi !== 'incantation' && e.quoi !== 'zone') return null;
  const pied = (id: string | null): Point[] => {
    const figure = id === null ? null : figureDe(id);
    return figure ? [piedDe(figure)] : [];
  };
  const sur = e.quoi === 'zone' ? [plateau!.centre(e.centre.x, e.centre.y, 1, e.centre.z ?? 0)] : pied(e.vers);
  return sur.length ? [...sur, ...pied(e.de)] : null;
}

/** Amène l'impact `impact` (`impactDe`) en vue s'il n'y est pas, tant que la vue est tenue. */
function montrerLImpact(impact: readonly Point[]) {
  if (enCours!.impact && !enVue(impact[0])) amenerEnVue(impact, true);
}

/** Joue les effets d'un pas, chacun dans son créneau, à la suite. */
export function jouerLesEffets(effets: readonly Effet[]) {
  let t = 0;
  const libre = !!plateau!.terrain.libre;
  const partis = new Set<string>();
  if (effets.some((e) => impactDe(e))) tenirLaVue(dureeDesEffets(effets, libre) + SUITE_DES_EFFETS_MS);
  effets.forEach((e, i) => {
    const graine = (enCours!.i + 1) * 101 + i * 7;
    const impact = impactDe(e);
    if (impact) plusTard(t, () => montrerLImpact(impact));
    if (e.quoi === 'coup') jouerLeCoup(e, t, graine);
    else if (e.quoi === 'incantation') jouerLIncantation(e, t, graine);
    else if (e.quoi === 'zone') jouerLaZone(e, t, graine);
    else if (e.quoi === 'deplacement') {
      if (libre) suivreLeChemin(e, t, !partis.has(e.qui));
      partis.add(e.qui);
      jouerLaTrainee(e, t, graine, libre ? dureeDeLaMarche(e) : GLISSE_DU_PION_MS * vitesseDuCombat());
    }
    else if (e.quoi === 'geste') jouerLeGeste(e, t, graine);
    else if (e.quoi === 'flottant') flottants(e.sur === null ? e.case : figureDe(e.sur), [e.flottant], t);
    else for (let n = 0; n < e.fois; n++) sonner(e.son, t + n * e.ecartS * 1000);
    t += creneauDe(e, libre);
  });
}

/** Annonce les coups d'arme portés sur une figure de leur propre camp : le fait sur l'attaquant, la cause en ruban. */
export function annoncerLesCoupsSurUnAllie(coups: readonly Coup[]) {
  for (const c of coups) {
    const de = figureDe(c.de);
    if (!de || !figureDe(c.vers)) continue;
    const annonce = annonceDuCoupSurUnAllie(c);
    if (!annonce) continue;
    if (annonce.flash) flotter(de, annonce.flash, 'sur-allie');
    $('.annonce-du-coup').innerHTML = enCours!.habit?.coupSurUnAllie(annonce.ruban) ?? `<p class="gs-commandes gs-dit">${esc(annonce.ruban)}</p>`;
  }
}

/** Le pied et la tête de la figure d'un pion dans sa boîte, couchés avec elle (`coucher`) : là où se posent les marques
 *  de ses États. */
export function piedEtTete(q: PionDuPlateau): { pied: Point; tete: Point } {
  const sens = q.camp === 'groupe' ? 1 : -1;
  const [pied, tete] = ([[0, 0], teteDeLaFigurine(q, q.camp)] as Point[]).map((pt) => (q.couche ? coucher(pt, sens) : pt));
  return { pied: [PIED_DU_PION[0] + pied[0], PIED_DU_PION[1] + pied[1]], tete: [PIED_DU_PION[0] + tete[0], PIED_DU_PION[1] + tete[1]] };
}
