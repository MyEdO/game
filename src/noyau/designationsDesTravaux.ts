/** Les ouvrages des membres du groupe et ce que tiennent les Entreprises du catalogue, que désigne un verbe (`DESIGNATIONS`). */
import type { JeuDesDesignations } from './designations';
import { catalogueDu } from '../engine/catalogueDu';
import { travailAOptions } from '../engine/brassage';
import { refKey } from '../engine/careerSlots';
import { sourcesDuCatalogue } from '../engine/croissances';
import { nomDeLOption } from '../engine/ouvrages';
import type { OuvrageEnCours } from '../engine/types';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { membresEtDetenusDuGroupe } from './compagnies';
import { competencesDeLAtelier } from './entreprises';
import { cleDeLOption } from './verdictsDInterlude/ouvrages';

/** Les ouvrages en cours des membres et des détenus du groupe. LDB 23 l.100 */
export const lesChantiers = (s: JeuDesDesignations): OuvrageEnCours[] => membresEtDetenusDuGroupe(s).flatMap((h) => h.ouvrages ?? []);
/** Les options des ouvrages du catalogue (`travailAOptions`), nommées. LSS 42 l.17-41, l.50-73 ; VDM 75 l.238-255 */
export const lesOptionsDOuvrage = (s: JeuDesDesignations): { cle: string; nom: string }[] => {
  const cat = catalogueDu(s);
  return collectionDuCatalogue('activities', cat).flatMap((def) => {
    const o = travailAOptions(def, cat);
    return o ? (o.options ?? []).flatMap((g) => g.valeurs.map((v) => ({ cle: cleDeLOption(g, v), nom: nomDeLOption(o, v, cat) }))) : [];
  });
};
/** Les créanciers que suggèrent les sortes d'établissement du catalogue. ADE3 07 l.7 */
export const lesCreanciers = (s: JeuDesDesignations): string[] => [...new Set(collectionDuCatalogue('lieuxServices', catalogueDu(s)).flatMap((sorte) => (sorte.creanciers ?? []).map((c) => c.nom)))];
/** Les Compétences que peuvent servir les ateliers qu'ouvrent les niveaux des sortes d'établissement du catalogue.
 *  ADE3 11 l.19 */
export const lesCompetencesDAtelier = (s: JeuDesDesignations): string[] => {
  const cat = catalogueDu(s);
  return [...new Set(collectionDuCatalogue('lieuxServices', cat).flatMap((sorte) => (sorte.niveaux ?? []).flatMap((n) => competencesDeLAtelier(n.apporte?.atelier, cat).map((x) => refKey(x.id, x.spec)))))];
};
/** Les Sources de revenu que déclarent les niveaux des sortes d'établissement du catalogue. ADE3 06 l.40 */
export const lesSources = (s: JeuDesDesignations) => sourcesDuCatalogue(catalogueDu(s));
