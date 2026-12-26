/** Le scénario de Lustrie sur l'hôte de gestion. MyEdO/game#5236, #5481, #6503 */
import { contenu } from '../../src/scenes/fixtures/contenuDuCommun';
import { lancementDuScenario } from '../../src/scenes/test-scenarios/_shared';
import { scenario } from '../../src/scenes/test-scenarios/colonie-de-lustrie';
import { nouvellesEntrees, ouvrirLeLancement } from '../../src/hote/partie';
import { jouerLeJeu, jouerLeResultat, refusDesResultats, type CoupJoue } from '../../src/hote/jouerLeJeu';
import { domainesDeLaPartie } from '../../src/hote/domaines';
import { dessinsDeLaPage, racineDeLaPage, VIE_DE_LA_PAGE } from '../../hotes/pions/page';
import { monterLaGestion } from '../../hotes/pions/pageDeGestion';
import { vueDeGestion } from '../../hotes/pions/partieDeGestion';

const ouverte = ouvrirLeLancement(nouvellesEntrees({ graine: 7 }), contenu,
  (id, catalogue) => lancementDuScenario(scenario, id, catalogue), () => {});
const o = { ...ouverte, lignes: 0, jour: null };
const { afficher, brancher } = monterLaGestion(racineDeLaPage(), dessinsDeLaPage(o.partie.etat), VIE_DE_LA_PAGE);
let coup = jouerLeResultat(o, o.lancement, null);
const lignes: CoupJoue['journal'] = [];
function rendre() {
  lignes.push(...coup.journal);
  const { zones, lieu, monde } = vueDeGestion(o, coup.panneau, () => null);
  afficher({ type: lieu ? 'lieu' : 'panneau', monde, zones: { ...zones, 'journal.lignes': lignes },
    refus: refusDesResultats(o, coup.resultats) });
}
brancher((jeu) => {
  coup = jouerLeJeu(o, jeu, coup.panneau);
  rendre();
});
rendre();

Object.assign(window, {
  lireLesDomaines: () => domainesDeLaPartie(o.partie.etat()),
});
