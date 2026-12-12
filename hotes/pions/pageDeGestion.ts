/** La page de gestion d'une compagnie, son panneau, ses onglets et la place du combat. MyEdO/game#5236 */
import { t } from '../../src/i18n';
import type { ZonesDesSauvegardes } from '../../src/hote/sauvegardes';
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Jeu } from '../../src/hote/elements';
import { ajusterLaScene, CADRES, place } from '../kit/ecran';
import { bouton, brancherLesElements, dessinerLesElements, rangDeLEntite, type DessinsDeLHote, type GesteDePage } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { cadre, esc, onglets } from '../kit/kit';
import { glose } from '../kit/textes';
import { ecranDeLaBande, type BandeAMontrer } from './bande';
import { dessinerLaCadence } from './cadence';
import { combatOuvert } from './ecranDeCombat';
import { dessinerLesZones } from './elements';
import { installerLaPage } from './page';

type ZonesDuPanneau = Parameters<typeof dessinerLesZones>[0];

type Vue = { refus: string | null } & (
  | { type: 'gestion'; zones: ZonesDeLEcran; geste: GesteDePage; raccourcis: GesteDePage[] }
  | { type: 'sauvegardes'; zones: ZonesDesSauvegardes; confirmation: string }
  | { type: 'lieu'; zones: ZonesDuPanneau }
  | { type: 'panneau'; zones: ZonesDuPanneau }
  | {
    type: 'onglets';
    ouvrir: Bouton;
    menu: Bouton;
    gestes: GesteDePage[];
    onglets: [string, string][];
    onglet: string;
    contenu: BandeAMontrer | ZonesDuPanneau;
  }
);

/** Une seule installation des gestes et des survols pour toutes les vues de la page. */
export function monterLaGestion(racine: HTMLElement, dessins: DessinsDeLHote) {
  const poserLaVue = installerLaPage();
  racine.innerHTML = '<header class="tete"></header><div class="cadence"></div><div class="vue"></div><div class="combat" hidden></div>';
  const tete = racine.querySelector<HTMLElement>('.tete')!;
  const cadence = racine.querySelector<HTMLElement>('.cadence')!;
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;

  let lieu: Extract<Vue, { type: 'lieu' }> | undefined;
  let selection: { membre?: string; service?: string } = {};
  const taille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => ajusterLaScene(720));
  vue.addEventListener('click', (ev) => {
    if (!lieu || combatOuvert()) return;
    const cible = (ev.target as Element).closest<HTMLElement>('[data-membre-du-lieu], [data-service]');
    if (!cible) return;
    const { membreDuLieu, service } = cible.dataset;
    if (membreDuLieu) selection.membre = membreDuLieu;
    if (service) selection.service = service;
    afficher(lieu);
  });

  const afficher = (v: Vue): void => {
    taille?.disconnect();
    lieu = v.type === 'lieu' ? v : undefined;
    if (v.type === 'onglets' || v.type === 'gestion') selection = {};
    const avis = v.refus ? glose({ texte: esc(v.refus), variante: 'avertissement' }) : '';
    const message = avis ? `<div class="refus" role="alert">${avis}</div>` : '';
    if (v.type !== 'onglets') {
      tete.replaceChildren();
      cadence.replaceChildren();
      if (v.type === 'sauvegardes') {
        const z = v.zones;
        const statut = `<div role="status">${esc(v.confirmation)}</div>`;
        vue.innerHTML = message + cadre(statut + dessinerLesElements(z['sauvegardes.avis'], dessins)
          + z['sauvegardes.emplacements'].map((e) => rangDeLEntite(e, dessins)).join('')
          + dessinerLesElements(z['sauvegardes.gestes'], dessins), { fond: 'parchemin', ruban: esc(t('ecran.partie.sauvegardes')) });
        return poserLaVue(vue);
      }
      if (v.type === 'lieu') {
        vue.innerHTML = monterLeGabarit('lieu', { ...v.zones, 'journal.lignes': v.zones['journal.lignes'] ?? [] }, dessins, { selection, avis });
        taille?.observe(vue.querySelector('.ecran-plein')!);
        return poserLaVue(vue, 720);
      }
      if (v.type === 'panneau') {
        vue.innerHTML = message + dessinerLesZones(v.zones, dessins);
        return poserLaVue(vue);
      }
      vue.innerHTML = monterLeGabarit('gestion', { ...v.zones, 'salon.sieges': [] }, dessins, { geste: v.geste, raccourcis: v.raccourcis });
      if (avis) vue.querySelector('.scene-fixe')!.insertAdjacentHTML('beforeend', `<div class="place-cadre refus" role="alert" ${place(CADRES.avis)}>${avis}</div>`);
      taille?.observe(vue.querySelector('.ecran-plein')!);
      return poserLaVue(vue, 720);
    }
    const ouvrir = bouton(v.ouvrir, dessins, 'petite');
    tete.innerHTML = `<div class="gestes">${ouvrir}${v.gestes.map((g) => bouton(g, dessins, 'petite')).join('')}${bouton(v.menu, dessins, 'petite')}</div>${message}`;
    cadence.innerHTML = dessinerLaCadence(dessins);
    vue.innerHTML = onglets(v.onglets.map(([id, titre]) => [id, esc(titre)]), v.onglet)
      + ('membres' in v.contenu ? ecranDeLaBande(v.contenu) : dessinerLesZones(v.contenu, dessins));
    poserLaVue(vue);
  };

  const ecouter = (actions: Record<'onglet' | 'geste' | 'membre', (id: string) => void>) => {
    racine.addEventListener('click', (ev) => {
      if (combatOuvert()) return;
      const cible = ev.target as Element;
      const ong = cible.closest<HTMLElement>('[data-a="onglet"]');
      if (ong) return actions.onglet(ong.dataset.k!);
      const geste = cible.closest<HTMLButtonElement>('[data-geste]');
      if (geste && !geste.disabled) return actions.geste(geste.dataset.geste!);
      const membre = cible.closest<HTMLElement>('.membre[data-id]');
      if (membre) actions.membre(membre.dataset.id!);
    });
  };
  return { afficher, combat, cadence, ecouter, brancher: (jouer: (jeu: Jeu) => void) => brancherLesElements(racine, jouer) };
}
