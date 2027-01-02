/**
 * LE CURSEUR DU COMBAT : ce que la souris ou le doigt vise au sol pendant le tour, montré puis joué. MyEdO/game#7981
 */
import { montrerLaZone } from './mainDuJoueur';
import { auDoigt, encore, montrerLaCase } from './toucherDesCases';
import type { ViseeDuSol } from '../../src/hote/projection';
import { t } from '../../src/i18n';
import { plateau } from './figurinesDuCombat';
import { $, echelleDuCadre, enCours, scene } from './cadreDuCombat';

/** Le point du sol sous l'événement `ev`, au plan de la scène. */
function pointSous(ev: MouseEvent): { x: number; y: number } {
  const { left, top } = $('.plateau-cadre').getBoundingClientRect(), k = echelleDuCadre(), { x, y } = plateau!.cadrage;
  return plateau!.libre!.point(x + (ev.clientX - left) / k, y + (ev.clientY - top) / k);
}

/** Montre ce que vise `ev` au sol du tour : le chemin, la zone, ou l'approche de l'adversaire sous lui ; son clic le joue. */
export function viserLeSol(ev: MouseEvent | null) {
  const r = enCours!, champ = $('.champ-de-bataille'), libre = plateau!.libre!;
  const pion = ev && (ev.target as Element).closest<HTMLElement>('.pion.camp-ennemis:not(.gisant)');
  let visee: ViseeDuSol | null = null;
  r.vise = ev && pointSous(ev);
  if (r.tour && r.vise && !(ev!.target as Element).closest('.porte-du-tour, .pastilles-entite')) visee = r.tour.viser(r.vise, libre.coupe());
  if (pion && visee?.genre !== 'zone') visee = r.tour?.approcher(pion.dataset.id!) ?? null;
  libre.viser($('.plateau'), visee?.genre === 'chemin' && visee.jeu && !pion && ev && auDoigt(ev) ? { ...visee, mots: encore(visee.mots) } : visee);
  if (visee?.jeu && !pion) champ.dataset.jeu = JSON.stringify(visee.jeu);
  else delete champ.dataset.jeu;
}

/** À combien d'unités du plan du point déjà montré un toucher le joue. */
const PRES_DU_POINT = 0.4;

/** Suit au champ `champ` le curseur sur le sol du tour, une visée par image ; un toucher montre ce qu'il vise, le suivant au
 *  même point le joue. Sur un sol en cases, la case se dit au survol, la zone en pose s'y montre
 *  (`montrerLaZone`), et le clic la joue ; un premier toucher la montre (`montrerLaCase`), le second la joue, et celui d'une case hors d'atteinte le dit. */
export function suivreLeCurseur(champ: HTMLElement) {
  let dernier: PointerEvent | null = null, touchee: Element | null = null, doigt = false;
  const auSol = () => enCours?.scene === scene && !!enCours?.tour && !!plateau?.libre;
  champ.addEventListener('pointermove', (ev) => {
    if (auDoigt(ev) || ev.buttons || !auSol()) return;
    if (!dernier) requestAnimationFrame(() => {
      const ici = dernier;
      dernier = null;
      if (ici && auSol()) viserLeSol(ici);
    });
    dernier = ev;
  });
  // Un doigt fait naître un survol après son toucher : il n'efface pas ce que le toucher montre.
  champ.addEventListener('pointerdown', (ev) => { doigt = auDoigt(ev); });
  champ.addEventListener('mouseover', (ev) => {
    const partie = !doigt && enCours?.scene === scene && !plateau?.libre ? enCours.vivant?.partie : undefined;
    if (partie) montrerLaZone($('.plateau'), partie.partie.etat(), (ev.target as Element).closest<HTMLElement | SVGElement>('.plateau [data-jeu]'));
  });
  champ.addEventListener('pointerleave', (ev) => {
    dernier = null;
    if (auSol() && !auDoigt(ev)) viserLeSol(null);
  });
  // un des siens qui ne se vise pas laisse le clic à la cible qu'il recouvre ; un adversaire dit pourquoi il ne se vise pas
  champ.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('.pion.camp-groupe:not(.ciblable)') || !champ.querySelector('.pion.ciblable')) return;
    const recouverte = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.closest('.pion.ciblable'));
    if (!recouverte) return;
    ev.stopPropagation();
    recouverte.dispatchEvent(new MouseEvent('click', ev));
  }, { capture: true });
  champ.addEventListener('click', (ev) => {
    const enCases = auDoigt(ev) && enCours?.scene === scene && !plateau?.libre, dejaTouchee = touchee;
    const laCase = enCases ? (ev.target as Element).closest<SVGElement>('.plateau .case') : null, jouable = !!laCase?.dataset.jeu;
    touchee = laCase;
    if (enCases && (!jouable || laCase !== dejaTouchee || !laCase!.classList.contains('touchee'))) {
      const auTour = !!$('.plateau').querySelector('.case.jouable');
      montrerLaCase(enCours!.vivant?.partie, $('.plateau'), plateau!, echelleDuCadre(), auTour ? laCase : null, jouable ? encore(laCase!.dataset.bulle ?? '') : t('ecran.sol.impossible'));
      if (jouable) ev.stopPropagation();
      return;
    }
    if (!auSol() || (ev.target as Element).closest('.plateau [data-jeu]')) return;
    const [avant, ici] = [enCours!.vise, pointSous(ev)];
    const montre = !!avant && Math.hypot(avant.x - ici.x, avant.y - ici.y) <= PRES_DU_POINT;
    if (!auDoigt(ev) || !montre) viserLeSol(ev);
    if (auDoigt(ev) && !montre) ev.stopPropagation();
  });
}
