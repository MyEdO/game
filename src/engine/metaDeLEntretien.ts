import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { TempsDu } from './disease';
import type { JourneeVecue } from './rest';
import type { EffectSource, HitLocation } from './types';

/** Ce qu'un Test d'entretien différé porte à l'applier de son genre : la maladie, son symptôme ou son temps ; la source et les
 *  ops de son échec ; le Bonus d'Endurance et la Localisation d'une perte ; la fracture qui se consolide ; le recalcul d'une
 *  jauge ; `kind` et `dernierJour`, l'aggravation d'une plaie ; la journée que joue la récupération ; les bêtes privées de
 *  soins ; le patient, ses maladies et les présents du jour qu'un soignant approche. */
export interface MetaDeLEntretien {
  diseaseName?: string;
  symptom?: string;
  tempsDe?: TempsDu['sur'];
  source?: EffectSource;
  opsEchec?: GameOp[];
  be?: number;
  localisation?: HitLocation;
  severity?: string;
  location?: string;
  crb?: boolean;
  jaugeRecalculee?: string;
  facteurDeJauge?: string;
  echeanceDuRecalcul?: number;
  acquisDuRecalcul?: number;
  kind?: 'plaie' | 'aggravation';
  dernierJour?: number;
  journee?: JourneeVecue;
  betes?: string[];
  patientId?: string;
  maladies?: string[];
  jour?: number;
  presents?: string[];
}
