import { ouvrirLeCombat } from '../../hotes/pions/ecranDeCombat';
import { installerLaPage, racineDeLaPage, VIE_DE_LA_PAGE } from '../../hotes/pions/page';
import { reglerUnePreference } from '../../src/hote/preferences';
import { bilanDeBataille, simulerBataille } from './bataille-de-malepierre';

const page = racineDeLaPage();
page.classList.add('page-de-campagne');
page.innerHTML = '<section class="joueur-de-campagne"><div class="combat"></div></section>';
const combat = page.querySelector<HTMLElement>('.combat')!;
installerLaPage('malepierre');
reglerUnePreference(null, 'son-coupe', true);

Object.assign(window, {
  preparer(groupe: string, ennemis: string, graine: number, rang?: number) {
    const bataille = simulerBataille(groupe, ennemis, graine, rang);
    Object.assign(window, {
      rejouer: () => ouvrirLeCombat(combat, { vie: VIE_DE_LA_PAGE, issue: bataille.combat, suite: '', fin: () => {} }),
    });
    return bilanDeBataille(bataille);
  },
});
