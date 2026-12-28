/** Le choix d'une campagne, avant la page de celle-ci. MyEdO/game#5004 */
import { monterLeGabarit } from '../kit/gabarits';
import { esc } from '../kit/kit';
import { poserLEcran } from '../kit/pose';
import { dessinsSansPartie, installerLaPage, racineDeLaPage } from './page';

/** La page qui offre les campagnes `campagnes`, `titre` au ruban et `question` dessous, puis ouvre par `ouvrir` celle que le joueur choisit. */
export const choixDeCampagne = <C extends { id: string; titre: string }>(titre: string, campagnes: readonly C[], ouvrir: (campagne: C, page: HTMLElement) => void, question = 'Quelle campagne voulez-vous jouer ?') =>
  (page: HTMLElement = racineDeLaPage()): void => {
    const controle = new AbortController();
    installerLaPage(undefined, controle.signal);
    const choix = document.createElement('div');
    page.append(choix);
    poserLEcran(choix, monterLeGabarit('annonce', {
      titre, texte: question,
      reponses: campagnes.map((c) => ({ nom: c.titre, attrs: `data-campagne="${esc(c.id)}"` })),
    }, dessinsSansPartie()));
    choix.addEventListener('click', (e) => {
      const id = (e.target as Element).closest<HTMLElement>('[data-campagne]')?.dataset.campagne;
      const campagne = campagnes.find((c) => c.id === id);
      if (!campagne) return;
      controle.abort();
      choix.remove();
      ouvrir(campagne, page);
    });
  };
