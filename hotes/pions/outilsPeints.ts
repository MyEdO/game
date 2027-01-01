/** Les outils et les biens peints hors du combat (MyEdO/game#7801) : ce qui ouvre une page, ce que le lieu offre, ce qui se gagne et se porte. */
import { armeSeule } from './armes';
import { a, BOIS, c, CUIR, EAU, en, FER, LIN, nu, OR, PEAU, r, SANG, tourne, type Matiere } from './pinceaux';
import { BRONZE, ENCRE, rond, trait } from './trace';

const HERBE = { clair: '#a6de86', moyen: '#58a944', sombre: '#2f6a2a' }, TUILE = { clair: '#e08a5c', moyen: '#b5522f', sombre: '#6f2c1a' };
const NUIT = { clair: '#6d7fc4', moyen: '#2f3c78', sombre: '#161d40' }, PIERRE = { clair: '#d3cdbd', moyen: '#a39c8c', sombre: '#655f54' };

/** Une maison de colombage, sa porte allumée. */
const maison = (toit: Matiere) => a('M-17,-2H17V22H-17Z', LIN.moyen) + nu('M8,-1H15.8V20.8H8Z', LIN.sombre, 'opacity=".7"') + trait('M-16,8H16M-9,-1V21M9,-1V21', BOIS.moyen, 2.6)
  + a('M-24,1L-13,-22H13L24,1Z', toit.moyen) + nu('M-21,-.6L-11.6,-20.6H-4L-9,-.6Z', toit.clair) + trait('M-18,-9H18M-15,-15.6H15', toit.sombre, 1.4) + a('M-5,22V11C-5,5 5,5 5,11V22Z', '#f7d98a', 2);
const tente = () => a('M0,-24L28,22H-28Z', CUIR.clair) + nu('M0,-22L-25,20.6H-12Z', '#d9a066') + nu('M0,-22L25,20.6H15Z', CUIR.moyen, 'opacity=".8"') + a('M0,-8L10,22H-10Z', CUIR.sombre) + trait('M0,-24L-5,-31M0,-24L5,-31', ENCRE, 4.4) + trait('M0,-24L-5,-31M0,-24L5,-31', BOIS.clair, 1.8);
const piece = (x: number, y: number, m: Matiere = OR) => r(x, y, 7, m.moyen, 2) + rond(x - 1, y - 1, 4.2, 'none', `stroke="${m.clair}" stroke-width="1.6"`);
const bourse = () => a('M-8,-13C-20,-6 -24,6 -22,16C-20,27 16,27 18,16C20,6 16,-6 6,-13Z', CUIR.clair) + nu('M-8,-11C-17,-4 -21,6 -19.6,15C-19,20 -13,21.6 -9,22.4C-14,11 -11,-2 -4,-11Z', '#d9a066')
  + a('M-13,-23C-7,-19 5,-19 11,-23L7,-12H-9Z', CUIR.moyen) + c('M-9,-12H7', OR.moyen, 2.4) + piece(17, 19) + piece(24, 11) + piece(8, 23);
const livre = (m: Matiere) => a('M-22,-24H16C20,-24 22,-22 22,-18V24H-18C-22,24 -24,22 -24,18V-20C-24,-23 -23,-24 -22,-24Z', m.moyen) + a('M-21,17H22V24H-18C-23,24 -23,17 -18,17Z', LIN.clair, 2) + nu('M-22,-22H-15V16C-19,16 -21,17 -22,18Z', m.sombre)
  + a('M4,-14L13,-4L4,6L-5,-4Z', OR.moyen, 2) + rond(4, -4, 3, SANG.moyen);
const heure = (nuit: boolean) => r(0, 0, 27, nuit ? NUIT.moyen : '#7fc3e8') + (nuit
  ? nu('M-24,0A24,24 0 0 0 24,0Z', NUIT.sombre, 'opacity=".55"') + a('M4,-20C-15,-17 -17,13 6,19C-2,8 -4,-9 4,-20Z', '#fff0b8', 2) + [[14, -10, 2.4], [17, 5, 1.8], [8, -1, 1.6]].map(([x, y, t]) => rond(x, y, t, '#ffffff')).join('')
  : tourne(8, a('M-3.4,-13L0,-22L3.4,-13Z', OR.moyen, 1.6)) + r(0, 0, 11, OR.clair, 2) + rond(-3, -3, 4, '#fff8dc'));
const caisse = () => a('M-23,-8H23V22H-23Z', BOIS.moyen) + nu('M-21.6,-6.6H21.6V2H-21.6Z', BOIS.clair) + trait('M-22,7H22', BOIS.sombre, 2) + trait('M-15,-7V21M15,-7V21', ENCRE, 6) + trait('M-15,-7V21M15,-7V21', FER.moyen, 2.8);
const feuille = () => a('M-19,-26H9L20,-15V26H-19Z', LIN.clair) + a('M9,-26V-15H20Z', LIN.sombre, 2) + trait('M-12,-15H3M-12,-7H13M-12,1H13M-12,9H4', '#8b7a57', 2.2) + r(11, 17, 6.4, SANG.moyen, 2) + rond(9.6, 15.4, 2, SANG.clair);
const coffre = () => a('M-24,-3C-24,-22 24,-22 24,-3Z', BOIS.clair) + a('M-24,-3H24V22H-24Z', BOIS.moyen) + nu('M-22,-1.6H22V4H-22Z', BOIS.sombre) + c('M-14,-14V21M14,-14V21', OR.moyen, 2.6) + a('M-6,-7H6V8H-6Z', OR.moyen) + rond(0, -1, 2.4, ENCRE) + trait('M0,0V4', ENCRE, 2.4);
const marteau = () => en(armeSeule('marteau_guerre'), -14, 17, 40, 1.12);
const fut = (canon: Matiere) => a('M-27,1L9,-19C16,-22 21,-11 15,-7L-17,13C-27,17 -33,6 -27,1Z', canon.moyen) + nu('M-24,1L10,-17C13,-17 14.6,-15 14.6,-13L-21,5Z', canon.clair) + r(-5, 14, 12, BOIS.moyen) + en(trait('M-10,0H10M0,-10V10M-7,-7L7,7M-7,7L7,-7', BOIS.sombre, 2.4), -5, 14) + r(-5, 14, 3.4, FER.moyen, 2);

/** Les objets, chacun à l'id de l'icône qu'il remplace, dessiné quand un écran le peint : une arme se lit alors à la garde-robe. */
export const OUTILS: readonly { id: string; dessin: () => string }[] = [
  { id: 'interface/jouer', dessin: () => a('M-6,-28H6L4,8H-4Z', SANG.moyen) + nu('M-4,-26H0L-1,6H-3Z', SANG.clair) + r(0, 19, 6.6, SANG.moyen) + rond(-2, 17, 2, SANG.clair) },
  { id: 'interface/sortir', dessin: () => a('M-24,27V-19C-24,-30 6,-30 6,-19V27Z', BOIS.sombre) + nu('M-19.6,25V-17C-19,-24 1,-24 1.6,-17V25Z', '#f7d98a') + c('M-6,6H15', OR.moyen, 5) + a('M12,-6L30,6L12,18Z', OR.moyen) },
  { id: 'interface/oeil', dessin: () => a('M-30,0C-17,-20 17,-20 30,0C17,20 -17,20 -30,0Z', LIN.clair) + r(0, 0, 12.4, EAU.moyen, 2) + rond(0, 0, 5.6, ENCRE) + rond(-4, -4.4, 3.2, '#ffffff') + trait('M-19,-17L-24,-24M0,-21V-29M19,-17L24,-24', OR.moyen, 3) },
  { id: 'interface/verrou', dessin: () => `<path d="M-12,-3V-13C-12,-29 12,-29 12,-13V-3" fill="none" stroke="${ENCRE}" stroke-width="11"/><path d="M-12,-3V-13C-12,-29 12,-29 12,-13V-3" fill="none" stroke="${FER.moyen}" stroke-width="6"/>`
    + a('M-20,-5H20V25H-20Z', OR.moyen) + nu('M-18.4,-3.4H-11V23.4H-18.4Z', OR.clair) + r(0, 7, 4.6, ENCRE, 0) + a('M-2,8H2L4,18H-4Z', ENCRE, 0) },
  { id: 'interface/balance', dessin: () => c('M0,-24V22', OR.moyen, 4) + c('M-22,-17C-10,-22 10,-22 22,-17', OR.moyen, 3.4) + a('M-13,21H13V27H-13Z', OR.sombre) + r(0, -25, 4.4, OR.clair, 2)
    + [[-21, 1], [21, 1]].map(([x]) => trait(`M${x},-16L${x - 9},6M${x},-16L${x + 9},6`, ENCRE, 2) + a(`M${x - 11},5H${x + 11}C${x + 9},16 ${x - 9},16 ${x - 11},5Z`, OR.moyen)).join('') },
  { id: 'navigation/en-ligne', dessin: () => a('M-28,2C-28,-11 28,-11 28,2C28,14 -28,14 -28,2Z', BOIS.moyen) + `<ellipse cy="1" rx="25" ry="8" fill="${BOIS.clair}"/>` + a('M-6,12H6L9,26H-9Z', BOIS.sombre) + [[-19, -11, SANG], [0, -16, EAU], [19, -11, HERBE]].map(([x, y, m]) => en(a('M-7,9C-8,-2 8,-2 7,9Z', (m as Matiere).moyen, 2) + r(0, -5, 5, PEAU.moyen, 2), x as number, y as number)).join('') + rond(-9, 2, 2.6, '#ffffff') + rond(9, 3, 2.6, OR.clair) },
  { id: 'navigation/carnet', dessin: () => livre(CUIR) + trait('M12,-24V-8', ENCRE, 6) + trait('M12,-25V-9', SANG.moyen, 3.4) },
  { id: 'navigation/compendium', dessin: () => livre({ clair: '#8b6bc9', moyen: '#5b3578', sombre: '#351d4a' }) },
  { id: 'navigation/charger', dessin: () => feuille() },
  { id: 'navigation/scenarios-de-test', dessin: () => r(0, 0, 27, SANG.moyen) + rond(0, 0, 19, LIN.clair) + rond(0, 0, 12, SANG.moyen) + rond(0, 0, 5, OR.clair) + c('M3,-3L25,-25', BOIS.clair, 3) + a('M22,-30L31,-31L30,-22L24,-19L19,-24Z', EAU.moyen, 2) },
  { id: 'navigation/editeur', dessin: () => a('M-24,26C-20,2 0,-24 27,-28C27,-10 12,10 -12,14Z', LIN.clair) + nu('M-14,12C8,8 24,-8 25.6,-25C14,-10 0,2 -14,12Z', LIN.sombre) + trait('M-24,27C-14,8 4,-8 22,-24', ENCRE, 2.2) },
  { id: 'expedition/cartographie', dessin: () => a('M-27,-18L-9,-24L9,-18L27,-24V18L9,24L-9,18L-27,24Z', LIN.clair) + nu('M-9,-22.6L9,-16.6V22.4L-9,16.4Z', LIN.moyen) + `<path d="M-20,14C-14,-4 -2,14 5,1" fill="none" stroke="${SANG.moyen}" stroke-width="3" stroke-dasharray="5 3.4"/>` + trait('M10,-10L20,0M20,-10L10,0', SANG.moyen, 4) },
  { id: 'voyage/boussole', dessin: () => r(0, 0, 27, OR.moyen) + rond(0, 0, 21, LIN.clair, `stroke="${OR.sombre}" stroke-width="2"`) + trait('M0,-19V-15M0,19V15M-19,0H-15M19,0H15', ENCRE, 2.4)
    + en(a('M0,-16L5,0H-5Z', SANG.moyen, 1.8) + a('M0,16L5,0H-5Z', EAU.sombre, 1.8), 0, 0, 34) + r(0, 0, 2.8, OR.clair, 1.6) },
  { id: 'outil-de-carte/personnage', dessin: () => en(a('M-9,17C-10,2 10,2 9,17Z', EAU.moyen) + r(0, -4, 6.6, PEAU.moyen), -14, 1) + en(a('M-9,17C-10,2 10,2 9,17Z', HERBE.moyen) + r(0, -4, 6.6, PEAU.moyen), 14, 1) + en(a('M-12,18C-13,0 13,0 12,18Z', SANG.moyen) + nu('M-10,16.6C-10,5 -5,4 -2,4L-4,16.6Z', SANG.clair) + r(0, -8, 8.4, PEAU.moyen) + a('M-8.6,-9C-9,-21 9,-21 8.6,-9C4,-13 -4,-13 -8.6,-9Z', CUIR.moyen, 2), 0, 6) },
  { id: 'temps/nuit', dessin: () => heure(true) },
  { id: 'temps/heure', dessin: () => heure(false) },
  { id: 'repos/campement', dessin: () => tente() },
  { id: 'repos/chez-soi', dessin: () => en(maison(TUILE), 0, 3) },
  { id: 'scenario/village', dessin: () => en(maison({ clair: '#8fb4d8', moyen: '#4f789e', sombre: '#2d4866' }), 12, -5, 0, 0.68) + en(maison(TUILE), -9, 6, 0, 0.8) },
  { id: 'scenario/siege', dessin: () => a('M-24,26V-14H-24V-24H-14V-17H-6V-24H6V-17H14V-24H24V26Z', PIERRE.moyen) + nu('M-22,24.6V-22H-16V24.6Z', PIERRE.clair) + trait('M-12,-6H-3M4,-6H15M-16,4H-10M10,4H20M-14,14H-9M12,14H18', PIERRE.sombre, 2) + a('M-8,26V11C-8,1 8,1 8,11V26Z', BOIS.sombre) + trait('M-3,6V25M3,6V25', FER.moyen, 2) },
  { id: 'scenario/tresor', dessin: () => coffre() },
  { id: 'fichier/enregistrer', dessin: () => coffre() },
  { id: 'scenario/embuscade', dessin: () => a('M-29,20C-31,4 -20,1 -17,-5C-12,-17 0,-17 4,-9C12,-16 22,-9 22,0C31,4 30,16 28,20Z', HERBE.moyen) + nu('M-26,17C-27,6 -18,4 -15,-2C-11,-12 -3,-13 1,-8C-9,-4 -13,8 -13,17Z', HERBE.clair, 'opacity=".7"') + a('M-10,2H12V12H-10Z', '#14220f', 0) + rond(-4, 7, 3.4, '#ffffff') + rond(6, 7, 3.4, '#ffffff') + rond(-3, 7.4, 1.6, ENCRE) + rond(7, 7.4, 1.6, ENCRE) + a('M-30,19H30V25H-30Z', HERBE.sombre) },
  { id: 'ressource/bourse', dessin: () => bourse() },
  { id: 'ressource/experience', dessin: () => a('M0,-28L8.4,-10L28,-8L13.4,5.6L17.4,25L0,15L-17.4,25L-13.4,5.6L-28,-8L-8.4,-10Z', OR.moyen) + nu('M0,-24L0,12L-14.6,20.6L-11.2,5L-23,-6L-7.2,-7.8Z', OR.clair) },
  { id: 'ressource/vivres', dessin: () => a('M-26,10C-29,-7 -12,-17 4,-14C18,-12 27,-2 25,9C23,19 -24,20 -26,10Z', '#c98a45') + nu('M-23,6C-24,-5 -10,-13 2,-11.6C-8,-8 -16,-1 -17,11C-21,10.6 -23,9 -23,6Z', '#eab872') + trait('M-9,-9L-3,1M2,-11L8,0M13,-7L18,3', '#7c4c1f', 2.8) },
  { id: 'objet/consommable', dessin: () => a('M-7,-27H7V-14C17,-8 21,1 21,10C21,21 11,26 0,26C-11,26 -21,21 -21,10C-21,1 -17,-8 -7,-14Z', '#cfe3e0') + nu('M-18.8,6C-10,2 -4,9 4,6C10,3 14,4 18.8,6C21,17 12,24 0,24C-12,24 -21,17 -18.8,6Z', HERBE.moyen) + nu('M-15,10C-14,17 -9,20 -6,21C-9,16 -10,12 -10,7Z', HERBE.clair) + a('M-9,-31H9V-24H-9Z', BOIS.clair, 2) },
  { id: 'objet/divers', dessin: () => caisse() },
  { id: 'objet/sac', dessin: () => a('M-9,-15C-21,-6 -26,6 -24,17C-22,28 22,28 24,17C26,6 21,-6 9,-15Z', CUIR.clair) + nu('M-9,-12C-18,-4 -23,6 -21.6,16C-21,22 -14,24 -9,24C-15,11 -12,-2 -5,-12Z', '#d9a066') + a('M-13,-26C-6,-21 6,-21 13,-26L9,-13H-9Z', CUIR.moyen) + c('M-10,-13H10', OR.moyen, 2.4) },
  { id: 'objet/pot', dessin: () => a('M-13,-21H13V-14C24,-8 24,14 13,25H-13C-24,14 -24,-8 -13,-14Z', TUILE.moyen) + nu('M-11,-13C-20,-6 -20,12 -11.6,23H-6C-13,11 -13,-3 -5,-13Z', TUILE.clair) + a('M-16,-26H16V-19H-16Z', TUILE.sombre) + trait('M-18,3H18', TUILE.sombre, 3) },
  { id: 'objet/cape', dessin: () => a('M-9,-24C-5,-28 5,-28 9,-24C15,-9 22,8 26,24C15,29 8,22 0,25C-8,22 -15,29 -26,24C-22,8 -15,-9 -9,-24Z', EAU.sombre) + nu('M-8,-20C-13,-6 -19,9 -22.6,22.4C-18,24 -14,23.6 -11,22.8C-10,6 -7,-8 -3,-19Z', EAU.moyen) + trait('M3,-16C5,-2 7,12 8,21', '#173c56', 2.2) + r(0, -21, 4.4, OR.moyen, 2) },
  { id: 'objet/munition', dessin: () => a('M-9,-9L13,-1L6,28L-16,20Z', CUIR.moyen) + nu('M-8,-6L-1,-4L-8,21L-13.6,19Z', CUIR.clair) + [[-5, -8], [3, -5], [10, -3]].map(([x, y]) => trait(`M${x},${y}L${x + 5},${y - 16}`, ENCRE, 4.6) + trait(`M${x},${y}L${x + 5},${y - 16}`, BOIS.clair, 2) + a(`M${x + 2},${y - 13}L${x + 4},${y - 23}L${x + 11},${y - 21}L${x + 8},${y - 11}Z`, SANG.moyen, 1.6)).join('') + c('M-7,1L10,7', OR.moyen, 2) },
  { id: 'objet/bouclier', dessin: () => a('M-21,-22C-9,-25 9,-25 21,-22C23,3 14,20 0,28C-14,20 -23,3 -21,-22Z', FER.moyen) + a('M-16,-17.6C-7,-20 7,-20 16,-17.6C17,2 10,14 0,21C-10,14 -17,2 -16,-17.6Z', SANG.moyen, 1.8) + nu('M-14.6,-16.4C-9,-18 -4,-18.4 0,-18.4V19C-9,12.6 -15.4,1 -14.6,-16.4Z', LIN.moyen) + r(0, -1, 5.4, OR.moyen, 2) },
  { id: 'objet/dague', dessin: () => en(armeSeule('dague'), -12, 14, 42, 2.4) },
  { id: 'objet/hache', dessin: () => en(armeSeule('hache'), -15, 18, 40, 1.45) },
  { id: 'objet/marteau', dessin: marteau },
  { id: 'navigation/atelier', dessin: marteau },
  { id: 'objet/lance', dessin: () => en(armeSeule('lance'), -8, 10, 41, 0.76) },
  { id: 'objet/fleau', dessin: () => en(armeSeule('fleau'), -15, 16, 40, 1.75) },
  { id: 'objet/baton', dessin: () => en(armeSeule('baton'), -5, 7, 41, 0.78) },
  { id: 'objet/arbalete', dessin: () => en(armeSeule('arbalete'), -9, 9, 45, 1.75) },
  { id: 'objet/canon', dessin: () => fut(FER) },
  { id: 'objet/baliste', dessin: () => a('M-24,22L-4,2L2,8L-16,27Z', BOIS.moyen) + `<path d="M-15,-22C6,-24 24,-5 23,15" fill="none" stroke="${ENCRE}" stroke-width="9" stroke-linecap="round"/><path d="M-15,-22C6,-24 24,-5 23,15" fill="none" stroke="${BOIS.clair}" stroke-width="4.8" stroke-linecap="round"/>` + trait('M-15,-22L-8,9L23,15', LIN.sombre, 2) + c('M-9,8L18,-18', BOIS.sombre, 3) + a('M14,-22L28,-28L22,-14Z', FER.clair, 2) },
  { id: 'nautique/cordage', dessin: () => [20, 13].map((k) => `<ellipse rx="${k + 3}" ry="${k - 2}" fill="none" stroke="${ENCRE}" stroke-width="10"/><ellipse rx="${k + 3}" ry="${k - 2}" fill="none" stroke="#c7a66d" stroke-width="5.4"/>`).join('') + c('M20,8C27,14 25,23 14,26', '#c7a66d', 4) + trait('M-20,-9L-14,-7M-10,-16L-7,-11M8,-17L7,-11M19,-10L14,-7M-20,8L-14,7M-7,17L-6,11M8,16L6,11', '#7d6236', 1.8) },
  { id: 'feu/explosif', dessin: () => r(-3, 6, 19, '#3a3f49') + nu('M-18,4C-17,-6 -9,-11 -1,-11C-9,-6 -13,2 -12,12C-16,11 -18,8 -18,4Z', '#7b8494') + a('M5,-14L13,-10L9,-4L2,-9Z', FER.moyen, 2) + `<path d="M10,-12C13,-20 20,-20 21,-24" fill="none" stroke="${ENCRE}" stroke-width="5"/><path d="M10,-12C13,-20 20,-20 21,-24" fill="none" stroke="#c7a66d" stroke-width="2.2"/>` + en(tourne(6, a('M-2.6,-3L0,-9L2.6,-3Z', OR.moyen, 1.2)) + rond(0, 0, 3.6, SANG.clair), 22, -24) },
  { id: 'fichier/document', dessin: () => feuille() },
  { id: 'voyage/fer-a-cheval', dessin: () => `<path d="M-13,23C-29,2 -19,-24 0,-24C19,-24 29,2 13,23" fill="none" stroke="${ENCRE}" stroke-width="14.4"/><path d="M-13,23C-29,2 -19,-24 0,-24C19,-24 29,2 13,23" fill="none" stroke="${FER.moyen}" stroke-width="9.6"/>` + [[-20, 3], [-15, -13], [15, -13], [20, 3]].map(([x, y]) => rond(x, y, 2.2, ENCRE)).join('') + trait('M-9,-22C-15,-19 -18,-14 -19.6,-9', FER.clair, 2.4) },
  { id: 'voyage/diligence', dessin: () => a('M-25,-18H21C25,-18 26,-15 25,-11L20,11H-19L-26,-9C-27,-14 -27,-18 -25,-18Z', SANG.moyen) + nu('M-23,-16H20L19,-11H-24Z', SANG.clair) + a('M-13,-10H-1V0H-11Z', EAU.clair, 2) + a('M5,-10H17L14,0H5Z', EAU.clair, 2) + [[-15, 15, 9], [14, 14, 11]].map(([x, y, t]) => r(x, y, t, BOIS.clair) + en(trait(`M${-t + 2},0H${t - 2}M0,${-t + 2}V${t - 2}`, BOIS.sombre, 2), x, y) + r(x, y, 2.4, BRONZE, 1.6)).join('') },
  { id: 'voyage/navire-a-voile', dessin: () => a('M-28,2H28C25,18 16,23 0,23C-16,23 -25,18 -28,2Z', BOIS.moyen) + nu('M-26,4H26L24.6,9H-24.6Z', BOIS.clair) + c('M0,1V-26', BOIS.sombre, 2.4) + a('M3,-25C16,-21 22,-10 21,-2H3Z', LIN.clair) + a('M-3,-21C-12,-17 -18,-9 -18,-2H-3Z', LIN.sombre) + trait('M-28,27C-20,22 -14,30 -6,26C2,22 8,30 16,26C21,24 25,26 28,28', EAU.moyen, 3) },
  { id: 'voyage/en-selle', dessin: () => en(a('M-27,-15C-23,-24 -15,-19 -12,-13C-3,-7 8,-9 13,-17C19,-25 28,-20 26,-11C23,1 16,6 13,15C8,24 -9,24 -13,15C-16,4 -28,-4 -27,-15Z', CUIR.moyen) + nu('M-24,-14C-21,-19 -17,-16 -14,-11C-7,-5 4,-4 12,-9C6,2 -8,3 -15,-1C-20,-5 -24,-9 -24,-14Z', CUIR.clair) + trait('M8,13V20', ENCRE, 6) + trait('M8,12V20', CUIR.sombre, 3) + `<path d="M1,30V25C1,18 15,18 15,25V30Z" fill="none" stroke="${ENCRE}" stroke-width="6"/><path d="M1,30V25C1,18 15,18 15,25V30Z" fill="none" stroke="${FER.moyen}" stroke-width="2.8"/>`, 0, -3, 0, 0.94) },
  { id: 'medical/jambe', dessin: () => a('M-9,-28H10L7,0L10,14C15,17 23,17 23,24H-8C-10,12 -10,-10 -9,-28Z', BOIS.clair) + nu('M-7,-26H-1C-3,-8 -3,8 -2,22H-6.6C-8,8 -8.4,-8 -7,-26Z', '#dcb583') + c('M-9,-16H9M-8,-5H7', CUIR.moyen, 3) },
];
