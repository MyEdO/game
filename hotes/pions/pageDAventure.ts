/** La page d'aventure en plein écran, son panorama, ses messages et les gestes de son carton. MyEdO/game#5236 */
import { dessin, rendre as renduDe, type Configuration, type Piece } from './renduDAventure';
import { ajusterLaScene } from '../kit/ecran';
import { texteDuLivre } from './bulles';
import { appartient, gestesDAventure, type Catalogue, type Gestes } from './gestesDAventure';
import { HAUTEURS_DE_VUE, type reglageDeTaille } from './ecranDAventure';
import { combatOuvert, fermerLeCombat, mettreALEchelle, ouvrirLeCombat, type CombatDuProjet, type SourceFigee, type SourceVivante } from './ecranDeCombat';
import { ajusterLeFond } from './fondDeGroupe';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE } from './page';
import { brancherLeSon } from './son';

type Combat = (SourceFigee | Omit<SourceVivante, 'dessins'>) & Pick<CombatDuProjet, 'stockage'>;
export function combatDAventure(source: Combat): void {
  ouvrirLeCombat(document.getElementById('combat')!, 'issue' in source ? source
    : { ...source, dessins: dessinsDeLaPage(() => source.partie.partie.etat()) });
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

interface Aventure<C extends Catalogue> {
  taille: Configuration<ReturnType<typeof reglageDeTaille>>;
  vue: () => Piece;
  cartonOuvert: () => boolean;
  echapper: () => void;
  catalogue: C;
  gestes: Gestes<C>;
}

/** Monte une page et rend la fonction qui y pose la vue suivante, en conservant la position du panorama. */
export function monterLAventure<const C extends Catalogue>({ taille: preference, vue, cartonOuvert, echapper, catalogue, gestes }: Aventure<C>) {
  const taille = preference[dessin]();
  const agir = gestesDAventure(catalogue, gestes);
  const jeu = racineDeLaPage();
  const panorama = () => jeu.querySelector<HTMLElement>('.panorama');
  const centrer = (p: HTMLElement) => (p.scrollWidth - p.clientWidth) * 0.42;
  document.addEventListener('click', (ev) => {
    const el = (ev.target as Element).closest<HTMLElement>('[data-a]');
    if (!el || el.matches(':disabled') || (cartonOuvert() && !el.closest('.carton'))) return;
    if (el.dataset.a === 'taille') {
      const cle = el.dataset.k;
      if (cle && appartient(HAUTEURS_DE_VUE, cle)) {
        taille.choisirLaTaille(cle);
        mettreALEchelle();
        rendre();
      }
      return;
    }
    agir(el.dataset);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    const menu = document.getElementById('menu-du-combat');
    if (menu && 'showPopover' in menu && menu.matches(':popover-open')) return;
    if (combatOuvert()) return fermerLeCombat();
    echapper();
  });
  window.addEventListener('resize', () => {
    ajusterLaScene(taille.hauteurDeVue());
    ajusterLeFond();
    const pano = panorama();
    if (pano) pano.scrollLeft = centrer(pano);
  });
  const poserLaVue = installerLaPage(texteDuLivre);
  brancherLeSon(jeu, STOCKAGE_DE_LA_PAGE, rendre);
  return rendre;
  function rendre() {
    const avant = panorama()?.scrollLeft;
    jeu.innerHTML = renduDe(vue());
    const pano = panorama();
    if (pano) pano.scrollLeft = avant ?? centrer(pano);
    poserLaVue(jeu, taille.hauteurDeVue());
    ajusterLeFond();
  }
}
