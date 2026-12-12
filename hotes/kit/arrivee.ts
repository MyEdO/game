/** La cour du relais à l'arrivée, les services annoncés et les routes ouvertes. MyEdO/game#4411, #5236. */
import type { Element, Entite, Plan } from '../../src/hote/elements';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { dessinerLesElements, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { pionDuDecor } from './personnages';
import { rubrique } from './textes';

const enceintes = { aucune: 'Sans enceinte', palissade: 'Palissade de bois', rempart: 'Rempart de pierre' };
type Enceinte = keyof typeof enceintes;

/** Le récit tient encore la main. Les services et les départs du lieu sont annoncés sans créer de commande. */
export function arrivee(corps: Element[], d: DessinsDeLHote, vignette: (plan: Plan, d: DessinsDeLHote) => string,
  vue: { titre: string; avis: string; suite: string; gestes: string; cartes: string[] }): string {
  const lieu = corps.find((e): e is Entite => e.type === 'entite' && e.id.startsWith('arrivee/'));
  const enceinte = (Object.keys(enceintes) as Enceinte[]).find((cle) => lieu?.id === 'arrivee/' + cle);
  if (!lieu || !enceinte) return '';
  const plan = corps.find((e) => e.id === 'arrivee/plan');
  const services = lieu.elements.filter((e) => e.id.startsWith('service/'));
  const routes = lieu.elements.filter((e) => e.id.startsWith('depart/'));
  const description = lieu.elements.filter((e) => !services.includes(e) && !routes.includes(e));
  const titre = cartoucheAuTitre({ icone: d.icone('repos/lit'), nom: esc(lieu.nom), sous: enceintes[enceinte] });
  const principal = corps.filter((e) => e.id === 'recit/issue' || e.id === 'recit/duree');
  const route = corps.filter((e) => e.id === 'recit/route');
  const reste = corps.filter((e) => e !== lieu && e !== plan && !principal.includes(e) && !route.includes(e));
  const elements = (es: Element[]) => dessinerLesElements(es, d);
  const recit = `<div class="recit-arrivee ombre" ${place(CADRES.recit)}>
    ${rubrique({ texte: principal.flatMap((e) => e.type === 'ligne' ? [esc(e.texte)] : []).join(' · ') })}
    ${elements(description)}${elements(route)}</div>`;
  const accueil = services.length ? cadreA([412, 20, 340, 200], elements(services), {
    fond: 'bois', classe: 'accueil-arrivee', ruban: 'Services',
  }) : '';
  const carte = plan?.type === 'plan' ? cadreA(CADRES.vignette, vignette(plan, d), {
    ruban: 'Trajet parcouru', classe: 'carte-route',
  }) : '';
  const carnet = vue.avis + `<div data-zone="fenetre.corps">${elements(reste)}</div>` + vue.suite
    + (routes.length ? rubrique({ texte: 'Départs' }) + elements(routes) : '');
  const journal = cadreA(CADRES['colonne-droite-basse'], carnet, { fond: 'bois', ruban: esc(vue.titre), classe: 'journal-arrivee' });
  const sortie = `<div class="sortie-arrivee" ${place(CADRES.retour)}>${vue.gestes}</div>`;
  const cadres = `<div class="paysage-route" aria-hidden="true">${courDuRelais(enceinte, d)}</div>${titre}${recit}${accueil}${carte}${sortie}${journal}`;
  return `<div class="route-voyage arrivee" data-enceinte="${enceinte}">${ecran({ nom: lieu.nom, classe: 'lieu', cadres, socle: { cartes: vue.cartes } })}</div>`;
}

/** Le décor commun est mis en cache. Les pions dépendent des dessins que fournit la partie. */
function courDuRelais(enceinte: Enceinte, d: DessinsDeLHote): string {
  const cour = [
    pionDuDecor(d, 960, 668, 66, 'marchand', undefined, -1),
    pionDuDecor(d, 790, 640, 52, 'artisan'),
    pionDuDecor(d, 905, 590, 36, 'soldat'),
    pionDuDecor(d, 1270, 640, 54, 'marchand', undefined, -1),
    pionDuDecor(d, 700, 650, 54, 'soldat'),
  ].join('');
  return decorDeLArrivee(enceinte)
    .replace('<!--cour-->', () => cour)
    .replace('<!--veilleur-->', () => pionDuDecor(d, 880, 368, 36, 'soldat'))
    .replace(/<!--cocher-->/g, () => pionDuDecor(d, 225, -120, 68, 'artisan'));
}

const decors = new Map<Enceinte, string>();
function decorDeLArrivee(enceinte: Enceinte): string {
  const cache = decors.get(enceinte);
  if (cache) return cache;
  const dessin = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="coins" cx=".5" cy=".44" r=".74">
        <stop offset=".5" stop-opacity="0"/><stop offset=".82" stop-opacity=".4"/><stop offset="1" stop-opacity=".8"/>
      </radialGradient>
      <linearGradient id="bas" x2="0" y2="1"><stop stop-opacity="0"/><stop offset="1" stop-opacity=".85"/></linearGradient>
      <linearGradient id="haut" x2="0" y2="1"><stop stop-opacity=".6"/><stop offset="1" stop-opacity="0"/></linearGradient>
    </defs>
    <svg width="1280" height="720" viewBox="0 0 1707 780" preserveAspectRatio="xMidYMid slice">${relais(enceinte)}</svg>
    <rect width="1280" height="720" fill="url(#coins)"/><rect y="460" width="1280" height="260" fill="url(#bas)"/>
    <rect width="560" height="280" fill="url(#haut)" opacity=".55"/>
  </svg>`;
  const prefixe = 'relais-' + enceinte + '-';
  const svg = dessin.replace(/ id="/g, ' id="' + prefixe).replace(/url\(#/g, 'url(#' + prefixe);
  decors.set(enceinte, svg);
  return svg;
}

/** Ciel du soir, cour et voitures à l’arrêt du dessin de voyage/voyage.js (#4411). */
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const sapins = (x0: number, x1: number, y: number, h: number, fill: string, seed = 1, pas = 26) => { const r = rng(seed); let s = ''; for (let x = x0; x < x1; x += pas * (0.6 + r() * 0.8)) { const hh = h * (0.55 + r() * 0.6), w = hh * 0.36; s += `<path d="M${x} ${y - hh}l${w * .45} ${hh * .3}h-${w * .2}l${w * .5} ${hh * .3}h-${w * .25}l${w * .55} ${hh * .4}h-${w * 2.1}l${w * .55}-${hh * .4}h-${w * .25}l${w * .5}-${hh * .3}h-${w * .2}z"/>`; } return `<g fill="${fill}">${s}</g>`; };
const collines = (y: number, amp: number, fill: string, seed = 1, w = 1707) => { const r = rng(seed); let d = `M0 ${y}`; let x = 0; while (x < w) { const dx = 160 + r() * 240; d += `Q${x + dx / 2} ${y - amp * (0.4 + r())} ${x + dx} ${y - amp * r() * .4}`; x += dx; } return `<path d="${d}L${w} 780L0 780z" fill="${fill}"/>`; };
const etoiles = (n: number, hmax = 420, seed = 7) => { const r = rng(seed); let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${r() * 1707}" cy="${r() * hmax}" r="${0.4 + r() * 0.9}" opacity="${0.3 + r() * 0.6}"/>`; return `<g fill="#fff">${s}</g>`; };
const nuages = (n: number, y0: number, y1: number, fill: string, seed = 5) => { const r = rng(seed); let s = ''; for (let i = 0; i < n; i++) { const x = r() * 1707, y = y0 + r() * (y1 - y0), w = 120 + r() * 260; s += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${5 + r() * 9}" opacity="${0.25 + r() * 0.4}"/>`; } return `<g fill="${fill}">${s}</g>`; };
const ciel = (horizon = 520) => { const c = ['#141a3f', '#3b3568', '#8a5f86', '#e9a063']; return `<defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset=".8" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient><radialGradient id="halo"><stop offset="0" stop-color="#ffe0a0" stop-opacity=".95"/><stop offset=".25" stop-color="#ffc878" stop-opacity=".5"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient></defs><rect width="1707" height="${horizon + 20}" fill="url(#ciel)"/>`; };
const diligence = (x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
    <g fill="#07050a"><rect x="0" y="-150" width="200" height="118" rx="10"/><rect x="18" y="-172" width="44" height="24"/><rect x="74" y="-166" width="50" height="18"/><rect x="134" y="-178" width="34" height="30"/><path d="M-6 -152h212v10H-6z"/>
    <path d="M200 -120h46v60h-46z"/><!--cocher-->
    <path d="M246 -70l150 4v6l-150 2z"/></g>
    <g fill="#f1c56a"><path d="M40 -128a16 16 0 0 1 32 0v34H40z"/><rect x="92" y="-128" width="34" height="34" rx="2"/></g>
    <g fill="none" stroke="#07050a" stroke-width="5"><circle cx="48" cy="-14" r="38"/><circle cx="172" cy="-22" r="30"/></g><g stroke="#07050a" stroke-width="3"><path d="M48 -52v76M10 -14h76M21 -41l54 54M21 13l54-54M172 -52v60M142 -22h60M151 -43l42 42M151 -1l42-42"/></g>
  </g>`;
const cheval = (x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#07050a"><path d="M10 -70c20-14 70-12 96-4l22-30c8-10 22-8 26 2l10 22-14 8-12-8-10 30c-2 22-10 30-20 34l4 46h-10l-10-42H52l-12 42H30l6-48c-14-6-22-20-22-34L4 -40z"/><path d="M12 -68c-10 10-12 30-8 48l8-4c-2-14 2-26 8-34z"/><path d="M40 -30l-16 60h9l18-52zM104 -28l22 56h-9l-22-46z"/></g>`;
const relais = (enceinte: Enceinte) => {
  const fen = (x: number, y: number, w = 22, h = 22, c = '#f1c56a') => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke="#1a1016" stroke-width="2"/></g>`;
  const toits = (() => { const r = rng(12); let s = ''; for (let x = -20; x < 1730; x += 60 + r() * 70) { const w = 70 + r() * 80, h = 60 + r() * 90, y = 500 - h; s += `<path d="M${x} 520V${y + 30}l${w / 2}-${30 + r() * 20} ${w / 2} ${30}V520z"/>`; if (r() > .5) s += `<rect x="${x + w * .6}" y="${y - 6}" width="10" height="30"/>`; } return s; })();
  const lum = (() => { const r = rng(31); let s = ''; for (let i = 0; i < 46; i++) { const x = r() * 1707, y = 420 + r() * 80; if (x > 430 && x < 1260) continue; s += `<rect x="${x}" y="${y}" width="9" height="12" fill="#d9a44e" opacity="${.5 + r() * .5}"/>`; } return s; })();
  const ENCEINTES = {
    rempart: `<g fill="#2a2038">${toits}</g>${lum}
    <g fill="#1d1626"><rect x="0" y="430" width="1707" height="110"/><path d="M0 430h1707v-8H0z"/>${Array.from({ length: 44 }, (_, i) => `<rect x="${i * 40}" y="412" width="22" height="12"/>`).join('')}
      <path d="M800 540V380h160v160z"/><path d="M790 380h180l-20-34H810z"/></g>
    <path d="M826 540V440a54 54 0 0 1 108 0v100z" fill="#f0b869"/><path d="M826 540V440a54 54 0 0 1 108 0v100z" fill="url(#halo)"/>
    <g stroke="#1d1626" stroke-width="3"><path d="M880 388v152M846 404v136M914 404v136"/></g>
    <path d="M880 346v-40" stroke="#1d1626" stroke-width="3"/><path d="M880 306l34 8-34 8z" fill="#7d2020"/>`,
    palissade: `${sapins(0, 1707, 470, 170, '#3b2f52', 12, 30)}
    <g fill="#1d1626">${Array.from({ length: 96 }, (_, i) => `<path d="M${i * 18} 540V${448 + (i % 3) * 4}l9 -16 9 16V540z"/>`).join('')}
      <path d="M806 540V380h16v160zM938 540V380h16v160z"/><path d="M790 380h180v-12H790z"/><path d="M796 368l84-36 84 36z"/></g>
    <path d="M822 540V430h116v110z" fill="#f0b869"/><path d="M822 540V430h116v110z" fill="url(#halo)"/>
    <g stroke="#1d1626" stroke-width="4"><path d="M822 430h116"/></g><!--veilleur-->`,
    aucune: `${collines(470, 40, '#3a2c44', 21)}${sapins(1180, 1707, 474, 70, '#2a2038', 5, 22)}
    <g fill="#2a2038"><path d="M120 470v-34l40-26 40 26v34zM1380 470v-30l34-22 34 22v30z"/></g><rect x="1394" y="446" width="9" height="12" fill="#d9a44e"/>
    <path d="M826 540L874 462h12L934 540z" fill="#4a3a40"/><path d="M826 540L874 462h12L934 540z" fill="url(#halo)" opacity=".6"/>
    <g fill="none" stroke="#2a2038" stroke-width="3">${Array.from({ length: 6 }, (_, i) => `<path d="M${i * 120} 540l${60 + i * 10} -70M${1707 - i * 120} 540l-${60 + i * 10} -70"/>`).join('')}</g>`,
  };
  return `${ciel()}${etoiles(70, 240)}${nuages(14, 110, 380, '#b56f8e', 9)}
    <g transform="translate(0 -72)"><ellipse cx="880" cy="470" rx="420" ry="190" fill="url(#halo)" opacity=".85"/>
    ${ENCEINTES[enceinte]}
    <!-- l'auberge-relais -->
    <g fill="#140e1a"><path d="M300 600V372h420v228z"/><path d="M280 380l230-150 230 150z"/><rect x="620" y="250" width="34" height="80"/><path d="M300 600h420v14H300z"/></g>
    <g stroke="#0b0710" stroke-width="5" fill="none"><path d="M300 460h420M400 380v220M560 380v220M640 380v220M300 460l100 140M720 460l-80 140"/></g>
    ${fen(330, 400, 44, 40)}${fen(430, 400, 44, 40)}${fen(580, 400, 40, 40)}${fen(660, 400, 40, 40)}${fen(430, 490, 44, 46)}${fen(580, 490, 40, 46)}${fen(660, 490, 40, 46)}
    <path d="M326 600v-90a34 34 0 0 1 68 0v90z" fill="#e9a955"/><path d="M360 478v122" stroke="#140e1a" stroke-width="3"/>
    <g><path d="M720 440h50" stroke="#0b0710" stroke-width="4"/><rect x="742" y="446" width="40" height="34" fill="#140e1a" stroke="#c9a24a" stroke-width="2"/><g transform="translate(750 451) scale(1)" fill="none" stroke="#f3dc93" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M6.300 6.300l11.400 11.400M6.300 17.700 17.700 6.300"/></g></g>
    <!-- la remise et les écuries -->
    <g fill="#140e1a"><path d="M1010 610V440h430v170z"/><path d="M990 446l236-96 236 96z"/></g>
    <g fill="#e9a955"><path d="M1050 610v-100h110v100z"/><path d="M1190 610v-100h110v100z" opacity=".55"/></g><path d="M1330 610v-100h90v100z" fill="#0b0710"/>
    <g stroke="#0b0710" stroke-width="4"><path d="M1105 510v100M1245 510v100"/></g>${fen(1200, 400, 46, 30)}
    <!-- la cour pavée -->
    <path d="M0 596h1707v300H0z" fill="#221a26"/><path d="M826 540h108l260 240H520z" fill="#3a2c34" opacity=".8"/>
    <g fill="none" stroke="#4d3d44" stroke-width="1.5" opacity=".7">${Array.from({ length: 9 }, (_, i) => `<path d="M${560 + i * 70} ${612 + (i % 2) * 30}q20 -10 40 0"/>`).join('')}</g>
    <ellipse cx="1150" cy="640" rx="260" ry="40" fill="#e9a955" opacity=".14"/>
    <!-- trois diligences à l'arrêt -->
    ${diligence(40, 700, 1.05)}
    ${diligence(1040, 652, 0.62)}
    ${diligence(1420, 672, 0.8)}
    ${cheval(860, 668, 0.62)}<!--cour-->
    <g fill="#06040a"><path d="M1560 780V420h14v360z"/><path d="M1574 440h96l18 14-18 14h-96zM1560 500h-90l-18 14 18 14h90z"/></g></g>`;
};
