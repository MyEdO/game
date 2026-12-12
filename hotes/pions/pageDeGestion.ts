/** La page de gestion d'une compagnie, son panneau, ses onglets et la place du combat. MyEdO/game#5236 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Jeu } from '../../src/hote/elements';
import { CADRES, place } from '../kit/ecran';
import { brancherLesElements, type DessinsDeLHote } from '../kit/elements';
import { monterLeGabarit, plaqueDuGeste, type GesteDePage } from '../kit/gabarits';
import { esc, onglets, plaque } from '../kit/kit';
import { glose } from '../kit/textes';
import { ecranDeLaBande, type BandeAMontrer } from './bande';
import { dessinerLaCadence } from './cadence';
import { combatOuvert } from './ecranDeCombat';
import { dessinerLesZones } from './elements';
import { installerLaPage } from './page';

type ZonesDuPanneau = Parameters<typeof dessinerLesZones>[0];

type Vue = { refus: string | null } & (
  | { type: 'gestion'; zones: ZonesDeLEcran; geste: GesteDePage }
  | { type: 'panneau'; zones: ZonesDuPanneau }
  | {
    type: 'onglets';
    ouvrir: { libelle: string; jeu: Jeu };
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

  const afficher = (v: Vue): void => {
    const avis = v.refus ? glose({ texte: esc(v.refus), variante: 'avertissement' }) : '';
    const message = avis ? `<div class="refus">${avis}</div>` : '';
    if (v.type !== 'onglets') {
      tete.replaceChildren();
      cadence.replaceChildren();
      if (v.type === 'panneau') {
        vue.innerHTML = message + dessinerLesZones(v.zones, dessins);
        return poserLaVue(vue);
      }
      vue.innerHTML = monterLeGabarit('gestion', { ...v.zones, 'salon.sieges': [] }, dessins, { geste: v.geste });
      if (avis) vue.querySelector('.scene-fixe')!.insertAdjacentHTML('beforeend', `<div class="place-cadre refus" ${place(CADRES.avis)}>${avis}</div>`);
      return poserLaVue(vue, 720);
    }
    const ouvrir = plaque(esc(v.ouvrir.libelle), `data-jeu="${esc(JSON.stringify(v.ouvrir.jeu))}"`, { taille: 'petite' });
    tete.innerHTML = `<div class="gestes">${ouvrir}${v.gestes.map((g) => plaqueDuGeste(g, 'petite')).join('')}</div>${message}`;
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
