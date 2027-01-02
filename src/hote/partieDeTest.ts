/**
 * LA PARTIE D'UN SCÉNARIO DE TEST du catalogue de la partie (`catalogueDeLaPartie`, `contenu.ts`), qu'un hôte ouvre
 * par l'id du scénario : son en-tête et son ouverture sur `ouvrirLeLancement` (`partie.ts`). Un
 * hôte qui lance ses propres combats n'importe que `partie.ts` (#4836).
 */
import type { Livre } from '../data/schemas/catalogue/composition';
import { ErreurDeGeste, nouvellesEntrees, ouvrirLeLancement, type EntreesDeLEntete, type JeuOuvert, type PartieOuverte } from './partie';
import type { EntreesDeLaPartie } from '../noyau/index';
import { lancementDuScenario, type TestScenario } from '../scenes/test-scenarios/_shared';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le scénario de test `id` du catalogue `catalogue`, ou l'erreur de validation qui le refuse. */
export function scenarioDeTest(catalogue: readonly TestScenario[], id: string): TestScenario {
  const scenario = catalogue.find((s) => s.id === id);
  if (!scenario) throw new ErreurDeGeste('validation', `scénario inconnu : ${id}`);
  return scenario;
}

/** L'en-tête d'une partie : le scénario lancé et les entrées de la partie (D8). */
export interface Entete extends EntreesDeLEntete {
  scenario: string;
}

/** L'en-tête d'une partie neuve sur un scénario du catalogue `catalogue`, ou l'erreur de validation qui le refuse
 *  (`nouvellesEntrees`). */
export function nouvelEntete(catalogue: readonly TestScenario[], scenario: string, options: Parameters<typeof nouvellesEntrees>[0], cat: Catalogue = catalogueDuProcessus()): Entete {
  scenarioDeTest(catalogue, scenario);
  return { scenario, ...nouvellesEntrees(options, cat) };
}

/** Ouvre la partie de l'en-tête sur ce que le jeu `jeu` déclare : son scénario, pris au
 *  catalogue `catalogue`, sous les règles de l'en-tête et, par-dessus, celles du scénario, lancé par le constructeur
 *  unique du lancement (`lancementDuScenario`, `ouvrirLeLancement`). */
export function ouvrirLaPartie(catalogue: readonly TestScenario[], jeu: JeuOuvert<Livre>, entete: Entete, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'], premierJeton = 0): PartieOuverte {
  const scenario = scenarioDeTest(catalogue, entete.scenario);
  return ouvrirLeLancement({ ...entete, regles: { ...entete.regles, ...scenario.rules } }, jeu, (idNeuf, cat) => lancementDuScenario(scenario, idNeuf, cat), persisterLeHeros, premierJeton);
}
