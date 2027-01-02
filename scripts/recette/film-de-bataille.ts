import { ouvrirLeCombat } from '../../hotes/pions/ecranDeCombat';
import { installerLaPage, racineDeLaPage } from '../../hotes/pions/page';
import { reglerUnePreference } from '../../src/hote/preferences';
import { bilanDeBataille, simulerBataille } from './bataille-de-malepierre';

const page = racineDeLaPage();
page.classList.add('page-de-campagne');
page.innerHTML = '<section class="joueur-de-campagne"><div class="combat"></div></section>';
const combat = page.querySelector<HTMLElement>('.combat')!;
installerLaPage('malepierre');
reglerUnePreference(null, 'son-coupe', true);

let lecture: AbortController | undefined;
window.addEventListener('pagehide', () => lecture?.abort());
Object.assign(window, {
  preparer(groupe: string, ennemis: string, graine: number, rang?: number) {
    lecture?.abort();
    const film = new AbortController();
    lecture = film;
    const bataille = simulerBataille(groupe, ennemis, graine, rang, film.signal);
    Object.assign(window, {
      rejouer: () => ouvrirLeCombat(combat, { vie: film.signal, issue: bataille.combat, suite: '', fin: () => film.abort() }),
    });
    return bilanDeBataille(bataille);
  },
});
