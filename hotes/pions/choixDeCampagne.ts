/** Le choix d'une campagne, avant la page de celle-ci. MyEdO/game#5004 */
import { entite, ligne } from '../../src/hote/elements';
import { PAYSAGE_DU_SOIR } from '../kit/decision';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLEcran } from '../kit/pose';
import { dessinsSansPartie, installerLaPage, racineDeLaPage } from './page';

/** La page qui offre les campagnes `campagnes`, à l'écran titre de `titre` et `question` dessous, puis ouvre par `ouvrir` celle que le joueur choisit. */
export const choixDeCampagne = <C extends { id: string; titre: string }>(titre: string, campagnes: readonly C[], ouvrir: (campagne: C, page: HTMLElement) => void, question = 'Quelle campagne voulez-vous jouer ?') =>
  (page: HTMLElement = racineDeLaPage()): void => {
    const controle = new AbortController();
    installerLaPage('empire', controle.signal);
    const choix = document.createElement('div');
    choix.className = 'accueil-de-campagne';
    page.append(choix);
    poserLEcran(choix, monterLeGabarit('accueilDeScene', { refus: null, raccourcis: campagnes.map((c) => ({ id: c.id, libelle: c.titre, refus: null })), zones: {
      'accueil.reprise': [], 'accueil.gestes': [],
      'accueil.titre': [entite('titre', titre, [ligne('sur', 'Warhammer Fantasy'), ligne('campagne', question), { type: 'paysage', id: 'decor', paysage: [...PAYSAGE_DU_SOIR] }])],
    } }, dessinsSansPartie()));
    choix.addEventListener('click', (e) => {
      const id = (e.target as Element).closest<HTMLElement>('[data-geste]')?.dataset.geste;
      const campagne = campagnes.find((c) => c.id === id);
      if (!campagne) return;
      controle.abort();
      choix.remove();
      ouvrir(campagne, page);
    });
  };
