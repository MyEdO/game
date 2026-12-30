/**
 * LES OBJETS PEINTS (MyEdO/game#7801) : ce que tient, frappe, lance ou fait un combattant, dessiné en couleurs du trait des
 * figurines et de leurs armes. Chacun est cadré au carré `CADRE`, son centre à l'origine ; il répond à l'id d'une icône du registre
 * (`src/data/schemas/icons`), qu'il remplace là où l'écran a la place de peindre.
 */
import { melange } from '../kit/peinture';
import { garanti } from '../../src/lib/garanti';
import { dessinDArme } from './armes';
import { assombrir, BRONZE, ENCRE, rond, trait } from './trace';

const CADRE = '-32 -32 64 64';
const FER = { clair: '#dfe4ea', moyen: '#9aa3b0', sombre: '#5c6470' }, OR = { clair: '#ffe08a', moyen: '#e0ac3f', sombre: '#97661f' };
const CUIR = { clair: '#b57d48', moyen: '#7f4f2a', sombre: '#4c2d17' }, BOIS = { clair: '#b98b56', moyen: '#8a5d34', sombre: '#553618' };
const OS = { clair: '#f6efd8', moyen: '#dccfa9', sombre: '#a18f66' }, SANG = { clair: '#f0705a', moyen: '#c2362b', sombre: '#7c1b18' };
const LIN = { clair: '#fbf5e4', moyen: '#e3d7b8', sombre: '#ad9d78' }, EAU = { clair: '#c6ecff', moyen: '#57a9d8', sombre: '#2b648c' }, PEAU = { clair: '#f0c39c', moyen: '#d39b70', sombre: '#94603f' };
type Matiere = Readonly<Record<'clair' | 'moyen' | 'sombre', string>>;
/** Une lueur de magie à la couleur `c`. */
const lueur = (c: string): Matiere => ({ clair: melange(c, '#ffffff', 0.62), moyen: c, sombre: assombrir(c, 0.5) });

/** Un aplat cerné d'encre. */
const a = (d: string, fill: string, e = 2.4) => `<path d="${d}" fill="${fill}" stroke="${ENCRE}" stroke-width="${e}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** Un aplat nu, posé dans une forme cernée. */
const nu = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
/** Un trait cerné d'encre. */
const c = (d: string, couleur: string, e: number) => trait(d, ENCRE, e + 4) + trait(d, couleur, e);
const r = (x: number, y: number, rayon: number, fill: string, e = 2.4) => rond(x, y, rayon, fill, `stroke="${ENCRE}" stroke-width="${e}"`);
const en = (dessin: string, x: number, y: number, angle = 0, k = 1, ky = k) => `<g transform="translate(${x},${y}) rotate(${angle}) scale(${k},${ky})">${dessin}</g>`;
const tourne = (n: number, dessin: string, depart = 0) => Array.from({ length: n }, (_, i) => en(dessin, 0, 0, depart + (360 * i) / n)).join('');

/* ce qui revient d'un objet à l'autre */
const epee = (k = 1.4) => en(dessinDArme('epee', {}), 0, 0, 0, k);
const elan = (y: number, x: number, l: number) => c(`M${x},${y}H${x + l}`, OR.moyen, 2);
const botte = () => a('M-9,-24H7L8,-2C10,4 24,5 25,13V19H-11C-13,8 -8,-6 -9,-24Z', CUIR.moyen) + nu('M-7.6,-22.8H-1L-2,-3C-2,6 -4,12 -4,17.8H-10C-11.4,8 -6.8,-6 -7.6,-22.8Z', CUIR.sombre) + nu('M9,3C12,6 20,7 22.6,12L10,11Z', CUIR.clair)
  + a('M-11,17H25.4V22.6H-11Z', CUIR.sombre) + a('M-11,-26.6H9V-19.6H-11Z', CUIR.clair) + trait('M0,-9L8,-10.6M.6,-3L9,-5', OS.moyen, 2);
const crane = (m: Matiere, oeil: string) => a('M-18,-5C-19,-29 19,-29 18,-5C18,3 13,6 11,9L10,21H-10L-11,9C-13,6 -18,3 -18,-5Z', m.moyen) + nu('M-15,-7C-15,-20 -4,-23.4 4,-22C-6,-18 -10,-10 -9,1C-13,0 -15,-3 -15,-7Z', m.clair) + nu('M9,-19C18,-12 18,0 10,7L8.6,19.8H4C6,8 12,-4 9,-19Z', m.sombre, 'opacity=".55"')
  + nu('M-13,-5C-12,-10 -4,-9 -2.6,-4C-4,3 -11,3 -13,-5ZM13,-5C12,-10 4,-9 2.6,-4C4,3 11,3 13,-5Z', ENCRE) + rond(-7.4, -3.6, 2.3, oeil) + rond(7.4, -3.6, 2.3, oeil) + nu('M0,2L-3,8H3Z', ENCRE) + trait('M-5,13V21M0,13V21M5,13V21', ENCRE, 1.8);
const fleche = (d: string, pointe: string, m: Matiere = OR) => c(d, m.moyen, 5) + a(pointe, m.moyen) + trait(d, m.clair, 1.4);
const enclume = (m: Matiere, bord: string) => a('M0,-25C8,-19 15,-17 22,-17C23,4 16,18 0,27C-16,18 -23,4 -22,-17C-15,-17 -8,-19 0,-25Z', bord) + a('M0,-18.6C6,-14 11,-12.4 16,-12C16,3 11,13 0,19.6C-11,13 -16,3 -16,-12C-11,-12.4 -6,-14 0,-18.6Z', m.moyen, 1.6) + nu('M0,-17.6C-6,-13.4 -10.6,-11.8 -15,-11.4C-15,3 -10.4,12.4 0,18.6Z', m.clair, 'opacity=".55"');
const flamme = (m: Matiere) => a('M1,-28C4,-17 18,-11 18,7C18,19 10,26 0,26C-10,26 -18,19 -18,8C-18,0 -13,-5 -11,-12C-7,-10 -6,-7 -6,-4C-1,-10 1,-18 1,-28Z', m.moyen) + nu('M1,-8C4,0 11,3 11,12C11,19 6,23.6 0,23.6C-6,23.6 -11,19 -11,13C-11,8 -8,6 -7,2C-4,4 -4,6 -4,8C-1,4 1,-1 1,-8Z', m.clair) + nu('M0,10C2,14 5,15 5,18.4C5,21.6 3,23 0,23C-3,23 -5,21.4 -5,18.6C-5,15 -1,14 0,10Z', '#ffffff');
const orbe = (m: Matiere) => rond(0, -3, 24, m.moyen, 'opacity=".28"') + r(0, -3, 17, m.moyen) + nu('M-14,-3A14,14 0 0 1 2,-17C-6,-12 -9,-4 -6,8C-11,7 -14,3 -14,-3Z', m.clair) + nu('M14.6,-3A14.6,14.6 0 0 1 -5,10.7C6,10 12,2 11.6,-12Q14.6,-8 14.6,-3Z', m.sombre) + rond(-6, -10, 3, '#ffffff');
const etoile = (R: number, creux: number, n: number) => `${Array.from({ length: n * 2 }, (_, i) => { const t = (Math.PI * i) / n - Math.PI / 2, k = i % 2 ? creux : R; return `${i ? 'L' : 'M'}${(k * Math.cos(t)).toFixed(1)},${(k * Math.sin(t)).toFixed(1)}`; }).join('')}Z`;
const eclat = (x: number, y: number, k = 1, m: Matiere = OR) => en(a(etoile(10, 4, 4), m.clair, 1.8), x, y, 0, k);
const barre = () => tourne(8, c('M0,-8V-25', BOIS.clair, 3) + r(0, -26, 3, BOIS.moyen, 2)) + `<circle r="17" fill="none" stroke="${ENCRE}" stroke-width="9"/><circle r="17" fill="none" stroke="${BOIS.moyen}" stroke-width="5"/>` + r(0, 0, 6, BRONZE);
const main = (m: Matiere) => a('M-13,25L-14,8L-24,-3C-26,-7 -21,-10 -18,-7L-12,-1L-14,-19C-14,-24 -8,-24.6 -7,-20L-5,-8L-4,-24C-3.4,-29 3,-29 3,-24L3.4,-8L7,-22C8.4,-26.6 14,-25 13,-20L10.6,-5L15,-13C17.6,-17 22.6,-14 20.6,-10L13,8L11,25Z', m.moyen) + nu('M-11.6,23.6L-12.6,8L-21,-2C-22,-6 -20,-6.6 -18.4,-5L-10.6,3L-8,23.6Z', m.clair) + trait('M-5,-7L-4,-1M3.6,-7L3.4,0M10,-4L8,2', m.sombre, 1.8);

const badaud = (m: Matiere) => a('M-10,13C-11,0 11,0 10,13Z', m.moyen) + r(0, -5, 6.4, PEAU.moyen);

/** Les objets, chacun à l'id de l'icône qu'il remplace. */
const OBJETS: readonly { id: string; dessin: string }[] = [
  { id: 'action/attaquer', dessin: en(epee(), -20, 20, 45) + en(epee(), 20, 20, -45) },
  { id: 'action/attaque-gratuite', dessin: en(epee(), -20, 20, 45) + fleche('M15,4V24M5,14H25', '') },
  { id: 'objet/arme', dessin: en(epee(), -19, 20, 42) + en(dessinDArme('hache', {}), 17, 20, -38, 1.35) },
  { id: 'action/tirer', dessin: en(en(dessinDArme('arc', {}), 0, 0, 0, 0.95) + trait('M-14,0H22', ENCRE, 4.4) + trait('M-14,0H22', BOIS.clair, 2) + a('M20,-5L31,0L20,5Z', FER.clair, 2) + a('M-18,-4L-10,0L-18,4Z', SANG.moyen, 1.6), 0, 1, -38) },
  { id: 'journal/charge', dessin: elan(-15, -27, 15) + elan(0, -30, 13) + elan(15, -26, 15) + en(epee(1.35), -14, 9, 62) },
  { id: 'voyage/a-pied', dessin: elan(-13, -29, 11) + elan(-1, -31, 12) + elan(11, -29, 9) + en(botte(), 5, 2, 0, 0.95) },
  { id: 'ressource/mouvement', dessin: en(botte(), -4, -4, -16, 0.72) + trait('M-26,28C-18,17 10,17 24,26', ENCRE, 6) + trait('M-26,28C-18,17 10,17 24,26', OR.moyen, 2.6) + a('M14,27L29,30L25,15Z', OR.moyen, 2) },
  { id: 'journal/mouvement', dessin: [[-10, 11, -14], [10, -9, 12]].map(([x, y, t]) => en(a('M-7,-9C-8,-19 6,-20 7,-9C7.4,-3 5,0 5,4H-5C-5,0 -6.6,-4 -7,-9Z', OR.moyen) + a('M-5,7H5C6,16 -6,16 -5,7Z', OR.moyen) + nu('M-5,-9C-5.4,-15 0,-16.4 2,-14.4C-2,-12 -3,-6 -3,2.8Q-5,-4 -5,-9Z', OR.clair), x, y, t)).join('') },
  { id: 'drapeau/posture-defensive', dessin: en(epee(1), 17, 20, -42) + en(epee(1), -17, 20, 42) + en(enclume(FER, OR.moyen), 0, 1, 0, 0.92) + r(0, 0, 4.6, OR.moyen, 2) },
  { id: 'action/se-defendre', dessin: enclume(SANG, FER.moyen) + r(0, -1, 5, OR.moyen, 2) },
  { id: 'action/viser', dessin: r(-2, 3, 24, SANG.moyen) + rond(-2, 3, 17.6, LIN.clair) + rond(-2, 3, 11.6, SANG.moyen) + rond(-2, 3, 5.4, LIN.clair) + trait('M-1,2L22,-21', ENCRE, 5) + trait('M-1,2L22,-21', BOIS.clair, 2.4) + a('M19,-19L20,-28L27,-31V-25L32,-25L28,-17Z', FER.clair, 2) },
  { id: 'objet/armure', dessin: a('M-19,20V-5C-19,-30 19,-30 19,-5V20L6,25H-6Z', FER.moyen) + nu('M-17,18.6V-5C-17,-19 -9,-23.4 -3,-23.6C-10,-14 -10,8 -7,22.6Z', FER.clair) + nu('M-15,-7H15V0H-15Z', ENCRE) + trait('M0,-24V24', ENCRE, 2) + trait('M5,8V15M9,7V14M13,6V12', ENCRE, 2) + trait('M-19,-10H19', OR.moyen, 2.6) },
  { id: 'ressource/chance', dessin: trait('M1,4C4,14 5,20 11,27', ENCRE, 6) + trait('M1,4C4,14 5,20 11,27', '#4c8f3a', 2.6) + tourne(4, a('M0,-2C-6,-7 -14,-12 -11,-20C-8,-26 -1,-23 0,-18C1,-23 8,-26 11,-20C14,-12 6,-7 0,-2Z', '#58a944') + nu('M-1,-6C-6,-10 -11,-14 -8.6,-19C-6,-22 -2,-19 -1,-15Z', '#9adb78'), 45) },
  { id: 'journal/rechargement', dessin: a('M-24,-10C-19,-24 -4,-24 4,-13C11,-3 17,5 27,10L22,18C6,18 -20,12 -24,-10Z', BOIS.moyen) + nu('M-22,-10C-18,-20 -6,-20 1,-12C8,-3 14,5 22,10C4,9 -14,2 -22,-10Z', BOIS.clair) + a('M-28,-13L-17,-25L-11,-20L-23,-6Z', OR.moyen) + a('M18,17L23,7L30,11L26,19Z', OR.moyen) + r(-9, 21, 5.4, FER.sombre, 2) + r(4, 25, 5.4, FER.sombre, 2) + rond(-11, 19, 1.6, FER.clair) + rond(2, 23, 1.6, FER.clair) },
  { id: 'action/se-liberer', dessin: en(`<rect x="-9" y="-13" width="18" height="26" rx="9" fill="none" stroke="${ENCRE}" stroke-width="10"/><rect x="-9" y="-13" width="18" height="26" rx="9" fill="none" stroke="${FER.moyen}" stroke-width="5.4" stroke-dasharray="58 14"/>`, -13, 11, 45, 0.86) + en(`<rect x="-9" y="-13" width="18" height="26" rx="9" fill="none" stroke="${ENCRE}" stroke-width="10"/><rect x="-9" y="-13" width="18" height="26" rx="9" fill="none" stroke="${FER.clair}" stroke-width="5.4"/>`, 14, -13, 45, 0.86) + c('M-9,-19L-6,-10M-20,-9L-11,-6M9,20L6,11M20,10L12,7', OR.clair, 2) },
  { id: 'interface/revenir', dessin: fleche('M16,20C26,2 8,-16 -10,-8', 'M-7,-20L-25,-6L-5,4Z') },
  { id: 'melee/au-contact', dessin: en(epee(1.2), -24, 22, 42) + en(epee(1.2), 24, 22, -42) + eclat(0, -5, 1.5) },
  { id: 'voyage/ancre', dessin: `<circle cy="-20" r="6" fill="none" stroke="${ENCRE}" stroke-width="7.6"/><circle cy="-20" r="6" fill="none" stroke="${FER.clair}" stroke-width="3.4"/>` + c('M0,-14V22M-11,-7H11', FER.moyen, 4.6) + c('M-22,6C-20,18 -10,23 0,23C10,23 20,18 22,6', FER.moyen, 4.6) + a('M-28,9L-22,-3L-15,8ZM28,9L22,-3L15,8Z', FER.moyen, 2) + trait('M-1,-11V19', FER.clair, 1.4) },
  { id: 'journal/soin', dessin: a('M-20,-14C-20,-24 14,-24 14,-14V12C14,22 -20,22 -20,12Z', LIN.moyen) + nu('M-18,-13V12C-18,15 -13,18 -9,18.6V-9C-13,-9.6 -17,-11 -18,-13Z', LIN.clair) + `<ellipse cx="-3" cy="-14" rx="17" ry="7" fill="${LIN.clair}" stroke="${ENCRE}" stroke-width="2.4"/>` + trait('M-12,-14C-10,-18 5,-18 6,-14C5,-11 -5,-11 -5,-14', LIN.sombre, 2) + a('M14,8C24,8 22,20 30,19V25C16,26 18,15 8,17Z', LIN.clair) + nu('M-1,-1H5V5H11V11H5V17H-1V11H-7V5H-1Z', SANG.moyen) },
  { id: 'action/asperger', dessin: a('M-19,-8H19L14,24H-14Z', BOIS.moyen) + nu('M-17,-6.8H-8L-6,22.8H-13Z', BOIS.clair) + trait('M-18,0H18M-16,14H16', ENCRE, 5) + trait('M-17.6,0H17.6M-15.6,14H15.6', FER.moyen, 2.4) + a('M-21,-9C-16,-14 -12,-9 -8,-15C-5,-24 -1,-18 1,-27C6,-20 5,-14 10,-17C12,-12 17,-13 21,-9C14,-4 -14,-4 -21,-9Z', EAU.moyen) + nu('M-15,-9C-11,-11 -7,-9 -4,-15C-2,-20 0,-17 1,-22C3,-16 1,-12 -2,-9Z', EAU.clair) + a('M15,-29C19,-24 19,-20 15,-20C11,-20 11,-24 15,-29Z', EAU.moyen, 2) },
  { id: 'action/consommer', dessin: a('M-6,-18H6V-8C16,-3 20,5 20,12C20,22 11,26 0,26C-11,26 -20,22 -20,12C-20,5 -16,-3 -6,-8Z', '#cfe3e0') + nu('M-17.6,8C-10,4 -4,11 4,8C10,5 14,6 17.6,8C19,18 12,23.8 0,23.8C-12,23.8 -19,18 -17.6,8Z', SANG.moyen) + nu('M-15,11C-14,18 -9,21 -5,22C-9,17 -10,13 -10,8Z', SANG.clair) + rond(5, 14, 2, SANG.clair) + rond(9, 18, 1.4, SANG.clair) + a('M-8,-20H8V-15H-8Z', FER.clair, 2) + a('M-5,-28H5V-20H-5Z', BOIS.clair, 2) },
  { id: 'melee/se-desengager', dessin: en(epee(1.15), 20, 22, -28) + fleche('M6,9H-14', 'M-12,-3L-30,9L-12,21Z') },
  { id: 'melee/fuir', dessin: c('M-15,28L-9,-27', BOIS.moyen, 3.4) + a('M-9,-25C2,-31 10,-18 26,-23C22,-14 23,-7 25,2C12,7 4,-6 -12,0Z', LIN.clair) + nu('M12,-20.6C18,-20 21,-20.6 23.6,-21.2C20.4,-14 21,-7 22.6,.8C16,2.6 12,1 8,-1C13,-6 14,-13 12,-20.6Z', LIN.sombre, 'opacity=".6"') + r(-9, -28, 3, OR.moyen, 2) },
  { id: 'action/incanter', dessin: eclat(0, -19, 1.1, lueur('#8fb8ff')) + a('M0,-4C-8,-11 -19,-11 -28,-8V18C-19,15 -8,16 0,23C8,16 19,15 28,18V-8C19,-11 8,-11 0,-4Z', '#5b3578') + a('M0,-1C-7,-7 -16,-8 -24,-6V13C-16,12 -7,13 0,19C7,13 16,12 24,13V-6C16,-8 7,-7 0,-1Z', LIN.clair, 1.8) + nu('M0,-.4C7,-6 15,-6.8 23,-5.2V12C15,11 7,12.4 0,17.6Z', LIN.moyen) + trait('M0,-1V18', LIN.sombre, 1.6) + trait('M-19,-1C-14,-2 -9,0 -5,2M-19,5C-14,4 -9,6 -5,8M19,-1C14,-2 9,0 5,2M19,5C14,4 9,6 5,8', '#7b5a96', 2) },
  { id: 'drapeau/focalisation', dessin: orbe(lueur('#9a5cf0')) + a('M-16,27L-11,14C-6,18 6,18 11,14L16,27Z', OR.moyen) + trait('M-8,-1C-4,-9 8,-6 5,1C3,5 -3,3 -1,-1', '#ffffff', 2) },
  { id: 'action/dissiper', dessin: en(a(etoile(25, 10, 4), '#8fb8ff'), 0, 0, 12) + a('M-3,-29L4,-11L-4,-3L5,7L-1,29L-6,8L-13,-1L-4,-11Z', '#1b2233', 2) + trait('M18,-20L24,-26M22,14L28,18M-20,18L-26,23', '#cfe0ff', 2.6) },
  { id: 'action/se-relever', dessin: en(botte(), -8, 5, 0, 0.8) + fleche('M20,20V-10', 'M9,-9L20,-28L31,-9Z') },
  { id: 'etat/a-terre', dessin: a('M-29,18H29V25H-29Z', BOIS.sombre) + fleche('M0,-26V-3', 'M-12,-6L0,14L12,-6Z') },
  { id: 'action/roulade', dessin: fleche('M-9,-17C10,-26 26,-6 17,9C8,24 -16,20 -19,3', 'M-31,6L-20,-14L-8,4Z') },
  { id: 'action/commander', dessin: a('M-28,9C-24,18 -13,19 -4,12L11,0L22,16C30,9 32,-8 25,-22L7,-13C-2,-7 -12,5 -22,1Z', OS.moyen) + nu('M-25,8C-15,8 -4,-3 7,-10L22,-18C10,-6 -4,14 -16,14C-20,14 -23,12 -25,8Z', OS.clair) + `<ellipse cx="24" cy="-3" rx="6" ry="18" transform="rotate(8 24 -3)" fill="${OS.sombre}" stroke="${ENCRE}" stroke-width="2.4"/>` + a('M-31,-1L-22,0L-22,8L-30,10Z', OR.moyen, 2) + c('M-9,2L-3,12M7,-11L13,2', OR.moyen, 3) },
  { id: 'voyage/reparer', dessin: en(dessinDArme('marteau', { mains: 1 }), -16, 20, 40, 1.65) },
  { id: 'melee/poing', dessin: a('M-19,-7C-21,-17 -10,-19 -8,-14C-7,-21 3,-21 4,-15C7,-20 15,-18 15,-11C20,-13 24,-8 22,-2L19,12C17,19 10,22 9,28H-11C-11,20 -19,16 -20,6Z', PEAU.moyen) + nu('M-17,-6C-18,-13 -11,-15 -10,-11L-10,3C-14,7 -13,14 -8,19V26H-9.6C-10,19 -17,15 -18,6Z', PEAU.clair) + trait('M-8,-14V0M4,-14V-1M15,-10L14,0M-19,4C-10,-1 0,2 8,4C10,9 5,11 -3,10', ENCRE, 2) + a('M-13,24H11V31H-13Z', SANG.moyen) },
  { id: 'drapeau/frenesie', dessin: nu(etoile(31, 21, 9), SANG.sombre) + crane(SANG, OR.clair) + trait('M-15,-13L-4,-8M15,-13L4,-8', ENCRE, 3.4) },
  { id: 'drapeau/peur', dessin: crane(OS, '#8cff74') },
  { id: 'action/monter-en-selle', dessin: `<path d="M-13,22C-28,2 -19,-23 0,-23C19,-23 28,2 13,22" fill="none" stroke="${ENCRE}" stroke-width="14"/><path d="M-13,22C-28,2 -19,-23 0,-23C19,-23 28,2 13,22" fill="none" stroke="${FER.moyen}" stroke-width="9"/><path d="M-15.6,20C-28,0 -20,-24.4 -2,-25" fill="none" stroke="${FER.clair}" stroke-width="2.6"/>` + [[-18, 6], [-17, -7], [-8, -18], [8, -18], [17, -7], [18, 6]].map(([x, y]) => rond(x, y, 1.9, ENCRE)).join('') },
  { id: 'nautique/equipage', dessin: barre() },
  { id: 'action/tenir-la-barre', dessin: barre() },
  { id: 'voyage/dresse', dessin: [[-19, -5], [-7, -18], [8, -18], [20, -5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="8" fill="${CUIR.clair}" stroke="${ENCRE}" stroke-width="2.4"/>`).join('') + a('M0,-4C9,-4 18,10 16,18C14,26 6,21 0,21C-6,21 -14,26 -16,18C-18,10 -9,-4 0,-4Z', CUIR.clair) + nu('M-1,-1C-8,1 -14,10 -13,16C-9,19 -7,8 -1,-1Z', '#dcae7c') },
  { id: 'journal/dialogue', dessin: a('M-25,-21H25C28,-21 29,-19 29,-17V8C29,11 27,13 24,13H2L-13,27L-11,13H-24C-27,13 -29,11 -29,8V-17C-29,-19 -28,-21 -25,-21Z', LIN.clair) + a('M0,8C-8,2 -13,-3 -11,-9C-9,-15 -1,-14 0,-8C1,-14 9,-15 11,-9C13,-3 8,2 0,8Z', SANG.moyen, 2) },
  { id: 'scenario/opera', dessin: en(a('M-4,-30H4L3,-3H-3Z', BOIS.sombre) + a('M0,-7C8,-7 7,1 13,6C19,16 12,27 0,27C-12,27 -19,16 -13,6C-7,1 -8,-7 0,-7Z', BOIS.clair) + rond(0, 11, 5, ENCRE) + trait('M-1.4,-27V21M1.4,-27V21', LIN.clair, 1) + a('M-7,20H7V23.6H-7Z', BOIS.sombre, 1.6) + c('M-7,-27H7', OR.moyen, 1.6), 0, 0, 32) },
  { id: 'nautique/vent', dessin: c('M-27,-7H8C20,-7 19,-23 8,-22C3,-21 2,-17 4,-14M-23,4H19C31,4 30,19 19,19C14,19 12,15 14,12M-27,15H3', EAU.clair, 4) },
  { id: 'nautique/natation', dessin: c('M-19,8L-6,-15L11,4', PEAU.moyen, 7) + r(17, -8, 8.4, PEAU.moyen) + nu('M9.6,-10C10,-17.6 24,-18 24.6,-9C20,-12 14,-13 9.6,-10Z', CUIR.sombre) + c('M-26,10C-21,3 -15,3 -9,9C-3,15 4,15 10,9C16,3 21,3 26,9', EAU.moyen, 5) + c('M-24,22C-18,16 -12,16 -6,21C0,26 7,26 13,21C18,17 22,17 26,20', EAU.clair, 4) },
  { id: 'action/servir-l-engin', dessin: a('M-26,-2L10,-20C16,-22 21,-12 16,-8L-17,12C-26,15 -31,3 -26,-2Z', FER.sombre) + nu('M-23,-1L11,-18C14,-18 15,-16 15,-14L-20,4Z', FER.moyen) + r(-4, 15, 11.6, BOIS.moyen) + en(trait('M-9,0H9M0,-9V9M-6,-6L6,6M-6,6L6,-6', BOIS.sombre, 2.4), -4, 15) + r(-4, 15, 3, FER.clair, 1.8) + trait('M20,-20L28,-26M22,-13L31,-14', OR.clair, 3) },
  { id: 'action/ramasser', dessin: a('M-7,-17C-15,-9 -23,2 -22,13C-21,24 21,24 22,13C23,2 15,-9 7,-17Z', CUIR.clair) + nu('M-7,-14C-14,-7 -20,3 -19.6,12C-19,18 -12,20 -7,20.6C-13,9 -10,-4 -3,-14Z', '#d9a066') + a('M-11,-26C-5,-21 5,-21 11,-26L7,-15H-7Z', CUIR.moyen) + c('M-8,-15H8', OR.moyen, 2.4) },
  { id: 'interface/ajouter', dessin: main(CUIR) },
  { id: 'interface/fin-du-tour', dessin: a('M-15,-23H15C15,-9 5,-5 5,0C5,5 15,9 15,23H-15C-15,9 -5,5 -5,0C-5,-5 -15,-9 -15,-23Z', '#d6e7e8') + nu('M-10,-13H10C8,-7 2,-4 1.4,0L1.4,8C6,11 12,15 12.6,21.6H-12.6C-12,15 -6,11 -1.4,8V0C-2,-4 -8,-7 -10,-13Z', OR.moyen) + nu('M-12.4,-21.6H-8C-8,-12 -4,-7 -3,-3C-8,-8 -12,-12 -12.4,-21.6Z', '#ffffff') + a('M-20,-29H20V-22H-20Z', BOIS.moyen) + a('M-20,22H20V29H-20Z', BOIS.moyen) + trait('M-17,-27H16M-17,24H16', BOIS.clair, 1.6) },
  { id: 'ressource/determination', dessin: en(enclume(OR, SANG.moyen), 0, 0) + en(flamme(SANG), 0, 0, 0, 0.56) },
  { id: 'action/mettre-pied-a-terre', dessin: en(botte(), -8, 5, 0, 0.8) + fleche('M20,-26V2', 'M9,1L20,20L31,1Z') },
  { id: 'action/quitter-le-poste', dessin: a('M-22,27V-20C-22,-30 6,-30 6,-20V27Z', BOIS.sombre) + nu('M-17.6,25V-18C-17,-24 1,-24 1.6,-18V25Z', '#f7d98a') + fleche('M-8,6H14', 'M12,-6L30,6L12,18Z') },
  { id: 'interface/nouveau-round', dessin: nu(etoile(30, 20, 12), OR.sombre) + en(epee(1.2), -17, 17, 45) + en(epee(1.2), 17, 17, -45) },
  { id: 'interface/attendre', dessin: a('M-5,-30H5V-20H-5Z', OR.moyen) + r(0, 5, 22, OR.moyen) + rond(0, 5, 16.6, LIN.clair) + trait('M0,-7V-4M0,14V17M-12,5H-9M9,5H12', ENCRE, 2) + trait('M0,-3V5L7,9', ENCRE, 2.8) },
  { id: 'interface/fait', dessin: c('M-20,2L-6,17L21,-16', '#6cc257', 7) + trait('M-19,1L-6,15L20,-17', '#b9f0a4', 2) },
  { id: 'interface/interdit', dessin: c('M-17,-17L17,17M17,-17L-17,17', SANG.moyen, 7) + trait('M-17,-18L-1,-2M17,-18L-17,16', SANG.clair, 1.8) },
  { id: 'interface/reglages', dessin: tourne(8, a('M-6,-17L-4.4,-28H4.4L6,-17Z', FER.moyen)) + r(0, 0, 19, FER.moyen) + nu('M-16.6,2A16.8,16.8 0 0 1 4,-16.4C-6,-12 -11,-6 -12,8Q-16,6 -16.6,2Z', FER.clair) + r(0, 0, 8, FER.sombre) + rond(0, 0, 4, ENCRE) },
  { id: 'navigation/journal', dessin: a('M-17,-22H15C22,-22 22,-12 15,-12V20H-17Z', LIN.clair) + nu('M8,-20.6H15C19,-20 19,-14 15,-13.4H13.4V18.6H8Z', LIN.sombre, 'opacity=".5"') + a('M-24,14H11V20C11,27 4,28 1,26H-19C-24,26 -26,19 -24,14Z', LIN.moyen) + trait('M-11,-14H8M-11,-7H8M-11,0H5M-11,7H8', '#6d5a3c', 2.4) },
  { id: 'action/tir-immobile', dessin: a('M-13,5L-3,7L-7,20L-10,29H-29V23H-17Z', CUIR.sombre) + a('M-9,3L15,4C19,5 19,9 18,12L17,23H24V29H9V13H-8Z', CUIR.moyen) + a('M-15,-11C-9,-15 -1,-14 3,-10L4,8H-13Z', SANG.moyen) + nu('M-13,-9.6C-11,-11 -9,-11.6 -7,-11.8L-6,6.8H-11.4Z', SANG.clair) + r(-4, -18, 6.6, PEAU.moyen) + a('M-17,-21C-12,-32 4,-32 8,-20C0,-24 -9,-24 -17,-21Z', BOIS.sombre) + en(dessinDArme('arbalete', {}), 9, -5, 90, 1.02) + c('M-9,-7L-3,0L7,-4', SANG.clair, 4) },
  { id: 'action/tir-dans-le-tas', dessin: en(badaud(FER), -9, 13) + en(badaud(CUIR), 17, 13) + en(badaud(SANG), 4, 20) + trait('M-27,-28L-1,-2', ENCRE, 6) + trait('M-27,-28L-1,-2', BOIS.clair, 2.6) + a('M7,6L-5,1L2,-6Z', FER.clair, 2) + a('M-31,-24L-23,-32L-19,-26L-25,-20Z', SANG.moyen, 1.8) },
  { id: 'magie/rune', dessin: rond(0, 0, 29, '#57a9d8', 'opacity=".25"') + a('M-15,-24L10,-28L20,-9L17,20L-3,28L-19,14Z', FER.sombre) + nu('M-13,-22L8,-25.4L3,-20L-9,-17L-13,11L-17,12Z', FER.moyen) + trait('M-6,17V-15L9,-5L-6,3M9,17L-2,1', ENCRE, 8) + trait('M-6,17V-15L9,-5L-6,3M9,17L-2,1', EAU.moyen, 5) + trait('M-6,17V-15L9,-5L-6,3M9,17L-2,1', '#ffffff', 1.6) },
  { id: 'melee/pousser', dessin: en(main(PEAU), -14, 4, 62, 0.74) + en(badaud(EAU), 17, 2, 24, 1.25) + trait('M-2,-22L5,-17M-1,24L6,20', OR.clair, 3) },
  { id: 'melee/desarmer', dessin: en(main(CUIR), -12, 13, -14, 0.62) + en(epee(1.05), 3, -1, 62) + trait('M-20,-18C-16,-26 -8,-29 0,-28M14,12C20,12 25,9 28,4', OR.clair, 3) },
  { id: 'melee/coup-bas', dessin: en(botte(), -6, -3, -38, 0.86) + eclat(19, -14, 1.35) + trait('M-27,12L-19,21M-19,3L-24,-2', OR.moyen, 3) },
  { id: 'melee/coup-tordu', dessin: en(main(PEAU), -11, 9, -24, 0.72) + [[6, -14, 4.6], [16, -21, 3.6], [15, -8, 5], [25, -14, 3.2], [25, -2, 4], [8, -25, 2.8], [18, 5, 3]].map(([x, y, t]) => r(x, y, t, BOIS.clair, 1.8)).join('') },
  { id: 'action/distraire', dessin: a('M-17,14C-15,0 -20,-8 -29,-4C-27,-20 -13,-23 -5,-12C-4,-21 0,-26 0,-30C0,-26 4,-21 5,-12C13,-23 27,-20 29,-4C20,-8 15,0 17,14Z', SANG.moyen) + nu('M0,-24C2,-18 4,-14 5,-9C12,-18 22,-16 26,-7.6C18,-7 14,2 15.4,12.8H0Z', '#5f3f9a') + trait('M0,-26V14', ENCRE, 2) + a('M-19,13H19V22H-19Z', OR.moyen) + [[-29, -2], [0, -29], [29, -2]].map(([x, y]) => r(x * 0.94, y * 0.92, 4, OR.clair, 2)).join('') + trait('M-13,17.5H13', OR.sombre, 2) },
  { id: 'action/tester', dessin: a('M0,-28L25,-8L15,26H-15L-25,-8Z', SANG.moyen) + nu('M0,-26L-13,2L-23,-7Z', SANG.clair) + nu('M13,2L23,-7L14,24.4L0,17Z', SANG.sombre) + a('M0,-27L13,3L0,17L-13,3Z', SANG.moyen, 1.8) + trait('M-25,-8L-13,3M25,-8L13,3M0,17V26', ENCRE, 1.8) + trait('M-4,-3L0,-7V7', LIN.clair, 3) },
];
const DESSIN_DE_L_ICONE: ReadonlyMap<string, string> = new Map(OBJETS.map((o) => [o.id, o.dessin]));

/** L'objet de l'icône `id`, tel qu'un sort le reprend. */
const objet = (id: string): string => garanti(DESSIN_DE_L_ICONE.get(id), id, 'objet peint');
/** Un renfort : ce qu'il hausse, dans la lueur de sa magie, et la flèche qui monte. */
const hausse = (dessin: string) => (m: Matiere): string => rond(0, 0, 30, m.moyen, 'opacity=".25"') + en(dessin, -4, 1, 0, 0.9) + en(a('M0,-13L12,1H5V13H-5V1H-12Z', m.clair, 2.4), 21, 14, 0, 0.82);

/** Ce qu'un sort fait, dessiné à la lueur de sa magie. */
const MOTIFS: ReadonlyMap<string, (m: Matiere) => string> = new Map(Object.entries<(m: Matiere) => string>({
  projectile: (m) => a('M-29,25C-24,8 -12,-6 1,-14L12,1C2,10 -12,20 -29,25Z', m.moyen, 2) + nu('M-22,18C-16,6 -6,-4 4,-8L8,0C0,8 -10,14 -22,18Z', m.clair) + r(11, -10, 12.6, m.moyen) + rond(12, -11, 7.6, m.clair) + rond(13, -12, 3.6, '#ffffff') + trait('M-22,-4L-12,-14M2,24L10,15', m.clair, 3),
  zone: (m) => a(etoile(30, 17, 9), m.moyen) + nu(etoile(21, 12, 9), m.clair) + rond(0, 0, 7, '#ffffff'),
  soin: (m) => rond(0, 0, 28, m.moyen, 'opacity=".25"') + a('M0,25C-17,12 -26,2 -23,-10C-20,-22 -4,-22 0,-9C4,-22 20,-22 23,-10C26,2 17,12 0,25Z', SANG.moyen) + nu('M-2,18C-13,9 -21,1 -19,-9C-17,-15 -11,-16 -7,-13C-14,-8 -10,6 -2,18Z', SANG.clair) + nu('M-3,-6H3V0H9V6H3V12H-3V6H-9V0H-3Z', '#ffffff'),
  armure: (m) => rond(0, 0, 30, m.moyen, 'opacity=".25"') + en(enclume(m, m.sombre), 0, 0, 0, 1.05) + nu(etoile(9, 3.6, 4), '#ffffff'),
  renfort: (m) => [14, 1, -12].map((y, i) => en(a('M0,-13L21,5V15L0,-2L-21,15V5Z', [m.sombre, m.moyen, m.clair][i], 2.2), 0, y + 1, 0, 1 - i * 0.13)).join(''),
  'renfort-capacite-de-combat': hausse(objet('melee/au-contact')),
  'renfort-capacite-de-tir': hausse(objet('action/tirer')),
  'renfort-force': hausse(objet('melee/poing')),
  'renfort-endurance': hausse(a('M-5,27L-3,8H4L6,27Z', BOIS.moyen) + r(-13, 0, 11, '#4c8f3a') + r(13, 0, 11, '#4c8f3a') + r(0, -13, 13, '#6cb352') + nu('M-9,-15C-8,-23 2,-24 5,-20C-1,-20 -5,-17 -6,-12Z', '#a6de86')),
  'renfort-initiative': hausse(a('M-30,0C-17,-19 17,-19 30,0C17,19 -17,19 -30,0Z', LIN.clair) + r(0, 0, 12, '#3f7fb5', 2) + rond(0, 0, 5.4, ENCRE) + rond(-4, -4, 3, '#ffffff')),
  'renfort-agilite': hausse(botte()),
  'renfort-dexterite': hausse(main(PEAU)),
  'renfort-intelligence': hausse(objet('action/incanter')),
  'renfort-force-mentale': hausse(objet('ressource/determination')),
  'renfort-sociabilite': hausse(a('M-25,16L-29,-13L-13,0L0,-23L13,0L29,-13L25,16Z', OR.moyen) + a('M-25,15H25V24H-25Z', OR.sombre) + nu('M-22,13L-25,-6L-13,4L-1,-17L-4,13Z', OR.clair) + r(-29, -14, 3.4, SANG.moyen, 2) + r(0, -24, 3.8, SANG.moyen, 2) + r(29, -14, 3.4, SANG.moyen, 2)),
  delivrance: (m) => rond(0, 0, 29, m.moyen, 'opacity=".25"') + [[-19, 13, -40], [19, -13, -40]].map(([x, y, t]) => en(`<rect x="-14" y="-8" width="28" height="16" rx="8" fill="none" stroke="${ENCRE}" stroke-width="10"/><rect x="-14" y="-8" width="28" height="16" rx="8" fill="none" stroke="${FER.moyen}" stroke-width="5.6"/>`, x * 0.75, y * 0.75, t)).join('') + a(etoile(17, 6, 7), m.clair, 2) + rond(0, 0, 4, '#ffffff'),
  chance: (m) => rond(0, 0, 29, m.moyen, 'opacity=".25"') + objet('ressource/chance'),
  egide: (m) => r(0, 0, 28, m.moyen) + rond(0, 0, 22.6, m.sombre) + en(main(LIN), 0, 1, 0, 0.78),
  griffe: (m) => rond(0, 0, 29, m.moyen, 'opacity=".25"') + [-15, 0, 15].map((x) => en(a('M7,-27C5,-8 1,10 -9,27C-10,8 -6,-12 7,-27Z', SANG.moyen) + nu('M5,-21C2,-6 -2,8 -7,19C-7,4 -3,-9 5,-21Z', SANG.clair), x, 0)).join(''),
  souffle: (m) => rond(0, 0, 29, m.moyen, 'opacity=".25"') + [[-8, 9, 15], [13, -4, 10], [-5, -19, 7]].map(([x, y, t]) => r(x, y, t, EAU.moyen) + rond(x - t * 0.3, y - t * 0.32, t * 0.36, EAU.clair)).join(''),
  repos: (m) => rond(0, 0, 29, m.moyen, 'opacity=".25"') + objet('interface/attendre'),
  commandements: (m) => rond(0, 0, 29, m.moyen, 'opacity=".25"') + c('M0,-22V22M-22,-14H22', OR.moyen, 3.6) + a('M-12,21H12V27H-12Z', OR.sombre) + r(0, -23, 4, OR.clair, 2) + [-21, 21].map((x) => trait(`M${x},-14L${x - 9},7M${x},-14L${x + 9},7`, ENCRE, 2) + a(`M${x - 11},6H${x + 11}C${x + 9},16 ${x - 9},16 ${x - 11},6Z`, OR.moyen)).join(''),
  malefice: (m) => nu(etoile(31, 23, 11), m.sombre) + en(crane(lueur(melange(m.moyen, '#e8e0cc', 0.55)), m.clair), 0, 1, 0, 0.94),
  invocation: (m) => `<circle r="26" fill="${m.sombre}" stroke="${ENCRE}" stroke-width="2.4"/><circle r="22" fill="none" stroke="${m.clair}" stroke-width="2"/>` + trait('M0,-21L12.3,17L-20,-6.5H20L-12.3,17Z', m.clair, 2.4) + rond(0, 0, 5, '#ffffff'),
  passage: (m) => `<ellipse rx="20" ry="28" fill="${m.sombre}" stroke="${ENCRE}" stroke-width="2.4"/><ellipse rx="15" ry="22" fill="${m.moyen}"/>` + trait('M9,12C-6,20 -15,3 -5,-8C3,-16 13,-6 7,3C3,8 -4,5 -2,-1', m.clair, 4) + rond(1, 0, 2.6, '#ffffff'),
  lumiere: (m) => tourne(8, a('M-4,-18L0,-31L4,-18Z', m.moyen, 2)) + r(0, 0, 14, m.clair) + rond(-2, -2, 8, '#ffffff'),
  cle: (m) => rond(0, 0, 28, m.moyen, 'opacity=".25"') + en(`<circle cy="-15" r="9" fill="none" stroke="${ENCRE}" stroke-width="10"/><circle cy="-15" r="9" fill="none" stroke="${OR.moyen}" stroke-width="5.4"/>` + c('M0,-5V25M0,15H9M0,24H11', OR.moyen, 4.6) + trait('M-1,-3V24', OR.clair, 1.6), 0, 0, 38),
  vent: (m) => c('M-27,-7H8C20,-7 19,-23 8,-22C3,-21 2,-17 4,-14M-23,4H19C31,4 30,19 19,19C14,19 12,15 14,12M-27,15H3', m.clair, 4.4),
  regard: (m) => a('M-30,0C-17,-19 17,-19 30,0C17,19 -17,19 -30,0Z', LIN.clair) + r(0, 0, 12, m.moyen, 2) + rond(0, 0, 5.4, ENCRE) + rond(-4, -4, 3, '#ffffff') + trait('M-18,-17L-22,-24M0,-20V-28M18,-17L22,-24', m.clair, 3),
  hate: (m) => a('M-6,-16C-20,-25 -30,-15 -29,-9C-24,-11 -21,-10 -19,-8C-24,-8 -27,-5 -26,-1C-20,-3 -14,1 -8,-1Z', LIN.clair, 2) + en(botte(), 4, 2, 0, 0.95) + trait('M-28,9H-14M-30,17H-15', m.clair, 3),
  lame: (m) => rond(0, 0, 28, m.moyen, 'opacity=".25"') + trait('M-18,18L20,-20', m.moyen, 17, 'opacity=".55"') + trait('M-14,14L19,-19', m.clair, 11, 'opacity=".7"') + en(epee(1.4), -19, 19, 45),
  entrave: (m) => [-13, 0, 13].map((y) => `<ellipse cy="${y}" rx="21" ry="7.4" fill="none" stroke="${ENCRE}" stroke-width="9"/><ellipse cy="${y}" rx="21" ry="7.4" fill="none" stroke="${y ? m.moyen : m.clair}" stroke-width="4.8"/>`).join(''),
  feu: flamme,
  charme: (m) => a(etoile(29, 11, 4), m.moyen) + nu(etoile(20, 7.6, 4), m.clair) + rond(0, 0, 5, '#ffffff') + eclat(20, -20, 0.6, m) + eclat(-20, 20, 0.6, m),
}));

const cadre = (dessin: string) => `<svg class="objet-peint" viewBox="${CADRE}" aria-hidden="true">${dessin}</svg>`;

/** `couleur` assez claire pour se lire sur la nuit des écrans. */
const lisible = (couleur: string): string => {
  const [rouge, vert, bleu] = [1, 3, 5].map((k) => parseInt(couleur.slice(k, k + 2), 16) / 255);
  return melange(couleur, '#ffffff', Math.max(0, 0.45 - (0.3 * rouge + 0.59 * vert + 0.11 * bleu)));
};
/** Le contour d'un sort : un cercle à la `couleur` de sa magie, quatre éclats à ses pointes, qu'aucun autre geste ne porte. */
const cercle = (dessin: string, couleur: string): string => {
  const m = lueur(lisible(couleur));
  return `<svg class="objet-peint de-magie" viewBox="-46 -46 92 92" aria-hidden="true">${r(0, 0, 37, melange(m.sombre, ENCRE, 0.62), 11)}${rond(0, 0, 37, 'none', `stroke="${m.moyen}" stroke-width="6"`)}${rond(0, 0, 38.6, 'none', `stroke="${m.clair}" stroke-width="1.4"`)}${en(dessin, 0, 0, 0, 0.9)}${tourne(4, a('M0,-45.5L5.4,-37L0,-28.5L-5.4,-37Z', m.clair, 2), 45)}</svg>`;
};

/** L'objet peint de l'icône `id`, ou celui du sort qu'elle désigne (`sort/<motif>/<couleur>`) ; `undefined` quand rien ne la peint. */
export function objetPeint(id: string): string | undefined {
  const [, motif, couleur] = id.split('/');
  const dessin = couleur ? MOTIFS.get(motif)?.(lueur(lisible(couleur))) : DESSIN_DE_L_ICONE.get(id);
  return dessin === undefined ? undefined : couleur ? cercle(dessin, couleur) : cadre(dessin);
}

/** Une arme `dessin` debout, le poing à l'origine, haute de `longueur` : couchée en travers du cadre, sa pointe en haut, sa hampe coupée au bord. */
export function armePeinte(dessin: string, longueur: number): string {
  const k = Math.max(1.25, Math.min(1.7, 64 / (longueur + 10)));
  const poing = Math.max((k * (longueur - 10)) / 2, k * longueur - 30) / Math.SQRT2;
  return cadre(en(dessin, -poing, poing, 45, k));
}
