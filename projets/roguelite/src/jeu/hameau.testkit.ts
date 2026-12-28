/**
 * Les niveaux des établissements du hameau dans les tests et la partie fixe de la recette : posés par l'Effet du noyau
 * qui développe un établissement (`developper`), celui que joue l'offre qui le développe, sans son prix.
 */
import { etablissementDuHameau, type FlowDeScene, type IdEtablissement } from '../noyau';
import type { PartieDuRoguelite } from './etat';
import { auComptoir } from './outils';

/** L'Effet qui monte d'un niveau l'établissement `id` du hameau. */
const flowQuiDeveloppe = (id: IdEtablissement): FlowDeScene => {
  const { lieu, etablissement } = etablissementDuHameau(id);
  return { kind: 'effet', effet: { type: 'developper', target: { lieu: { id: lieu }, etablissement: { id: etablissement } } } };
};

/** Monte l'établissement `id` jusqu'au niveau `niveau` ; le refus du noyau lève. */
export function poserLeNiveau(e: PartieDuRoguelite, id: IdEtablissement, niveau: number): void {
  while (e.niveaux[id] < niveau) {
    const { refus } = auComptoir(e, flowQuiDeveloppe(id));
    if (refus) throw new Error(refus);
  }
}
