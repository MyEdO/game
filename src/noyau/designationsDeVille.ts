/** Ce qu'une ville gouvernée offre à désigner (`DESIGNATIONS`) : ses délibérations, leurs issues, ses sièges et ses voix. MyEdO/game#7769 */
import { catalogueDu } from '../engine/catalogueDu';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { SEIGNEUR } from '../data/schemas/grammaire/gouvernement';
import { deliberationDe, deliberationsOuvertes, gouvernementEnPlace, villeDe } from './villes';
import { garanti } from '../lib/garanti';
import type { JeuDesDesignations } from './designations';

/** Les villes de la carte qu'administre un gouvernement, et leurs délibérations ouvertes. MyEdO/game#7769 */
const lesVilles = (s: JeuDesDesignations) => (s.worldMap?.places ?? []).flatMap((place) => {
  const g = gouvernementEnPlace(s, place);
  return g ? [{ lieu: place.id, g }] : [];
});
export const lesDeliberations = (s: JeuDesDesignations) => lesVilles(s).flatMap(({ lieu, g }) => deliberationsOuvertes(villeDe(s, lieu)).map((id) => ({ ...garanti(deliberationDe(s, lieu, g, id), id, 'délibération ouverte'), id })));
export const lesIssues = (s: JeuDesDesignations) => [...collectionDuCatalogue('affairesDeVille', catalogueDu(s)), ...lesDeliberations(s)].flatMap((d): readonly { id: string; label: string }[] => d.issues);
export const lesSieges = (s: JeuDesDesignations) => lesVilles(s).flatMap(({ g }) => g.sieges);
export const lesVoix = (s: JeuDesDesignations) => [...lesVilles(s).flatMap(({ g }) => (g.seigneur ? [{ id: SEIGNEUR, label: g.seigneur.label }] : [])), ...lesSieges(s)];
