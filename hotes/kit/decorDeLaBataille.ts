/** LE CHAMP DE BATAILLE (MyEdO/game#7160) : la plaine devant les remparts, au fond de la bataille en scène. */
import type { DessinsDeLHote } from './elements';
import { calque } from './paysage';

/** Des hommes en rangs d'un bout à l'autre d'une pente, vus de loin : leur centre, leurs pieds et leur taille. */
const troupe = (nombre: number, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], taille: number): string => Array.from({ length: nombre }, (_, k) => {
  const part = (k + 0.5) / nombre, rang = k % 3;
  return `<use href="#homme-d-armes${(k * 7) % 5 < 3 ? '-lance' : ''}" transform="translate(${Math.round(x0 + (x1 - x0) * part + ((k * 11) % 7) - 3)} ${Math.round(y0 + (y1 - y0) * part + rang * 14 * taille)}) scale(${(taille * (0.92 + rang * 0.08)).toFixed(2)})"/>`;
}).join('');
const creneaux = (x0: number, x1: number, y: number): string => Array.from({ length: Math.ceil((x1 - x0) / 27) }, (_, k) => `<path d="M${x0 + k * 27} ${y}v-13h15v13z"/>`).join('');
const banniere = (x: number, y: number, teinte: string): string => `<path d="M${x} ${y}v-104" stroke="#07050a" stroke-width="2.5"/><path d="M${x} ${y - 104}h34l-8 11 8 11h-34z" fill="${teinte}"/>`;
const HOMME = '<circle cy="-74" r="8"/><path d="M-9 -64h18l5 34-6 2 3 28h-8l-4-24-5 24h-8l5-30-6-2z"/>';
/** La plaine devant les remparts : la horde sur sa pente, la garnison devant sa porte. */
const CHAMP = `<svg aria-hidden="true" class="champ" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax slice">
  <defs><symbol id="homme-d-armes" overflow="visible">${HOMME}</symbol><symbol id="homme-d-armes-lance" overflow="visible">${HOMME}<path d="M14 -96h2v96h-2z"/></symbol>
  <linearGradient id="boue-du-champ" x2="0" y2="1"><stop stop-color="#4c4231"/><stop offset=".4" stop-color="#2d251b"/><stop offset="1" stop-color="#0d0a07"/></linearGradient></defs>
  <path d="M0 352h1280v368H0z" fill="url(#boue-du-champ)"/>
  <path d="M0 236c150 22 340 84 580 132L0 430z" fill="#1d1b16"/>
  <g fill="#0a090b">${troupe(66, [10, 268], [530, 366], 0.4)}</g>${banniere(205, 306, '#7c1f14')}${banniere(318, 340, '#7c1f14')}${banniere(84, 280, '#5f1a12')}
  <g fill="#15161a"><path d="M832 244h448v148H832z"/>${creneaux(832, 1280, 244)}<path d="M752 194h96v200h-96z"/>${creneaux(746, 852, 194)}</g>
  <path d="M784 394v-40a14 14 0 0 1 28 0v40z" fill="#07070a"/>${banniere(800, 194, '#a8842f')}
  <g fill="#07060a">${troupe(26, [600, 404], [990, 416], 0.62)}</g>
  <path d="M0 720V640q160-22 320 0t330 0 320 0 310 0v80z" fill="#080604"/></svg>`;
/** Le champ de bataille au fond d'un écran. */
export const decorDeLaBataille = (d: DessinsDeLHote): string => `<div class="gs-gravure" aria-hidden="true">${calque(d.paysage(['ciel-soir', 'relief-collines-ombre', 'voile-coins']) + CHAMP)}</div>`;
