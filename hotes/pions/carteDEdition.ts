/** Le document carte et le plan d'un lieu dans la surface de l'éditeur. MyEdO/game#6789 */
import type { CalqueAffiche, ZonesDeLEditeur } from '../../src/hote/editeur';
import { dessinerLesElements, type DessinsDeLHote } from '../kit/elements';
import { esc } from '../kit/kit';
import { filet } from '../kit/listes';
import { titre } from '../kit/textes';
import { brancherLePointeur, monterLeZoom, planDeLEditeur, poserLaPlanche } from './surfaceDEdition';

type Carte = ZonesDeLEditeur['editeur.carte'];
type Plan = Carte[number];

interface Legende {
  titre?: string;
  routes?: readonly { id: string; km: number; from?: { id: string }; sea?: boolean }[];
}

/** La rose du plan de travail (outils/editeur.js, carteDeLEditeur). */
const ROSE = `<svg class="rose-des-vents" viewBox="-45 -66 90 112" aria-hidden="true">
  <g fill="none" stroke="var(--encre-2)" stroke-width="1.5">
    <circle r="34"/><path d="M0,-44L9,0L0,44L-9,0zM-44,0L0,-9L44,0L0,9z" fill="var(--parchemin-clair)"/>
    <path d="M0,-44L9,0H-9z" fill="var(--sepia)"/>
  </g><text y="-54" text-anchor="middle" font-family="Fell SC" font-size="14" fill="var(--sepia)">N</text>
</svg>`;

/** Les cartouches se placent dans le repère du décor, à l'écart des lieux et des noms déjà posés. */
function annoterLePlan(svg: SVGSVGElement, plan: Plan, routes: Legende['routes'], { largeur, hauteur }: DessinsDeLHote['decor']) {
  const lieux = plan.points.map((p) => ({ ...p, x: p.x * largeur, y: p.y * hauteur }));
  const pris = lieux.map(({ x, y }) => ({ x, y, l: 4, h: 4 }));
  const placer = (l: number, h: number, essais: [number, number][]) => {
    const places = essais.map(([x, y]) => ({
      x: Math.max(l / 2, Math.min(largeur - l / 2, x)),
      y: Math.max(h / 2, Math.min(hauteur - h / 2, y)), l, h,
    }));
    const libre = places.find((p) => !pris.some((q) =>
      2 * Math.abs(p.x - q.x) < l + q.l || 2 * Math.abs(p.y - q.y) < h + q.h));
    const place = libre ?? places[0];
    pris.push(place);
    return place;
  };
  const boite = (x: number, y: number, l: number, h: number) =>
    `<rect class="cartouche-du-plan" x="${x - l / 2}" y="${y - h / 2}" width="${l}" height="${h}" rx=".2"/>`;
  const marques = svg.querySelectorAll<SVGGElement>('g > g[data-id][data-ton]');
  lieux.forEach(({ x, y, ton, nom, bandeau, symbole }, i) => {
    if (!nom) return;
    const marque = marques[i];
    const choix = ton === 'alerte';
    const halo = choix ? `<circle class="halo-du-lieu" cx="${x}" cy="${y}" r="2.3"/>` : '';
    marque.insertAdjacentHTML('afterbegin', `${halo}<circle class="sceau-du-lieu" cx="${x}" cy="${y}" r="1.7"/>`);
    if (symbole) marque.querySelector('use')?.setAttribute('transform', `translate(${x} ${y}) scale(.65) translate(${-x} ${-y})`);
    else {
      const repere = marque.querySelector('circle:not([class])');
      repere?.insertAdjacentHTML('beforebegin', `<path class="poteau-du-lieu" transform="translate(${x} ${y})" d="M0 .95v-2M0 -.9h1.1l.3 .3-.3 .3H0"/>`);
      repere?.remove();
    }
    const texte = marque.querySelector('text')!;
    const l = Math.min(36, nom.length * .95 + 2.8);
    const gauche: [number, number] = [x - l / 2 - 2.6, y];
    const dessus: [number, number] = [x, y - 4.2];
    const dessous: [number, number] = [x, y + 4.2];
    const p = placer(l, 2.6, [bandeau ? dessus : choix ? dessous : gauche, gauche, dessus, dessous, [x + l / 2 + 2.6, y]]);
    texte.insertAdjacentHTML('beforebegin', boite(p.x, p.y, l, p.h));
    texte.setAttribute('x', String(p.x));
    texte.setAttribute('y', String(p.y + .5));
    if (nom.length > 34) {
      texte.setAttribute('textLength', String(l - 1));
      texte.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  });
  const point = new Map(lieux.map((p) => [p.id, p]));
  const distances = new Map(routes?.map((r) => [r.id, r]));
  const lignes = svg.querySelectorAll<SVGLineElement>('line[data-id][data-ton]');
  plan.traits.forEach(({ id, de, vers }, i) => {
    const r = distances.get(id);
    if (!r) return;
    const a = point.get(de)!;
    const b = point.get(vers)!;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    const sens = r.from ? (r.from.id === de ? 1 : -1) : 0;
    const fleche = !sens ? '' : (b.x - a.x) * sens >= 0 ? ' →' : ' ←';
    const nom = `${r.km} ${r.sea ? 'milles' : 'km'}${fleche}`;
    const l = nom.length * .78 + 2;
    const p = placer(l, 2.2, [[x + 2.6, y + 1.8], [x, y - 2], [x, y + 2], [x - 3, y - 2]]);
    lignes[i].parentElement!.insertAdjacentHTML('beforeend', `<g class="distance-du-plan">${boite(p.x, p.y, l, p.h)}<text x="${p.x}" y="${p.y + .42}">${esc(nom)}</text></g>`);
  });
}

/** MiseEnPage.MARGE_DU_PLAN, plan.gd _marge et _rapport. */
const MARGE_DU_PLAN = 28;
function placerLePlan(plan: Plan, el: HTMLElement, largeur: number, hauteur: number) {
  const marge = plan.noms ? 0 : MARGE_DU_PLAN;
  const libreX = Math.max(1, largeur - 2 * marge);
  const libreY = Math.max(1, hauteur - 2 * marge);
  const rapport = plan.cadre && (plan.cadre.w * plan.emprise.largeur) / (plan.cadre.h * plan.emprise.hauteur);
  const w = rapport ? Math.min(libreX, libreY * rapport) : libreX;
  const h = rapport ? Math.min(libreY, libreX / rapport) : libreY;
  el.style.width = `${100 * w / largeur}%`;
  el.style.height = `${100 * h / hauteur}%`;
}

/** Le SVG est exactement à la taille de l'emprise. Son rectangle suit le zoom et le défilement du champ. */
function pointSousLePlan(plan: Plan, svg: SVGSVGElement, ev: MouseEvent) {
  const { unites, emprise } = plan;
  const rect = svg.getBoundingClientRect();
  if (!unites || !rect.width || !rect.height) return null;
  const f = {
    x: (emprise.x + (ev.clientX - rect.left) / rect.width * emprise.largeur) * unites,
    y: (emprise.y + (ev.clientY - rect.top) / rect.height * emprise.hauteur) * unites,
  };
  return { case: { x: Math.floor(f.x), y: Math.floor(f.y) }, f };
}

/** Le champ et le cadre survivent à la reconstruction des éléments pendant un geste. */
export function monterLaCarteDEdition(surface: HTMLElement, dessins: DessinsDeLHote, jouer: (jeu: object) => void) {
  const carte = surface.ownerDocument.createElement('div');
  carte.className = 'carte-d-edition parchemin';
  carte.innerHTML = '<div class="champ-de-la-carte" data-zone="editeur.carte"><div class="cadre-de-la-carte"></div></div>';
  surface.append(carte);
  const champ = carte.querySelector<HTMLElement>('.champ-de-la-carte')!;
  const cadre = champ.querySelector<HTMLElement>('.cadre-de-la-carte')!;
  const { largeur: w, hauteur: h } = dessins.decor;
  let courant: { plan: Plan; element: HTMLElement; svg: SVGSVGElement } | undefined;
  const pointDe = (ev: MouseEvent) => courant ? pointSousLePlan(courant.plan, courant.svg, ev) : null;
  let debrancher: (() => void) | undefined;
  const zoom = monterLeZoom(carte, champ, dessins, { loin: 1, pres: 8 }, (k) => {
    cadre.style.width = cadre.style.height = `${k * 100}%`;
  });
  let dimensions = planDeLEditeur();
  const cadrer = () => {
    const { width, height } = champ.getBoundingClientRect();
    dimensions = width && height ? { x: 0, y: 0, largeur: width, hauteur: height } : planDeLEditeur();
    if (!courant) return;
    const { largeur, hauteur } = dimensions;
    placerLePlan(courant.plan, courant.element, largeur, hauteur);
    zoom.cadrer(1);
  };
  const fenetre = surface.ownerDocument.defaultView;
  fenetre?.addEventListener('resize', cadrer);
  const observation = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(cadrer);
  observation?.observe(champ);
  return {
    rendre(zone: Carte, calque?: CalqueAffiche | null, url?: string | null, legende: Legende = {}) {
      const [plan] = zone;
      carte.hidden = !plan;
      cadre.innerHTML = dessinerLesElements(zone, dessins);
      if (courant?.plan.id !== plan?.id) {
        debrancher?.();
        debrancher = plan ? brancherLePointeur(champ, pointDe, jouer) : undefined;
      }
      if (!plan) {
        courant = undefined;
        return;
      }
      const element = cadre.querySelector<HTMLElement>('[data-element="plan"]')!;
      const svg = element.querySelector<SVGSVGElement>('svg')!;
      const ouverture = !courant;
      courant = { plan, element, svg };
      const e = plan.emprise;
      svg.setAttribute('viewBox', `${e.x * w} ${e.y * h} ${e.largeur * w} ${e.hauteur * h}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      annoterLePlan(svg, plan, legende.routes, dessins.decor);
      const entete = legende.titre ? `<div class="titre-de-la-carte">${titre({ texte: esc(legende.titre) })}${filet()}</div>` : '';
      cadre.insertAdjacentHTML('beforeend', entete + ROSE);
      if (calque?.sur === 'carte' && url) {
        poserLaPlanche(svg, url, calque, (p) => [p.x * w, p.y * h]);
      }
      if (ouverture) cadrer();
      else placerLePlan(plan, element, dimensions.largeur, dimensions.hauteur);
    },
    fermer() {
      fenetre?.removeEventListener('resize', cadrer);
      observation?.disconnect();
      debrancher?.();
      zoom.fermer();
      carte.remove();
      courant = undefined;
    },
  };
}
