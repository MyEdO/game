/** La page d'observation du projet chroniques : une partie ouverte à la graine 1, sa carte du monde (`dessinerLaCarte`),
 *  ses symboles dessinés par le registre des motifs, que l'on rapproche, éloigne et déplace (boutons, molette, clavier,
 *  glisser), sa date impériale et son tour, que « Tour suivant » joue (`jouerLeTour`), chaque rencontre jouée dans la
 *  session, que « Revoir le combat » rejoue (`ouvrirLeRejeu`), et la chronique de chaque tour joué dans la session, ses
 *  faits du tour rédigés (`redigerLEntree`). MyEdO/game#5651, MyEdO/game#5585 */
import { bornerLaVue, dessinerLaCarte, viewBoxDeLaVue, type MondeAMontrer, type VueDeLaCarte } from '../../hotes/pions/carte';
import { cliquerDansLeRejeu, ouvrirLeRejeu, rejeuOuvert } from '../../hotes/pions/rejeu';
import { cadre, esc, plaque } from '../../hotes/kit/kit';
import { glose } from '../../hotes/kit/textes';
import { ligneDeListe, puce } from '../../hotes/kit/listes';
import type { PartieAuGroupe } from '../../src/hote/partie';
import { redigerLEntree } from '../../src/hote/journal';
import type { RencontreJouee } from '../../src/hote/tour';
import { CADRE_DES_MOTIFS, DESSINS_DES_MOTIFS, ICON_DEFS, placeById, refLabel, texteDeLEtat, type EntreeDuJournal } from '../../src/noyau';
import { jourImperial, jouerLeTour, ouvrir, projeterLaPartie } from './partie';

/** Une rencontre jouée dans la session, au tour `numero`. */
interface RencontreDuTour { numero: number; jouee: RencontreJouee }
/** Les faits du tour `numero` joué dans la session (`sorte: 'tour'`), pris au journal de ses appels au monde. */
interface ChroniqueDuTour { numero: number; faits: EntreeDuJournal[] }

/** Où se tient la rencontre `r` de la partie `o` : son lieu, ou les deux bouts de sa route. */
function ouSeTient(o: PartieAuGroupe, r: RencontreJouee): string {
  const carte = o.partie.etat().worldMap!;
  if ('lieu' in r) return placeById(carte, r.lieu.lieu)!.label;
  const route = carte.routes.find((x) => x.id === r.route)!;
  return `${placeById(carte, route.a.id)!.label} – ${placeById(carte, route.b.id)!.label}`;
}

/** Les compagnies de la rencontre `r` de la partie `o`, par leur nom. */
const compagniesDe = (o: PartieAuGroupe, r: RencontreJouee): string =>
  r.rapport.compagnies.map(({ id }) => o.partie.etat().compagnies.find((c) => c.id === id)!.label).join(' contre ');

/** La liste des rencontres `rencontres` de la partie `o`, la dernière en tête, chacune que l'on revoit par son rang. */
const listeDesRencontres = (o: PartieAuGroupe, rencontres: readonly RencontreDuTour[]): string =>
  cadre(
    rencontres.length
      ? rencontres.map(({ numero, jouee }, i) => ligneDeListe({
        marque: puce(), nom: esc(`Tour ${numero} · ${ouSeTient(o, jouee)}`), precision: esc(compagniesDe(o, jouee)),
        fin: plaque('Revoir le combat', `data-revoir="${i}"`, { taille: 'petite' }),
      })).reverse().join('')
      : '<p class="aucune">Aucune rencontre jouée.</p>',
    { ruban: 'Rencontres', classe: 'rencontres' },
  );

/** La chronique des tours `tours`, le dernier en tête, chacun ses faits rédigés (`redigerLEntree`). */
const chronique = (tours: readonly ChroniqueDuTour[]): string =>
  cadre(
    tours.length
      ? tours.map(({ numero, faits }) => `<section class="tour-de-la-chronique"><p class="numero">Tour ${numero}</p><ol>${
        faits.flatMap((e) => { const texte = redigerLEntree(e); return texte === null ? [] : [`<li>${esc(texte)}</li>`]; }).join('')
      }</ol></section>`).reverse().join('')
      : '<p class="aucune">Aucun tour joué.</p>',
    { ruban: 'Chronique', classe: 'chronique' },
  );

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

/** Ouvre la partie et la dessine sous `page`, redessinée à chaque tour ; la vue de la carte survit au tour, et se perd au
 *  rechargement, comme les rencontres jouées et la chronique. */
export function demarrer(page: HTMLElement): void {
  page.innerHTML = '<div class="observation-place"></div><div class="combat" hidden></div>';
  const racine = page.querySelector<HTMLElement>('.observation-place')!;
  const combat = page.querySelector<HTMLElement>('.combat')!;
  const o = ouvrir(1);
  const rencontres: RencontreDuTour[] = [];
  const tours: ChroniqueDuTour[] = [];
  let refus: string | null = null;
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
    const numero = o.partie.etat().tourDeCampagne!.numero;
    if (monde) vue = bornerLaVue(monde, vue);
    const laCarte = monde
      ? `<div class="vue-de-la-carte" tabindex="0" aria-label="Carte du monde : flèches pour la déplacer, + et − pour la rapprocher ou l’éloigner">${dessinerLaCarte(monde, MOTIFS, vue)}</div><div class="zoom">${boutonsDuZoom(monde, vue)}</div>`
      : '';
    racine.innerHTML = cadre(
      `<p class="date">${esc(jourImperial(date))} · ${heure} · Tour ${numero}</p>`
      + `<div class="gestes-du-tour">${plaque('Tour suivant', 'data-tour', { taille: 'petite' })}</div>`
      + (refus ? `<div class="refus">${glose({ texte: esc(refus), variante: 'avertissement' })}</div>` : '')
      + `${laCarte}${listeDesRencontres(o, rencontres)}${chronique(tours)}`,
      { ruban: 'Chroniques du Reikland', classe: 'observation' },
    );
  };
  /** Joue le tour, garde ses rencontres jouées et ses faits du tour, puis redessine ; un tour refusé se dit en tête de la
   *  page. */
  const tourSuivant = (): void => {
    const numero = o.partie.etat().tourDeCampagne!.numero;
    refus = null;
    try {
      const { rencontres: jouees, journal } = jouerLeTour(o);
      for (const jouee of jouees) rencontres.push({ numero, jouee });
      tours.push({ numero, faits: journal.filter((e) => e.sorte === 'tour') });
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    dessiner();
  };
  combat.addEventListener('click', (e) => {
    if (rejeuOuvert()) cliquerDansLeRejeu(e.target as Element);
  });
  racine.addEventListener('click', (e) => {
    const cible = e.target as Element;
    const zoom = cible.closest<HTMLElement>('[data-zoom]');
    if (zoom && monde) return zoomer(monde, Number(zoom.dataset.zoom));
    if (cible.closest('[data-tour]')) return tourSuivant();
    const revoir = cible.closest<HTMLElement>('[data-revoir]');
    if (!revoir) return;
    ouvrirLeRejeu(combat, {
      issue: rencontres[Number(revoir.dataset.revoir)].jouee.combat, suite: '', fin: () => {}, habillage: {},
      icones: { combat: ICON_DEFS['action/attaquer'].svg, journal: ICON_DEFS['navigation/compendium'].svg },
      libelleDEtat: texteDeLEtat, nomDeSort: (id) => refLabel('spells', { id }), gloser: () => {},
    });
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

if (import.meta.main) demarrer(document.getElementById('chroniques')!);
