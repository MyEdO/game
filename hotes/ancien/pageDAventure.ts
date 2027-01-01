/** La page d'aventure en plein écran, son panorama, ses messages et les gestes de son carton. MyEdO/game#5236 */
import { dessin, rendre as renduDe, type Configuration, type Piece } from './renduDAventure';
import { ErreurDeGeste } from '../../src/hote/partie';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import type { Appel } from '../../src/hote/elements';
import { jouerUnReglage } from '../../src/hote/reglages';
import { t } from '../../src/i18n';
import { COMBAT_EN_PANNEAUX } from './combat';
import { installerLesMenus, ajusterLaScene, tenirLaScene } from './ecran';
import { garderLeFocus } from './primitives';
import { gestesDAventure, type Catalogue, type Gestes } from './gestesDAventure';
import { HAUTEURS_DE_VUE, type reglageDeTaille } from './ecranDAventure';
import { combatOuvert } from '../pions/combatALEcran';
import { ouvrirLeCombat} from '../pions/ecranDeCombat';
import { ajusterLeFond } from './fondDeGroupe';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE, VIE_DE_LA_PAGE } from '../pions/page';
import { menuDeLaPage, ouvrirLaPauseDeScene } from '../pions/pauseDeScene';
import { SIGNALER } from '../pions/signalement';
import { quandDuMonde } from '../../src/hote/formesDeLaProjection';
import { mettreALEchelle } from '../pions/cadreDuCombat';
import type { CombatDuProjet, SourceFigee, SourceVivante } from '../pions/figurinesDuCombat';

export { apresLaPeinture } from '../pions/page';

type Combat = (SourceFigee | Omit<SourceVivante, 'dessins'>) & Pick<CombatDuProjet, 'stockage'>;
export function combatDAventure(source: Combat): void {
  installerLesMenus();
  const racine = document.getElementById('combat')!;
  tenirLaScene(racine);
  ouvrirLeCombat(racine, 'issue' in source ? { ...source, vie: VIE_DE_LA_PAGE, habit: COMBAT_EN_PANNEAUX }
    : { ...source, vie: VIE_DE_LA_PAGE, habit: COMBAT_EN_PANNEAUX, dessins: dessinsDeLaPage(() => source.partie.partie.etat()) });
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
  /** La partie que nomme son menu, et le tutoriel qu'il offre de passer tant qu'il court. */
  partie: () => PartieDeLHote['partie'];
  tutorielEnCours: () => boolean;
  vue: () => Piece;
  cartonOuvert: () => boolean;
  echapper: () => void;
  /** Les préférences sous la pause : `poser`, celles du joueur à son ouverture, que ses options montrent et règlent ;
   *  `rendre`, celles de la page à sa fermeture. */
  preferences: { poser: () => void; rendre: () => void };
  catalogue: C;
  gestes: Gestes<C>;
}

/** Monte une page et rend la fonction qui y pose la vue suivante, en conservant la position du panorama. */
export function monterLAventure<const C extends Catalogue>({ taille: preference, partie, tutorielEnCours, vue, cartonOuvert, echapper, preferences, catalogue, gestes }: Aventure<C>) {
  const taille = preference[dessin]();
  const agir = gestesDAventure(catalogue, gestes);
  const jeu = racineDeLaPage();
  const panorama = () => jeu.querySelector<HTMLElement>('.panorama');
  const centrer = (p: HTMLElement) => (p.scrollWidth - p.clientWidth) * 0.42;
  // Le menu de la partie et les options qu'il ouvre, posés sur la vue qu'ils voilent.
  const voile = Object.assign(document.createElement('div'), { className: 'pause', hidden: true });
  jeu.after(voile);
  const dessins = dessinsDeLaPage(() => partie().etat());
  let pause: ReturnType<typeof ouvrirLaPauseDeScene> | null = null;
  const refermerLaPause = (): void => {
    if (!pause) return;
    pause.clore();
    pause = null;
    voile.hidden = true;
    jeu.inert = false;
    preferences.rendre();
  };
  const menu = () => menuDeLaPage(STOCKAGE_DE_LA_PAGE, null, partie().etat(), { sous: quandDuMonde(partie().etat().gameTime), niveau: null, bourse: null, garde: null, reglesDuJeu: null, sortie: null }, [
    { id: 'taille', libelle: t('ecran.partie.taille', { taille: t(`ecran.partie.taille.${taille.tailleChoisie()}`) }), refus: null },
    ...(tutorielEnCours() ? [{ id: 'passer-tutoriel', libelle: t('ecran.partie.passerLeTutoriel'), refus: null }] : []),
    { id: 'reset', libelle: t('ecran.partie.recommencer'), refus: null },
  ]);
  const suspendre = (): void => {
    preferences.poser();
    voile.hidden = false;
    jeu.inert = true;
    pause = ouvrirLaPauseDeScene(voile, 'menu', { menu, dessins, regler, fermer: refermerLaPause });
  };
  const regler = (reglage: Appel): void => {
    try {
      jouerUnReglage(STOCKAGE_DE_LA_PAGE, null, reglage, null);
    } catch (e) {
      if (!(e instanceof ErreurDeGeste)) throw e;
    }
  };
  voile.addEventListener('click', (ev) => {
    const geste = (ev.target as Element).closest<HTMLButtonElement>('[data-geste]:enabled')?.dataset.geste;
    if (geste === 'taille') {
      const tailles = Object.keys(HAUTEURS_DE_VUE) as (keyof typeof HAUTEURS_DE_VUE)[];
      taille.choisirLaTaille(tailles[(tailles.indexOf(taille.tailleChoisie()) + 1) % tailles.length]);
      mettreALEchelle();
      rendre();
      return pause?.rendre();
    }
    if (geste === SIGNALER) return refermerLaPause();
    if (geste === 'passer-tutoriel' || geste === 'reset') {
      refermerLaPause();
      agir({ a: geste });
    }
  });
  jeu.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const el = (ev.target as Element).closest<HTMLElement>('[data-a]');
    if (!el || el.matches(':disabled') || (cartonOuvert() && !el.closest('.carton'))) return;
    if (el.dataset.a === 'reglages') return suspendre();
    agir(el.dataset);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || combatOuvert()) return;
    echapper();
  });
  window.addEventListener('resize', () => {
    // Retirée, la page laisse son échelle à celle qui la remplace.
    if (!jeu.isConnected) return;
    ajusterLaScene(taille.hauteurDeVue());
    ajusterLeFond();
    const pano = panorama();
    if (pano) pano.scrollLeft = centrer(pano);
  });
  const poserLaVue = installerLaPage('bois');
  return rendre;
  function rendre() {
    const avant = panorama()?.scrollLeft;
    garderLeFocus(jeu, () => { jeu.innerHTML = renduDe(vue()); });
    const pano = panorama();
    if (pano) pano.scrollLeft = avant ?? centrer(pano);
    ajusterLaScene(taille.hauteurDeVue());
    poserLaVue(jeu);
    ajusterLeFond();
  }
}
