/** Le document carte et le plan d'un lieu dans la surface de l'éditeur. MyEdO/game#6789 */
import type { CalqueAffiche, ZonesDeLEditeur } from '../../src/hote/editeur/zones';
import { annoterLePlan, dessinerLesElements, ROSE, type Legende } from './elements';
import type { DessinsDeLHote } from '../kit/elements';
import { esc } from '../kit/kit';
import { filet } from './primitives';
import { titre } from './primitives';
import { brancherLePointeur, monterLeZoom, planDeLEditeur, poserLaPlanche } from '../pions/surfaceDEdition';

type Carte = ZonesDeLEditeur['editeur.carte'];
type Plan = Carte[number];

/** La marge du plan dans son cadre, en pixels, quand il ne porte aucun nom. */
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
