/** La page d'aventure en plein écran, son panorama, ses messages et les gestes de son carton. MyEdO/game#5236 */
import { rendre as renduDe, type Piece } from './renduDAventure';
import { ajusterLaScene } from '../kit/ecran';
import { texteDuLivre } from './bulles';
import { combatOuvert, fermerLeCombat, ouvrirLeCombat } from './ecranDeCombat';
import { DEGRADES_DES_FIGURINES } from './figures';
import { ajusterLeFond } from './fondDeGroupe';
import { installerLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE } from './page';
import { brancherLeSon } from './son';

export function combatDAventure(source: Parameters<typeof ouvrirLeCombat>[1]): void {
  ouvrirLeCombat(document.getElementById('combat')!, source);
}

/** Un message temporaire, lu par les aides techniques même quand le jeu tient le focus. */
export function toast(msg: string | null) {
  if (!msg) return;
  const t = document.getElementById('toast')!;
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(Number(t.dataset.h));
  t.dataset.h = String(window.setTimeout(() => (t.hidden = true), Math.max(2800, msg.length * 40)));
}

interface Aventure {
  hauteurDeVue: () => number;
  rendre: () => void;
  cartonOuvert: () => boolean;
  echapper: () => void;
  agir: (donnees: Readonly<Record<string, string | undefined>>) => void;
}

/** Monte une page et rend la fonction qui y pose la vue suivante, en conservant la position du panorama. */
export function monterLAventure({ hauteurDeVue, rendre, cartonOuvert, echapper, agir }: Aventure) {
  const jeu = racineDeLaPage();
  const panorama = () => jeu.querySelector<HTMLElement>('.panorama');
  const centrer = (p: HTMLElement) => (p.scrollWidth - p.clientWidth) * 0.42;
  document.addEventListener('click', (ev) => {
    const el = (ev.target as Element).closest<HTMLElement>('[data-a]');
    if (!el || el.matches(':disabled') || (cartonOuvert() && !el.closest('.carton'))) return;
    agir(el.dataset);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (combatOuvert()) return fermerLeCombat();
    echapper();
  });
  window.addEventListener('resize', () => {
    ajusterLaScene(hauteurDeVue());
    ajusterLeFond();
    const pano = panorama();
    if (pano) pano.scrollLeft = centrer(pano);
  });
  const poserLaVue = installerLaPage(texteDuLivre);
  brancherLeSon(jeu, STOCKAGE_DE_LA_PAGE, rendre);
  document.body.insertAdjacentHTML('beforeend', DEGRADES_DES_FIGURINES);
  return (vue: Piece) => {
    const avant = panorama()?.scrollLeft;
    jeu.innerHTML = renduDe(vue);
    const pano = panorama();
    if (pano) pano.scrollLeft = avant ?? centrer(pano);
    poserLaVue(jeu, hauteurDeVue());
    ajusterLeFond();
  };
}
