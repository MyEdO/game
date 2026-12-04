/**
 * LE REJEU D'UN COMBAT (#5200, #5220), depuis les relevés de l'hôte (`IssueDuCombat`, `src/hote/combat.ts`) : chaque pas
 * posé sur le plateau des pions (`poserLePas`), chaque pion à sa case avec son apparence projetée, gisant s'il est tombé
 * hors du combat ou Inconscient, estompé s'il est sorti de la rencontre, le plateau redessiné quand le terrain du pas change d'objet (`Pas.terrain`) ; et l'écran qui
 * le joue au kit commun (`ouvrirLeRejeu`) : les coups (fente ou trait, touche, parade, esquive, Critique, sort), l'ordre
 * du round, la vitesse, le journal, les annonces et l'issue. Le combat est déjà joué : ce module ne fait que le montrer ;
 * le projet lui donne ses mots, son habillage et sa suite (`RejeuDuProjet`).
 */
import type { Coup, IssueDuCombat, Pas } from '../../src/hote/combat';
import { redigerLEntree } from '../../src/hote/journal';
import type { CombattantProjete } from '../../src/hote/projection';
import { cadre, esc, picto, plaque, portrait, ruban } from '../kit/kit';
import { cartouche, rang } from '../kit/figures';
import { dessinerLePlateau, ECHELLE_DES_FIGURINES, placeDuPion, type Habillage, type Plateau } from './plateau';
import { buste, figurine } from './figures';
import { mesureDesBlessures } from '../kit/fiche';

/** Le plateau dessiné dans chaque conteneur. */
const dessines = new WeakMap<HTMLElement, Plateau>();
const sourcesDesFigurines = new WeakMap<HTMLElement, string>();

/** Les pions d'un pas : chaque combattant posé, sauf la monture que son cavalier chevauche encore. */
export const pionsDu = (p: Pas): CombattantProjete[] => p.plateau.filter((c) => c.pos && !p.plateau.some((r) => r.id === c.cavalier && !r.horsCombat));

/** Le pion gît-il : tombé hors du combat (pas sorti de la rencontre), ou Inconscient ? */
export const gisant = (c: CombattantProjete): boolean => (c.horsCombat && !c.sorti) || c.etats.some((e) => e.id === 'inconscient');

function poserLaFigurine(el: HTMLElement, c: CombattantProjete): void {
  const dessin = figurine(c, c.camp === 'heros' ? 'heros' : 'ennemi');
  if (sourcesDesFigurines.get(el) === dessin) return;
  const svg = el.querySelector(':scope > svg.figurine');
  if (svg) svg.outerHTML = dessin;
  else el.insertAdjacentHTML('afterbegin', dessin);
  sourcesDesFigurines.set(el, dessin);
}

/** Pose le pas `pas` dans le conteneur `conteneur` (un `.plateau`), habillé de `habillage` : son plateau, redessiné si
 *  le terrain a changé, puis chaque pion à sa case (`data-id`, `data-px`/`data-py` : son centre au sol), créé à sa
 *  première pose, retiré quand le pas ne le montre plus, avec son nom en bulle, sa jauge de Blessures et sa marque
 *  d'actif ; rend le plateau posé. */
export function poserLePas(conteneur: HTMLElement, pas: Pas, habillage?: Habillage): Plateau {
  let plateau = dessines.get(conteneur);
  if (plateau?.terrain !== pas.terrain) {
    plateau = dessinerLePlateau(pas.terrain, habillage);
    dessines.set(conteneur, plateau);
    const sol = conteneur.querySelector(':scope > .plateau-sol');
    if (sol) sol.outerHTML = plateau.svg;
    else conteneur.innerHTML = `${plateau.svg}<div class="pions"></div>`;
  }
  const calque = conteneur.querySelector<HTMLElement>(':scope > .pions')!;
  const pions = pionsDu(pas);
  for (const el of calque.querySelectorAll<HTMLElement>(':scope > .pion')) if (!pions.some((c) => c.id === el.dataset.id)) el.remove();
  for (const c of pions) {
    let el = calque.querySelector<HTMLElement>(`:scope > .pion[data-id="${CSS.escape(c.id)}"]`);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = c.id;
      el.className = `pion camp-${c.camp}`;
      calque.append(el);
    }
    poserLaFigurine(el, c);
    const [x, y] = c.pos!;
    const place = placeDuPion(plateau, x, y, c.empreinte);
    el.dataset.px = String(place.px);
    el.dataset.py = String(place.py);
    el.style.left = `${place.gauche}px`;
    el.style.top = `${place.haut}px`;
    el.style.zIndex = String(place.rang);
    el.style.setProperty('--s', String(place.echelle));
    el.classList.toggle('gisant', gisant(c));
    el.classList.toggle('sorti', c.sorti);
    el.classList.toggle('actif', c.id === pas.actif);
    el.dataset.bulle = c.nom;
    el.style.setProperty('--haut', `${(c.forme?.corps ? 46 : 74) * (c.forme?.echelle ?? 1) + 14}px`);
    if (!el.querySelector('.pv-fig')) el.insertAdjacentHTML('beforeend', '<span class="pv-fig"><i></i></span>');
    el.querySelector<HTMLElement>('.pv-fig i')!.style.width = `${(100 * Math.max(0, c.pb[0])) / Math.max(1, c.pb[1])}%`;
  }
  return plateau;
}

// ─── L'écran du rejeu ─────────────────────────────────────────────────────────────────────────────────────────

/** Ce que le projet donne au rejeu de l'`issue` : `suite`, ce que l'issue laisse (le butin), dit sous sa bannière ;
 *  `fin`, qui reprend la main ; l'`habillage` du plateau ; les dessins du cartouche et du bouton du journal
 *  (`icones`) ; ses libellés d'un État porté et d'un sort ; `gloser`, ses bulles sur une ligne du journal. */
export interface RejeuDuProjet {
  issue: IssueDuCombat;
  suite: string;
  fin: () => void;
  habillage: Habillage;
  icones: { combat: string; journal: string };
  libelleDEtat: (id: string, valeur: number) => string;
  nomDeSort: (id: string) => string;
  gloser: (el: HTMLElement) => void;
}

/** Le rejeu ouvert : ce que le projet a donné, le pas posé, la vitesse, le minuteur du pas suivant et tous ses minuteurs
 *  en vol (`differer`), que `arreterLesMinuteurs` annule ensemble. */
let rejeu: (RejeuDuProjet & { scene: HTMLElement; i: number; vitesse: number; minuteur: number; minuteurs: Set<number> }) | null = null;
/** La scène et le plateau du dernier rejeu, que `mettreALEchelle` cadre encore après sa fermeture. */
let scene: HTMLElement | null = null;
let plateau: Plateau | null = null;

const $ = <T extends HTMLElement>(sel: string) => scene!.querySelector(sel) as T;

/** Un pion du plateau : un combattant projeté posé sur une case (`CombattantProjete`), gisant s'il est hors du combat
 *  ou Inconscient. */
interface PionDuPlateau extends Pick<CombattantProjete, 'portee' | 'forme'> {
  id: string;
  label: string;
  camp: 'heros' | 'ennemi';
  pv: number;
  max: number;
  x: number;
  y: number;
  hors: boolean;
}

/** Les pions du plateau d'un pas, du camp des héros ou de leurs adversaires. */
function pionsDuPlateau(p: Pas): PionDuPlateau[] {
  return pionsDu(p).map((c) => ({
    id: c.id, label: c.nom, camp: c.camp === 'heros' ? 'heros' : 'ennemi', pv: Math.max(0, c.pb[0]), max: c.pb[1],
    x: c.pos![0], y: c.pos![1], hors: gisant(c), portee: c.portee, forme: c.forme,
  }));
}

/** Ce que le rejeu annonce d'un coup d'arme porté sur une figure de son propre camp (`allie`), `null` pour tout autre
 *  coup : le fait (`flash`, s'il touche), et pour ruban la ligne rédigée de ce coup, seule à en dire la cause (tir
 *  dévié…). */
export function annonceDuCoupSurUnAllie(c: Coup, allie: boolean): { flash: string | null; ruban: string } | null {
  const ruban = c.coup && redigerLEntree(c.coup);
  if (!allie || c.genre === 'spell' || c.de === c.vers || !ruban) return null;
  return { flash: c.touche ? 'Touche un allié !' : null, ruban };
}

/** L'échelle du plateau du rejeu (`cadrerLePlateau`). */
export function mettreALEchelle() {
  const cadrePlateau = scene?.querySelector<HTMLElement>('.plateau-cadre');
  if (cadrePlateau && plateau) cadrerLePlateau(cadrePlateau, plateau);
}

/** L'échelle du plateau `plateau` dans son cadre `cadrePlateau` : il tient dans l'écran sur un bureau ; sur un écran
 *  étroit, il garde une taille lisible et défile. */
export function cadrerLePlateau(cadrePlateau: HTMLElement, plateau: Plateau) {
  const { x, y, largeur, hauteur } = plateau.cadrage;
  const dispo = Math.max(240, window.innerHeight - 290);
  const k = Math.max(0.62 / ECHELLE_DES_FIGURINES, Math.min(1.25 / ECHELLE_DES_FIGURINES, (window.innerWidth - 32) / largeur, dispo / hauteur));
  cadrePlateau.style.setProperty('--k', String(k));
  cadrePlateau.style.width = `${largeur * k}px`;
  cadrePlateau.style.height = `${hauteur * k}px`;
  cadrePlateau.querySelector<HTMLElement>('.plateau')!.style.transform = `scale(${k}) translate(${-x}px, ${-y}px)`;
}

/** Pose un minuteur tenu par le rejeu ouvert : `f` jouée dans `ms` millisecondes, sauf si `arreterLesMinuteurs` passe
 *  avant. */
function differer(f: () => void, ms: number): number {
  const enVol = rejeu!.minuteurs;
  const id = window.setTimeout(() => {
    enVol.delete(id);
    f();
  }, ms);
  enVol.add(id);
  return id;
}

/** Annule tous les minuteurs du rejeu ouvert, pas suivant et animations, et retire les traces des animations coupées. */
function arreterLesMinuteurs() {
  for (const id of rejeu!.minuteurs) clearTimeout(id);
  rejeu!.minuteurs.clear();
  rejeu!.scene.querySelectorAll('.flottant, .trait').forEach((el) => el.remove());
  rejeu!.scene.querySelectorAll('.cible').forEach((el) => el.classList.remove('cible'));
}

/** Ouvre dans `ecran` le rejeu que le projet donne (`RejeuDuProjet`), à la place du rejeu encore ouvert. */
export function ouvrirLeRejeu(ecran: HTMLElement, o: RejeuDuProjet) {
  if (rejeu) arreterLesMinuteurs();
  scene = ecran;
  ecran.hidden = false;
  ecran.innerHTML = `<div class="combat-ecran">
    <header class="combat-tete">
      ${cartouche({ icone: o.icones.combat, nom: 'Combat', sous: '<span id="round">Round 1</span>', taille: 'titre' })}
      <ol class="ordre" aria-label="Ordre du round"></ol>
      <div class="vitesse" role="group" aria-label="Vitesse">${[1, 2, 4].map((v) => `<button type="button" class="plaque petite laiton${v === 1 ? ' armee' : ''}" data-v="${v}"><div>×${v}</div></button>`).join('')}<button type="button" class="plaque petite laiton" data-v="0"><div>Passer</div></button></div>
    </header>
    <div class="tour" id="tour" aria-live="polite"></div>
    <div class="champ"><div class="plateau-cadre"><div class="plateau"></div></div></div>
    <div class="combat-pied">
      ${cadre(`<button type="button" class="agrandir-journal" data-j aria-pressed="false" data-bulle="Agrandir ou réduire le journal">${picto(o.icones.journal, 16)}</button><ol class="journal"></ol>`, { fond: 'parchemin', classe: 'panneau-journal' })}
      <div class="rang-heros vivant"></div>
    </div>
    <div class="issue-place" id="combat-fin-place"></div>
  </div>`;
  rejeu = { ...o, scene: ecran, i: 0, vitesse: 1, minuteur: 0, minuteurs: new Set() };
  poserLePasDuRejeu(o.issue.pas[0]);
  mettreALEchelle();
  planifier();
}

/** La durée d'un pas : le temps de ses coups, un mouvement, ou un battement bref. */
function dureeDuPas(p: Pas, avant: Pas | null): number {
  const bouge = !!avant && pionsDuPlateau(p).some((q) => { const a = pionsDuPlateau(avant).find((x) => x.id === q.id); return a && (a.x !== q.x || a.y !== q.y); });
  const base = p.coups.length ? 380 + p.coups.length * 720 : bouge ? 520 : p.etats.length ? 520 : p.actif !== avant?.actif ? 420 : 160;
  return base / (rejeu?.vitesse ?? 1);
}

function planifier() {
  const r = rejeu!;
  clearTimeout(r.minuteur);
  r.minuteurs.delete(r.minuteur);
  if (r.i >= r.issue.pas.length - 1) return terminerLeRejeu();
  const p = r.issue.pas[r.i];
  r.minuteur = differer(() => {
    r.i++;
    poserLePasDuRejeu(r.issue.pas[r.i]);
    planifier();
  }, dureeDuPas(p, r.issue.pas[r.i - 1] ?? null));
}

/** Joue une animation de pion : efface les autres, la pose, la retire à sa fin. */
function animer(el: HTMLElement, classe: 'fente' | 'tire' | 'frappe' | 'esquive') {
  el.classList.remove('fente', 'tire', 'frappe', 'esquive');
  void el.offsetWidth;
  el.classList.add(classe);
  el.addEventListener('animationend', () => el.classList.remove(classe), { once: true });
}

const figureDe = (id: string) => scene!.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(id)}"]`);

function flotter(el: HTMLElement | null, texte: string, genre: string) {
  if (!el) return;
  const f = document.createElement('span');
  f.className = `flottant ${genre}`;
  f.textContent = texte;
  el.append(f);
  differer(() => f.remove(), 1500);
}

/** Un coup : la fente ou le trait, puis l'impact et son issue, écrite. */
function jouerLeCoup(c: Coup, vitesse: number, nomDeSort: RejeuDuProjet['nomDeSort']) {
  const de = figureDe(c.de);
  const vers = figureDe(c.vers);
  if (!de || !vers) return;
  const pos = (el: HTMLElement) => [Number(el.dataset.px), Number(el.dataset.py)];
  const [x0, y0] = pos(de);
  const [x1, y1] = pos(vers);
  const impact = 300 / vitesse;
  const allie = de.classList.contains('camp-ennemi') === vers.classList.contains('camp-ennemi');
  const annonce = annonceDuCoupSurUnAllie(c, allie);
  if (annonce) {
    if (annonce.flash) flotter(de, annonce.flash, 'sur-allie');
    $('#tour').innerHTML = ruban(esc(annonce.ruban));
  }
  vers.classList.add('cible');
  differer(() => vers.classList.remove('cible'), impact + 500 / vitesse);
  if (c.genre === 'distance' || c.genre === 'spell') {
    const t = document.createElement('i');
    t.className = `trait ${c.genre}`;
    t.style.cssText = `left:${x0}px;top:${y0 - 50}px;--dx:${x1 - x0}px;--dy:${y1 - y0}px;--duree:${impact}ms;--angle:${Math.atan2(y1 - y0, x1 - x0)}rad`;
    de.parentElement!.append(t);
    differer(() => t.remove(), impact + 60);
    animer(de, 'tire');
  } else {
    const n = Math.hypot(x1 - x0, y1 - y0) || 1;
    de.style.setProperty('--fx', `${((x1 - x0) / n) * 26}px`);
    de.style.setProperty('--fy', `${((y1 - y0) / n) * 26}px`);
    de.style.setProperty('--duree', `${560 / vitesse}ms`);
    animer(de, 'fente');
  }
  differer(() => {
    if (c.touche && allie && c.genre === 'spell') {
      flotter(vers, c.sort ? nomDeSort(c.sort) : 'Sort', 'etat');
    } else if (c.touche) {
      animer(vers, 'frappe');
      flotter(vers, c.blessures ? `−${c.blessures}` : 'Touché', c.critique ? 'degat critique' : 'degat');
      if (c.critique) differer(() => flotter(vers, 'Critique !', 'critique-mot'), 120);
    } else if (c.genre === 'spell') {
      flotter(de, 'Échec', 'evite');
    } else {
      flotter(vers, c.defense === 'parade' ? 'Paré' : c.defense === 'esquive' ? 'Esquivé' : 'Raté', 'evite');
      animer(vers, 'esquive');
    }
  }, impact);
}

/** Pose un pas du rejeu ouvert (`poserLePas`) ; `anime` faux le pose sans jouer ses coups (« Passer »). */
function poserLePasDuRejeu(p: Pas, anime = true) {
  const r = rejeu!;
  const pions = pionsDuPlateau(p);
  const vitesse = r.vitesse;
  plateau = poserLePas($('.plateau'), p, r.habillage);
  if (anime) {
    p.coups.forEach((c, k) => differer(() => jouerLeCoup(c, vitesse, r.nomDeSort), (k * 720) / vitesse));
    const apres = (p.coups.length * 720 + 200) / vitesse;
    p.etats.forEach((e, k) => differer(() => flotter(figureDe(e.porteur), r.libelleDEtat(e.etat, 1), 'etat'), apres + k * 160));
  }
  const actif = pions.find((q) => q.id === p.actif);
  const champ = $('.champ');
  if (actif && champ && champ.scrollWidth > champ.clientWidth) {
    const k = Number($('.plateau-cadre')?.style.getPropertyValue('--k')) || 1;
    champ.scrollTo({ left: (Number(figureDe(actif.id)!.dataset.px) - plateau.cadrage.x) * k - champ.clientWidth / 2, behavior: anime ? 'smooth' : 'auto' });
  }
  $('#round').textContent = `Round ${p.round}`;
  $('#tour').innerHTML = actif ? ruban(`${actif.camp === 'heros' ? 'Au tour de' : 'Tour adverse :'} ${esc(actif.label)}`) : '';
  $('#tour').className = `tour ${actif?.camp ?? ''}`;
  const parId = new Map(pions.map((q) => [q.id, q]));
  $('.ordre').innerHTML = p.ordre.map((id) => parId.get(id)).filter((q): q is PionDuPlateau => !!q).map((q) => {
    return `<li class="${q.id === p.actif ? 'actif' : ''}${q.hors ? ' hors' : ''}" data-bulle="${esc(q.label)}">${portrait(buste(q, q.camp), q.camp, { taille: 'petit' })}</li>`;
  }).join('');
  $('.rang-heros').innerHTML = pions.filter((q) => q.camp === 'heros').map((q) => rang({
    portrait: portrait(buste(q, q.camp), 'heros', { taille: 'moyen', choisi: q.id === p.actif }), nom: esc(q.label), gothique: 'petit', corps: mesureDesBlessures(q.pv, q.max), classe: q.hors ? 'hors' : '',
  })).join('');
  const j = $('.journal');
  for (const l of p.journal.flatMap((e) => redigerLEntree(e) ?? [])) {
    const li = document.createElement('li');
    li.textContent = l;
    if (/Victoire|Défaite/.test(l)) li.className = 'fort';
    else if (/CRITIQUE|hors de combat|s'effondre/.test(l)) li.className = 'rouge';
    j.append(li);
    r.gloser(li);
  }
  j.scrollTop = j.scrollHeight;
}

function terminerLeRejeu() {
  const place = $('#combat-fin-place');
  if (!place || place.innerHTML || !rejeu) return;
  const victoire = rejeu.issue.issue === 'victoire';
  place.innerHTML = `<div class="banniere-issue ${victoire ? 'victoire' : 'defaite'}"><span class="gothique">${victoire ? 'Victoire' : rejeu.issue.issue === 'defaite' ? 'Déroute' : 'Le combat s’enlise'}</span></div>${rejeu.suite ? `<p class="suite-issue">${esc(rejeu.suite)}</p>` : ''}${plaque('Continuer', 'id="combat-fin"', { armee: true, taille: 'appel' })}`;
  $('#combat-fin').focus();
}

/** Pose le dernier pas sans jouer ses coups, et l'issue. */
function passer() {
  if (!rejeu) return;
  arreterLesMinuteurs();
  for (let i = rejeu.i + 1; i < rejeu.issue.pas.length; i++) poserLePasDuRejeu(rejeu.issue.pas[i], false);
  rejeu.i = rejeu.issue.pas.length - 1;
  terminerLeRejeu();
}

/** Ferme le rejeu depuis son issue ; avant elle, y saute (« Échap » ne fait jamais manquer l'issue). */
export function fermerLeRejeu() {
  if (!rejeu) return;
  if (!$('#combat-fin-place').innerHTML) return passer();
  arreterLesMinuteurs();
  const { fin, scene: ecran } = rejeu;
  rejeu = null;
  ecran.hidden = true;
  fin();
}

/** Les clics propres au rejeu (vitesse, « Passer », fin, journal agrandi) ; vrai s'il en a traité un. */
export function cliquerDansLeRejeu(cible: Element): boolean {
  const v = cible.closest<HTMLElement>('[data-v]');
  if (v && rejeu) {
    const n = Number(v.dataset.v);
    if (n === 0) passer();
    else {
      rejeu.vitesse = n;
      rejeu.scene.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('armee', b === v));
      planifier();
    }
    return true;
  }
  if (cible.closest('#combat-fin')) { fermerLeRejeu(); return true; }
  const j = cible.closest<HTMLElement>('[data-j]');
  if (j) {
    const ouvert = j.closest('.panneau-journal')!.classList.toggle('ouvert');
    j.setAttribute('aria-pressed', String(ouvert));
    const liste = j.closest('.panneau-journal')!.querySelector<HTMLElement>('.journal')!;
    liste.scrollTop = liste.scrollHeight;
    return true;
  }
  return false;
}

/** Un rejeu est-il ouvert ? */
export const rejeuOuvert = (): boolean => rejeu !== null;
