/** Ce qu'une maladie devient, dit au journal. LDB 20 l.10-14 */
import type { PorteurDeMaladies } from './disease';
import { entreeDeFait, type IssueDeMaladie } from './faits';
import type { EntreeDuJournal, SourceDuFait } from './journal';
import { campOf } from './relations';

/** L'entrée de l'issue `issue` de la maladie `id` de `p` ; `source`, ce qui l'applique. LDB 20 l.10-14 */
export const entreeDeMaladie = (p: PorteurDeMaladies, id: string, issue: IssueDeMaladie, source?: SourceDuFait): EntreeDuJournal =>
  entreeDeFait(p, { genre: 'maladie', cible: p.id, camp: campOf(p), id, ...issue }, source);

/** L'entrée de la Durée de la maladie `id` de `p` allongée (+) ou raccourcie (−) de `jours`. */
export const entreeDeDureeDeMaladie = (p: PorteurDeMaladies, id: string, jours: number): EntreeDuJournal =>
  entreeDeFait(p, { genre: 'dureeDeMaladie', cible: p.id, camp: campOf(p), id, valeur: jours });
