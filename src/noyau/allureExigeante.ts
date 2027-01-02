/** L'ALLURE EXIGEANTE d'un bateau de descente : ce que le Test du jour de son barreur laisse à sa vitesse, et l'avarie qu'un Échec
 *  Stupéfiant fait à l'Amélioration qui la lui donne. MSRC 39 l.35 */
import { allureExigeanteDe } from '../engine/navalTraits';
import { entreeDeNarration } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { CascadeApplier } from './cascade';
import { patchDay } from './jourDuFleuve';
import { abimerLAmelioration } from './voyageEnMer/coque';
import { palierDuJet } from '../engine/paliersDeTest';

export const ALLURE_DU_JOUR = 'fleuve-allure';

/** Le jour garde la part de vitesse que laisse l'Échec du barreur. MSRC 39 l.35 */
export const jugerLAllure: CascadeApplier = (get, set, { id, result }) => {
  if (!result || result.success) return;
  const { catalogue, travelPlan } = get(), palier = palierDuJet(result.sl, result.roll ?? null, catalogue);
  const { trait, allure } = garanti(allureExigeanteDe(garanti(travelPlan?.vehicle, id, 'bateau de la descente'), catalogue), id, 'allure exigeante');
  patchDay(get, set, { allurePct: palier === 'stupefiant' ? allure.avarie.vitessePct : palier === 'impressionnant' ? allure.impressionnantPct : allure.echecPct });
  if (palier !== 'stupefiant') return;
  abimerLAmelioration(get, set, trait.id);
  return { applique: [entreeDeNarration(t('step.fleuveAllure.avarie', { amelioration: trait.label }))] };
};
