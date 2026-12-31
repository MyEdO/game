/** La page d'aventure en plein écran, son panorama, ses messages et les gestes de son carton. MyEdO/game#5236 */
import { dessin, rendre as renduDe, type Configuration, type Piece } from './renduDAventure';
import { ErreurDeGeste } from '../../src/hote/partie';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { jouerUnReglage } from '../../src/hote/reglages';
import { reglesDuStockage } from '../../src/hote/reglesMaison';
import { t } from '../../src/i18n';
import { ajusterLaScene } from '../kit/ecran';
import { brancherLesElements } from '../kit/elements';
import { garderLeFocus } from '../kit/pose';
import { gestesDAventure, type Catalogue, type Gestes } from './gestesDAventure';
import { HAUTEURS_DE_VUE, type reglageDeTaille } from './ecranDAventure';
import { combatOuvert } from './combatALEcran';
import { mettreALEchelle } from './cadreDuCombat';
import { ouvrirLeCombat } from './ecranDeCombat';
import { type CombatDuProjet, type SourceFigee, type SourceVivante } from './figurinesDuCombat';
import { ajusterLeFond } from './fondDeGroupe';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE, VIE_DE_LA_PAGE } from './page';
import { clicAuxOptions, menuDeLaPage, poserLeMenu, poserLesOptions, refermeLeMenu, repriseDuMenu, type OptionsTenues } from './pause';

export { apresLaPeinture } from './page';

type Combat = (SourceFigee | Omit<SourceVivante, 'dessins'>) & Pick<CombatDuProjet, 'stockage'>;
export function combatDAventure(source: Combat): void {
  ouvrirLeCombat(document.getElementById('combat')!, 'issue' in source ? { ...source, vie: VIE_DE_LA_PAGE }
    : { ...source, vie: VIE_DE_LA_PAGE, dessins: dessinsDeLaPage(() => source.partie.partie.etat()) });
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
  let pause: 'menu' | OptionsTenues | null = null;
  const tenirLaPause = (suite: typeof pause): void => {
    if (pause === null && suite !== null) preferences.poser();
    if (pause !== null && suite === null) preferences.rendre();
    pause = suite;
    voile.hidden = suite === null;
    jeu.inert = suite !== null;
    const ajuster = () => ajusterLaScene(suite && suite !== 'menu' ? 720 : taille.hauteurDeVue());
    if (suite === null) {
      voile.replaceChildren();
      return ajuster();
    }
    const raccourci = (id: string, libelle: string, icone: string) => ({ id, libelle, refus: null, icone });
    const menu = menuDeLaPage(STOCKAGE_DE_LA_PAGE, null, partie().etat(), () => false, [
      raccourci('taille', t('ecran.partie.taille', { taille: t(`ecran.partie.taille.${taille.tailleChoisie()}`) }), 'interface/oeil'),
      ...(tutorielEnCours() ? [raccourci('passer-tutoriel', t('ecran.partie.passerLeTutoriel'), 'scenario/voyage')] : []),
      raccourci('reset', t('ecran.partie.recommencer'), 'navigation/nouvelle-partie'),
    ]);
    // Les règles de l'aventure sont celles de sa composition : ses options sont les seules préférences.
    if (suite !== 'menu') return poserLesOptions(voile, { ...menu, reglages: { ...menu.reglages, 'reglages.regles': [] } }, suite, dessins, ajuster);
    poserLeMenu(voile, menu, dessins);
    ajuster();
    repriseDuMenu(voile)?.focus();
  };
  brancherLesElements(voile, (choix) => {
    if ('reglages' in choix) return tenirLaPause(choix.reglages ? { rangs: [0] } : null);
    if (!('type' in choix)) return;
    try {
      jouerUnReglage(STOCKAGE_DE_LA_PAGE, reglesDuStockage(STOCKAGE_DE_LA_PAGE), choix, null);
    } catch (e) {
      if (!(e instanceof ErreurDeGeste)) throw e;
    }
    tenirLaPause(pause);
  });
  voile.addEventListener('click', (ev) => {
    const geste = (ev.target as Element).closest<HTMLButtonElement>('[data-geste]:enabled')?.dataset.geste;
    if (geste === 'taille') {
      const tailles = Object.keys(HAUTEURS_DE_VUE) as (keyof typeof HAUTEURS_DE_VUE)[];
      taille.choisirLaTaille(tailles[(tailles.indexOf(taille.tailleChoisie()) + 1) % tailles.length]);
      mettreALEchelle();
      rendre();
      return tenirLaPause('menu');
    }
    if (refermeLeMenu(geste)) return tenirLaPause(null);
    if (geste === 'passer-tutoriel' || geste === 'reset') {
      tenirLaPause(null);
      return agir({ a: geste });
    }
    const suite = pause && pause !== 'menu' ? clicAuxOptions(pause, ev) : null;
    if (suite) tenirLaPause(suite);
  });
  jeu.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const el = (ev.target as Element).closest<HTMLElement>('[data-a]');
    if (!el || el.matches(':disabled') || (cartonOuvert() && !el.closest('.carton'))) return;
    if (el.dataset.a === 'reglages') return tenirLaPause('menu');
    agir(el.dataset);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || combatOuvert()) return;
    if (pause) return tenirLaPause(null);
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
  const poserLaVue = installerLaPage();
  return rendre;
  function rendre() {
    const avant = panorama()?.scrollLeft;
    garderLeFocus(jeu, () => { jeu.innerHTML = renduDe(vue()); });
    const pano = panorama();
    if (pano) pano.scrollLeft = avant ?? centrer(pano);
    poserLaVue(jeu, taille.hauteurDeVue());
    ajusterLeFond();
  }
}
