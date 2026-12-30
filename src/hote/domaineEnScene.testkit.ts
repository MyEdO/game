/** Ce qu'une page du domaine (`DomaineEnScene`) donne à lire, pour les tests de ses projections. MyEdO/game#7801 */
import type { DomaineEnScene } from './domaineEnScene';
import type { Bouton, Element } from './elements';

export const services = (d: DomaineEnScene): string[] => d.services.map((x) => x.nom);
/** Ceux qui sont debout : leur nom, ce qui s'en dit, combien on en montre. */
export const vus = (d: DomaineEnScene): [string, string, number][] => d.debout.map((x) => [x.nom, x.sous, x.figures.length]);
export const voies = (d: DomaineEnScene): Bouton[] => d.feuille.blocs.flatMap((x) => (x.type === 'choix' ? x.valeurs : []));
const dit = (e: Element): string => (e.type === 'ligne' ? e.texte : e.type === 'puce' ? `${e.libelle} ${e.valeur}`.trim() : e.type === 'entite' ? `${e.nom} : ${e.elements.map(dit).join(', ')}` : '');
/** Ce que disent les blocs de la feuille, ses choix et ses curseurs tus. */
export const dits = (d: DomaineEnScene): string[] => d.feuille.blocs.map(dit).filter(Boolean);
