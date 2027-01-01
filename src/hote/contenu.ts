/**
 * LE CONTENU D'UN JEU (#4936) : ce que le point d'entrée d'un projet remet à l'affichage qui l'ouvre, à la création de
 * son hôte (plan `docs/plans/2026-11-24-restructuration-multi-projets.md`, H3) : ses campagnes et ses scénarios de
 * test, joués avec le catalogue commun (`catalogueDeLaPartie`).
 */
import type { BuiltinCampaign } from '../noyau/index';
import type { Catalogue, Combatant, ContenuDeScenario, FabriqueDId } from '../noyau/index';
import type { TestScenario } from '../scenes/test-scenarios/_shared';
import { groupeDeScenario, type RoleDeScenario } from '../scenes/test-scenarios/_heros';
import { testScenarios } from '../scenes/test-scenarios';
import type { JeuOuvert } from './partie';
import type { Livre, LivreVide } from '../data/schemas/catalogue/composition';
import type { JeuQuiSauvegarde } from './sauvegardes';

export { scenesDepuis } from '../scenes/test-scenarios/_shared';

/** Les campagnes et les scénarios de test qu'un jeu remet à l'affichage. `tailleDuGroupe` : le nombre de héros qu'engage
 *  chacune de ses parties (`JeuOuvert`), sous son livre `L`. Le jeu y dit aussi qui il est à ses sauvegardes
 *  (`JeuQuiSauvegarde`). */
export interface ContenuDUnJeu<out L extends Livre = LivreVide> extends JeuOuvert<L>, JeuQuiSauvegarde {
  readonly campagnes: readonly BuiltinCampaign[];
  readonly scenarios: readonly TestScenario[];
}

/** Le scénario de test qu'un jeu remet : sa fiche, les rôles `heros` de son groupe (`groupeDeScenario`), et ce que `construire` pose autour d'eux, une
 *  fois ces héros neufs mis au point. MyEdO/game#5007 */
export function scenarioDuJeu<const R extends readonly RoleDeScenario[]>({ heros, construire, ...fiche }: Omit<TestScenario, 'construire'> & {
  heros: R; construire: (heros: { [K in keyof R]: Combatant }, cat: Catalogue, idNeuf: FabriqueDId) => Omit<ContenuDeScenario, 'party'>;
}): TestScenario {
  return {
    ...fiche,
    construire: (idNeuf, cat) => {
      const party = groupeDeScenario(idNeuf, ...heros);
      return { party, ...construire(party as { [K in keyof R]: Combatant }, cat, idNeuf) };
    },
  };
}

/** Le catalogue des scénarios d'une partie : le catalogue commun (`testScenarios`), puis les scénarios `scenarios` que
 *  le jeu remet ; un id porté deux fois lève. */
export function catalogueDeLaPartie(scenarios: ContenuDUnJeu['scenarios']): readonly TestScenario[] {
  const catalogue = [...testScenarios, ...scenarios];
  const vus = new Set<string>();
  for (const { id } of catalogue) {
    if (vus.has(id)) throw new Error(`scénario remis : l’id ${id} est déjà au catalogue des scénarios`);
    vus.add(id);
  }
  return catalogue;
}
