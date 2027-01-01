import type { PendingRest } from '../chambresDuRepos';
import type { CouvertDuJour } from '../entretien/journee';
import type { ContagionSpec } from '../contagion';
import type { BuiltCascadeStep } from '../stepBrand';
import type { Cloture } from './cloture';

/** LDB 18 l.294 ; MSRC 55 l.38 ; CRB 021 l.203 */
export interface PasDeNuit { debut: number; fin: number; minuit: boolean }

/** Ce que `etapesDuSommeil` joue après les Tests de la nuit réglée. */
export interface SommeilDeLaNuit { p: PendingRest; pas: PasDeNuit }

/** Les campeurs de l'aube `jour`, dont les Tests suivent le sommeil. */
export interface CampDeLAube { campeurs: string[]; jour: number }

/** L’étape du repos à reprendre après l’effet, le Round ou le Test qui a pris la main. */
export interface RepriseDuRepos {
  /** La minute où le repos a commencé. */
  debut: number;
  nuits: number;
  rang: number;
  fedDaily?: CouvertDuJour;
  suite: Cloture[];
  travail?: boolean;
  phase: { genre: 'aube' } | { genre: 'horloge'; pas: PasDeNuit } | { genre: 'entretien'; contagion: ContagionSpec[]; pas: PasDeNuit }
    | { genre: 'tests'; etapes: BuiltCascadeStep[]; pas: PasDeNuit; camp?: CampDeLAube } | { genre: 'sommeil'; camp?: CampDeLAube };
}
