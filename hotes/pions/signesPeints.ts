/** Les signes peints (MyEdO/game#5215) : ce qui menace un lieu, ce qui survient dans une bataille, ce que l'on y gagne ou l'on y perd. */
import { a, BOIS, c, crane, CUIR, EAU, eclat, en, etoile, FER, flamme, LIN, lueur, main, nu, OR, OS, PEAU, r, SANG, type Matiere } from './pinceaux';
import { ENCRE, rond, trait } from './trace';

const MALEPIERRE = { clair: '#d9ffb0', moyen: '#7fd63a', sombre: '#2f7a1e' }, OPALE = { clair: '#fdf6ff', moyen: '#b9a6e6', sombre: '#6a54a3' };
const CIEL = { clair: '#dfe7ee', moyen: '#9fb0bf', sombre: '#5b6b7a' }, VENIN = { clair: '#c6e88a', moyen: '#7da23a', sombre: '#44611c' };
const LUEUR_DU_CRANE = '#8cff74';

/** Une gemme taillée. */
const gemme = (m: Matiere) => a('M-12,-10H12L20,0L0,22L-20,0Z', m.moyen) + nu('M-11,-8.6H0L-6,0H-18Z', m.clair) + nu('M7,0H18L1,19.6Z', m.sombre) + trait('M-19,0H19M-6,0L0,21L7,0L0,-9.6Z', ENCRE, 1.4);
/** Une corne, à droite. */
const corne = (m: Matiere) => a('M12,-17C20,-16 24,-21 23,-31C31,-22 30,-7 16,-6Z', m.moyen) + nu('M15,-15.4C22,-14 25.6,-19 25.4,-25C28.4,-18 26,-10 17,-8Z', m.clair);
const cornes = (m: Matiere) => corne(m) + en(corne(m), 0, 0, 0, -1, 1);
const couronne = () => a('M-20,10L-24,-13L-11,-2L0,-20L11,-2L24,-13L20,10Z', OR.moyen) + nu('M-18,8.6L-21,-8L-10,1.6L-1,-14V8.6Z', OR.clair) + a('M-20,9H20V17H-20Z', OR.sombre) + [[-24, -14], [0, -21], [24, -14]].map(([x, y]) => r(x, y, 3.6, SANG.moyen, 2)).join('') + rond(0, 13, 2.6, SANG.clair);
const nuage = (m: Matiere) => a('M-20,2C-31,1 -29,-14 -18,-13C-16,-26 4,-28 8,-17C19,-21 29,-10 23,-2C21,2 17,2 14,2Z', m.moyen) + nu('M-20,0C-27,-1 -26,-11 -17,-10.6C-14,-22 0,-23 4,-16C-6,-16 -12,-9 -11,0Z', m.clair);
const gouttes = (points: readonly (readonly [number, number])[], k: number) => points.map(([x, y]) => en(a('M0,-7C5,0 5,6 0,6C-5,6 -5,0 0,-7Z', EAU.moyen, 1.8) + rond(-1.4, 2.4, 1.3, '#ffffff'), x, y, 14, k)).join('');
const cercle = (rayon: number, m: Matiere, e: number, y = 0) => `<circle cy="${y}" r="${rayon}" fill="none" stroke="${ENCRE}" stroke-width="${e + 4.6}"/><circle cy="${y}" r="${rayon}" fill="none" stroke="${m.moyen}" stroke-width="${e}"/><path d="M${-rayon},${y}A${rayon},${rayon} 0 0 1 0,${y - rayon}" fill="none" stroke="${m.clair}" stroke-width="${e * 0.45}"/>`;
const tentacule = (m: Matiere) => a('M-7,28C-15,8 6,2 2,-11C0,-19 -10,-17 -9,-10C-17,-14 -13,-27 -1,-26C15,-25 17,-8 11,1C7,9 9,19 14,28Z', m.moyen) + nu('M-5,26C-10,10 9,4 5,-11C10,-6 8,1 4,7C0,13 0,20 3,26Z', m.clair) + [[8, -14], [11, -5], [6, 6], [6, 16]].map(([x, y]) => r(x, y, 2.4, m.sombre, 1.2)).join('');

/** Les signes, chacun à l'id de l'icône qu'il remplace. */
export const SIGNES: readonly { id: string; dessin: () => string }[] = [
  { id: 'objet/cristal', dessin: () => rond(0, 2, 29, MALEPIERRE.moyen, 'opacity=".28"') + a('M-22,24L-27,3L-18,-10L-9,2L-8,24Z', MALEPIERRE.moyen) + a('M8,24L10,-1L20,-13L27,2L22,24Z', MALEPIERRE.moyen) + nu('M-21,21L-24.6,4L-18,-6.4L-16,21Z', MALEPIERRE.clair) + nu('M20,21L21,-8L24.6,3L20.6,21Z', MALEPIERRE.sombre)
    + a('M-12,25L-13,-9L1,-29L13,-10L11,25Z', MALEPIERRE.moyen) + nu('M-10,23L-11,-8L0,-24.6L-2,-6L-3,23Z', MALEPIERRE.clair) + nu('M5,23L6,-7L2,-24L11,-9L9.4,23Z', MALEPIERRE.sombre) + trait('M-2,-6L6,-7', ENCRE, 1.2) },
  { id: 'objet/joyau', dessin: () => en(gemme(SANG), 0, -4, 0, 1.25) + eclat(-18, -20, 0.7) },
  { id: 'objet/amulette', dessin: () => `<path d="M-19,-29C-15,-9 -8,-4 0,-2C8,-4 15,-9 19,-29" fill="none" stroke="${ENCRE}" stroke-width="6.4"/><path d="M-19,-29C-15,-9 -8,-4 0,-2C8,-4 15,-9 19,-29" fill="none" stroke="${OR.moyen}" stroke-width="2.8" stroke-dasharray="3.6 1.8"/>` + r(0, 11, 16, OR.moyen) + r(0, 11, 10.6, OPALE.moyen, 2) + nu('M-7,10C-7,4 -2,2 2,3C-2,6 -4,10 -3,16C-6,15 -7,13 -7,10Z', OPALE.clair) },
  { id: 'objet/anneau', dessin: () => cercle(16, OR, 6.4, 9) + en(gemme(EAU), 0, -14, 0, 0.72) },
  { id: 'objet/couronne', dessin: () => en(couronne(), 0, 3, 0, 1.12) },
  { id: 'objet/main', dessin: () => main(PEAU) },
  { id: 'interface/etoile', dessin: () => a(etoile(30, 13, 5), OR.moyen) + nu(etoile(20, 9, 5), OR.clair) },
  { id: 'interface/fermer', dessin: () => c('M-16,-16L16,16M16,-16L-16,16', LIN.moyen, 6) },
  { id: 'interface/retirer', dessin: () => c('M-19,0H19', SANG.moyen, 8) + trait('M-18,-1.6H18', SANG.clair, 2) },
  { id: 'interface/rechercher', dessin: () => c('M8,8L25,25', BOIS.moyen, 6) + r(-6, -6, 18, EAU.clair) + cercle(18, OR, 4.4, 0).replace(/<(circle|path)/g, '<$1 transform="translate(-6,-6)"') + nu('M-18,-7C-17,-14 -11,-18 -5,-18C-11,-14 -14,-10 -14,-4Z', '#ffffff', 'opacity=".8"') },
  { id: 'outil-de-carte/epingle', dessin: () => a('M0,29C-14,9 -21,0 -21,-9C-21,-21 -12,-29 0,-29C12,-29 21,-21 21,-9C21,0 14,9 0,29Z', OR.moyen) + nu('M-2,22C-13,6 -18.6,-1 -18.6,-9C-18.6,-19 -11,-26 -3,-26.4C-10,-20 -11,-2 -2,22Z', OR.clair) + r(0, -9, 8.4, SANG.moyen) },
  { id: 'interface/attention', dessin: () => a('M0,-28L30,25H-30Z', OR.moyen) + nu('M0,-23L-3,22H-25.6Z', OR.clair) + a('M-4,-10H4L2.6,9H-2.6Z', ENCRE, 0) + rond(0, 16, 3.6, ENCRE) },
  { id: 'journal/mort', dessin: () => a('M-17,26V-9C-17,-31 17,-31 17,-9V26Z', CIEL.moyen) + nu('M-15,24.6V-9C-15,-21 -9,-25 -3,-25.6C-9,-18 -9,2 -8,24.6Z', CIEL.clair) + trait('M0,-17V5M-7,-10H7', CIEL.sombre, 4) + a('M-26,24C-18,16 -10,22 0,19C10,22 18,16 26,24V28H-26Z', VENIN.moyen) },
  { id: 'journal/reddition', dessin: () => c('M-14,28L-8,-27', BOIS.moyen, 3.4) + a('M-8,-25C2,-31 10,-18 26,-23C22,-14 23,-7 25,2C12,7 4,-6 -11,0Z', LIN.clair) + nu('M13,-20.6C18,-20 21,-20.6 23.6,-21.2C20.4,-14 21,-7 22.6,.8C16,2.6 12,1 8,-1C13,-6 14,-13 13,-20.6Z', LIN.moyen) },
  { id: 'marchand/panier', dessin: () => `<path d="M-18,0C-18,-32 18,-32 18,0" fill="none" stroke="${ENCRE}" stroke-width="8"/><path d="M-18,0C-18,-32 18,-32 18,0" fill="none" stroke="${BOIS.moyen}" stroke-width="3.8"/>` + r(-9, -4, 7, SANG.moyen) + r(8, -5, 8, VENIN.moyen) + a('M-26,-1H26L20,25H-20Z', BOIS.clair) + trait('M-24,8H24M-22,16H22M-12,0L-9,24M0,0V24M12,0L9,24', BOIS.sombre, 2) },
  { id: 'marchand/marche-conclu', dessin: () => a('M-31,-9L-19,-15L-3,-7L6,-9L19,-14L31,-7L27,9L15,13L3,21C-1,24 -5,22 -7,19L-20,8L-31,8Z', PEAU.moyen) + a('M-32,-12L-23,-15V11L-32,11Z', SANG.moyen) + a('M32,-11L23,-14V11L32,11Z', EAU.sombre) + trait('M-3,-7L-9,3C-5,7 0,4 3,0L16,11M-1,8L8,16M-7,13L0,19', PEAU.sombre, 2.2) },
  { id: 'etat/empoisonne', dessin: () => a('M0,-28C14,-8 21,2 21,11C21,22 12,27 0,27C-12,27 -21,22 -21,11C-21,2 -14,-8 0,-28Z', VENIN.moyen) + nu('M-2,-19C-11,-5 -17,4 -17,12C-17,18 -13,22 -8,23.6C-12,12 -9,-4 -2,-19Z', VENIN.clair) + en(crane(OS, VENIN.sombre), 3, 11, 0, 0.5) },
  { id: 'etat/empetre', dessin: () => [-18, -6, 6, 18].map((k) => c(`M${k - 9},-26C${k + 6},-9 ${k - 8},8 ${k + 7},27`, BOIS.clair, 2)).join('') + [-16, 0, 16].map((k) => c(`M-27,${k - 5}C-9,${k + 7} 9,${k - 7} 27,${k + 5}`, BOIS.clair, 2)).join('') },
  { id: 'etat/en-flammes', dessin: () => flamme({ clair: '#ffe08a', moyen: '#e8622a', sombre: '#8f2a12' }) },
  { id: 'meteo/pluie', dessin: () => en(nuage(CIEL), 0, -3) + gouttes([[-14, 14], [1, 19], [15, 13]], 1) },
  { id: 'meteo/pluie-diluvienne', dessin: () => gouttes([[-20, 10], [-8, 14], [5, 10], [17, 14], [-15, 24], [-2, 25], [11, 25]], 0.95) + en(nuage({ clair: CIEL.moyen, moyen: CIEL.sombre, sombre: '#36424e' }), 0, -5) },
  { id: 'meteo/brume', dessin: () => [[-14, -15], [-25, -4], [-17, 7], [-24, 18]].map(([x, y], i) => c(`M${x},${y}C${x + 11},${y - 7} ${x + 23},${y + 7} ${x + 42 - (i % 2) * 5},${y}`, i % 2 ? CIEL.moyen : CIEL.clair, 5)).join('') },
  { id: 'creature/crane', dessin: () => crane(OS, LUEUR_DU_CRANE) },
  { id: 'creature/crane-cornu', dessin: () => cornes(CUIR) + en(crane(OS, LUEUR_DU_CRANE), 0, 5, 0, 0.94) },
  { id: 'creature/crane-couronne', dessin: () => en(crane(OS, SANG.clair), 0, 8, 0, 0.92) + en(couronne(), 0, -16, 0, 0.78, 0.7) },
  { id: 'creature/cornes', dessin: () => en(cornes(OS), 0, 24, 0, 1.02, 1.5) + a('M-15,-1C-9,-9 9,-9 15,-1C13,11 7,17 0,24C-7,17 -13,11 -15,-1Z', CUIR.moyen) + rond(-6, 4, 2.6, SANG.clair) + rond(6, 4, 2.6, SANG.clair) },
  { id: 'creature/oeil-du-chaos', dessin: () => nu(etoile(31, 15, 8), OPALE.sombre) + a('M-27,0C-16,-17 16,-17 27,0C16,17 -16,17 -27,0Z', '#f4e7ff') + r(0, 0, 11.4, '#a24be0', 2) + a('M0,-10C4,-4 4,4 0,10C-4,4 -4,-4 0,-10Z', ENCRE, 0) + rond(-5, -4, 2.4, '#ffffff') },
  { id: 'creature/caudale', dessin: () => a('M-26,20C-14,30 6,26 11,12C15,2 9,-8 14,-15L6,-17L22,-30L27,-10L21,-13C17,-5 23,4 18,15C10,31 -14,33 -26,20Z', VENIN.moyen) + nu('M-22,21C-10,27 5,23 9,11C12,2 9,-6 13,-13C11,-4 17,4 14,13C9,26 -9,30 -22,21Z', VENIN.clair) },
  { id: 'creature/hurlement', dessin: () => a('M-27,25C-29,3 -21,-13 -8,-17L-10,-28L2,-20C9,-20 14,-17 16,-12L4,-7L15,1C10,6 3,7 -3,5C-1,13 3,19 9,25Z', FER.sombre) + nu('M-24,23C-25,5 -18,-9 -6,-13C-12,-3 -11,12 -5,23Z', FER.moyen) + rond(2, -14, 2, OR.clair) + trait('M20,-14C24,-10 24,-4 20,0M26,-19C32,-12 32,-2 26,5', OR.clair, 3) },
  { id: 'creature/griffes', dessin: () => a('M-10,-29C-6,-9 -11,11 -27,26C-23,6 -19,-12 -10,-29Z', OS.clair) + a('M8,-31C13,-8 7,13 -9,30C-5,8 -1,-12 8,-31Z', OS.clair) + a('M26,-28C30,-8 24,11 9,26C13,6 17,-11 26,-28Z', OS.clair) },
  { id: 'creature/morsure', dessin: () => a('M-27,-14C-14,-24 14,-24 27,-14V-6H-27Z', SANG.moyen) + a('M-27,16C-14,26 14,26 27,16V8H-27Z', SANG.moyen) + [-21, -8, 5, 18].map((x) => a(`M${x - 5},-7H${x + 7}L${x + 1},6Z`, OS.clair, 2)).join('') + [-14, -1, 12].map((x) => a(`M${x - 5},9H${x + 7}L${x + 1},-3Z`, OS.moyen, 2)).join('') },
  { id: 'creature/etreinte', dessin: () => tentacule(OPALE) },
  { id: 'creature/langue', dessin: () => a('M-27,-16C-12,-28 12,-28 27,-16C17,-6 -17,-6 -27,-16Z', SANG.sombre) + a('M-9,-13H9C13,1 0,7 8,15C12,20 17,16 18,11C25,21 15,31 4,26C-9,20 -8,2 -9,-13Z', '#e07b8c') + nu('M-7,-11H-1C1,2 -6,9 2,19C-6,14 -6,0 -7,-11Z', '#f6b3bd') + [-16, 16].map((x) => a(`M${x - 4},-19H${x + 4}L${x},-7Z`, OS.clair, 1.8)).join('') },
  { id: 'action/enroler', dessin: () => en(a('M-14,23C-16,-1 16,-1 14,23Z', SANG.moyen) + nu('M-12,21.6C-13,7 -7,3 -2,3C-6,9 -7,16 -6.6,21.6Z', SANG.clair) + r(0, -9, 9, PEAU.moyen) + a('M-10,-11C-10,-24 10,-24 10,-11Z', FER.moyen), -7, 2) + c('M20,-24V-6M11,-15H29', OR.moyen, 4.4) },
  { id: 'scenario/magie', dessin: () => rond(0, 0, 29, '#9a5cf0', 'opacity=".3"') + c('M-22,25L8,-7', BOIS.moyen, 4) + en(a(etoile(17, 7, 5), OPALE.moyen) + nu(etoile(10, 4.4, 5), OPALE.clair), 12, -12, 12) + eclat(-15, -15, 0.8, lueur('#c79bff')) + eclat(19, 14, 0.7, lueur('#c79bff')) },
  { id: 'drapeau/hostilite', dessin: () => c('M-14,28V-28', BOIS.moyen, 3.4) + a('M-12,-26H26L16,-12L26,3H-12Z', SANG.moyen) + nu('M-10.6,-24.6H4V1.6H-10.6Z', SANG.clair, 'opacity=".55"') + en(crane(OS, ENCRE), 3, -11, 0, 0.44) },
];
