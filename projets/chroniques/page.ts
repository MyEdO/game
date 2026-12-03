/** La page d'observation du projet chroniques : une partie ouverte à la graine 1, sa carte du monde (`dessinerLaCarte`),
 *  ses symboles dessinés par le registre des motifs, que l'on rapproche, éloigne et déplace (boutons, molette, clavier,
 *  glisser), sa date impériale, et le temps qu'on laisse passer d'une heure, d'un jour ou d'une semaine (`laisserPasser`).
 *  MyEdO/game#5651 */
import { bornerLaVue, dessinerLaCarte, viewBoxDeLaVue, type MondeAMontrer, type VueDeLaCarte } from '../../hotes/pions/carte';
import { cadre, esc, plaque } from '../../hotes/kit/kit';
import { CADRE_DES_MOTIFS, DESSINS_DES_MOTIFS } from '../../src/noyau';
import { jourImperial, laisserPasser, ouvrir, projeterLaPartie } from './partie';

/** Chaque pas du temps qu'offre la page, par son libellé, en minutes. */
const PAS_DU_TEMPS: readonly (readonly [string, number])[] = [['Une heure', 60], ['Un jour', 24 * 60], ['Une semaine', 7 * 24 * 60]];
/** Les dessins des symboles, du registre des motifs. */
const MOTIFS = { ...CADRE_DES_MOTIFS, dessins: DESSINS_DES_MOTIFS };
/** Le pas d'une flèche du clavier, en part de la fenêtre montrée. */
const PAS_DU_CLAVIER = 0.1;
/** Chaque flèche du clavier et le sens où elle déplace la fenêtre. */
const FLECHES: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Les boutons du zoom de la vue `vue` du plan `monde`, chacun fermé à sa borne. */
const boutonsDuZoom = (monde: MondeAMontrer, vue: VueDeLaCarte): string =>
  plaque('+', 'data-zoom="1" aria-label="Rapprocher"', { taille: 'petite', fermee: vue.niveau === monde.niveaux.length - 1 })
  + plaque('−', 'data-zoom="-1" aria-label="Éloigner"', { taille: 'petite', fermee: vue.niveau === 0 });

/** Ouvre la partie et la dessine sous `#chroniques`, redessinée à chaque pas du temps ; la vue de la carte survit au pas
 *  du temps, et se perd au rechargement. */
function demarrer(): void {
  const racine = document.getElementById('chroniques')!;
  const o = ouvrir(1);
  let monde: MondeAMontrer | null = null;
  let vue: VueDeLaCarte = { niveau: 0, centre: { x: 0.5, y: 0.5 } };
  const carte = () => racine.querySelector<HTMLElement>('.vue-de-la-carte');
  const svg = () => racine.querySelector<SVGSVGElement>('svg.carte-du-monde');
  /** La fenêtre montrée (la `viewBox` du `<svg>`), en fractions du plan `m`, et la boîte du `<svg>` à l'écran. */
  const fenetre = (m: MondeAMontrer) => {
    const s = svg()!;
    const { x, y, width, height } = s.viewBox.baseVal;
    return { x: x / m.cadre.w, y: y / m.cadre.h, largeur: width / m.cadre.w, hauteur: height / m.cadre.h, ecran: s.getBoundingClientRect() };
  };
  /** Le point du plan sous le pointeur `(clientX, clientY)`, en fractions du plan. */
  const sousLePointeur = (m: MondeAMontrer, clientX: number, clientY: number) => {
    const f = fenetre(m);
    return { x: f.x + ((clientX - f.ecran.left) / f.ecran.width) * f.largeur, y: f.y + ((clientY - f.ecran.top) / f.ecran.height) * f.hauteur };
  };
  /** Déplace la fenêtre au centre `centre` : seule la `viewBox` change. */
  const deplacer = (m: MondeAMontrer, centre: VueDeLaCarte['centre']) => {
    vue = bornerLaVue(m, { ...vue, centre });
    svg()!.setAttribute('viewBox', viewBoxDeLaVue(m, vue));
  };
  /** Passe au niveau voisin `pas`, en gardant fixe le point `p` du plan : seuls le `<svg>` et les boutons du zoom se
   *  redessinent, le focus reste. */
  const zoomer = (m: MondeAMontrer, pas: number, p = vue.centre) => {
    const niveau = Math.max(0, Math.min(m.niveaux.length - 1, vue.niveau + pas));
    if (niveau === vue.niveau) return;
    const r = m.niveaux[vue.niveau] / m.niveaux[niveau];
    vue = bornerLaVue(m, { niveau, centre: { x: p.x + (vue.centre.x - p.x) * r, y: p.y + (vue.centre.y - p.y) * r } });
    const focus = (document.activeElement as HTMLElement | null)?.dataset.zoom;
    svg()!.outerHTML = dessinerLaCarte(m, MOTIFS, vue);
    racine.querySelector('.zoom')!.innerHTML = boutonsDuZoom(m, vue);
    if (focus) racine.querySelector<HTMLButtonElement>(`[data-zoom="${focus}"]:not([disabled])`)?.focus();
  };
  const dessiner = (): void => {
    const p = projeterLaPartie(o);
    monde = p.monde;
    const { date } = p.temps;
    const heure = `${String(date.hour).padStart(2, '0')}:${String(date.minute).padStart(2, '0')}`;
    const gestes = PAS_DU_TEMPS.map(([libelle, minutes]) => plaque(esc(libelle), `data-minutes="${minutes}"`, { taille: 'petite' })).join('');
    if (monde) vue = bornerLaVue(monde, vue);
    const laCarte = monde
      ? `<div class="vue-de-la-carte" tabindex="0" aria-label="Carte du monde : flèches pour la déplacer, + et − pour la rapprocher ou l’éloigner">${dessinerLaCarte(monde, MOTIFS, vue)}</div><div class="zoom">${boutonsDuZoom(monde, vue)}</div>`
      : '';
    racine.innerHTML = cadre(
      `<p class="date">${esc(jourImperial(date))} · ${heure}</p><div class="pas-du-temps">${gestes}</div>${laCarte}`,
      { ruban: 'Chroniques du Reikland', classe: 'observation' },
    );
  };
  racine.addEventListener('click', (e) => {
    const cible = e.target as Element;
    const zoom = cible.closest<HTMLElement>('[data-zoom]');
    if (zoom && monde) return zoomer(monde, Number(zoom.dataset.zoom));
    const bouton = cible.closest<HTMLElement>('[data-minutes]');
    if (!bouton) return;
    laisserPasser(o, Number(bouton.dataset.minutes));
    dessiner();
  });
  racine.addEventListener('keydown', (e) => {
    if (!monde || e.target !== carte()) return;
    const fleche = FLECHES[e.key];
    const pas = { '+': 1, '=': 1, '-': -1, '−': -1 }[e.key];
    if (!fleche && pas === undefined) return;
    e.preventDefault();
    if (pas !== undefined) return zoomer(monde, pas);
    const f = fenetre(monde);
    deplacer(monde, { x: vue.centre.x + fleche[0] * PAS_DU_CLAVIER * f.largeur, y: vue.centre.y + fleche[1] * PAS_DU_CLAVIER * f.hauteur });
  });
  racine.addEventListener('wheel', (e) => {
    if (!monde || !carte()?.contains(e.target as Node)) return;
    e.preventDefault();
    if (e.deltaY) zoomer(monde, e.deltaY < 0 ? 1 : -1, sousLePointeur(monde, e.clientX, e.clientY));
  }, { passive: false });
  let glisse: { x: number; y: number } | null = null;
  racine.addEventListener('pointerdown', (e) => {
    const c = carte();
    if (!c?.contains(e.target as Node)) return;
    c.setPointerCapture(e.pointerId);
    glisse = { x: e.clientX, y: e.clientY };
  });
  racine.addEventListener('pointermove', (e) => {
    if (!glisse || !monde) return;
    const f = fenetre(monde);
    deplacer(monde, { x: vue.centre.x - ((e.clientX - glisse.x) / f.ecran.width) * f.largeur, y: vue.centre.y - ((e.clientY - glisse.y) / f.ecran.height) * f.hauteur });
    glisse = { x: e.clientX, y: e.clientY };
  });
  const lacher = () => { glisse = null; };
  racine.addEventListener('pointerup', lacher);
  racine.addEventListener('pointercancel', lacher);
  dessiner();
}

if (import.meta.main) demarrer();
