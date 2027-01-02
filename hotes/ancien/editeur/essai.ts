/** L'essai d'une scène depuis l'éditeur, joué dans la page. Module à part, que la page charge au premier essai : seul il
 *  porte l'écran du jeu. MyEdO/game#5004 */
import { graineDEntropie } from '../../../src/hote/entropie';
import { partieDeLEssai } from '../../../src/hote/editeur/essai';
import { joueurDeCampagne } from '../../pions/joueurDeCampagne';
import { SORTIES } from '../../pions/joueurDeCampagne/seance';
import { type installerLaPage, VIE_DE_LA_PAGE } from '../../pions/page';

/** Joue sous `page` la scène éditée de `s`, sous le jeu `jeu` de son projet, à la place de l'éditeur `plateau`, que sa sortie rouvre ; rend le refus de la
 *  porte, `null` si elle se joue. */
export function jouerLEssai(page: HTMLElement, plateau: HTMLElement, s: Parameters<typeof partieDeLEssai>[0], jeu: Parameters<typeof partieDeLEssai>[1], poser: ReturnType<typeof installerLaPage>): string | null {
  const essai = partieDeLEssai(s, jeu, graineDEntropie());
  if (!essai.ok) return essai.refus;
  const { theme } = page.dataset;
  const joueur = joueurDeCampagne(essai.campagne, { ...jeu, id: 'essai' }, null, poser, graineDEntropie, [], VIE_DE_LA_PAGE);
  const jouer = (reprise: typeof essai.reprise) => {
    const section = page.appendChild(Object.assign(document.createElement('section'), { className: 'joueur-de-campagne' }));
    joueur.lancer(section, undefined, reprise, (autre) => {
      section.remove();
      if (autre) return jouer(autre);
      if (theme) page.dataset.theme = theme;
      plateau.hidden = false;
    }, SORTIES.essai);
  };
  page.dataset.theme = 'campagne';
  plateau.hidden = true;
  jouer(essai.reprise);
  return null;
}
