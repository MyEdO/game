/**
 * LE PLAN DE LA CITÉ VUE DU CAMP (MyEdO/game#7875), derrière ce que le kit en dit (`citeDeScene`) : le sol de la carte, l'ombre qui s'épaissit
 * loin du camp, puis les lieux (`lieuxDeLaCite`). Il s'ouvre centré sur le camp ; un glisser le déplace, la molette ou deux doigts le
 * rapprochent, jusqu'à montrer toute la cité. Chaque nom se range autour de son point, à l'écart des autres et de ce qui se lit devant.
 */
import { motifsDesPlans } from '../../src/hote/elements';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { reconnaitreLesGestes } from '../kit/gestes';
import type { VueDesLieuxDeLaCite } from '../kit/citeDeScene';
import { poserLEcran } from '../kit/pose';
import { mettreEnForme } from '../kit/survols';
import { dessinerLeSol, type MondeAMontrer } from './carte';

/** La largeur du plan à l'ouverture, en cotes d'un écran de 1920 ; le rapport d'un cran, et combien de fois l'ouverture au plus près, si les lieux offerts y tiennent. */
const VUE = { largeur: 2917, cran: 1.25, pres: 2 };
/** Où le camp se tient dans l'écran, en parts : au large du panneau à droite, ou au-dessus du sien sur un écran debout. */
const CENTRE = { couche: { x: 0.47, y: 0.53 }, debout: { x: 0.5, y: 0.34 } };
/** Vu du camp, un lieu offert se tient à `bord` au moins du bord de l'écran, en part de ses côtés, au large de ce qui s'y lit : la vue recule pour cela jusqu'à `recul`,
 *  au-delà pour le plus proche seul, et ne s'approche pas plus. */
const TIENT = { bord: { couche: { gauche: 0.06, droite: 0.36, haut: 0.15, bas: 0.22 }, debout: { gauche: 0.13, droite: 0.13, haut: 0.16, bas: 0.55 } }, recul: 0.62 };
/** L'ombre : son rayon au moins, en part de la largeur du plan, et ce dont elle dépasse le lieu offert le plus loin. */
const OMBRE = { rayon: 0.257, dela: 1.9 };
/** Le corps du texte de la scène, en cotes : ce qui en rend l'unité (`--u` de `piecesDeScene.css`). */
export const CORPS = 21;
/** L'air autour d'un nom, en pixels. */
const AIR = 3;
/** Ce que coûte à un nom ce qui en sort de l'écran, pour un recouvrement de même aire ; combien de fois les noms se reprennent. */
const COUPE = 3, REPRISES = 3;
/** Où un nom se range autour de son point, dans l'ordre. */
const PLACES = ['bas', 'haut', 'droite', 'gauche'] as const;

interface Cadre { x: number; y: number; l: number; h: number }
const empiete = (a: Cadre, b: Cadre): number => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Monte le plan sous `racine`, derrière `pose` ; `devant` : ce qui s'y lit, que les noms évitent. */
export function monterLeFondDeLaCite(racine: HTMLElement, pose: HTMLElement, devant: string, dessins: DessinsDeLHote) {
  const boite = (classe: string) => Object.assign(document.createElement('div'), { className: classe });
  const [fond, sol, ombre, lieux] = [boite('gs-cite-au-fond'), boite('gs-sol-de-la-cite'), boite('gs-ombre-de-la-cite'), boite('gs-lieux-de-la-cite')];
  fond.append(sol, ombre, lieux);
  fond.hidden = true;
  racine.insertBefore(fond, pose);
  let monde: MondeAMontrer | null = null;
  let vue: VueDesLieuxDeLaCite['cite'] | null = null;
  let peint = '';
  // Le lieu choisi que la vue a déjà ramené à l'écran.
  let ramene: string | null = null;
  // Ce que la vue regarde, en parts du plan, et de combien elle s'est rapprochée depuis l'ouverture.
  let regard = { x: 0.5, y: 0.5 }, zoom = 1, centree: string | undefined;
  let noms: { el: HTMLElement; id: string; l: number; h: number; rayon: number; demi: number }[] = [];
  let pris: Cadre[] = [];
  const ecran = () => ({ l: racine.clientWidth, h: racine.clientHeight });
  const ouverture = () => (VUE.largeur * (parseFloat(getComputedStyle(racine).fontSize) || CORPS)) / CORPS;
  const debout = () => (ecran().h > ecran().l ? 'debout' : 'couche');
  const centre = () => CENTRE[debout()];
  /** La vue la plus proche où tiennent, camp au centre, les lieux offerts. */
  const auPlusPres = (): number => {
    const camp = vue!.lieux.find((p) => p.etat === 'camp');
    if (!camp) return VUE.pres;
    const { l, h } = ecran(), { cadre } = monde!, large = ouverture(), { x, y } = centre(), { gauche, droite, haut, bas } = TIENT.bord[debout()];
    const tient = (ecart: number, avant: number, apres: number, cote: number, plan: number) => ((ecart < 0 ? avant : apres) * cote) / (Math.abs(ecart) * plan);
    const vues = vue!.lieux.filter((p) => p.etat === 'offert').map((p) => Math.min(
      tient(p.x - camp.x, x - gauche, 1 - droite - x, l, large), tient(p.y - camp.y, y - haut, 1 - bas - y, h, (large * cadre.h) / cadre.w),
    ));
    return Math.max(Math.min(TIENT.recul, Math.max(...vues)), Math.min(VUE.pres, ...vues));
  };
  /** La plus petite et la plus grande vue : toute la cité, puis `auPlusPres`. */
  const bornes = (): [number, number] => {
    const { l, h } = ecran(), { emprise, cadre } = monde!, large = ouverture();
    return [Math.min(1, l / (emprise.largeur * large), (h * cadre.w) / (emprise.hauteur * cadre.h * large)), auPlusPres()];
  };
  /** Ramène le lieu qui vient d'être choisi au large de ce qui se lit devant le plan, d'aussi peu qu'il faut. */
  const ramener = () => {
    const { id } = vue!.choisi, p = vue!.lieux.find((x) => x.id === id);
    if (id === ramene || !p) return;
    ramene = id;
    const { l, h } = ecran(), { cadre } = monde!, large = ouverture() * zoom, haut = (large * cadre.h) / cadre.w, c = centre(), bord = TIENT.bord[debout()];
    const ecart = (ou: number, avant: number, apres: number, cote: number) => Math.max(0, avant * cote - ou) - Math.max(0, ou - (1 - apres) * cote);
    const [dx, dy] = [ecart(c.x * l + (p.x - regard.x) * large, bord.gauche, bord.droite, l), ecart(c.y * h + (p.y - regard.y) * haut, bord.haut, bord.bas, h)];
    fond.classList.toggle('ramene', dx !== 0 || dy !== 0);
    regard = { x: regard.x - dx / large, y: regard.y - dy / haut };
  };
  const placer = () => {
    if (!monde || !vue || fond.hidden) return;
    const { l, h } = ecran(), { cadre, emprise } = monde;
    regard = { x: Math.max(emprise.x, Math.min(emprise.x + emprise.largeur, regard.x)), y: Math.max(emprise.y, Math.min(emprise.y + emprise.hauteur, regard.y)) };
    const [large, c] = [ouverture() * zoom, centre()], haut = (large * cadre.h) / cadre.w;
    const [x, y] = [c.x * l - regard.x * large, c.y * h - regard.y * haut];
    for (const el of [sol, lieux]) Object.assign(el.style, { width: `${large}px`, height: `${haut}px`, transform: `translate(${x}px, ${y}px)` });
    const camp = vue.lieux.find((p) => p.etat === 'camp');
    if (camp) {
      const loin = Math.max(0, ...vue.lieux.filter((p) => p.etat === 'offert').map((p) => Math.hypot((p.x - camp.x) * large, (p.y - camp.y) * haut)));
      ombre.style.setProperty('--ou', `${x + camp.x * large}px ${y + camp.y * haut}px`);
      ombre.style.setProperty('--rayon', `${Math.max(OMBRE.rayon * large, loin * OMBRE.dela)}px`);
    }
    rangerLesNoms((p) => ({ x: x + p.x * large, y: y + p.y * haut }));
  };
  /** Range chaque nom autour de son point, le camp et le lieu choisi d'abord, puis reprend chacun où les autres le gênent encore ; un lieu trop
   *  loin, qui ne se nomme qu'au survol, se range après eux. */
  const rangerLesNoms = (ou: (p: { x: number; y: number }) => { x: number; y: number }) => {
    const points = new Map(vue!.lieux.map((p) => [p.id, ou(p)])), { l: large, h: haut } = ecran(), cadreDeLEcran = { x: 0, y: 0, l: large, h: haut };
    const discret = (el: HTMLElement) => el.matches('.loin:not(.choisi)');
    const proches = noms.filter(({ el }) => !discret(el));
    const fixes = [...pris, ...noms.map(({ id, rayon, demi }) => ({ x: points.get(id)!.x - rayon, y: points.get(id)!.y - demi, l: 2 * rayon, h: 2 * demi }))];
    const poses = new Map<string, Cadre>();
    const ranger = ({ el, id, l, h, rayon, demi }: (typeof noms)[number]) => {
      const p = points.get(id)!, r = rayon + AIR, v = demi + AIR, occupes = [...fixes, ...[...poses].flatMap(([autre, c]) => (autre === id ? [] : [c]))];
      // Au-dessus ou au-dessous, un nom glisse le long de son point pour tenir à l'écran.
      const glisse = p.x < 0 || p.x > large ? 0 : Math.max(0, l / 2 + AIR - p.x) - Math.max(0, p.x + l / 2 + AIR - large);
      const essais = PLACES.map((place) => {
        const c = { bas: { x: p.x - l / 2 + glisse, y: p.y + v }, haut: { x: p.x - l / 2 + glisse, y: p.y - v - h }, droite: { x: p.x + r, y: p.y - h / 2 }, gauche: { x: p.x - r - l, y: p.y - h / 2 } }[place];
        const cadre = { x: c.x - AIR, y: c.y - AIR, l: l + 2 * AIR, h: h + 2 * AIR };
        return { place, cadre, gene: occupes.reduce((n, o) => n + empiete(o, cadre), COUPE * (cadre.l * cadre.h - empiete(cadreDeLEcran, cadre))) };
      });
      const { place, cadre } = essais.reduce((a, b) => (b.gene < a.gene ? b : a));
      el.dataset.place = place;
      el.style.setProperty('--rayon', `${place === 'bas' || place === 'haut' ? demi : rayon}px`);
      el.classList.toggle('couvert', !el.matches('.choisi') && (!empiete(cadreDeLEcran, { ...p, l: 1, h: 1 }) || pris.some((o) => empiete(o, { ...p, l: 1, h: 1 }) > 0)));
      el.style.setProperty('--glisse', `${glisse}px`);
      if (!discret(el)) poses.set(id, cadre);
    };
    for (let n = 0; n < REPRISES; n++) proches.forEach(ranger);
    noms.filter(({ el }) => discret(el)).forEach(ranger);
  };
  /** Relit les tailles des noms et de ce qui se lit devant, puis place tout. */
  const mesurer = () => {
    if (!monde || !vue || fond.hidden) return;
    const [bas, haut] = bornes();
    zoom = Math.max(bas, Math.min(haut, zoom));
    ramener();
    const rang = (el: HTMLElement) => ['.camp', '.choisi', '.offert'].findIndex((c) => el.matches(c)) >>> 0;
    noms = [...lieux.querySelectorAll<HTMLElement>('.gs-quartier')].map((el) => {
      const plaque = el.querySelector<HTMLElement>('.gs-plaque')!;
      const point = el.querySelector<HTMLElement>('.gs-point')!;
      return { el, id: el.dataset.quartier!, l: plaque.offsetWidth, h: plaque.offsetHeight, rayon: point.offsetWidth / 2, demi: point.offsetHeight / 2 };
    }).sort((a, b) => rang(a.el) - rang(b.el));
    const bord = racine.getBoundingClientRect();
    pris = [...pose.querySelectorAll(devant)].filter((el) => !el.closest('.gs-tiroir:not([open])')).map((el) => el.getBoundingClientRect()).filter((c) => c.width && c.height).map((c) => ({ x: c.left - bord.left, y: c.top - bord.top, l: c.width, h: c.height }));
    placer();
  };
  reconnaitreLesGestes(fond, {
    glisser: (dx, dy) => {
      fond.classList.remove('ramene');
      const large = ouverture() * zoom;
      regard = { x: regard.x - dx / large, y: regard.y - (dy * monde!.cadre.w) / (large * monde!.cadre.h) };
      placer();
    },
    // Le point visé reste sous le pointeur.
    zoomer: (pas, point) => {
      fond.classList.remove('ramene');
      const [bas, haut] = bornes(), avant = ouverture() * zoom, r = racine.getBoundingClientRect(), c = centre(), { l, h } = ecran();
      zoom = Math.max(bas, Math.min(haut, zoom * VUE.cran ** pas));
      const apres = ouverture() * zoom, { cadre } = monde!;
      const [dx, dy] = [point.x - r.left - c.x * l, ((point.y - r.top - c.y * h) * cadre.w) / cadre.h];
      regard = { x: regard.x + dx / avant - dx / apres, y: regard.y + dy / avant - dy / apres };
      placer();
    },
  });
  return {
    cacher: () => { fond.hidden = true; },
    mesurer,
    /** Montre la cité `v` sur le plan `plan`, centrée sur le camp quand elle s'ouvre ou qu'il change. */
    montrer(plan: MondeAMontrer, v: VueDesLieuxDeLaCite) {
      const camp = v.cite.lieux.find((l) => l.etat === 'camp');
      [monde, vue] = [plan, v.cite];
      if (camp && (fond.hidden || camp.id !== centree)) [regard, zoom] = [{ x: camp.x, y: camp.y }, Math.min(1, auPlusPres())];
      centree = camp?.id;
      fond.hidden = false;
      const dessin = dessinerLeSol(plan, motifsDesPlans(), { niveau: 0, centre: regard, boite: { x: 0, y: 0, largeur: plan.cadre.w, hauteur: plan.cadre.h } });
      if (dessin !== peint) poserLEcran(sol, monterLeGabarit('solDeLaCite', { dessin: peint = dessin }, dessins));
      poserLEcran(lieux, monterLeGabarit('lieuxDeLaCite', v, dessins), { apres: mettreEnForme });
    },
  };
}
