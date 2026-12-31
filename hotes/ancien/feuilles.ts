/** Ce qu'une page de gestion restée à l'ancien kit dessine elle-même : la fiche d'un héros, le parcours de sa création, le lieu de sa
 *  colonie ; et les gestes qu'elle y tient. MyEdO/game#7875 */
import type { DomaineEnVue } from '../../src/hote/domaines';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Jeu } from '../../src/hote/elements';
import type { DessinsDeLHote } from '../kit/elements';
import { tracerLaFrise } from './etapes';
import { installerLesMenus, tenirLaScene } from './ecran';
import { monterEnPanneaux } from './gabarits';
import { bulle, esc } from '../kit/kit';
import { deALancer } from './pieces';
import { glose } from '../kit/textes';
import { surUneColonne, type Cadre } from '../pions/pageDeGestion/cadre';
import type { ZonesDuPanneau } from '../pions/pageDeGestion/vue';

type Dessin = (c: Cadre) => void;

export interface Feuilles {
  /** Ce qui dessine la fiche ou le parcours des zones `z`, `duJet` les dés qu'il jette ; `null` sans l'un ni l'autre, et rien n'en est plus tenu. */
  ouvrir(z: ZonesDuPanneau, duJet?: Partial<ZonesDeLEcran> | null): Dessin | null;
  lieu(z: ZonesDuPanneau, consigne: { objectif: string; aide: string }, colonie: DomaineEnVue | undefined): Dessin;
}

/** Les feuilles de la page `racine`, dont `rendre` redessine la vue et `jouer` joue un geste. */
export function feuillesDeLaPage(racine: HTMLElement, dessins: DessinsDeLHote, rendre: () => void, jouer: (jeu: Jeu) => void): Feuilles {
  /** La fiche montrée, sa section pressée, la chose qui y est ouverte et l'élément que tient pressé le dossier qu'elle montre. */
  let fiche: { porteur: string; pressee: string; ouverte: string | undefined; presseeAuDossier: string } | undefined;
  /** Le parcours montré, son étape ouverte et l'élément pressé. */
  let parcours: { etape: string; pressee: string; tire: string } | undefined;
  const selection: { membre?: string; service?: string } = {};
  installerLesMenus();
  tenirLaScene();
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const desDuParcours = (): Element[] => [...vue.querySelectorAll('.parcours-par-etapes [data-piece="choix"] .des-tires')];

  function ouvrirLaFiche(z: ZonesDuPanneau): Dessin | null {
    const porteur = z['fiche.porteur'][0]?.id;
    const ouverteAvant = fiche?.ouverte;
    const avant = fiche?.porteur === porteur ? fiche : undefined;
    fiche = undefined;
    if (!porteur) return null;
    parcours = undefined;
    const auDossier = z['fiche.objet'].some((e) => e.id.startsWith('dossier/'));
    const ouverte = z['fiche.objet'][0]?.id;
    const [pressee, presseeAuDossier] = [avant?.pressee ?? '', auDossier ? avant?.presseeAuDossier ?? '' : ''];
    fiche = { porteur, pressee, ouverte, presseeAuDossier };
    const haut = avant ? vue.querySelector('.ecran-plein')?.scrollTop ?? 0 : 0;
    return (c) => c.poser(monterEnPanneaux('fiche', z, dessins, { pressee: auDossier ? presseeAuDossier : pressee, avis: c.message, coin: c.coin }), () => {
      // Sur une colonne, la fiche garde son défilement ; la chose qui vient de s'y ouvrir vient en vue.
      if (surUneColonne()) {
        vue.querySelector('.ecran-plein')!.scrollTop = haut;
        if (ouverte && ouverte !== ouverteAvant) vue.querySelector('.chose-ouverte')?.scrollIntoView({ block: 'nearest' });
      }
      tracerLaFrise(vue);
    }, { sansCoin: true });
  }

  function ouvrirLeParcours(z: ZonesDuPanneau, duJet: Partial<ZonesDeLEcran> | null | undefined): Dessin | null {
    const etape = z['creation.titre'].flatMap((l) => l.etapes ?? []).find((b) => b.presse)?.id;
    const avant = parcours?.etape === etape ? parcours : undefined;
    parcours = undefined;
    if (!etape) return null;
    const { pressee, tire } = avant ?? { pressee: '', tire: '' };
    parcours = { etape, pressee, tire };
    const tires = avant && desDuParcours().map((e) => e.textContent);
    const zones = { ...z, ...(deALancer(z['fenetre.corps'], z['fenetre.gestes']) ? {} : duJet) };
    return (c) => c.poser(monterEnPanneaux('parcours', zones, dessins, { pressee, tire, avis: c.refus ? bulle(`<span class="refus" role="alert">${esc(c.refus)}</span>`) : '', coin: c.coin }), () => {
      tracerLaFrise(vue);
      // Un dé qui vient de tomber roule à sa place.
      const tombes = tires ? desDuParcours().filter((e, k) => e.textContent && e.textContent !== tires[k]) : [];
      for (const e of tombes) e.classList.add('tombe');
      if (tombes.length) vue.querySelector('[data-piece="choix"]')!.classList.add('de-tombe');
    }, { sansCoin: true, garder: !!avant });
  }

  const aLaFiche = (cible: Element): boolean => {
    if (!fiche) return false;
    const section = cible.closest<HTMLElement>('[data-piece="sections-du-heros"] [data-a="onglet"]');
    if (section) {
      fiche.pressee = section.dataset.k ?? '';
      // Le volet suit l'onglet : la chose ouverte se referme, et sa vue redessine la fiche.
      if (fiche.ouverte) jouer({ fiche: { porteur: fiche.porteur } });
      else rendre();
      return true;
    }
    // Le dossier d'un bien tient pressé ce qui s'y ouvre ; le presser de nouveau le referme.
    const ouvre = cible.closest<HTMLElement>('[data-zone="fiche.objet"] [data-a="presse"]');
    if (!ouvre) return false;
    fiche.presseeAuDossier = fiche.presseeAuDossier === ouvre.dataset.id ? '' : ouvre.dataset.id ?? '';
    rendre();
    return true;
  };
  const auParcours = (cible: Element): void => {
    if (!parcours) return;
    // Le dé se lance à la place du geste qui l'appelle.
    const tire = cible.closest<HTMLElement>('.parcours-par-etapes [data-piece="choix"] [data-element="bouton"][data-jeu]');
    if (tire && !tire.closest('.de-en-main')) parcours.tire = tire.dataset.id!;
    // Choisir une option montre son détail : son geste se joue ensuite, et sa vue redessine le parcours.
    const option = cible.closest<HTMLElement>('.parcours-par-etapes [data-ouvre]');
    if (option) parcours.pressee = option.dataset.ouvre!;
    const presse = cible.closest<HTMLElement>('.parcours-par-etapes [data-a="presse"]');
    if (!presse) return;
    parcours.pressee = presse.dataset.id ?? '';
    // Un geste pressé dans l'élément se joue ensuite, et sa vue le redessine.
    if (!cible.closest('[data-jeu]')) rendre();
  };
  const aLaColonie = (cible: Element): void => {
    const presse = cible.closest<HTMLElement>('[data-membre-du-lieu], [data-service]');
    if (!presse) return;
    const { membreDuLieu, service } = presse.dataset;
    if (membreDuLieu) selection.membre = membreDuLieu;
    if (service) selection.service = service;
    rendre();
    // Sur une colonne, le lieu ouvert se dessine sous la ville : la vue y descend.
    if (service && surUneColonne()) vue.querySelector('#lieu')?.scrollIntoView({ block: 'start' });
  };
  vue.addEventListener('click', (ev) => {
    const cible = ev.target as Element;
    if (aLaFiche(cible)) return ev.stopImmediatePropagation();
    auParcours(cible);
    aLaColonie(cible);
  }, true);

  return {
    ouvrir: (z, duJet) => ouvrirLaFiche(z) ?? ouvrirLeParcours(z, duJet),
    lieu: (z, { objectif, aide }, colonie) => (c) => c.poser(monterEnPanneaux('lieu', { ...z, 'journal.lignes': z['journal.lignes'] ?? [] }, dessins, {
      selection: { ...selection, colonie }, avis: c.avis + glose({ texte: `<strong>${esc(objectif)}</strong> · ${esc(aide)}` }),
    })),
  };
}
