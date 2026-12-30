/** Le scénario de Lustrie sur l'hôte de gestion. MyEdO/game#5236, #5481, #6503 */
import { contenu } from '../../src/scenes/fixtures/contenuDuCommun';
import { lancementDuScenario } from '../../src/scenes/test-scenarios/_shared';
import { scenario } from '../../src/scenes/test-scenarios/colonie-de-lustrie';
import { nouvellesEntrees, ouvrirLeLancement } from '../../src/hote/partie';
import { jouerLeJeu, jouerLeResultat, refusDesResultats, type CoupJoue } from '../../src/hote/jouerLeJeu';
import { domainesDeLaPartie } from '../../src/hote/domaines';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage, VIE_DE_LA_PAGE } from '../../hotes/pions/page';
import { monterLaGestion } from '../../hotes/pions/pageDeGestion';
import type { Cadre } from '../../hotes/pions/pageDeGestion/cadre';
import { vueDeGestion } from '../../hotes/pions/partieDeGestion';
import { feuillesDeLaPage } from '../../hotes/ancien/feuilles';
import { monterEnPanneaux } from '../../hotes/ancien/gabarits';
import type { Jeu } from '../../src/hote/elements';

const ouverte = ouvrirLeLancement(nouvellesEntrees({ graine: 7 }), contenu,
  (id, catalogue) => lancementDuScenario(scenario, id, catalogue), () => {});
const o = { ...ouverte, lignes: 0, jour: null };
const racine = racineDeLaPage(), dessins = dessinsDeLaPage(o.partie.etat);
const { afficher, brancher } = monterLaGestion(racine, dessins, VIE_DE_LA_PAGE, installerLaPage('bois'));
const feuilles = feuillesDeLaPage(racine, dessins, () => rendre(), (jeu) => jouer(jeu));
const CONSIGNE = { objectif: 'La colonie', aide: 'Importer du bois, fonder une entreprise.' };
let coup = jouerLeResultat(o, o.lancement, null);
const lignes: CoupJoue['journal'] = [...coup.journal];
function rendre() {
  const { zones, lieu, duJet, disposition } = vueDeGestion(o, coup.panneau, () => null);
  const z = { ...zones, 'journal.lignes': lignes };
  const colonie = domainesDeLaPartie(o.partie.etat()).find((d) => d.ici && d.colonie);
  const dessiner = feuilles.ouvrir(z, duJet) ?? (lieu ? feuilles.lieu(z, CONSIGNE, colonie)
    : (c: Cadre) => c.poser(monterEnPanneaux('etape', z, dessins, { etape: { fond: colonie, aide: CONSIGNE.aide }, disposition, dessus: c.message })));
  afficher({ type: 'propre', refus: refusDesResultats(o, coup.resultats), dessiner });
}
function jouer(jeu: Jeu) {
  coup = jouerLeJeu(o, jeu, coup.panneau);
  lignes.push(...coup.journal);
  rendre();
}
brancher(jouer);
rendre();

Object.assign(window, {
  lireLesDomaines: () => domainesDeLaPartie(o.partie.etat()),
});
