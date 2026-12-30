/** Les villes, leurs votes, les captifs et les chefs que désigne un verbe (`DESIGNATIONS`). */
import type { JeuDesDesignations } from './designations';
import { SEIGNEUR } from '../data/schemas/grammaire/gouvernement';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { pluriel, t } from '../i18n';
import { captifsEnJeu } from './captifs';
import { leChef, lesChefs } from './viesDesChefs';
import { deliberationDe, deliberationsOuvertes, gouvernementEnPlace, villeDe } from './villes';

/** Les villes de la carte qu'administre un gouvernement, et leurs délibérations ouvertes. MyEdO/game#7769 */
const lesVilles = (s: JeuDesDesignations) => (s.worldMap?.places ?? []).flatMap((place) => {
  const g = gouvernementEnPlace(s, place);
  return g ? [{ lieu: place.id, g }] : [];
});
export const lesDeliberations = (s: JeuDesDesignations) => lesVilles(s).flatMap(({ lieu, g }) => deliberationsOuvertes(villeDe(s, lieu)).map((id) => ({ ...garanti(deliberationDe(s, lieu, g, id), id, 'délibération ouverte'), id })));
export const lesIssues = (s: JeuDesDesignations) => [...collectionDuCatalogue('affairesDeVille', catalogueDu(s)), ...lesDeliberations(s)].flatMap((d): readonly { id: string; label: string }[] => d.issues);
export const lesCaptifs = (s: JeuDesDesignations) => [...s.detenus.map((d) => d.heros), ...captifsEnJeu(s).flatMap((c) => (c.lot ? [{ id: c.id, label: c.nom ?? t('tour.journal.prisonniers.hommes', { n: c.nombre, s: pluriel(c.nombre) }) }] : []))];
export const lesChefsEnJeu = (s: JeuDesDesignations) => lesChefs(s).map((ref) => ({ id: 'poste' in ref ? ref.poste : ref.compagnie, label: leChef(s, ref)!.nom }));
export const lesSieges = (s: JeuDesDesignations) => lesVilles(s).flatMap(({ g }) => g.sieges);
export const lesVoix = (s: JeuDesDesignations) => [...lesVilles(s).flatMap(({ g }) => (g.seigneur ? [{ id: SEIGNEUR, label: g.seigneur.label }] : [])), ...lesSieges(s)];
