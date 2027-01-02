/** L’animation d’un coup, d’une incantation et d’un déplacement. */
import { hash32 } from '../../src/lib/hash';
import { type Coup } from '../../src/hote/combat';
import { oterLesMasques, poserCeQuiCache, retirerCeQuiCache } from './devantLesPions';
import { poserLeCamp } from './campDuPion';
import { dessinDeLaCorde } from './cordeDuGrappin';
import { seCouche } from './pionCouche';
import { esc} from '../kit/kit';
import {
  calqueDEffets,
  densiteDeLEcran,
  PROJECTILES,
  secouer,
  TRAINEES,
  vignetteDuGeste,
  VISUELS,
  type CalqueDEffets,
} from '../kit/effets';
import { CORPS, type Dessin, type Point, passageDuCri } from '../kit/encre';
import { placeDuPion, placesDesPions, type SolDuCombat, JAUGE_AU_DESSUS, cleDuPlateau } from './plateau';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';
import {
  type Effet,
  type DuCoup,
  type CaseDEffet,
  type VisuelDuRendu,
  type DuDeplacement,
  CRENEAU_MS,
  CONTACT_MS,
  ARRET_MS,
  ECART_DES_FLOTTANTS_MS,
  GLISSE_DU_PION_MS,
  dureeDuVol,
  metresDuChemin,
  dureeDeLaMarche,
  type Joues,
  fileDesEffets,
  type Trajet,
  avantDeFrapper,
  ECLAIR_MS,
  DEJA_A_TERRE_MS,
  sansElan,
  volDe,
  prepareDe,
  arriveeDuSort,
  type DuGeste,
  LE_CRI_PART_MS,
  type ReponseAuCri,
  rugitSurEux,
  LE_CHAMP_SE_POSE_MS,
  deLuiMeme,
  elanDe,
  finDuChemin,
  viseDeLaMarche,
  SUITE_DES_EFFETS_MS,
  dUnSeulJet,
  prisEnsemble,
  approcheDe,
  zoneDuCoup,
  zoneDeLIncantation,
  reponseAuCri,
  ensemble,
  peurDuCri,
  court,
  LE_CRI_ARRIVE_MS,
  ailleurs,
  dUnEclatALAutre,
  VOL_AU_LOIN_MS,
} from './tempsDesEffets';
import { hauteurDeLaFigurine } from './figures';
import { vitesseDuCombat } from '../../src/hote/preferences';
import { type Son } from '../kit/sons';
import {
  dessines,
  plateau,
  type PlateauDuPas,
  poserLaFigurine,
  poserLeSol,
  sons,
} from './figurinesDuCombat';
import {
  $,
  amenerEnVue,
  differer,
  echelleDuCadre,
  enCours,
  enVue,
  tenirLaVue,
  fenetreDuChamp,
  AU_BORD,
  MARGE_D_UNE_ACTION,
  duDepart,
  tousEnVue,
  MARGE_D_UN_GROUPE,
  MARGE_D_UN_TOUR,
  defilementVers,
  unEnVue,
  cadreDe,
  figureDe,
  impactAuPlateau,
  tues,
} from './cadreDuCombat';
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { garanti } from '../../src/lib/garanti';
import { objetPeint } from './objetsPeints';
import {
  figuresDuCalque,
  hauteurDuChiffre,
  placeDuChiffre,
  partDuChemin,
  aLaMesure,
  echelleDe,
  clocheDe,
  coeurDe,
  orienterLeCoup,
  piedEnRoute,
  AU_CANON,
  corpsDe,
  ecartDe,
  surLeGisant,
  aCote,
  hautDe,
  COEUR,
  resteApres,
  milieuDe,
  motDuGeste,
  hautDuMot,
  auDessusDe,
  L_ARME_LEVEE,
  bouscules,
  emporteContreLesSiens,
  pionsDu,
  poserALaPlace,
  poserAuPlan,
  annonceDuCoupSurUnAllie,
  piedDe,
} from './mesuresDesPions';
import {
  poserLEtat,
  decouvrir,
  dire,
  partentDe,
  flotterSur,
  planter,
  animer,
  figer,
  relancer,
  teindre,
  fendre,
  seRetirer,
  quiCachent,
  tenirLaScene,
  surplomber,
  soulever,
  entamer,
  seDresser,
  taire,
  flottantsSur,
  devant,
  auDessusDuCorps,
  ecarter,
} from './gestesDesPions';
import { estJoue } from './figurant';
import {
  resteAuSol,
  avantLeTir,
  sElance,
  tirer,
  TOUCHE_LE_SOL_MS,
  frapper,
  armePardevant,
  recevoir,
  ouIlPare,
  gueuleDe,
  griffeAuChoc,
  auChoc,
  rugir,
  regardDe,
  seRetourne,
  courir,
  depiter,
} from './figurants';
import { RUGIT_MS } from '../kit/animation/assauts';
import { mimer } from './gestesDesActions';
import { cadreDuTir, tenirEnVue, arreterLaVue } from './champDegage';
import { adoucie } from '../kit/peinture';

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
 *  la coupe ne montre pas (`SolDuCombat.auPlan`) ; sans le dessin de la carte si `dessine` est faux ; joué par le studio
 *  d'animation s'il le peut (`figurants.ts`) quand il est `enJeu` ; rend le sol posé. */
export function poserLePas(conteneur: HTMLElement, pas: PlateauDuPas, { dessine = true, enJeu = false, retenus = new Map() as ReadonlyMap<string, number> } = {}): SolDuCombat {
  let plateau = dessines.get(conteneur);
  if (plateau?.terrain !== pas.terrain && !plateau?.reprendre?.(pas.terrain)) {
    const poses = conteneur.querySelector<HTMLElement>(':scope > .pions');
    if (poses) oterLesMasques(poses);
    plateau = poserLeSol(conteneur, pas.terrain, plateau, dessine);
    dessines.set(conteneur, plateau);
  }
  const calque = conteneur.querySelector<HTMLElement>(':scope > .pions')!;
  const pions = pionsDu(pas);
  plateau.suivre?.(pions.map((c) => c.pos!), pions.find((c) => c.id === pas.actif)?.pos ?? null);
  const figures = figuresDuCalque(calque), places = placesDesPions(plateau, pions);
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
    if (!retenus.has(c.id) || !el.firstChild) poserLaFigurine(el, c, pas.terrain.parLeMonde.includes(c.id), enJeu);
    const z = c.pos![2], place = places.get(c.id)!;
    el.style.transition = '';
    poserALaPlace(el, place, z);
    poserAuPlan(plateau, el);
    const echelle = c.vue ? ECHELLE_DES_FIGURINES : place.echelle;
    el.style.setProperty('--s', String(echelle));
    if (dessine && !pas.terrain.parLeMonde.includes(c.id)) poserCeQuiCache(calque, plateau, el, c, echelle, cleDuPlateau(conteneur), c.id === pas.actif);
    const mains = c.lanceur && places.get(c.lanceur);
    el.querySelector(':scope > svg.corde')?.remove();
    if (mains) el.insertAdjacentHTML('afterbegin', dessinDeLaCorde(c, [(mains.px - place.px) / place.echelle, (mains.py - place.py) / place.echelle]));
    el.classList.toggle('inapercu', c.inapercu !== null);
    if (!retenus.has(c.id)) poserLEtat(el, c, pas, vitesseDuCombat());
    el.classList.remove('en-marche');
    el.classList.toggle('actif', c.id === pas.actif);
    el.dataset.bulle = c.banniere ? `${c.nom} · ${c.banniere.nom}` : c.nom;
    el.style.setProperty('--haut', `${hauteurDeLaFigurine(c) + JAUGE_AU_DESSUS}px`);
    poserLInsigne(el, c.insigne);
  }
  return plateau;
}

/** La vie d'un texte flottant ; le temps qu'on voie qui prend son tour. */
export const VIE_DU_FLOTTANT_MS = 1500, PREND_SON_TOUR_MS = 1500;

/** Le pion `el` porte un texte pendant `ms` millisecondes de l'écran : les noms d'États du plateau se taisent, et rien ne le cache. */
const parler = (el: HTMLElement, ms: number) => { decouvrir($('.pions'), el, ms, differer); for (const q of [el, $('.pions')]) dire(q, ms, differer); };

/** Fait monter `texte` du pion ou de la case `sur`. */
function flotter(sur: HTMLElement | CaseDEffet | null, texte: string, genre: string, couleur = '') {
  if (!sur) return;
  const mot = genre === 'horsDeCombat' || genre === 'etat', ou = sur instanceof HTMLElement && (mot || (/\d/.test(texte) && genre !== 'soin')) ? placeDuChiffre(sur, figuresDuCalque($('.pions')).values(), partentDe($('.pions'), sur), mot ? texte.length * 4 : undefined, fenetreDuChamp(), mot) : null;
  const retirer = flotterSur($('.pions'), sur instanceof HTMLElement ? sur : placeDuPion(plateau!, sur.x, sur.y, 1, sur.z ?? 0), texte, genre, couleur, ou);
  differer(retirer, VIE_DU_FLOTTANT_MS);
  if (sur instanceof HTMLElement) { parler(sur, VIE_DU_FLOTTANT_MS); if (genre === 'rate') tues.set(sur, performance.now()); }
}

// ─── Les effets d'un pas ──────────────────────────────────────────────────────────────────────────────────────

/** La poussière que soulève un coup lourd, et de combien son éclat passe plus vite : on voit qui le prend. */
const TERRE_BATTUE = '#8a7452', BREF = 1.7, ROUGE_DE_RAGE = '#c0392b';

/** Ce que le studio joue des pions du plateau ouvert. */
export const JOUES: Joues = { empreinte: (id) => { const el = plateau && enCours && figureDe(id); return el ? empreinteDe(el) : 1; }, joue: (id) => !!plateau && estJoue(figureDe(id)), rampe: (id) => !!plateau && !!figureDe(id)?.matches('.couche'), avantLeTir: (id) => (plateau ? avantLeTir(figureDe(id)) : 0), sElance: (id, vers) => {
  const de = plateau && figureDe(id), cible = plateau && figureDe(vers);
  return !!de && !!cible && sElance(de, ecartDe(de, cible)[0]);
}, loin: (id, de, pris) => partDuChemin(id, typeof de === 'string' ? de : plateau?.centre(de.x, de.y, 1, de.z ?? 0), pris, (q) => (plateau ? figureDe(q) : null)) };

/** Les millisecondes des effets d'un pas, à la vitesse 1. @internal */
export const dureeDesEffets = (effets: readonly Effet[], libre = false): number => fileDesEffets(effets, libre, JOUES).duree;

/** L'échelle d'un projectile en vol, à celle de sa figurine ; autour de son choc, le temps où une arme passe devant qui elle frappe ; la tête d'un corps debout, en hauteurs de son cœur ; le flanc d'un géant, où porte le coup d'un plus petit. */
const EN_VOL = 1.15, PASSE_DEVANT_MS = 200, SE_DEGAGE_MS = 620, SUR_LA_TETE = 1.4, LE_FLANC = 20;

/** Un trait éclate en ce point du vol à `ms`. */
function eclater([x, y]: Point, couleur: string, ms: number, graine: number, s: number) {
  const k = 0.3 * aLaMesure(s);
  visuel('eclat-magique', [x, y + CORPS * k], couleur, k, ms, graine, 1, y, undefined, undefined, 3);
}

/** La main ou la bouche du canon au lâcher, du repère de la figurine à celui du plateau. */
function lacher(de: HTMLElement, trajet: Trajet | null, [x, y]: Point, part: number, reussie = true): Point | undefined {
  const [px, py] = piedDe(de), s = echelleDe(de);
  const vise: Point = trajet?.projectile === 'balle' || trajet?.projectile === 'trait-magique' ? [(x - px) / s, (y - py) / s] : [x - px, y - py - (trajet?.projectile === 'fleche' ? 4 * clocheDe(trajet, 0) : 0)];
  const main = tirer(de, trajet?.projectile ?? null, vise, part, vitesseDuCombat(), reussie);
  return main ? [px + main[0] * s, py + main[1] * s] : undefined;
}

/** L'auteur `de` d'un tir ou d'un sort, un arc levé vers le haut de sa cloche, l'envoie à `t0` vers le pied `vers`, et son projectile vole de ses mains à `haut` au-dessus, où il arrive `avant` ce qu'il y déchaîne. */
function envoyer(de: HTMLElement, e: Extract<Effet, { quoi: 'coup' | 'incantation' | 'zone' }>, vers: Point, haut: number, t0: number, graine: number, visuel?: VisuelDuRendu | null, plante?: HTMLElement) {
  const trajet = e.quoi === 'incantation' ? null : e.trajet, reussie = e.quoi !== 'incantation' || e.reussie;
  const cible: Point = [vers[0], vers[1] - haut];
  const main = lacher(de, trajet, trajet?.projectile === 'balle' ? cible : vers, t0, reussie);
  if (!estJoue(de) && reussie) plusTard(t0, () => animer(de, 'tire'));
  if (!trajet) return main;
  const s = echelleDe(de), [x, y] = piedDe(de), lance = trajet.projectile === 'pierre' || trajet.projectile === 'objet-lance';
  const origine: Point = main ?? [x + Math.sign(vers[0] - x) * 24 * s, y - (lance ? 72 : 54) * s];
  const dureeMs = dureeDuVol(trajet, visuel) - avantDeFrapper(visuel);
  const vol = PROJECTILES[trajet.projectile](origine, cible, { couleur: e.couleur, echelle: EN_VOL * s, graine, dureeMs, cloche: clocheDe(trajet, lance ? Math.hypot(vers[0] - x, vers[1] - y) : 0) });
  peindre(vol, t0);
  if (plante) peindre(planter(vol, plante), t0 + vol.dureeMs);
  if (avantDeFrapper(visuel)) eclater(cible, e.couleur, t0 + dureeMs, graine, s);
  return main;
}

/** La finesse des marques de l'écran de combat ouvert : l'échelle du plateau à l'écran, fois la densité de l'écran. */
export function finesseDesMarques(): number {
  return Math.min(4096 / plateau!.cadrage.largeur, echelleDuCadre() * densiteDeLEcran(window.devicePixelRatio));
}

/** La finesse du calque des effets, qui couvre tout le plateau : celle des marques, bornée aux pixels d'une image. */
export function finesseDuCalque(): number {
  const { largeur, hauteur } = plateau!.cadrage;
  return Math.min(finesseDesMarques(), densiteDeLEcran(Infinity, largeur * hauteur));
}

/** Le rang d'un calque des effets : par-dessus les pions, ou au sol, dessous. */
const DESSUS = 3000, AU_SOL = 0, TENDRE_MS = 600;

/** Le calque des effets de rang `rang` de l'écran de combat ouvert, posé sur le plateau à la finesse de son échelle à l'écran. */
function calque(rang: number): CalqueDEffets {
  const r = enCours!, pose = r.calques.get(rang);
  if (pose?.toile.isConnected) return pose;
  const neuf = calqueDEffets($('.plateau'), plateau!.cadrage, finesseDuCalque(), rang);
  neuf.vitesse = vitesseDuCombat();
  r.calques.set(rang, neuf);
  return neuf;
}

/** Pose `dessin` sur le calque dans `ms` millisecondes de l'écran de combat (à la vitesse 1) ; sa toile se tend assez tôt pour ne pas retenir l'image du choc. */
const peindre = (dessin: Dessin, ms: number, rang = DESSUS) => { if (ms > 0) plusTard(Math.max(0, ms - TENDRE_MS), () => calque(rang).poser({ dureeMs: TENDRE_MS + 40, peindre() {} })); plusTard(ms, () => calque(rang).poser(dessin)); };

/** Joue `faire` dans `ms` millisecondes de l'écran de combat (à la vitesse 1) ; « Passer » et la fermeture l'annulent. */
export function plusTard(ms: number, faire: () => void) {
  differer(faire, ms / vitesseDuCombat());
}

/** Arrête sur image, `ms` millisecondes de l'écran de combat, le calque et les animations des pions du plateau, pas celles des textes, ni un fondu, qui repartirait de zéro. */
function arreterSurImage(ms: number) {
  const r = enCours!; r.calques.forEach((c) => c.figer(ms / vitesseDuCombat()));
  r.figees.push(...figer($('.plateau'))); plusTard(ms, () => relancer(r.figees));
}

/** Joue le son `son` (aucun : rien) dans `ms` millisecondes de l'écran de combat (à la vitesse 1). */
const sonner = (son: Son | null | undefined, ms: number) => {
  if (son) plusTard(ms, () => sons.jouer(son));
};

/** Le visuel `nom` du rendu, peint au pied `p`, teint de `couleur`, à l'échelle `k`, pour frapper dans `ms`, son sol à la hauteur `sol`, allant `vers` ce pied, `vite` : ce qui passe derrière la figure, sous les pions. */
function visuel(nom: VisuelDuRendu, [x, y]: Point, couleur: string, k: number, frappe: number, graine: number, sens = 1, sol = y, vers?: Point, el?: HTMLElement, vite = 1) {
  const joue: Dessin = VISUELS[nom](x, y, { couleur, echelle: k, graine, sens, sol, vers }), ms = frappe - (joue.frappeMs ?? 0) / vite;
  const dessin = vite === 1 ? joue : { ...joue, dureeMs: joue.dureeMs / vite, peindre: (ctx: CanvasRenderingContext2D, t: number) => joue.peindre(ctx, t * vite) };
  if (dessin.derriere) peindre({ dureeMs: dessin.dureeMs, peindre: (ctx, t) => dessin.derriere!(ctx, t) }, ms, AU_SOL);
  peindre(dessin, ms); if (el) plusTard(ms, () => teindre(el, dessin, vitesseDuCombat()));
}

/** Les flottants d'un effet sur la figure ou la case `sur`, l'un après l'autre, dans `ms` ; elle se dit hors de combat une fois, quand elle vient de tomber sans pouvoir agir (`gisant`). */
function flottants(sur: HTMLElement | CaseDEffet | null, fs: Extract<Effet, { flottants: unknown }>['flottants'], ms: number) {
  const el = sur instanceof HTMLElement ? sur : null, tombe = !estJoue(el) ? 2 * ECLAIR_MS : el!.matches('.couche') ? DEJA_A_TERRE_MS : TOUCHE_LE_SOL_MS, gisait = !!el?.matches('.gisant, .sorti');
  const tu = (genre: string) => !!el && (genre === 'etat' ? el.matches('.gisant') : genre === 'horsDeCombat' && (gisait || !el.matches('.gisant, .sorti')));
  fs.forEach((f, i) => plusTard(ms + i * ECART_DES_FLOTTANTS_MS + (f.genre === 'horsDeCombat' ? tombe : 0), () => tu(f.genre) || flotter(sur, f.texte, `${f.genre}${f.critique ? ' critique' : ''}`, f.couleur)));
}

/** Un coup : le départ et la fente ou le tir de l'attaquant, le vol, puis l'arrivée sur la cible (son visuel), la cible frappée ou qui se dérobe à l'opposé de l'attaquant, ses
 *  flottants ; une touche arrête le plateau sur image, sauf ceux qu'un même éclat prend d'un coup, un Critique plus longtemps, et l'ébranle. Il ne gagne de terrain qu'une fois son premier coup porté. */
function jouerLeCoup(e: DuCoup, rang: number, t0: number, graine: number) {
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de), pas = enCours!.vus.dessin!, apres = pas.effets.slice(rang + 1).find((a): a is DuCoup => a.quoi === 'coup' && a.de === e.de && !a.trajet), suivant = apres ? figureDe(apres.vers) : null;
  const touche = e.issue === 'touche' || e.issue === 'critique', cible = piedDe(vers), s = echelleDe(vers), k = aLaMesure(s), coeur = coeurDe(vers), joues = sansElan(pas.effets, rang, JOUES), vol = volDe(e, joues), elance = !e.trajet && e.de !== null && joues.sElance(e.de, e.vers), impact = t0 + vol, part = e.trajet ? t0 : t0 + vol - CONTACT_MS, devant = PASSE_DEVANT_MS + ARRET_MS[e.issue] + SE_DEGAGE_MS;
  const sens = orienterLeCoup(de, vers, e.issue);
  let contact: Point = [cible[0], cible[1] - coeur * s];
  const aTerre = !pas.effets.slice(rang + 1).some((a) => a.quoi === 'coup' && a.vers === e.vers) && pas.plateau.some((c) => c.id === e.vers && seCouche(c, pas.marques[c.id]));
  const reception = () => recevoir(vers, e.issue, de ? ecartDe(vers, de)[0] : 0, impact, vitesseDuCombat(), aTerre, !!e.trajet);
  const grand = de && !e.trajet && !vers.matches('.couche') && s > 1.25 * echelleDe(de);
  const deCote = de && !e.trajet && (grand ? aCote(vers, de) : aCote(de, vers));
  const anticipe = e.issue === 'pare' || (touche && grand);
  if (anticipe) reception();
  let auFer = false, sillageDeGriffe = false, sillageDuFer = false;
  if (de) {
    const [px, py] = e.trajet ? piedEnRoute(de) : piedDe(de), feu = e.depart?.visuel === 'eclair-de-bouche', cote = sens[0] < 0 ? -1 : 1;
    const mainAuTir = e.trajet ? envoyer(de, e, cible, coeur * s, t0, graine, e.arrivee?.visuel, touche && (e.trajet.projectile === 'fleche' || e.trajet.projectile === 'carreau') && vers.matches('.couche') ? vers : undefined) : undefined;
    if (e.depart?.visuel) {
      const taille = aLaMesure(echelleDe(de)), bouche = feu && mainAuTir;
      const origine: Point = bouche ? [bouche[0], bouche[1] + CORPS * taille] : feu ? [px + cote * AU_CANON[0] * echelleDe(de), py + AU_CANON[1] * echelleDe(de)] : [px, py];
      visuel(e.depart.visuel, origine, e.couleur, taille, part - (e.depart.visuel === 'canalisation' ? prepareDe(e, JOUES) : 0), graine, cote, py, feu ? contact : mainAuTir);
    }
    sonner(e.depart?.son, part);
    if (!e.trajet && estJoue(de)) {
      const gisant = vers.matches('.couche') ? surLeGisant(vers) : null;
      const flanc = touche ? (grand ? LE_FLANC * s / echelleDe(de) : 0) : undefined;
      const geste = e.geste ?? e.arrivee?.visuel, deTete = geste === 'machoires' || geste === 'encorne';
      const deHaut = echelleDe(de) > 1.25 * s, main = frapper(de, vers, corpsDe(de, vers, [px, py]), (gisant ? cible[1] - gisant[1] : coeur * s * (deHaut ? SUR_LA_TETE : 1)) / echelleDe(de), t0 + vol, graine, vitesseDuCombat(), { flanc, manque: e.issue === 'manque', pare: e.issue === 'pare', echelleCible: s / echelleDe(de), encore: !!suivant && Math.sign(ecartDe(de, suivant)[0]) === Math.sign(ecartDe(de, vers)[0]), mord: geste === 'machoires', encorne: geste === 'encorne', deHaut, ecrase: deHaut && e.issue === 'critique' });
      auFer = !!main && flanc !== undefined && !deTete;
      sillageDuFer = !!main && !deTete && e.arrivee?.visuel === 'sillage';
      const griffe = !deTete && (e.arrivee?.visuel === 'griffures' || (e.issue === 'manque' && e.arrivee?.visuel === 'sillage')) && griffeAuChoc(de);
      if (griffe) {
        contact = [px + griffe[0] * echelleDe(de), py + griffe[1] * echelleDe(de)];
        sillageDeGriffe = !touche;
        auFer = touche;
      } else if (gisant && !auFer) contact = gisant;
      else if (main) { if (!deTete && !deCote && Number(de.style.zIndex) < Number(vers.style.zIndex)) peindre(armePardevant(de, () => piedEnRoute(de), echelleDe(de), devant, [cible[0] - 22 * s, cible[1] - hautDe(vers) - 3, 44 * s, 11]), impact - PASSE_DEVANT_MS); const [x, y] = [px + main[0] * echelleDe(de), py + main[1] * echelleDe(de)]; contact = [x, y]; }
    } else if (!e.trajet) plusTard(t0, () => fendre(de.querySelector('.figurine')!, sens, CONTACT_MS, vitesseDuCombat()));
  }
  if (!anticipe) reception();
  const croise = e.issue === 'pare' && de ? ouIlPare(vers, impact) : null;
  if (croise) {
    contact = [cible[0] + croise[0] * s, cible[1] + croise[1] * s];
    auFer = true;
  } else if (!auFer && !sillageDeGriffe && de && !e.trajet && s > 1.25 * echelleDe(de)) contact = [cible[0] + Math.max(-LE_FLANC * s, Math.min(LE_FLANC * s, contact[0] - cible[0])), contact[1]];
  /** Un coup sans auteur en suit un autre : on laisse voir ce que celui-ci a fait. */ plusTard(t0 - prepareDe(e, JOUES) + (de ? 0 : 170), () => { const ms = (vol + prepareDe(e, JOUES) + (de ? 1500 : 700)) / vitesseDuCombat(); tenirLaScene($('.pions'), [de, vers], ms, differer); seRetirer(quiCachent($('.pions'), de, vers, contact), ms, differer); });
  plusTard(t0 - prepareDe(e, JOUES), () => { if (de) tues.set(de, performance.now()); vers.classList.add('cible'); if (de && !e.trajet && vers.matches('.couche')) surplomber(de, vers, (vol + prepareDe(e, JOUES) + 500) / vitesseDuCombat()); });
  if (de && !e.trajet) plusTard(impact - PASSE_DEVANT_MS, () => {
    const mordAuSol = (e.geste ?? e.arrivee?.visuel) === 'machoires' && coeur < COEUR * 0.75;
    if (deCote || mordAuSol) surplomber(de, vers, devant / vitesseDuCombat());
  });
  plusTard(impact + 500, () => vers.classList.remove('cible'));
  /** Un caillou, une lame, la massue d'un troll : l'éclat dit la force du coup. */
  const lourd = touche && !!de && !e.trajet && echelleDe(de) > 1.25 * s, mord = e.arrivee?.visuel === 'machoires', force = e.issue === 'pare' ? 0.55 : mord && de && estJoue(de) ? 0.42 : e.arrivee?.visuel === 'griffures' ? 0.65 : e.trajet && (e.trajet.projectile === 'pierre' || e.trajet.projectile === 'objet-lance') ? 0.55 : de && vers.matches('.couche') ? (e.trajet ? (e.issue === 'critique' ? 0.62 : 0.38) : e.issue === 'critique' && lourd ? 1 : 0.5) : lourd ? 0.5 : e.trajet ? 0.7 : !de && e.issue === 'critique' ? 1.2 : 1;
  if (lourd || (touche && vers.matches('.couche'))) peindre(VISUELS.poussiere(...cible, { couleur: TERRE_BATTUE, echelle: k * (lourd && e.issue === 'critique' ? 1.9 : e.trajet ? 0.95 : 1.35), graine: graine + 2, sens: 1 }), lourd ? impact : impact + ECLAIR_MS, AU_SOL);
  if (!resteAuSol(vers, aTerre) && (lourd || (touche && vers.matches('.couche')) || (de && e.issue === 'critique'))) plusTard(impact + ECLAIR_MS + ARRET_MS[e.issue] + ((lourd || !de) && vers.matches('.couche') ? 100 : 0), () => soulever(vers, 420 / vitesseDuCombat(), vers.matches('.couche') ? (lourd ? 26 : 17) : lourd ? 14 : elance ? 4 : 2, Math.sign(sens[0]) * (vers.matches('.couche') ? (e.trajet ? 13 : 3) : lourd ? 52 : elance ? 30 : e.trajet ? 9 : 17)));
  if (e.arrivee?.visuel && !sillageDuFer) {
    const deTete = (mord || e.arrivee.visuel === 'encorne') && de && estJoue(de);
    const eclatDuTrait = e.trajet?.projectile === 'trait-magique' && e.arrivee.visuel === 'eclat-magique';
    const taille = eclatDuTrait ? Math.min(k * 0.18, coeur * s / 115) : sillageDeGriffe && de ? 0.36 * aLaMesure(echelleDe(de)) : deTete ? force * Math.min(k, aLaMesure(echelleDe(de))) : auFer && de ? Math.min(k * force, 0.55 * aLaMesure(echelleDe(de))) : k * force;
    visuel(deTete ? 'entaille' : e.arrivee.visuel, [contact[0], contact[1] + (sillageDeGriffe ? 2 * CORPS * taille : auFer || deTete || e.arrivee.visuel === 'eclat-magique' ? CORPS * taille : COEUR * s * force)], e.couleur, taille, impact, graine + 1, sens[0] < 0 ? -1 : 1, cible[1], undefined, vers, lourd || deTete || eclatDuTrait ? BREF : 1);
  }
  sonner(e.arrivee?.son, impact);
  plusTard(impact, () => {
    auChoc(de); auChoc(vers); if (de) tues.set(de, performance.now());
    if (touche || !estJoue(vers)) animer(vers, touche ? 'frappe' : 'esquive');
    if (e.issue === 'critique' || lourd) secouer($('.plateau-cadre'), e.issue === 'critique' && lourd ? 12 : 7);
    if (touche) { entamer(vers, resteApres(pas, e)); if (vers.matches('.couche')) { vers.classList.add('emu'); plusTard(900, () => vers.classList.remove('emu')); } }
    if (touche && (de || avantDeFrapper(e.arrivee?.visuel))) plusTard(ECLAIR_MS, () => arreterSurImage(ARRET_MS[e.issue]));
  });
  flottants(vers, e.flottants, impact);
}

/** Une incantation : la canalisation du lanceur, puis, réussie, son arrivée sur la cible ; ses flottants. */
function jouerLIncantation(e: Extract<Effet, { quoi: 'incantation' }>, t: number, graine: number, blesse: boolean) {
  const t0 = e.rangZone === undefined ? t + prepareDe(e, JOUES) : t, arrivee = t + arriveeDuSort(e, JOUES);
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de), k = aLaMesure(echelleDe(vers));
  const main = de && e.rangZone === undefined ? envoyer(de, e, piedDe(vers), 0, t0, graine) : undefined;
  if (de && e.rangZone === undefined) {
    if (e.depart?.visuel) visuel(e.depart.visuel, piedDe(de), e.couleur, aLaMesure(echelleDe(de)), e.reussie ? t0 - prepareDe(e, JOUES) : t0, e.reussie ? graine : hash32('sceau', e.sort), 1, undefined, main);
    sonner(e.depart?.son, t0);
  }
  if (blesse && de !== vers) {
    const pas = enCours!.vus.dessin!;
    recevoir(vers, 'touche', de ? ecartDe(vers, de)[0] : 0, arrivee, vitesseDuCombat(), pas.plateau.some((c) => c.id === e.vers && seCouche(c, pas.marques[c.id])));
    plusTard(arrivee, () => { auChoc(vers); animer(vers, 'frappe'); });
  }
  if (e.rangZone === undefined && e.reussie && e.arrivee?.visuel && de !== vers) plusTard(t0, () => {
    const ms = (CRENEAU_MS + CRENEAU_MS / 2) / vitesseDuCombat(), pions = $('.pions');
    tenirLaScene(pions, [vers], ms, differer);
    seRetirer(devant(pions, vers, null), ms, differer);
  });
  if (e.arrivee?.visuel) visuel(e.arrivee.visuel, piedDe(vers), e.couleur, k, arrivee, graine + 1, 1, piedDe(vers)[1], de === vers && (e.arrivee.visuel === 'eclat-magique' || e.arrivee.visuel === 'mains-spectrales') ? main : undefined, vers);
  sonner(e.arrivee?.son, arrivee);
  flottants(vers, e.flottants, arrivee);
}

/** La vignette qui vient de paraître est celle que la vue vient montrer. */
const VIENT_DE_PARAITRE_MS = 250;

/** La vignette que montre chaque pion : une neuve prend sa place. */
const vignettes = new WeakMap<HTMLElement, object>();

/** La peur `e` prend `pris` à `t0` : celui qui la cause se dresse et crie vers eux ; rend le pion, de ceux qu'on voit, au-dessus duquel se dit leur mot, et le milieu où il se dit. */
function faireCrier(e: DuGeste, pris: readonly HTMLElement[], t0: number, graine: number): { au: HTMLElement; ou: Point } {
  const fenetre = fenetreDuChamp(), vus = pris.filter((q) => enVue(piedDe(q), AU_BORD, fenetre)), { milieu, au } = milieuDe(vus.length ? vus : pris), cause = e.cause === null ? null : figureDe(e.cause);
  if (cause) {
    const [x, pied] = piedDe(cause), sens = milieu[0] < x ? -1 : 1, part = t0 - passageDuCri(JOUES.loin(e.de, e.cause!, pris.map((q) => q.dataset.id!))) - LE_CRI_PART_MS;
    plusTard(part, () => {
      const ms = 1150 / vitesseDuCombat();
      tenirLaScene($('.pions'), [cause, ...pris], ms, differer);
      rugir(cause, 0, vitesseDuCombat(), sens);
      seDresser(cause, ms);
    });
    visuel(e.rendu!.visuel!, [x, pied], e.couleur, (aLaMesure(echelleDe(cause)) * (hautDe(cause) + 60)) / 158, part + LE_CRI_PART_MS, graine, sens, pied, milieu);
  }
  return { au, ou: [milieu[0], piedDe(au)[1]] };
}

/** Un geste : sa vignette au-dessus de son auteur, au nom de l'entité qui le cause, et le visuel de son rendu sur lui ; une peur, un mot pour tous ceux qu'elle prend `ensemble`. */
function jouerLeGeste(e: DuGeste, t: number, graine: number, tous: readonly string[], reponse: ReponseAuCri | null = null) {
  const de = figureDe(e.de), t0 = t + (de && e.entite.kind === 'action' && !rugitSurEux(e) && !enVue(piedDe(de), MARGE_D_UNE_ACTION) ? LE_CHAMP_SE_POSE_MS / 2 : 0), peur = e.rendu?.visuel === 'effroi', emeut = peur || e.rendu?.visuel === 'deroute';
  if (emeut && de) { de.classList.add('emu'); plusTard(t0 + 1150, () => de.classList.remove('emu')); }
  /** Qui gît ne sursaute ni ne s'effondre plus : sa marque le dit. */
  const pris = (peur ? tous : [e.de]).flatMap((id) => { const q = figureDe(id); return q && !(emeut && q.matches('.couche')) ? [q] : []; }), dit = peur && pris.length ? faireCrier(e, pris, t0, graine + 1) : null;
  if (!de || (peur ? !dit : !pris.length)) return;
  const k = aLaMesure(echelleDe(de));
  const sort = e.entite.kind === 'sort', [x, pied] = piedDe(de), vignette = vignetteDuGeste(0, 0, motDuGeste(e, enCours!.pas[enCours!.i]), { couleur: e.couleur, echelle: k / aLaMesure(1), graine });
  /** Elle suit son auteur qui se déplace, au-dessus de ce qu'il montre encore quand elle paraît. */
  const debut = performance.now() + t0 / vitesseDuCombat();
  let rang: number | null = null, monte = 0, tue: number | null = null;
  /** Qu'un autre se tienne juste derrière, et l'écu qui se fend descend sur son corps. */
  const harangue = e.rendu?.visuel === 'harangue', taille = harangue ? k * hautDe(de) / 98 : k * (hautDe(de) + 60) / 158, crie = harangue || e.rendu?.visuel === 'fureur', serre = emeut && hautDuMot(de, figuresDuCalque($('.pions')).values()) < -100;
  const museau = e.rendu?.visuel === 'machoires' && gueuleDe(de);
  if (museau) {
    const s = echelleDe(de);
    visuel('machoires', [x + museau[0] * s, pied + museau[1] * s + CORPS * taille * 0.22], e.couleur, taille * 0.22, t0 + 210, graine + 1, regardDe(de), pied);
  } else if (e.rendu?.visuel && !peur) visuel(e.rendu.visuel, [x - (crie && de.matches('.couche') ? 12 * regardDe(de) * echelleDe(de) : 0), pied + (serre ? 30 * taille : 0)], e.couleur, crie && de.matches('.couche') ? 0.62 * taille : taille, t0 + (crie ? RUGIT_MS[0] : 0), graine + 1, regardDe(de), pied);
  plusTard(t0, () => { vignettes.set(de, vignette); taire($('.pions'), 140 / vitesseDuCombat(), `[data-de="${CSS.escape(e.de)}"]`); });
  peindre({ ...vignette, peindre(ctx, ms) { if (!sort && tue === null && (tues.get(de) ?? 0) > debut + VIENT_DE_PARAITRE_MS) tue = tues.get(de)!; ms = tue === null ? ms : Math.max(ms, 1250 + 2.4 * (performance.now() - tue)); if (rang === null) { rang = flottantsSur($('.pions'), de); monte = dit ? auDessusDe(dit.au) : emeut || sort ? hautDuMot(de, figuresDuCalque($('.pions')).values(), sort) : auDessusDe(de) + (harangue ? L_ARME_LEVEE : 0); } if (vignettes.get(de) !== vignette) return; const [la, pose] = dit?.ou ?? piedEnRoute(de), haut = pose - (rang * 24 + monte + (monte < -100 || !emeut ? 0 : peur ? 14 : 34)) * echelleDe(de); ctx.save(); ctx.translate(la, haut); vignette.peindre(ctx, sort ? Math.max(ms, 180) : ms); ctx.restore(); } }, t0);
  plusTard(t0, () => parler(de, vignette.dureeMs / vitesseDuCombat()));
  const cible = e.vers === null ? null : figureDe(e.vers), gite = de.matches('.couche'), tient = mimer(e, de, reponse ? figureDe(reponse.qui) : cible, reponse, t0, vitesseDuCombat()); if (tient) peindre(tient, t0);
  if (e.rendu?.visuel === 'fureur') plusTard(t0, () => { const ms = (gite ? 1900 : 2300) / vitesseDuCombat(), eux = enCours!.pas[enCours!.i].effets.flatMap((a) => (a.quoi === 'geste' && a.cause === e.de ? [figureDe(a.de)] : [])); tenirLaScene($('.pions'), [de, cible, ...eux], ms, differer); seRetirer([...devant($('.pions'), de, cible), ...(cible ? devant($('.pions'), cible, de) : []), ...(gite ? auDessusDuCorps($('.pions'), de, cible) : [])].filter((q) => !eux.includes(q)), (gite ? 1250 : 1700) / vitesseDuCombat(), differer); });
  sonner(e.rendu?.son, t0);
}

/** Une zone : le départ de son auteur, le vol jusqu'à son centre, puis sa nappe sur chacune de ses `cases` où aucun de ses coups ne la peint déjà. */
function jouerLaZone(e: Extract<Effet, { quoi: 'zone' }>, rang: number, t0: number, graine: number) {
  const de = e.de === null ? null : figureDe(e.de), k = aLaMesure(de ? echelleDe(de) : ECHELLE_DES_FIGURINES), centre = plateau!.centre(e.centre.x, e.centre.y, 1, e.centre.z ?? 0);
  let arrivee = t0;
  if (de) {
    const main = envoyer(de, e, centre, 0, t0, graine, e.nappe?.visuel);
    if (e.depart?.visuel) visuel(e.depart.visuel, piedDe(de), e.couleur, k, t0 - prepareDe(e, JOUES), graine, 1, undefined, main);
    sonner(e.depart?.son, t0);
    if (e.trajet) arrivee += dureeDuVol(e.trajet, e.nappe?.visuel);
  }
  const nappe = e.nappe?.visuel, pas = enCours!.pas[enCours!.i], pris = pas.plateau.filter((p) => pas.effets.some((c, i) => (c.quoi === 'coup' || (c.quoi === 'incantation' && zoneDeLIncantation(pas.effets, i) === rang)) && c.de === e.de && c.vers === p.id && c.arrivee?.visuel === nappe));
  if (nappe) e.cases.filter((c) => !pris.some((p) => p.pos?.[0] === c.x && p.pos[1] === c.y)).forEach((c, i) => visuel(nappe, plateau!.centre(c.x, c.y, 1, c.z ?? 0), e.couleur, k * 0.8, arrivee + (i % 5) * 40, graine + 2 + i));
  sonner(e.nappe?.son, arrivee);
}

/** La traînée d'un déplacement : son son à son départ, et son visuel peint le long des cases de son chemin, de pied en
 *  pied, pendant `dureeMs`, le temps que son pion les parcourt ; aucun sans pion posé. */
function jouerLaTrainee(e: DuDeplacement, t0: number, graine: number, dureeMs: number, durees?: readonly number[]) {
  sonner(e.trainee?.son, t0);
  const qui = figureDe(e.qui), nom = e.trainee?.visuel;
  if (!qui || !nom) return;
  const large = empreinteDe(qui);
  peindre(TRAINEES[nom](e.cases.map((c): Point => plateau!.centre(c.x, c.y, large, c.z ?? 0)), { couleur: e.trainee!.couleur, echelle: aLaMesure(echelleDe(qui)), graine, dureeMs, durees }), t0, AU_SOL);
}

/** De combien de cases le pion `el` tient le côté. */
const empreinteDe = (el: HTMLElement): number => enCours!.pas[enCours!.i].plateau.find(({ id }) => id === el.dataset.id)?.empreinte ?? 1;

/** Mène le pion d'un déplacement point par point le long de son chemin, à partir de `t0`, posé d'emblée à son départ s'il
 *  est le premier du pas (`depuisLeDepart`) ; l'étage montré est celui que l'actif gagne, et le
 *  champ le suit ; en retard d'une case, il se rattrape sur la suivante. Sans effet sous `prefers-reduced-motion`. */
function suivreLeChemin(e: DuDeplacement, t0: number, depuisLeDepart: boolean) {
  const el = figureDe(e.qui);
  if (!el || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const sol = plateau!, large = empreinteDe(el), pas = enCours!.pas[enCours!.i], pion = pas.plateau.find((q) => q.id === e.qui);
  const calque = $('.pions'), cle = cleDuPlateau(calque.parentElement!);
  const aller = ({ x, y, z = 0 }: CaseDEffet, ms: number) => {
    el.style.transition = ms ? `left ${ms}ms linear, top ${ms}ms linear` : 'none';
    poserALaPlace(el, placeDuPion(sol, x, y, large, z), z);
    if (el.classList.contains('actif') && Number.isInteger(z)) sol.suivre?.([], [x, y, z]);
    if (pion && sol.devant && !pas.terrain.parLeMonde.includes(pion.id)) poserCeQuiCache(calque, sol, el, { ...pion, pos: [x, y, z] }, echelleDe(el), cle, pas.actif === pion.id);
    for (const q of figuresDuCalque(calque).values()) poserAuPlan(sol, q);
  };
  if (depuisLeDepart) { aller(e.cases[0], 0); void el.offsetWidth; }
  const pieds = e.cases.map((c) => placeDuPion(sol, c.x, c.y, large, c.z ?? 0)), volte = deLuiMeme(e) && e.allure !== 'charge' ? seRetourne(el, pieds.map(({ px }) => px), metresDuChemin(e)) : 0;
  const elan = elanDe(e, JOUES), duree = dureeDeLaMarche(e, JOUES) - volte, metres = metresDuChemin(e) || 1, debut = performance.now();
  if (elan) plusTard(t0, () => { const duo = duDepart(el); if (!duo) montrerLImpact([piedDe(el)]); else if (enCours!.impact && !tousEnVue(duo, MARGE_D_UN_GROUPE)) amenerEnVue(duo, true, true); }); t0 += elan + volte;
  /** L'instant où il a couru `m` mètres : une charge part de l'arrêt et accélère. */
  const charge = e.allure === 'charge', au = (m: number) => duree * (m / metres) ** (charge ? 0.78 : 1);
  let m = 0;
  const etapes = e.cases.slice(1).map((c, i) => {
    const de = au(m), a = au(m += c.metres);
    return { c, de, a, dx: pieds[i + 1].px - pieds[i].px, dy: pieds[i + 1].py - pieds[i].py };
  });
  if (deLuiMeme(e)) {
    if (duree > 0 && etapes.some(({ a, de }) => a > de)) {
      plusTard(t0, () => el.classList.add('en-marche'));
      plusTard(t0 + duree, () => el.classList.remove('en-marche'));
    }
    courir(el, etapes.map(({ c, de, a, dx, dy }) => [a - de, c.metres, dx, dy]), t0, vitesseDuCombat(), charge);
    for (const { q, i, dx, ecart } of bouscules(el, e.cases.map((c) => plateau!.centre(c.x, c.y, large, c.z ?? 0)), figuresDuCalque($('.pions')).values())) {
      const ms = t0 + au(e.cases.slice(1, i + 1).reduce((d, c) => d + c.metres, 0));
      recevoir(q, 'manque', dx, ms, vitesseDuCombat(), false);
      plusTard(ms - 280, () => ecarter(q, ecart, 1000 / vitesseDuCombat())); plusTard(ms, () => auChoc(q));
    }
  }
  if (el.classList.contains('actif')) plusTard(t0, () => { const suivre = accompagner(el, finDuChemin(enCours!.pas, enCours!.i, e.qui)!, (charge ? 0.75 : 1) * duree / vitesseDuCombat()); plusTard(duree, () => suivre(true)); decouvrir($('.pions'), el, (duree + 1300) / vitesseDuCombat(), differer); });
  /** Qui il va frapper tient la scène avec lui dès son départ. */
  const vise = enCours!.pas.slice(enCours!.i, enCours!.i + 3).flatMap((p) => p.effets).find((a): a is DuCoup => a.quoi === 'coup' && a.de === e.qui);
  if (vise) plusTard(t0 - elan, () => tenirLaScene($('.pions'), [el, figureDe(vise.vers)], (elan + duree + 900) / vitesseDuCombat(), differer));
  for (const { c, de, a } of etapes) {
    const la = debut + (t0 + a) / vitesseDuCombat();
    plusTard(t0 + de, () => aller(c, Math.max(1, la - performance.now())));
  }
  return { t0, duree, durees: etapes.map(({ de, a }) => a - de) };
}

/** Le champ glisse vers l'arrivée `la` du pion `el`, et vers qui il y frappe, pendant les `dureeMs` de l'écran de sa marche, dès qu'il ne montre plus l'un et
 *  l'autre ; il ne bouge pas tant qu'il les montre, et s'arrête quand le joueur regarde ailleurs. Rend de quoi l'y mettre d'un coup. */
function accompagner(el: HTMLElement, { x, y, z = 0 }: CaseDEffet, dureeMs: number): (arrive: boolean) => void {
  const r = enCours!, champ = $('.champ-de-bataille'), vers = plateau!.centre(x, y, empreinteDe(el), z), debut = performance.now();
  const vise = viseDeLaMarche(r.pas, r.i, el.dataset.id!), cible = vise && figureDe(vise), eux = cible ? [vers, piedDe(cible)] : [vers];
  let parti: { left: number; top: number; ms: number; tenu: ReturnType<typeof tenirEnVue> } | null = null, court = true;
  const suivre = (arrive: boolean) => {
    if (enCours !== r || r.regarde || !champ.isConnected) return;
    const ms = arrive ? dureeMs : Math.min(dureeMs, performance.now() - debut); court &&= !arrive;
    if (!parti && !(enVue(piedEnRoute(el), MARGE_D_UN_GROUPE) && tousEnVue(eux, MARGE_D_UNE_ACTION))) { arreterLaVue(); parti = { left: champ.scrollLeft, top: champ.scrollTop, ms, tenu: tenirEnVue(fenetreDuChamp(), MARGE_D_UN_TOUR, piedEnRoute(el)) }; }
    const la = parti && defilementVers(eux);
    if (parti && la) {
      const u = ms < dureeMs ? adoucie((ms - parti.ms) / (dureeMs - parti.ms)) : 1;
      champ.scrollTo({ ...parti.tenu({ left: parti.left + (la.left - parti.left) * u, top: parti.top + (la.top - parti.top) * u }, piedEnRoute(el), adoucie(Math.min(1, (ms - parti.ms) / 260))), behavior: 'instant' });
    }
    if (court && (parti || ms < dureeMs)) requestAnimationFrame(() => court && suivre(false));
  };
  suivre(false);
  return suivre;
}

/** Un impact, son auteur devant ceux qu'il prend : le dernier pris sort le premier d'une vue trop étroite pour eux tous. */
const auteurDAbord = (impact: readonly Point[]): Point[] => [...impact.slice(-1), ...impact.slice(0, -1)];

/** Amène l'impact `impact` (`impactDe`) en vue s'il n'y est pas, tant que la vue est tenue : son premier pied, à la marge d'une action ; `tous`, chacun, à la `marge` d'un groupe. */
function montrerLImpact(impact: readonly Point[] | null, tous = false, marge = MARGE_D_UN_GROUPE) {
  if (impact?.length && enCours!.impact && !(tous && impact.length > 1 ? tousEnVue(impact, marge) : enVue(impact[0], MARGE_D_UNE_ACTION))) amenerEnVue(impact, true);
}

/** Le pion `el` rugit à `t0` d'où il part, tourné vers `sur`, assez fort pour ébranler le plateau ; son cri passe sur eux et le lance à `elan`. */
function seRuer(el: HTMLElement, { x, y, z = 0 }: CaseDEffet, sur: HTMLElement, t0: number, elan: number, graine: number) {
  const pied = plateau!.centre(x, y, empreinteDe(el), z), sens = piedDe(sur)[0] < pied[0] ? -1 : 1;
  rugir(el, t0, vitesseDuCombat(), sens, elan - t0);
  const taille = (aLaMesure(echelleDe(el)) * (hautDe(el) + 60)) / 158, part = t0 + RUGIT_MS[0];
  visuel('fureur', pied, ROUGE_DE_RAGE, 1.2 * taille, part, graine + 3, sens); visuel('effroi', pied, ROUGE_DE_RAGE, taille, part, graine + 4, sens, pied[1], piedDe(sur)); plusTard(part, () => secouer($('.plateau-cadre'), 4));
}

/** Joue les effets d'un pas, chacun dans son créneau, à la suite ; rend quand chacun commence. */
export function jouerLesEffets(effets: readonly Effet[]): readonly number[] {
  const libre = !!plateau!.terrain.libre, { debuts, duree, sortsQuiBlessent } = fileDesEffets(effets, libre, JOUES), partis = new Set<string>(); let frappe = false;
  if (effets.some((e) => impactAuPlateau(e))) { tenirLaVue(duree + SUITE_DES_EFFETS_MS); dire($('.pions'), duree / vitesseDuCombat() + 900, differer); }
  const annonces = new Map<string, Set<string>>();
  for (const e of effets) if (e.quoi === 'flottant' && e.etat && e.sur && figureDe(e.sur)) {
    const porteurs = annonces.get(e.etat) ?? new Set<string>();
    annonces.set(e.etat, porteurs.add(e.sur));
  }
  dUnSeulJet(effets).forEach((effet, i) => {
    const porteurs = effet.quoi === 'flottant' && effet.etat ? annonces.get(effet.etat) : undefined;
    const groupe = porteurs && porteurs.size >= 3;
    if (groupe && effet.quoi === 'flottant' && effet.sur !== porteurs.values().next().value) return;
    const e = groupe && effet.quoi === 'flottant' ? { ...effet, flottant: { ...effet.flottant, texte: `${effet.flottant.texte} × ${porteurs.size}` } } : effet;
    const t = debuts[i], graine = (enCours!.i + 1) * 101 + i * 7;
    const pris = prisEnsemble(effets, i), approche = approcheDe(effets, i), cadre = cadreDe(effets, i), deZone = zoneDuCoup(effets, i) >= 0 || (e.quoi === 'incantation' && e.rangZone !== undefined);
    if (deZone && e.quoi === 'coup') plusTard(t, () => { const vers = figureDe(e.vers); $('.pions').querySelectorAll('.cible').forEach((q) => q.classList.remove('cible')); vers?.classList.add('cible'); });
    /** Un cri qui vise au-delà de la vue l'y mène, le temps d'y voir son effet. */
    const reponse = reponseAuCri(effets, i), lui = reponse && figureDe(reponse.qui);
    if (lui) plusTard(t + prepareDe(e, JOUES) + LE_CRI_PART_MS, () => montrerLImpact([piedDe(lui)]));
    if (cadre.length || deZone) { if (pris.length) plusTard(deZone ? t - LE_CHAMP_SE_POSE_MS : t, () => montrerLImpact(deZone ? impactAuPlateau(e, pris) : cadre, true)); }
    else if (impactAuPlateau(e) && !(e.quoi === 'geste' && partis.has(e.de)) && !ensemble(e, effets[i - 1]) && !approche) {
      const prepare = prepareDe(e, JOUES), crie = e.quoi === 'geste' && !!e.cause, deLoin = prepare > 0 && (e.quoi !== 'geste' || crie);
      if (e.quoi === 'coup' && e.de !== null && pris.length <= 1) {
        const vol = volDe(e, sansElan(effets, i, JOUES)) - (e.trajet ? avantDeFrapper(e.arrivee?.visuel) : 0), auteur = e.de;
        const cadrer = (enVol: boolean) => {
          if (!enCours!.impact) return;
          const de = figureDe(auteur), vers = figureDe(e.vers);
          if (!de || !vers) return montrerLImpact(impactAuPlateau(e));
          const vue = cadreDuTir(fenetreDuChamp(), piedDe(de), piedDe(vers), hauteurDuChiffre(vers), enVol, hautDe(de) * echelleDe(de));
          if (!vue) return;
          if (!e.trajet && vue.vise) return montrerLImpact([piedDe(vers), piedDe(de)], true);
          amenerEnVue(vue.pieds, true, vue.vise, enVol ? vol : Math.min(prepare || vol, LE_CHAMP_SE_POSE_MS));
        };
        plusTard(t, () => cadrer(false));
        if (e.trajet) plusTard(t + prepare, () => cadrer(true));
      } else {
        if (deLoin && !effets.some((_, j) => peurDuCri(effets, j) === i)) plusTard(t, () => montrerLImpact(auteurDAbord(impactAuPlateau(e, pris) ?? []), true, crie ? AU_BORD : e.quoi === 'zone' ? MARGE_D_UN_TOUR : undefined));
        plusTard(e.quoi === 'geste' && !crie ? t : t + prepare + (e.quoi === 'zone' ? 100 : e.quoi === 'coup' ? 20 : 0), () => { const tout = impactAuPlateau(e, pris), zone = e.quoi === 'zone', ou = zone && e.de !== null ? tout!.slice(0, -1) : tout; if (crie) { if (ou && !unEnVue(ou.slice(0, -1), MARGE_D_UN_GROUPE)) montrerLImpact(ou.slice(0, -1), true, 0); } else if (!deLoin || !ou || !tousEnVue(ou.slice(0, zone ? undefined : 1), MARGE_D_UN_GROUPE)) montrerLImpact(ou, zone || e.quoi === 'geste'); });
      }
    }
    if (e.quoi === 'deplacement') {
      const mene = libre || court(e, JOUES), lui = figureDe(e.qui), cede = effets.findIndex((_, j) => approcheDe(effets, j) === e);
      /** Il rugit sur ceux dont le courage cède, s'il ne vient pas de le faire : on le voit prendre son souffle, puis la vue suit son cri. */
      if (cede > i && lui) { const eux = cadreDe(effets, cede), souffle = debuts[cede] - LE_CRI_ARRIVE_MS; plusTard(souffle, () => montrerLImpact([...eux].reverse(), true)); plusTard(debuts[cede], () => montrerLImpact(eux, true)); if (!enCours!.pas[enCours!.i - 1]?.effets.some((a) => rugitSurEux(a) && a.de === e.qui)) seRuer(lui, e.cases[0], figureDe((effets[cede] as DuGeste).de) ?? lui, souffle, t, graine); }
      const marche = mene ? suivreLeChemin(e, t, !partis.has(e.qui)) : undefined;
      partis.add(e.qui);
      return jouerLaTrainee(e, marche?.t0 ?? t, graine, marche?.duree ?? GLISSE_DU_PION_MS * vitesseDuCombat(), marche?.durees);
    }
    if ((deZone || e.quoi === 'zone') && pris.length) { const premier = deZone ? i : effets.findIndex((c) => c.quoi === 'coup' && c.vers === pris[0]); rebondir(effets, premier, pris, debuts, graine); }
    /** Ce qui suit la marche de l'un des siens part d'où elle l'a mené ; ce qui suit un coup, à l'heure des horloges que son choc a retenues. */
    const de = 'de' in e ? e.de : null, vers = 'vers' in e ? e.vers : null;
    if (frappe || (e.quoi !== 'geste' && [de, vers].some((id) => id !== null && partis.has(id)))) plusTard(t, () => jouerLEffet(e, i, 0, graine, pris, sortsQuiBlessent.has(i)));
    else jouerLEffet(e, i, t, graine, pris, sortsQuiBlessent.has(i));
    frappe ||= e.quoi === 'coup';
  });
  return debuts;
}

/** Le trait de la zone qui prend les `pris` à l'effet de rang `i` y touche à son heure, l'un des `debuts` : ailleurs que là où il a éclaté, son lanceur en envoie un autre vers chacun ; quand ce qu'il déchaîne s'arme avant de frapper, il file de l'un à l'autre. L'arrêt sur image des coups qui tombent pendant qu'il s'arme retient aussi le lanceur : son geste en tient compte. */
function rebondir(effets: readonly Effet[], i: number, pris: readonly string[], debuts: readonly number[], graine: number) {
  const ms = debuts[i] + CONTACT_MS, z = zoneDuCoup(effets, i), zone = effets[z], coup = effets[i];
  if (zone.quoi !== 'zone' || coup.quoi !== 'coup') return;
  const centre = plateau!.centre(zone.centre.x, zone.centre.y, 1, zone.centre.z ?? 0), loin = ailleurs(effets, i, z), sArme = avantDeFrapper(coup.arrivee?.visuel), entre = dUnEclatALAutre(coup.arrivee?.visuel);
  const lanceur = zone.de === null ? null : figureDe(zone.de), trajet = zone.trajet!;
  pris.forEach((id, j) => {
    const q = figureDe(id), avant = j > 0 && sArme ? figureDe(pris[j - 1]) : null;
    if (!q || (!avant && !loin)) return;
    const vol = avant ? 110 : VOL_AU_LOIN_MS, part = ms + j * entre - sArme - vol;
    const [x, y] = piedDe(q), cible: Point = [x, y - coeurDe(q) * echelleDe(q)];
    const voler = (de: Point, s: number, delai: number) => peindre(PROJECTILES[trajet.projectile](de, cible, { couleur: zone.couleur, echelle: EN_VOL * s, graine: graine + j, dureeMs: vol, cloche: (avant ? 22 : 70) * s }), delai);
    if (avant) {
      const [px, py] = piedDe(avant), s = echelleDe(avant);
      return voler([px, py - coeurDe(avant) * s], s, part);
    }
    if (!lanceur) return voler(centre, ECHELLE_DES_FIGURINES, part);
    const arme = avantLeTir(lanceur), leve = part - arme;
    plusTard(leve, () => {
      const arrets = effets.reduce((d, c, k) => d + (c.quoi === 'coup' && debuts[k] + CONTACT_MS > leve && debuts[k] + CONTACT_MS < part ? ARRET_MS[c.issue] : 0), 0);
      const [px, py] = piedDe(lanceur), s = echelleDe(lanceur);
      const origine = lacher(lanceur, trajet, [x, y], arme - arrets) ?? [px, py - coeurDe(lanceur) * s];
      eclater(origine, zone.couleur, arme, graine, s);
      voler(origine, s, arme);
    });
  });
}

/** Joue à partir de `t` l'effet `e` de rang `rang` d'un pas, hors un déplacement. */
function jouerLEffet(e: Exclude<Effet, DuDeplacement>, rang: number, t: number, graine: number, tous: readonly string[], sortQuiBlesse: boolean) {
  /** Un sort dit son nom dès qu'il s'incante, une Psychologie le sien dès qu'elle emporte l'un des siens contre un autre. */
  const sort = 'depart' in e && e.depart && e.de !== null ? e.quoi === 'incantation' || e.quoi === 'zone' ? e.sort : enCours!.pas[enCours!.i].coups.find((c) => c.de === e.de && c.sort)?.sort : undefined;
  const dit: DuGeste | null = sort && 'depart' in e && e.de !== null ? { quoi: 'geste', de: e.de, entite: { kind: 'sort', id: sort }, couleur: e.couleur, rendu: null, cause: null, vers: null } : e.quoi === 'coup' && !e.trajet && e.de !== null ? emporteContreLesSiens(e.de, e.vers, enCours!.pas[enCours!.i]) : null;
  if (dit) jouerLeGeste(dit, t, graine + 3, []);
  if (e.quoi === 'coup') jouerLeCoup(e, rang, t + prepareDe(e, JOUES), graine); else if (e.quoi === 'incantation') jouerLIncantation(e, t, graine, sortQuiBlesse);
  else if (e.quoi === 'zone') jouerLaZone(e, rang, t + prepareDe(e, JOUES), graine);
  else if (e.quoi === 'geste') jouerLeGeste(e, t + prepareDe(e, JOUES), graine, tous, reponseAuCri(enCours!.pas[enCours!.i].effets, rang));
  else if (e.quoi === 'flottant') {
    const figure = e.sur === null ? null : figureDe(e.sur);
    flottants(figure ?? e.case, [e.flottant], t);
    if (e.flottant.genre === 'rate') plusTard(t, () => depiter(figure, vitesseDuCombat()));
  }
  else for (let n = 0; n < e.fois; n++) sonner(e.son, t + n * e.ecartS * 1000);
}

/** Annonce les coups d'arme portés sur une figure de leur propre camp : le fait sur l'attaquant, la cause en ruban. */
export function annoncerLesCoupsSurUnAllie(coups: readonly Coup[], quand: ReadonlyMap<string, number>) {
  for (const c of coups) {
    const de = figureDe(c.de), vers = figureDe(c.vers), annonce = de && vers && annonceDuCoupSurUnAllie(c);
    if (annonce) plusTard(quand.get(c.vers) ?? 0, () => { if (annonce.flash) flotter(de, annonce.flash, 'sur-allie'); $('.annonce-du-coup').innerHTML = enCours!.habit?.coupSurUnAllie(annonce.ruban) ?? `<p class="gs-commandes gs-dit">${esc(annonce.ruban)}</p>`; });
  }
}
