import { estDetenu } from '../compagnies';
import type { Prix } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { EntrainementOption, LearnOption } from '../../engine/activities';
import type { EtatDInterlude } from './etat';
import { modificateursDeLActivite } from './periode';

/** Le pourcentage cumulé que la période ajoute au prix du tuteur de l'Activité `activiteId` pour la Compétence ou le
 *  Talent `cible`, ou pour toute cible quand il n'en nomme aucune. CRB 046 l.13 ; LDB 22 l.135 ; DSLF 060 l.39 */
export function pctDuTuteur(s: EtatDInterlude, heroId: string, activiteId: string, cible?: { skill: string } | { talent: string }): number {
  return modificateursDeLActivite(s, heroId, activiteId)
    .filter((m) => (!m.competences && !m.talents) || (cible && ('skill' in cible ? m.competences?.some((x) => x === cible.skill) : m.talents?.some((x) => x === cible.talent))))
    .reduce((n, m) => n + (m.pctDuTuteur ?? 0), 0);
}

/** Le prix du tuteur de l'option `opt` de l'Activité `activiteId` du héros `heroId`, ajusté du pourcentage de la période
 *  (`pctDuTuteur`) et arrondi à l'inférieur ; nul pour un détenu, qui doit une Faveur à la place (`ActivityDef.enGeole`).
 *  CRB 046 l.13 ; LDB 22 l.135 ; DSLF 094 l.9-11 */
export function prixDuTuteurALaPeriode(s: EtatDInterlude, heroId: string, activiteId: string, opt: LearnOption | EntrainementOption): Prix {
  if (estDetenu(s, heroId)) return { ...opt.tuteur, montant: { brass: 0 } };
  const cible = !('kind' in opt) ? { talent: opt.id } : opt.kind === 'competence' ? { skill: opt.id } : undefined;
  const pct = pctDuTuteur(s, heroId, activiteId, cible);
  return { ...opt.tuteur, montant: { brass: { parTranche: 100, of: { times: { of: opt.tuteur.montant.brass, factor: 100 + pct } } } } };
}
