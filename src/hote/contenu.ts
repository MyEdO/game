/**
 * LE CONTENU D'UN JEU (#4936) : ce que le point d'entrée d'un projet remet à l'affichage qui l'ouvre, à la création de
 * son pont ou de son hôte (plan `docs/plans/2026-11-24-restructuration-multi-projets.md`, H3) : ses campagnes, ses
 * scénarios de test, joués avec le catalogue commun (`catalogueDeLaPartie`), et ses fiches de dossier de chapitre.
 */
import type { BuiltinCampaign, FicheLue } from '../noyau/index';
import type { TestScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios';
import type { JeuOuvert } from './partie';
import type { Livre, LivreVide } from '../data/schemas/catalogue/composition';
import type { JeuQuiSauvegarde } from './sauvegardes';

/** Les campagnes, les scénarios de test et les fiches de dossier de chapitre qu'un jeu remet à l'affichage ; l'éditeur
 *  sert les entrées des fiches à ce qu'un paquet couvre ou écarte. `tailleDuGroupe` : le nombre de héros qu'engage
 *  chacune de ses parties (`JeuOuvert`), sous son livre `L`. Le jeu y dit aussi qui il est à ses sauvegardes
 *  (`JeuQuiSauvegarde`). */
export interface ContenuDUnJeu<out L extends Livre = LivreVide> extends JeuOuvert<L>, JeuQuiSauvegarde {
  readonly campagnes: readonly BuiltinCampaign[];
  readonly scenarios: readonly TestScenario[];
  readonly dossiers: readonly FicheLue[];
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
