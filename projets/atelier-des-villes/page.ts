/** La page de l'Atelier des villes : la ville `?ville=<id>`, sans défaut, tracée par les opérations de la façade
 *  (`atelier.ts`), lue et écrite au dépôt servi (`ecriture.ts`) ; sans ville demandée, la liste des villes. */
import { pageDAtelierDeVille } from '../../hotes/pions/pageDAtelierDeVille';
import { formulaire, trace } from './atelier';
import { villeDuDepot } from './ecriture';

if (import.meta.main) {
  const parametres = new URLSearchParams(location.search);
  const ville = parametres.get('ville') ?? undefined;
  void pageDAtelierDeVille({
    trace, formulaire, ville, selection: parametres.get('selection') ?? undefined, depot: ville === undefined ? undefined : () => villeDuDepot(ville),
  });
}
