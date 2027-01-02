import { catalogueDu } from '../../engine/catalogueDu';
import type { IdDePossession, IdDeDisciplineDeDressage } from '../designations';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { activityById } from '../../engine/activities';
import type { EtatDInterlude } from './etat';
import { refusDActivite } from './revenus';
import { coutDeLActivite } from './offre';
import { herosDe } from './etat';
import { refusDeLObjetTravaille } from './artefact';
import { garanti } from '../../lib/garanti';
import type { ActiviteEnCours } from '../interlude/activite';

/** L'animal et la discipline qu'un dressage lui apprend. LDB 23 l.128 ; CRB 048 l.49 */
export interface CibleDeDressage { animalUid: IdDePossession; disciplineId: IdDeDisciplineDeDressage }

/** Refus d'appliquer le Test d'ouvrage confirmé : son Activité, puis l'objet qu'il travaille. Verdict UNIQUE de
 *  `appliquerLActivite`. LDB 23 l.74-100 */
export function refusDeConfirmerLActivite(s: EtatDInterlude, pa: ActiviteEnCours): RaisonDuRefus | null {
  const def = garanti(activityById(pa.activityId, catalogueDu(s)), pa.activityId, 'Activité du catalogue');
  const refus = refusDActivite(s, pa.heroId, def.id, coutDeLActivite(s, pa.heroId, def, pa));
  const enCours = herosDe(s, pa.heroId)?.ouvrages?.find((o) => o.uid === pa.chantier.uid);
  return refus ?? (enCours ? refusDeLObjetTravaille(s, enCours) : null);
}
