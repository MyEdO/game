import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Get, Set as SetFn } from '../flowTypes';
import { ouvrirLeMedecin } from '../medicFlow';
import { choixDeRecolte, RECOLTE } from '../recolte';
import type { EtatDeRecolte } from '../recolte';
import { idDansLaSequence, openChoice } from '../rollSeam';
import { t } from '../../i18n';
import { entreeDeRefus } from '../../engine/journal';
import { soigneurDuSoinPayant } from './soinPayant';

/**
 * Soins PAYANTS d'un PNJ (Effet `medicalAid`, LDB 75) : ouvre l'INFIRMERIE (noyau/medicFlow) avec
 * la compétence du PNJ et ses actes tarifés — le débit a lieu à l'acte, dans la modale. Le joueur
 * choisit les patients ; le PNJ effectue les jets (la Chance interroge `actorIn(healerId)` →
 * introuvable pour un PNJ → boutons inertes).
 */
export function openMedicalAidEffect(get: Get, set: SetFn, e: Extract<Effect, { type: 'medicalAid' }>): void {
  const soigneur = soigneurDuSoinPayant(get(), e);
  if ('refus' in soigneur) return void get().ecrireAuJournal(entreeDeRefus(soigneur.refus));
  ouvrirLeMedecin(get, set, undefined, soigneur);
}

/** Ouvre le choix de la récolte `r` au héros `porteurId` (`choixDeRecolte`), porteur de la suite ; `false` sans herbe
 *  abordable. MSRC 04 l.63 */
export function ouvrirLaRecolte(get: Get, set: SetFn, porteurId: string, r: EtatDeRecolte): boolean {
  const choix = choixDeRecolte(get(), idDansLaSequence(get, RECOLTE, 'test'), porteurId, r);
  if (!choix) return false;
  openChoice(get, set, { ...choix, title: t('recolte.titre'), purpose: 'test' });
  return true;
}
