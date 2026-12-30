import { catalogueDu } from '../../engine/catalogueDu';
import type { IdDeTalentAApprendre, IdDePossession, IdDeDisciplineDeDressage } from '../designations';
import type { IdDeSource } from '../entreprises';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { fromBrass } from '../../engine/money';
import { activityById } from '../../engine/activities';
import { learnOptionOf } from '../../engine/apprentissage';
import { prixDeLEtape, refusDeBourse, refusDuPrix } from '../bourseFlow';
import type { MetaDuPrix } from '../bourseFlow';
import { refusDePx } from '../depenseDePx';
import type { EtatDInterlude } from './etat';
import { refusDActivite } from './revenus';
import { coutDeLActivite } from './offre';
import { herosDe } from './etat';
import { refusDeDressage } from './ouverture';
import { refusDeLObjetGrave } from './artefact';
import { refusDuTalentAApprendre } from './apprentissage';

/** Ce que lit le verdict de confirmation dans le jet d'Activité en attente. */
export interface CibleDeDressage { animalUid: IdDePossession; disciplineId: IdDeDisciplineDeDressage }

export interface ConfirmationDActivite extends MetaDuPrix {
  heroId: string;
  activityId?: string;
  success?: boolean;
  talent?: IdDeTalentAApprendre;
  costBrass?: number;
  dressage?: CibleDeDressage;
  sourceId?: IdDeSource;
  concoction?: string;
  chantier?: { heroId: string; uid: string };
}

/** Refus d'appliquer le jet d'Activité confirmé : Activité, Talent à apprendre (et, sur un succès, les PX
 *  de son achat : avec la liste du volet, les deux refus d'`acheterLeTalent`), puis ce que la confirmation
 *  débite (prix du tuteur d'Apprentissage, `prixDeLEtape` ; dépense de Réputation) hors de la bourse. Verdict UNIQUE de
 *  `appliquerLActivite`, avant tout débit. LDB 23 l.64-70, l.226-232 */
export function refusDeConfirmerLActivite(s: EtatDInterlude, pa: ConfirmationDActivite): RaisonDuRefus | null {
  const def = pa.activityId === undefined ? undefined : activityById(pa.activityId, catalogueDu(s));
  const refus = refusDActivite(s, pa.heroId, def?.id, def ? coutDeLActivite(s, pa.heroId, def, pa) : 1, def?.resolver === 'income');
  const h = herosDe(s, pa.heroId);
  if (refus || !h) return refus;
  const cat = catalogueDu(s);
  const opt = pa.talent ? learnOptionOf(h, pa.talent, cat) : undefined;
  const enCours = h.ouvrages?.find((o) => o.uid === pa.chantier?.uid);
  return (def?.resolver === 'dressageAnimal' ? refusDeDressage(s, h, def, pa.dressage ?? {}, true) : null)
    ?? (enCours ? refusDeLObjetGrave(s, enCours) : null)
    ?? (pa.talent && !opt ? refusDuTalentAApprendre(h, pa.talent, cat) : null)
    ?? (opt && pa.success ? refusDePx(h, opt.xpCost) : null)
    ?? refusDuPrixDeLEtape(s, pa)
    ?? (pa.costBrass ? refusDeBourse(h, fromBrass(pa.costBrass), (qui, cout) => ({ motif: 'reputationPurseKo', qui, cout })) : null);
}

/** Refus du prix que porte le jet d'Activité confirmé (`prixDeLEtape`), payé par son héros ; `null` sans prix. */
function refusDuPrixDeLEtape(s: EtatDInterlude, pa: ConfirmationDActivite): RaisonDuRefus | null {
  const prix = prixDeLEtape(s, pa, pa.heroId);
  return prix ? refusDuPrix(s, prix) : null;
}
